import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import {
  aggiornaStoricoTargetMacro,
  diarioCanonico,
  periodoMacroPerData,
  righeTargetGiorno,
  snapshotTargetMacro,
} from '../lib/diario-condiviso.js';
import { pulisciScheda } from '../lib/scheda.js';

// Scenario Vincenzo: programmazione dal 1 dicembre con macro bassi,
// il 15 dicembre il coach li alza. Le giornate 1-14 restano sui
// macro vecchi (barre piene come compilate), dal 15 valgono i nuovi.
const bassi = [{ nome: 'ON', target: '', proteine: '150', carboidrati: '200', grassi: '50' }];
const alti = [{ nome: 'ON', target: '', proteine: '160', carboidrati: '300', grassi: '60' }];
const altissimi = [{ nome: 'ON', target: '', proteine: '170', carboidrati: '350', grassi: '65' }];

const storico = aggiornaStoricoTargetMacro({
  storico: undefined,
  righePrima: bassi,
  righeDopo: alti,
  dataProgrammazione: '2026-12-01',
  dataCambio: '2026-12-15',
});
assert.deepEqual(storico.map((v) => v.da), ['2026-12-01', '2026-12-15']);
assert.equal(storico[0].righe[0].carboidrati, '200');
assert.equal(storico[1].righe[0].carboidrati, '300');

const alimento = (nome, grammi) => ({ nome, grammi, kcal: 100, c: 10, p: 10, g: 2 });
const schedaDicembre = {
  id: 'dicembre',
  created_at: '2026-12-01T10:00:00Z',
  dati: {
    dataScheda: '2026-12-01',
    kcal: alti,
    storicoTargetMacro: storico,
    diarioAlimentare: {
      '2026-12-10': { rigaNome: 'ON', pasti: [{ nome: 'PRANZO', alimenti: [alimento('Riso (crudo)', 80)] }] },
      '2026-12-20': { rigaNome: 'ON', pasti: [{ nome: 'PRANZO', alimenti: [alimento('Riso (crudo)', 100)] }] },
    },
  },
};
assert.equal(periodoMacroPerData([schedaDicembre], '2026-12-14').righe[0].carboidrati, '200');
assert.equal(periodoMacroPerData([schedaDicembre], '2026-12-15').righe[0].carboidrati, '300');
assert.equal(periodoMacroPerData([schedaDicembre], '2026-12-30').righe[0].carboidrati, '300');
assert.equal(snapshotTargetMacro([schedaDicembre], '2026-12-10', 'ON').dataInizioTarget, '2026-12-01');
assert.equal(snapshotTargetMacro([schedaDicembre], '2026-12-20', 'ON').dataInizioTarget, '2026-12-15');

// Giornate senza snapshot: ognuna riceve il target del suo intervallo.
const canonico = diarioCanonico([schedaDicembre]);
assert.equal(canonico.diario['2026-12-10'].targetMacro.righe[0].carboidrati, '200');
assert.equal(canonico.diario['2026-12-10'].targetMacro.dataInizioTarget, '2026-12-01');
assert.equal(canonico.diario['2026-12-20'].targetMacro.righe[0].carboidrati, '300');
assert.equal(canonico.diario['2026-12-20'].targetMacro.dataInizioTarget, '2026-12-15');
assert.equal(righeTargetGiorno(canonico.diario['2026-12-10'], [schedaDicembre], '2026-12-10')[0].carboidrati, '200');

// Snapshot vecchio (senza dataInizioTarget) giusto per l'intervallo:
// conservato. Snapshot con i macro nuovi su giornata prima del
// cambio: copia sbagliata, corretta sui macro vecchi.
const giornoSnapshot = (righe) => ({
  rigaNome: 'ON',
  targetMacro: { versione: 1, schedaId: 'dicembre', dataProgrammazione: '2026-12-01', rigaNome: 'ON', righe },
  pasti: [{ nome: 'PRANZO', alimenti: [alimento('Riso (crudo)', 80)] }],
});
assert.equal(righeTargetGiorno(giornoSnapshot(bassi), [schedaDicembre], '2026-12-10')[0].carboidrati, '200');
assert.equal(righeTargetGiorno(giornoSnapshot(alti), [schedaDicembre], '2026-12-20')[0].carboidrati, '300');
assert.equal(righeTargetGiorno(giornoSnapshot(alti), [schedaDicembre], '2026-12-10')[0].carboidrati, '200');

// Secondo cambio il 20 dicembre: tre intervalli.
const storico2 = aggiornaStoricoTargetMacro({
  storico,
  righePrima: alti,
  righeDopo: altissimi,
  dataProgrammazione: '2026-12-01',
  dataCambio: '2026-12-20',
});
assert.deepEqual(storico2.map((v) => v.da), ['2026-12-01', '2026-12-15', '2026-12-20']);
const scheda2 = { ...schedaDicembre, dati: { ...schedaDicembre.dati, kcal: altissimi, storicoTargetMacro: storico2 } };
assert.equal(periodoMacroPerData([scheda2], '2026-12-19').righe[0].carboidrati, '300');
assert.equal(periodoMacroPerData([scheda2], '2026-12-21').righe[0].carboidrati, '350');

// Più modifiche lo stesso giorno: resta l'ultimo valore, base intatta.
const stessoGiorno = aggiornaStoricoTargetMacro({
  storico,
  righePrima: alti,
  righeDopo: altissimi,
  dataProgrammazione: '2026-12-01',
  dataCambio: '2026-12-15',
});
assert.deepEqual(stessoGiorno.map((v) => v.da), ['2026-12-01', '2026-12-15']);
assert.equal(stessoGiorno[1].righe[0].carboidrati, '350');

// Ritorno ai macro iniziali lo stesso giorno del cambio: storico
// eliminato, nessun doppione. Il giorno dopo invece l'intervallo
// con i macro alti è esistito davvero e resta registrato.
assert.equal(aggiornaStoricoTargetMacro({
  storico,
  righePrima: alti,
  righeDopo: bassi,
  dataProgrammazione: '2026-12-01',
  dataCambio: '2026-12-15',
}), null);
const ritorno = aggiornaStoricoTargetMacro({
  storico,
  righePrima: alti,
  righeDopo: bassi,
  dataProgrammazione: '2026-12-01',
  dataCambio: '2026-12-16',
});
assert.deepEqual(ritorno.map((v) => v.da), ['2026-12-01', '2026-12-15', '2026-12-16']);

// Nessun cambio: nessun storico. Cambio prima/all'inizio: è
// l'impostazione iniziale, nessun intervallo da proteggere.
assert.equal(aggiornaStoricoTargetMacro({
  righePrima: bassi, righeDopo: bassi, dataProgrammazione: '2026-12-01', dataCambio: '2026-12-15',
}), null);
assert.equal(aggiornaStoricoTargetMacro({
  righePrima: bassi, righeDopo: alti, dataProgrammazione: '2026-12-01', dataCambio: '2026-12-01',
}), null);

// Finestra di una settimana (regola Vincenzo 2026-12-22): cambi
// nei primi 7 giorni dalla data programmazione sono correzioni/
// prove, nessun checkpoint. Inizio 1 dicembre: fino al 7 dicembre
// incluso niente storico, dall'8 dicembre checkpoint.
assert.equal(aggiornaStoricoTargetMacro({
  righePrima: bassi, righeDopo: alti, dataProgrammazione: '2026-12-01', dataCambio: '2026-12-02',
}), null);
assert.equal(aggiornaStoricoTargetMacro({
  righePrima: bassi, righeDopo: alti, dataProgrammazione: '2026-12-01', dataCambio: '2026-12-07',
}), null);
const giornoOtto = aggiornaStoricoTargetMacro({
  righePrima: bassi, righeDopo: alti, dataProgrammazione: '2026-12-01', dataCambio: '2026-12-08',
});
assert.deepEqual(giornoOtto.map((v) => v.da), ['2026-12-01', '2026-12-08']);
assert.equal(giornoOtto[0].righe[0].carboidrati, '200');
assert.equal(giornoOtto[1].righe[0].carboidrati, '300');

// Prove nella finestra e poi cambio vero: la base del checkpoint
// è l'ultimo valore corretto nella finestra, valido da inizio
// programmazione (1-8 dicembre macro corretti, dal 9 i nuovi).
const dopoProve = aggiornaStoricoTargetMacro({
  storico: aggiornaStoricoTargetMacro({
    righePrima: bassi, righeDopo: alti, dataProgrammazione: '2026-12-01', dataCambio: '2026-12-05',
  }),
  righePrima: alti, righeDopo: altissimi, dataProgrammazione: '2026-12-01', dataCambio: '2026-12-09',
});
assert.deepEqual(dopoProve.map((v) => v.da), ['2026-12-01', '2026-12-09']);
assert.equal(dopoProve[0].righe[0].carboidrati, '300');
assert.equal(dopoProve[1].righe[0].carboidrati, '350');

// Checkpoint già registrato dentro la finestra (vecchia regola o
// data scheda spostata): un nuovo cambio nella finestra lo
// assorbe, nessuno storico resta. Se invece esiste un checkpoint
// dopo la finestra, resta e la base si aggiorna alla correzione.
assert.equal(aggiornaStoricoTargetMacro({
  storico: [{ da: '2026-12-01', righe: bassi }, { da: '2026-12-05', righe: alti }],
  righePrima: alti, righeDopo: altissimi, dataProgrammazione: '2026-12-01', dataCambio: '2026-12-06',
}), null);
const baseCorretta = aggiornaStoricoTargetMacro({
  storico,
  righePrima: alti, righeDopo: altissimi, dataProgrammazione: '2026-12-01', dataCambio: '2026-12-06',
});
assert.deepEqual(baseCorretta.map((v) => v.da), ['2026-12-01', '2026-12-15']);
assert.equal(baseCorretta[0].righe[0].carboidrati, '350');
assert.equal(baseCorretta[1].righe[0].carboidrati, '300');

// Giornata già compilata dentro la finestra con snapshot dei
// macro pre-correzione: segue la correzione (niente checkpoint
// nascosto nello snapshot). Fuori finestra senza storico lo
// snapshot resta protetto come prima.
const schedaCorretta = {
  id: 'corretta',
  created_at: '2026-12-01T10:00:00Z',
  dati: { dataScheda: '2026-12-01', kcal: alti, diarioAlimentare: {} },
};
const snapshotDi = (schedaId, righe, extra = {}) => ({
  rigaNome: 'ON',
  targetMacro: { versione: 1, schedaId, dataProgrammazione: '2026-12-01', rigaNome: 'ON', righe, ...extra },
  pasti: [{ nome: 'PRANZO', alimenti: [alimento('Riso (crudo)', 80)] }],
});
assert.equal(righeTargetGiorno(snapshotDi('corretta', bassi), [schedaCorretta], '2026-12-03')[0].carboidrati, '300');
assert.equal(righeTargetGiorno(snapshotDi('corretta', bassi), [schedaCorretta], '2026-12-07')[0].carboidrati, '300');
assert.equal(righeTargetGiorno(snapshotDi('corretta', bassi), [schedaCorretta], '2026-12-10')[0].carboidrati, '200');
// Base corretta nella finestra con checkpoint dopo: anche la
// giornata dell'intervallo base fuori finestra segue la base
// corretta, lo storico è la fonte vera dell'intervallo.
const schedaBaseCorretta = {
  ...schedaDicembre,
  dati: { ...schedaDicembre.dati, kcal: alti, storicoTargetMacro: baseCorretta },
};
assert.equal(
  righeTargetGiorno(snapshotDi('dicembre', bassi, { dataInizioTarget: '2026-12-01' }), [schedaBaseCorretta], '2026-12-10')[0].carboidrati,
  '350',
);

// Finestra a cavallo di mese/anno e febbraio bisestile: inizio
// 29 dicembre, correzione fino al 4 gennaio, checkpoint dal 5.
assert.equal(aggiornaStoricoTargetMacro({
  righePrima: bassi, righeDopo: alti, dataProgrammazione: '2026-12-29', dataCambio: '2027-01-04',
}), null);
assert.deepEqual(aggiornaStoricoTargetMacro({
  righePrima: bassi, righeDopo: alti, dataProgrammazione: '2026-12-29', dataCambio: '2027-01-05',
}).map((v) => v.da), ['2026-12-29', '2027-01-05']);
assert.equal(aggiornaStoricoTargetMacro({
  righePrima: bassi, righeDopo: alti, dataProgrammazione: '2028-02-26', dataCambio: '2028-03-03',
}), null);
assert.deepEqual(aggiornaStoricoTargetMacro({
  righePrima: bassi, righeDopo: alti, dataProgrammazione: '2028-02-26', dataCambio: '2028-03-04',
}).map((v) => v.da), ['2028-02-26', '2028-03-04']);

// Correzione di una vecchia scheda dopo l'inizio della successiva:
// non scavalca il target della programmazione attuale.
assert.equal(aggiornaStoricoTargetMacro({
  righePrima: bassi,
  righeDopo: alti,
  dataProgrammazione: '2026-12-01',
  dataCambio: '2027-01-10',
  dataProgrammazioneSuccessiva: '2027-01-01',
}), null);
const schedaGennaio = {
  id: 'gennaio',
  created_at: '2027-01-01T10:00:00Z',
  dati: { dataScheda: '2027-01-01', kcal: altissimi, diarioAlimentare: {} },
};
assert.equal(periodoMacroPerData([schedaGennaio, schedaDicembre], '2026-12-10').righe[0].carboidrati, '200');
assert.equal(periodoMacroPerData([schedaGennaio, schedaDicembre], '2027-01-10').righe[0].carboidrati, '350');

// Macro tolti a metà programmazione: dal cambio nessun target,
// prima restano i vecchi (il target precedente non ricompare).
const storicoVuoto = aggiornaStoricoTargetMacro({
  righePrima: bassi,
  righeDopo: [{ nome: '', target: '', proteine: '', carboidrati: '', grassi: '' }],
  dataProgrammazione: '2026-12-01',
  dataCambio: '2026-12-15',
});
const schedaVuota = {
  ...schedaDicembre,
  dati: { ...schedaDicembre.dati, kcal: [{ nome: '', target: '', proteine: '', carboidrati: '', grassi: '' }], storicoTargetMacro: storicoVuoto },
};
assert.equal(periodoMacroPerData([schedaVuota], '2026-12-10').righe[0].carboidrati, '200');
assert.deepEqual(periodoMacroPerData([schedaVuota], '2026-12-20').righe, []);

// pulisciScheda conserva lo storico valido e toglie quello inutile.
const pulita = pulisciScheda({ dataScheda: '2026-12-01', kcal: alti, storicoTargetMacro: storico });
assert.deepEqual(pulita.storicoTargetMacro.map((v) => v.da), ['2026-12-01', '2026-12-15']);
const pulitaSenza = pulisciScheda({ dataScheda: '2026-12-01', kcal: alti, storicoTargetMacro: [{ da: '2026-12-01', righe: alti }] });
assert.equal('storicoTargetMacro' in pulitaSenza, false);

// Collegamenti: editor coach registra il cambio al salvataggio e
// il salvataggio diario dal Generatore fissa lo snapshot per data.
const editor = readFileSync(new URL('../app/coach/scheda/[id]/page.js', import.meta.url), 'utf8');
assert.ok(editor.includes('aggiornaStoricoTargetMacro({'), 'editor registra storico target al salvataggio');
assert.ok(editor.includes('dataCambio,'), 'cambio dalla data di salvataggio');
const alimentazione = readFileSync(new URL('../components/AlimentazioneUnica.js', import.meta.url), 'utf8');
assert.ok(alimentazione.includes('snapshotTargetMacro(schedeRef.current, data, perDiario.rigaNome)'), 'diario da Generatore con snapshot target per data');

console.log('test-storico-target-macro: OK');
