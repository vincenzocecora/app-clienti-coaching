'use client';

import { useCallback, useEffect, useRef, useState } from 'react';
import { supabase } from '../lib/supabase';

// Campanella notifiche in home cliente, alto a destra vicino ad Aggiorna.
// Click: effetto bounce + attiva/disattiva le notifiche push/banner del
// telefono (permesso del cliente) con piccolo pop-up sul posto:
// "notifiche attivate" / "notifiche disattivate". Attive: campanella.
// Disattivate: campanella sbarrata. iPhone: serve app in schermata Home
// (iOS 16.4+); Android: Chrome o app installata.
// Al primo accesso assoluto da approvato, e di nuovo dopo che un account
// disattivato viene riapprovato dal coach, la home passa
// richiediIniziale=true (profiles.richiedi_notifiche) e compare il
// riquadro pop-up SI/NO. La risposta viene segnata sul server in ogni
// caso, così la domanda non ricompare a ogni accesso: resta la
// campanella per cambiare idea.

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
  && 'PushManager' in window
  && 'Notification' in window;

function chiaveInByte(base64Url) {
  const padding = '='.repeat((4 - (base64Url.length % 4)) % 4);
  const base64 = (base64Url + padding).replace(/-/g, '+').replace(/_/g, '/');
  const grezzo = window.atob(base64);
  return Uint8Array.from([...grezzo].map((c) => c.charCodeAt(0)));
}

async function registrazioneSW() {
  const esistente = await navigator.serviceWorker.getRegistration('/');
  if (!esistente) await navigator.serviceWorker.register('/sw.js');
  return Promise.race([
    navigator.serviceWorker.ready,
    new Promise((_, rifiuta) => setTimeout(() => rifiuta(new Error('Service worker non pronto.')), 10000)),
  ]);
}

async function chiamaApi(corpo) {
  const { data: { session } } = await supabase.auth.getSession();
  if (!session?.access_token) throw new Error('Sessione non attiva.');
  const risposta = await fetch('/api/cliente/notifiche', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${session.access_token}` },
    body: JSON.stringify(corpo),
  });
  const dati = await risposta.json().catch(() => ({}));
  if (!risposta.ok) throw new Error(dati.errore || 'Operazione notifiche non riuscita.');
  return dati;
}

export default function CampanellaNotifiche({ richiediIniziale = false }) {
  const [attive, setAttive] = useState(false);
  const [inCorso, setInCorso] = useState(false);
  const [popUp, setPopUp] = useState(null); // { testo, dettaglio }
  const [bounce, setBounce] = useState(0);
  const [richiestaAperta, setRichiestaAperta] = useState(false);
  const timerPopUp = useRef(null);
  // Una scelta esplicita (campanella o SI/NO) vince sul riallineamento
  // iniziale in background: senza, un NO dato subito potrebbe essere
  // scavalcato dalla subscription ritrovata un attimo dopo.
  const interazioneRef = useRef(false);

  // Riquadro del primo accesso / riapprovazione. Offline non si chiede:
  // la risposta non potrebbe essere segnata sul server e la domanda
  // resterebbe per il prossimo accesso online.
  useEffect(() => {
    if (richiediIniziale && navigator.onLine) setRichiestaAperta(true);
  }, [richiediIniziale]);

  const mostraPopUp = useCallback((testo, dettaglio = '') => {
    setPopUp({ testo, dettaglio });
    clearTimeout(timerPopUp.current);
    timerPopUp.current = setTimeout(() => setPopUp(null), dettaglio ? 4500 : 2500);
  }, []);

  useEffect(() => () => clearTimeout(timerPopUp.current), []);

  // Stato iniziale: permesso concesso + subscription presente + attiva
  // sul server per questo cliente. Se il server l'ha persa (migrazione,
  // cambio account sullo stesso telefono) si riallinea in silenzio.
  useEffect(() => {
    let annullato = false;
    (async () => {
      try {
        if (!supportate() || Notification.permission !== 'granted') return;
        const registrazione = await registrazioneSW();
        const subscription = await registrazione.pushManager.getSubscription();
        if (!subscription || annullato || interazioneRef.current) return;
        const stato = await chiamaApi({ azione: 'stato', endpoint: subscription.endpoint });
        if (annullato || interazioneRef.current) return;
        if (stato.attiva) { setAttive(true); return; }
        await chiamaApi({ azione: 'attiva', subscription: subscription.toJSON(), userAgent: navigator.userAgent });
        if (!annullato && !interazioneRef.current) setAttive(true);
      } catch { /* resta sbarrata: si riattiva col click */ }
    })();
    return () => { annullato = true; };
  }, []);

  const attiva = async () => {
    if (!supportate()) {
      const iphone = /iphone|ipad|ipod/i.test(navigator.userAgent);
      mostraPopUp('notifiche disattivate', iphone
        ? 'Aggiungi l\'app alla schermata Home, poi tocca la campanella.'
        : 'Questo browser non supporta le notifiche.');
      return;
    }
    const permesso = await Notification.requestPermission();
    if (permesso !== 'granted') {
      setAttive(false);
      mostraPopUp('notifiche disattivate', 'Permesso non concesso nelle impostazioni del telefono.');
      return;
    }
    const registrazione = await registrazioneSW();
    let subscription = await registrazione.pushManager.getSubscription();
    if (!subscription) {
      // La chiave pubblica arriva dal server insieme allo stato.
      const stato = await chiamaApi({ azione: 'stato', endpoint: '' });
      if (!stato.chiavePubblica) throw new Error('Notifiche non ancora configurate sul server.');
      subscription = await registrazione.pushManager.subscribe({
        userVisibleOnly: true,
        applicationServerKey: chiaveInByte(stato.chiavePubblica),
      });
    }
    await chiamaApi({ azione: 'attiva', subscription: subscription.toJSON(), userAgent: navigator.userAgent });
    setAttive(true);
    mostraPopUp('notifiche attivate');
  };

  const disattiva = async () => {
    if (supportate()) {
      const registrazione = await registrazioneSW();
      const subscription = await registrazione.pushManager.getSubscription();
      if (subscription) {
        try { await chiamaApi({ azione: 'disattiva', endpoint: subscription.endpoint }); } catch { /* si disiscrive comunque */ }
        await subscription.unsubscribe();
      }
    }
    setAttive(false);
    mostraPopUp('notifiche disattivate');
  };

  const eseguiScelta = async (vuoleAttive) => {
    if (inCorso) return;
    interazioneRef.current = true;
    // Bounce immediato senza ritardare la richiesta di permesso (Safari
    // la vuole dentro il gesto dell'utente).
    setBounce((n) => n + 1);
    setInCorso(true);
    try {
      if (vuoleAttive) await attiva();
      else await disattiva();
    } catch (e) {
      setAttive(false);
      mostraPopUp('notifiche disattivate', String(e?.message || e).slice(0, 120));
    } finally {
      setInCorso(false);
    }
  };

  const alClick = () => eseguiScelta(!attive);

  // Risposta al riquadro SI/NO: si segna subito sul server (in parallelo,
  // senza ritardare la richiesta di permesso del SI) e si applica la
  // scelta. NO disattiva anche un'eventuale subscription già attiva su
  // questo telefono. Se la segnatura fallisce, la domanda ricomparirà
  // al prossimo accesso invece di restare senza risposta registrata.
  const rispondiRichiesta = (si) => {
    if (inCorso) return;
    setRichiestaAperta(false);
    chiamaApi({ azione: 'risposta-richiesta' }).catch(() => { /* si richiede al prossimo accesso */ });
    eseguiScelta(si);
  };

  return (
    <span style={{ position: 'relative', display: 'inline-flex' }}>
      <button
        key={bounce}
        type="button"
        className={bounce ? 'tasto-bounce' : undefined}
        onClick={alClick}
        disabled={inCorso}
        title={attive ? 'Notifiche attivate' : 'Notifiche disattivate'}
        aria-label={attive ? 'Notifiche attivate, tocca per disattivarle' : 'Notifiche disattivate, tocca per attivarle'}
        aria-pressed={attive}
        style={{ background: 'none', border: '1px solid rgba(255,255,255,.5)', color: '#fff', borderRadius: 6, height: 26, padding: '0 8px', fontSize: 11, cursor: inCorso ? 'wait' : 'pointer', display: 'inline-flex', alignItems: 'center', justifyContent: 'center', boxSizing: 'border-box', opacity: inCorso ? 0.6 : 1 }}
      >
        <IconaCampanella sbarrata={!attive} />
      </button>
      {popUp && (
        <span
          role="status"
          style={{ position: 'absolute', top: 'calc(100% + 8px)', right: 0, zIndex: 60, background: '#fff', color: '#4d0000', border: '1px solid #4d0000', borderRadius: 8, padding: '7px 10px', fontSize: 12, fontWeight: 700, whiteSpace: 'nowrap', boxShadow: '0 4px 14px rgba(0,0,0,.35)', textAlign: 'center' }}
        >
          {popUp.testo}
          {popUp.dettaglio && (
            <span style={{ display: 'block', fontWeight: 400, fontSize: 11, color: '#555', whiteSpace: 'normal', width: 190, marginTop: 2 }}>{popUp.dettaglio}</span>
          )}
        </span>
      )}
      {richiestaAperta && (
        <span
          className="richiesta-notifiche-sfondo"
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
            <span id="richiesta-notifiche-titolo" className="richiesta-notifiche-titolo" style={{ display: 'block', fontSize: 21, fontWeight: 800, lineHeight: 1.2, marginBottom: 16 }}>
              Attivare le notifiche?
            </span>
            <span style={{ display: 'flex', gap: 10 }}>
              <button
                type="button"
                className="btn richiesta-notifiche-si"
                disabled={inCorso}
                onClick={() => rispondiRichiesta(true)}
                style={{ flex: 1, minHeight: 48, fontSize: 16, cursor: 'pointer' }}
              >
                SI
              </button>
              <button
                type="button"
                className="btn secondario richiesta-notifiche-no"
                disabled={inCorso}
                onClick={() => rispondiRichiesta(false)}
                style={{ flex: 1, minHeight: 48, fontSize: 16, cursor: 'pointer' }}
              >
                NO
              </button>
            </span>
            <span className="richiesta-notifiche-testo" style={{ display: 'block', fontSize: 12, lineHeight: 1.45, marginTop: 16 }}>
              Attiva le notifiche per ricevere avvisi importanti e promemoria dei check in chat. Se scegli di non attivarle adesso, puoi farlo in un secondo momento cliccando sulla campana in alto a destra nella schermata home
            </span>
          </span>
        </span>
      )}
    </span>
  );
}
