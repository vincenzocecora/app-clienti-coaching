// Punto 11 (audit 2026-12-23, approvato da Vincenzo): aggiunte con
// una sola regola in TastoAggiungi. Scritta: fondo trasparente,
// tratteggio 2px, angoli 8, altezza 30, font 12, grassetto.
// Bordeaux #4d0000 per + Nuova ed editor; "+ Aggiungi pasto" e
// "+ Crea alimento" restano grigi di sistema (testo #555,
// tratteggio #888) come chiesto da Vincenzo. Il tasto "+"
// alimento del pasto e eliminato (2026-12-30): slot sinistro al
// barcode 36x31, lente nella barra. Vecchie regole eliminate.
import assert from 'node:assert/strict';
import { readFileSync, readdirSync } from 'node:fs';

const radice = new URL('../', import.meta.url);
const leggi = (p) => readFileSync(new URL(p, radice), 'utf8');
const tasto = leggi('components/TastoAggiungi.js');
const pannello = leggi('app/coach/page.js');
const editor = leggi('components/SchedaEditor.js');
const calcolatrice = leggi('components/GeneratoreUnico.js');
const generatore = leggi('components/GeneratoreUnico.js');

// Definizione unica: misure e colori di sistema.
for (const regola of [
  'height: 30,',
  'minHeight: 30,',
  "background: 'transparent'",
  "color: '#4d0000'",
  "border: '2px dashed #4d0000'",
  "borderRadius: 'var(--radius-tasto)',",
  "padding: '4px 8px'",
  'fontSize: 12,',
  'fontWeight: 700,',
  "color: '#555'",
  "border: '2px dashed #888'",
]) {
  assert.ok(tasto.includes(regola), `regola unica: ${regola}`);
}
assert.ok(tasto.includes("variante === 'grigio' ? stileTastoAggiungiGrigio : stileTastoAggiungi"), 'variante grigia solo su richiesta');

// Occorrenze reali dal componente unico, nomi invariati.
assert.ok(pannello.includes('<TastoAggiungi onClick={() => nuovaScheda(cliente)}>+ Nuova</TastoAggiungi>'), '+ Nuova pannello');
assert.equal(editor.split('<TastoAggiungi').length - 1, 5, 'editor: riga macro, esercizio, programma, riga, cardio');
for (const nome of ['+ Aggiungi riga', '+ Aggiungi esercizio', '+ Aggiungi programma', '+ Aggiungi cardio']) {
  assert.ok(editor.includes(nome), `editor: ${nome}`);
}
assert.equal(calcolatrice.split('variante="grigio"').length - 1, 2, 'pasto/crea alimento grigi');
assert.ok(calcolatrice.includes('+ Aggiungi pasto') && calcolatrice.includes('+ Crea alimento'), 'nomi Calcolatrice invariati');
assert.ok(!tasto.includes('stileTastoAggiungiPiu') && !generatore.includes('stileTastoAggiungiPiu'), 'stile tasto + alimento morto eliminato');
const codiceBarre = leggi('components/CodiceABarre.js');
assert.ok(generatore.includes('slotSinistro') && codiceBarre.includes('width: 36, height: 31'), 'slot ex + al barcode 36x31');

// Vecchie definizioni eliminate ovunque in app/components.
function* fileSorgente(dir) {
  for (const e of readdirSync(new URL(dir, radice), { withFileTypes: true })) {
    if (e.isDirectory()) yield* fileSorgente(`${dir}${e.name}/`);
    else if (e.name.endsWith('.js') || e.name.endsWith('.css')) yield `${dir}${e.name}`;
  }
}
for (const dir of ['app/', 'components/']) {
  for (const file of fileSorgente(dir)) {
    const testo = leggi(file);
    for (const vecchia of ['btn-aggiungi-editor', 'btn-nuova-coach', 'stileBtnAggiungi']) {
      assert.ok(!testo.includes(vecchia), `${file}: vecchia regola ${vecchia} eliminata`);
    }
  }
}

console.log('test-punto11-aggiunte: ok');
