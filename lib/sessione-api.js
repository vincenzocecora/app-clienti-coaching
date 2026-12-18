import { supabase } from './supabase';

// Token per le rotte API dell'app.
//
// Il refresh token Supabase ruota a ogni rinnovo: se campanella,
// AuthKeeper e altri controlli rinnovano in parallelo con lo stesso
// refresh token, uno dei rinnovi può invalidare l'altro e la rotta
// risponde "Accesso non autenticato" anche con l'utente dentro l'app.
// Qui il rinnovo è unico (single-flight) per tutta la pagina: chi
// arriva mentre un rinnovo è in corso aspetta quello invece di
// partire con un secondo refresh token uguale.

let rinnovoInCorso = null;

const attesa = (ms) => new Promise((risolvi) => setTimeout(risolvi, ms));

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

async function rinnovaUnaVolta() {
  if (!rinnovoInCorso) {
    rinnovoInCorso = (async () => {
      const { data, error } = await supabase.auth.refreshSession();
      if (error || !data?.session?.access_token) {
        throw new Error('Accesso non autenticato. Esci e rientra nell\'app, poi riprova.');
      }
      return data.session;
    })().finally(() => { rinnovoInCorso = null; });
  }
  return rinnovoInCorso;
}

// Restituisce una sessione con access token valido per l'utente atteso.
// - token ancora valido: nessuna chiamata di rinnovo;
// - token in scadenza/scaduto o rifiutato dal server (401): un solo
//   rinnovo condiviso, poi si usa il token restituito dal rinnovo;
// - sessione di un altro account: errore, mai usare quel token per
//   salvare dati del cliente corrente;
// - soloSePresente: senza sessione restituisce null senza tentare
//   rinnovi (AuthKeeper sulle pagine pubbliche/login).
export async function sessioneApi({
  userId = null,
  margineSecondi = 60,
  tokenRifiutato = null,
  soloSePresente = false,
} = {}) {
  let { data } = await supabase.auth.getSession();
  let session = data?.session || null;

  // Appena riaperta l'app (PWA/telefono) il ripristino della sessione
  // salvata può finire un istante dopo il primo getSession: aspetta
  // brevemente invece di dichiarare subito "non autenticato".
  if (!session && userId && !soloSePresente) {
    for (let tentativo = 0; tentativo < 10 && !session; tentativo += 1) {
      await attesa(100);
      ({ data } = await supabase.auth.getSession());
      session = data?.session || null;
    }
  }

  if (!session) {
    if (soloSePresente) return null;
    // Ultima possibilità: il refresh token salvato può ancora
    // ricostruire la sessione anche se getSession non l'ha data.
    session = await rinnovaUnaVolta();
  }

  if (userId && session.user?.id !== userId) {
    throw new Error('Sessione di un altro account. Esci e rientra nell\'app, poi riprova.');
  }

  if (sessioneUsabile(session, { userId, margineSecondi, tokenRifiutato })) {
    return session;
  }

  try {
    const rinnovata = await rinnovaUnaVolta();
    if (userId && rinnovata.user?.id !== userId) {
      throw new Error('Sessione di un altro account. Esci e rientra nell\'app, poi riprova.');
    }
    if (tokenRifiutato && rinnovata.access_token === tokenRifiutato) {
      throw new Error('Accesso non autenticato. Esci e rientra nell\'app, poi riprova.');
    }
    return rinnovata;
  } catch (e) {
    // Rinnovo fallito ma il token precedente è ancora dentro la sua
    // scadenza reale (era solo nel margine prudenziale): usalo invece
    // di bloccare l'operazione.
    if (sessioneUsabile(session, { userId, margineSecondi: 0, tokenRifiutato })) {
      return session;
    }
    throw e;
  }
}
