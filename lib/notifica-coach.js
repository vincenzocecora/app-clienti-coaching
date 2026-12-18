// Notifiche al coach per attività del cliente (messaggio chat,
// peso, feedback macro). Logica pura condivisa da rotta e test:
// chiave anti-duplicati, titolo/corpo banner, classificazione
// dell'esito push (consegnata / campanella spenta / da riprovare).
// Non tocca campanella cliente né promemoria check.

export const TIPI_NOTIFICA_COACH = ['messaggio', 'peso', 'feedback-macro'];

export function chiaveNotificaCoach({ tipo, clienteId, riferimentoId, schedaId, feedbackId }) {
  if (tipo === 'feedback-macro') return `coach:feedback-macro:${schedaId}:${feedbackId}`;
  return `coach:${tipo}:${clienteId}:${riferimentoId}`;
}

function nomeBreve(nome, email) {
  const pulito = String(nome || '').trim();
  if (pulito && !pulito.includes('@')) return pulito.split(/\s+/)[0];
  const daEmail = String(email || '').split('@')[0].trim();
  return daEmail || 'Cliente';
}

export function contenutoNotificaCoach({ tipo, nomeCliente, emailCliente, testo, peso, settimana }) {
  const nome = nomeBreve(nomeCliente, emailCliente);
  if (tipo === 'peso') {
    const valore = Number(peso);
    const formattato = Number.isFinite(valore)
      ? valore.toLocaleString('it-IT', { maximumFractionDigits: 1 })
      : String(peso || '');
    return {
      titolo: `Nuovo peso — ${nome}`,
      corpo: `Peso inviato: ${formattato} kg`,
    };
  }
  if (tipo === 'feedback-macro') {
    const prefisso = settimana ? `Settimana ${settimana}: ` : '';
    return {
      titolo: `Feedback macro — ${nome}`,
      corpo: `${prefisso}${String(testo || '').trim()}`.slice(0, 300),
    };
  }
  return {
    titolo: `Nuovo messaggio — ${nome}`,
    corpo: String(testo || '').trim().slice(0, 300),
  };
}

// Esito complessivo verso tutti gli account coach:
// - consegnata: almeno un banner partito;
// - spenta: nessun dispositivo attivo (campanella disattivata o
//   mai attivata): definitivo, il cliente non deve riprovare;
// - riprova: configurazione/lettura/push-service transitori:
//   la rotta risponde 503 e il cliente accoda un nuovo tentativo.
export function classificaEsitiPushCoach(esiti) {
  const lista = Array.isArray(esiti) ? esiti : [];
  if (lista.some((e) => Number(e?.inviate || 0) > 0)) return 'consegnata';
  if (!lista.length) return 'riprova';
  if (lista.every((e) => e?.motivo === 'nessuna-subscription-attiva')) return 'spenta';
  return 'riprova';
}
