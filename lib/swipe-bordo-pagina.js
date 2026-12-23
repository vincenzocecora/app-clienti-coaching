// Unica regola swipe cambio pagina: eliminato.
// La navigazione avviene solo con i tasti (Indietro, TORNA AD
// HOME, Apri): cambio istantaneo, una schermata alla volta,
// nessuna sovrapposizione. Il gesto nativo del telefono dal
// bordo (indietro/avanti che trascina la schermata precedente)
// resta bloccato su entrambi i bordi, così lo swipe dal bordo
// non cambia pagina in nessun verso.
// Tutti gli altri swipe approvati restano intatti: uno
// scorrimento orizzontale interno è libero solo se può davvero
// muoversi in quel verso; a fine corsa non cambia pagina.
export const MARGINE_BORDO_PAGINA = 24;
export const SOGLIA_SWIPE_BORDO = 2;

export function bordoSwipePagina(inizioX, larghezza, margine = MARGINE_BORDO_PAGINA) {
  if (!Number.isFinite(inizioX) || !Number.isFinite(larghezza) || larghezza <= 0) return null;
  if (inizioX <= margine) return 'sinistro';
  if (inizioX >= larghezza - margine) return 'destro';
  return null;
}

export function daBloccareSwipeBordo({ inizioX, inizioY, x, y, larghezza, scorrimentoInternoPossibile = false }) {
  const bordo = bordoSwipePagina(inizioX, larghezza);
  if (!bordo || scorrimentoInternoPossibile) return false;
  const dx = x - inizioX;
  const dy = y - inizioY;
  if (Math.abs(dx) <= SOGLIA_SWIPE_BORDO || Math.abs(dx) <= Math.abs(dy)) return false;
  return bordo === 'sinistro' ? dx > 0 : dx < 0;
}
