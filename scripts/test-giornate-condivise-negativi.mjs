import assert from 'node:assert/strict';
import { calcolaTotaliAlimenti, giornateSalvateCanoniche, normalizzaGiornataSalvata } from '../lib/giornate-salvate.js';
import { pulisciNumeroNonNegativo, numeroNonNegativo } from '../lib/numeri-non-negativi.js';
import { creaAlimentoPersonalizzato } from '../lib/alimenti.js';
import { calcolaReport } from '../lib/nutrienti.js';

const giornata = (riga, grammi = 100) => ({ riga, pasti: [{ pasto: 'PRANZO', alimenti: [{ nome: 'Pollo', kcal: 100, c: 0, p: 20, g: 2, grammi }] }] });
// Migrazione: unione precedente/successiva senza duplicare identiche.
let canoniche = giornateSalvateCanoniche([
  { dati: { giornateAlimentari: [giornata('Nuova'), giornata('Comune')] } },
  { dati: { giornateAlimentari: [giornata('Vecchia'), giornata('Comune')] } },
]);
assert.deepEqual(canoniche.giornate.map((g) => g.riga), ['Vecchia', 'Comune', 'Nuova']);
assert.equal(canoniche.daPropagare, true);
// Revisione alta vince: eliminazione non ricompare da vecchia copia.
canoniche = giornateSalvateCanoniche([
  { dati: { giornateAlimentari: [giornata('Nuova')], giornateAlimentariMeta: { revisione: 10 } } },
  { dati: { giornateAlimentari: [giornata('Vecchia')], giornateAlimentariMeta: { revisione: 2 } } },
]);
assert.deepEqual(canoniche.giornate.map((g) => g.riga), ['Nuova']);
// Negativi bloccati in input e neutralizzati nei dati già salvati.
assert.equal(pulisciNumeroNonNegativo('-50'), '50');
assert.equal(pulisciNumeroNonNegativo(''), '');
assert.equal(numeroNonNegativo('-50'), 0);
assert.equal(numeroNonNegativo(''), 0);
const negativa = normalizzaGiornataSalvata(giornata('ON', -50));
assert.equal(negativa.pasti[0].alimenti[0].grammi, 0);
assert.deepEqual(negativa.totali, { kcal: 0, c: 0, p: 0, g: 0 });
assert.deepEqual(calcolaTotaliAlimenti([{ kcal: -100, c: -1, p: 20, g: 2, grammi: 100 }]), { kcal: 0, c: 0, p: 20, g: 2 });
const creato = creaAlimentoPersonalizzato({ nome: 'X', c: -10, p: 20, g: -2 });
assert.equal(creato.alimento, null); assert.ok(creato.errori.length, 'negativi rifiutati in creazione');
const report = calcolaReport([{ nome: 'X', kcal: -100, c: -10, p: 20, g: 2, grammi: -50 }]);
assert.equal(report.kcal, 0); assert.equal(report.alimenti, 0);
console.log('test-giornate-condivise-negativi ok');
