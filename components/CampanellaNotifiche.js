'use client';

import { useCallback, useEffect, useRef, useState } from 'react';
import { supabase } from '../lib/supabase';
import { fetchAutenticata } from '../lib/sessione-api';
import { chiaveInByte, chiaveVapidDiversaCerta } from '../lib/notifiche-client-core';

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
// Stato icona iniziale immediato: al primo paint (refresh, ingresso
// e ritorno in home) la campanella nasce già dalla preferenza
// salvata sul telefono per questo cliente, senza flash
// "disattivate" per i 2-3 secondi della sincronizzazione. La
// sincronizzazione server poi conferma/corregge in background;
// pop-up "notifiche attivate" resta solo dopo salvataggio confermato.
//
// Impostazione persistente account+dispositivo: la scelta
// attive/disattivate è salvata sul server (preferenze_notifiche) e
// ricordata sul telefono (localStorage per cliente + id dispositivo
// casuale, nessun dato personale, niente cancellato al logout).
// Logout/rientro, refresh e cambio account sullo stesso telefono
// ritrovano la scelta di quell'account: "attive" ricrea/risalva la
// subscription (icona normale solo a conferma server), "disattivate"
// resta sbarrata semitrasparente e non riattiva mai da sola, nessuna
// scelta resta sbarrata senza inventare un "disattivate" e senza
// far ricomparire il pop-up. Un errore transitorio o il permesso
// negato non ribaltano la scelta: l'icona resta sbarrata finché la
// subscription non è salvata, ma l'intento resta e si riprova a
// rientro/ritorno online.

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

const chiavePreferenza = (userId) => `notifiche-campanella:${userId}`;

// Scelta locale con istante di scelta: in conflitto con il server
// vince la più recente, così una disattivazione esplicita il cui
// salvataggio server è fallito non viene ribaltata al rientro dalla
// vecchia preferenza "attive" (e viceversa). Formato vecchio
// ("attive"/"disattivate" senza istante) resta leggibile.
function leggiPreferenzaDettaglio(userId) {
  if (!userId || typeof window === 'undefined') return null;
  try {
    const grezzo = window.localStorage.getItem(chiavePreferenza(userId));
    if (!grezzo) return null;
    if (grezzo === 'attive' || grezzo === 'disattivate') {
      return { valore: grezzo, aggiornatoIl: 0 };
    }
    const dati = JSON.parse(grezzo);
    if (dati?.valore !== 'attive' && dati?.valore !== 'disattivate') return null;
    return { valore: dati.valore, aggiornatoIl: Number(dati.aggiornatoIl) || 0 };
  } catch { return null; }
}

function leggiPreferenza(userId) {
  return leggiPreferenzaDettaglio(userId)?.valore || null;
}

function salvaPreferenza(userId, valore, aggiornatoIl = Date.now()) {
  if (!userId) return;
  try {
    window.localStorage.setItem(
      chiavePreferenza(userId),
      JSON.stringify({ valore, aggiornatoIl }),
    );
  } catch { /* storage non disponibile */ }
}

// Id stabile di questo dispositivo/browser per la preferenza
// account+dispositivo sul server. Casuale, nessun dato personale,
// NON cancellato al logout: è ciò che fa ritrovare la stessa
// impostazione al rientro dello stesso account su questo telefono.
const CHIAVE_DISPOSITIVO = 'notifiche-dispositivo-id';

function idDispositivo() {
  try {
    let id = window.localStorage.getItem(CHIAVE_DISPOSITIVO);
    if (!id || id.length < 8 || id.length > 100) {
      id = window.crypto?.randomUUID
        ? window.crypto.randomUUID()
        : `disp-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 14)}`;
      window.localStorage.setItem(CHIAVE_DISPOSITIVO, id);
    }
    return id;
  } catch {
    return 'dispositivo-senza-storage';
  }
}

// Controllo aggiornamento service worker al massimo ogni 5 minuti:
// senza update() esplicito una copia Home può restare a lungo con un
// worker vecchio (magari senza handler push) mentre la subscription
// risulta attiva sul server: banner mai mostrati, in nessun stato
// dell'app. updateViaCache 'none' evita che la cache HTTP serva un
// /sw.js vecchio al controllo.
let ultimoControlloSW = 0;

async function registrazioneSW() {
  let registrazione = await navigator.serviceWorker.getRegistration('/');
  if (!registrazione) {
    registrazione = await navigator.serviceWorker.register('/sw.js', { scope: '/', updateViaCache: 'none' });
    ultimoControlloSW = Date.now();
  } else if (Date.now() - ultimoControlloSW > 5 * 60 * 1000) {
    ultimoControlloSW = Date.now();
    try { await registrazione.update(); } catch { /* resta il worker attuale */ }
  }
  if (!('pushManager' in registrazione)) throw new Error('Questo browser non supporta le notifiche.');
  // Se un worker nuovo è in installazione/in attesa, aspetta la sua
  // attivazione (il nostro SW chiama skipWaiting + clients.claim):
  // la subscription deve nascere sul worker che gestirà le push.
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

// Tutte le chiamate notifiche passano dalla fetch autenticata
// condivisa (lib/sessione-api): coda unica con AuthKeeper e le
// altre rotte API, recupero 401 riusando il token già ruotato da un
// altro contesto o con refresh single-flight, riprove su errori
// server transitori (azioni idempotenti). Niente più falso
// "notifiche disattivate / Accesso non autenticato" al tocco con
// attivazione riuscita solo dopo refresh pagina.

// Consumo del riquadro SI/NO in corso/concluso in questa pagina, per
// cliente: un rimontaggio del componente riusa la stessa richiesta
// invece di consumare due volte, e una volta aperto non si riapre.
const richiesteIniziali = new Map();

async function chiamaApi(corpo, userId) {
  const risposta = await fetchAutenticata('/api/cliente/notifiche', {
    method: 'POST',
    cache: 'no-store',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(corpo),
  }, { userId, riprovaServer: true });
  const dati = await risposta.json().catch(() => ({}));
  if (!risposta.ok) {
    const errore = new Error(dati.errore || 'Operazione notifiche non riuscita.');
    errore.status = risposta.status;
    errore.motivo = dati.motivo || null;
    throw errore;
  }
  return dati;
}

async function chiavePubblicaCorrente(userId) {
  // Chiave pubblica VAPID già nel bundle client (NEXT_PUBLIC_*):
  // niente chiamata preliminare al server prima di subscribe, così
  // un errore transitorio della rotta non impedisce nemmeno la
  // creazione della subscription sul telefono. Solo se l'env client
  // manca si chiede la chiave al server insieme allo stato.
  let chiavePubblica = String(process.env.NEXT_PUBLIC_VAPID_PUBLIC_KEY || '').trim().replace(/^['"]|['"]$/g, '');
  if (!chiavePubblica) {
    const stato = await chiamaApi({ azione: 'stato', dispositivoId: idDispositivo(), endpoint: '' }, userId);
    chiavePubblica = String(stato.chiavePubblica || '').trim();
  }
  if (!chiavePubblica) throw new Error('Notifiche non ancora configurate sul server.');
  return chiavePubblica;
}

// Subscription valida per la chiave VAPID corrente. Una subscription
// certamente creata con una chiave precedente (copia Home riaggiunta,
// chiavi rigenerate) resta "attiva" sul telefono e sul server ma il
// push service rifiuta ogni invio firmato con la chiave nuova: va
// disiscritta e ricreata. Se il browser non espone
// applicationServerKey, invece, la subscription esistente va tenuta:
// ricrearla a ogni sincronizzazione cambiava endpoint di continuo e
// lasciava finestre di consegna zero con campanella attiva.
async function subscriptionValida(registrazione, userId, esistente = null) {
  const chiavePubblica = await chiavePubblicaCorrente(userId);
  let subscription = esistente || await registrazione.pushManager.getSubscription();
  if (subscription && chiaveVapidDiversaCerta(subscription.options?.applicationServerKey, chiavePubblica)) {
    try { await subscription.unsubscribe(); } catch { /* ricrea comunque */ }
    subscription = null;
  }
  if (!subscription) {
    subscription = await registrazione.pushManager.subscribe({
      userVisibleOnly: true,
      applicationServerKey: chiaveInByte(chiavePubblica),
    });
  }
  return subscription;
}

async function salvaSulServer(subscription, userId) {
  const esito = await chiamaApi({
    azione: 'attiva',
    dispositivoId: idDispositivo(),
    subscription: subscription.toJSON(),
    userAgent: navigator.userAgent,
  }, userId);
  // Niente "attivate" senza conferma esplicita di salvataggio.
  if (esito?.ok !== true || esito?.attiva !== true || esito?.salvata !== true) {
    throw new Error('Salvataggio notifiche non confermato dal server.');
  }
  return esito;
}

// Salva sul server solo la scelta account+dispositivo (senza
// subscription): migrazione della scelta locale e intento "attive"
// quando permesso/subscription non sono ancora disponibili, oppure
// "disattivate" senza subscription da spegnere.
async function salvaPreferenzaSulServer(attive, endpoint, userId) {
  return chiamaApi({
    azione: 'preferenza',
    dispositivoId: idDispositivo(),
    attive,
    endpoint: endpoint || '',
    userAgent: navigator.userAgent,
  }, userId);
}

export default function CampanellaNotifiche({ richiediIniziale = false, userId = null }) {
  // Stato iniziale sincrono dalla preferenza salvata per questo
  // cliente: "attive" -> campanella normale piena subito al primo
  // paint, "disattivate"/nessuna scelta -> sbarrata semitrasparente.
  // Niente attesa della sincronizzazione server (che richiede
  // service worker + chiamata API e faceva vedere "disattivate"
  // per 2-3 secondi a ogni refresh/ingresso/ritorno in home).
  // La home monta la campanella solo lato client, a caricamento
  // finito e con userId noto: la lettura localStorage qui è sicura
  // e non crea differenze di idratazione.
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
  // Scelta esplicita il cui salvataggio non è ancora confermato:
  // quando la sincronizzazione in background la completa, l'icona si
  // aggiorna e il pop-up conferma nella stessa schermata, senza
  // refresh pagina.
  const sceltaInAttesaRef = useRef(null);
  // Avviso configurazione server non valida già mostrato in questa
  // schermata: niente pop-up ripetuti a ogni focus/refresh.
  const avvisoConfigRef = useRef(false);
  const utenteCorrenteRef = useRef(userId);
  utenteCorrenteRef.current = userId;

  // Cambio account sullo stesso telefono senza rimontaggio: stato
  // immediato dalla preferenza del nuovo account, sincronizzazioni
  // del precedente invalidate.
  const utentePrecedenteRef = useRef(userId);
  useEffect(() => {
    if (utentePrecedenteRef.current === userId) return;
    utentePrecedenteRef.current = userId;
    generazioneRef.current += 1;
    sincronizzazioneRef.current = null;
    sceltaInAttesaRef.current = null;
    tentativiRiprovaRef.current = 0;
    clearTimeout(timerRiprova.current);
    clearTimeout(timerPopUp.current);
    setPopUp(null);
    setRichiestaAperta(false);
    setAttive(leggiPreferenza(userId) === 'attive' && permessoConcesso());
  }, [userId]);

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

  // Ricorda la scelta sul telefono (per cliente, resta al logout).
  // Separata dallo stato reale dell'icona: la scelta "attive" resta
  // anche se permesso/subscription/salvataggio non sono ancora
  // riusciti, l'icona normale arriva solo a subscription salvata.
  const ricordaScelta = useCallback((vuoleAttive, aggiornatoIl) => {
    salvaPreferenza(userId, vuoleAttive ? 'attive' : 'disattivate', aggiornatoIl);
  }, [userId]);

  // Riallineamento in background a mount/refresh/riaccesso e a ogni
  // ritorno online o in primo piano. La scelta persistente
  // account+dispositivo sul server vince su quella locale; quella
  // locale (vecchia versione / tabella non migrata) viene migrata
  // sul server. Regole:
  // - scelta "disattivate": sbarrata semitrasparente, mai riattivare
  //   da soli, subscription propria eventualmente ancora attiva
  //   viene spenta sul server;
  // - scelta "attive" + permesso concesso: ricrea la subscription
  //   se il browser l'ha persa (o la riassegna a questo account se
  //   sullo stesso telefono era di un altro) e la risalva; normale
  //   SOLO dopo la conferma di salvataggio;
  // - scelta "attive" senza permesso/supporto: sbarrata, ma la
  //   scelta resta salvata e si riprova al rientro;
  // - nessuna scelta: sbarrata senza salvare un falso
  //   "disattivate" (primo accesso/pop-up e cambio account restano
  //   puliti); se l'endpoint è già una subscription propria, la sua
  //   attiva/disattiva viene adottata come scelta persistente.
  const sincronizza = useCallback(() => {
    if (!userId || inCorsoRef.current) return Promise.resolve();
    if (sincronizzazioneRef.current) return sincronizzazioneRef.current;
    const generazione = ++generazioneRef.current;
    const ancoraValida = () => generazione === generazioneRef.current && !inCorsoRef.current;
    const lavoro = (async () => {
      const dettaglioLocale = leggiPreferenzaDettaglio(userId);
      const preferenzaLocale = dettaglioLocale?.valore || null;
      let subscription = null;
      let registrazione = null;
      try {
        if (supportate()) {
          registrazione = await registrazioneSW();
          subscription = await registrazione.pushManager.getSubscription();
        }
        if (!ancoraValida()) return;
        const stato = await chiamaApi({
          azione: 'stato',
          dispositivoId: idDispositivo(),
          endpoint: subscription?.endpoint || '',
        }, userId);
        if (!ancoraValida()) return;
        const preferenzaServer = typeof stato?.preferenza === 'boolean' ? stato.preferenza : null;
        const istanteServer = stato?.preferenzaAggiornataIl
          ? Date.parse(stato.preferenzaAggiornataIl) || 0
          : 0;
        let preferenza = preferenzaServer;
        if (preferenzaLocale) {
          const localeAttive = preferenzaLocale === 'attive';
          if (preferenza === null || (localeAttive !== preferenza
            && (dettaglioLocale.aggiornatoIl || 0) > istanteServer)) {
            // Scelta locale più recente di quella server (es.
            // disattivazione esplicita con salvataggio server
            // fallito): vince lei e viene migrata sul server sotto.
            preferenza = localeAttive;
          }
        }
        if (preferenza === null && stato?.subscriptionPropria) {
          // Scelta fatta con la vecchia versione: adotta lo stato
          // reale della propria subscription e rendilo persistente.
          preferenza = stato.attiva === true;
        }
        // Allinea l'istante locale a quello server quando vince il
        // server, così la copia locale non risulta più recente.
        const istanteScelta = preferenza !== null && preferenza === preferenzaServer
          && preferenzaLocale === (preferenza ? 'attive' : 'disattivate')
          ? Math.max(istanteServer, dettaglioLocale?.aggiornatoIl || 0)
          : undefined;

        if (preferenza === false) {
          ricordaScelta(false, istanteScelta);
          setAttive(false);
          // Persisti/migra la scelta e spegni un'eventuale
          // subscription propria rimasta attiva.
          if (stato?.preferenza !== false || stato?.attiva === true) {
            await chiamaApi({
              azione: 'disattiva',
              dispositivoId: idDispositivo(),
              endpoint: subscription?.endpoint || '',
              userAgent: navigator.userAgent,
            }, userId);
          }
          tentativiRiprovaRef.current = 0;
          if (sceltaInAttesaRef.current === false) sceltaInAttesaRef.current = null;
          return;
        }

        if (preferenza === true) {
          ricordaScelta(true, istanteScelta);
          if (!permessoConcesso() || !registrazione) {
            // Intento conservato sul server e sul telefono, icona
            // sbarrata finché permesso/subscription non ci sono.
            setAttive(false);
            if (stato?.preferenza !== true) {
              await salvaPreferenzaSulServer(true, subscription?.endpoint, userId);
            }
            tentativiRiprovaRef.current = 0;
            return;
          }
          subscription = await subscriptionValida(registrazione, userId, subscription);
          if (!ancoraValida()) return;
          await salvaSulServer(subscription, userId);
          if (!ancoraValida()) return;
          setAttive(true);
          tentativiRiprovaRef.current = 0;
          if (sceltaInAttesaRef.current === true) {
            sceltaInAttesaRef.current = null;
            mostraPopUp('notifiche attivate');
          }
          return;
        }

        // Nessuna scelta mai fatta su questo account+dispositivo.
        setAttive(false);
        tentativiRiprovaRef.current = 0;
      } catch (e) {
        // Auth/rete/salvataggio non confermati: niente pop-up
        // "attivate" e scelta ricordata NON ribaltata; l'icona resta
        // com'era dalla preferenza salvata (normale se "attive",
        // sbarrata altrimenti) invece di lampeggiare "disattivate"
        // a ogni errore transitorio. Si riprova in background e al
        // rientro; una correzione definitiva arriva solo da una
        // sincronizzazione riuscita o da una scelta esplicita.
        if (!ancoraValida()) return;
        // Eccezione: configurazione push server certamente non
        // valida (chiavi VAPID mancanti/non corrispondenti). Tenere
        // la campanella "attiva" sarebbe un falso ok con consegna
        // zero: sbarrata + motivo visibile una volta, intento
        // "attive" conservato per quando il server viene corretto.
        if (e?.status === 503 && String(e?.motivo || '').startsWith('vapid')) {
          setAttive(false);
          if (!avvisoConfigRef.current) {
            avvisoConfigRef.current = true;
            mostraPopUp('notifiche disattivate', String(e.message || '').slice(0, 120));
          }
          return;
        }
        setAttive(preferenzaLocale === 'attive' && permessoConcesso());
        if ((preferenzaLocale || sceltaInAttesaRef.current !== null)
          && tentativiRiprovaRef.current < 5) {
          tentativiRiprovaRef.current += 1;
          clearTimeout(timerRiprova.current);
          timerRiprova.current = setTimeout(
            () => sincronizza(),
            tentativiRiprovaRef.current === 1 ? 2000 : 15000,
          );
        }
      }
    })();
    const promessa = lavoro.finally(() => {
      if (sincronizzazioneRef.current === promessa) sincronizzazioneRef.current = null;
    });
    sincronizzazioneRef.current = promessa;
    return promessa;
  }, [userId, ricordaScelta, mostraPopUp]);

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
      if (evento === 'SIGNED_OUT') {
        // Logout: invalida sincronizzazioni/ripove in volo. La
        // preferenza resta salvata e al rientro l'icona nasce già
        // coerente; nessuna chiamata partita prima può ribaltarla.
        generazioneRef.current += 1;
        sincronizzazioneRef.current = null;
        sceltaInAttesaRef.current = null;
        clearTimeout(timerRiprova.current);
        setRichiestaAperta(false);
      }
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
    // La scelta "attive" si ricorda subito (telefono + server appena
    // possibile): anche se permesso o salvataggio falliscono ora,
    // logout/rientro la ritrovano e riprovano. Icona normale e
    // pop-up "notifiche attivate" solo a subscription salvata.
    ricordaScelta(true);
    if (!supportate()) {
      const iphone = /iphone|ipad|ipod/i.test(navigator.userAgent);
      setAttive(false);
      try { await salvaPreferenzaSulServer(true, '', userId); } catch { /* scelta locale resta */ }
      mostraPopUp('notifiche disattivate', iphone
        ? 'Aggiungi l\'app alla schermata Home, poi tocca la campanella.'
        : 'Questo browser non supporta le notifiche.');
      return;
    }
    const permesso = await Notification.requestPermission();
    if (permesso !== 'granted') {
      setAttive(false);
      try { await salvaPreferenzaSulServer(true, '', userId); } catch { /* scelta locale resta */ }
      mostraPopUp('notifiche disattivate', 'Permesso non concesso nelle impostazioni del telefono.');
      return;
    }
    let subscription = null;
    let ultimoErrore = null;
    // Riprova l'intero salvataggio nella stessa schermata: un 401
    // transitorio o una subscription appena ricreata non devono
    // lasciare "disattivate" fino al refresh pagina.
    for (let tentativo = 0; tentativo < 3; tentativo += 1) {
      try {
        const registrazione = await registrazioneSW();
        subscription = await subscriptionValida(registrazione, userId, subscription);
        await salvaSulServer(subscription, userId);
        ultimoErrore = null;
        break;
      } catch (e) {
        ultimoErrore = e;
        if (tentativo < 2) await new Promise((risolvi) => setTimeout(risolvi, 400 * (tentativo + 1)));
      }
    }
    if (ultimoErrore) {
      // Intento "attive" persistente sul server anche se
      // subscription/salvataggio sono falliti ora: la
      // sincronizzazione in background riprova e aggiorna icona e
      // pop-up senza refresh. L'errore originale sale comunque.
      try { await salvaPreferenzaSulServer(true, subscription?.endpoint, userId); } catch { /* scelta locale resta */ }
      throw ultimoErrore;
    }
    // Salvataggio confermato dal server (subscription + preferenza
    // persistente): solo ora icona normale e pop-up "notifiche
    // attivate".
    ricordaScelta(true);
    setAttive(true);
    mostraPopUp('notifiche attivate');
  };

  const disattiva = async () => {
    // Sbarrata semitrasparente e scelta "disattivate" ricordata
    // subito, prima di rete e disiscrizione: refresh, logout e
    // rientro immediati non devono farla tornare normale né far
    // ricomparire il pop-up. La scelta viene salvata sul server
    // anche senza subscription (NO al pop-up, browser non
    // supportato): è l'impostazione persistente account+dispositivo.
    ricordaScelta(false);
    setAttive(false);
    mostraPopUp('notifiche disattivate');
    let subscription = null;
    if (supportate()) {
      try {
        const registrazione = await registrazioneSW();
        subscription = await registrazione.pushManager.getSubscription();
      } catch { /* si salva comunque la scelta sul server */ }
    }
    let salvataSulServer = false;
    try {
      await chiamaApi({
        azione: 'disattiva',
        dispositivoId: idDispositivo(),
        endpoint: subscription?.endpoint || '',
        userAgent: navigator.userAgent,
      }, userId);
      salvataSulServer = true;
    } catch { /* scelta locale resta; sincronizzazione in background */ }
    // Disiscrivi solo dopo la conferma server: se il salvataggio è
    // fallito, l'endpoint resta noto e la sincronizzazione può
    // spegnere davvero la riga sul server senza refresh pagina.
    if (subscription && salvataSulServer) {
      try { await subscription.unsubscribe(); } catch { /* già rimossa */ }
    }
    sceltaInAttesaRef.current = salvataSulServer ? null : false;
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
    sceltaInAttesaRef.current = vuoleAttive;
    try {
      if (vuoleAttive) await attiva();
      else await disattiva();
      if (sceltaInAttesaRef.current === vuoleAttive && vuoleAttive) {
        sceltaInAttesaRef.current = null;
      }
      if (sceltaInAttesaRef.current === false) {
        // Disattivazione non ancora confermata dal server: riprova
        // in background nella stessa schermata.
        tentativiRiprovaRef.current = 0;
        clearTimeout(timerRiprova.current);
        timerRiprova.current = setTimeout(() => sincronizza(), 2000);
      }
    } catch (e) {
      // Errore in attivazione (auth, subscription, salvataggio server
      // non confermato): sbarrata e "notifiche disattivate" con il
      // motivo, mai "attivate" senza subscription salvata. La scelta
      // "attive" però resta persistente: al rientro si riprova da
      // sola invece di risultare disattivata per un errore transitorio.
      if (vuoleAttive) ricordaScelta(true);
      setAttive(false);
      mostraPopUp(
        'notifiche disattivate',
        String(e?.message || e).slice(0, 120),
      );
      // La scelta resta in attesa: la sincronizzazione riprova da
      // sola e, se riesce, aggiorna campanella e pop-up senza
      // refresh pagina né logout/rientro.
      tentativiRiprovaRef.current = 0;
      clearTimeout(timerRiprova.current);
      timerRiprova.current = setTimeout(() => sincronizza(), 2000);
    } finally {
      inCorsoRef.current = false;
      setInCorso(false);
    }
  };

  // Click sulla campanella: attive reali -> disattiva; sbarrata ->
  // attiva/riprova (anche se la scelta salvata è già "attive" ma
  // permesso o salvataggio non erano riusciti).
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
