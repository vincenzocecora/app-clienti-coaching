// Regola unica PC per tutte le tendine con opzioni: digitando a
// menu aperto si evidenzia la prima opzione il cui nome inizia
// con la sequenza digitata. Maiuscole, spazi, trattini e accenti
// non contano (SUP, sup, s-u-p e super set trovano Super-Set).
export const PAUSA_RICERCA_MENU_MS = 900;

export function normalizzaRicercaMenu(testo) {
  return String(testo ?? '')
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .replace(/[^a-z0-9]/g, '');
}

export function indiceOpzionePerPrefisso(opzioni, sequenza) {
  const prefisso = normalizzaRicercaMenu(sequenza);
  if (!prefisso) return -1;
  return (opzioni || []).findIndex((o) => {
    const etichetta = typeof o === 'string' ? o : (o?.etichetta ?? o?.valore ?? '');
    return normalizzaRicercaMenu(etichetta).startsWith(prefisso);
  });
}
