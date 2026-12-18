// Notifica coach per un nuovo cliente in attesa di approvazione.
// Modulo separato e rimovibile: logica pura per chiave
// anti-duplicati, contenuto banner e classificazione esito push.
// Non condivide stato con chat, peso, feedback macro, promemoria
// check o campanella; usa solo la consegna push già esistente.

export function chiaveNotificaNuovoCliente(clienteId) {
  return `nuovo-cliente:${clienteId}`;
}

function nomeCliente(nome, email) {
  const pulito = String(nome || '').replace(/\s+/g, ' ').trim();
  if (pulito && !pulito.includes('@')) return pulito.slice(0, 120);
  const emailPulita = String(email || '').trim();
  if (emailPulita) return emailPulita.slice(0, 120);
  return 'Nuovo cliente';
}

export function contenutoNotificaNuovoCliente({ nomeCliente: nome, emailCliente } = {}) {
  return {
    titolo: `Nuovo cliente — ${nomeCliente(nome, emailCliente)}`,
    corpo: 'Richiesta di approvazione in attesa.',
  };
}

// - consegnata: almeno un banner partito;
// - spenta: nessun dispositivo coach attivo (campanella disattivata
//   o mai attivata): esito definitivo, nessun retry;
// - riprova: errore transitorio di configurazione/lettura/push.
export function classificaEsitiPushNuovoCliente(esiti) {
  const lista = Array.isArray(esiti) ? esiti : [];
  if (lista.some((e) => Number(e?.inviate || 0) > 0)) return 'consegnata';
  if (!lista.length) return 'riprova';
  if (lista.every((e) => e?.motivo === 'nessuna-subscription-attiva')) return 'spenta';
  return 'riprova';
}
