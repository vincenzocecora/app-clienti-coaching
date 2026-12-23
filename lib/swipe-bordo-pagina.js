// Unica regola swipe dal bordo: rotella indietro.
// Dal bordo sinistro, tirando verso destra, compare la rotella
// bianca nello stesso stile del refresh: cresce piano con
// resistenza maggiore della rotella refresh (il refresh segue il
// dito a 0,5 e scatta a 70px; qui segue a 0,38 e il punto di
// non ritorno è a 150px di tiro). Raggiunto il punto di non
// ritorno si esegue semplicemente la funzione Indietro già
// presente nella schermata (tasto marcato data-indietro="1"):
// nessuna nuova logica di navigazione, nessuna pila, nessuna
// sovrapposizione di schermate. Sotto soglia la rotella rientra
// e la pagina resta ferma.
// Il gesto nativo del telefono dal bordo (indietro/avanti che
// trascina la schermata precedente) resta bloccato su entrambi
// i bordi: dal bordo destro non si cambia mai pagina e dal
// sinistro si torna indietro solo con la rotella oltre soglia.
// Tutti gli altri swipe approvati restano intatti: uno
// scorrimento orizzontale interno è libero solo se può davvero
// muoversi in quel verso; a fine corsa non cambia pagina.
export const MARGINE_BORDO_PAGINA = 24;
export const SOGLIA_SWIPE_BORDO = 2;
// Punto di non ritorno: tiro del dito in px, più del doppio
// della soglia refresh (70px).
export const SOGLIA_ROTELLA_INDIETRO = 150;
// Resistenza: la rotella avanza a 0,38 del tiro, meno del
// refresh (0,5).
export const RESISTENZA_ROTELLA_INDIETRO = 0.38;
export const DIAMETRO_MIN_ROTELLA_INDIETRO = 26;
export const DIAMETRO_MAX_ROTELLA_INDIETRO = 56;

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

// Decisione al primo movimento dal bordo sinistro: la rotella
// si aggancia subito, appena il gesto è orizzontale verso
// destra oltre 2px, e il gestore blocca il gesto nativo in
// cattura prima che il telefono trascini la schermata
// precedente (con l'aggancio a 8px lo swipe pagina nativo
// partiva prima della rotella). Un gesto verticale deciso
// resta libero: scroll e pull-refresh invariati.
export function decisioneRotellaIndietro(dx, dy) {
  if (!Number.isFinite(dx) || !Number.isFinite(dy)) return null;
  if (Math.abs(dy) > 12 && Math.abs(dy) >= Math.abs(dx)) return 'libero';
  if (dx > SOGLIA_SWIPE_BORDO && dx > Math.abs(dy)) return 'rotella';
  return null;
}

// Progresso della rotella indietro per un tiro (dx, dy) dal
// bordo sinistro: 0 finché il gesto non è orizzontale verso
// destra, poi cresce con resistenza fino a 1 al punto di non
// ritorno. Oltre resta 1: non si torna indietro dal tiro.
export function progressoRotellaIndietro(dx, dy) {
  if (!Number.isFinite(dx) || !Number.isFinite(dy)) return 0;
  if (dx <= SOGLIA_SWIPE_BORDO || dx <= Math.abs(dy)) return 0;
  return Math.min(1, dx / SOGLIA_ROTELLA_INDIETRO);
}

export function puntoNonRitornoRotellaIndietro(dx, dy) {
  return progressoRotellaIndietro(dx, dy) >= 1;
}

// Quanto la rotella entra dal bordo sinistro: segue il tiro
// frenata dalla resistenza, mai oltre il punto di non ritorno.
export function avanzamentoRotellaIndietro(dx) {
  if (!Number.isFinite(dx) || dx <= 0) return 0;
  return Math.min(dx, SOGLIA_ROTELLA_INDIETRO) * RESISTENZA_ROTELLA_INDIETRO;
}

// Diametro della rotella: più viene tirata, più si fa grande,
// da 26px appena compare a 56px al punto di non ritorno.
export function diametroRotellaIndietro(progresso) {
  const p = Number.isFinite(progresso) ? Math.max(0, Math.min(1, progresso)) : 0;
  return DIAMETRO_MIN_ROTELLA_INDIETRO + (DIAMETRO_MAX_ROTELLA_INDIETRO - DIAMETRO_MIN_ROTELLA_INDIETRO) * p;
}
