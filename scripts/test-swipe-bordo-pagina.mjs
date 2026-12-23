import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import {
  avanzamentoRotellaIndietro, bordoSwipePagina, daBloccareSwipeBordo,
  decisioneRotellaIndietro, diametroRotellaIndietro, progressoRotellaIndietro,
  deveTornareIndietroAlRilascio, daFermareTouchStartBordo,
  RESISTENZA_ROTELLA_INDIETRO, SOGLIA_ROTELLA_INDIETRO,
} from '../lib/swipe-bordo-pagina.js';
const L = 390;
// Bordi e blocco gesto nativo (entrambi i bordi, niente fantasma)
assert.equal(bordoSwipePagina(24, L), 'sinistro');
assert.equal(bordoSwipePagina(25, L), null);
assert.equal(bordoSwipePagina(366, L), 'destro');
assert.equal(bordoSwipePagina(365, L), null);
assert.equal(daBloccareSwipeBordo({ inizioX: 5, inizioY: 400, x: 9, y: 401, larghezza: L }), true);
assert.equal(daBloccareSwipeBordo({ inizioX: 385, inizioY: 400, x: 381, y: 399, larghezza: L }), true);
assert.equal(daBloccareSwipeBordo({ inizioX: 5, inizioY: 400, x: 60, y: 400, larghezza: L, scorrimentoInternoPossibile: true }), false);
assert.equal(daBloccareSwipeBordo({ inizioX: 100, inizioY: 400, x: 220, y: 400, larghezza: L }), false);
assert.equal(daBloccareSwipeBordo({ inizioX: 5, inizioY: 400, x: 0, y: 400, larghezza: L }), false);
assert.equal(daBloccareSwipeBordo({ inizioX: 5, inizioY: 400, x: 9, y: 520, larghezza: L }), false);
// Solo rotella: aggancio immediato al primo movimento
// orizzontale oltre 2px, prima del gesto nativo del telefono
// (a 8px lo swipe pagina partiva prima della rotella)
assert.equal(decisioneRotellaIndietro(2, 0), null);
assert.equal(decisioneRotellaIndietro(3, 0), 'rotella');
assert.equal(decisioneRotellaIndietro(3, 2), 'rotella');
assert.equal(decisioneRotellaIndietro(3, 5), null);
assert.equal(decisioneRotellaIndietro(-30, 0), null);
assert.equal(decisioneRotellaIndietro(0, 30), 'libero');
assert.equal(decisioneRotellaIndietro(5, 20), 'libero');
// Rotella indietro: resistenza maggiore del refresh (segue a
// 0,38 contro 0,5; soglia a 150px contro 70px)
assert.ok(RESISTENZA_ROTELLA_INDIETRO < 0.5);
assert.ok(SOGLIA_ROTELLA_INDIETRO > 70 * 2);
assert.equal(progressoRotellaIndietro(0, 0), 0);
assert.equal(progressoRotellaIndietro(2, 0), 0);
assert.equal(progressoRotellaIndietro(75, 80), 0);
assert.equal(progressoRotellaIndietro(-75, 0), 0);
assert.equal(progressoRotellaIndietro(75, 10), 0.5);
assert.equal(progressoRotellaIndietro(149, 0) < 1, true);
// Stessa attivazione del refresh: oltre soglia con il dito
// ancora appoggiato non parte nulla; parte solo al rilascio e
// solo se in quel momento il tiro è ancora oltre soglia.
assert.equal(deveTornareIndietroAlRilascio(149, 0, true), false);
assert.equal(deveTornareIndietroAlRilascio(150, 0, false), false);
assert.equal(deveTornareIndietroAlRilascio(300, 0, false), false);
assert.equal(deveTornareIndietroAlRilascio(150, 0, true), true);
assert.equal(deveTornareIndietroAlRilascio(300, 0, true), true);
assert.equal(deveTornareIndietroAlRilascio(120, 0, true), false);
assert.equal(progressoRotellaIndietro(300, 0), 1);
assert.equal(avanzamentoRotellaIndietro(100), 38);
assert.equal(avanzamentoRotellaIndietro(300), 57);
assert.equal(avanzamentoRotellaIndietro(-10), 0);
// Più viene tirata, più si fa grande: 26px -> 56px
assert.equal(diametroRotellaIndietro(0), 26);
assert.equal(diametroRotellaIndietro(0.5), 41);
assert.equal(diametroRotellaIndietro(1), 56);
assert.ok(diametroRotellaIndietro(0.25) < diametroRotellaIndietro(0.75));
// Codice: rotella nel gestore unico, esegue il tasto Indietro
// esistente marcato data-indietro, nessuna pila/sovrapposizione
const radice = new URL('../', import.meta.url);
const leggi = (p) => readFileSync(new URL(p, radice), 'utf8');
const t = leggi('components/TransizionePagina.js');
assert.ok(t.includes("document.addEventListener('touchmove', muovi, { passive: false, capture: true })"));
assert.ok(t.includes('data-indietro="1"'));
assert.ok(t.includes('bersaglio.click()'));
assert.ok(t.includes('deveTornareIndietroAlRilascio(dx, dy, true)'));
assert.ok(!t.includes('puntoNonRitornoRotellaIndietro'));
assert.ok(t.includes("document.addEventListener('touchend', fine, { passive: true, capture: true })"));
assert.ok(t.includes("document.addEventListener('touchcancel', annulla, { passive: true, capture: true })"));
// Il click Indietro sta solo nel rilascio (fine), mai nel tiro
// (muovi): con il dito appoggiato oltre soglia non si torna
// indietro finché non lo si lascia, come la rotella refresh.
const corpoMuovi = t.slice(t.indexOf('const muovi ='), t.indexOf('const fine ='));
const corpoFine = t.slice(t.indexOf('const fine ='), t.indexOf('const annulla ='));
assert.ok(!corpoMuovi.includes('bersaglio.click()'));
assert.ok(corpoFine.includes('bersaglio.click()'));
assert.ok(corpoFine.includes('e.changedTouches'));
assert.ok(t.includes('diametroRotellaIndietro'));
assert.ok(t.includes("background: '#fff'"));
assert.ok(t.includes("border: scattata ? '2px solid #4d0000' : '1px solid #D8D8D8'"));
assert.ok(!t.includes('swipeIndietroConfermato'));
assert.ok(!t.includes('passoIndietroPila'));
assert.ok(!t.includes('pila-navigazione'));
assert.ok(!t.includes('data-overlay-pagina'));
const lib = leggi('lib/swipe-bordo-pagina.js');
assert.ok(!lib.includes('registraUrlInPila'));
assert.ok(!lib.includes('seminaPilaNavigazione'));
assert.ok(t.includes('decisioneRotellaIndietro(dx, dy)'));
assert.ok(!t.includes('dx > 8'));
// Radice pan-y: il browser non prende mai lo swipe
// orizzontale di pagina; interni approvati contenuti
const css = leggi('app/globals.css');
assert.ok(css.includes('html,body{overscroll-behavior:none}'));
assert.ok(css.includes('body,body *{touch-action:pan-y}'));
assert.ok(css.includes('.selezione-settimana-barra,.selezione-settimana-barra *,'));
assert.ok(css.includes('.tabella-scroll { overflow-x: auto; -webkit-overflow-scrolling: touch; overscroll-behavior-x: contain; }'));
assert.ok(css.includes('.selezione-settimana-barra') && css.includes('overscroll-behavior-x: contain'));
assert.ok(leggi('components/VisualizzatorePdf.js').includes("overscrollBehaviorX: 'contain'"));
// Tasti Indietro esistenti marcati (Punto 9: componente unico
// TastoIndietro, data-indietro solo lì), nessuna nuova navigazione
for (const [file, attesi] of [
  ['app/cliente/page.js', 1],
  ['app/cliente/scheda/[id]/page.js', 2],
  ['components/AlimentazioneUnica.js', 2],
  ['components/alimentazione-ui.js', 1],
  ['app/coach/scheda/[id]/page.js', 2],
  ['app/info/page.js', 1],
  ['app/registrati/page.js', 2],
  ['app/privacy/page.js', 1],
  ['components/VisualizzatorePdf.js', 1],
]) {
  assert.equal(leggi(file).split('<TastoIndietro variante=').length - 1, attesi, file);
}
// Altri swipe approvati intatti
assert.ok(leggi('lib/swipe-mese-calendario.js').includes('SOGLIA_SWIPE_MESE = 55'));
assert.ok(leggi('components/SwipeElimina.js').includes('touchAction'));
assert.ok(leggi('components/PullRefresh.js').includes('ricaricaPaginaDopoSalvataggi'));
assert.ok(t.includes('data-no-pull-refresh'));
assert.ok(t.includes('data-popup-centrale'));
console.log('rotella indietro resistenza rilascio dito ok');

// Cronologia singola: nessuna navigazione interna crea una
// pagina precedente che iOS possa trascinare dal bordo.
assert.ok(t.includes('routerRef.current.replace(href)'));
assert.ok(t.includes('data-bordo-swipe="sinistro"') && t.includes("touchAction: 'none'"));
for (const file of ['app/login/page.js','app/registrati/page.js','lib/auth.js','app/coach/page.js','app/coach/scheda/[id]/page.js','app/cliente/scheda/[id]/page.js','components/TransizionePagina.js']) {
  const codice = leggi(file);
  assert.ok(!codice.includes('router.push('), file);
  assert.ok(!/window\.location\.href\s*=/.test(codice), file);
  assert.ok(!codice.includes('history.pushState'), file);
}
console.log('cronologia singola niente swipe pagina ok');
// Blocco nativo al touchstart: zona bordo fermata subito,
// listener non passivo (passivo = iOS prende lo swipe pagina)
assert.equal(daFermareTouchStartBordo(0, L), true);
assert.equal(daFermareTouchStartBordo(20, L), true);
assert.equal(daFermareTouchStartBordo(21, L), false);
assert.equal(daFermareTouchStartBordo(L - 20, L), true);
assert.equal(daFermareTouchStartBordo(L - 21, L), false);
assert.ok(t.includes("document.addEventListener('touchstart', partenza, { passive: false, capture: true })"));
assert.ok(t.includes('if (bloccoNativo) e.preventDefault()'));
assert.ok(!t.includes("{ passive: true, capture: true });\n    document.addEventListener('touchmove'"));
// Interni orizzontali approvati non uccisi dal pan-y globale.
// Slide INFO ripristinate: eccezione CSS su contenitore E
// discendenti (l'intersezione touch-action col wrapper pan-y
// annullava l'inline), zoom none anche sull'immagine, e
// gestore bordo esente dentro il visualizzatore (data-slide-info).
const visualizzatore = leggi('components/VisualizzatorePdf.js');
assert.ok(visualizzatore.includes("touchAction: 'pan-x pan-y'"));
assert.ok(visualizzatore.includes('data-slide-info="1"'));
assert.ok(visualizzatore.includes('className="slide-info-scorrimento"'));
assert.ok(visualizzatore.includes('className="slide-info-zoom"'));
assert.ok(css.includes('.slide-info-scorrimento,.slide-info-scorrimento *{touch-action:pan-x pan-y}'));
assert.ok(css.includes('.slide-info-zoom,.slide-info-zoom *{touch-action:none}'));
assert.ok(t.includes("reale.closest('[data-slide-info=\"1\"]')"));
assert.ok(t.includes('const bloccoNativo = !campo && !slideInfo && daFermareTouchStartBordo'));
assert.ok(t.includes('inizio.slideInfo) return'));
assert.ok(leggi('components/CampoMultiriga.js').includes("touchAction: 'pan-x pan-y'"));
// SW nuova versione: cache vecchie purgate, niente codice stale
assert.ok(leggi('public/sw.js').includes("const VERSIONE = 'v11';"));
console.log('blocco touchstart bordo e cache v11 ok');
