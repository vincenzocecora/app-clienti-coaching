import assert from 'node:assert/strict';
import { diarioCanonico, righeTargetGiorno, snapshotTargetMacro, unisciDiari } from '../lib/diario-condiviso.js';

const alimento = (nome, grammi) => ({ nome, grammi, kcal: 100, c: 10, p: 10, g: 2 });
const giorno = (rigaNome, pasti) => ({ rigaNome, pasti });

// Migrazione: giornate diverse in schede diverse si uniscono tutte.
const migrato = unisciDiari([
  { '2026-12-16': giorno('ON', [{ nome: 'COLAZIONE', alimenti: [alimento('Avena', 50)] }]) },
  { '2026-12-17': giorno('OFF', [{ nome: 'PRANZO', alimenti: [alimento('Pasta (cruda)', 100)] }]) },
]);
assert.deepEqual(Object.keys(migrato), ['2026-12-16', '2026-12-17']);

// Stesso giorno in conflitto: nessun alimento perso, copie identiche
// non duplicate, doppia voce vera conservata, extra diversi separati,
// riga macro dalla programmazione più recente (prima in elenco).
const conflitto = unisciDiari([
  {
    '2026-12-17': giorno('ON', [
      { nome: 'COLAZIONE', alimenti: [alimento('Avena', 50), alimento('Avena', 50)] },
      { nome: 'SPUNTINO EXTRA', alimenti: [alimento('Banana', 150)] },
    ]),
  },
  {
    '2026-12-17': giorno('OFF', [
      { nome: 'COLAZIONE', alimenti: [alimento('Avena', '50'), alimento('Latte intero', 200)] },
      { nome: 'PRANZO', alimenti: [alimento('Petto di pollo', 200)] },
      { nome: 'SPUNTINO EXTRA', alimenti: [alimento('Mela', 150)] },
    ]),
  },
])['2026-12-17'];
assert.equal(conflitto.rigaNome, 'ON');
const colazione = conflitto.pasti.find((p) => p.nome === 'COLAZIONE');
assert.equal(colazione.alimenti.filter((a) => a.nome === 'Avena').length, 2);
assert.equal(colazione.alimenti.filter((a) => a.nome === 'Latte intero').length, 1);
assert.equal(conflitto.pasti.find((p) => p.nome === 'PRANZO').alimenti.length, 1);
assert.deepEqual(conflitto.pasti.filter((p) => p.nome.startsWith('SPUNTINO EXTRA')).map((p) => p.nome), ['SPUNTINO EXTRA +', 'SPUNTINO EXTRA ++']);

// Più extra identici e vuoti nella stessa giornata restano
// occorrenze separate anche nell'unione storica; copie identiche
// tra schede non si moltiplicano.
const multiExtra = unisciDiari([
  {
    '2026-12-18': giorno('ON', [
      { nome: 'SPUNTINO EXTRA', alimenti: [alimento('Banana', 150)] },
      { nome: 'SPUNTINO EXTRA', alimenti: [alimento('Banana', 150)] },
      { nome: 'SPUNTINO EXTRA', alimenti: [] },
      { nome: 'SPUNTINO EXTRA', alimenti: [] },
    ]),
  },
  {
    '2026-12-18': giorno('ON', [
      { nome: 'SPUNTINO EXTRA', alimenti: [alimento('Banana', 150)] },
      { nome: 'SPUNTINO EXTRA', alimenti: [alimento('Banana', 150)] },
      { nome: 'SPUNTINO EXTRA', alimenti: [] },
      { nome: 'SPUNTINO EXTRA', alimenti: [] },
    ]),
  },
])['2026-12-18'];
assert.deepEqual(multiExtra.pasti.map((p) => p.nome), ['SPUNTINO EXTRA +', 'SPUNTINO EXTRA ++', 'SPUNTINO EXTRA +++', 'SPUNTINO EXTRA ++++']);
assert.equal(multiExtra.pasti.filter((p) => p.alimenti.length === 0).length, 2);

// Rientro/refresh da copia canonica già salvata con nomi vecchi
// duplicati: extra distinti rinumerati +, ++, +++, alimenti propri.
const rientro = diarioCanonico([{
  dati: {
    diarioAlimentare: {
      '2026-12-19': giorno('ON', [
        { nome: 'SPUNTINO EXTRA', alimenti: [alimento('Banana', 150)] },
        { nome: 'SPUNTINO EXTRA +++', alimenti: [alimento('Mela', 100)] },
        { nome: 'SPUNTINO EXTRA +++', alimenti: [] },
      ]),
    },
    diarioAlimentareMeta: { versione: 1, revisione: 3000 },
  },
}]);
assert.deepEqual(
  rientro.diario['2026-12-19'].pasti.map((p) => p.nome),
  ['SPUNTINO EXTRA +', 'SPUNTINO EXTRA ++', 'SPUNTINO EXTRA +++'],
);
assert.deepEqual(
  rientro.diario['2026-12-19'].pasti.map((p) => p.alimenti[0]?.nome || null),
  ['Banana', 'Mela', null],
);

// Revisione più alta vince: una copia vecchia non fa ricomparire
// alimenti eliminati nella copia nuova.
const canonico = diarioCanonico([
  { dati: { diarioAlimentare: {}, diarioAlimentareMeta: { versione: 1, revisione: 2000 } } },
  {
    dati: {
      diarioAlimentare: { '2026-12-17': giorno('ON', [{ nome: 'CENA', alimenti: [alimento('Salmone', 150)] }]) },
      diarioAlimentareMeta: { versione: 1, revisione: 1000 },
    },
  },
]);
assert.deepEqual(canonico.diario, {});
assert.equal(canonico.meta.revisione, 2000);
assert.equal(canonico.daPropagare, true);

// Senza meta: migrazione con unione e nuova revisione da propagare.
const migrazione = diarioCanonico([
  { dati: { diarioAlimentare: { '2026-12-17': giorno('ON', [{ nome: 'CENA', alimenti: [alimento('Salmone', 150)] }]) } } },
  { dati: { diarioAlimentare: { '2026-12-16': giorno('ON', [{ nome: 'CENA', alimenti: [alimento('Merluzzo', 200)] }]) } } },
]);
assert.deepEqual(Object.keys(migrazione.diario), ['2026-12-16', '2026-12-17']);
assert.ok(migrazione.meta.revisione > 0);
assert.equal(migrazione.daPropagare, true);

console.log('test-diario-condiviso: OK');

// Target macro per periodo: settembre 3000, dicembre 2000. Aprendo
// una data di settembre dalla programmazione di dicembre, alimenti
// condivisi ma obiettivo quello di settembre.

const schedePeriodi = [
  {
    id: 'dicembre',
    created_at: '2026-12-01T10:00:00Z',
    dati: {
      dataScheda: '2026-12-01',
      kcal: [{ nome: '', target: '2000', proteine: '150', carboidrati: '200', grassi: '67' }],
      diarioAlimentare: {
        '2026-09-15': giorno('ON', [{ nome: 'PRANZO', alimenti: [alimento('Pasta (cruda)', 100)] }]),
        '2026-12-15': giorno('ON', [{ nome: 'PRANZO', alimenti: [alimento('Riso (crudo)', 80)] }]),
      },
    },
  },
  {
    id: 'settembre',
    created_at: '2026-09-01T10:00:00Z',
    dati: {
      dataScheda: '2026-09-01',
      kcal: [
        { nome: 'ON', target: '3000', proteine: '200', carboidrati: '350', grassi: '89' },
        { nome: 'OFF', target: '2600', proteine: '200', carboidrati: '250', grassi: '89' },
      ],
      diarioAlimentare: {},
    },
  },
];
const canonicoPeriodi = diarioCanonico(schedePeriodi);
assert.equal(canonicoPeriodi.diario['2026-09-15'].targetMacro.dataProgrammazione, '2026-09-01');
assert.equal(canonicoPeriodi.diario['2026-09-15'].targetMacro.righe[0].target, 3001);
assert.equal(canonicoPeriodi.diario['2026-09-15'].pasti[0].alimenti[0].nome, 'Pasta (cruda)');
assert.equal(canonicoPeriodi.diario['2026-12-15'].targetMacro.dataProgrammazione, '2026-12-01');
assert.equal(canonicoPeriodi.diario['2026-12-15'].targetMacro.righe[0].target, 2003);
assert.equal(righeTargetGiorno(canonicoPeriodi.diario['2026-09-15'], schedePeriodi, '2026-09-15')[0].target, 3001);
assert.equal(snapshotTargetMacro(schedePeriodi, '2026-09-20', 'OFF').rigaNome, 'OFF');

// Snapshot sbagliato di dicembre su giornata di settembre: corretto.
const snapshotSbagliato = diarioCanonico([
  {
    ...schedePeriodi[0],
    dati: {
      ...schedePeriodi[0].dati,
      diarioAlimentareMeta: { versione: 1, revisione: 5000 },
      diarioAlimentare: {
        '2026-09-15': {
          rigaNome: 'ON',
          targetMacro: { versione: 1, schedaId: 'dicembre', dataProgrammazione: '2026-12-01', rigaNome: 'ON', righe: schedePeriodi[0].dati.kcal },
          pasti: [{ nome: 'PRANZO', alimenti: [alimento('Pasta (cruda)', 100)] }],
        },
      },
    },
  },
  schedePeriodi[1],
]);
assert.equal(snapshotSbagliato.diario['2026-09-15'].targetMacro.dataProgrammazione, '2026-09-01');
assert.equal(snapshotSbagliato.diario['2026-09-15'].targetMacro.righe[0].target, 3001);
assert.ok(snapshotSbagliato.meta.revisione > 5000);

// Snapshot storico valido: se il coach modifica poi la scheda di
// settembre, la giornata già salvata conserva l'obiettivo di allora.
const schedeModificate = JSON.parse(JSON.stringify(schedePeriodi));
schedeModificate[1].dati.kcal[0] = { nome: 'ON', target: '2900', proteine: '190', carboidrati: '340', grassi: '86' };
assert.equal(righeTargetGiorno(canonicoPeriodi.diario['2026-09-15'], schedeModificate, '2026-09-15')[0].target, 3001);

console.log('test-target-periodo: OK');
