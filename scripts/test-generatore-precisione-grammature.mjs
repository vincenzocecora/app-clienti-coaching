// Generatore: preciso senza virgola. Grammature intere uno a uno,
// mai arrotondate a 5g; totali/scarto interi separati K/C/P/G
// (Vincenzo, 2026-12-20).
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { generaGiornata } from '../lib/generatore-giornata.js';

const radice = new URL('../', import.meta.url);
const lib = readFileSync(new URL('lib/generatore-giornata.js', radice), 'utf8');
const componente = readFileSync(new URL('components/GeneratoreAlimentare.js', radice), 'utf8');

assert.equal(lib.includes('Math.round(g / 5) * 5'), false);
assert.equal(lib.includes('Math.round(x[i] * 100 / 5) * 5'), false);
assert.ok(lib.includes('Math.round(g)'));
assert.equal(componente.includes('toFixed(2)'), false);
assert.ok(componente.includes('defaultValue={formattaGrammiEsatti(a.grammi)}'));
// Anche totali e scarto precisi interi, con segno per K/C/P/G.
assert.equal(componente.includes('Math.round(risultato.totali.kcal)'), false);
assert.ok(componente.includes('<ValoriKCPG valori={risultato.totali} formatta={formattaInteroPreciso} />'));
assert.ok(componente.includes('formattaScartoPreciso(risultato.totali.kcal - target.kcal)'));
assert.ok(componente.includes('formattaScartoPreciso(risultato.totali.c - target.c)'));
assert.ok(componente.includes('formattaScartoPreciso(risultato.totali.p - target.p)'));
assert.ok(componente.includes('formattaScartoPreciso(risultato.totali.g - target.g)'));
// Salvataggio schema unico: snapshot completo normalizzato.
assert.ok(componente.includes('normalizzaGiornataSalvata({'));

const alimento = (nome, kcal, c, p, g, extra = {}) => ({ nome, kcal, c, p, g, ...extra });
const generati = generaGiornata({
  Colazione: [
    alimento('Avena', 389, 66.3, 16.9, 6.9),
    alimento('Yogurt greco', 97, 3.6, 9, 5),
    alimento('Miele', 304, 82.4, 0.3, 0),
  ],
  Spuntino: [alimento('Banana', 89, 22.8, 1.1, 0.3)],
  Pranzo: [
    alimento('Riso', 360, 80, 7, 0.6),
    alimento('Petto di pollo', 106, 0, 24, 1.1),
    alimento('Olio EVO', 884, 0, 0, 100),
    alimento('Zucchine', 17, 3.1, 1.2, 0.3),
  ],
  Cena: [
    alimento('Patate', 77, 17.5, 2, 0.1),
    alimento('Merluzzo', 82, 0, 18, 0.7),
    alimento('Olio EVO', 884, 0, 0, 100),
  ],
}, { kcal: 2500, c: 300, p: 180, g: 70 });

assert.ok(generati.length >= 10);
for (const a of generati) {
  assert.ok(a.grammi > 0, `${a.nome} presente`);
  assert.equal(Number.isInteger(a.grammi), true, `${a.nome} senza virgola`);
}
assert.ok(
  generati.some((a) => a.grammi % 5 !== 0),
  'grammature non vincolate ai multipli di 5g',
);

console.log('test-generatore-precisione-grammature: ok');
