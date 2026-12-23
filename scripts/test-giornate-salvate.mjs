import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import {
  convertiPastiDiario,
  convertiPastiGeneratore,
  formattaGrammiEsatti,
  giornataPerDiario,
  giornataRinominata,
  idStabileAlimento,
  nomePastoMostrato,
  normalizzaGiornataSalvata,
  normalizzaPastiDiario,
  unisciAlimentiDuplicati,
} from '../lib/giornate-salvate.js';
import { calcolaReport } from '../lib/nutrienti.js';
import {
  aggiornaElencoAlimenti,
  creaAlimentoPersonalizzato,
  risolutoreAlimenti,
  unisciDatabaseAlimenti,
} from '../lib/alimenti.js';

const avena = { nome: 'Avena', kcal: 367, c: 66.8, p: 8, g: 7.5, fibre: 8.3, fonte: 'CREA' };
const pollo = { nome: 'Petto di pollo', kcal: 106, c: 0, p: 24, g: 1.1 };
const risolvi = risolutoreAlimenti([avena, pollo]);

// Schema unico: snapshot completo, grammi esatti con decimali,
// pasti canonici in ordine COLAZIONE/PRANZO/CENA/SPUNTINO, vuoti
// nascosti (rimossi), target conservato, totali ricalcolati.
const giornata = normalizzaGiornataSalvata({
  riga: 'ON',
  target: { kcal: 2000, c: 200, p: 150, g: 67 },
  pasti: [
    { pasto: 'Cena', alimenti: [{ ...pollo, grammi: '150,5' }] },
    { pasto: 'colazione', alimenti: [{ ...avena, grammi: 50 }] },
    { pasto: 'Spuntino', alimenti: [] },
  ],
}, risolvi);
assert.equal(giornata.versione, 1);
assert.deepEqual(giornata.pasti.map((p) => p.pasto), ['COLAZIONE', 'CENA']);
assert.equal(giornata.pasti[1].alimenti[0].grammi, 150.5);
assert.equal(giornata.pasti[0].alimenti[0].fibre, 8.3);
assert.equal(giornata.pasti[0].alimenti[0].fonte, 'CREA');
assert.ok(giornata.pasti[0].alimenti[0].id);
assert.deepEqual(giornata.target, { kcal: 2000, c: 200, p: 150, g: 67 });
assert.equal(Math.round(giornata.totali.p), Math.round(8 * 0.5 + 24 * 1.505));
// Titolo e riga macro separati: senza titolo (giornate vecchie o
// appena salvate) il titolo nasce uguale alla riga.
assert.equal(giornata.titolo, 'ON');
assert.equal(giornata.riga, 'ON');

// Rinomina: cambia solo il titolo, la giornata resta collegata
// alla riga macro per MOD Generatore/Calcolatrice e diario.
const rinominata = normalizzaGiornataSalvata(
  giornataRinominata(giornata, '  Petto e riso  '),
  risolvi,
);
assert.equal(rinominata.titolo, 'Petto e riso');
assert.equal(rinominata.riga, 'ON');
assert.equal(giornataPerDiario(rinominata, risolvi).rigaNome, 'ON');
assert.equal(convertiPastiGeneratore(rinominata, risolvi).giornata.riga, 'ON');
assert.equal(convertiPastiGeneratore(rinominata, risolvi).giornata.titolo, 'Petto e riso');
// Rinomina di una giornata vecchia con la sola riga, e titolo
// svuotato: la riga macro non si perde mai.
const vecchiaRinominata = giornataRinominata({ riga: 'OFF', pasti: [] }, 'Riposo');
assert.equal(vecchiaRinominata.titolo, 'Riposo');
assert.equal(vecchiaRinominata.riga, 'OFF');
const titoloVuoto = normalizzaGiornataSalvata(giornataRinominata(rinominata, ''), risolvi);
assert.equal(titoloVuoto.titolo, '');
assert.equal(titoloVuoto.riga, 'ON');
assert.equal(formattaGrammiEsatti(150.5), '150,5');
assert.equal(formattaGrammiEsatti(150), '150');
assert.equal(nomePastoMostrato('SPUNTINO EXTRA ++'), 'Spuntino Extra ++');

// Vecchia giornata Generatore (solo nome+grammi): snapshot
// completato dal database, grammi intatti.
const vecchia = normalizzaGiornataSalvata({
  riga: 'OFF',
  target: null,
  pasti: [{ pasto: 'Pranzo', alimenti: [{ nome: 'Petto di pollo', grammi: 200 }] }],
  totali: { kcal: 999, c: 9, p: 9, g: 9 },
}, risolvi);
assert.equal(vecchia.pasti[0].alimenti[0].kcal, 106);
assert.equal(vecchia.totali.kcal, 212);
assert.equal(vecchia.target, null);

// Alimento non risolvibile: valori non inventati, totali salvati
// conservati.
const ignota = normalizzaGiornataSalvata({
  riga: 'X',
  pasti: [{ pasto: 'Cena', alimenti: [{ nome: 'Alimento sparito', grammi: 100 }] }],
  totali: { kcal: 300, c: 30, p: 20, g: 10 },
}, risolvi);
assert.equal(ignota.pasti[0].alimenti[0].kcal, undefined);
assert.equal(ignota.totali.kcal, 300);

// Duplicati stesso alimento+pasto con stesso snapshot: una voce,
// grammi sommati esatti. Valori diversi: voci separate, id diversi
// e stabili tra normalizzazioni.
const duplicati = normalizzaGiornataSalvata({
  riga: 'ON',
  pasti: [{
    pasto: 'COLAZIONE',
    alimenti: [
      { ...avena, grammi: 30 },
      { ...avena, grammi: '20,5' },
      { ...avena, kcal: 389, c: 66, p: 17, g: 7, grammi: 10 },
    ],
  }],
}, risolvi);
assert.equal(duplicati.pasti[0].alimenti.length, 2);
assert.equal(duplicati.pasti[0].alimenti[0].grammi, 50.5);
assert.notEqual(duplicati.pasti[0].alimenti[0].id, duplicati.pasti[0].alimenti[1].id);
assert.equal(idStabileAlimento({ ...avena, grammi: 999 }), duplicati.pasti[0].alimenti[0].id);

// Unione piatta con gruppo pasto (generati Generatore): stesso
// alimento in pasti diversi non si fonde.
const piatti = unisciAlimentiDuplicati([
  { ...avena, pasto: 'Colazione', grammi: 30 },
  { ...avena, pasto: 'Spuntino', grammi: 20 },
  { ...avena, pasto: 'Colazione', grammi: 10, fissato: true },
], (a) => a.pasto);
assert.equal(piatti.length, 2);
assert.equal(piatti[0].grammi, 40);
assert.equal(piatti[0].fissato, false, 'duplicato libero+fissato resta libero');
assert.equal(piatti[0].grammiFissati, null);

// Diario: 4 pasti base sempre presenti + extra conservato con
// snapshot e grammi esatti (prima lo SPUNTINO EXTRA si perdeva).
const diario = giornataPerDiario({
  riga: 'ON',
  pasti: [
    { pasto: 'COLAZIONE', alimenti: [{ ...avena, grammi: 50 }] },
    { pasto: 'SPUNTINO EXTRA', alimenti: [{ ...pollo, grammi: 100 }] },
  ],
}, risolvi);
assert.deepEqual(diario.pasti.map((p) => p.nome), ['COLAZIONE', 'PRANZO', 'CENA', 'SPUNTINO', 'SPUNTINO EXTRA +']);
assert.equal(diario.rigaNome, 'ON');
assert.equal(diario.pasti[4].alimenti[0].p, 24);

// Pasti diario Calcolatrice: duplicati uniti, vuoti mantenuti,
// grammi in digitazione conservati così come scritti.
const pastiDiario = normalizzaPastiDiario([
  { nome: 'COLAZIONE', alimenti: [{ ...avena, grammi: 30 }, { ...avena, grammi: 20 }] },
  { nome: 'PRANZO', alimenti: [{ ...pollo, grammi: '' }] },
], risolvi);
assert.equal(pastiDiario[0].alimenti.length, 1);
assert.equal(pastiDiario[0].alimenti[0].grammi, 50);
assert.equal(pastiDiario[1].alimenti[0].grammi, '');
const senzaUnione = normalizzaPastiDiario([
  { nome: 'COLAZIONE', alimenti: [{ ...avena, grammi: 30 }, { ...avena, grammi: 20 }] },
], risolvi, { unisciDuplicati: false });
assert.equal(senzaUnione[0].alimenti.length, 2);

// Più SPUNTINO EXTRA stessa giornata: occorrenze separate nel
// diario (anche vuote), nella giornata salvata, nel ritorno al
// diario storico e in MOD Calcolatrice; alimenti e totali propri,
// eliminazione di uno senza toccare gli altri.
const pastiMultiExtra = normalizzaPastiDiario([
  { nome: 'COLAZIONE', alimenti: [{ ...avena, grammi: 50 }] },
  { nome: 'SPUNTINO', alimenti: [{ ...avena, grammi: 10 }] },
  { nome: 'SPUNTINO EXTRA', alimenti: [{ ...pollo, grammi: 100 }] },
  { nome: 'SPUNTINO EXTRA', alimenti: [] },
  { nome: 'SPUNTINO EXTRA', alimenti: [{ ...avena, grammi: 20 }, { ...avena, grammi: 10 }] },
], risolvi);
assert.deepEqual(
  pastiMultiExtra.map((p) => p.nome),
  ['COLAZIONE', 'SPUNTINO', 'SPUNTINO EXTRA +', 'SPUNTINO EXTRA ++', 'SPUNTINO EXTRA +++'],
);
assert.equal(pastiMultiExtra[2].alimenti[0].nome, 'Petto di pollo');
assert.equal(pastiMultiExtra[3].alimenti.length, 0, 'extra vuoto conservato nel diario');
assert.equal(pastiMultiExtra[4].alimenti.length, 1, 'duplicati uniti solo dentro lo stesso extra');
assert.equal(pastiMultiExtra[4].alimenti[0].grammi, 30);
const senzaSecondoExtra = normalizzaPastiDiario(
  pastiMultiExtra.filter((_, i) => i !== 3),
  risolvi,
);
assert.deepEqual(senzaSecondoExtra.map((p) => p.nome), ['COLAZIONE', 'SPUNTINO', 'SPUNTINO EXTRA +', 'SPUNTINO EXTRA ++'], 'eliminato ++ vuoto, +++ scala a ++ senza doppioni/buchi');
assert.equal(senzaSecondoExtra[3].alimenti[0].grammi, 30, 'eliminato un extra, gli altri restano intatti');

const giornataMultiExtra = normalizzaGiornataSalvata({
  riga: 'ON',
  pasti: pastiMultiExtra.map((p) => ({ pasto: p.nome, alimenti: p.alimenti })),
}, risolvi);
assert.deepEqual(
  giornataMultiExtra.pasti.map((p) => p.pasto),
  ['COLAZIONE', 'SPUNTINO', 'SPUNTINO EXTRA +', 'SPUNTINO EXTRA ++'],
  'giornata salvata: extra pieni separati, extra vuoto nascosto come gli altri vuoti',
);
assert.equal(Math.round(giornataMultiExtra.totali.kcal), Math.round(367 * 0.9 + 106));
const diarioMultiExtra = giornataPerDiario(giornataMultiExtra, risolvi);
assert.deepEqual(
  diarioMultiExtra.pasti.map((p) => p.nome),
  ['COLAZIONE', 'PRANZO', 'CENA', 'SPUNTINO', 'SPUNTINO EXTRA +', 'SPUNTINO EXTRA ++'],
);
assert.equal(convertiPastiDiario(giornataMultiExtra, risolvi)
  .filter((p) => p.nome.startsWith('SPUNTINO EXTRA')).length, 2);
// Report giornata: tutti gli extra entrano nel totale.
const reportMultiExtra = calcolaReport(
  pastiMultiExtra.flatMap((p) => p.alimenti),
  (nome) => [avena, pollo].find((a) => a.nome === nome),
);
assert.equal(Math.round(reportMultiExtra.kcal), Math.round(367 * 0.9 + 106));
// Trasferimento Generatore: tutti gli extra confluiscono in
// Spuntino esistente, duplicati uniti, tutto libero.
const generatoreMultiExtra = convertiPastiGeneratore(giornataMultiExtra, risolvi);
assert.deepEqual(generatoreMultiExtra.scelti.Spuntino.sort(), ['Avena', 'Petto di pollo']);
assert.equal(generatoreMultiExtra.generati.find((a) => a.pasto === 'Spuntino' && a.nome === 'Avena').grammi, 40);
assert.equal(generatoreMultiExtra.generati.find((a) => a.pasto === 'Spuntino' && a.nome === 'Petto di pollo').grammi, 100);
assert.ok(generatoreMultiExtra.generati.every((a) => a.fissato === false && a.grammiFissati === null));

// MOD Generatore: extra in Spuntino, tutto libero, grammi riportati,
// duplicati creati dalla fusione uniti, selezione coerente.
const perGeneratore = convertiPastiGeneratore({
  riga: 'ON',
  pasti: [
    { pasto: 'SPUNTINO', alimenti: [{ ...avena, grammi: 30 }] },
    { pasto: 'SPUNTINO EXTRA', alimenti: [{ ...avena, grammi: 20 }] },
    { pasto: 'CENA', alimenti: [{ ...pollo, grammi: '180,5' }] },
  ],
}, risolvi);
assert.deepEqual(perGeneratore.scelti.Spuntino, ['Avena']);
assert.equal(perGeneratore.generati.find((a) => a.pasto === 'Spuntino').grammi, 50);
const polloGenerato = perGeneratore.generati.find((a) => a.pasto === 'Cena');
assert.equal(polloGenerato.grammi, 180.5);
assert.equal(polloGenerato.fissato, false);
assert.equal(polloGenerato.grammiFissati, null);
assert.ok(perGeneratore.generati.every((a) => a.fissato === false && a.grammiFissati === null));

// MOD Calcolatrice: snapshot salvato vince sul database corrente.
const perCalcolatrice = convertiPastiDiario({
  riga: 'ON',
  pasti: [{ pasto: 'COLAZIONE', alimenti: [{ ...avena, kcal: 111, grammi: 50 }] }],
}, risolvi);
assert.equal(perCalcolatrice[0].alimenti[0].kcal, 111);

// Helper alimenti condivisi: database unito senza doppioni,
// elenco personalizzati/temporanei sostituito per nome, alimento
// creato con kcal automatiche.
const database = unisciDatabaseAlimenti([{ nome: 'Avena', kcal: 1, c: 1, p: 1, g: 1 }], []);
assert.equal(database.filter((a) => a.nome === 'Avena').length, 1);
assert.equal(database.find((a) => a.nome === 'Avena').kcal, 1);
const elenco = aggiornaElencoAlimenti([{ nome: 'Skyr', kcal: 63 }], { nome: 'skyr', kcal: 70 });
assert.deepEqual(elenco, [{ nome: 'skyr', kcal: 70 }]);
const creato = creaAlimentoPersonalizzato({ nome: 'Test', c: '10', p: '20', g: '5' });
assert.equal(creato.kcal, 165);
assert.equal(creato.c, 10);

// Componente Calcolatrice: + Aggiungi pasto aggiunge sempre un
// nuovo SPUNTINO EXTRA (nessun controllo di unicità), ogni extra
// ha la sua × per indice e l'eliminazione riallinea gli stati.
const calcolatrice = readFileSync(new URL('../components/GeneratoreUnico.js', import.meta.url), 'utf8');
assert.ok(calcolatrice.includes('nome: nomeSpuntinoExtra(quantiExtra)'));
assert.ok(calcolatrice.includes('eSpuntinoExtra(pasto.nome)'));
assert.ok(calcolatrice.includes('onElimina={() => { setConfermaEliminaPasto(null); eliminaPasto(indicePasto); }}'));
assert.ok(calcolatrice.includes('setRicerca(riallinea(ricerca));'));
assert.ok(!calcolatrice.includes('setGrammi'), 'nessun campo grammi ricerca da riallineare');
const giornateSalvate = readFileSync(new URL('../components/GiornateSalvate.js', import.meta.url), 'utf8');
assert.ok(giornateSalvate.includes('key={`${pasto.pasto}-${indicePasto}`}'), 'chiavi React distinte per extra omonimi');
// Tasto salva su data: floppy e scritto salva sotto al posto del
// calendario DATA eliminato, unico tocco; vecchia voce OGGI eliminata.
assert.ok(giornateSalvate.includes('function TastoSalvaData({ onClick })'), 'tasto unico salva su data');
assert.ok(!giornateSalvate.includes('>DATA</text>') && giornateSalvate.includes('>salva</span>'), 'calendario DATA eliminato, salva sotto il floppy');
assert.ok(!giornateSalvate.includes("'OGGI'") && !giornateSalvate.includes('IconaDiario'), 'vecchia voce OGGI eliminata');

console.log('test-giornate-salvate: OK');
