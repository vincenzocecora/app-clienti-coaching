import assert from 'node:assert/strict';
import { generaGiornata, limitiAlimento, tettoSicurezzaAlimento } from '../lib/generatore-giornata.js';

// Limiti superabili solo quando serve (2026-12-27): prima prova
// con limiti normali; seconda prova allargata solo se scarto
// rilevante, solo alimenti base, tetti di sicurezza finiti,
// categorie protette mai superabili.
const alimento = (nome, kcal, c, p, g, extra = {}) => ({ nome, kcal, c, p, g, grammi: 100, ...extra });
const totali = (generati) => generati.reduce((t, a) => ({
  kcal: t.kcal + a.kcal * a.grammi / 100,
  c: t.c + a.c * a.grammi / 100,
  p: t.p + a.p * a.grammi / 100,
  g: t.g + a.g * a.grammi / 100,
}), { kcal: 0, c: 0, p: 0, g: 0 });
const trova = (generati, nome) => generati.find((a) => a.nome === nome);

// Tetti di sicurezza: base allargabili, protetti = limite normale.
assert.equal(tettoSicurezzaAlimento(alimento('Riso basmati', 367, 82.9, 9, 1.9)), 440);
assert.equal(tettoSicurezzaAlimento(alimento('Petto di pollo', 106, 0, 24, 1.1)), 700);
assert.equal(tettoSicurezzaAlimento(alimento('Pane', 265, 49, 9, 3)), 350);
assert.equal(tettoSicurezzaAlimento(alimento('Patate', 77, 17, 2, 0)), 900);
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
  ['Barretta proteica', 350, 40, 30, 10],
  ['Tonno', 130, 0, 25, 4],
  ['Succo di frutta', 45, 11, 0, 0],
  ['Olio EVO', 899, 0, 0, 99.9],
]) {
  const a = alimento(nome, kcal, c, p, g);
  assert.equal(tettoSicurezzaAlimento(a), limitiAlimento(a).max, `${nome} protetto mai superabile`);
}
assert.equal(tettoSicurezzaAlimento(alimento('Olio EVO', 899, 0, 0, 99.9)), 60, 'olio massimo 60 g');

// Caso screenshot: target 3070/430/180/70, colazione tutta FIX
// (K730 C112 P32 G19), cena vuota, pranzo riso/pollo/olio liberi.
// Prima: 220/400/60, totale 2501/294/148/88. Dopo: circa
// 386/476/41, totale circa 3020/432/181/73.
{
  const generati = generaGiornata({
    Colazione: [alimento('Colazione fissata', 730, 112, 32, 19, { fissato: true, grammiFissati: 100 })],
    Pranzo: [
      alimento('Riso basmati', 367, 82.9, 9, 1.9, { grammi: 220 }),
      alimento('Petto di pollo', 106, 0, 24, 1.1, { grammi: 400 }),
      alimento('Olio EVO', 899, 0, 0, 99.9, { grammi: 60 }),
    ],
  }, { kcal: 3070, c: 430, p: 180, g: 70 });
  const riso = trova(generati, 'Riso basmati').grammi;
  const pollo = trova(generati, 'Petto di pollo').grammi;
  const olio = trova(generati, 'Olio EVO').grammi;
  assert.ok(riso > 360 && riso <= 440, `riso allargato circa 386 g, ottenuto ${riso}`);
  assert.ok(pollo > 430 && pollo <= 700, `pollo allargato circa 476 g, ottenuto ${pollo}`);
  assert.ok(olio >= 35 && olio <= 48, `olio sceso circa 41 g, ottenuto ${olio}`);
  assert.equal(trova(generati, 'Colazione fissata').grammi, 100, 'FIX mai mosso');
  const t = totali(generati);
  assert.ok(Math.abs(t.c - 430) <= 5 && Math.abs(t.p - 180) <= 6 && Math.abs(t.g - 70) <= 6,
    `totali vicini al target: ${JSON.stringify(t)}`);
  assert.ok(t.kcal > 2950 && t.kcal < 3100, `kcal vicine a 3020: ${t.kcal}`);
}

// Giornata normale equilibrata: la prova allargata non parte e
// nessun alimento supera il limite normale.
{
  const generati = generaGiornata({
    Colazione: [alimento('Avena', 389, 66, 17, 7), alimento('Yogurt greco 0%', 59, 3.6, 10, 0.4), alimento('Banana', 89, 23, 1.1, 0.3)],
    Spuntino: [alimento('Proteine in polvere', 380, 8, 75, 6)],
    Pranzo: [alimento('Riso', 365, 80, 7, 0.7), alimento('Petto di pollo', 106, 0, 24, 1.1), alimento('Olio EVO', 884, 0, 0, 100), alimento('Verdure miste', 25, 5, 1.5, 0.2)],
    Cena: [alimento('Pasta', 371, 75, 13, 1.5), alimento('Merluzzo', 82, 0, 18, 0.7), alimento('Olio EVO', 884, 0, 0, 100), alimento('Verdure miste', 25, 5, 1.5, 0.2)],
  }, { kcal: 3070, c: 430, p: 180, g: 70 });
  for (const a of generati) {
    assert.ok(a.grammi <= limitiAlimento(a).max, `${a.nome} ${a.grammi} g oltre limite normale senza necessità`);
  }
}

// Solo alimenti protetti liberi con scarto enorme: nessuno supera
// il proprio tetto anche se il target resta lontano.
{
  const generati = generaGiornata({
    Pranzo: [
      alimento('Sale', 0, 0, 0, 0),
      alimento('Miele', 304, 82, 0, 0),
      alimento('Mandorle', 579, 22, 21, 50),
      alimento('Mozzarella', 280, 3, 28, 17),
      alimento('Olio EVO', 899, 0, 0, 99.9),
    ],
  }, { kcal: 3070, c: 430, p: 180, g: 70 });
  for (const a of generati) {
    assert.ok(a.grammi <= limitiAlimento(a).max, `${a.nome} protetto oltre tetto: ${a.grammi}`);
  }
}

// Tetto di sicurezza finito: target irraggiungibile, riso e pollo
// si fermano ai tetti, mai grammature infinite.
{
  const generati = generaGiornata({
    Pranzo: [alimento('Riso basmati', 367, 82.9, 9, 1.9), alimento('Petto di pollo', 106, 0, 24, 1.1)],
  }, { kcal: 6000, c: 900, p: 400, g: 70 });
  assert.ok(trova(generati, 'Riso basmati').grammi <= 440, 'riso entro tetto sicurezza');
  assert.ok(trova(generati, 'Petto di pollo').grammi <= 700, 'pollo entro tetto sicurezza');
}

console.log('test-generatore-limiti-superabili: ok');
