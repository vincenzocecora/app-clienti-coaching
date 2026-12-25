// Testo promemoria peso: modulo separato e cancellabile.
// Produce e riconosce solo il messaggio esatto approvato, così la
// chat può evidenziare PESO e ANDAMENTO PESO in maiuscolo,
// grassetto e bordeaux senza trasformare nulla in link.

// Chiave vista pull-refresh: definizione unica (pannello + promemoria).
export const CHIAVE_VISTA_PROMEMORIA_PESO = 'promemoria-peso-vista';

export const GIORNI_PROMEMORIA_PESO = [
  { valore: 1, nome: 'Lunedì' },
  { valore: 2, nome: 'Martedì' },
  { valore: 3, nome: 'Mercoledì' },
  { valore: 4, nome: 'Giovedì' },
  { valore: 5, nome: 'Venerdì' },
  { valore: 6, nome: 'Sabato' },
  { valore: 7, nome: 'Domenica' },
];

// Orari canonici salvati nel database; in pagina 06:00 si mostra
// come 6:00, come nell'anteprima approvata.
export const ORARI_PROMEMORIA_PESO = ['06:00', '14:00', '20:00'];

export const TESTO_PROMEMORIA_PESO =
  'Ricordati di inviarmi il PESO nella sezione ANDAMENTO PESO ⚖️';

export function giornoPromemoriaPesoValido(giorno) {
  return Number.isInteger(Number(giorno)) && Number(giorno) >= 1 && Number(giorno) <= 7;
}

export function oraPromemoriaPesoValida(ora) {
  return ORARI_PROMEMORIA_PESO.includes(String(ora || ''));
}

export function nomeGiornoPromemoriaPeso(giorno) {
  return GIORNI_PROMEMORIA_PESO.find((g) => g.valore === Number(giorno))?.nome || '';
}

export function formattaOraPromemoriaPeso(ora) {
  return String(ora || '').replace(/^0/, '');
}

// Riconosce solo il promemoria esatto: i messaggi normali del coach
// restano testo semplice, senza evidenziazioni o link automatici.
export function analizzaTestoPromemoriaPeso(testo) {
  return String(testo || '') === TESTO_PROMEMORIA_PESO ? { testo: TESTO_PROMEMORIA_PESO } : null;
}
