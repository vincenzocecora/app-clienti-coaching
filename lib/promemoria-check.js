// Logica pura del promemoria check: giorno prima alle 9:00 Europe/Rome,
// una sola volta per appuntamento anche se data/ora vengono spostate.

const FUSO = 'Europe/Rome';

function partiRoma(adesso = new Date()) {
  const parti = new Intl.DateTimeFormat('en-CA', {
    timeZone: FUSO,
    year: 'numeric', month: '2-digit', day: '2-digit',
    hour: '2-digit', minute: '2-digit', hourCycle: 'h23',
  }).formatToParts(adesso);
  const valore = (tipo) => Number(parti.find((p) => p.type === tipo)?.value || 0);
  return {
    anno: valore('year'), mese: valore('month'), giorno: valore('day'),
    ora: valore('hour') % 24, minuto: valore('minute'),
  };
}

const isoDaParti = ({ anno, mese, giorno }) => (
  `${String(anno).padStart(4, '0')}-${String(mese).padStart(2, '0')}-${String(giorno).padStart(2, '0')}`
);

export function dataIsoValida(valore) {
  const m = String(valore || '').trim().match(/^(\d{4})-(\d{2})-(\d{2})$/);
  if (!m) return null;
  const data = new Date(Date.UTC(Number(m[1]), Number(m[2]) - 1, Number(m[3])));
  if (
    data.getUTCFullYear() !== Number(m[1])
    || data.getUTCMonth() !== Number(m[2]) - 1
    || data.getUTCDate() !== Number(m[3])
  ) return null;
  return `${m[1]}-${m[2]}-${m[3]}`;
}

export function aggiungiGiorniIso(iso, giorni) {
  const valida = dataIsoValida(iso);
  if (!valida) return null;
  const [anno, mese, giorno] = valida.split('-').map(Number);
  const data = new Date(Date.UTC(anno, mese - 1, giorno + giorni));
  return isoDaParti({ anno: data.getUTCFullYear(), mese: data.getUTCMonth() + 1, giorno: data.getUTCDate() });
}

export function differenzaGiorniIso(a, b) {
  const validaA = dataIsoValida(a);
  const validaB = dataIsoValida(b);
  if (!validaA || !validaB) return null;
  const tempo = (iso) => {
    const [anno, mese, giorno] = iso.split('-').map(Number);
    return Date.UTC(anno, mese - 1, giorno);
  };
  return Math.round((tempo(validaA) - tempo(validaB)) / 86400000);
}

// Il cron Vercel gira ogni ora (UTC): qui si decide se a Roma sono le 9.
// La finestra fino alle 11:59 copre ritardi/outage brevi del cron senza
// inviare la sera un promemoria per un check inserito dopo le 9.
export function finestraPromemoria(adesso = new Date()) {
  const parti = partiRoma(adesso);
  const oggi = isoDaParti(parti);
  return {
    oggi,
    domani: aggiungiGiorniIso(oggi, 1),
    oraRoma: parti.ora,
    minutoRoma: parti.minuto,
    attiva: parti.ora >= 9 && parti.ora < 12,
  };
}

export function normalizzaOraCheck(valore) {
  const m = String(valore || '').trim().match(/^(\d{1,2}):(\d{2})/);
  if (!m) return '';
  const ora = Number(m[1]);
  const minuto = Number(m[2]);
  if (ora > 23 || minuto > 59) return '';
  return `${String(ora).padStart(2, '0')}:${String(minuto).padStart(2, '0')}`;
}

export function chiavePromemoria({ clienteId, schedaId, dataCheck, oraCheck }) {
  return ['check', clienteId, schedaId || 'senza-scheda', dataCheck, normalizzaOraCheck(oraCheck) || 'senza-ora'].join(':');
}

export function testoPromemoria({ nome, dataCheck, oraCheck }) {
  const primoNome = String(nome || '').trim().split(/\s+/)[0];
  const saluto = primoNome && !primoNome.includes('@') ? `Ciao ${primoNome},` : 'Ciao,';
  const [anno, mese, giorno] = String(dataCheck).split('-');
  const data = `${giorno}-${mese}-${anno}`;
  const ora = normalizzaOraCheck(oraCheck);
  return `${saluto} ti ricordo il check previsto domani, ${data}${ora ? `, alle ${ora}` : ''}. Vincenzo Cecora`;
}

// Un promemoria già inviato per la stessa scheda con data vicina è lo
// stesso appuntamento spostato (data/ora cambiate): non si rimanda.
// Oltre 14 giorni è un nuovo check sulla stessa scheda e si può inviare.
// Stessa data/ora su un'altra scheda dello stesso cliente: doppione.
export function promemoriaGiaInviato(logs, { clienteId, schedaId, dataCheck, oraCheck }) {
  const ora = normalizzaOraCheck(oraCheck);
  return (logs || []).some((log) => {
    if (!log || log.cliente_id !== clienteId) return false;
    if (log.data_check === dataCheck && normalizzaOraCheck(log.ora_check) === ora) return true;
    if (!schedaId || log.scheda_id !== schedaId) return false;
    const differenza = differenzaGiorniIso(dataCheck, log.data_check);
    return differenza !== null && Math.abs(differenza) <= 14;
  });
}
