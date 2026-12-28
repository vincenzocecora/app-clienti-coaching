// Swipe alimento (Vincenzo 2026-12-28): parziale rivela Elimina
// realmente cliccabile al primo tocco (anche durante transizione
// e sul bordo destro), completo elimina, destra FIX invariato.
// Logica pura testata con sequenze touch simulate; DOM/jsdom non
// disponibile nel progetto, struttura verificata sul componente.
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { decisioneClickPrimoPiano, decisioneFineSwipe } from '../lib/swipe-elimina-logica.js';

const radice = new URL('../', import.meta.url);
const leggi = (p) => readFileSync(new URL(p, radice), 'utf8');
const swipe = leggi('components/SwipeElimina.js');
const ui = leggi('components/alimentazione-ui.js');
const generatore = leggi('components/GeneratoreUnico.js');
const transizione = leggi('components/TransizionePagina.js');

// Sequenze touch simulate (larghezza riga 340px)
assert.equal(decisioneFineSwipe({ finale: -60, larghezza: 340, conDestra: true }), 'aperto', 'swipe parziale -60 resta aperto');
assert.equal(decisioneFineSwipe({ finale: -84, larghezza: 340, conDestra: true }), 'aperto', 'swipe -84 aperto su pillola');
assert.equal(decisioneFineSwipe({ finale: -30, larghezza: 340, conDestra: true }), 'chiuso', 'swipe corto rientra');
assert.equal(decisioneFineSwipe({ finale: -220, larghezza: 340, conDestra: true }), 'elimina', 'swipe completo elimina');
assert.equal(decisioneFineSwipe({ finale: 140, larghezza: 340, conDestra: true }), 'destra', 'swipe destra FIX');
assert.equal(decisioneFineSwipe({ finale: 140, larghezza: 340, conDestra: false }), 'chiuso', 'destra senza FIX rientra');
// Click sintetico post-swipe: soppresso senza richiudere
assert.equal(decisioneClickPrimoPiano({ aperto: true, msDaFineSwipe: 30 }), 'sopprimi-senza-chiudere', 'click post-swipe non richiude');
assert.equal(decisioneClickPrimoPiano({ aperto: true, msDaFineSwipe: 900 }), 'chiudi', 'tap vero successivo richiude');
assert.equal(decisioneClickPrimoPiano({ aperto: false, msDaFineSwipe: 900 }), 'passa', 'riga chiusa click normale');

assert.equal((ui.match(/<SwipeElimina/g) || []).length, 1, 'unico SwipeElimina alimenti inseriti');
assert.ok(swipe.includes('const [aperto, setAperto] = useState(false)'), 'stato aperto esplicito');
assert.ok(!swipe.includes('const aperto = scostamento <='), 'aperto non derivato durante transizione');
assert.ok(swipe.includes('g.base + (e.clientX - g.x)'), 'finale dall evento rilascio, non stato stale');
assert.ok(swipe.includes('releasePointerCapture'), 'pointer capture rilasciato');
assert.ok(swipe.includes('zIndex: 2'), 'pillola sopra primo piano');
assert.ok(swipe.includes("height: '100%'"), 'area tocco piena altezza riga');
assert.ok(swipe.includes("background: 'var(--gradiente-bordeaux)'") && swipe.includes("color: '#fff'"), 'Elimina bordeaux/bianco');
assert.ok(swipe.includes("borderRadius: 'var(--radius-tasto)'"), 'Elimina pillola sistema');
assert.ok(swipe.includes('onPointerUp={(e) => {') && swipe.includes('apertoRef.current && !eliminandoRef.current'), 'pointerup Elimina robusto anti-doppio');
assert.ok(swipe.includes("touchAction: 'pan-y'"), 'verticale scorrimento pagina');
assert.ok(swipe.includes('data-no-pull-refresh'), 'pull-refresh senza conflitti');
assert.ok(swipe.includes("e.target.closest('input, textarea, select, button, a')"), 'grammi/tasti interni toccabili');
assert.ok(transizione.includes('eliminaSwipe'), 'tap Elimina bordo destro inoltrato anche lento');
assert.ok(generatore.includes('onChange={(e) => aggiornaGrammi(indicePasto, indiceAlimento, pulisciNumeroNonNegativo(e.target.value))}'), 'grammi inline invariati');

console.log('test-generatore-swipe-elimina-cliccabile ok');
