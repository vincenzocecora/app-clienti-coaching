'use client';
// Sincronizzazione client della push fine recupero (punto 21):
// osserva lo stato del timer unico (lib/timer-allenamento.js) e
// tiene allineata la riga server separata
// (app/api/timer-allenamento/notifica):
// - avvio/ripresa: programma la push alla scadenza e apre subito
//   il waiter server 'attendi' fire-and-forget (invio primario
//   puntuale background, cron solo recupero);
// - pausa/reset/cambio prima della scadenza: annulla la push;
// - finito in primo piano con suono in app (pop-up o Allenamento):
//   ack dedicata 'suonato', nessuna push/banner;
// - finito in background/sospesa/chiusa: nessuna ack, il waiter
//   invia push+banner a scadenza+finestra ack breve (chiusa non
//   e' un requisito: se la richiesta muore, cron recupero);
// - pausa sul finito dopo ack: ack resta prioritaria/confermata,
//   non fa partire push; pausa background non annulla la dovuta.
// Reload durante il countdown: chiave e scadenza restano salvate
// sul dispositivo, la programmazione si riconferma con la stessa
// chiave idempotenza senza duplicare la riga. Errori rete/auth
// (login, offline, migrazione non ancora applicata) non rompono
// mai il timer locale: si riprova a ritorno visibile/focus/online
// e qualche volta a distanza di 5s, poi si molla fino al prossimo
// cambio di stato. Campanella e numerino non passano di qui.
import { caricaTimer, fotoTimer, iscriviTimer } from './timer-allenamento.js';
import { fetchAutenticata, sessioneApi } from './sessione-api.js';

const CHIAVE_MEMORIA = 'notifica-timer-allenamento-v1';
const MAX_RIPROVE = 6;

function idDispositivoTimer() {
  // Stesso id dispositivo della campanella (stessa chiave locale):
  // una riga timer attiva per dispositivo, come la subscription.
  try {
    let id = window.localStorage.getItem('notifiche-dispositivo-id');
    if (!id) {
      id = window.crypto?.randomUUID
        ? window.crypto.randomUUID()
        : `disp-${Date.now()}-${Math.random().toString(36).slice(2, 12)}`;
      window.localStorage.setItem('notifiche-dispositivo-id', id);
    }
    return id;
  } catch {
    return 'dispositivo-senza-storage';
  }
}

function nuovaChiave() {
  return window.crypto?.randomUUID
    ? window.crypto.randomUUID()
    : 'xxxxxxxx-xxxx-4xxx-yxxx-xxxxxxxxxxxx'.replace(/[xy]/g, (c) => {
      const r = Math.floor(Math.random() * 16);
      return (c === 'x' ? r : (r & 0x3) | 0x8).toString(16);
    });
}

// Azione desiderata sul server per lo stato timer corrente e la
// memoria locale { chiave, scadenza, confermata }. Pura, testata.
export function azioneDesiderataTimer(foto, memoria, adesso = Date.now()) {
  if (!foto) return null;
  // Ack foreground di una scadenza precedente non ancora confermata
  // (pausa/reset/riavvio immediato): prioritaria, chiave sua.
  if (memoria?.ackPendente?.chiave && memoria.ackPendente.scadenza) {
    return {
      azione: 'suonato',
      chiave: memoria.ackPendente.chiave,
      scadenza: memoria.ackPendente.scadenza,
    };
  }
  // Suono in app in primo piano per questa scadenza: ack server,
  // anche se intanto l'utente ha premuto pausa sul finito/reset.
  if (foto.suonatoInApp && memoria?.chiave && !memoria.ackConfermata
    && foto.scadenzaFinito === memoria.scadenza) {
    return { azione: 'suonato', chiave: memoria.chiave, scadenza: memoria.scadenza };
  }
  if (foto.stato === 'in-corso' && foto.scadenza) {
    if (memoria?.scadenza === foto.scadenza && memoria.confermata) return null;
    return { azione: 'programma', scadenza: foto.scadenza };
  }
  if (foto.stato === 'finito') {
    if (!memoria?.chiave) return null;
    // Background/sospesa/chiusa: nessuna ack. Programmazione mai
    // confermata (reload/offline): programma ancora se la scadenza
    // e' appena passata, waiter/cron invia dentro la grace.
    if (!memoria.confermata && memoria.scadenza
      && adesso - memoria.scadenza < 60 * 1000) {
      return { azione: 'programma', scadenza: memoria.scadenza };
    }
    return null;
  }
  // Pausa/reset/cambio prima della scadenza annullano. Se ack
  // foreground e' gia' confermata non serve annullare nulla.
  if ((foto.stato === 'pausa' || foto.stato === 'fermo')
    && memoria?.chiave && !memoria.ackConfermata) {
    return { azione: 'annulla', scadenza: memoria.scadenza };
  }
  return null;
}

let avviata = false;
let memoria = null;
let inCorso = false;
let riprove = 0;
let timerRiprova = null;
let ultimaAzione = '';
// Waiter aperti da questa pagina, per chiave: mai due dalla stessa
// pagina; reload ne apre uno nuovo e il server decide atomicamente.
const waiterAperti = new Set();
let prossimoWaiterMs = 0;

function leggiMemoria() {
  try {
    const grezza = window.localStorage.getItem(CHIAVE_MEMORIA);
    const parsed = grezza ? JSON.parse(grezza) : null;
    if (parsed?.chiave && Number(parsed.scadenza)) return parsed;
  } catch { /* memoria illeggibile: si riparte puliti */ }
  return null;
}

function salvaMemoria() {
  try {
    if (memoria) window.localStorage.setItem(CHIAVE_MEMORIA, JSON.stringify(memoria));
    else window.localStorage.removeItem(CHIAVE_MEMORIA);
  } catch { /* storage bloccato: resta la memoria in pagina */ }
}

// Seconda POST autenticata 'attendi', fire-and-forget: NON passa
// dalla coda fetchAutenticata (la terrebbe occupata fino a 10
// minuti bloccando pausa/ack/altre API). Prende il token dalla
// sessione serializzata, poi fetch grezza parallela. Se muore
// prima della decisione e il timer e' ancora dovuto senza ack
// foreground, si riapre; in ogni caso cron recupero entro grace.
function apriWaiter(chiave, scadenza) {
  if (!chiave || !scadenza || waiterAperti.has(chiave)) return;
  if (Date.now() < prossimoWaiterMs) return;
  waiterAperti.add(chiave);
  (async () => {
    try {
      const session = await sessioneApi();
      const risposta = await fetch('/api/timer-allenamento/notifica', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${session.access_token}`,
        },
        keepalive: true,
        body: JSON.stringify({
          azione: 'attendi',
          chiave,
          dispositivoId: idDispositivoTimer(),
          scadenzaAt: new Date(scadenza).toISOString(),
        }),
      });
      const dati = await risposta.json().catch(() => ({}));
      if (!risposta.ok) throw new Error(dati?.errore || `HTTP ${risposta.status}`);
      // Decisa/annullata/ackata: niente riapertura.
      if (['inviata', 'annullata', 'suonato-in-app', 'fallita', 'scaduta', 'assente']
        .includes(dati.stato)) return;
      throw new Error('waiter chiuso prima della decisione');
    } catch {
      prossimoWaiterMs = Date.now() + 4000;
      setTimeout(() => {
        const foto = fotoTimer();
        const ackForeground = foto.suonatoInApp
          && foto.scadenzaFinito === scadenza;
        const ancoraDovuto = memoria?.chiave === chiave
          && memoria.scadenza === scadenza && !memoria.ackConfermata
          && !memoria.ackPendente && !ackForeground
          && (foto.stato === 'in-corso'
            || (foto.stato === 'finito' && Date.now() - scadenza < 120 * 1000));
        if (ancoraDovuto) apriWaiter(chiave, scadenza);
      }, 5000);
    } finally {
      waiterAperti.delete(chiave);
    }
  })();
}

async function riconcilia() {
  if (typeof window === 'undefined' || inCorso) return;
  const foto = fotoTimer();
  // Nuova scadenza = nuovo avvio: nuova chiave idempotenza.
  if (foto.stato === 'in-corso' && foto.scadenza
    && memoria?.scadenza !== foto.scadenza) {
    // Riavvio immediato: ack foreground precedente non confermata
    // resta pendente con la sua chiave; una precedente background
    // dovuta non viene annullata dalla nuova programmazione.
    let ackPendente = memoria?.ackPendente || null;
    if (!ackPendente && foto.suonatoInApp && memoria?.chiave
      && !memoria.ackConfermata
      && foto.scadenzaFinito === memoria.scadenza
      && memoria.ackConfermataScadenza !== memoria.scadenza) {
      ackPendente = { chiave: memoria.chiave, scadenza: memoria.scadenza };
    }
    memoria = {
      chiave: nuovaChiave(), scadenza: foto.scadenza, confermata: false,
      ackPendente,
      ackConfermataScadenza: memoria?.ackConfermataScadenza || null,
    };
    salvaMemoria();
    riprove = 0;
  }
  const desiderata = azioneDesiderataTimer(foto, memoria);
  if (!desiderata) {
    // Reload/ritorno con programmazione gia' confermata: riapri il
    // waiter (idempotente sul server) se il timer e' in corso o
    // finito background ancora entro grace, senza ack foreground.
    if (memoria?.confermata && memoria.chiave && !memoria.ackConfermata
      && !memoria.ackPendente
      && (foto.stato === 'in-corso'
        || (foto.stato === 'finito' && !foto.suonatoInApp
          && Date.now() - memoria.scadenza < 120 * 1000))) {
      apriWaiter(memoria.chiave, memoria.scadenza);
    }
    return;
  }
  const firma = `${desiderata.azione}:${desiderata.chiave || memoria?.chiave || ''}:${desiderata.scadenza || ''}`;
  if (firma !== ultimaAzione) {
    ultimaAzione = firma;
    riprove = 0;
  }
  if (riprove >= MAX_RIPROVE) return;
  inCorso = true;
  try {
    const risposta = await fetchAutenticata('/api/timer-allenamento/notifica', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      keepalive: true,
      body: JSON.stringify({
        azione: desiderata.azione,
        chiave: desiderata.chiave || memoria?.chiave || null,
        dispositivoId: idDispositivoTimer(),
        scadenzaAt: desiderata.scadenza
          ? new Date(desiderata.scadenza).toISOString() : null,
      }),
    }, { timeoutMs: 8000, riprovaServer: true });
    const dati = await risposta.json().catch(() => ({}));
    if (!risposta.ok) throw new Error(dati?.errore || `HTTP ${risposta.status}`);
    riprove = 0;
    if (desiderata.azione === 'suonato') {
      // Ack accettata o riga gia' decisa/inviata dal waiter: in
      // entrambi i casi non riprovare e non far partire altro.
      if (memoria?.ackPendente?.chiave === desiderata.chiave) {
        memoria = {
          ...memoria, ackPendente: null,
          ackConfermataScadenza: desiderata.scadenza,
        };
      } else if (memoria?.chiave === desiderata.chiave) {
        memoria = {
          ...memoria, ackConfermata: true,
          ackConfermataScadenza: desiderata.scadenza,
        };
      }
      salvaMemoria();
      ultimaAzione = '';
    } else if (desiderata.azione === 'programma') {
      if (dati.stato === 'programmata' || dati.stato === 'invio') {
        if (memoria?.scadenza === desiderata.scadenza) {
          memoria = { ...memoria, confermata: true };
          salvaMemoria();
          apriWaiter(memoria.chiave, memoria.scadenza);
        }
      } else if (dati.stato === 'suonato-in-app') {
        // Ack foreground ha gia' chiuso questa scadenza: mai
        // riprogrammarla con una chiave nuova.
        if (memoria?.scadenza === desiderata.scadenza) {
          memoria = { ...memoria, confermata: true, ackConfermata: true, ackConfermataScadenza: desiderata.scadenza };
          salvaMemoria();
        }
      } else {
        // Riga con questa chiave gia' chiusa sul server (annullata):
        // nuova chiave e riprova una volta, senza loop.
        memoria = { chiave: nuovaChiave(), scadenza: desiderata.scadenza, confermata: false };
        salvaMemoria();
        ultimaAzione = '';
      }
    } else if (memoria?.scadenza === desiderata.scadenza) {
      memoria = memoria.ackConfermataScadenza
        ? { ackConfermataScadenza: memoria.ackConfermataScadenza }
        : null;
      salvaMemoria();
      ultimaAzione = '';
    }
  } catch {
    // Login/offline/server non pronto: il timer locale resta
    // quello di sempre, si riprova tra 5s e ai ritorni in app.
    riprove += 1;
    if (timerRiprova) clearTimeout(timerRiprova);
    if (riprove < MAX_RIPROVE) {
      timerRiprova = setTimeout(() => { timerRiprova = null; riconcilia(); }, desiderata.azione === 'suonato' ? 1000 : 5000);
    }
  } finally {
    inCorso = false;
  }
  // Lo stato puo' essere cambiato durante la richiesta (pausa
  // subito dopo avvio): riallinea subito, senza aspettare eventi.
  if (azioneDesiderataTimer(fotoTimer(), memoria)) riconcilia();
}

export function avviaSincronizzazioneNotificaTimer() {
  if (avviata || typeof window === 'undefined') return;
  avviata = true;
  caricaTimer();
  memoria = leggiMemoria();
  // Niente reset riprove a ogni emissione (il countdown emette ogni
  // secondo): le riprove si azzerano al cambio azione desiderata o
  // al ritorno in app, non a ogni tick.
  iscriviTimer(() => { riconcilia(); });
  const ritorno = () => { riprove = 0; riconcilia(); };
  document.addEventListener('visibilitychange', () => {
    if (document.visibilityState === 'visible') ritorno();
  });
  window.addEventListener('focus', ritorno);
  window.addEventListener('pageshow', ritorno);
  window.addEventListener('online', ritorno);
  riconcilia();
}
