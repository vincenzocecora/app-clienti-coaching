// Editor: Cliente/Data scheda, Plicometria/Circonferenze/BIA e
// Prossimo check/Orario come ANAGRAFICA; carattere note macro ridotto;
// righe inserimento Feedback macro e Note generali compatte solo
// editor; x righe Attivazione/Defaticamento/programma e bottoni
// Aggiungi riga/cardio/esercizio rimpiccioliti; data/orario prossimo
// check stessa riga con x senza riquadro a destra dell'orario.
// Scheda cliente e resto invariati.
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

const radice = new URL('../', import.meta.url);
const editor = readFileSync(new URL('components/SchedaEditor.js', radice), 'utf8');
const note = readFileSync(new URL('components/NoteGenerali.js', radice), 'utf8');
const cliente = readFileSync(new URL('components/SchedaView.js', radice), 'utf8');
const css = readFileSync(new URL('app/globals.css', radice), 'utf8');
const conta = (testo, ago) => testo.split(ago).length - 1;

// Riferimento ANAGRAFICA invariato.
assert.ok(css.includes('.scheda-editor .griglia-dati input { font-size: 12.5px; min-height: 30px; padding: 3px 6px; min-width: 0; max-width: 100%; }'), 'Dati riferimento unico');

// Cliente e Data scheda stessa riga, riquadri come anagrafica.
assert.ok(editor.includes('className="griglia2 griglia-cliente-data-editor"'), 'cliente/data editor dedicati');
assert.ok(editor.indexOf('<label>Cliente</label>') < editor.indexOf('<label>Data scheda</label>'), 'cliente prima di data scheda');
assert.ok(css.includes('.griglia2.griglia-cliente-data-editor { grid-template-columns: minmax(0, 1fr) minmax(0, 138px); gap: 8px; width: 100%; max-width: 100%; }'), 'cliente/data stessa riga, data dentro schermo');
assert.ok(css.includes('.griglia-cliente-data-editor input, .griglia-cliente-data-editor textarea { font-size: 12.5px; line-height: 1.35; height: 30px; min-height: 30px; padding: 3px 6px; min-width: 0; width: 100%; max-width: 100%; overflow: hidden; }'), 'cliente/data come anagrafica dentro schermo');
assert.ok(css.includes('.scheda-editor input[type="date"] { -webkit-appearance: none; appearance: none; min-width: 0; max-width: 100%; }'), 'campi data editor contenuti su iOS, regola unica');

// Intere Plicometria, Circonferenze e BIA compatte.
assert.equal(conta(editor, 'className="griglia-dati"'), 4, 'anagrafica plicometria circonferenze BIA stessa griglia');
assert.ok(css.includes('.griglia-dati { display: grid; grid-template-columns: repeat(2, minmax(0, 1fr)); gap: 4px 8px; }'), 'griglia Dati unica, righe raccolte');
assert.ok(css.includes('.sottotitolo-dati { color: var(--bordeaux); margin: 8px 0 3px; }'), 'titoli segmento Dati vicini alle voci, margine unico ridotto');
assert.ok(css.includes('margin-top: 6px; font-size: 13px; line-height: 1.45; }'), 'riquadro plicometria vicino alle pliche');
assert.ok(editor.includes('sesso-pallini-editor') && !editor.includes('SceltaDue'), 'sesso editor a pallini accanto Età');
assert.ok(editor.includes('<RiquadroPlicometria jp={jp} bmi={bmi} />'), 'riquadro JP unico editor/cliente senza MASSAGRASSA-RANGE');
assert.ok(editor.includes('<RigaMassaGrassaRange sesso={dati.sesso} />'), 'MASSAGRASSA-RANGE editor in fondo BIA, sesso scheda');
assert.ok(css.includes('.risultato-jp strong { font-size: 15px; }'), 'carattere JP unico');

// Carattere riquadro Note macro/kcal ridotto, salvataggio invariato.
assert.ok(editor.includes('<textarea className="note-macro-editor" value={dati.noteMacro'), 'note macro editor dedicate');
assert.ok(css.includes('textarea.note-macro-editor { font-size: 12.5px; line-height: 1.35; padding: 5px 6px; }'), 'carattere note macro ridotto');
assert.ok(!editor.includes("placeholder=\"Scrivi qui le note sui macro…\" rows={3} style={{ width: '100%', fontSize: 16 }}"), 'niente carattere 16 note macro');

// Inserimento Feedback macro e Note generali compatto solo editor.
assert.ok(editor.includes('<NoteGenerali compatta titolo="Feedback su macro e kcal" conFame'), 'feedback editor compatto');
assert.ok(editor.includes('<NoteGenerali compatta titolo={`Note generali ${pr.nome}`} coachInAlto note={pr.noteGenerali}'), 'note generali editor compatte con lettera programma');
assert.ok(note.includes('conFame, compatta'), 'prop compatta');
assert.ok(note.includes("compatta ? { flex: 1, minWidth: 0, fontSize: 12.5, lineHeight: 1.35, minHeight: 30, padding: '3px 6px'"), 'rigo inserimento compatto');
assert.ok(note.includes("{ minHeight: 31, height: 31, padding: '3px 10px', fontSize: 13 }"), 'tasto invio rigo compatto');
assert.ok(note.includes("{ flex: 1, fontSize: 13, minHeight: 31, padding: '3px 8px'"), 'inserimento cliente sottile ON/OFF');
assert.ok(!cliente.includes('compatta'), 'cliente senza compatta');

// Tutte le x di cancellazione si adattano allo spessore della riga di
// riferimento, senza riquadro e senza mai allungare la riga.
assert.equal(conta(editor, '<TastoX variante="compatta"'), 5, 'x compatta macro, programma, esercizio, attivazione/defaticamento e prossimo check (Punto 20)');
assert.ok(editor.includes('<TastoX variante="compatta" aria-label="Elimina esercizio"'), 'x esercizio compatta');
assert.ok(editor.includes('<TastoX variante="compatta" aria-label="Elimina riga" onClick={() => setConfermaEliminaRiga(i)}'), 'x attivazione/defaticamento compatta');
assert.ok(!css.includes('button.x.x-riga-editor {'), 'vecchia classe x editor eliminata (Punto 20)');
assert.ok(editor.includes('<TastoX variante="compatta" onClick={() => setConfermaEliminaRiga(`kcal-${i}`)}'), 'anche x macro compatta si adatta alla riga');

// Punto 11: bottoni Aggiungi riga/cardio/esercizio/programma dal
// componente unico TastoAggiungi, altezza 30 e font 12, tratteggio
// bordeaux. "+ Aggiungi pasto"/"+ Crea alimento" restano grigi.
const calcolatrice = readFileSync(new URL('components/GeneratoreUnico.js', radice), 'utf8');
const tastoAggiungi = readFileSync(new URL('components/TastoAggiungi.js', radice), 'utf8');
assert.equal(conta(calcolatrice, 'variante="grigio"'), 2, 'pasto/crea alimento grigi');
assert.equal(conta(editor, '<TastoAggiungi'), 5, 'aggiungi riga macro, esercizio, riga, cardio, programma');
for (const testo of ['+ Aggiungi riga', '+ Aggiungi cardio', '+ Aggiungi esercizio', '+ Aggiungi programma']) {
  assert.ok(editor.includes(testo), `tasto ${testo} presente`);
}
assert.ok(tastoAggiungi.includes('height: 30,\n  minHeight: 30,'), 'aggiungi altezza unica 30');
assert.ok(tastoAggiungi.includes('fontSize: 12,'), 'aggiungi font unico 12');
assert.ok(tastoAggiungi.includes("border: '2px dashed #4d0000'"), 'aggiungi tratteggio bordeaux');
assert.ok(!css.includes('btn-aggiungi-editor'), 'vecchia regola editor eliminata');
assert.ok(editor.includes('<TastoAggiungi onClick={() => {\n            const prossimo'), 'aggiungi programma come gli altri aggiungi');

// Prossimo check e orario stessa riga come anagrafica, x senza
// riquadro a destra dell'orario, stesso stile x riga, cancella entrambi.
assert.ok(editor.includes('className="griglia-prossimo-check-editor"'), 'prossimo check editor dedicato');
// Data e Orario stessa identica dimensione, colonne contenute:
// nessuna sovrapposizione.
assert.ok(css.includes('.griglia-prossimo-check-editor { display: grid; grid-template-columns: minmax(0, 138px) minmax(0, 138px) 24px; gap: 6px; align-items: end; justify-content: start; width: 100%; max-width: 100%; }'), 'data/orario stessa larghezza, x stessa riga senza sovrapposizione');
assert.ok(css.includes('.griglia-prossimo-check-editor input { font-size: 12.5px; line-height: 1.35; height: 30px; min-height: 30px; padding: 3px 6px; min-width: 0; width: 100%; max-width: 100%; overflow: hidden; }'), 'prossimo/orario stessa altezza come anagrafica');
assert.ok(!css.includes('.griglia-prossimo-check-editor input[type="date"]'), 'vecchia regola data prossimo eliminata, vale regola unica editor');
// Orario dalle 07:00 alle 21:00 a intervalli di 30 minuti; un
// orario esistente fuori fascia resta selezionabile, non viene perso.
assert.ok(editor.includes("import { ORARI_MEZZORA } from '../lib/calendario-coach';"), 'orari unico calendario COACH: 29 orari 07:00-21:00 ogni 30 minuti');
assert.ok(!editor.includes('ORARI_CHECK_30_MINUTI'), 'niente copia locale orari editor');
const orariCheck = Array.from({ length: 29 }, (_, i) => {
  const minuti = 7 * 60 + i * 30;
  return `${String(Math.floor(minuti / 60)).padStart(2, '0')}:${String(minuti % 60).padStart(2, '0')}`;
});
assert.equal(orariCheck[0], '07:00', 'primo orario 07:00');
assert.equal(orariCheck[1], '07:30', 'secondo orario 07:30');
assert.equal(orariCheck.at(-2), '20:30', 'penultimo orario 20:30');
assert.equal(orariCheck.at(-1), '21:00', 'ultimo orario 21:00');
assert.ok(editor.includes('MenuSelezione') && editor.includes('dati.prossimoCheck?.ora'), 'orario menu unico (Punto 5)');
assert.ok(!editor.includes('<input type="time" value={dati.prossimoCheck?.ora'), 'niente orario libero');
assert.ok(editor.includes('!ORARI_MEZZORA.includes(dati.prossimoCheck.ora)'), 'orario esistente fuori intervallo preservato');
const iData = editor.indexOf('<label>Data prossimo check</label>');
const iOra = editor.indexOf('<label>Orario del check</label>');
const iX = editor.indexOf('Elimina data e orario del prossimo check');
assert.ok(iData > -1 && iData < iOra && iOra < iX, 'x a destra dell orario');
assert.ok(editor.includes('<TastoX variante="compatta" aria-label="Elimina data e orario del prossimo check"'), 'x prossimo stessa compatta unica');
assert.ok(editor.includes("onClick={() => setConfermaEliminaRiga('prossimo-check')}"), 'x prossimo apre conferma riga, non cancella subito');
assert.ok(!editor.includes("border: '2px solid #4d0000', borderRadius: 6, fontWeight: 800, fontSize: 16"), 'niente riquadro x prossimo');

// Cliente invariata: niente classi editor.
for (const classe of ['griglia-cliente-data-editor', 'note-macro-editor', 'griglia-prossimo-check-editor', 'TastoAggiungi']) {
  assert.ok(!cliente.includes(classe), `cliente senza ${classe}`);
}

console.log('test-editor-rimpiccioliti: ok');
