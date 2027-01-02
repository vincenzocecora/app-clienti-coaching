import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { TECNICHE, TECNICHE_SPIEGAZIONE, nomeTecnica, tecnicheSelezionate } from '../lib/scheda.js';
import { indiceOpzionePerPrefisso, normalizzaRicercaMenu } from '../lib/menu-selezione-tastiera.js';

assert.deepEqual(TECNICHE, [
  'Rep-Range', 'RM', 'Series-Add', 'Baseline', 'Fermo', 'Back-Off',
  'Drop-Set', 'Cluster-Set', 'Rest-Pause', 'Iso-Rest', 'Iso-Hold',
  'Time-Contrast', 'Slow-Negative', 'Super-Set', 'Tri-Set', 'Giant-Set',
]);
assert.equal(nomeTecnica('Pause-Rep'), 'Fermo');
assert.equal(nomeTecnica('PAUSE-REP'), 'Fermo');
assert.equal(nomeTecnica('FERMO'), 'Fermo');
assert.ok(TECNICHE_SPIEGAZIONE.Fermo);
assert.deepEqual(tecnicheSelezionate({ programmi: [{ esercizi: [{ tecnica: 'Pause-Rep' }, { tecnica: 'FERMO' }, { tecnica: 'Fermo' }] }] }), ['Fermo']);

const opzioni = TECNICHE.map((t) => ({ valore: t, etichetta: t }));
assert.equal(opzioni[indiceOpzionePerPrefisso(opzioni, 'S')].etichetta, 'Series-Add');
assert.equal(opzioni[indiceOpzionePerPrefisso(opzioni, 'SU')].etichetta, 'Super-Set');
assert.equal(opzioni[indiceOpzionePerPrefisso(opzioni, 'SUP')].etichetta, 'Super-Set');
assert.equal(opzioni[indiceOpzionePerPrefisso(opzioni, 's-u-p')].etichetta, 'Super-Set');
assert.equal(normalizzaRicercaMenu('Città - È'), 'cittae');

const radice = new URL('../', import.meta.url);
for (const file of ['components/MenuSelezione.js', 'app/coach/page.js', 'components/CalendarioCoach.js', 'components/SchedaEditor.js']) {
  assert.ok(readFileSync(new URL(file, radice), 'utf8').includes('useTastieraOpzioni'), file);
}
const menu = readFileSync(new URL('components/MenuSelezione.js', radice), 'utf8');
for (const tasto of ["'Escape'", "'Enter'", "'ArrowDown'", "'ArrowUp'", "'Backspace'"]) assert.ok(menu.includes(tasto), tasto);
console.log('test-menu-selezione-tastiera: ok');
