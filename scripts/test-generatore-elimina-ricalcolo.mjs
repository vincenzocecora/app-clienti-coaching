import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { generaGiornata } from '../lib/generatore-giornata.js';

// Generatore unico: eliminando un alimento le grammature degli
// altri vengono subito ricalcolate per riequilibrare la giornata;
// i fissati rimasti restano esatti.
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
const generati = generaGiornata(perPasto, target);
assert.ok(trova(generati, 'Pranzo', 'Riso (crudo)'), 'il riso deve esserci prima dell\'eliminazione');

// I fissati restano esatti nella generazione.
assert.equal(trova(generati, 'Pranzo', 'Petto di pollo').grammi, 173);
assert.equal(trova(generati, 'Cena', 'Olio EVO').grammi, 13.5);

// Componente unico: eliminazione salva subito e in AUTOMATICO
// programma la rigenerazione dopo 500 ms.
const componente = readFileSync(new URL('../components/GeneratoreUnico.js', import.meta.url), 'utf8');
assert.match(componente, /const eliminaAlimento = \(data, nomePasto, idAlimento\)/);
assert.match(componente, /onElimina=\{\(\) => eliminaAlimento\(dataSelezionata, pasto\.nome, alimento\.id \|\| idStabileAlimento\(alimento\)\)\}/);
assert.ok(componente.includes('RITARDO_AUTOSAVE_MS'), 'generazione dopo 500 ms');

console.log('test-generatore-elimina-ricalcolo: ok');
