// Regola Vincenzo 2026-12-21: grammi e valori alimenti solo da 0
// in positivo. Il segno meno non entra nei campi; vuoto resta vuoto
// durante la digitazione e vale 0 nei calcoli, mai negativo.
export function pulisciNumeroNonNegativo(valore) {
  return String(valore ?? '').replace(/-/g, '');
}
export function numeroNonNegativo(valore) {
  const numero = Number(String(valore ?? '').trim().replace(',', '.'));
  return Number.isFinite(numero) && numero > 0 ? numero : 0;
}
