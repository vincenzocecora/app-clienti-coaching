// Tasto Programma A/B/C ↩ in editor: ultima settimana fatta,
// caselle vuote riempite con ultimo valore precedente, pop-up
// largo a tenere premuto sopra il tasto, numeri mai sovrapposti.
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { programmaPrecedenteUltimaSettimana } from '../lib/scheda.js';

const radice = new URL('../', import.meta.url);
const editor = readFileSync(new URL('components/SchedaEditor.js', radice), 'utf8');
const pagina = readFileSync(new URL('app/coach/scheda/[id]/page.js', radice), 'utf8');
assert.ok(editor.includes('width: 38, height: 30'));
assert.ok(editor.includes('programmiPrecedentiPerTastoP(dati.programmi, pi, programmiPrecedenti)'));
assert.ok(editor.includes("position: 'fixed'") && editor.includes('window.innerHeight - r.top + 8'));
assert.ok(!editor.includes('P ↩</button>'));
assert.ok(editor.includes("aperto ? { background: GRADIENTE_BORDEAUX, color: '#fff'"));
assert.ok(editor.includes("width: 'min(99dvw, 1100px)'"));
assert.ok(editor.includes('onPointerDown={apri}'));
assert.ok(editor.includes('onPointerMove={scorri}'));
assert.ok(editor.includes('onPointerUp={chiudi}'));
assert.ok(editor.includes("overflowX: 'auto'"));
assert.ok(editor.includes("whiteSpace: 'nowrap'"));
assert.ok(pagina.includes('programmiPrecedenti={programmiPrecedenti}'));

const vista = programmaPrecedenteUltimaSettimana({
  nome: 'A',
  noteGenerali: [{ settimana: 6, testo: 'Tecnica pulita', autore: 'coach' }],
  esercizi: [
    { nome: 'Panca', set: '4', rep: '8', rec: '90', tecnica: '', settimane: { 5: { kg: '80', repChiuse: '8,8,7,7' }, 6: { kg: '82,5', repChiuse: '8,8,8,7' } } },
    { nome: 'Spinte', set: '3', rep: '10', rec: '60', tecnica: '', settimane: { 4: { kg: '28', repChiuse: '10,10,9' }, 6: { kg: '', repChiuse: '10,10,10' } } },
    { nome: 'Croci', set: '3', rep: '12', rec: '60', tecnica: 'Rest pause', settimane: { 5: { kg: '15', repChiuse: '12,12,11' } } },
  ],
});
assert.equal(vista.settimana, 6);
assert.deepEqual(vista.esercizi[0].kg, { valore: '82,5', precedente: false });
assert.deepEqual(vista.esercizi[1].kg, { valore: '28', precedente: true });
assert.deepEqual(vista.esercizi[1].repChiuse, { valore: '10,10,10', precedente: false });
assert.deepEqual(vista.esercizi[2].kg, { valore: '15', precedente: true });
assert.deepEqual(vista.esercizi[2].repChiuse, { valore: '12,12,11', precedente: true });

console.log('test-programma-precedente-editor: ok');

assert.ok(editor.includes("whiteSpace: 'nowrap'"));
assert.ok(!editor.includes("overflowWrap: 'anywhere', wordBreak: 'break-word'"));
