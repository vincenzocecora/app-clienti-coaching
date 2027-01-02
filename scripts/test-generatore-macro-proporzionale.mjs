import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import {
  generaGiornata,
  generaGiornataConAvvisi,
  limitiAlimento,
  tettoGiornalieroCategoria,
  tettoOccorrenzaAlimento,
} from '../lib/generatore-giornata.js';

// Regola unica 2027-01-02: FIX intoccabili, C/P/G priorità
// assoluta sulle kcal, poi equilibrio; limiti rotti solo in
// proporzione con le leve adatte (carboidrati complessi,
// proteine nobili, grassi ripartiti), verdure/frutta supporto.
// Nessuna leva adatta ha tetto rigido (occorrenza o giornaliero):
// pane/carbo complessi/proteine nobili/albumi/yogurt greco/
// legumi/patate/olio/avocado salgono oltre i vecchi limiti
// quanto serve alle macro, anche unica fonte; avviso solo se
// manca davvero una leva libera.
const alimento = (nome, kcal, c, p, g, extra = {}) => ({ nome, kcal, c, p, g, grammi: 100, ...extra });
const totali = (generati) => generati.reduce((t, a) => ({
  kcal: t.kcal + a.kcal * a.grammi / 100,
  c: t.c + a.c * a.grammi / 100,
  p: t.p + a.p * a.grammi / 100,
  g: t.g + a.g * a.grammi / 100,
}), { kcal: 0, c: 0, p: 0, g: 0 });
const trova = (generati, nome, pasto) => generati.find((a) => a.nome === nome && (!pasto || a.pasto === pasto));
const inBanda = (generati, target, etichetta) => {
  const t = totali(generati);
  assert.ok(Math.abs(t.c - target.c) <= 1.5 && Math.abs(t.p - target.p) <= 1.5 && Math.abs(t.g - target.g) <= 1,
    `${etichetta}: macro fuori banda ${JSON.stringify(t)} target ${JSON.stringify(target)}`);
  return t;
};
const giornataCompleta = () => ({
  Colazione: [alimento('Avena', 389, 66, 17, 7), alimento('Yogurt greco 0%', 59, 3.6, 10, 0.4), alimento('Banana', 89, 23, 1.1, 0.3)],
  Spuntino: [alimento('Proteine in polvere', 380, 8, 75, 6)],
  Pranzo: [alimento('Riso', 365, 80, 7, 0.7), alimento('Petto di pollo', 106, 0, 24, 1.1), alimento('Olio EVO', 884, 0, 0, 100), alimento('Broccoli', 34, 7, 3, 0.4)],
  Cena: [alimento('Pasta', 371, 75, 13, 1.5), alimento('Merluzzo', 82, 0, 18, 0.7), alimento('Olio EVO', 884, 0, 0, 100), alimento('Zucchine', 17, 3, 1, 0.3)],
});

// Nessun tetto rigido per le leve adatte, supporto cappellato,
// protette mai oltre il limite normale.
for (const [nome, kcal, c, p, g] of [
  ['Riso basmati', 367, 82.9, 9, 1.9],
  ['Petto di pollo', 106, 0, 24, 1.1],
  ['Pane bianco', 268, 59.4, 8, 0.6],
  ['Patate', 77, 17, 2, 0],
  ['Lenticchie', 116, 20, 9, 0.4],
  ['Albume', 52, 0.7, 11, 0.2],
  ['Yogurt greco 0%', 59, 3.6, 10, 0.4],
  ['Olio EVO', 899, 0, 0, 99.9],
  ['Avocado', 160, 9, 2, 15],
]) {
  assert.equal(tettoOccorrenzaAlimento(alimento(nome, kcal, c, p, g)), Infinity, `${nome} leva senza tetto rigido`);
}
assert.equal(tettoOccorrenzaAlimento(alimento('Broccoli', 34, 7, 3, 0.4)), 300, 'verdure supporto massimo 300 g');
assert.equal(tettoOccorrenzaAlimento(alimento('Banana', 89, 23, 1.1, 0.3)), 240, 'frutta supporto massimo 240 g');
for (const [nome, kcal, c, p, g] of [
  ['Sale', 0, 0, 0, 0],
  ['Proteine in polvere', 380, 8, 75, 6],
  ['Miele', 304, 82, 0, 0],
  ['Mandorle', 579, 22, 21, 50],
  ['Crema di nocciole', 539, 57, 6, 31],
  ['Mozzarella', 280, 3, 28, 17],
  ['Prosciutto crudo', 241, 0, 26, 15],
  ['Maionese', 680, 1, 1, 75],
  ['Biscotti', 480, 65, 6, 20],
  ['Tonno', 130, 0, 25, 4],
  ['Succo di frutta', 45, 11, 0, 0],
]) {
  const a = alimento(nome, kcal, c, p, g);
  assert.equal(tettoOccorrenzaAlimento(a), limitiAlimento(a).max, `${nome} protetto mai allargato`);
}
// Tetti aggregati giornalieri: leve libere, supporto/protette cappellati.
for (const categoria of ['carboBase', 'patate', 'pane', 'legumi', 'proteinaNobile', 'albumi', 'yogurtGreco', 'olio', 'avocado']) {
  assert.equal(tettoGiornalieroCategoria(categoria, 2), Infinity, `${categoria} senza tetto giornaliero`);
}
assert.equal(tettoGiornalieroCategoria('verdure', 2), 600);
assert.equal(tettoGiornalieroCategoria('verdure', 4), 750);
assert.equal(tettoGiornalieroCategoria('frutta', 3), 480);
assert.equal(tettoGiornalieroCategoria('formaggi', 2), 180);

// Giornata normale: macro in banda, grammature libere intere,
// fonti complesse ripartite, supporto entro i tetti.
{
  const target = { kcal: 3070, c: 430, p: 180, g: 70 };
  const { alimenti: generati, avvisi } = generaGiornataConAvvisi(giornataCompleta(), target);
  inBanda(generati, target, 'normale');
  assert.deepEqual(avvisi, []);
  for (const a of generati) assert.ok(Number.isInteger(a.grammi), `${a.nome} libero non intero: ${a.grammi}`);
  const carbo = ['Avena', 'Riso', 'Pasta'].map((nome) => trova(generati, nome).grammi);
  assert.ok(Math.max(...carbo) - Math.min(...carbo) <= 25, `fonti complesse non ripartite: ${carbo}`);
  assert.ok(trova(generati, 'Broccoli').grammi <= 300 && trova(generati, 'Zucchine').grammi <= 300);
  assert.ok(trova(generati, 'Banana').grammi <= 240);
}

// Kcal incoerenti con le macro: vincono C/P/G, lo scarto kcal
// resta visibile e non frena le macro.
{
  const target = { kcal: 3400, c: 520, p: 190, g: 75 };
  const generati = generaGiornata(giornataCompleta(), target);
  const t = inBanda(generati, target, 'kcal incoerente');
  assert.ok(Math.abs(t.kcal - target.kcal) > 40, `scarto kcal atteso visibile: ${t.kcal}`);
}

// Carboidrati estremi: salgono le fonti complesse in
// proporzione, verdure e frutta restano supporto.
{
  const target = { kcal: 3655, c: 620, p: 190, g: 55 };
  const generati = generaGiornata(giornataCompleta(), target);
  inBanda(generati, target, 'C620');
  const rapporti = ['Avena', 'Riso', 'Pasta'].map((nome) => trova(generati, nome).grammi / 120);
  assert.ok(Math.max(...rapporti) - Math.min(...rapporti) <= 0.3, `carbo non proporzionali: ${rapporti}`);
  assert.ok(trova(generati, 'Broccoli').grammi <= 300 && trova(generati, 'Banana').grammi <= 240);
}

// Fonte complessa solo a colazione (avena unica leva carbo):
// sale lei oltre i vecchi limiti, macro raggiunte, nessun
// avviso, verdure restano supporto entro 300 g.
{
  const target = { kcal: 3000, c: 450, p: 180, g: 70 };
  const { alimenti: generati, avvisi } = generaGiornataConAvvisi({
    Colazione: [alimento('Avena', 389, 66, 17, 7), alimento('Yogurt greco 0%', 59, 3.6, 10, 0.4)],
    Pranzo: [alimento('Petto di pollo', 106, 0, 24, 1.1), alimento('Broccoli', 34, 7, 3, 0.4), alimento('Olio EVO', 884, 0, 0, 100)],
    Cena: [alimento('Tacchino', 110, 0, 24, 1), alimento('Zucchine', 17, 3, 1, 0.3), alimento('Olio EVO', 884, 0, 0, 100)],
  }, target);
  inBanda(generati, target, 'avena unica fonte complessa');
  assert.ok(trova(generati, 'Avena').grammi > 440, 'avena oltre vecchio tetto 440');
  assert.ok(trova(generati, 'Broccoli').grammi <= 300 && trova(generati, 'Zucchine').grammi <= 300,
    'verdure supporto, mai strategia carboidrati');
  assert.deepEqual(avvisi, [], 'leva presente: nessun avviso fonte mancante');
}

// Manca davvero ogni leva carboidrati: avviso fonte complessa,
// verdure alla porzione ideale, P/G in banda.
{
  const target = { kcal: 3000, c: 450, p: 180, g: 70 };
  const { alimenti: generati, avvisi } = generaGiornataConAvvisi({
    Pranzo: [alimento('Petto di pollo', 106, 0, 24, 1.1), alimento('Broccoli', 34, 7, 3, 0.4), alimento('Olio EVO', 884, 0, 0, 100)],
    Cena: [alimento('Tacchino', 110, 0, 24, 1), alimento('Zucchine', 17, 3, 1, 0.3), alimento('Olio EVO', 884, 0, 0, 100)],
  }, target);
  assert.ok(trova(generati, 'Broccoli').grammi <= 250 && trova(generati, 'Zucchine').grammi <= 250);
  const t = totali(generati);
  assert.ok(Math.abs(t.p - target.p) <= 1.5 && Math.abs(t.g - target.g) <= 1, `P/G in banda: ${JSON.stringify(t)}`);
  assert.equal(avvisi.length, 1);
  assert.match(avvisi[0], /fonte complessa.*pranzo o cena/);
}

// Caso esatto screenshot Vincenzo 2027-01-02 (PR #763): OFF
// K2765 C320 P180 G85, Galletti FIX 120, Pomodoro FIX 300,
// pane unica fonte complessa a pranzo e manzo unica nobile:
// pane supera 350, manzo sale da solo, macro in banda, nessun
// avviso (prima: pane bloccato 350, scarto C-23 G-5, avviso).
{
  const target = { kcal: 2765, c: 320, p: 180, g: 85 };
  const { alimenti: generati, avvisi } = generaGiornataConAvvisi({
    Colazione: [alimento('Galletti · Mulino Bianco', 486, 65, 7.4, 21,
      { alimentoBase: 'Biscotti frollini', grammi: 120, fissato: true, grammiFissati: 120 })],
    Pranzo: [
      alimento('Manzo magro', 117, 0, 21.5, 3.4),
      alimento('Olio EVO', 900, 0, 0, 100, { grammi: 30 }),
      alimento('Pomodoro', 23, 3.7, 1, 0.3, { grammi: 300, fissato: true, grammiFissati: 300 }),
      alimento('Pane bianco', 268, 59.4, 8, 0.6, { grammi: 350 }),
    ],
  }, target);
  inBanda(generati, target, 'screenshot pane/manzo');
  assert.ok(trova(generati, 'Pane bianco').grammi > 350, 'pane oltre vecchio tetto 350');
  assert.ok(trova(generati, 'Manzo magro').grammi > 600, 'manzo sale da solo senza aumento manuale');
  assert.equal(trova(generati, 'Galletti · Mulino Bianco').grammi, 120, 'FIX intoccabile');
  assert.equal(trova(generati, 'Pomodoro').grammi, 300, 'FIX intoccabile');
  assert.deepEqual(avvisi, [], 'pane presente: nessun avviso fonte complessa');
}

// Ogni leva adatta, anche unica fonte, supera i vecchi limiti
// in proporzione per raggiungere le macro.
{
  // Olio unica leva grassi: oltre 50 g e oltre 100 g giornalieri.
  const target = { kcal: 2800, c: 250, p: 180, g: 160 };
  const generati = generaGiornata({
    Pranzo: [alimento('Riso', 365, 80, 7, 0.7), alimento('Petto di pollo', 106, 0, 24, 1.1), alimento('Olio EVO', 884, 0, 0, 100)],
  }, target);
  inBanda(generati, target, 'olio unica leva grassi');
  assert.ok(trova(generati, 'Olio EVO').grammi > 100, 'olio oltre vecchi tetti 50/100');
}
{
  // Yogurt greco unica leva proteine: oltre 500/550.
  const target = { kcal: 2600, c: 320, p: 220, g: 60 };
  const generati = generaGiornata({
    Colazione: [alimento('Avena', 389, 66, 17, 7), alimento('Yogurt greco 0%', 59, 3.6, 10, 0.4)],
    Pranzo: [alimento('Riso', 365, 80, 7, 0.7), alimento('Olio EVO', 884, 0, 0, 100), alimento('Broccoli', 34, 7, 3, 0.4)],
  }, target);
  inBanda(generati, target, 'yogurt unica leva proteine');
  assert.ok(trova(generati, 'Yogurt greco 0%').grammi > 550, 'yogurt oltre vecchi tetti 500/550');
  assert.ok(trova(generati, 'Broccoli').grammi <= 300, 'verdure supporto');
}
{
  // Patate + legumi + albumi + avocado: tutti oltre vecchi tetti.
  const target = { kcal: 3200, c: 450, p: 200, g: 80 };
  const generati = generaGiornata({
    Pranzo: [alimento('Patate', 77, 17, 2, 0.1), alimento('Lenticchie', 116, 20, 9, 0.4),
      alimento('Albume', 52, 0.7, 11, 0.2), alimento('Avocado', 160, 9, 2, 15)],
  }, target);
  inBanda(generati, target, 'patate legumi albumi avocado');
  assert.ok(trova(generati, 'Patate').grammi > 900, 'patate oltre 900');
  assert.ok(trova(generati, 'Lenticchie').grammi > 700, 'legumi oltre 700');
  assert.ok(trova(generati, 'Albume').grammi > 700, 'albumi oltre 700');
  assert.ok(trova(generati, 'Avocado').grammi > 200, 'avocado oltre 200');
}
{
  // Pane + manzo unici, target estremi: oltre 350/700, in banda.
  const target = { kcal: 4000, c: 500, p: 300, g: 90 };
  const { alimenti: generati, avvisi } = generaGiornataConAvvisi({
    Pranzo: [alimento('Pane bianco', 268, 59.4, 8, 0.6), alimento('Manzo magro', 117, 0, 21.5, 3.4),
      alimento('Olio EVO', 900, 0, 0, 100), alimento('Pomodoro', 23, 3.7, 1, 0.3)],
  }, target);
  inBanda(generati, target, 'pane manzo estremi');
  assert.ok(trova(generati, 'Pane bianco').grammi > 350 && trova(generati, 'Manzo magro').grammi > 700);
  assert.ok(trova(generati, 'Pomodoro').grammi <= 300, 'verdure supporto');
  assert.deepEqual(avvisi, []);
}

// Proteine alte: salgono le fonti nobili in proporzione
// (yogurt, albume, pollo, tacchino allo stesso rapporto).
{
  const target = { kcal: 2800, c: 300, p: 280, g: 60 };
  const generati = generaGiornata({
    Colazione: [alimento('Avena', 389, 66, 17, 7), alimento('Yogurt greco 0%', 59, 3.6, 10, 0.4), alimento('Albume', 52, 0.7, 11, 0.2)],
    Pranzo: [alimento('Riso', 365, 80, 7, 0.7), alimento('Petto di pollo', 106, 0, 24, 1.1), alimento('Olio EVO', 884, 0, 0, 100), alimento('Broccoli', 34, 7, 3, 0.4)],
    Cena: [alimento('Pasta', 371, 75, 13, 1.5), alimento('Tacchino', 110, 0, 24, 1), alimento('Olio EVO', 884, 0, 0, 100), alimento('Zucchine', 17, 3, 1, 0.3)],
  }, target);
  inBanda(generati, target, 'proteine alte');
  const rapporti = [
    trova(generati, 'Yogurt greco 0%').grammi / 300,
    trova(generati, 'Albume').grammi / 300,
    trova(generati, 'Petto di pollo').grammi / 260,
    trova(generati, 'Tacchino').grammi / 260,
  ];
  assert.ok(Math.max(...rapporti) - Math.min(...rapporti) <= 0.2, `nobili non proporzionali: ${rapporti}`);
  for (const nome of ['Avena', 'Riso', 'Pasta']) {
    assert.ok(trova(generati, nome).grammi <= 140, `${nome} non deve compensare le proteine`);
  }
}

// Mancano proteine e non c'è fonte nobile: carboidrati e
// formaggio restano alla porzione ideale, avviso dedicato.
{
  const target = { kcal: 2600, c: 350, p: 220, g: 60 };
  const { alimenti: generati, avvisi } = generaGiornataConAvvisi({
    Colazione: [alimento('Avena', 389, 66, 17, 7), alimento('Banana', 89, 23, 1.1, 0.3)],
    Pranzo: [alimento('Riso', 365, 80, 7, 0.7), alimento('Mozzarella', 280, 3, 28, 17), alimento('Olio EVO', 884, 0, 0, 100), alimento('Broccoli', 34, 7, 3, 0.4)],
    Cena: [alimento('Pasta', 371, 75, 13, 1.5), alimento('Olio EVO', 884, 0, 0, 100), alimento('Zucchine', 17, 3, 1, 0.3)],
  }, target);
  for (const nome of ['Avena', 'Riso', 'Pasta']) {
    assert.ok(trova(generati, nome).grammi <= 120, `${nome} compensazione proteine vietata`);
  }
  assert.ok(trova(generati, 'Mozzarella').grammi <= 60, 'formaggio alla porzione ideale');
  assert.equal(avvisi.length, 1);
  assert.match(avvisi[0], /fonte proteica nobile.*pranzo o cena/);
}

// Grassi alti: olio ripartito tra i pasti, formaggio
// contenuto, fonti complesse uguali tra loro.
{
  const target = { kcal: 2800, c: 250, p: 180, g: 130 };
  const generati = generaGiornata({
    Colazione: [alimento('Avena', 389, 66, 17, 7), alimento('Yogurt greco 0%', 59, 3.6, 10, 0.4)],
    Pranzo: [alimento('Riso', 365, 80, 7, 0.7), alimento('Petto di pollo', 106, 0, 24, 1.1), alimento('Olio EVO', 884, 0, 0, 100), alimento('Mozzarella', 280, 3, 28, 17)],
    Cena: [alimento('Pasta', 371, 75, 13, 1.5), alimento('Merluzzo', 82, 0, 18, 0.7), alimento('Olio EVO', 884, 0, 0, 100), alimento('Mozzarella', 280, 3, 28, 17)],
  }, target);
  inBanda(generati, target, 'grassi alti');
  const oli = generati.filter((a) => a.nome === 'Olio EVO').map((a) => a.grammi);
  assert.ok(Math.abs(oli[0] - oli[1]) <= 5, `olio non ripartito in proporzione: ${oli}`);
  const carbo = ['Avena', 'Riso', 'Pasta'].map((nome) => trova(generati, nome).grammi);
  assert.ok(Math.max(...carbo) - Math.min(...carbo) <= 15, `carbo sbilanciati: ${carbo}`);
}

// Caso screenshot con FIX: colazione fissata intoccabile,
// riso e pollo si allargano, olio scende, macro in banda.
{
  const target = { kcal: 3070, c: 430, p: 180, g: 70 };
  const generati = generaGiornata({
    Colazione: [alimento('Colazione fissata', 730, 112, 32, 19, { fissato: true, grammiFissati: 100 })],
    Pranzo: [
      alimento('Riso basmati', 367, 82.9, 9, 1.9, { grammi: 220 }),
      alimento('Petto di pollo', 106, 0, 24, 1.1, { grammi: 400 }),
      alimento('Olio EVO', 899, 0, 0, 99.9, { grammi: 60 }),
    ],
  }, target);
  assert.equal(trova(generati, 'Colazione fissata').grammi, 100, 'FIX mai mosso');
  assert.ok(trova(generati, 'Riso basmati').grammi > 360, 'riso allargato');
  assert.ok(trova(generati, 'Petto di pollo').grammi > 430, 'pollo allargato');
  assert.ok(trova(generati, 'Olio EVO').grammi <= 48, 'olio sceso');
  inBanda(generati, target, 'screenshot FIX');
}

// Target estremo: le leve salgono quanto serve (macro in
// banda), supporto resta cappellato, grammature finite intere.
{
  const generati = generaGiornata({
    Pranzo: [alimento('Riso basmati', 367, 82.9, 9, 1.9), alimento('Petto di pollo', 106, 0, 24, 1.1), alimento('Broccoli', 34, 7, 3, 0.4), alimento('Olio EVO', 884, 0, 0, 100)],
    Cena: [alimento('Pasta', 371, 75, 13, 1.5), alimento('Tacchino', 110, 0, 24, 1), alimento('Zucchine', 17, 3, 1, 0.3), alimento('Olio EVO', 884, 0, 0, 100)],
  }, { kcal: 6000, c: 900, p: 400, g: 200 });
  for (const a of generati) {
    assert.ok(Number.isInteger(a.grammi) && a.grammi <= tettoOccorrenzaAlimento(a), `${a.nome} oltre tetto: ${a.grammi}`);
  }
  const verdure = generati.filter((a) => ['Broccoli', 'Zucchine'].includes(a.nome)).reduce((t, a) => t + a.grammi, 0);
  assert.ok(verdure <= 600, `verdure aggregate oltre tetto: ${verdure}`);
  inBanda(generati, { c: 900, p: 400, g: 200 }, 'target estremo leve libere');
}

// Grassi principalmente dall'olio: con olio libero avocado,
// frutta secca e formaggio restano alla porzione ideale e
// l'olio (ripartito tra i pasti) porta il G esatto.
{
  const target = { kcal: 2800, c: 250, p: 180, g: 130 };
  const generati = generaGiornata({
    Pranzo: [alimento('Riso', 365, 80, 7, 0.7), alimento('Petto di pollo', 106, 0, 24, 1.1),
      alimento('Olio EVO', 884, 0, 0, 100), alimento('Avocado', 160, 9, 2, 15),
      alimento('Mandorle', 579, 22, 21, 50), alimento('Mozzarella', 280, 3, 28, 17)],
    Cena: [alimento('Pasta', 371, 75, 13, 1.5), alimento('Merluzzo', 82, 0, 18, 0.7),
      alimento('Olio EVO', 884, 0, 0, 100)],
  }, target);
  inBanda(generati, target, 'olio leva principale grassi');
  assert.ok(trova(generati, 'Avocado').grammi <= 100, 'avocado secondario con olio presente');
  assert.ok(trova(generati, 'Mandorle').grammi <= 25, 'frutta secca alla porzione ideale');
  assert.ok(trova(generati, 'Mozzarella').grammi <= 60, 'formaggio alla porzione ideale');
  const oli = generati.filter((a) => a.nome === 'Olio EVO').map((a) => a.grammi);
  assert.ok(Math.abs(oli[0] - oli[1]) <= 2, `olio ripartito in proporzione: ${oli}`);
  assert.ok(Math.abs(totali(generati).g - target.g) <= 0.5, 'G esatto con rifinitura olio');
}

// Grassi della fonte proteica conteggiati: stessa giornata,
// manzo grasso -> olio quasi azzerato; manzo magro -> olio sale
// a coprire la differenza. G esatto in entrambi i casi.
{
  const target = { kcal: 2765, c: 320, p: 180, g: 85 };
  const giornata = (manzo) => ({
    Pranzo: [alimento('Pane bianco', 268, 59.4, 8, 0.6), manzo, alimento('Olio EVO', 900, 0, 0, 100)],
  });
  const magro = generaGiornata(giornata(alimento('Manzo magro', 117, 0, 21.5, 3.4)), target);
  const grasso = generaGiornata(giornata(alimento('Manzo', 250, 0, 26, 15)), target);
  inBanda(magro, target, 'manzo magro olio sale');
  inBanda(grasso, target, 'manzo grasso olio scende');
  assert.ok(trova(grasso, 'Olio EVO').grammi < trova(magro, 'Olio EVO').grammi - 20,
    `olio deve scendere con proteina grassa: magro ${trova(magro, 'Olio EVO').grammi}, grasso ${trova(grasso, 'Olio EVO').grammi}`);
  assert.ok(Math.abs(totali(magro).g - target.g) <= 0.5 && Math.abs(totali(grasso).g - target.g) <= 0.5,
    'G esatto magro/grasso');
}

// FIX decimale esatto anche con la nuova regola.
{
  const perPasto = giornataCompleta();
  const olio = perPasto.Cena.find((a) => a.nome === 'Olio EVO');
  olio.grammi = 13.5;
  olio.fissato = true;
  olio.grammiFissati = 13.5;
  const generati = generaGiornata(perPasto, { kcal: 3070, c: 430, p: 180, g: 70 });
  assert.equal(trova(generati, 'Olio EVO', 'Cena').grammi, 13.5);
}

// MANUALE invariato: la generazione parte solo da AUTOMATICO e
// l'avviso si azzera tornando MANUALE.
{
  const componente = readFileSync(new URL('../components/GeneratoreUnico.js', import.meta.url), 'utf8');
  assert.ok(componente.includes('generaGiornataConAvvisi(perPasto, targetRef.current)'), 'avvisi collegati');
  assert.ok(componente.includes("if (modalitaRef.current !== 'automatico') return;"), 'MANUALE non genera');
  assert.ok(componente.includes("setAvvisoGeneratore('');"), 'avviso azzerato in MANUALE');
  assert.ok(componente.includes('setAvvisoGeneratore(risultato.avvisi.join'), 'avviso mostrato dopo generazione');
}

console.log('test-generatore-macro-proporzionale: ok');
