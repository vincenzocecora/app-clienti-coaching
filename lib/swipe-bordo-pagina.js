// Unica regola pila di navigazione + swipe indietro.
// Ogni apertura (route o sezione nell'indirizzo) crea un gradino
// della pila; ogni ritorno a un gradino già presente tronca la
// pila fino a lì. Lo swipe dal bordo sinistro verso destra torna
// al gradino immediatamente precedente, a ritroso fino alla HOME
// (o al pannello coach / login, radici). Il gesto nativo del
// telefono resta bloccato su entrambi i bordi: niente schermate
// trascinate/sovrapposte, cambio istantaneo deciso da noi.
// Tutti gli altri swipe approvati restano intatti: uno
// scorrimento orizzontale interno è libero solo se può davvero
// muoversi in quel verso; a fine corsa non cambia pagina.
export const MARGINE_BORDO_PAGINA = 24;
export const SOGLIA_SWIPE_BORDO = 2;
// Rilascio che conferma l'indietro: trascinamento deciso oppure
// colpo rapido (flick) più corto ma veloce.
export const DISTANZA_SWIPE_INDIETRO = 64;
export const DISTANZA_FLICK_INDIETRO = 32;
export const DURATA_FLICK_INDIETRO = 280;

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

// Vero solo per lo swipe indietro confermato al rilascio: partito
// dal bordo sinistro, verso destra, orizzontale dominante.
export function swipeIndietroConfermato({ inizioX, inizioY, x, y, larghezza, durataMs = Infinity }) {
  if (bordoSwipePagina(inizioX, larghezza) !== 'sinistro') return false;
  const dx = x - inizioX;
  const dy = y - inizioY;
  if (dx <= 0 || dx <= Math.abs(dy) * 1.5) return false;
  if (dx >= DISTANZA_SWIPE_INDIETRO) return true;
  return dx >= DISTANZA_FLICK_INDIETRO && durataMs <= DURATA_FLICK_INDIETRO;
}

const RADICI = ['/cliente', '/coach', '/login'];
export function eRadiceNavigazione(url) {
  return RADICI.includes(String(url || '').split('?')[0]);
}

// Pila di partenza per ingresso diretto/ricarica senza pila
// salvata: i genitori noti, fino alla radice. Esempio:
// /cliente/scheda/9?sezione=dati ->
// [/cliente, /cliente/scheda/9, /cliente/scheda/9?sezione=dati]
export function seminaPilaNavigazione(url) {
  const u = String(url || '/');
  const [percorso, query = ''] = u.split('?');
  const params = new URLSearchParams(query);
  if (percorso === '/cliente' && params.get('vista')) return ['/cliente', u];
  if (/^\/cliente\/scheda\/[^/]+$/.test(percorso)) {
    return params.get('sezione') ? ['/cliente', percorso, u] : ['/cliente', u];
  }
  if (/^\/coach\/scheda\/[^/]+$/.test(percorso)) return ['/coach', u];
  if (/^\/info\/[^/]+$/.test(percorso)) return ['/info', u];
  if (percorso === '/privacy') return ['/registrati', u];
  return [u];
}

// Registra l'indirizzo corrente nella pila e restituisce la
// nuova pila (mai mutata in posto):
// - stessa cima: invariata (refresh, ri-render);
// - radice: pila azzerata alla radice (HOME/pannello/login sono
//   il fondo: da lì l'indietro non esce dall'app);
// - indirizzo già presente sotto la cima: ritorno, tronca fino
//   a quel gradino (tasti Indietro/Torna, senza doppioni);
// - altrimenti: apertura, nuovo gradino in cima.
export function registraUrlInPila(pila, url) {
  const corrente = String(url || '/');
  const attuale = Array.isArray(pila) ? pila.filter((x) => typeof x === 'string' && x) : [];
  const [percorso, query = ''] = corrente.split('?');
  const sezioneCliente = percorso === '/cliente' && new URLSearchParams(query).get('vista');
  if (eRadiceNavigazione(corrente) && !sezioneCliente) return [corrente];
  if (attuale[attuale.length - 1] === corrente) return attuale;
  const indice = attuale.lastIndexOf(corrente);
  if (indice >= 0) return attuale.slice(0, indice + 1);
  if (!attuale.length) return seminaPilaNavigazione(corrente);
  return [...attuale, corrente];
}

// Un passo indietro nella pila: { pila, url } con url da mostrare,
// oppure null se siamo già alla radice/fondo.
export function passoIndietroPila(pila) {
  const attuale = Array.isArray(pila) ? pila.filter((x) => typeof x === 'string' && x) : [];
  if (attuale.length < 2) return null;
  const nuova = attuale.slice(0, -1);
  return { pila: nuova, url: nuova[nuova.length - 1] };
}
