import assert from 'node:assert/strict';
import { completaAlimentoWeb, ordinaRisultatiWeb } from '../lib/ricerca-web.js';

const base = { kcal: 50, c: 12, p: 0.8, g: 0.2 };
const candidati = [
  { nome: 'Bevanda al mandarino (MarcaX)', nomeBase: 'Bevanda al mandarino', marca: 'MarcaX', categorie: ['en:beverages'], ...base },
  { nome: 'Succo di mandarino', nomeBase: 'Succo di mandarino', marca: '', categorie: ['en:fruit-juices'], ...base },
  { nome: 'Clementina', nomeBase: 'Clementina', marca: '', categorie: ['en:fruits', 'en:fresh-foods'], ...base },
  { nome: 'Mandarini freschi (MarcaY)', nomeBase: 'Mandarini freschi', marca: 'MarcaY', categorie: ['en:fruits'], ...base },
  { nome: 'Mandarino', nomeBase: 'Mandarino', marca: '', categorie: ['en:fruits', 'en:fresh-foods'], ...base },
  { nome: 'Marmellata di clementine (MarcaZ)', nomeBase: 'Marmellata di clementine', marca: 'MarcaZ', categorie: ['en:spreads'], ...base },
  { nome: 'Clementine', nomeBase: 'Clementine', marca: '', categorie: ['en:fruits', 'en:fresh-foods'], ...base },
];

const perMandarino = ordinaRisultatiWeb(candidati, 'mandarino').map((a) => a.nome);
assert.equal(perMandarino[0], 'Mandarino');
assert.ok(perMandarino.indexOf('Clementina') < perMandarino.indexOf('Succo di mandarino'));
assert.ok(perMandarino.indexOf('Clementine') < perMandarino.indexOf('Bevanda al mandarino (MarcaX)'));
assert.ok(perMandarino.indexOf('Succo di mandarino') < perMandarino.indexOf('Bevanda al mandarino (MarcaX)'));

const perClementina = ordinaRisultatiWeb(candidati, 'clementina').map((a) => a.nome);
assert.equal(perClementina[0], 'Clementina');
assert.ok(perClementina.indexOf('Mandarino') < perClementina.indexOf('Marmellata di clementine (MarcaZ)'));
assert.ok(perClementina.indexOf('Clementine') < perClementina.indexOf('Marmellata di clementine (MarcaZ)'));

// Se l'utente cerca proprio il succo, il succo semplice non viene
// penalizzato come elaborato e resta davanti alla bevanda di marca.
const perSucco = ordinaRisultatiWeb(candidati, 'succo di mandarino').map((a) => a.nome);
assert.equal(perSucco[0], 'Succo di mandarino');

// Valori web presenti: anche passando aggiunte diverse non cambiano.
// Solo gli assenti vengono completati manualmente.
const completato = completaAlimentoWeb(
  {
    nome: 'Clementina', nomeBase: 'Clementina', marca: '', categorie: ['en:fruits'],
    fonteUrl: 'https://it.openfoodfacts.org/product/12345678',
    kcal: 47, c: 12.02, p: null, g: 0.2, zuccheri: 9.2, sodioMg: 1,
  },
  { kcal: 999, c: 99, p: '0,8', g: 99, zuccheri: 1, fibre: '1,7', sodioMg: 500, potassioMg: '177' },
);
assert.deepEqual(completato.errori, []);
assert.equal(completato.alimento.kcal, 47);
assert.equal(completato.alimento.c, 12.02);
assert.equal(completato.alimento.p, 0.8);
assert.equal(completato.alimento.g, 0.2);
assert.equal(completato.alimento.zuccheri, 9.2);
assert.equal(completato.alimento.sodioMg, 1);
assert.equal(completato.alimento.fibre, 1.7);
assert.equal(completato.alimento.potassioMg, 177);
assert.equal(completato.alimento.nomeBase, undefined);

const mancante = completaAlimentoWeb({ nome: 'Mandarino', kcal: null, c: 13, p: null, g: 0.3, fonteUrl: 'https://it.openfoodfacts.org/product/12345678' }, {});
assert.equal(mancante.alimento, null);
assert.ok(mancante.errori.some((e) => e.includes('Proteine')));

console.log('mandarino:', perMandarino.join(' > '));
console.log('clementina:', perClementina.join(' > '));
console.log('succo di mandarino:', perSucco.join(' > '));
console.log('OK ricerca web: ordine semplice prima e valori web non modificabili');
