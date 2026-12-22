// Regola Vincenzo 2026-12-21: grammi e valori alimenti solo da 0
// in positivo. Il segno meno non entra nei campi; vuoto resta vuoto
// durante la digitazione e vale 0 nei calcoli, mai negativo.
export function pulisciNumeroNonNegativo(valore) {
  return String(valore ?? '').replace(/-/g, '');
}
// Parsing unico dei numeri scritti con la virgola decimale
// (es. "150,5" vale 150.5, non 150): vuoto o non valido vale NaN,
// così chi richiede il dato (pliche) lo tratta come mancante.
export function numeroConVirgola(valore) {
  if (typeof valore === 'number') return Number.isFinite(valore) ? valore : NaN;
  const testo = String(valore ?? '').trim().replace(',', '.');
  if (!testo) return NaN;
  const numero = Number(testo);
  return Number.isFinite(numero) ? numero : NaN;
}
export function numeroNonNegativo(valore) {
  const numero = numeroConVirgola(valore);
  return Number.isFinite(numero) && numero > 0 ? numero : 0;
}
