import assert from 'node:assert/strict';
import { generaGiornata, limitiAlimento } from '../lib/generatore-giornata.js';
import { convertiPastiGeneratore } from '../lib/giornate-salvate.js';

// Generatore: alimento sbloccato dal fissaggio varia nel ricalcolo
// insieme agli altri non fissati; gli altri fissati restano esatti.
const alimento = (nome, kcal, c, p, g, extra = {}) => ({ nome, kcal, c, p, g, ...extra });
const target = { kcal: 3070, c: 430, p: 180, g: 70 };
const base = () => ({
  Colazione: [
    alimento('Avena', 389, 66, 17, 7),
    alimento('Yogurt greco 0%', 59, 3.6, 10, 0.4),
    alimento('Banana', 89, 23, 1.1, 0.3),
  ],
  Spuntino: [alimento('Proteine in polvere', 380, 8, 75, 6)],
  Pranzo: [
    alimento('Riso (crudo)', 365, 80, 7, 0.7),
    alimento('Petto di pollo', 106, 0, 24, 1.1),
    alimento('Olio EVO', 884, 0, 0, 100),
    alimento('Verdure miste', 25, 5, 1.5, 0.2),
  ],
  Cena: [
    alimento('Pasta (cruda)', 371, 75, 13, 1.5),
    alimento('Merluzzo', 82, 0, 18, 0.7),
    alimento('Olio EVO', 884, 0, 0, 100),
    alimento('Verdure miste', 25, 5, 1.5, 0.2),
  ],
});
const trova = (generati, pasto, nome) => generati.find((a) => a.pasto === pasto && a.nome === nome);
const fissa = (perPasto, pasto, nome, grammi) => {
  const a = perPasto[pasto].find((x) => x.nome === nome);
  a.grammi = grammi;
  a.fissato = true;
  a.grammiFissati = grammi;
};
const sblocca = (perPasto, pasto, nome) => {
  const a = perPasto[pasto].find((x) => x.nome === nome);
  a.fissato = false;
  a.grammiFissati = null;
  a.grammi = limitiAlimento(a).preferito;
};
const totali = (generati) => generati.reduce((t, a) => ({
  kcal: t.kcal + a.kcal * a.grammi / 100,
  c: t.c + a.c * a.grammi / 100,
  p: t.p + a.p * a.grammi / 100,
  g: t.g + a.g * a.grammi / 100,
}), { kcal: 0, c: 0, p: 0, g: 0 });

// Riso fissato basso (30g) + pollo e olio fissati esatti (anche
// decimali): allo sblocco il riso varia e torna verso il target,
// pollo 173g e olio 13,5g restano esatti al grammo inserito.
{
  const perPasto = base();
  fissa(perPasto, 'Pranzo', 'Riso (crudo)', 30);
  fissa(perPasto, 'Pranzo', 'Petto di pollo', 173);
  fissa(perPasto, 'Cena', 'Olio EVO', 13.5);
  const fissati = generaGiornata(perPasto, target);
  assert.equal(trova(fissati, 'Pranzo', 'Riso (crudo)').grammi, 30);
  assert.equal(trova(fissati, 'Pranzo', 'Petto di pollo').grammi, 173);
  assert.equal(trova(fissati, 'Cena', 'Olio EVO').grammi, 13.5);
  assert.equal(trova(fissati, 'Cena', 'Olio EVO').grammiFissati, 13.5);

  // Sblocco come in app: il risultato precedente rientra nel calcolo.
  const rientro = {};
  for (const pasto of Object.keys(perPasto)) rientro[pasto] = fissati.filter((a) => a.pasto === pasto);
  sblocca(rientro, 'Pranzo', 'Riso (crudo)');
  const sbloccati = generaGiornata(rientro, target);
  const riso = trova(sbloccati, 'Pranzo', 'Riso (crudo)');
  assert.equal(riso.fissato, false);
  assert.equal(riso.grammiFissati, null);
  assert.notEqual(riso.grammi, 30, 'il riso sbloccato deve variare nel ricalcolo');
  assert.ok(riso.grammi > 100, `riso sbloccato atteso verso il target, ottenuto ${riso.grammi}g`);
  assert.equal(trova(sbloccati, 'Pranzo', 'Petto di pollo').grammi, 173);
  assert.equal(trova(sbloccati, 'Cena', 'Olio EVO').grammi, 13.5);
  const t = totali(sbloccati);
  assert.ok(Math.abs(t.c - target.c) <= 5 && Math.abs(t.p - target.p) <= 5 && Math.abs(t.g - target.g) <= 5,
    `totali fuori target: ${JSON.stringify(t)}`);
}

// Riso fissato alto (220g): allo sblocco scende, merluzzo fissato
// esatto resta 187g anche al secondo ricalcolo consecutivo.
{
  const perPasto = base();
  fissa(perPasto, 'Pranzo', 'Riso (crudo)', 220);
  fissa(perPasto, 'Cena', 'Merluzzo', 187);
  const fissati = generaGiornata(perPasto, target);
  const rientro = {};
  for (const pasto of Object.keys(perPasto)) rientro[pasto] = fissati.filter((a) => a.pasto === pasto);
  sblocca(rientro, 'Pranzo', 'Riso (crudo)');
  const sbloccati = generaGiornata(rientro, target);
  assert.ok(trova(sbloccati, 'Pranzo', 'Riso (crudo)').grammi < 220);
  assert.equal(trova(sbloccati, 'Cena', 'Merluzzo').grammi, 187);
  const rientro2 = {};
  for (const pasto of Object.keys(perPasto)) rientro2[pasto] = sbloccati.filter((a) => a.pasto === pasto);
  const ancora = generaGiornata(rientro2, target);
  assert.equal(trova(ancora, 'Cena', 'Merluzzo').grammi, 187);
  assert.equal(trova(ancora, 'Cena', 'Merluzzo').grammiFissati, 187);
}

// Fissato sotto 1g: resta esatto (0,5g), non viene alzato a 1g.
{
  const perPasto = base();
  fissa(perPasto, 'Pranzo', 'Olio EVO', 0.5);
  const generati = generaGiornata(perPasto, target);
  assert.equal(trova(generati, 'Pranzo', 'Olio EVO').grammi, 0.5);
}


// Fissato a 0g: resta 0g fissato a ogni rigenerazione, non
// rinasce con una grammatura libera.
{
  const perPasto = base();
  fissa(perPasto, 'Pranzo', 'Olio EVO', 0);
  const generati = generaGiornata(perPasto, target);
  const olio = trova(generati, 'Pranzo', 'Olio EVO');
  assert.equal(olio.grammi, 0);
  assert.equal(olio.fissato, true);
  assert.equal(olio.grammiFissati, 0);
  const rientro = {};
  for (const pasto of Object.keys(perPasto)) rientro[pasto] = generati.filter((a) => a.pasto === pasto);
  const rigenerati = generaGiornata(rientro, target);
  assert.equal(trova(rigenerati, 'Pranzo', 'Olio EVO').grammi, 0);
  assert.equal(trova(rigenerati, 'Pranzo', 'Olio EVO').fissato, true);
  assert.equal(trova(rigenerati, 'Pranzo', 'Olio EVO').grammiFissati, 0);
}

// MOD giornata salvata e TRASFERISCI dalla Calcolatrice passano
// entrambi da convertiPastiGeneratore: tutto libero, anche 0g non
// è fissato e rigenerando può ricevere grammatura.
{
  const giornata = {
    riga: 'ON',
    pasti: [
      { pasto: 'Pranzo', alimenti: [
        alimento('Riso (crudo)', 365, 80, 7, 0.7, { grammi: 120 }),
        alimento('Petto di pollo', 106, 0, 24, 1.1, { grammi: 180 }),
        alimento('Olio EVO', 884, 0, 0, 100, { grammi: 0 }),
      ] },
      { pasto: 'Cena', alimenti: [
        alimento('Pasta (cruda)', 371, 75, 13, 1.5, { grammi: 100 }),
        alimento('Merluzzo', 82, 0, 18, 0.7, { grammi: 200 }),
      ] },
    ],
  };
  const { generati } = convertiPastiGeneratore(giornata);
  const olio = trova(generati, 'Pranzo', 'Olio EVO');
  assert.equal(olio.grammi, 0);
  assert.equal(olio.fissato, false);
  assert.equal(olio.grammiFissati, null);
  assert.ok(generati.every((a) => a.fissato === false && a.grammiFissati === null), 'riporto tutto libero');
  const perPasto = { Colazione: [], Spuntino: [], Pranzo: [], Cena: [] };
  generati.forEach((a) => perPasto[a.pasto].push(a));
  const rigenerati = generaGiornata(perPasto, target);
  assert.equal(trova(rigenerati, 'Pranzo', 'Olio EVO').fissato, false);
  assert.equal(trova(rigenerati, 'Pranzo', 'Olio EVO').grammiFissati, null);
}

console.log('test-generatore-fissati: ok');
