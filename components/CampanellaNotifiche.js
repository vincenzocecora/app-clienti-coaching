'use client';

import { useCallback, useEffect, useRef, useState } from 'react';
import { fetchAutenticata } from '../lib/sessione-api';

// Campanella notifiche ricostruita da zero (2026-12-18).
// Home cliente, destra di Aggiorna: bounce al tocco, attiva normale,
// disattiva sbarrata al 35% (bordi inclusi), piccolo pop-up bordeaux
// con testo/bordo grigio chiaro sul posto.
// Scelta persistente account+dispositivo sul server (una tabella,
// notifiche_dispositivi) e ricordata sul telefono per il primo paint
// senza flash: logout, app chiusa e refresh non la azzerano.
// Chiave pubblica VAPID sempre dal server, subscription ricreata
// fresca a ogni attivazione esplicita: niente subscription vecchie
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

async function registrazioneSW() {
  let registrazione = await navigator.serviceWorker.getRegistration('/');
  if (!registrazione) {
    registrazione = await navigator.serviceWorker.register('/sw.js', { scope: '/', updateViaCache: 'none' });
  } else {
    registrazione.update().catch(() => { /* resta il worker attuale */ });
  }
  await navigator.serviceWorker.ready;
  registrazione = await navigator.serviceWorker.getRegistration('/') || registrazione;
  if (!('pushManager' in registrazione)) throw new Error('Questo browser non supporta le notifiche.');
  return registrazione;
}

async function chiamaApi(corpo, userId, endpoint = '/api/cliente/notifiche') {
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
  return dati;
}

// Subscription fresca con la chiave pubblica del server: la vecchia
// viene sempre disiscritta prima. È il punto che elimina subscription
// create con chiavi precedenti o copie Home riaggiunte.
async function subscriptionFresca(chiavePubblica) {
  if (!chiavePubblica) throw new Error('Notifiche non ancora configurate sul server.');
  const registrazione = await registrazioneSW();
  const esistente = await registrazione.pushManager.getSubscription();
  if (esistente) {
    try { await esistente.unsubscribe(); } catch { /* ricrea comunque */ }
  }
  return registrazione.pushManager.subscribe({
    userVisibleOnly: true,
    applicationServerKey: chiaveInByte(chiavePubblica),
  });
}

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
  const [richiestaErrore, setRichiestaErrore] = useState('');
  const [rispondendo, setRispondendo] = useState(false);
  const timerPopUp = useRef(null);
  const occupataRef = useRef(false);
  const sincronizzandoRef = useRef(false);
  const sincronizzazioneRef = useRef(null);
  const utenteRef = useRef(userId);
  utenteRef.current = userId;

  const mostraPopUp = useCallback((testo, dettaglio = '') => {
    if (testo === 'notifiche disattivate') {
      try { navigator.clearAppBadge?.().catch(() => {}); } catch { /* non supportato */ }
    }
    setPopUp({ testo, dettaglio });
    clearTimeout(timerPopUp.current);
    timerPopUp.current = setTimeout(() => setPopUp(null), dettaglio ? 4500 : 2500);
  }, []);

  useEffect(() => () => clearTimeout(timerPopUp.current), []);

  // Cambio account stesso telefono: icona dalla scelta del nuovo.
  const utentePrecedenteRef = useRef(userId);
  useEffect(() => {
    if (utentePrecedenteRef.current === userId) return;
    utentePrecedenteRef.current = userId;
    setPopUp(null);
    setRichiestaAperta(false);
    setAttive(leggiScelta(userId) === 'attive' && permessoConcesso());
  }, [userId]);

  const attivaConChiave = useCallback(async (chiavePubblica) => {
    const subscription = await subscriptionFresca(chiavePubblica);
    const esito = await chiamaApi({
      azione: 'attiva',
      dispositivoId: idDispositivo(),
      subscription: subscription.toJSON(),
      userAgent: navigator.userAgent,
    }, userId, endpoint);
    if (esito?.ok !== true || esito?.salvata !== true) {
      throw new Error('Salvataggio notifiche non confermato dal server.');
    }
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
        await attivaConChiave(stato.chiavePubblica);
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
        mostraPopUp('notifiche disattivate', String(e?.message || e).slice(0, 120));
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
    <span style={{ position: 'relative', display: 'inline-flex' }}>
      <button
        key={bounce}
        type="button"
        className={bounce ? 'tasto-bounce' : undefined}
        onClick={() => eseguiScelta(!attive)}
        disabled={inCorso}
        title={attive ? 'Notifiche attivate' : 'Notifiche disattivate'}
        aria-label={attive ? 'Notifiche attivate, tocca per disattivarle' : 'Notifiche disattivate, tocca per attivarle'}
        aria-pressed={attive}
        style={{ background: 'none', border: '1px solid rgba(255,255,255,.5)', color: '#fff', borderRadius: 6, height: altezza, minHeight: altezza, padding: '0 8px', fontSize: 11, cursor: inCorso ? 'wait' : 'pointer', display: 'inline-flex', alignItems: 'center', justifyContent: 'center', boxSizing: 'border-box', opacity: attive ? (inCorso ? 0.6 : 1) : 0.35 }}
      >
        <IconaCampanella sbarrata={!attive} />
      </button>
      {popUp && (
        <span
          role="status"
          style={{ position: 'absolute', top: 'calc(100% + 8px)', right: 0, zIndex: 60, background: '#4d0000', color: '#d3d3d3', border: '1px solid #d3d3d3', borderRadius: 8, padding: '7px 10px', fontSize: 12, fontWeight: 700, whiteSpace: 'nowrap', boxShadow: '0 4px 14px rgba(0,0,0,.35)', textAlign: 'center' }}
        >
          {popUp.testo}
          {popUp.dettaglio && (
            <span style={{ display: 'block', fontWeight: 400, fontSize: 11, color: '#d3d3d3', whiteSpace: 'normal', width: 190, marginTop: 2 }}>{popUp.dettaglio}</span>
          )}
        </span>
      )}
      {richiestaAperta && (
        <span
          className="richiesta-notifiche-sfondo"
          data-no-pull-refresh="1"
          role="dialog" aria-modal="true" style={{ position: 'fixed', inset: 0, zIndex: 450, background: 'rgba(26,0,0,.72)', display: 'flex', alignItems: 'center', justifyContent: 'center', padding: 18, boxSizing: 'border-box', touchAction: 'none', overscrollBehavior: 'none' }}
        >
          <span
            className="richiesta-notifiche"
            role="dialog"
            aria-modal="true"
            aria-labelledby="richiesta-notifiche-titolo"
            style={{ display: 'block', width: '100%', maxWidth: 360, background: '#fff', border: '2px solid #4d0000', borderRadius: 16, padding: '22px 18px 18px', boxSizing: 'border-box', boxShadow: '0 12px 36px rgba(0,0,0,.45)', textAlign: 'center' }}
          >
            <span id="richiesta-notifiche-titolo" className="richiesta-notifiche-titolo" style={{ display: 'block', fontSize: 21, fontWeight: 800, lineHeight: 1.2, marginBottom: 16 }}>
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
            <span className="richiesta-notifiche-testo" style={{ display: 'block', fontSize: 12, lineHeight: 1.45, marginTop: 16 }}>
              Attiva le notifiche per ricevere avvisi importanti e nuovi messaggi del coach in chat. Se scegli di non attivarle adesso, puoi farlo in un secondo momento cliccando sulla campana in alto a destra nella schermata home
            </span>
          </span>
        </span>
      )}
    </span>
  );
}
