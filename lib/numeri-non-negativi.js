// Punto 22 (Vincenzo, 2026-12-23) — numeri: una sola regola.
// Decimali a schermo sempre con la virgola; in scrittura virgola e
// punto sono accettati e normalizzati alla virgola. Totali/macro
// interi compatti, senza separatore delle migliaia. Zero vero = 0,
// dato mancante = —; campo da compilare = •, ora mancante = --:--.
// Eccezione approvata Generatore: grammi generati interi uno a uno,
// totali interi e scarto firmato senza virgole; la grammatura
// fissata a mano con decimale resta esatta (123,5 g).
export const SEGNO_DATO_MANCANTE = '—';
export const SEGNO_CAMPO_DA_COMPILARE = '•';
export const SEGNO_ORA_MANCANTE = '--:--';

// Regola Vincenzo 2026-12-21: grammi e valori alimenti solo da 0
// in positivo. Il segno meno non entra nei campi; vuoto resta vuoto
// durante la digitazione e vale 0 nei calcoli, mai negativo. Il
// punto digitato diventa subito virgola (una sola virgola resta).
export function pulisciNumeroNonNegativo(valore) {
  const testo = String(valore ?? '').replace(/-/g, '').replace(/\./g, ',');
  const primaVirgola = testo.indexOf(',');
  if (primaVirgola === -1) return testo;
  return testo.slice(0, primaVirgola + 1) + testo.slice(primaVirgola + 1).replace(/,/g, '');
}

// Parsing unico dei numeri scritti con virgola o punto decimale
// (es. "150,5" e "150.5" valgono 150.5, non 150): vuoto o non
// valido vale NaN, così chi richiede il dato (pliche) lo tratta
// come mancante.
export function numeroConVirgola(valore) {
  if (typeof valore === 'number') return Number.isFinite(valore) ? valore : NaN;
  let testo = String(valore ?? '').trim();
  if (!testo) return NaN;
  if (testo.includes(',') && testo.includes('.')) testo = testo.replace(/\./g, '');
  testo = testo.replace(',', '.');
  if ((testo.match(/\./g) || []).length > 1) return NaN;
  const numero = Number(testo);
  return Number.isFinite(numero) ? numero : NaN;
}

// Valore arrivato dal web (Open Food Facts): arrotondato a un
// decimale, mancante/non valido = null. Unico per ricerca web e
// codice a barre.
export function numeroWeb(valore) {
  const n = parseFloat(String(valore ?? '').replace(',', '.'));
  // Precisione fonte conservata: mai arrotondare i valori web.
  return Number.isFinite(n) ? n : null;
}

export function numeroNonNegativo(valore) {
  const numero = numeroConVirgola(valore);
  return Number.isFinite(numero) && numero > 0 ? numero : 0;
}

// Primo valore presente (0 e "0" sono presenti): distingue lo zero
// vero dal dato mancante, mai confusi da `valore || '—'`.
export function primoValorePresente(...valori) {
  return valori.find((v) => v !== null && v !== undefined && String(v).trim() !== '');
}

// Formattatore unico a schermo: virgola decimale, niente separatore
// delle migliaia, mancante = —, zero vero = 0.
export function formattaNumero(valore, decimaliMax = 10, decimaliMin = 0) {
  const numero = numeroConVirgola(valore);
  if (!Number.isFinite(numero)) return SEGNO_DATO_MANCANTE;
  const max = Math.max(0, Math.min(10, decimaliMax));
  const min = Math.max(0, Math.min(max, decimaliMin));
  let testo = numero.toFixed(max);
  if (testo.includes('.')) {
    testo = testo.replace(/0+$/, '').replace(/\.$/, '');
    const decimali = (testo.split('.')[1] || '').length;
    if (decimali < min) testo += (testo.includes('.') ? '' : '.') + '0'.repeat(min - decimali);
  } else if (min > 0) {
    testo += '.' + '0'.repeat(min);
  }
  if (testo === '-0') testo = '0';
  return testo.replace('.', ',');
}

// Totale/macro intero compatto (K3070 C430 P180 G70).
export function formattaIntero(valore) {
  const numero = numeroConVirgola(valore);
  return Number.isFinite(numero) ? String(Math.round(numero)) : SEGNO_DATO_MANCANTE;
}

// Scarto firmato intero senza virgola (C+10 G-3, zero senza segno).
export function formattaScarto(valore) {
  const numero = numeroConVirgola(valore);
  if (!Number.isFinite(numero)) return SEGNO_DATO_MANCANTE;
  const intero = Math.round(numero);
  return intero > 0 ? `+${intero}` : String(intero);
}

// Valore esatto senza arrotondamento (grammi fissati, valori
// alimento): 123,5 resta 123,5; mancante = —.
export function formattaNumeroEsatto(valore) {
  return formattaNumero(valore, 10, 0);
}

// Valore già scritto (target macro in scheda) mostrato con la
// virgola: "0" resta 0, vuoto diventa —.
export function formattaValoreOMancante(valore) {
  return formattaNumeroEsatto(valore);
}

// Testo di un campo numero: vuoto resta vuoto in digitazione,
// valore numerico grezzo (123.5) si mostra con la virgola.
export function testoCampoNumero(valore) {
  if (valore === null || valore === undefined || String(valore).trim() === '') return '';
  return typeof valore === 'number' ? formattaNumeroEsatto(valore) : String(valore).replace('.', ',');
}

// Riga valori alimento unica: K intero, C/P/G esatti con virgola,
// mancante = — (mai G1.1 a schermo).
export function testoValoriAlimento(alimento) {
  if (!alimento) return null;
  return `K${formattaIntero(alimento.kcal)} C${formattaNumeroEsatto(alimento.c)} P${formattaNumeroEsatto(alimento.p)} G${formattaNumeroEsatto(alimento.g)}`;
}
