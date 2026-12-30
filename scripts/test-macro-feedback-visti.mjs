// Bug: feedback macro già visualizzati ricomparivano come nuovi nel
// pannello coach. Cause coperte: chiave per indice (spostata da una
// eliminazione), registro visti sostituito da stato non riallineato,
// tendina già aperta/ripristinata senza click di marcatura.
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import {
  vociFeedbackMacro, macroNonVisti, unisciMacroVisti,
} from '../lib/macro-feedback-visti.js';

const scheda = (feedbackMacro) => ({ id: 's1', dati: { feedbackMacro } });

// Con id: chiave stabile anche se un feedback precedente sparisce.
const conId = vociFeedbackMacro([scheda([
  { id: 'a', settimana: 1, testo: 'Fame 5/10' },
  { id: 'b', settimana: 2, testo: 'Fame 7/10' },
])]);
const dopoEliminazione = vociFeedbackMacro([scheda([
  { id: 'b', settimana: 2, testo: 'Fame 7/10' },
])]);
assert.equal(dopoEliminazione[0].chiave, conId[1].chiave, 'id: chiave stabile dopo eliminazione');
assert.equal(macroNonVisti(dopoEliminazione, conId.map((f) => f.chiave)).length, 0, 'già visto non ricompare');

// Senza id (vecchi/editor): mai indice, impronta stabile dopo
// eliminazione di un precedente diverso.
const senzaId = vociFeedbackMacro([scheda([
  { settimana: 1, testo: 'Fame 5/10', dataOra: '2026-12-01T10:00:00Z' },
  { settimana: 2, testo: 'Fame 7/10', dataOra: '2026-12-08T10:00:00Z' },
])]);
const senzaIdDopo = vociFeedbackMacro([scheda([
  { settimana: 2, testo: 'Fame 7/10', dataOra: '2026-12-08T10:00:00Z' },
])]);
assert.equal(senzaIdDopo[0].chiave, senzaId[1].chiave, 'senza id: chiave stabile, non indice');
assert.ok(!senzaId[1].chiave.endsWith(':1'), 'senza id: niente chiave-indice');

assert.equal(macroNonVisti(senzaId, ['s1:0', 's1:1']).length, 0, 'vecchie chiavi-indice salvate restano valide');

// Identici senza id: occorrenze distinte, conteggio non collassa.
const identici = vociFeedbackMacro([scheda([
  { settimana: 2, testo: 'Fame 7/10' },
  { settimana: 2, testo: 'Fame 7/10' },
])]);
assert.notEqual(identici[0].chiave, identici[1].chiave, 'identici senza id distinti');

// Registro monotono: segnare un cliente non cancella altri clienti
// né chiavi già viste dello stesso cliente (stato vecchio incluso).
let registro = { c1: ['s1:a'], c2: ['s9:z'] };
registro = unisciMacroVisti(registro, 'c1', ['s1:b']);
assert.deepEqual(registro.c1, ['s1:a', 's1:b'], 'unione, non sostituzione');
assert.deepEqual(registro.c2, ['s9:z'], 'altri clienti intatti');
const daStatoVecchio = unisciMacroVisti({ c2: ['s9:z'] }, 'c1', ['s1:b']);
assert.deepEqual(daStatoVecchio.c2, ['s9:z'], 'merge su registro riletto conserva gli altri');

// Vecchio conteggio numerico: primi N cronologici visti, poi chiavi.
assert.equal(macroNonVisti(conId, 1).length, 1, 'legacy numerico: primo visto');
const convertito = unisciMacroVisti({ c1: 1 }, 'c1', [conId[1].chiave], conId);
assert.deepEqual(convertito.c1, [conId[0].chiave, conId[1].chiave], 'legacy convertito in chiavi');
assert.equal(macroNonVisti(conId, convertito.c1).length, 0, 'dopo conversione niente nuovi');

// Pannello: unica marcatura, merge su localStorage riletto, effetto
// tendina già aperta; nessuna scrittura che sostituisce il registro.
const radice = new URL('../', import.meta.url);
const coach = readFileSync(new URL('app/coach/page.js', radice), 'utf8');
assert.ok(coach.includes("from '../../lib/macro-feedback-visti'"), 'lib visti macro');
assert.ok(coach.includes('const segnaMacroVisti ='), 'unica marcatura macro');
assert.ok(coach.includes("aggiorna('macro-feedback-visti', setMacroVisti)"), 'badge/top stesso registro');
assert.ok(coach.includes("aggiorna('macro-anteprima-visti', setMacroAnteprimaVisti)"), 'anteprima stesso registro');
assert.ok(coach.includes('unisciMacroVisti(salvati, clienteId, chiavi, vociCronologiche)'), 'merge su storage riletto');
assert.ok(coach.includes('segnaMacroVisti(aperto, voci)'), 'tendina già aperta marca visto');
assert.ok(!coach.includes('[cliente.id]: idsMacro'), 'niente sostituzione elenco visti');
assert.ok(!coach.includes('feedback?.id || idx'), 'niente chiave per indice');
assert.ok(!coach.includes("window.localStorage.setItem('macro-feedback-visti', JSON.stringify(visti))"), 'niente overwrite registro macro');

console.log('test-macro-feedback-visti: ok');
