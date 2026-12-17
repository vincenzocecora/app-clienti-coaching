import assert from 'node:assert/strict';
import { cercaAlimenti } from '../lib/ricerca-alimenti.js';
import { ordinaRisultatiWeb } from '../lib/ricerca-web.js';

const nomi = [
  'Olio di arachidi', 'Olio di cocco', 'Olio EVO', 'Olio di girasole',
  'Olio di semi di lino', 'Petto di pollo', 'Nuggets di pollo',
  'Cotoletta di pollo', 'Hamburger di pollo', 'Yogurt alla frutta',
  'Yogurt proteico', 'Yogurt greco 0%', 'Yogurt bianco', 'Pasta di legumi (cruda)',
  'Pasta integrale (cruda)', 'Pasta (cruda)', 'Riso venere (crudo)',
  'Riso basmati (crudo)', 'Riso (crudo)', 'Latte di mandorla',
  'Latte proteico', 'Latte intero', 'Latte parzialmente scremato',
  'Tonno sott\'olio', 'Tonno a filetti', 'Tonno al naturale',
  'Salmone affumicato', 'Salmone', 'Mozzarella light',
  'Mozzarella di bufala', 'Mozzarella', 'Banana', 'Mela',
  'Frutta secca mista', 'Succo di frutta', 'Formaggi molli',
  'Budino proteico', 'Milk Pro drink proteico',
].map((nome) => ({ nome }));

const cerca = (q) => cercaAlimenti(q, nomi, nomi.length).map((r) => r.alimento.nome);

const olio = cerca('olio');
assert.equal(olio[0], 'Olio EVO');
['Olio EVO', 'Olio di semi di lino', 'Olio di girasole', 'Olio di arachidi', 'Olio di cocco']
  .forEach((nome) => assert.ok(olio.includes(nome), `${nome} non nascosto`));
assert.equal(cerca('olio di cocco')[0], 'Olio di cocco');
assert.equal(cerca('pollo')[0], 'Petto di pollo');
assert.equal(cerca('yogurt')[0], 'Yogurt greco 0%');
assert.equal(cerca('yogurt alla frutta')[0], 'Yogurt alla frutta');
assert.equal(cerca('pasta')[0], 'Pasta (cruda)');
assert.equal(cerca('riso')[0], 'Riso (crudo)');
assert.equal(cerca('latte')[0], 'Latte parzialmente scremato');
assert.equal(cerca('tonno')[0], 'Tonno al naturale');
assert.equal(cerca('salmone')[0], 'Salmone');
assert.equal(cerca('mozzarella')[0], 'Mozzarella');
const frutta = cerca('frutta');
assert.equal(frutta[0], 'Banana');
assert.ok(frutta.includes('Frutta secca mista'));
assert.equal(cerca('galbanino')[0], 'Formaggi molli');
assert.ok(cerca('milk pro').includes('Budino proteico'));

const base = { kcal: 884, c: 0, p: 0, g: 100 };
const oliWeb = [
  { nome: 'Olio di girasole', nomeBase: 'Olio di girasole', marca: '', categorie: [], ...base },
  { nome: 'Olio', nomeBase: 'Olio', marca: '', categorie: [], ...base },
  { nome: 'Olio extravergine di oliva (MarcaX)', nomeBase: 'Olio extravergine di oliva', marca: 'MarcaX', categorie: [], ...base },
  { nome: 'Olio di cocco (MarcaY)', nomeBase: 'Olio di cocco', marca: 'MarcaY', categorie: [], ...base },
  { nome: 'Olio extravergine di oliva', nomeBase: 'Olio extravergine di oliva', marca: '', categorie: [], ...base },
];
const olioWeb = ordinaRisultatiWeb(oliWeb, 'olio').map((a) => a.nome);
assert.equal(olioWeb[0], 'Olio extravergine di oliva');
assert.equal(olioWeb[1], 'Olio extravergine di oliva (MarcaX)');
assert.equal(olioWeb.length, oliWeb.length, 'nessun risultato web nascosto');
assert.equal(ordinaRisultatiWeb(oliWeb, 'olio di cocco')[0].nome, 'Olio di cocco (MarcaY)');

const polloWeb = ordinaRisultatiWeb([
  { nome: 'Nuggets di pollo (MarcaX)', nomeBase: 'Nuggets di pollo', marca: 'MarcaX', categorie: ['en:snacks'], ...base },
  { nome: 'Petto di pollo (MarcaY)', nomeBase: 'Petto di pollo', marca: 'MarcaY', categorie: ['en:meats'], ...base },
  { nome: 'Petto di pollo', nomeBase: 'Petto di pollo', marca: '', categorie: ['en:meats', 'en:fresh-foods'], ...base },
], 'pollo').map((a) => a.nome);
assert.deepEqual(polloWeb.slice(0, 2), ['Petto di pollo', 'Petto di pollo (MarcaY)']);

const yogurtWeb = ordinaRisultatiWeb([
  { nome: 'Yogurt greco 0%', nomeBase: 'Yogurt greco 0%', marca: '', categorie: [], ...base },
  { nome: 'Yogurt alla frutta', nomeBase: 'Yogurt alla frutta', marca: '', categorie: [], ...base },
], 'yogurt alla frutta').map((a) => a.nome);
assert.equal(yogurtWeb[0], 'Yogurt alla frutta');

console.log('database olio:', olio.join(' > '));
console.log('database pollo:', cerca('pollo').join(' > '));
console.log('database yogurt:', cerca('yogurt').join(' > '));
console.log('web olio:', olioWeb.join(' > '));
console.log('OK priorità: EVO primo, semplici/più usati prima, ricerche specifiche esatte');
