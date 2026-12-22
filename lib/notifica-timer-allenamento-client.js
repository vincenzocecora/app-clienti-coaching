'use client';
// Sincronizzazione client della push fine recupero (punto 21):
// osserva lo stato del timer unico (lib/timer-allenamento.js) e
// tiene allineata la riga server separata
// (app/api/timer-allenamento/notifica):
// - avvio/ripresa: programma la push alla scadenza;
// - pausa/reset/cambio impostazione: annulla la push;
// - finito con suono in app davvero partito: segna suonato-in-app
//   (niente doppia notifica);
// - finito senza suono (app chiusa/sospesa/audio bloccato): lascia
//   la riga programmata, la push server e' il backup che suona.
// Reload durante il countdown: chiave e scadenza restano salvate
// sul dispositivo, la programmazione si riconferma con la stessa
// chiave idempotenza senza duplicare la riga. Errori rete/auth
// (login, offline, migrazione non ancora applicata) non rompono
// mai il timer locale: si riprova a ritorno visibile/focus/online
// e qualche volta a distanza di 5s, poi si molla fino al prossimo
// cambio di stato. Campanella e numerino non passano di qui.
import { caricaTimer, fotoTimer, iscriviTimer } from './timer-allenamento.js';
import { fetchAutenticata } from './sessione-api.js';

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
  if (foto.stato === 'in-corso' && foto.scadenza) {
    if (memoria?.scadenza === foto.scadenza && memoria.confermata) return null;
    return { azione: 'programma', scadenza: foto.scadenza };
  }
  if (foto.stato === 'finito') {
    if (!memoria?.chiave) return null;
    if (foto.suonatoInApp) return { azione: 'suonato', scadenza: memoria.scadenza };
    // Finito senza suono e programmazione mai confermata (reload/
    // offline): programma ancora se la scadenza e' appena passata,
    // il cron invia subito dentro la grace.
    if (!memoria.confermata && memoria.scadenza
      && adesso - memoria.scadenza < 60 * 1000) {
      return { azione: 'programma', scadenza: memoria.scadenza };
    }
    return null;
  }
  // Pausa (anche silenzio del finito), reset, cambio impostazione.
  if ((foto.stato === 'pausa' || foto.stato === 'fermo') && memoria?.chiave) {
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

async function riconcilia() {
  if (typeof window === 'undefined' || inCorso) return;
  const foto = fotoTimer();
  // Nuova scadenza = nuovo avvio: nuova chiave idempotenza.
  if (foto.stato === 'in-corso' && foto.scadenza
    && memoria?.scadenza !== foto.scadenza) {
    memoria = { chiave: nuovaChiave(), scadenza: foto.scadenza, confermata: false };
    salvaMemoria();
    riprove = 0;
  }
  const desiderata = azioneDesiderataTimer(foto, memoria);
  if (!desiderata) return;
  const firma = `${desiderata.azione}:${memoria?.chiave || ''}:${desiderata.scadenza || ''}`;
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
        chiave: memoria?.chiave || null,
        dispositivoId: idDispositivoTimer(),
        scadenzaAt: desiderata.scadenza
          ? new Date(desiderata.scadenza).toISOString() : null,
      }),
    }, { timeoutMs: 8000, riprovaServer: true });
    const dati = await risposta.json().catch(() => ({}));
    if (!risposta.ok) throw new Error(dati?.errore || `HTTP ${risposta.status}`);
    riprove = 0;
    if (desiderata.azione === 'programma') {
      if (dati.stato === 'programmata' || dati.stato === 'invio') {
        if (memoria?.scadenza === desiderata.scadenza) {
          memoria = { ...memoria, confermata: true };
          salvaMemoria();
        }
      } else {
        // Riga con questa chiave gia' chiusa sul server (annullata/
        // suonata): nuova chiave e riprova una volta, senza loop.
        memoria = { chiave: nuovaChiave(), scadenza: desiderata.scadenza, confermata: false };
        salvaMemoria();
        ultimaAzione = '';
      }
    } else if (memoria?.scadenza === desiderata.scadenza) {
      memoria = null;
      salvaMemoria();
      ultimaAzione = '';
    }
  } catch {
    // Login/offline/server non pronto: il timer locale resta
    // quello di sempre, si riprova tra 5s e ai ritorni in app.
    riprove += 1;
    if (timerRiprova) clearTimeout(timerRiprova);
    if (riprove < MAX_RIPROVE) {
      timerRiprova = setTimeout(() => { timerRiprova = null; riconcilia(); }, 5000);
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
