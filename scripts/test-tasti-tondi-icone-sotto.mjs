// Menu scheda cliente: Dati/Macro/Allenamento tondi senza contorno con
// icone in rilievo; Consigli/Generatore/Calcolatrice rettangolari con
// icone piccole sotto, spia motore piccola e stesso tratto delle altre.
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

const scheda = readFileSync(new URL('../app/cliente/scheda/[id]/page.js', import.meta.url), 'utf8');

for (const nome of ['IconaGrafico', 'IconaPiatto', 'IconaBilanciere', 'IconaPagina', 'IconaSpiaMotore', 'IconaCalcolatrice']) {
  assert.ok(scheda.includes(`function ${nome}()`), `${nome} presente`);
  assert.ok(scheda.includes(`<${nome} />`), `${nome} usata`);
}

assert.ok(scheda.includes("flex: 1, minWidth: 0, aspectRatio: '1 / 1', position: 'relative'"), 'contenitore quadrato dei tasti principali');
assert.ok(scheda.includes("position: 'absolute', inset: 0, width: '100%', height: '100%', minWidth: 0, minHeight: 0"), 'tasto ancorato al quadrato: larghezza e altezza identiche, niente ovale');
assert.ok(scheda.includes("flex: '0 1 48%', minHeight: 0"), 'icona si adatta senza allungare il cerchio');
assert.ok(scheda.includes("borderRadius: '50%'"), 'cerchio completo');
assert.ok(scheda.includes("border: 'none', outline: 'none'"), 'nessun contorno sui tondi');
assert.ok(scheda.includes("filter: 'drop-shadow(1.5px 2px 1px rgba(0,0,0,.55))'"), 'icone tondi in rilievo');
assert.ok(scheda.includes("testo: 'Dati'") && scheda.includes('Macro &amp;<br />Integrazione') && scheda.includes("testo: 'Allenamento'"), 'diciture tondi invariate');

assert.ok(scheda.includes("borderRadius: 6, padding: '6px 2px'"), 'rettangolari invariati');
assert.ok(scheda.includes("height: 24, marginTop: 2"), 'icone piccole attaccate sotto il bordo inferiore');
assert.ok(scheda.includes('strokeWidth: 1.7'), 'stesso spessore linea per pagina, spia e calcolatrice');
assert.ok(scheda.includes('width="29" height="20"'), 'spia motore piccola');
assert.ok(scheda.includes('width="21" height="23"'), 'pagina e calcolatrice piccole');
assert.ok(!scheda.includes('cosciotta') && !scheda.includes('mela'), 'niente mela o cosciotta');
assert.equal((scheda.match(/data-bounce="1"/g) || []).length, 2, 'animazione bounce conservata sui due gruppi');

console.log('test-tasti-tondi-icone-sotto: ok');
