// Aggiunte database alimenti 2026-12-24: alimenti base più usati
// nelle app contacalorie + marche italiane, valori verificati su
// CREA/etichette/Open Food Facts, ricerca base prima delle marche
// e Database a lista compatta apri/chiudi una voce alla volta.
import assert from 'node:assert';
import { readFileSync } from 'node:fs';
import { ALIMENTI, cercaAlimenti } from '../lib/alimenti.js';
import { ALIMENTI_AGGIUNTI } from '../lib/alimenti-aggiunti.js';
import { ALIMENTI_2000 } from '../lib/alimenti-2000.js';
import { limitiAlimento } from '../lib/generatore-giornata.js';

assert.equal(ALIMENTI.length, 330 + ALIMENTI_AGGIUNTI.length + ALIMENTI_2000.length, 'totale database');
assert.equal(ALIMENTI.length, 2000, '2000 alimenti totali');
const nomi = ALIMENTI.map((a) => a.nome.toLowerCase());
assert.equal(new Set(nomi).size, ALIMENTI.length, 'nomi univoci, nessun doppione');

const aggiunte = [...ALIMENTI_AGGIUNTI, ...ALIMENTI_2000];
const basi = aggiunte.filter((a) => a.tipo === 'base');
const marche = aggiunte.filter((a) => a.tipo === 'marca');
assert.ok(basi.length >= 60, `alimenti base aggiunti: ${basi.length}`);
assert.ok(marche.length >= 1500, `marche aggiunte: ${marche.length}`);
// Nessun alimentoBase orfano: ogni marca punta a una base esistente.
const nomiBasi = new Set(ALIMENTI.filter((a) => a.tipo === 'base').map((a) => a.nome));
for (const a of ALIMENTI.filter((x) => x.tipo === 'marca')) {
  assert.ok(nomiBasi.has(a.alimentoBase), `${a.nome} base esistente: ${a.alimentoBase}`);
}
for (const a of aggiunte) {
  assert.ok(a.fonte && a.fonteUrl?.startsWith('https://'), `${a.nome} fonte esatta`);
  for (const k of ['kcal', 'c', 'p', 'g']) {
    assert.ok(Number.isFinite(a[k]) && a[k] >= 0, `${a.nome} ${k} valido`);
  }
  if (a.zuccheri !== undefined) assert.ok(a.zuccheri <= a.c + 0.01, `${a.nome} zuccheri <= carboidrati`);
  if (a.grassiSaturi !== undefined) assert.ok(a.grassiSaturi <= a.g + 0.01, `${a.nome} saturi <= grassi`);
  assert.notEqual(limitiAlimento(a).categoria, 'altro', `${a.nome} categoria porzione`);
}
for (const a of marche) {
  assert.ok(a.marca && a.alimentoBase, `${a.nome} marca e alimento base`);
}

// Valori chiave verificati in etichetta, non arrotondati a caso.
const voce = (nome) => ALIMENTI.find((a) => a.nome === nome);
assert.deepEqual(
  [voce('Fage Total 0% (yogurt greco)').kcal, voce('Fage Total 0% (yogurt greco)').p],
  [54, 10.3], 'Fage Total 0%',
);
assert.deepEqual(
  [voce('Barilla Spaghetti (pasta cruda)').kcal, voce('Barilla Spaghetti (pasta cruda)').c],
  [359, 70.9], 'Barilla Spaghetti',
);
assert.deepEqual(
  [voce('Rio Mare Tonno al Naturale').kcal, voce('Rio Mare Tonno al Naturale').p],
  [101, 24], 'Rio Mare naturale',
);
assert.deepEqual(
  [voce('Mandarino').kcal, voce('Mandarino').c, voce('Mandarino').fonte],
  [76, 17.6, 'CREA'], 'Mandarino CREA',
);

// Ricerca generica: prima gli alimenti base, poi le marche dello
// stesso alimento. Ricerca precisa: la marca cercata è prima e
// non penalizzata.
const cerca = (q, n = 40) => cercaAlimenti(q, ALIMENTI, n).map((r) => r.alimento.nome);
const primaDi = (elenco, a, b) => elenco.indexOf(a) !== -1 && elenco.indexOf(b) !== -1
  && elenco.indexOf(a) < elenco.indexOf(b);

assert.equal(cerca('yogurt greco')[0], 'Yogurt greco 0%');
assert.ok(primaDi(cerca('yogurt greco'), 'Yogurt greco intero', 'Fage Total 0% (yogurt greco)'));
assert.ok(cerca('fage').slice(0,8).every((n) => n.startsWith('Fage')), 'Fage precisa');
assert.ok(cerca('fage').includes('Fage Total 0% (yogurt greco)'), 'Fage Total presente');
assert.equal(cerca('pasta')[0], 'Pasta (cruda)');
assert.ok(primaDi(cerca('pasta'), 'Pasta di legumi (cruda)', 'Barilla Spaghetti (pasta cruda)'));
assert.ok(cerca('barilla').slice(0,8).every((n) => n.startsWith('Barilla')), 'Barilla precisa');
assert.equal(cerca('tonno')[0], 'Tonno al naturale');
assert.ok(primaDi(cerca('tonno'), "Tonno sott'olio", 'Rio Mare Tonno al Naturale'));
assert.ok(cerca('rio mare').includes('Rio Mare Tonno al Naturale'), 'rio mare precisa');
assert.equal(cerca('riso')[0], 'Riso (crudo)');
assert.ok(primaDi(cerca('riso'), 'Riso basmati (crudo)', 'Riso Scotti Basmati (riso basmati crudo)'));
assert.ok(cerca('scotti').includes('Riso Scotti Basmati (riso basmati crudo)'), 'Scotti precisa');
assert.equal(cerca('olio')[0], 'Olio EVO');
assert.equal(cerca('pollo')[0], 'Petto di pollo');
assert.equal(cerca('mozzarella')[0], 'Mozzarella');
assert.ok(primaDi(cerca('mozzarella'), 'Mozzarella light', 'Galbani Santa Lucia Mozzarella'));
assert.ok(cerca('philadelphia').includes('Philadelphia Original (formaggio spalmabile)'), 'Philadelphia precisa');
assert.equal(cerca('formaggio spalmabile')[0], 'Formaggio spalmabile');
assert.ok(cerca('kellogg').slice(0,8).every((n) => n.startsWith("Kellogg's")), "Kellogg's precisa");
assert.equal(cerca('energy drink')[0], 'Energy drink');
assert.ok(cerca('red bull').includes('Red Bull Energy Drink'), 'red bull precisa');
assert.equal(cerca('cola zero')[0], 'Cola zero');
assert.ok(cerca('coca-cola zero').includes('Coca-Cola Zero Zuccheri (cola zero)'), 'coca-cola zero precisa');
assert.equal(cerca('bresaola')[0], 'Bresaola');
assert.ok(primaDi(cerca('bresaola'), 'Bresaola', 'Fratelli Beretta Bresaola della Valtellina'));
assert.equal(cerca('pizza')[0], 'Pizza margherita');
assert.ok(primaDi(cerca('maionese'), 'Maionese light', 'Calvé Maionese Classica'));
assert.ok(cerca('heinz').includes('Heinz Ketchup'), 'heinz precisa');

assert.ok(primaDi(cerca('cola'), 'Bevanda alla cola', 'Coca-Cola'));
assert.equal(cerca('passata di pomodoro')[0], 'Passata di pomodoro');
assert.equal(cerca('barretta al cioccolato')[0], 'Barretta al cioccolato');
assert.ok(primaDi(cerca('barretta al cioccolato'), 'Barretta al cioccolato', 'Kinder Bueno (barretta al cioccolato)'));

// Database alimenti: lista compatta, una sola voce aperta alla
// volta, valori completi solo nella voce aperta.
const database = readFileSync(new URL('../components/DatabaseAlimenti.js', import.meta.url), 'utf8');
assert.ok(database.includes('alimentoAperto'), 'una sola voce aperta');
assert.ok(database.includes('aria-expanded={aperto}'), 'riga compatta apri/chiudi');
assert.ok(database.includes("{aperto && ("), 'valori completi solo da aperta');
// Nome lungo nel Database: oltre 18 caratteri scorre da solo con il
// componente unico TestoScorrevole; vecchia regola puntini eliminata.
assert.ok(database.includes("import TestoScorrevole from './TestoScorrevole';"), 'TestoScorrevole unico nel Database');
assert.ok(database.includes('a.nome.length > 18'), 'scorrimento solo oltre 18 caratteri');
assert.ok(database.includes('setVisibili'), 'Database a blocchi con 2000 voci');
assert.ok(database.includes('memo(function ValoriDatabase'), 'righe Database memoizzate');
assert.ok(!database.includes("textOverflow: 'ellipsis'"), 'niente puntini sul nome alimento');

console.log(`test-alimenti-aggiunti-marche: OK (${basi.length} base + ${marche.length} marche, totale ${ALIMENTI.length})`);
