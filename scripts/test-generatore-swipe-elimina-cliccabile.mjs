// Swipe alimento inserito (Vincenzo 2026-12-27): parziale rivela
// pillola Elimina bordeaux/bianco cliccabile, completo elimina,
// destra FIX e verticale/pull-refresh invariati.
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

const radice = new URL('../', import.meta.url);
const leggi = (p) => readFileSync(new URL(p, radice), 'utf8');
const swipe = leggi('components/SwipeElimina.js');
const ui = leggi('components/alimentazione-ui.js');
const generatore = leggi('components/GeneratoreUnico.js');

assert.equal((ui.match(/<SwipeElimina/g) || []).length, 1, 'unico SwipeElimina per tutti gli alimenti inseriti');
assert.ok(ui.includes('export function RigaAlimento'), 'riga alimento unica Generatore');
assert.ok(swipe.includes("background: 'var(--gradiente-bordeaux)'"), 'Elimina fondo bordeaux sistema');
assert.ok(swipe.includes("color: '#fff'"), 'Elimina testo bianco');
assert.ok(swipe.includes("borderRadius: 'var(--radius-tasto)'"), 'Elimina pillola sistema');
assert.ok(swipe.includes("onClick={() => { if (aperto) elimina(gesto.current?.larghezza); }}"), 'clic Elimina elimina');
assert.ok(swipe.includes('if (scostamento < -LARGHEZZA_ELIMINA / 2)'), 'swipe parziale resta aperto su Elimina');
assert.ok(swipe.includes('setScostamento(-LARGHEZZA_ELIMINA)'), 'swipe parziale rivela tutta la pillola');
assert.ok(swipe.includes('if (scostamento <= -sogliaEliminazione) { elimina(g.larghezza); return; }'), 'swipe completo elimina come prima');
assert.ok(swipe.includes('if (onDestra && scostamento >= sogliaDestra)'), 'swipe destra FIX invariato');
assert.ok(swipe.includes("touchAction: 'pan-y'"), 'verticale resta scorrimento pagina');
assert.ok(swipe.includes('data-no-pull-refresh'), 'pull-refresh senza conflitti');
assert.ok(swipe.includes("e.target.closest('input, textarea, select, button, a')"), 'grammi inline e tasti interni toccabili');
assert.ok(generatore.includes('onChange={(e) => aggiornaGrammi(indicePasto, indiceAlimento, pulisciNumeroNonNegativo(e.target.value))}'), 'grammi inline invariati, TOTALE live dai pasti');

console.log('test-generatore-swipe-elimina-cliccabile ok');
