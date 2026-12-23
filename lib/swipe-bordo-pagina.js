// Unica regola swipe cambio pagina: elimina solo il gesto nativo
// indietro/avanti partito dall'estremo bordo. Tutti gli altri
// swipe restano intatti. Uno scorrimento orizzontale interno è
// libero solo se può davvero muoversi in quel verso; se è già a
// fine corsa, il gesto dal bordo non deve cambiare pagina.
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
