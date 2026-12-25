// Regole pure della coda offline (audit21 punto 10): una voce che
// il server rifiuterà sempre (validazione, permessi, riferimento
// inesistente, conflitto definitivo) va in quarantena da sola e
// il resto della coda continua a partire. Errori di rete, auth
// transitoria, rate limit e 5xx restano in coda per la riprova:
// niente viene scartato in silenzio.
export const TIPI_CODA_OFFLINE = new Set([
  'scheda-cliente',
  'scheda-coach',
  'check',
  'check-coach',
  'messaggio',
  'messaggio-coach-home',
  'messaggi-letti',
  'notifica-coach',
]);

const STATI_PERMANENTI = new Set([400, 403, 404, 409, 410, 422]);

export function errorePermanenteCoda(errore) {
  if (!errore) return false;
  const stato = Number(errore.status || errore.statusCode || 0);
  if (STATI_PERMANENTI.has(stato)) return true;
  if (stato >= 400 && stato < 500 && ![401, 408, 425, 429].includes(stato)) return true;

  const codice = String(errore.code || '').trim();
  // PostgreSQL: 22 dati non validi, 23 vincoli, 42 schema/oggetto,
  // 42501 permessi/RLS. 23505 duplicato è gestito prima come già
  // inviato dai tipi idempotenti; se arriva qui è definitivo.
  if (/^(22|23|42)/.test(codice) || codice === '42501') return true;
  // PostgREST: PGRST1xx/2xx richiesta/schema non accettabili.
  if (/^PGRST[12]/.test(codice)) return true;
  return false;
}

// Sposta una sola voce dalla coda alla quarantena (stesso id: una
// riprova della stessa voce aggiorna il motivo, non duplica).
export function spostaVoceInQuarantena(coda, quarantena, voce, errore, adesso = new Date().toISOString()) {
  const motivo = String(errore?.message || errore?.code || 'Rifiutata dal server').slice(0, 300);
  const voceQuarantena = {
    ...voce,
    quarantenaIl: adesso,
    quarantenaMotivo: motivo,
    quarantenaCodice: errore?.code || (errore?.status ? String(errore.status) : null),
  };
  return {
    coda: (Array.isArray(coda) ? coda : []).filter((v) => v.id !== voce.id),
    quarantena: [
      ...(Array.isArray(quarantena) ? quarantena : []).filter((v) => v.id !== voce.id),
      voceQuarantena,
    ],
  };
}
