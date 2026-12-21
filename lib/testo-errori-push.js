// Testo condiviso del motivo per cui un banner push non è stato
// consegnato: stessa mappa per chat pannello coach e Invia
// programmazione editor. L'unica dicitura diversa tra le due
// pagine resta un parametro, così i testi mostrati non cambiano.
export function motivoPushNonConsegnata(motivo, { clienteNonApprovato = 'cliente non approvato' } = {}) {
  const motivi = {
    'nessuna-subscription-attiva': 'il cliente non ha le notifiche attive sul telefono',
    'vapid-mancanti': 'chiavi notifiche mancanti sul server',
    'vapid-non-valide': 'chiavi notifiche del server non valide',
    'vapid-non-corrispondenti': 'chiavi notifiche del server non corrispondenti',
    'vapid-subject-non-valido': 'configurazione notifiche del server non valida',
    'errore-lettura-subscription': 'lettura dispositivi del cliente non riuscita',
    'cliente-non-approvato': clienteNonApprovato,
  };
  return motivi[motivo]
    || (String(motivo || '').startsWith('push-service-')
      ? `il servizio notifiche ha rifiutato l'invio (${String(motivo).replace('push-service-', '')})`
      : 'motivo sconosciuto');
}
