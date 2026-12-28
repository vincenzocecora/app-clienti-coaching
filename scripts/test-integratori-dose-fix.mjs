import assert from 'node:assert/strict';
import { ALIMENTI, cercaAlimenti } from '../lib/alimenti.js';
import { ALIMENTI_INTEGRATORI } from '../lib/alimenti-integratori.js';
import { limitiAlimento, generaGiornata } from '../lib/generatore-giornata.js';
assert.equal(ALIMENTI_INTEGRATORI.length, 319);
assert.equal(ALIMENTI.length, 2310);
assert.equal(new Set(ALIMENTI.map((a) => a.nome.toLowerCase())).size, ALIMENTI.length);
assert.ok(ALIMENTI_INTEGRATORI.every((a) => a.fonteUrl && a.marca && a.alimentoBase));
assert.ok(ALIMENTI_INTEGRATORI.filter((a) => a.classeDose === 'DOSE_FIX').every((a) => a.doseGrammi > 0));
const dose = ALIMENTI.find((a) => a.classeDose === 'DOSE_FIX' && a.macroNonDichiarati);
assert.ok(dose);
assert.equal(dose.sodioMg, null);
assert.equal(dose.potassioMg, null);
assert.equal(limitiAlimento(dose).max, dose.doseGrammi);
assert.ok(cercaAlimenti('creatina net', ALIMENTI, 5).some((r) => /Net Integratori/.test(r.alimento.nome)));
assert.ok(cercaAlimenti('whey isolate myprotein', ALIMENTI, 5).some((r) => /Myprotein/.test(r.alimento.nome)));
// Self Omninutrition: 11 tipi proteine/gainer aggiunti senza gusti,
// Casein Slow Release e Soy Protein Isolate escluse (tabelle contrastanti).
const selfNuove = [
  'Proteine in polvere 3 Phase Protein isolate/idrolizzate/caseina · Self Omninutrition',
  'Proteine isolate Micro Whey Iso Active · Self Omninutrition',
  'Proteine isolate Iso Whey Premium · Self Omninutrition',
  'Proteine isolate Clear Whey Isolate · Self Omninutrition',
  'Proteine vegane vegetali Plant Based Protein soia/riso/pisello · Self Omninutrition',
  'Proteine isolate albume Egg White Isolate · Self Omninutrition',
  'Proteine in polvere albume/avena Egg Oat · Self Omninutrition',
  'Proteine in polvere Porridge proteico Quicky caseina/avena · Self Omninutrition',
  'Proteine in polvere Preparato Protein Pancake · Self Omninutrition',
  'Gainer Mass Active Gainer · Self Omninutrition',
  'Gainer Large Mass Gainer · Self Omninutrition',
];
for (const nome of selfNuove) {
  const voce = ALIMENTI.find((a) => a.nome === nome);
  assert.ok(voce, `${nome} presente`);
  assert.equal(voce.sodioMg, null, `${nome} Na non dichiarato, vuoto`);
  assert.equal(voce.potassioMg, null, `${nome} K non dichiarato, vuoto`);
  assert.ok(voce.doseGrammi > 0, `${nome} dose etichetta`);
}
assert.ok(!ALIMENTI.some((a) => /Casein Slow Release|Soy Protein Isolate/.test(a.nome) && /Self Omninutrition/.test(a.nome)), 'Self Casein/Soy contrastanti escluse');
assert.ok(cercaAlimenti('3 phase self', ALIMENTI, 5).some((r) => /3 Phase Protein/.test(r.alimento.nome)), 'ricerca Self 3 Phase diretta');
assert.ok(cercaAlimenti('clear whey self', ALIMENTI, 5).some((r) => /Clear Whey Isolate · Self/.test(r.alimento.nome)), 'ricerca Self Clear Whey diretta');
const giorno = generaGiornata({ Colazione: [{ ...dose, grammi: 100 }] }, { kcal: 2000, c: 250, p: 150, g: 55 });
assert.ok(giorno[0].grammi <= dose.doseGrammi + 0.001);
console.log('integratori dose FIX ok: 319 voci, database 2310');
