// Audit valori 330 alimenti (2026-12-23): conteggi effettivi,
// ambigui, errori corretti, hamburger di pollo.
import assert from 'node:assert';
import { readFileSync } from 'node:fs';
import { ALIMENTI } from '../lib/alimenti.js';
import { ALIMENTI_AGGIUNTI } from '../lib/alimenti-aggiunti.js';
import { ALIMENTI_2000 } from '../lib/alimenti-2000.js';
import { ALIMENTI_INTEGRATORI } from '../lib/alimenti-integratori.js';

// Le 328 voci storiche ricontrollate il 2026-12-23 restano le
// prime; le aggiunte base/marca del 2026-12-24 sono in coda e
// hanno il loro test (test-alimenti-aggiunti-marche.mjs).
const STORICI = ALIMENTI.slice(0, 328);
import { ALIMENTI_CREA_MAPPATI } from '../lib/alimenti-crea-mappati.js';
import { OVERRIDE_VINCENZO } from '../lib/alimenti-crea.js';

assert.equal(STORICI.length, 328, '328 alimenti storici dopo duplicati audit');
assert.equal(ALIMENTI.length, 328 + ALIMENTI_AGGIUNTI.length + ALIMENTI_2000.length + ALIMENTI_INTEGRATORI.length, 'totale con aggiunte');
assert.equal(ALIMENTI.length, 2299, '2299 alimenti totali con integratori');
const nomi = ALIMENTI.map((a) => a.nome.toLowerCase());
assert.equal(new Set(nomi).size, ALIMENTI.length, 'nomi univoci, nessun doppione');
assert.equal(Object.keys(ALIMENTI_CREA_MAPPATI).length, 189, '189 chiavi CREA');
assert.equal(OVERRIDE_VINCENZO.length, 4, '4 override Vincenzo');

const fonti = {};
for (const a of STORICI) fonti[a.fonte] = (fonti[a.fonte] || 0) + 1;
// Mozzarella di bufala è mappata CREA ma vince l'override:
// 188 CREA effettive, non 189.
assert.deepEqual(fonti, { CREA: 188, 'Database Vincenzo': 136, 'Override Vincenzo': 4 });

// Conteggi effettivi dal mapping, con gli override attuali applicati:
// mapping originario 189/49/46/44/2, effettivo 188/48/46/44/4.
const csv = readFileSync(new URL('../data/crea/mapping-alimenti-attuali.csv', import.meta.url), 'utf8')
  .trim().split(/\r?\n/).slice(1).map((r) => r.split(';'));
assert.equal(csv.length, 330, '330 righe mapping');
const override = new Set(OVERRIDE_VINCENZO.map((o) => o.nome));
const stati = {};
for (const r of csv) {
  const stato = override.has(r[0]) ? 'override' : r[9];
  stati[stato] = (stati[stato] || 0) + 1;
}
assert.deepEqual(stati, {
  mappato: 188, ambiguo: 48, assente_crea: 46,
  preserva_commerciale: 44, override: 4,
});

// Nessun valore impossibile in nessuna voce.
for (const a of ALIMENTI.filter((x) => !x.macroNonDichiarati)) {
  for (const k of ['kcal', 'c', 'p', 'g']) {
    assert.ok(Number.isFinite(a[k]) && a[k] >= 0, `${a.nome} ${k} valido`);
  }
  assert.ok(a.grassiSaturi <= a.g + 0.01, `${a.nome} saturi <= grassi`);
  assert.ok(a.zuccheri <= a.c + 0.01, `${a.nome} zuccheri <= carboidrati`);
}

// Hamburger di pollo: era K165 C0 P27 G6 (proteine da cotto su voce
// da crudo, fuori da ogni etichetta italiana). Ora etichetta
// rappresentativa crudo K138 C2,8 P18 G6,1, saturi 2,4, sodio 560.
const hamburger = ALIMENTI.find((a) => a.nome === 'Hamburger di pollo');
assert.deepEqual(
  [hamburger.kcal, hamburger.c, hamburger.p, hamburger.g, hamburger.grassiSaturi, hamburger.sodioMg],
  [138, 2.8, 18, 6.1, 2.4, 560],
  'hamburger di pollo corretto',
);
assert.equal(hamburger.extraStimati, true, 'extra hamburger segnalati stimati');

// Refuso corretto: Miglo -> Miglio, valori CREA invariati.
assert.ok(!ALIMENTI.some((a) => a.nome.includes('Miglo')), 'nessun Miglo');
const miglio = ALIMENTI.find((a) => a.nome === 'Miglio');
assert.deepEqual([miglio.kcal, miglio.c, miglio.p, miglio.g, miglio.fonte], [342, 67.8, 11, 4.2, 'CREA']);

// Stime extra corrette: olio puro senza fibre/potassio da seme,
// burro di frutta secca senza saturi da burro vaccino.
const olioLino = ALIMENTI.find((a) => a.nome === 'Olio di semi di lino');
assert.equal(olioLino.fibre, 0, 'olio di semi di lino fibre 0');
assert.ok(olioLino.potassioMg <= 10, 'olio di semi di lino potassio basso');
const burroMandorle = ALIMENTI.find((a) => a.nome === 'Burro di mandorle');
assert.ok(burroMandorle.grassiSaturi < 10, 'burro di mandorle saturi da frutta secca');

// Override Vincenzo intatti.
const petto = ALIMENTI.find((a) => a.nome === 'Petto di pollo');
assert.deepEqual([petto.kcal, petto.c, petto.p, petto.g, petto.grassiSaturi], [106, 0, 24, 1.1, 0.3]);


// 48 ambigui corretti con tabella approvata da Vincenzo
// (2026-12-23), nomi senza «crudo»: valori esatti K/C/P/G.
const CORRETTI48 = {
  'Manzo magro': [117, 0, 21.5, 3.4],
  'Vitello': [107, 0, 20.7, 2.7],
  'Verdure miste': [26, 2.6, 2.2, 0.3],
  'Legumi cotti': [117, 17, 7.9, 0.7],
  'Tortilla / piadina': [293, 49.8, 7.1, 6.9],
  'Crema di riso (polvere)': [387, 86, 7.7, 1.2],
  'Olive': [113, 1, 1.2, 11],
  'Pancetta': [530, 0, 15.1, 52.2],
  'Pizza margherita': [255, 35.5, 12.1, 7.6],
  'Prosciutto crudo': [224, 0, 26.9, 12.9],
  'Salsiccia': [304, 0.6, 15.4, 26.7],
  'Salame': [384, 1.1, 25.4, 31],
  'Torta / crostata': [419, 64.3, 4.5, 15.5],
  'Succo di frutta': [56, 14.5, 0.3, 0.1],
  'Salsa yogurt': [149, 7.3, 1.5, 12.4],
  'Hamburger di manzo': [246, 0, 21, 18],
  'Cotoletta di pollo': [235, 18, 12, 13],
  'Nuggets di pollo': [253, 24, 14, 11],
  'Frutta secca mista': [642, 12, 17, 57],
  'Biscotti dell\'infanzia': [419, 76.6, 8.9, 8],
  'Cereali per colazione': [378, 84, 7, 0.9],
  'Hamburger di pollo': [138, 2.8, 18, 6.1],
  'Hamburger di tacchino': [143, 2.9, 16, 7.5],
  'Filetti di pesce azzurro': [170, 0.5, 17, 11.1],
  'Formaggi molli': [281, 1.9, 16.1, 23.3],
  'Formaggi freschi': [253, 0.7, 18.7, 19.5],
  'Ricotta magra': [74, 3.6, 8.3, 2.9],
  'Cous cous integrale': [347, 64, 13, 2.3],
  'Salsiccia di pollo': [173, 1.3, 15, 12],
  'Straccetti di pollo': [106, 0, 24, 1.1],
  'Coscia di pollo': [196, 0, 17.4, 14],
  'Ali di pollo': [196, 0, 16.7, 14.3],
  'Bistecca di manzo': [134, 0, 21.8, 5.2],
  'Macinato magro': [146, 0, 21.2, 6.8],
  'Macinato misto': [233, 0.3, 18.7, 17.5],
  'Arrosto di tacchino': [131, 0, 29.6, 1.4],
  'Polpette di manzo': [234, 5.5, 17, 16],
  'Polpette di pollo': [137, 4.4, 16, 5.7],
  'Fave cotte': [146, 20.6, 11, 1.3],
  'Peperoni grigliati': [43, 7.6, 1.8, 0.1],
  'Carciofi': [33, 2.5, 2.7, 0.2],
  'Zucca delica': [29, 3.5, 1.1, 0.1],
  'Melone': [33, 7.4, 0.8, 0.2],
  'Gelato alla crema': [210, 28, 3.4, 9.5],
  'Sorbetto': [132, 34.2, 0.9, 0],
  'Yogurt greco 2%': [70, 3, 9.9, 2],
  'Yogurt greco 5%': [93, 3, 9, 5],
  'Smoothie alla frutta': [57, 12, 1.1, 0],
};
assert.equal(Object.keys(CORRETTI48).length, 48, '48 corretti');
for (const [nome, valori] of Object.entries(CORRETTI48)) {
  const a = ALIMENTI.find((x) => x.nome === nome);
  assert.ok(a, `${nome} presente`);
  assert.deepEqual([a.kcal, a.c, a.p, a.g], valori, `${nome} valori approvati`);
}
assert.ok(!ALIMENTI.some((a) => a.nome === 'Cous cous integrale (crudo)'), 'Cous cous senza (crudo)');


// Ricontrollo completo 2026-12-23: manzo magro a crudo (tagli
// posteriori CREA), niente proteine da cotto su voci da crudo.
const manzo = ALIMENTI.find((a) => a.nome === 'Manzo magro');
assert.deepEqual([manzo.kcal, manzo.c, manzo.p, manzo.g, manzo.sodioMg, manzo.potassioMg],
  [117, 0, 21.5, 3.4, 55, 335], 'manzo magro crudo corretto');
// Valore fissato da Vincenzo il 2026-12-24: proteine isolate
// C0 P90 G0 per 100g, quindi 360 kcal e extra coerenti a zero.
const proteineIsolate = ALIMENTI.find((a) => a.nome === 'Proteine isolate');
assert.deepEqual(
  [proteineIsolate.kcal, proteineIsolate.c, proteineIsolate.p, proteineIsolate.g,
    proteineIsolate.fibre, proteineIsolate.grassiSaturi, proteineIsolate.zuccheri],
  [360, 0, 90, 0, 0, 0, 0],
  'proteine isolate C0 P90 G0',
);
for (const [nome, valori] of Object.entries({
  'Pesce spada': [135, 0, 20, 5.5], 'Platessa': [82, 0, 17, 1.5],
  'Parmigiano': [397, 0, 32.4, 29.7], 'Mortadella': [288, 0, 15.7, 25],
  'Fiocchi di latte': [98, 3.1, 10.5, 4.5], 'Robiola': [310, 2, 7, 30],
  'Stracchino': [310, 2.6, 14, 27], 'Burrata': [250, 1.5, 11.5, 21],
  'Budino proteico · Müller Milk Pro': [85, 7.5, 10, 1.5], 'Semi di chia': [486, 7.7, 17, 31],
  'Bevanda alla cola · Coca-Cola': [42, 10.6, 0, 0], 'Pomodori secchi': [258, 43.7, 14, 3],
})) {
  const a = ALIMENTI.find((x) => x.nome === nome);
  assert.deepEqual([a.kcal, a.c, a.p, a.g], valori, `${nome} ricontrollo`);
}
// Extra non più da categoria sbagliata.
const extra = (n) => ALIMENTI.find((a) => a.nome === n);
assert.equal(extra('Bevanda alla cola · Coca-Cola').fibre, 0); assert.ok(extra('Bevanda alla cola · Coca-Cola').sodioMg < 20);
assert.equal(extra('Semi di chia').fibre, 34.4);
assert.equal(extra('Latte di avena').fibre, 1.5);
assert.equal(extra('Panna da cucina').sodioMg, 60);
assert.equal(extra('High Protein Pudding').proteineNobili, 10);
assert.ok(extra('Cioccolato al latte').proteineNobili < extra('Cioccolato al latte').p);
// Categorie porzione: nessuna voce in 'altro', trappole corrette.
import { limitiAlimento } from '../lib/generatore-giornata.js';
for (const a of ALIMENTI) assert.notEqual(limitiAlimento(a).categoria, 'altro', `${a.nome} categoria`);
assert.equal(limitiAlimento(extra('Sale')).max, 10);
assert.equal(limitiAlimento(extra('Caseina in polvere')).categoria, 'proteinePolvere');
assert.equal(limitiAlimento(extra("Tonno sott'olio")).categoria, 'tonno');
assert.equal(limitiAlimento(extra('Cioccolato al latte')).categoria, 'cioccolato');
assert.equal(limitiAlimento(extra('Fiocchi di mais')).categoria, 'carboBase');
// Ricerca senza falsi positivi da sottostringa.
import { cercaAlimenti } from '../lib/alimenti.js';
// Dal 2026-12-24 esiste la base Cola zero: cercando "cola"
// viene prima la base, poi la marca Coca-Cola.
assert.equal(cercaAlimenti('cola', ALIMENTI)[0].alimento.nome, 'Cola zero');
assert.equal(cercaAlimenti('coca-cola', ALIMENTI)[0].alimento.nome, 'Bevanda alla cola · Coca-Cola');
assert.equal(cercaAlimenti('chia', ALIMENTI)[0].alimento.nome, 'Semi di chia');
assert.equal(cercaAlimenti('olio', ALIMENTI)[0].alimento.nome, 'Olio EVO');
assert.ok(cercaAlimenti('proteine', ALIMENTI).some((r) => r.alimento.nome === 'Caseina in polvere'));

console.log(`test-audit-alimenti-330: OK (328 voci storiche + ${ALIMENTI_AGGIUNTI.length + ALIMENTI_2000.length} aggiunte = ${ALIMENTI.length})`);
