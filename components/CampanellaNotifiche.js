'use client';

import { useCallback, useEffect, useRef, useState } from 'react';
import { supabase } from '../lib/supabase';
import { sessioneApi } from '../lib/sessione-api';

// Campanella notifiche in home cliente, alto a destra vicino ad Aggiorna.
// Click: effetto bounce + attiva/disattiva le notifiche push/banner del
// telefono (permesso del cliente) con piccolo pop-up sul posto:
// "notifiche attivate" / "notifiche disattivate". Attive: campanella
// normale. Disattivate: campanella sbarrata. iPhone: serve app in
// schermata Home (iOS 16.4+); Android: Chrome o app installata.
// Al primo accesso assoluto da approvato, e di nuovo dopo che un account
// disattivato viene riapprovato dal coach, la home passa
// richiediIniziale=true (profiles.richiedi_notifiche). Il riquadro
// pop-up SI/NO compare UNA SOLA VOLTA: prima di mostrarlo, il server
// consuma il flag in modo atomico (azione 'richiesta-iniziale'), così
// refresh, accessi successivi e risposte non segnate non possono
// farlo ricomparire. Resta la campanella per cambiare idea.
//
// Stato icona rigoroso: campanella normale e pop-up "notifiche
// attivate" SOLO dopo che il server ha confermato la subscription
// salvata per questo cliente/dispositivo. La scelta ricordata sul
// telefono (localStorage, solo "attive"/"disattivate", nessun dato
// personale, non cancellata al logout) serve a sapere se a
// refresh/riaccesso va ricreata/risalvata la subscription, ma da sola
// non accende mai l'icona: se auth o salvataggio server falliscono,
// la campanella resta sbarrata e niente "attivate".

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

// Le chiamate notifiche sono serializzate: risposta SI/NO, stato,
// attiva e disattiva non devono partire in parallelo con lo stesso
// token né rinnovarlo in concorrenza (refresh token a rotazione:
// rinnovi paralleli = "Accesso non autenticato" a utente dentro).
let codaApiNotifiche = Promise.resolve();

// Consumo del riquadro SI/NO in corso/concluso in questa pagina, per
// cliente: un rimontaggio del componente riusa la stessa richiesta
// invece di consumare due volte, e una volta aperto non si riapre.
const richiesteIniziali = new Map();

async function chiamaApiOra(corpo, userId) {
  const invia = async (session) => fetch('/api/cliente/notifiche', {
    method: 'POST',
    cache: 'no-store',
    headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${session.access_token}` },
    body: JSON.stringify(corpo),
  });

  // Token valido per questo cliente; se è in scadenza viene rinnovato
  // una sola volta in modo condiviso (lib/sessione-api).
  let session = await sessioneApi({ userId });
  let risposta = await invia(session);
  if (risposta.status === 500) {
    // Errore server transitorio (es. verifica profilo): le azioni
    // notifiche sono idempotenti, una riprova breve è sicura e può
    // evitare il falso "notifiche disattivate" in attivazione.
    await new Promise((risolvi) => setTimeout(risolvi, 500));
    risposta = await invia(session);
  }
  if (risposta.status === 401) {
    // Token rifiutato dal server (scaduto/ruotato tra lettura e invio):
    // rinnova escludendo proprio quel token e riprova una volta con il
    // token nuovo restituito dal rinnovo, non rileggendo la sessione.
    session = await sessioneApi({ userId, tokenRifiutato: session.access_token });
    risposta = await invia(session);
  }
  const dati = await risposta.json().catch(() => ({}));
  if (!risposta.ok) throw new Error(dati.errore || 'Operazione notifiche non riuscita.');
  return dati;
}

function chiamaApi(corpo, userId) {
  const lavoro = codaApiNotifiche
    .catch(() => {})
    .then(() => chiamaApiOra(corpo, userId));
  codaApiNotifiche = lavoro.catch(() => {});
  return lavoro;
}

async function creaSubscription(registrazione, userId) {
  // Chiave pubblica VAPID già nel bundle client (NEXT_PUBLIC_*):
  // niente chiamata preliminare al server prima di subscribe, così
  // un errore transitorio della rotta non impedisce nemmeno la
  // creazione della subscription sul telefono. Solo se l'env client
  // manca si chiede la chiave al server insieme allo stato.
  let chiavePubblica = String(process.env.NEXT_PUBLIC_VAPID_PUBLIC_KEY || '').trim();
  if (!chiavePubblica) {
    const stato = await chiamaApi({ azione: 'stato', endpoint: '' }, userId);
    chiavePubblica = stato.chiavePubblica || '';
  }
  if (!chiavePubblica) throw new Error('Notifiche non ancora configurate sul server.');
  return registrazione.pushManager.subscribe({
    userVisibleOnly: true,
    applicationServerKey: chiaveInByte(chiavePubblica),
  });
}

async function salvaSulServer(subscription, userId) {
  const esito = await chiamaApi({
    azione: 'attiva',
    subscription: subscription.toJSON(),
    userAgent: navigator.userAgent,
  }, userId);
  // Niente "attivate" senza conferma esplicita di salvataggio.
  if (esito?.ok !== true || esito?.attiva !== true || esito?.salvata !== true) {
    throw new Error('Salvataggio notifiche non confermato dal server.');
  }
  return esito;
}

export default function CampanellaNotifiche({ richiediIniziale = false, userId = null }) {
  // Sbarrata finché il server non conferma la subscription salvata:
  // la sola scelta ricordata sul telefono non accende l'icona.
  const [attive, setAttive] = useState(false);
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

  // Riquadro del primo accesso assoluto / primo dopo riattivazione.
  // Non si mostra mai direttamente dal flag letto nel profilo (che
  // poteva restare true se la vecchia segnatura della risposta era
  // fallita, es. "accesso non autenticato"): prima il server consuma
  // il flag in modo atomico e solo chi lo consuma lo vede, una volta
  // e basta. Offline o consumo fallito: non si mostra e resta per il
  // prossimo accesso online, senza doppioni.
  useEffect(() => {
    if (!richiediIniziale || !userId) return undefined;
    let annullato = false;
    const tenta = () => {
      if (annullato || !navigator.onLine) return;
      let voce = richiesteIniziali.get(userId);
      if (!voce) {
        voce = { aperta: false, promessa: null };
        voce.promessa = chiamaApi({ azione: 'richiesta-iniziale' }, userId)
          .catch((e) => {
            // Non mostrato: si riprova al ritorno online o al prossimo
            // accesso. Mai mostrarlo senza consumo confermato.
            if (richiesteIniziali.get(userId) === voce) richiesteIniziali.delete(userId);
            throw e;
          });
        richiesteIniziali.set(userId, voce);
      }
      voce.promessa
        .then((esito) => {
          if (!annullato && esito?.mostra === true && !voce.aperta) {
            voce.aperta = true;
            setRichiestaAperta(true);
          }
        })
        .catch(() => { /* riprova a 'online' o al prossimo accesso */ });
    };
    tenta();
    window.addEventListener('online', tenta);
    return () => {
      annullato = true;
      window.removeEventListener('online', tenta);
    };
  }, [richiediIniziale, userId]);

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
  // ritorno online o in primo piano. Regole rigorose:
  // - scelta "disattivate" ricordata: sbarrata, mai riattivare da soli;
  // - scelta "attive" ricordata + permesso concesso: ricrea la
  //   subscription se il browser l'ha persa e la risalva sul server;
  //   normale SOLO dopo la conferma di salvataggio, sbarrata se auth
  //   o salvataggio falliscono (con riprova limitata in background);
  // - nessuna scelta ricordata: normale solo se il server conferma
  //   che questo endpoint è già attivo per questo cliente; mai
  //   salvare da soli una subscription di un altro account/telefono.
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
      let subscription = null;
      try {
        const registrazione = await registrazioneSW();
        subscription = await registrazione.pushManager.getSubscription();
        if (!ancoraValida()) return;
        if (!subscription) {
          if (preferenza !== 'attive') { setAttive(false); return; }
          subscription = await creaSubscription(registrazione, userId);
          if (!ancoraValida()) return;
        }
        if (preferenza === 'attive') {
          await salvaSulServer(subscription, userId);
          if (!ancoraValida()) return;
          setAttive(true);
        } else {
          const stato = await chiamaApi(
            { azione: 'stato', endpoint: subscription.endpoint },
            userId,
          );
          if (!ancoraValida()) return;
          const confermate = stato?.attiva === true;
          setAttive(confermate);
          salvaPreferenza(userId, confermate ? 'attive' : 'disattivate');
        }
        tentativiRiprovaRef.current = 0;
      } catch {
        // Auth/salvataggio non confermati: sbarrata, niente "attivate".
        // La preferenza "attive" resta solo come intenzione da
        // riprovare in background; l'icona si accende alla conferma.
        if (!ancoraValida()) return;
        setAttive(false);
        if ((preferenza === 'attive' || subscription)
          && tentativiRiprovaRef.current < 5) {
          tentativiRiprovaRef.current += 1;
          clearTimeout(timerRiprova.current);
          timerRiprova.current = setTimeout(() => sincronizza(), 15000);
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
      applicaStato(false);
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
    const registrazione = await registrazioneSW();
    let subscription = await registrazione.pushManager.getSubscription();
    if (!subscription) subscription = await creaSubscription(registrazione, userId);
    // Prima il salvataggio confermato dal server, poi icona normale e
    // pop-up "notifiche attivate". Se auth/salvataggio falliscono,
    // l'errore sale a eseguiScelta: sbarrata e "notifiche disattivate".
    await salvaSulServer(subscription, userId);
    applicaStato(true);
    mostraPopUp('notifiche attivate');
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
      try { await chiamaApi({ azione: 'disattiva', endpoint: subscription.endpoint }, userId); } catch { /* si disiscrive comunque */ }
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
      // Qualunque errore in attivazione (auth, subscription, salvataggio
      // server non confermato): sbarrata e "notifiche disattivate" con
      // il motivo. Mai "attivate" senza subscription salvata sul server.
      applicaStato(false);
      mostraPopUp(
        'notifiche disattivate',
        String(e?.message || e).slice(0, 120),
      );
    } finally {
      inCorsoRef.current = false;
      setInCorso(false);
    }
  };

  const alClick = () => eseguiScelta(!attive);

  // Risposta al riquadro SI/NO: il flag è già stato consumato sul
  // server prima della comparsa, quindi qui non va segnata nessuna
  // risposta e il riquadro non ricomparirà mai più, qualunque esito
  // abbia l'attivazione sul telefono. NO disattiva anche un'eventuale
  // subscription già attiva su questo telefono.
  const rispondiRichiesta = (si) => {
    if (inCorsoRef.current) return;
    setRichiestaAperta(false);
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
        style={{ background: 'none', border: '1px solid rgba(255,255,255,.5)', color: '#fff', borderRadius: 6, height: 26, padding: '0 8px', fontSize: 11, cursor: inCorso ? 'wait' : 'pointer', display: 'inline-flex', alignItems: 'center', justifyContent: 'center', boxSizing: 'border-box', opacity: attive ? (inCorso ? 0.6 : 1) : 0.35 }}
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
