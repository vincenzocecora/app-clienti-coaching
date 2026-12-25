'use client';

import { useCallback, useEffect, useRef, useState } from 'react';
import { fetchAutenticata } from '../lib/sessione-api';
import { registrazioneServiceWorker } from '../lib/notifiche-service-worker';
import { attivaSubscriptionSicura } from '../lib/notifiche-subscription-client';
import { useBloccoScrollPopupCentrale } from '../lib/blocco-scroll-popup-centrale';
import { useChiusuraClickFuori } from '../lib/chiusura-click-fuori';
import { GRADIENTE_BORDEAUX } from '../lib/gradiente-bordeaux';
import PopupSulPosto from './PopupSulPosto';
import { traduciErrore } from '../lib/errori';

// Campanella notifiche ricostruita da zero (2026-12-18).
// Home cliente, destra di Aggiorna: bounce al tocco, attiva normale,
// disattiva sbarrata al 35% (bordi inclusi), piccolo pop-up bordeaux
// con testo/bordo grigio chiaro sul posto.
// Scelta persistente account+dispositivo sul server (una tabella,
// notifiche_dispositivi) e ricordata sul telefono per il primo paint
// senza flash: logout, app chiusa e refresh non la azzerano.
// Chiave pubblica VAPID sempre dal server, subscription sostituita
// in sicurezza (conferma server o rollback, mai cancellazione
// anticipata di quella funzionante): niente subscription vecchie
// con chiavi precedenti. iPhone: app in schermata Home (iOS 16.4+).

function IconaCampanella({ sbarrata }) {
  return (
    <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true" style={{ display: 'block' }}>
      <path d="M18 8a6 6 0 0 0-12 0c0 7-3 9-3 9h18s-3-2-3-9" />
      <path d="M13.73 21a2 2 0 0 1-3.46 0" />
      {sbarrata && <line x1="3" y1="3" x2="21" y2="21" strokeWidth="2.4" />}
    </svg>
  );
}

const supportate = () => typeof window !== 'undefined'
  && 'serviceWorker' in navigator
  && 'Notification' in window
  && 'PushManager' in window;

const permessoConcesso = () => supportate() && Notification.permission === 'granted';

const chiaveScelta = (userId) => `notifiche-campanella:${userId}`;

function leggiSceltaDettaglio(userId) {
  if (!userId || typeof window === 'undefined') return null;
  try {
    const grezzo = window.localStorage.getItem(chiaveScelta(userId));
    if (grezzo === 'attive' || grezzo === 'disattivate') return { valore: grezzo, pendente: false };
    const dati = JSON.parse(grezzo || 'null');
    return dati?.valore === 'attive' || dati?.valore === 'disattivate'
      ? { valore: dati.valore, pendente: dati.pendente === true }
      : null;
  } catch { return null; }
}

function leggiScelta(userId) {
  return leggiSceltaDettaglio(userId)?.valore || null;
}

// pendente=true: scelta toccata sul telefono ma non ancora confermata
// dal server (rete caduta). La sincronizzazione la invia prima di
// adottare lo stato server: mai riaccensione da sola dopo spegnimento.
function salvaScelta(userId, attive, pendente = false) {
  if (!userId) return;
  try {
    const valore = attive ? 'attive' : 'disattivate';
    window.localStorage.setItem(
      chiaveScelta(userId),
      pendente ? JSON.stringify({ valore, pendente: true }) : valore,
    );
  } catch { /* storage non disponibile */ }
}

function idDispositivo() {
  try {
    let id = window.localStorage.getItem('notifiche-dispositivo-id');
    if (!id || id.length < 8 || id.length > 100) {
      id = window.crypto?.randomUUID
        ? window.crypto.randomUUID()
        : `disp-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 14)}`;
      window.localStorage.setItem('notifiche-dispositivo-id', id);
    }
    return id;
  } catch {
    return 'dispositivo-senza-storage';
  }
}

function chiaveInByte(base64Url) {
  const padding = '='.repeat((4 - (base64Url.length % 4)) % 4);
  const base64 = (base64Url + padding).replace(/-/g, '+').replace(/_/g, '/');
  const grezzo = atob(base64);
  return Uint8Array.from([...grezzo].map((c) => c.charCodeAt(0)));
}

// Registrazione SW dall'helper unico condiviso con Offline.
const registrazioneSW = () => registrazioneServiceWorker({ richiediPush: true });

// Specchio coach check 20 non riuscito ma campanella salvata: la
// risposta lo dice in un campo distinto (coachCheck20 /
// coachCheck20Cap / stato riparabile) e qui si riprova una sola
// volta la stessa azione, senza cambiare icona né pop-up. Se anche
// il retry fallisce, la sincronizzazione successiva ripara dallo
// stato server. Per il cliente questi campi sono assenti: nessun
// retry, comportamento invariato.
function specchioDaRiprovare(dati) {
  if (!dati || typeof dati !== 'object') return false;
  if (dati.coachCheck20?.specchiato === false) return true;
  if (dati.coachCheck20?.riparabile === true
    && dati.coachCheck20?.sincronizzato === false) return true;
  const cap = dati.coachCheck20Cap;
  if (cap && Number(cap.specchiati) < Number(cap.spenti)) return true;
  return false;
}

async function chiamaApi(corpo, userId, endpoint = '/api/cliente/notifiche', riprovaSpecchio = true) {
  const risposta = await fetchAutenticata(endpoint, {
    method: 'POST',
    cache: 'no-store',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(corpo),
  }, { userId, riprovaServer: true });
  const dati = await risposta.json().catch(() => ({}));
  if (!risposta.ok) {
    const errore = new Error(dati.errore || 'Operazione notifiche non riuscita.');
    errore.motivo = dati.motivo || null;
    throw errore;
  }
  if (riprovaSpecchio && specchioDaRiprovare(dati)) {
    return chiamaApi(corpo, userId, endpoint, false).catch(() => dati);
  }
  return dati;
}

// Subscription con la chiave pubblica del server, sostituzione
// sicura (lib/notifiche-subscription-client.js): stessa chiave =
// riuso confermato dal server senza cancellare quella funzionante;
// chiave diversa o ricreazione = fresca con rollback alla vecchia
// se creazione/salvataggio falliscono. Elimina subscription create
// con chiavi precedenti o copie Home riaggiunte senza mai lasciare
// il telefono senza subscription per un errore transitorio.

function tokenRichiesta(userId) {
  const chiave = `notifiche-richiesta-token:${userId}`;
  try {
    let token = window.sessionStorage.getItem(chiave);
    if (!token) {
      token = window.crypto?.randomUUID
        ? window.crypto.randomUUID()
        : 'xxxxxxxx-xxxx-4xxx-yxxx-xxxxxxxxxxxx'.replace(/[xy]/g, (c) => {
          const r = Math.floor(Math.random() * 16);
          return (c === 'x' ? r : (r & 0x3) | 0x8).toString(16);
        });
      window.sessionStorage.setItem(chiave, token);
    }
    return token;
  } catch {
    return '00000000-0000-4000-8000-000000000000';
  }
}

export default function CampanellaNotifiche({
  richiediIniziale = false,
  userId = null,
  // Stessa campanella per cliente (predefinita) e coach: cambia solo
  // la rotta che salva scelta/subscription per il proprio account.
  endpoint = '/api/cliente/notifiche',
  altezza = 26,
  // Solo pannello coach: contorno bianco pieno come gli altri
  // tasti della barra. HOME cliente invariata (contorno .5).
  // Solo grafica del bordo: percorso notifiche intatto.
  contornoPieno = false,
}) {
  // Primo paint dalla scelta salvata sul telefono: attiva subito,
  // nessun flash disattivate in attesa del server.
  const [attive, setAttive] = useState(
    () => leggiScelta(userId) === 'attive' && permessoConcesso(),
  );
  const [inCorso, setInCorso] = useState(false);
  const [popUp, setPopUp] = useState(null);
  const [bounce, setBounce] = useState(0);
  const [richiestaAperta, setRichiestaAperta] = useState(false);
  useBloccoScrollPopupCentrale(richiestaAperta);
  const [richiestaErrore, setRichiestaErrore] = useState('');
  const [rispondendo, setRispondendo] = useState(false);
  const timerPopUp = useRef(null);
  const occupataRef = useRef(false);
  const tastoCampanellaRef = useRef(null);
  const sincronizzandoRef = useRef(false);
  const sincronizzazioneRef = useRef(null);
  const utenteRef = useRef(userId);
  utenteRef.current = userId;

  const mostraPopUp = useCallback((testo, dettaglio = '') => {
    // Punto 17: spegnere la campanella, attivazione fallita/negata/
    // non supportata NON azzerano il numerino: si azzera solo con la
    // lettura reale (percorsi numerino coach/cliente separati).
    setPopUp({ testo, dettaglio });
    clearTimeout(timerPopUp.current);
    timerPopUp.current = setTimeout(() => setPopUp(null), dettaglio ? 4500 : 2500);
  }, []);

  useEffect(() => () => clearTimeout(timerPopUp.current), []);
  // Tooltip campanella (pop-up a comparsa): premendo fuori scompare
  // subito, senza aspettare il timer; regola unica hook.
  useChiusuraClickFuori(() => { clearTimeout(timerPopUp.current); setPopUp(null); });

  // Cambio account stesso telefono: icona dalla scelta del nuovo.
  const utentePrecedenteRef = useRef(userId);
  useEffect(() => {
    if (utentePrecedenteRef.current === userId) return;
    utentePrecedenteRef.current = userId;
    setPopUp(null);
    setRichiestaAperta(false);
    setAttive(leggiScelta(userId) === 'attive' && permessoConcesso());
  }, [userId]);

  const attivaConChiave = useCallback(async (chiavePubblica, { forzaFresca = false } = {}) => {
    if (!chiavePubblica) throw new Error('Notifiche non ancora configurate sul server.');
    const registrazione = await registrazioneSW();
    await attivaSubscriptionSicura({
      registrazione,
      chiavePubblicaByte: chiaveInByte(chiavePubblica),
      forzaFresca,
      salva: async (subscription) => {
        const esito = await chiamaApi({
          azione: 'attiva',
          dispositivoId: idDispositivo(),
          subscription,
          userAgent: navigator.userAgent,
        }, userId, endpoint);
        if (esito?.ok !== true || esito?.salvata !== true) {
          throw new Error('Salvataggio notifiche non confermato dal server.');
        }
      },
    });
  }, [userId, endpoint]);

  // Riallineamento semplice a ingresso/refresh/ritorno online:
  // il server dice la scelta; attive+permesso risalva una
  // subscription fresca solo se manca endpoint o va ricreata,
  // altrimenti risalva quella esistente. Disattivate resta
  // sbarrata e disiscrive il browser. Errori transitori non
  // ribaltano icona né scelta.
  const sincronizzaInterna = useCallback(async () => {
    if (!userId || occupataRef.current || sincronizzandoRef.current) return;
    sincronizzandoRef.current = true;
    const utente = userId;
    try {
      const stato = await chiamaApi({ azione: 'stato', dispositivoId: idDispositivo() }, utente, endpoint);
      if (utenteRef.current !== utente || occupataRef.current) return;

      const pendente = leggiSceltaDettaglio(utente);
      if (pendente?.pendente) {
        const vuoleAttive = pendente.valore === 'attive';
        if (!vuoleAttive) {
          await chiamaApi({
            azione: 'scelta', dispositivoId: idDispositivo(), attive: false, userAgent: navigator.userAgent,
          }, utente, endpoint);
          salvaScelta(utente, false);
          setAttive(false);
          if (supportate()) {
            const registrazione = await registrazioneSW().catch(() => null);
            const sub = await registrazione?.pushManager.getSubscription().catch(() => null);
            if (sub) await sub.unsubscribe().catch(() => {});
          }
          return;
        }
        if (permessoConcesso()) {
          await attivaConChiave(stato.chiavePubblica);
          salvaScelta(utente, true);
          if (utenteRef.current === utente && !occupataRef.current) setAttive(true);
        } else {
          await chiamaApi({
            azione: 'scelta', dispositivoId: idDispositivo(), attive: true, userAgent: navigator.userAgent,
          }, utente, endpoint);
          salvaScelta(utente, true);
          setAttive(false);
        }
        return;
      }

      let scelta = stato.scelta;
      if (scelta === null) {
        // Nessuna riga server (pulizia vecchie subscription o primo
        // uso): migra la scelta ricordata sul telefono, se esiste.
        const locale = leggiScelta(utente);
        if (locale) {
          scelta = locale === 'attive';
          await chiamaApi({
            azione: 'scelta', dispositivoId: idDispositivo(), attive: scelta, userAgent: navigator.userAgent,
          }, utente, endpoint);
        }
      }
      if (scelta === null) { setAttive(false); return; }
      salvaScelta(utente, scelta);

      if (!scelta) {
        setAttive(false);
        if (supportate()) {
          const registrazione = await registrazioneSW().catch(() => null);
          const sub = await registrazione?.pushManager.getSubscription().catch(() => null);
          if (sub) await sub.unsubscribe().catch(() => {});
        }
        return;
      }
      if (!permessoConcesso()) { setAttive(false); return; }
      if (stato.ricrea || !stato.endpointPresente) {
        await attivaConChiave(stato.chiavePubblica, { forzaFresca: stato.ricrea === true });
      } else {
        const registrazione = await registrazioneSW();
        const sub = await registrazione.pushManager.getSubscription();
        if (!sub) await attivaConChiave(stato.chiavePubblica);
        else if (sub.endpoint !== stato.endpointCorrente) {
          await chiamaApi({
            azione: 'attiva',
            dispositivoId: idDispositivo(),
            subscription: sub.toJSON(),
            userAgent: navigator.userAgent,
          }, utente, endpoint);
        }
      }
      if (utenteRef.current === utente && !occupataRef.current) setAttive(true);
    } catch {
      // Resta l'icona dalla scelta salvata; riprova al prossimo
      // ingresso/ritorno online. Mai falso disattivate da un errore.
      if (utenteRef.current === utente && !occupataRef.current) {
        setAttive(leggiScelta(utente) === 'attive' && permessoConcesso());
      }
    } finally {
      sincronizzandoRef.current = false;
    }
  }, [userId, attivaConChiave, endpoint]);

  const sincronizza = useCallback(() => {
    if (!sincronizzazioneRef.current) {
      sincronizzazioneRef.current = sincronizzaInterna()
        .finally(() => { sincronizzazioneRef.current = null; });
    }
    return sincronizzazioneRef.current;
  }, [sincronizzaInterna]);

  useEffect(() => {
    sincronizza();
    const suVisibile = () => { if (document.visibilityState === 'visible') sincronizza(); };
    window.addEventListener('online', sincronizza);
    document.addEventListener('visibilitychange', suVisibile);
    return () => {
      window.removeEventListener('online', sincronizza);
      document.removeEventListener('visibilitychange', suVisibile);
    };
  }, [sincronizza]);

  // Riquadro SI/NO: solo primo accesso assoluto o primo dopo
  // riapprovazione, una volta. Server concede lease, consuma alla
  // risposta; senza conferma non si mostra e non si perde.
  const richiestaTentataRef = useRef(false);
  useEffect(() => {
    if (!richiediIniziale || !userId || richiestaTentataRef.current) return undefined;
    let annullato = false;
    const tenta = () => {
      if (annullato || richiestaTentataRef.current || !navigator.onLine) return;
      richiestaTentataRef.current = true;
      chiamaApi({ azione: 'richiesta-iniziale', token: tokenRichiesta(userId) }, userId, endpoint)
        .then((esito) => { if (!annullato && esito?.mostra === true) setRichiestaAperta(true); })
        .catch(() => { richiestaTentataRef.current = false; });
    };
    tenta();
    window.addEventListener('online', tenta);
    return () => { annullato = true; window.removeEventListener('online', tenta); };
  }, [richiediIniziale, userId, endpoint]);

  const eseguiScelta = async (vuoleAttive) => {
    if (occupataRef.current) return;
    occupataRef.current = true;
    setInCorso(true);
    setBounce((n) => n + 1);
    salvaScelta(userId, vuoleAttive, true);
    try {
      if (sincronizzazioneRef.current) await sincronizzazioneRef.current.catch(() => {});
      if (!vuoleAttive) {
        setAttive(false);
        mostraPopUp('notifiche disattivate');
        if (supportate()) {
          const registrazione = await registrazioneSW().catch(() => null);
          const sub = await registrazione?.pushManager.getSubscription().catch(() => null);
          if (sub) await sub.unsubscribe().catch(() => {});
        }
        await chiamaApi({
          azione: 'scelta', dispositivoId: idDispositivo(), attive: false, userAgent: navigator.userAgent,
        }, userId, endpoint)
          .then(() => salvaScelta(userId, false))
          .catch(() => { /* resta pendente: la sync la invia, mai riaccensione */ });
        return;
      }
      if (!supportate()) {
        setAttive(false);
        await chiamaApi({
          azione: 'scelta', dispositivoId: idDispositivo(), attive: true, userAgent: navigator.userAgent,
        }, userId, endpoint)
          .then(() => salvaScelta(userId, true))
          .catch(() => { /* resta pendente */ });
        const iphone = /iphone|ipad|ipod/i.test(navigator.userAgent);
        mostraPopUp('notifiche disattivate', iphone
          ? 'Aggiungi l\'app alla schermata Home, poi tocca la campanella.'
          : 'Questo browser non supporta le notifiche.');
        return;
      }
      const permesso = await Notification.requestPermission();
      if (permesso !== 'granted') {
        setAttive(false);
        await chiamaApi({
          azione: 'scelta', dispositivoId: idDispositivo(), attive: true, userAgent: navigator.userAgent,
        }, userId, endpoint)
          .then(() => salvaScelta(userId, true))
          .catch(() => { /* resta pendente */ });
        mostraPopUp('notifiche disattivate', 'Permesso non concesso nelle impostazioni del telefono.');
        return;
      }
      const stato = await chiamaApi({ azione: 'stato', dispositivoId: idDispositivo() }, userId, endpoint);
      await attivaConChiave(stato.chiavePubblica);
      salvaScelta(userId, true);
      setAttive(true);
      mostraPopUp('notifiche attivate');
    } catch (e) {
      if (vuoleAttive) {
        setAttive(false);
        mostraPopUp('notifiche disattivate', traduciErrore(e, { esito: 'Notifiche non attivate' }));
      }
    } finally {
      occupataRef.current = false;
      setInCorso(false);
    }
  };

  const rispondiRichiesta = async (si) => {
    if (rispondendo || occupataRef.current) return;
    setRispondendo(true);
    setRichiestaErrore('');
    try {
      const esito = await chiamaApi(
        { azione: 'risposta-richiesta', token: tokenRichiesta(userId) }, userId, endpoint,
      );
      setRichiestaAperta(false);
      if (esito?.consumata === true) eseguiScelta(si);
    } catch {
      setRichiestaErrore('Risposta non salvata: controlla la connessione e riprova.');
    } finally {
      setRispondendo(false);
    }
  };

  return (
    <span data-popup-sul-posto style={{ position: 'relative', display: 'inline-flex' }}>
      {/* Bounce locale, fuori dal gestore globale (data-bounce="0"):
          l'attivazione chiama Notification.requestPermission() e
          deve partire dal tocco vero, senza il ritardo di 320ms e
          il click rigiocato del gestore unico, che su iPhone
          rischia di perdere il gesto utente per il permesso. Il
          bounce resta quello di sempre, anche quando la scelta
          parte dal riquadro SI/NO. */}
      <button
        ref={tastoCampanellaRef}
        key={bounce}
        type="button"
        data-bounce="0"
        className={bounce ? 'tasto-bounce' : undefined}
        onClick={() => eseguiScelta(!attive)}
        disabled={inCorso}
        title={attive ? 'Notifiche attivate' : 'Notifiche disattivate'}
        aria-label={attive ? 'Notifiche attivate, tocca per disattivarle' : 'Notifiche disattivate, tocca per attivarle'}
        aria-pressed={attive}
        style={{ background: 'none', border: contornoPieno ? '1px solid #fff' : '1px solid rgba(255,255,255,.5)', color: '#fff', borderRadius: 'var(--radius-tasto)', height: altezza, minHeight: altezza, padding: '0 8px', fontSize: 11, cursor: inCorso ? 'wait' : 'pointer', display: 'inline-flex', alignItems: 'center', justifyContent: 'center', boxSizing: 'border-box', opacity: attive ? (inCorso ? 0.6 : 1) : 0.35 }}
      >
        <IconaCampanella sbarrata={!attive} />
      </button>
      {popUp && (
        <PopupSulPosto
          ancora={tastoCampanellaRef}
          allineamento="destra"
          scarto={8}
          role="status"
          stile={{ background: GRADIENTE_BORDEAUX, color: '#d3d3d3', border: '1px solid #d3d3d3', borderRadius: 8, padding: '7px 10px', fontSize: 12, fontWeight: 700, whiteSpace: 'nowrap', boxShadow: '0 4px 14px rgba(0,0,0,.35)', textAlign: 'center' }}
        >
          {popUp.testo}
          {popUp.dettaglio && (
            <span style={{ display: 'block', fontWeight: 400, fontSize: 11, color: '#d3d3d3', whiteSpace: 'normal', width: 190, marginTop: 2 }}>{popUp.dettaglio}</span>
          )}
        </PopupSulPosto>
      )}
      {richiestaAperta && (
        <span
          className="richiesta-notifiche-sfondo"
          data-popup-centrale="1"
          data-no-pull-refresh="1"
          style={{ position: 'fixed', inset: 0, zIndex: 450, background: 'rgba(26,0,0,.72)', display: 'flex', alignItems: 'center', justifyContent: 'center', padding: 18, boxSizing: 'border-box', touchAction: 'none', overscrollBehavior: 'none' }}
        >
          <span
            className="richiesta-notifiche"
            role="dialog"
            aria-modal="true"
            aria-labelledby="richiesta-notifiche-titolo"
            style={{ display: 'block', width: '100%', maxWidth: 360, background: '#fff', border: '2px solid #4d0000', borderRadius: 16, padding: '22px 18px 18px', boxSizing: 'border-box', boxShadow: '0 12px 36px rgba(0,0,0,.45)', textAlign: 'center' }}
          >
            <span id="richiesta-notifiche-titolo" className="richiesta-notifiche-titolo popup-centrale-titolo" style={{ display: 'block', fontSize: 21, lineHeight: 1.2, marginBottom: 16 }}>
              Attivare le notifiche?
            </span>
            <span style={{ display: 'flex', gap: 10 }}>
              <button
                type="button"
                className="btn richiesta-notifiche-si"
                disabled={inCorso || rispondendo}
                onClick={() => rispondiRichiesta(true)}
                style={{ flex: 1, minHeight: 48, fontSize: 16, cursor: 'pointer' }}
              >
                SI
              </button>
              <button
                type="button"
                className="btn secondario richiesta-notifiche-no"
                disabled={inCorso || rispondendo}
                onClick={() => rispondiRichiesta(false)}
                style={{ flex: 1, minHeight: 48, fontSize: 16, cursor: 'pointer' }}
              >
                NO
              </button>
            </span>
            {richiestaErrore && (
              <span role="alert" style={{ display: 'block', fontSize: 12, lineHeight: 1.4, marginTop: 12, color: '#8a1f1f' }}>
                {richiestaErrore}
              </span>
            )}
            <span className="richiesta-notifiche-testo popup-centrale-sottotitolo" style={{ display: 'block', fontSize: 12, lineHeight: 1.45, marginTop: 16 }}>
              Attiva le notifiche per ricevere avvisi importanti e nuovi messaggi del coach in chat. Se scegli di non attivarle adesso, puoi farlo in un secondo momento cliccando sulla campana in alto a destra nella schermata home
            </span>
          </span>
        </span>
      )}
    </span>
  );
}
