// Traduttore unico degli errori (Punto 16, audit 2026-12-23,
// approvato da Vincenzo): a schermo arriva solo italiano chiaro
// nella formula "cosa non è riuscito. Cosa fare."; codice,
// messaggio tecnico e dettaglio restano nei log interni. Mai
// messaggi grezzi (inglese, codici, nomi tecnici) a cliente o
// coach. Le cause conosciute hanno la loro traduzione; lo
// sconosciuto dice di riprovare (al cliente: se continua,
// contatta il coach).
//
// Uso: traduciErrore(error, { esito: 'Peso non inviato' })
//      traduciErrore(error, { esito: 'Scheda non eliminata', ruolo: 'coach' })
// `esito` è la frase già coniugata di cosa non è riuscito.

function dettaglioTecnico(errore) {
  if (!errore) return '';
  if (typeof errore === 'string') return errore;
  return [
    errore.code || errore.codice || errore.status || '',
    errore.name || '',
    errore.message || errore.messaggio || '',
    errore.details || '',
    errore.hint || '',
  ].filter(Boolean).join(' · ');
}

export function traduciErrore(errore, { esito = 'Operazione non riuscita', ruolo = 'cliente' } = {}) {
  const tecnico = dettaglioTecnico(errore);
  if (tecnico) console.error('Errore tecnico:', tecnico);
  const codice = String(errore?.code || errore?.codice || '');
  const stato = Number(errore?.status || 0);
  const testo = tecnico.toLowerCase();
  const riprova = ruolo === 'coach'
    ? 'Riprova.'
    : 'Riprova; se continua, contatta il coach.';

  // Messaggi già guidati in italiano che devono arrivare tali e
  // quali (validazioni note delle rotte API).
  if (/messaggio troppo lungo/i.test(tecnico)) {
    return 'Messaggio troppo lungo: massimo 1500 caratteri. Accorcialo e riprova.';
  }

  if (/already registered|already exists|user.*exists|email.*exists|account già registrato/i.test(testo)) {
    return 'Account già registrato. Accedi con email e password.';
  }
  if (codice === '23505' || /duplicate key|unique constraint|already exists/i.test(testo)) {
    return `${esito}. Dato già presente: controlla i dati e riprova.`;
  }
  if (/failed to fetch|load failed|network|timeout|timed out|authretryablefetcherror|err_network|offline/i.test(testo)) {
    return `${esito}. Controlla la connessione e riprova.`;
  }
  if (stato === 401 || codice === 'PGRST301'
    || /jwt|session.*expired|invalid.*token|not authenticated|sessione scaduta|accesso non autorizzato/i.test(testo)) {
    return `${esito}. Sessione scaduta: accedi di nuovo e riprova.`;
  }
  if (stato === 403 || codice === '42501'
    || /row-level security|permission denied|not authorized|forbidden/i.test(testo)) {
    return ruolo === 'coach'
      ? `${esito}. Permessi non validi: esci, rientra come coach e riprova.`
      : `${esito}. Non hai il permesso per questa azione: aggiorna la pagina e riprova; se continua, contatta il coach.`;
  }
  if (stato === 429 || /rate limit|too many requests/i.test(testo)) {
    return `${esito}. Troppi tentativi: aspetta qualche minuto e riprova.`;
  }
  if (codice === '23503' || stato === 404 || stato === 409
    || /not found|nessuna riga|stato cambiato|non è nel cestino|già usato/i.test(testo)) {
    return `${esito}. I dati sono cambiati nel frattempo: aggiorna la pagina e riprova.`;
  }
  if (/invalid login credentials|invalid email or password/i.test(testo)) {
    return 'Accesso non riuscito. Controlla email e password; se hai dimenticato la password, chiedi al coach di reimpostarla.';
  }
  if (/password.*(at least|too short|weak)|weak password/i.test(testo)) {
    return `${esito}. La password deve avere almeno 8 caratteri.`;
  }
  if (/invalid email|email.*invalid|unable to validate email/i.test(testo)) {
    return `${esito}. Controlla l'indirizzo email e riprova.`;
  }
  return `${esito}. ${riprova}`;
}
