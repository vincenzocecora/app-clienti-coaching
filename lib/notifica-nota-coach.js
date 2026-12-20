// Notifica cliente per nota generale inserita dal coach.
// Modulo separato e rimovibile: trigger, rotta e log dedicati.
// Non scrive in chat e non condivide stato con tasto Invia,
// promemoria check/peso, peso, feedback macro o notifiche coach.
// Condivide solo la consegna push esistente: la campanella del
// cliente resta l'unico controllo comune.

export function dataRoma(valore) {
  const data = valore instanceof Date ? valore : new Date(valore);
  if (Number.isNaN(data.getTime())) return null;
  const parti = new Intl.DateTimeFormat('en-CA', {
    timeZone: 'Europe/Rome',
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  }).formatToParts(data);
  const valori = Object.fromEntries(parti.map((p) => [p.type, p.value]));
  return `${valori.year}-${valori.month}-${valori.day}`;
}

// La notifica parte solo se la nota e stata inserita in un giorno
// Europe/Rome successivo al giorno di creazione della scheda.
// Note del giorno di creazione (appunti durante il check) non
// notificano mai, nemmeno con retry nei giorni successivi.
export function notaCoachDaNotificare({ schedaCreataIl, notaCreataIl } = {}) {
  const giornoScheda = dataRoma(schedaCreataIl);
  const giornoNota = dataRoma(notaCreataIl);
  return Boolean(giornoScheda && giornoNota && giornoNota > giornoScheda);
}

export function contenutoNotificaNotaCoach({ programmaNome, testo } = {}) {
  const lettera = String(programmaNome || '').replace(/\s+/g, ' ').trim().slice(0, 20);
  const anteprima = String(testo || '').replace(/\s+/g, ' ').trim();
  const corpo = anteprima.length > 140 ? `${anteprima.slice(0, 137).trimEnd()}…` : anteprima;
  return {
    titolo: 'Nuova nota del coach',
    corpo: lettera ? `Note generali ${lettera}: ${corpo}` : `Note generali: ${corpo}`,
  };
}

export function classificaPushNotaCoach(push) {
  if (Number(push?.inviate || 0) > 0) return 'consegnata';
  if (push?.motivo === 'nessuna-subscription-attiva'
    || push?.motivo === 'cliente-non-approvato') return 'definitiva';
  return 'riprova';
}
