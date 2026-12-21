// Fonte unica date/orari (regola Vincenzo 2026-12-21):
// - orari solo dell'orologio 24h: da 00:00 a 23:59;
// - date solo esistenti sul calendario: niente 31-02, niente
//   29-02 negli anni non bisestili, niente mese 00/13 o giorno 00;
// - anni bisestili secondo la regola gregoriana (divisibile per 4,
//   i secoli solo se divisibili per 400: 2000 e 2400 bisestili,
//   2100/2200/2300 no). La regola vale per ogni anno, quindi i
//   calendari la riportano da oggi per i prossimi 100 anni e
//   oltre: il 29 febbraio compare solo negli anni bisestili.
// Nessun rollover silenzioso di Date: una data inesistente viene
// rifiutata, mai spostata sul mese successivo.

const GIORNI_MESE = [31, 28, 31, 30, 31, 30, 31, 31, 30, 31, 30, 31];

export function annoBisestile(anno) {
  const a = Number(anno);
  if (!Number.isInteger(a) || a < 1) return false;
  return a % 4 === 0 && (a % 100 !== 0 || a % 400 === 0);
}

// Anni bisestili da oggi (anno corrente incluso) per i prossimi
// 100 anni: es. dal 2026 al 2126 -> 2028, 2032, ..., 2096, 2104
// (2100 escluso, secolo non divisibile per 400), ..., 2124.
export function anniBisestiliProssimi100(oggi = new Date()) {
  const inizio = oggi.getFullYear();
  const anni = [];
  for (let anno = inizio; anno <= inizio + 100; anno += 1) {
    if (annoBisestile(anno)) anni.push(anno);
  }
  return anni;
}

// Giorni reali del mese (mese 1-12): febbraio 29 solo bisestile.
export function giorniNelMese(anno, mese) {
  const a = Number(anno);
  const m = Number(mese);
  if (!Number.isInteger(a) || a < 1 || !Number.isInteger(m) || m < 1 || m > 12) return 0;
  return m === 2 && annoBisestile(a) ? 29 : GIORNI_MESE[m - 1];
}

// Parti di una data ISO YYYY-MM-DD esistente, altrimenti null.
export function partiDataIso(data) {
  const m = String(data || '').match(/^(\d{4})-(\d{2})-(\d{2})$/);
  if (!m) return null;
  const anno = Number(m[1]);
  const mese = Number(m[2]);
  const giorno = Number(m[3]);
  if (anno < 1 || giorno < 1 || giorno > giorniNelMese(anno, mese)) return null;
  return { anno, mese, giorno };
}

export const dataIsoValida = (data) => partiDataIso(data) !== null;

// Data italiana GG-MM-AAAA (o GG/MM/AAAA) esistente -> ISO, else ''.
export function dataItalianaInIso(testo) {
  const m = String(testo || '').trim().match(/^(\d{2})[-/](\d{2})[-/](\d{4})$/);
  if (!m) return '';
  const iso = `${m[3]}-${m[2]}-${m[1]}`;
  return dataIsoValida(iso) ? iso : '';
}

// Orario dell'orologio 24h, formato HH:MM: 00:00-23:59.
export const oraValida = (ora) => /^([01]\d|2[0-3]):[0-5]\d$/.test(String(ora || ''));

// Valore da salvare: la data/l'orario solo se esistono, else ''.
export const dataValidaOvuota = (data) => (dataIsoValida(data) ? String(data) : '');
export const oraValidaOvuota = (ora) => (oraValida(ora) ? String(ora) : '');

export const isoDaData = (d) => `${String(d.getFullYear()).padStart(4, '0')}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;

// Date locale da ISO esistente (null se inesistente): setFullYear
// evita la mappatura 1900 degli anni 0000-0099 di new Date(anno,...).
export function dataDaIso(data) {
  const parti = partiDataIso(data);
  if (!parti) return null;
  const d = new Date(2000, parti.mese - 1, parti.giorno);
  d.setFullYear(parti.anno);
  return d;
}

export function spostaMese(anno, mese, delta) {
  const totale = anno * 12 + mese + delta;
  return { anno: Math.floor(totale / 12), mese: ((totale % 12) + 12) % 12 };
}

// Griglia lunedì-domenica del mese (mese 0-11, come Date): celle
// vuote iniziali + soli giorni esistenti, 29 febbraio solo negli
// anni bisestili (regola sopra, valida prossimi 100 anni e oltre).
export function celleMese(anno, mese) {
  const giorni = giorniNelMese(anno, mese + 1);
  if (!giorni) return [];
  const primo = dataDaIso(`${String(anno).padStart(4, '0')}-${String(mese + 1).padStart(2, '0')}-01`);
  const vuote = (primo.getDay() + 6) % 7;
  return [
    ...Array.from({ length: vuote }, () => null),
    ...Array.from({ length: giorni }, (_, i) => `${String(anno).padStart(4, '0')}-${String(mese + 1).padStart(2, '0')}-${String(i + 1).padStart(2, '0')}`),
  ];
}
