// Regola fissa Vincenzo (2026-12-22): tutti i pop-up a comparsa
// sul posto sovrastano qualsiasi schermata e/o elemento, mai
// nascosti o tagliati. Unica regola per tutti, presenti e futuri:
// portal su document.body (fuori da tendine con overflow hidden,
// righe con opacity e altri contenitori che tagliano o creano
// stacking context), position fixed ancorato al tasto che lo apre,
// z-index unico sopra schermate intere (100-200), pop-up centrali
// (300-450), offline (500) e timer/P/D/M (1000). Se sotto non c'è
// spazio si apre sopra il tasto; ai lati resta dentro lo schermo.
// Grafica del singolo pop-up invariata: qui solo posizione/livello.
export const Z_POPUP_SUL_POSTO = 10000;

// Posizione pura (testabile): ancora = rettangolo del tasto,
// larghezza/altezza = misure reali del pop-up già disegnato.
export function calcolaPosizionePopupSulPosto({
  ancora, larghezza, altezza, larghezzaSchermo, altezzaSchermo,
  allineamento = 'sinistra', scarto = 7, margine = 8,
}) {
  const sinistraIdeale = allineamento === 'destra'
    ? ancora.right - larghezza
    : ancora.left;
  const left = Math.max(
    margine,
    Math.min(sinistraIdeale, Math.max(margine, larghezzaSchermo - larghezza - margine)),
  );
  const spazioSotto = altezzaSchermo - margine - (ancora.bottom + scarto);
  const spazioSopra = ancora.top - scarto - margine;
  const sopra = altezza > spazioSotto && spazioSopra > spazioSotto;
  const topIdeale = sopra ? ancora.top - scarto - altezza : ancora.bottom + scarto;
  const top = Math.max(
    margine,
    Math.min(topIdeale, Math.max(margine, altezzaSchermo - altezza - margine)),
  );
  return { left, top, sopra };
}
