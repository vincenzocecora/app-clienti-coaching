// Copia programmazione: solo scheletro. Mai Kg, Rep chiuse segnate
// o Note generali; pulizia sia in copia sia in incolla.
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { programmiSenzaCarichi, TECNICHE, TECNICHE_SPIEGAZIONE, nomeTecnica, tecnicheSelezionate, pulisciScheda } from '../lib/scheda.js';

const radice = new URL('../', import.meta.url);
const pagina = readFileSync(new URL('app/coach/scheda/[id]/page.js', radice), 'utf8');
assert.ok(pagina.includes('programmi: programmiSenzaCarichi((datiRef.current || {}).programmi || [])'));
assert.ok(pagina.includes('const programmi = programmiSenzaCarichi(programmiCopiati.programmi || []);'));

const originali = [{
  nome: 'A',
  noteGenerali: [{ settimana: 1, testo: 'Tecnica pulita', autore: 'coach' }],
  esercizi: [
    {
      nome: 'Panca', set: '4', rep: '8', rec: '90', kg: '80', repChiuse: '8,8,7,7', tecnica: 'Rest pause',
      settimane: {
        1: { kg: '80', repChiuse: '8,8,7,7' },
        2: { kg: '82,5', repChiuse: '8,8,8,7' },
        6: { kg: '90', repChiuse: '8,8,8,8' },
      },
    },
    { nome: 'Croci', set: '3', rep: '12', rec: '60', kg: '', repChiuse: '', tecnica: '' },
  ],
}];

const puliti = programmiSenzaCarichi(originali);
assert.equal(puliti[0].esercizi[0].nome, 'Panca');
assert.equal(puliti[0].esercizi[0].set, '4');
assert.equal(puliti[0].esercizi[0].rep, '8');
assert.equal(puliti[0].esercizi[0].tecnica, 'Rest pause');
assert.equal('noteGenerali' in puliti[0], false);
assert.equal(puliti[0].esercizi[0].kg, '');
assert.equal(puliti[0].esercizi[0].repChiuse, '');
assert.equal('settimane' in puliti[0].esercizi[0], false);
// Originale intatto: la pulizia riguarda solo la copia.
assert.equal(originali[0].esercizi[0].kg, '80');
assert.equal(originali[0].esercizi[0].settimane[2].repChiuse, '8,8,8,7');

// Time-Contrast: nome corretto ovunque, vecchia etichetta salvata riconosciuta.
assert.ok(TECNICHE.includes('Time-Contrast'));
assert.ok(!TECNICHE.some((t) => t.toLowerCase().includes('constrast')));
assert.ok(TECNICHE_SPIEGAZIONE['Time-Contrast']);
assert.equal(nomeTecnica('Time-Constrast'), 'Time-Contrast');
assert.deepEqual(tecnicheSelezionate({ programmi: [{ esercizi: [{ tecnica: 'Time-Constrast' }, { tecnica: 'Time-Contrast' }] }] }), ['Time-Contrast']);
assert.equal(programmiSenzaCarichi([{ nome: 'A', esercizi: [{ tecnica: 'Time-Constrast' }] }])[0].esercizi[0].tecnica, 'Time-Contrast');
assert.equal(pulisciScheda({ programmi: [{ esercizi: [{ nome: 'squat', tecnica: 'Time-Constrast' }] }] }).programmi[0].esercizi[0].tecnica, 'Time-Contrast');

console.log('test-copia-programmazione-pulita: ok');
