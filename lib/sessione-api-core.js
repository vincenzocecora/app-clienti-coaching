// Token per le rotte API dell'app.
//
// Il refresh token Supabase ruota a ogni rinnovo. Le race viste sulla
// campanella ("notifiche disattivate / Accesso non autenticato" al
// tocco, poi attiva dopo refresh pagina) nascevano da percorsi che
// leggevano/rinnovavano la sessione in parallelo: sincronizzazione
// campanella, AuthKeeper, auto-refresh SDK, un'altra scheda/copia
// Home o una richiesta API già in volo con il token precedente.
// Qui tutte le operazioni API autenticate della pagina passano da
// una sola coda e da un solo rinnovo single-flight. Su 401 si
// rilegge prima la sessione salvata: se un altro contesto l'ha già
// ruotata si usa quel token senza forzare un secondo refresh; solo
// se il token è ancora quello rifiutato si rinnova, con riprove
// brevi. Così lo stato si riallinea nella stessa schermata, senza
// refresh pagina e senza logout/rientro.

const attesaPredefinita = (ms) => new Promise((risolvi) => setTimeout(risolvi, ms));

function erroreAuth(messaggio = 'Accesso non autenticato. Esci e rientra nell\'app, poi riprova.') {
  const errore = new Error(messaggio);
  errore.codice = 'auth';
  return errore;
}

function scadenzaMs(session) {
  if (!session?.expires_at) return null;
  const ms = Number(session.expires_at) * 1000;
  return Number.isFinite(ms) ? ms : null;
}

function sessioneUsabile(session, { userId = null, margineSecondi = 60, tokenRifiutato = null } = {}) {
  if (!session?.access_token) return false;
  if (tokenRifiutato && session.access_token === tokenRifiutato) return false;
  if (userId && session.user?.id !== userId) return false;
  const scadenza = scadenzaMs(session);
  if (scadenza === null) return true;
  return scadenza > Date.now() + margineSecondi * 1000;
}

export function creaGestioneSessioneApi({
  auth,
  fetchImpl = (...args) => fetch(...args),
  attesa = attesaPredefinita,
  timeoutAuthMs = 8000,
} = {}) {
  // getSession/refreshSession possono restare appesi (lock auth di
  // un'altra scheda/copia Home): senza tetto la coda API si blocca
  // in silenzio e ogni click (es. Invia chat coach) non parte mai
  // né mostra errore. Con il timeout l'errore sale, la coda si
  // libera e riprovare è possibile nella stessa schermata.
  function conTimeoutAuth(promessa) {
    if (!timeoutAuthMs) return promessa;
    let timer;
    const scaduta = new Promise((_, rifiuta) => {
      timer = setTimeout(() => rifiuta(erroreAuth('Sessione non risponde. Riprova.')), timeoutAuthMs);
    });
    return Promise.race([promessa, scaduta]).finally(() => clearTimeout(timer));
  }
  let codaOperazioni = Promise.resolve();
  let rinnovoInCorso = null;
  // Fasi logout: 'attesa' lascia finire le operazioni partite prima
  // (salvataggio campanella) bloccando quelle nuove; scaduto il tetto
  // si passa a 'chiuso' e anche riprove/rinnovi delle vecchie sono
  // bloccati, così un refresh partito dopo signOut non può
  // ricreare la sessione appena chiusa.
  let logoutFase = null;
  let generazioneLogout = 0;
  const bloccataDalLogout = (generazioneOperazione) => logoutFase === 'chiuso'
    || (logoutFase === 'attesa' && generazioneOperazione === generazioneLogout);

  function inCoda(operazione) {
    const lavoro = codaOperazioni
      .catch(() => {})
      .then(operazione);
    codaOperazioni = lavoro.catch(() => {});
    return lavoro;
  }

  async function leggiSessione() {
    const { data } = await conTimeoutAuth(auth.getSession());
    return data?.session || null;
  }

  // Dopo un 401 o un refresh fallito, un altro contesto (altra
  // scheda, copia Home, auto-refresh SDK) può aver già salvato una
  // sessione nuova: aspetta brevemente e riusala invece di
  // dichiarare "non autenticato" o ruotare di nuovo il refresh token.
  async function attendiSessioneDiversa({ userId = null, tokenRifiutato = null, tentativi = 8 } = {}) {
    for (let tentativo = 0; tentativo < tentativi; tentativo += 1) {
      if (tentativo > 0) await attesa(125);
      let session = null;
      try { session = await leggiSessione(); } catch { return null; }
      if (sessioneUsabile(session, { userId, margineSecondi: 0, tokenRifiutato })) {
        return session;
      }
      if (userId && session?.user?.id && session.user.id !== userId) return null;
    }
    return null;
  }

  async function rinnovaUnaVolta({ userId = null, tokenRifiutato = null } = {}) {
    if (!rinnovoInCorso) {
      rinnovoInCorso = (async () => {
        let esito;
        try {
          esito = await conTimeoutAuth(auth.refreshSession());
        } catch (e) {
          esito = { data: null, error: e };
        }
        const rinnovata = esito?.data?.session || null;
        if (!esito?.error && rinnovata?.access_token) {
          if (userId && rinnovata.user?.id !== userId) {
            throw erroreAuth('Sessione di un altro account. Esci e rientra nell\'app, poi riprova.');
          }
          return rinnovata;
        }
        // Refresh fallito perché un altro contesto aveva già ruotato
        // il refresh token: la sessione salvata può essere nuova e
        // valida anche se questo rinnovo è stato rifiutato.
        const diversa = await attendiSessioneDiversa({ userId, tokenRifiutato });
        if (diversa) return diversa;
        throw erroreAuth();
      })().finally(() => { rinnovoInCorso = null; });
    }
    const session = await rinnovoInCorso;
    if (userId && session.user?.id !== userId) {
      throw erroreAuth('Sessione di un altro account. Esci e rientra nell\'app, poi riprova.');
    }
    return session;
  }

  async function sessioneApiInterna({
    userId = null,
    margineSecondi = 60,
    tokenRifiutato = null,
    soloSePresente = false,
    generazioneOperazione = generazioneLogout,
  } = {}) {
    // Le operazioni già in coda prima del logout possono finire
    // nella fase di attesa; quelle partite dopo, e tutte nella fase
    // chiusa, sono bloccate.
    if (bloccataDalLogout(generazioneOperazione)) {
      if (soloSePresente) return null;
      throw erroreAuth();
    }

    let session = await leggiSessione();

    // Appena riaperta l'app (PWA/telefono) il ripristino della
    // sessione salvata può finire un istante dopo il primo
    // getSession: aspetta brevemente invece di dichiarare subito
    // "non autenticato".
    if (!session && userId && !soloSePresente) {
      for (let tentativo = 0; tentativo < 10 && !session; tentativo += 1) {
        await attesa(100);
        session = await leggiSessione();
      }
    }

    if (!session) {
      if (soloSePresente) return null;
      // Ultima possibilità: il refresh token salvato può ancora
      // ricostruire la sessione anche se getSession non l'ha data.
      session = await rinnovaUnaVolta({ userId, tokenRifiutato });
    }

    if (userId && session.user?.id !== userId) {
      throw erroreAuth('Sessione di un altro account. Esci e rientra nell\'app, poi riprova.');
    }

    if (sessioneUsabile(session, { userId, margineSecondi, tokenRifiutato })) {
      return session;
    }

    // Token rifiutato ma un altro contesto potrebbe averlo già
    // sostituito nella sessione salvata: riusa quello prima di
    // forzare un altro refresh.
    if (tokenRifiutato) {
      const diversa = await attendiSessioneDiversa({ userId, tokenRifiutato, tentativi: 4 });
      if (diversa) return diversa;
    }

    try {
      return await rinnovaUnaVolta({ userId, tokenRifiutato });
    } catch (e) {
      // Rinnovo fallito ma il token precedente è ancora dentro la
      // sua scadenza reale (era solo nel margine prudenziale): usalo
      // invece di bloccare l'operazione. Se era proprio il token
      // rifiutato dal server, invece, non va riusato qui: la
      // riprova con lo stesso token è gestita da fetchAutenticata
      // solo dopo un refresh riuscito, per i 401 transitori.
      if (sessioneUsabile(session, { userId, margineSecondi: 0, tokenRifiutato })) {
        return session;
      }
      throw e;
    }
  }

  // Restituisce una sessione con access token valido per l'utente
  // atteso. Serializzata con le richieste API autenticate: AuthKeeper
  // non rinnova mentre una richiesta è in volo e viceversa.
  function sessioneApi(opzioni = {}) {
    const generazioneOperazione = generazioneLogout;
    // Operazione nuova durante il logout: rifiuta subito, senza
    // accodarsi dietro quella in volo (deadlock percepito).
    if (bloccataDalLogout(generazioneOperazione)) {
      return opzioni.soloSePresente ? Promise.resolve(null) : Promise.reject(erroreAuth());
    }
    return inCoda(() => sessioneApiInterna({ ...opzioni, generazioneOperazione }));
  }

  async function inviaConTimeout(url, init, session, timeoutMs) {
    const headers = new Headers(init.headers || {});
    headers.set('Authorization', `Bearer ${session.access_token}`);
    if (!timeoutMs || typeof AbortController === 'undefined') {
      return fetchImpl(url, { ...init, headers });
    }
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), timeoutMs);
    const segnaleEsterno = init.signal;
    const suAbortEsterno = () => controller.abort();
    if (segnaleEsterno) {
      if (segnaleEsterno.aborted) controller.abort();
      else segnaleEsterno.addEventListener?.('abort', suAbortEsterno, { once: true });
    }
    try {
      return await fetchImpl(url, { ...init, headers, signal: controller.signal });
    } finally {
      clearTimeout(timer);
      segnaleEsterno?.removeEventListener?.('abort', suAbortEsterno);
    }
  }

  // Fetch autenticata unica per tutte le rotte API dell'app
  // (notifiche, messaggi letti, messaggio coach, reset password,
  // elimina cliente). Tiene la coda per tutta la richiesta: nessun
  // rinnovo parallelo può invalidare il token mentre è in volo.
  // Su 401 recupera la sessione (token già ruotato da un altro
  // contesto oppure refresh single-flight) e riprova; su 500/503
  // riprova solo se l'operazione è idempotente (riprovaServer).
  function fetchAutenticata(url, init = {}, {
    userId = null,
    riprovaServer = false,
    timeoutMs = 15000,
  } = {}) {
    const generazioneOperazione = generazioneLogout;
    const bloccata = () => bloccataDalLogout(generazioneOperazione);
    if (bloccata()) return Promise.reject(erroreAuth());
    return inCoda(async () => {
      if (bloccata()) throw erroreAuth();
      let session = await sessioneApiInterna({ userId, generazioneOperazione });
      let tentativiAuth = 0;
      let tentativiServer = 0;
      let tentativiRete = 0;

      for (;;) {
        let risposta;
        try {
          risposta = await inviaConTimeout(url, init, session, timeoutMs);
        } catch (e) {
          // Rete caduta/timeout su operazione idempotente: riprova
          // brevemente nella stessa schermata. Sulle altre operazioni
          // l'errore sale subito (il chiamante decide il ripiego).
          if (riprovaServer && tentativiRete < 2 && !bloccata()) {
            tentativiRete += 1;
            await attesa(400 * tentativiRete);
            session = await sessioneApiInterna({ userId, generazioneOperazione });
            continue;
          }
          throw e;
        }

        if (risposta.status === 401 && tentativiAuth < 3 && !bloccata()) {
          tentativiAuth += 1;
          const tokenRifiutato = session.access_token;
          try { await risposta.body?.cancel?.(); } catch { /* corpo già chiuso */ }
          await attesa(250 * tentativiAuth);
          // 1) Token già sostituito da un altro contesto: riusalo.
          // 2) Altrimenti refresh single-flight. Se il refresh
          //    restituisce lo stesso access token (401 transitorio
          //    lato server, token riemesso nello stesso secondo), la
          //    riprova con quel token è comunque corretta: è la
          //    sessione appena confermata da Supabase Auth.
          session = await attendiSessioneDiversa({ userId, tokenRifiutato, tentativi: 4 })
            || await rinnovaUnaVolta({ userId, tokenRifiutato });
          continue;
        }

        if ((risposta.status === 500 || risposta.status === 503)
          && riprovaServer && tentativiServer < 2 && !bloccata()) {
          tentativiServer += 1;
          try { await risposta.body?.cancel?.(); } catch { /* corpo già chiuso */ }
          await attesa(500 * tentativiServer);
          session = await sessioneApiInterna({ userId, generazioneOperazione });
          continue;
        }

        return risposta;
      }
    });
  }

  // Logout: blocca nuove operazioni autenticate e aspetta quelle già
  // in coda (con tetto), così signOut non revoca la sessione mentre
  // una richiesta notifiche sta salvando e non la fa fallire con un
  // falso "Accesso non autenticato". La preferenza notifiche resta
  // salvata: al rientro la campanella ritrova la scelta.
  async function preparaLogoutSessioneApi(timeoutMs = 3000) {
    if (logoutFase) return;
    logoutFase = 'attesa';
    generazioneLogout += 1;
    if (timeoutMs) {
      await Promise.race([
        codaOperazioni.catch(() => {}),
        attesa(timeoutMs),
      ]);
    }
    // Da qui nessuna operazione pre-logout può più rinnovare la
    // sessione o riprovare: signOut non viene annullato da un
    // refresh tardivo.
    logoutFase = 'chiuso';
    generazioneLogout += 1;
  }

  function riprendiSessioneApi() {
    logoutFase = null;
    generazioneLogout += 1;
  }

  return {
    sessioneApi,
    fetchAutenticata,
    preparaLogoutSessioneApi,
    riprendiSessioneApi,
  };
}
