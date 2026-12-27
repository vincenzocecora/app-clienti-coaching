// Audit21 Blocco B (Allenamento 3B+4): senza prossimo check i
// cicli 1-6 restano separati internamente (chiavi assolute),
// selettore sempre 1-6, storico Kg/Rep/Note preservato, nuova
// Settimana 1 con suggerimento grigio dall'ultima settimana 6.
// Date civili Europe/Rome (DST primavera/autunno, fuso telefono),
// settimana selezionata limitata alle esistenti e legata alla
// lettera del programma, check prima dell'inizio = 1 settimana.
// Editor/cliente/anteprima/PDF stessa regola; nessuna scritta
// "Ciclo" in app (anteprima a parte, scelta di Vincenzo).
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import {
  calcoloSettimane, esercizioConCaricoSettimana, programmaPrecedenteUltimaSettimana,
  selezioniConSettimanaProgramma, settimanaAssolutaDaSelezionata,
  settimanaProgrammaSelezionata, settimanaVistaDaAssoluta,
  suggerimentoCaricoSettimana, valoreCaricoSettimana,
} from '../lib/scheda.js';
import { dataCivileRomaIso } from '../lib/date-orari.js';

const radice = new URL('../', import.meta.url);
const leggi = (p) => readFileSync(new URL(p, radice), 'utf8');
const istante = (iso) => new Date(iso);

// --- Giorno civile Europe/Rome, indipendente dal telefono ---
assert.equal(dataCivileRomaIso(istante('2026-12-27T23:30:00Z')), '2026-12-28', 'Roma già lunedì mentre UTC è domenica');
assert.equal(dataCivileRomaIso(istante('2026-06-01T22:30:00Z')), '2026-06-02', 'ora legale Roma +2');
assert.equal(dataCivileRomaIso('2026-02-29'), '', 'data inesistente rifiutata');
assert.equal(dataCivileRomaIso('2028-02-29'), '2028-02-29', 'data civile già ISO resta se stessa');

// --- Metodo invariato: lun-dom, Settimana 1 dal primo lunedì
// strettamente dopo la data scheda, 6 settimane senza check ---
let c = calcoloSettimane('2026-12-20', '', istante('2026-12-20T12:00:00Z')); // domenica
assert.equal(c.inizioSettimana1, '2026-12-21');
assert.equal(c.numeroSettimane, 6);
assert.equal(c.settimanaCorrente, 1, 'prima del lunedì già su Settimana 1');
c = calcoloSettimane('2026-12-21', '', istante('2026-12-27T12:00:00Z')); // scheda di lunedì
assert.equal(c.inizioSettimana1, '2026-12-28', 'scheda lunedì: parte il lunedì dopo');
assert.equal(c.settimanaAssolutaCorrente, 1);
c = calcoloSettimane('2026-12-21', '', istante('2026-12-27T23:30:00Z')); // Roma 28-12 00:30
assert.equal(c.settimanaAssolutaCorrente, 1, 'giorno civile Roma, non fuso telefono/UTC');
c = calcoloSettimane('2026-12-20', '', istante('2026-12-27T23:30:00Z')); // Roma lunedì 28
assert.equal(c.settimanaCorrente, 2, 'lunedì Roma: settimana 2');

// --- DST primavera (29-03-2026) e autunno (25-10-2026): la
// settimana cambia il lunedì civile, mai un giorno prima/dopo ---
c = calcoloSettimane('2026-03-22', '', istante('2026-03-29T21:30:00Z')); // Roma dom 29 23:30 CEST
assert.equal(c.inizioSettimana1, '2026-03-23');
assert.equal(c.settimanaCorrente, 1, 'domenica DST primavera ancora settimana 1');
c = calcoloSettimane('2026-03-22', '', istante('2026-03-29T22:30:00Z')); // Roma lun 30 00:30 CEST
assert.equal(c.settimanaCorrente, 2, 'lunedì dopo DST primavera: settimana 2');
c = calcoloSettimane('2026-10-18', '', istante('2026-10-25T22:30:00Z')); // Roma dom 25 23:30 CET
assert.equal(c.inizioSettimana1, '2026-10-19');
assert.equal(c.settimanaCorrente, 1, 'domenica DST autunno ancora settimana 1');
c = calcoloSettimane('2026-10-18', '', istante('2026-10-25T23:30:00Z')); // Roma lun 26 00:30 CET
assert.equal(c.settimanaCorrente, 2, 'lunedì dopo DST autunno: settimana 2');
// Settimana intera a cavallo DST: 7 giorni civili esatti.
c = calcoloSettimane('2026-03-22', '2026-03-30', istante('2026-03-29T12:00:00Z'));
assert.equal(c.numeroSettimane, 1, 'check lunedì dopo: 1 settimana anche con DST in mezzo');

// --- Prossimo check prima dell'inizio = 1 settimana (mai 6) ---
for (const check of ['2026-12-19', '2026-12-20', '2026-12-21', '2026-12-27']) {
  c = calcoloSettimane('2026-12-20', check, istante('2027-03-01T12:00:00Z'));
  assert.equal(c.numeroSettimane, 1, `check ${check} prima/nella prima settimana`);
  assert.equal(c.settimanaCorrente, 1, 'corrente ferma all\'unica settimana');
  assert.equal(c.senzaProssimoCheck, false);
}
c = calcoloSettimane('2026-12-20', '2027-02-01', istante('2027-03-01T12:00:00Z'));
assert.equal(c.numeroSettimane, 6, 'check dopo 6 settimane lun-dom');
assert.equal(c.settimanaCorrente, 6, 'con check la corrente si ferma all\'ultima');
c = calcoloSettimane('2026-12-20', '2027-02-29', istante('2026-12-21T12:00:00Z'));
assert.equal(c.senzaProssimoCheck, true, 'check inesistente = senza check');
assert.equal(c.numeroSettimane, 6);

// --- Senza check: cicli separati, selettore 1-6 ---
c = calcoloSettimane('2026-01-04', '', istante('2026-02-15T12:00:00Z')); // dom, fine settimana 6
assert.deepEqual(
  [c.numeroSettimane, c.settimanaCorrente, c.settimanaAssolutaCorrente, c.cicloCorrente],
  [6, 6, 6, 1],
);
c = calcoloSettimane('2026-01-04', '', istante('2026-02-16T12:00:00Z')); // lun, nuovo ciclo
assert.deepEqual(
  [c.numeroSettimane, c.settimanaCorrente, c.settimanaAssolutaCorrente, c.cicloCorrente],
  [6, 1, 7, 2],
  'selettore riparte da 1, chiave interna assoluta 7',
);
assert.equal(settimanaAssolutaDaSelezionata(1, c), 7);
assert.equal(settimanaAssolutaDaSelezionata(6, c), 12);
assert.equal(settimanaVistaDaAssoluta(7, true), 1);
assert.equal(settimanaVistaDaAssoluta(12, true), 6);
assert.equal(settimanaVistaDaAssoluta(7, false), 7, 'con check settimana 7 vera');
const c3 = calcoloSettimane('2026-01-04', '', istante('2026-03-30T12:00:00Z'));
assert.deepEqual([c3.settimanaCorrente, c3.settimanaAssolutaCorrente, c3.cicloCorrente], [1, 13, 3]);

// --- Compatibilità dati esistenti settimane[1..6]: primo ciclo,
// scrittura nel nuovo ciclo non sovrascrive lo storico ---
let esercizio = {
  nome: 'Squat', kg: '80', repChiuse: '10',
  settimane: {
    1: { kg: '80', repChiuse: '10' },
    6: { kg: '95', repChiuse: '8' },
  },
};
assert.equal(valoreCaricoSettimana(esercizio, 'kg', 6), '95');
assert.equal(valoreCaricoSettimana(esercizio, 'kg', 7), '', 'nuova settimana 1 vuota, non copia');
assert.equal(suggerimentoCaricoSettimana(esercizio, 'kg', 7), '95', 'grigio da ultima settimana 6');
assert.equal(suggerimentoCaricoSettimana(esercizio, 'repChiuse', 7), '8');
esercizio = esercizioConCaricoSettimana(esercizio, 'kg', '97,5', 7);
esercizio = esercizioConCaricoSettimana(esercizio, 'repChiuse', '9', 7);
assert.deepEqual(esercizio.settimane[1], { kg: '80', repChiuse: '10' }, 'settimana 1 primo ciclo intatta');
assert.deepEqual(esercizio.settimane[6], { kg: '95', repChiuse: '8' }, 'settimana 6 primo ciclo intatta');
assert.deepEqual(esercizio.settimane[7], { kg: '97,5', repChiuse: '9' }, 'nuovo ciclo separato');
assert.equal(esercizio.kg, '80', 'campo legacy solo prima settimana assoluta');
assert.equal(suggerimentoCaricoSettimana(esercizio, 'kg', 8), '97,5', 'settimana 2 nuovo ciclo suggerisce la sua 1');
// Legacy senza settimane[1]: vale come settimana 1, suggerisce anche nel nuovo ciclo.
assert.equal(suggerimentoCaricoSettimana({ kg: '70' }, 'kg', 7), '70');
assert.equal(valoreCaricoSettimana({ kg: '70' }, 'kg', 7), '', 'legacy mai mostrato come valore nuovo ciclo');
// Programma precedente (tasto P): ultima settimana assoluta con valori.
const vistaPrecedente = programmaPrecedenteUltimaSettimana({ nome: 'A', esercizi: [esercizio], noteGenerali: [{ settimana: 6, testo: 'vecchia' }, { settimana: 7, testo: 'nuova' }] });
assert.equal(vistaPrecedente.settimana, 7);
assert.equal(vistaPrecedente.esercizi[0].kg.valore, '97,5');
assert.equal(vistaPrecedente.noteGenerali.length, 2, 'note di entrambi i cicli preservate');

// --- Selezione: clamp alle esistenti + legata alla lettera ---
let selezioni = {};
selezioni = selezioniConSettimanaProgramma(selezioni, { nome: 'A' }, 0, 6, 6);
selezioni = selezioniConSettimanaProgramma(selezioni, { nome: 'B' }, 1, 3, 6);
assert.equal(settimanaProgrammaSelezionata(selezioni, { nome: 'A' }, 0, 6, 1), 6);
assert.equal(settimanaProgrammaSelezionata(selezioni, { nome: 'B' }, 1, 6, 1), 3);
// Programmi invertiti/eliminati: la lettera conserva la scelta
// anche a un altro indice; la posizione non eredita la scelta.
assert.equal(settimanaProgrammaSelezionata(selezioni, { nome: 'B' }, 0, 6, 1), 3, 'B spostato conserva settimana 3');
assert.equal(settimanaProgrammaSelezionata(selezioni, { nome: 'A' }, 1, 6, 1), 6, 'A spostato conserva settimana 6');
// Numero settimane ristretto (check spostato prima): clamp.
assert.equal(settimanaProgrammaSelezionata(selezioni, { nome: 'A' }, 0, 2, 1), 2, 'selezione fuori intervallo rientra');
assert.equal(selezioniConSettimanaProgramma({}, { nome: 'A' }, 0, 99, 2).A, 2, 'mai selezionabile oltre le esistenti');
assert.equal(settimanaProgrammaSelezionata({}, { nome: 'C' }, 2, 6, 4), 4, 'senza scelta: settimana corrente');
assert.equal(settimanaProgrammaSelezionata({ A: 0 }, { nome: 'A' }, 0, 6, 4), 4, 'scelta invalida: corrente');

// --- Superfici coerenti: editor, cliente, anteprima, PDF ---
const view = leggi('components/SchedaView.js');
const editor = leggi('components/SchedaEditor.js');
const cliente = leggi('app/cliente/scheda/[id]/page.js');
const coach = leggi('app/coach/scheda/[id]/page.js');
const note = leggi('components/NoteGenerali.js');
for (const [nome, sorgente] of [['cliente/anteprima/PDF', view], ['editor', editor]]) {
  assert.ok(sorgente.includes('settimanaProgrammaSelezionata(settimane, pr, pi, numeroSettimane, settimanaCorrente)'), `${nome}: selezione per lettera con clamp`);
  assert.ok(sorgente.includes('settimanaAssolutaDaSelezionata(settimanaVista, calcolo)'), `${nome}: chiave assoluta ciclo`);
  assert.ok(sorgente.includes("valoreCaricoSettimana(e, 'kg', settimanaAssoluta)"), `${nome}: Kg settimana assoluta`);
  assert.ok(sorgente.includes("suggerimentoCaricoSettimana(e, 'repChiuse', settimanaAssoluta)"), `${nome}: suggerimento Rep assoluto`);
  assert.ok(sorgente.includes('settimana={settimanaAssoluta} senzaProssimoCheck={senzaProssimoCheck}'), `${nome}: note con settimana assoluta, etichetta 1-6`);
  assert.ok(sorgente.includes('settimanaAssoluta === 1 && programmiPrecedentiPerTastoP'), `${nome}: tasto P solo prima settimana assoluta`);
  assert.ok(!sorgente.includes('settimane[pi]'), `${nome}: vecchia selezione per indice eliminata`);
  assert.ok(!/Ciclo \d|CICLO/.test(sorgente), `${nome}: nessuna scritta di ciclo in app`);
}
assert.ok(cliente.includes("esercizioConCaricoSettimana(e, 'kg', nuovoKg, settimana)"), 'cliente: scrittura Kg assoluta, storico intatto');
assert.ok(cliente.includes("esercizioConCaricoSettimana(e, 'repChiuse', nuoveRep, settimana)"), 'cliente: scrittura Rep assoluta');
assert.ok(editor.includes("esercizioConCaricoSettimana(e, 'kg', ev.target.value, settimanaAssoluta)"), 'editor: scrittura Kg assoluta');
assert.ok(coach.includes('settimaneSelezionate={settimaneSelezionate} onSettimaneSelezionateChange={setSettimaneSelezionate}'), 'editor e anteprima/PDF stessa selezione');
assert.equal((coach.match(/settimaneSelezionate=\{settimaneSelezionate\}/g) || []).length, 2, 'selezione condivisa editor+anteprima');
assert.ok(note.includes('settimanaVistaDaAssoluta(valore, senzaProssimoCheck)'), 'etichetta nota sett1-6 senza check');

// Guardia server: chiavi settimana assolute oltre 99 accettate.
for (const file of ['supabase/schema.sql', 'supabase/migrations-storiche/20261225_audit21_cicli_settimane.sql']) {
  const sql = leggi(file);
  assert.ok(sql.includes("settimana_chiave ~ '^[0-9]{1,4}$'"), `${file}: chiavi settimana 1-4 cifre`);
  assert.ok(!sql.includes("settimana_chiave ~ '^[0-9]{1,2}$'"), `${file}: vecchio tetto 99 eliminato`);
}

console.log('test-allenamento-cicli-date-roma: ok');
