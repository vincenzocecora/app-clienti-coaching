import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { generaGiornata, eliminaAlimentoGenerato } from '../lib/generatore-giornata.js';

// Generatore, giornata già generata: eliminando un alimento dalla
// lista generata scompare anche dalla selezione in alto e le
// grammature degli altri vengono subito ricalcolate per
// riequilibrare la giornata; i fissati rimasti restano esatti.
const alimento = (nome, kcal, c, p, g, extra = {}) => ({ nome, kcal, c, p, g, ...extra });
const target = { kcal: 3070, c: 430, p: 180, g: 70 };
const perPasto = {
  Colazione: [
    alimento('Avena', 389, 66, 17, 7),
    alimento('Yogurt greco 0%', 59, 3.6, 10, 0.4),
    alimento('Banana', 89, 23, 1.1, 0.3),
  ],
  Spuntino: [alimento('Proteine in polvere', 380, 8, 75, 6)],
  Pranzo: [
    alimento('Riso (crudo)', 365, 80, 7, 0.7),
    alimento('Petto di pollo', 106, 0, 24, 1.1, { grammi: 173, fissato: true, grammiFissati: 173 }),
    alimento('Olio EVO', 884, 0, 0, 100),
    alimento('Verdure miste', 25, 5, 1.5, 0.2),
  ],
  Cena: [
    alimento('Pasta (cruda)', 371, 75, 13, 1.5),
    alimento('Merluzzo', 82, 0, 18, 0.7),
    alimento('Olio EVO', 884, 0, 0, 100, { grammi: 13.5, fissato: true, grammiFissati: 13.5 }),
    alimento('Verdure miste', 25, 5, 1.5, 0.2),
  ],
};
const trova = (generati, pasto, nome) => generati.find((a) => a.pasto === pasto && a.nome === nome);
const totaliDi = (generati) => generati.reduce((t, a) => ({
  kcal: t.kcal + a.kcal * a.grammi / 100,
  c: t.c + a.c * a.grammi / 100,
  p: t.p + a.p * a.grammi / 100,
  g: t.g + a.g * a.grammi / 100,
}), { kcal: 0, c: 0, p: 0, g: 0 });
const scarto = (t) => Math.abs(t.kcal - target.kcal) + 4 * (Math.abs(t.c - target.c) + Math.abs(t.p - target.p)) + 9 * Math.abs(t.g - target.g);

const generati = generaGiornata(perPasto, target);
assert.ok(trova(generati, 'Pranzo', 'Riso (crudo)'), 'il riso deve esserci prima dell\'eliminazione');

// Eliminazione del riso dalla lista generata: via dal risultato e
// ricalcolo immediato degli altri (non solo totali sugli stessi grammi).
const dopo = eliminaAlimentoGenerato(generati, 'Pranzo', 'Riso (crudo)', target);
assert.ok(dopo, 'con altri alimenti rimasti il risultato non deve sparire');
assert.equal(trova(dopo.generati, 'Pranzo', 'Riso (crudo)'), undefined, 'il riso eliminato non deve restare nella lista generata');
assert.equal(dopo.generati.length, generati.length - 1);

const soloFiltrati = generati.filter((a) => !(a.pasto === 'Pranzo' && a.nome === 'Riso (crudo)'));
const grammiCambiati = dopo.generati.filter((a) => {
  const prima = trova(soloFiltrati, a.pasto, a.nome);
  return prima && prima.grammi !== a.grammi;
});
assert.ok(grammiCambiati.length > 0, 'almeno una grammatura rimasta deve cambiare nel ricalcolo');
assert.ok(scarto(dopo.totali) < scarto(totaliDi(soloFiltrati)),
  `il ricalcolo deve riequilibrare verso il target: ${JSON.stringify(dopo.totali)}`);
assert.deepEqual(
  Object.fromEntries(Object.entries(dopo.totali).map(([k, v]) => [k, Math.round(v * 1000)])),
  Object.fromEntries(Object.entries(totaliDi(dopo.generati)).map(([k, v]) => [k, Math.round(v * 1000)])),
  'i totali devono corrispondere alle grammature ricalcolate',
);

// I fissati rimasti non si muovono nel ricalcolo.
assert.equal(trova(dopo.generati, 'Pranzo', 'Petto di pollo').grammi, 173);
assert.equal(trova(dopo.generati, 'Pranzo', 'Petto di pollo').grammiFissati, 173);
assert.equal(trova(dopo.generati, 'Cena', 'Olio EVO').grammi, 13.5);
assert.equal(trova(dopo.generati, 'Cena', 'Olio EVO').grammiFissati, 13.5);

// Eliminando l'ultimo alimento rimasto, il risultato si azzera.
const ultimo = [{ ...alimento('Riso (crudo)', 365, 80, 7, 0.7), pasto: 'Pranzo', grammi: 100, fissato: false, grammiFissati: null }];
assert.equal(eliminaAlimentoGenerato(ultimo, 'Pranzo', 'Riso (crudo)', target), null);

// Componente: selezione in alto e lista generata usano lo stesso
// percorso di eliminazione con ricalcolo immediato.
const componente = readFileSync(new URL('../components/GeneratoreAlimentare.js', import.meta.url), 'utf8');
assert.match(componente, /eliminaAlimentoGenerato\(risultato\.generati, pasto, nome, target\)/);
assert.match(componente, /\[pasto\]: scelti\[pasto\]\.filter\(\(n\) => n !== nome\)/);
assert.match(componente, /const rimuoviGenerato = \(pasto, nome\) => rimuovi\(pasto, nome\);/);
assert.match(componente, /onElimina=\{\(\) => rimuoviGenerato\(pasto, a\.nome\)\}/);
assert.match(componente, /onElimina=\{\(\) => rimuovi\(pasto, nome\)\}/);

console.log('test-generatore-elimina-ricalcolo: ok');
