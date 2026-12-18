'use client';

import { useCallback, useEffect, useRef, useState } from 'react';
import { supabase } from '../lib/supabase';

// Campanella notifiche in home cliente, alto a destra vicino ad Aggiorna.
// Click: effetto bounce + attiva/disattiva le notifiche push/banner del
// telefono (permesso del cliente) con piccolo pop-up sul posto:
// "notifiche attivate" / "notifiche disattivate". Attive: campanella
// normale. Disattivate: campanella sbarrata. iPhone: serve app in
// schermata Home (iOS 16.4+); Android: Chrome o app installata.
// Al primo accesso assoluto da approvato, e di nuovo dopo che un account
// disattivato viene riapprovato dal coach, la home passa
// richiediIniziale=true (profiles.richiedi_notifiche) e compare il
// riquadro pop-up SI/NO. La risposta viene segnata sul server in ogni
// caso, così la domanda non ricompare a ogni accesso: resta la
// campanella per cambiare idea.
//
// Stato icona: la scelta fatta su questo telefono viene ricordata per
// cliente in localStorage (solo "attive"/"disattivate", nessun dato
// personale) e NON viene cancellata al logout. Così a refresh e a
// riaccesso la campanella è subito normale se le notifiche sono attive
// e sbarrata se sono disattive, senza dipendere dall'esito di una
// verifica asincrona sul server: quella serve solo a riallineare la
// subscription (ricrearla se il browser l'ha persa, risalvarla sul
// server se manca) e un suo fallimento temporaneo non deve far tornare
// la barra su notifiche già attive sul telefono.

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
  && 'Notification' in window;

const permessoConcesso = () => supportate() && Notification.permission === 'granted';

const chiavePreferenza = (userId) => `notifiche-campanella:${userId}`;

function leggiPreferenza(userId) {
  if (!userId) return null;
  try {
    const valore = window.localStorage.getItem(chiavePreferenza(userId));
    return valore === 'attive' || valore === 'disattivate' ? valore : null;
  } catch { return null; }
}

function salvaPreferenza(userId, valore) {
  if (!userId) return;
  try { window.localStorage.setItem(chiavePreferenza(userId), valore); } catch { /* storage non disponibile */ }
}

function chiaveInByte(base64Url) {
  const padding = '='.repeat((4 - (base64Url.length % 4)) % 4);
  const base64 = (base64Url + padding).replace(/-/g, '+').replace(/_/g, '/');
  const grezzo = window.atob(base64);
  return Uint8Array.from([...grezzo].map((c) => c.charCodeAt(0)));
}

async function registrazioneSW() {
  let registrazione = await navigator.serviceWorker.getRegistration('/');
  if (!registrazione) registrazione = await navigator.serviceWorker.register('/sw.js', { scope: '/' });
  if (!('pushManager' in registrazione)) throw new Error('Questo browser non supporta le notifiche.');
  if (registrazione.active) return registrazione;
  // Dopo un aggiornamento del service worker la registrazione può essere
  // ancora in installazione: aspetta quel worker preciso invece di
  // navigator.serviceWorker.ready, che può restare in attesa o dare una
  // registrazione diversa e far risultare le notifiche disattive.
  const worker = registrazione.installing || registrazione.waiting;
  if (!worker) return registrazione;
  await Promise.race([
    new Promise((risolvi, rifiuta) => {
      const suCambio = () => {
        if (worker.state === 'activated') { worker.removeEventListener('statechange', suCambio); risolvi(); }
        if (worker.state === 'redundant') { worker.removeEventListener('statechange', suCambio); rifiuta(new Error('Service worker non pronto.')); }
      };
      worker.addEventListener('statechange', suCambio);
      suCambio();
    }),
    new Promise((_, rifiuta) => setTimeout(() => rifiuta(new Error('Service worker non pronto.')), 10000)),
  ]);
  return registrazione;
}

async function chiamaApi(corpo, riprova = true) {
  const { data: { session } } = await supabase.auth.getSession();
  if (!session?.access_token) throw new Error('Sessione non attiva.');
  const risposta = await fetch('/api/cliente/notifiche', {
    method: 'POST',
    cache: 'no-store',
    headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${session.access_token}` },
    body: JSON.stringify(corpo),
  });
  // A refresh/riaccesso il token in memoria può essere appena scaduto:
  // aggiorna la sessione e riprova una volta, invece di lasciare la
  // campanella sbarrata fino al prossimo click.
  if (risposta.status === 401 && riprova) {
    const { error } = await supabase.auth.refreshSession();
    if (!error) return chiamaApi(corpo, false);
  }
  const dati = await risposta.json().catch(() => ({}));
  if (!risposta.ok) throw new Error(dati.errore || 'Operazione notifiche non riuscita.');
  return dati;
}

async function creaSubscription(registrazione) {
  // La chiave pubblica arriva dal server insieme allo stato.
  const stato = await chiamaApi({ azione: 'stato', endpoint: '' });
  if (!stato.chiavePubblica) throw new Error('Notifiche non ancora configurate sul server.');
  return registrazione.pushManager.subscribe({
    userVisibleOnly: true,
    applicationServerKey: chiaveInByte(stato.chiavePubblica),
  });
}

const salvaSulServer = (subscription) => chiamaApi({
  azione: 'attiva',
  subscription: subscription.toJSON(),
  userAgent: navigator.userAgent,
});

export default function CampanellaNotifiche({ richiediIniziale = false, userId = null }) {
  // La home monta la campanella solo dopo il caricamento lato client,
  // quindi lo stato iniziale può già leggere la scelta ricordata sul
  // telefono: niente barra transitoria a refresh/riaccesso se attive.
  const [attive, setAttive] = useState(
    () => leggiPreferenza(userId) === 'attive' && permessoConcesso(),
  );
  const [inCorso, setInCorso] = useState(false);
  const [popUp, setPopUp] = useState(null); // { testo, dettaglio }
  const [bounce, setBounce] = useState(0);
  const [richiestaAperta, setRichiestaAperta] = useState(false);
  const timerPopUp = useRef(null);
  const timerRiprova = useRef(null);
  const inCorsoRef = useRef(false);
  // Ogni scelta esplicita e ogni sincronizzazione prendono un numero
  // crescente: un controllo partito prima (refresh, ritorno in primo
  // piano) non può più cambiare l'icona dopo che il cliente ha scelto.
  const generazioneRef = useRef(0);
  const sincronizzazioneRef = useRef(null);
  const tentativiRiprovaRef = useRef(0);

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

  useEffect(() => () => {
    clearTimeout(timerPopUp.current);
    clearTimeout(timerRiprova.current);
  }, []);

  // Applica subito lo stato all'icona e ricorda la scelta sul telefono.
  const applicaStato = useCallback((nuoveAttive) => {
    setAttive(nuoveAttive);
    salvaPreferenza(userId, nuoveAttive ? 'attive' : 'disattivate');
  }, [userId]);

  // Riallineamento in background a mount/refresh/riaccesso e a ogni
  // ritorno online o in primo piano. Regole:
  // - scelta "disattivate" ricordata: sbarrata, mai riattivare da soli
  //   (il permesso del telefono resta concesso anche dopo la disattiva,
  //   quindi senza questa memoria il refresh riaccenderebbe tutto);
  // - scelta "attive" ricordata + permesso concesso: normale subito,
  //   poi si ricrea la subscription se il browser l'ha persa e la si
  //   risalva sul server; un errore qui non rimette la barra;
  // - nessuna scelta ricordata (clienti che avevano già attivato prima
  //   di questa memoria): permesso concesso + subscription presente
  //   vuol dire attive, normale e scelta ricordata da ora in poi;
  //   senza subscription resta sbarrata finché non tocca la campanella.
  const sincronizza = useCallback(() => {
    if (!userId || inCorsoRef.current) return Promise.resolve();
    if (sincronizzazioneRef.current) return sincronizzazioneRef.current;
    const generazione = ++generazioneRef.current;
    const ancoraValida = () => generazione === generazioneRef.current && !inCorsoRef.current;
    const lavoro = (async () => {
      const preferenza = leggiPreferenza(userId);
      if (preferenza === 'disattivate' || !permessoConcesso()) {
        if (ancoraValida()) setAttive(false);
        return;
      }
      // Normale immediata per chi aveva già scelto di attivarle: la
      // verifica sotto conferma/ripara, non decide l'icona.
      if (preferenza === 'attive' && ancoraValida()) setAttive(true);
      let subscription = null;
      try {
        const registrazione = await registrazioneSW();
        subscription = await registrazione.pushManager.getSubscription();
        if (!ancoraValida()) return;
        if (!subscription) {
          if (preferenza !== 'attive') { setAttive(false); return; }
          subscription = await creaSubscription(registrazione);
          if (!ancoraValida()) return;
        }
        // Subscription presente sul telefono = notifiche attive: icona
        // normale prima ancora di parlare col server.
        setAttive(true);
        if (preferenza !== 'attive') salvaPreferenza(userId, 'attive');
        await salvaSulServer(subscription);
        tentativiRiprovaRef.current = 0;
      } catch {
        // Errore temporaneo (rete, sessione, service worker): se sul
        // telefono risultano attive l'icona resta normale e si riprova
        // al ritorno online/in primo piano o tra poco.
        if (!ancoraValida()) return;
        if (preferenza === 'attive' || subscription) {
          setAttive(true);
          // Riprova automatica limitata: oltre, restano ritorno online,
          // primo piano, riaccesso e refresh, senza martellare il server
          // se la configurazione push avesse un problema permanente.
          if (tentativiRiprovaRef.current < 5) {
            tentativiRiprovaRef.current += 1;
            clearTimeout(timerRiprova.current);
            timerRiprova.current = setTimeout(() => sincronizza(), 15000);
          }
        } else {
          setAttive(false);
        }
      }
    })();
    const promessa = lavoro.finally(() => {
      if (sincronizzazioneRef.current === promessa) sincronizzazioneRef.current = null;
    });
    sincronizzazioneRef.current = promessa;
    return promessa;
  }, [userId]);

  useEffect(() => {
    sincronizza();
    const suVisibile = () => { if (document.visibilityState === 'visible') sincronizza(); };
    window.addEventListener('online', sincronizza);
    window.addEventListener('pageshow', sincronizza);
    window.addEventListener('focus', sincronizza);
    document.addEventListener('visibilitychange', suVisibile);
    // Riaccesso/token rinnovato: riprova il riallineamento con la
    // sessione fresca invece di restare sbarrata fino al refresh.
    const { data: listener } = supabase.auth.onAuthStateChange((evento) => {
      if (evento === 'SIGNED_IN' || evento === 'TOKEN_REFRESHED') sincronizza();
    });
    return () => {
      window.removeEventListener('online', sincronizza);
      window.removeEventListener('pageshow', sincronizza);
      window.removeEventListener('focus', sincronizza);
      document.removeEventListener('visibilitychange', suVisibile);
      listener?.subscription?.unsubscribe();
    };
  }, [sincronizza]);

  const attiva = async () => {
    if (!supportate()) {
      const iphone = /iphone|ipad|ipod/i.test(navigator.userAgent);
      setAttive(false);
      mostraPopUp('notifiche disattivate', iphone
        ? 'Aggiungi l\'app alla schermata Home, poi tocca la campanella.'
        : 'Questo browser non supporta le notifiche.');
      return;
    }
    const permesso = await Notification.requestPermission();
    if (permesso !== 'granted') {
      applicaStato(false);
      mostraPopUp('notifiche disattivate', 'Permesso non concesso nelle impostazioni del telefono.');
      return;
    }
    // Da qui la volontà è "attive": ricordala subito, così anche se la
    // creazione della subscription o il salvataggio sul server falliscono
    // a metà, refresh e riaccesso riprovano da soli invece di mostrare
    // la barra come se il cliente avesse disattivato.
    salvaPreferenza(userId, 'attive');
    const registrazione = await registrazioneSW();
    let subscription = await registrazione.pushManager.getSubscription();
    if (!subscription) subscription = await creaSubscription(registrazione);
    // Subscription attiva sul telefono: campanella normale e pop-up
    // subito, senza aspettare il server.
    setAttive(true);
    mostraPopUp('notifiche attivate');
    try {
      await salvaSulServer(subscription);
    } catch {
      // L'icona resta normale (sul telefono sono attive): il salvataggio
      // sul server viene riprovato in background.
      mostraPopUp('notifiche attivate', 'Sincronizzazione col server in corso.');
      clearTimeout(timerRiprova.current);
      timerRiprova.current = setTimeout(() => sincronizza(), 15000);
    }
  };

  const disattiva = async () => {
    // Sbarrata e scelta ricordata subito, prima di rete e disiscrizione:
    // refresh o riaccesso immediati non devono farla tornare normale.
    applicaStato(false);
    mostraPopUp('notifiche disattivate');
    if (!supportate()) return;
    const registrazione = await registrazioneSW();
    const subscription = await registrazione.pushManager.getSubscription();
    if (subscription) {
      try { await chiamaApi({ azione: 'disattiva', endpoint: subscription.endpoint }); } catch { /* si disiscrive comunque */ }
      await subscription.unsubscribe();
    }
  };

  const eseguiScelta = async (vuoleAttive) => {
    if (inCorsoRef.current) return;
    // Invalida ogni sincronizzazione partita prima della scelta.
    generazioneRef.current += 1;
    sincronizzazioneRef.current = null;
    tentativiRiprovaRef.current = 0;
    clearTimeout(timerRiprova.current);
    // Bounce immediato senza ritardare la richiesta di permesso (Safari
    // la vuole dentro il gesto dell'utente).
    setBounce((n) => n + 1);
    inCorsoRef.current = true;
    setInCorso(true);
    try {
      if (vuoleAttive) await attiva();
      else await disattiva();
    } catch (e) {
      // Non rimettere la barra a prescindere: se il cliente ha scelto di
      // attivarle e il permesso è concesso, l'icona segue la scelta e il
      // riallineamento riprova; sbarrata solo se davvero disattive.
      const restanoAttive = vuoleAttive && leggiPreferenza(userId) === 'attive' && permessoConcesso();
      setAttive(restanoAttive);
      mostraPopUp(
        restanoAttive ? 'notifiche attivate' : 'notifiche disattivate',
        String(e?.message || e).slice(0, 120),
      );
      if (restanoAttive) {
        clearTimeout(timerRiprova.current);
        timerRiprova.current = setTimeout(() => sincronizza(), 15000);
      }
    } finally {
      inCorsoRef.current = false;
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
    if (inCorsoRef.current) return;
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
