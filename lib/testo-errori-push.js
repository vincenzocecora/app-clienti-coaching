// Testo condiviso del motivo per cui un banner push non è stato
// consegnato: stessa mappa per chat pannello coach e Invia
// programmazione editor. Punto 16: a schermo solo italiano
// chiaro, niente termini tecnici (chiavi, configurazione del
// server, codici del servizio); il motivo tecnico resta nei log.
// L'unica dicitura diversa tra le due pagine resta un parametro.
export function motivoPushNonConsegnata(motivo, { clienteNonApprovato = 'il cliente non è approvato' } = {}) {
  const motivi = {
    'nessuna-subscription-attiva': 'Il cliente non ha le notifiche attive sul telefono.',
    'cliente-non-approvato': `${clienteNonApprovato.charAt(0).toUpperCase()}${clienteNonApprovato.slice(1)}.`,
  };
  if (motivi[motivo]) return motivi[motivo];
  console.error('Banner push non consegnato, motivo tecnico:', motivo || 'sconosciuto');
  return 'Le notifiche non sono disponibili in questo momento.';
}
