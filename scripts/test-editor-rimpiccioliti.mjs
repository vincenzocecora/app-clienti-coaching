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
assert.ok(css.includes('.griglia-anagrafica-editor input { font-size: 12.5px; min-height: 30px; padding: 3px 6px; }'), 'anagrafica riferimento');

// Cliente e Data scheda stessa riga, riquadri come anagrafica.
assert.ok(editor.includes('className="griglia2 griglia-cliente-data-editor"'), 'cliente/data editor dedicati');
assert.ok(editor.indexOf('<label>Cliente</label>') < editor.indexOf('<label>Data scheda</label>'), 'cliente prima di data scheda');
assert.ok(css.includes('.griglia2.griglia-cliente-data-editor { grid-template-columns: minmax(0, 1fr) minmax(0, 138px); gap: 8px; width: 100%; max-width: 100%; }'), 'cliente/data stessa riga, data dentro schermo');
assert.ok(css.includes('.griglia-cliente-data-editor input, .griglia-cliente-data-editor textarea { font-size: 12.5px; line-height: 1.35; height: 30px; min-height: 30px; padding: 3px 6px; min-width: 0; width: 100%; max-width: 100%; overflow: hidden; }'), 'cliente/data come anagrafica dentro schermo');
assert.ok(css.includes('.griglia-cliente-data-editor input[type="date"] { -webkit-appearance: none; appearance: none; }'), 'data scheda contenuta su iOS');

// Intere Plicometria, Circonferenze e BIA compatte.
assert.equal(conta(editor, 'className="griglia griglia-compatta-editor"'), 3, 'plicometria circonferenze BIA compatte');
assert.ok(css.includes('.griglia-compatta-editor { row-gap: 6px; }'), 'righe dati compatte');
assert.ok(css.includes('.griglia-compatta-editor input { font-size: 12.5px; min-height: 30px; padding: 3px 6px; }'), 'riquadri dati come anagrafica');
assert.ok(editor.includes('className="sesso-plicometria-editor"'), 'sesso plicometria compatto');
assert.ok(editor.includes("style={{ width: 14, height: 14, minHeight: 0 }}"), 'radio sesso piccolo');
assert.ok(editor.includes('className="risultato-jp risultato-jp-editor"'), 'risultato JP compatto');
assert.ok(css.includes('.risultato-jp.risultato-jp-editor strong { font-size: 13px; }'), 'carattere JP ridotto');

// Carattere riquadro Note macro/kcal ridotto, salvataggio invariato.
assert.ok(editor.includes('<textarea className="note-macro-editor" value={dati.noteMacro'), 'note macro editor dedicate');
assert.ok(css.includes('textarea.note-macro-editor { font-size: 12.5px; line-height: 1.35; padding: 5px 6px; }'), 'carattere note macro ridotto');
assert.ok(!editor.includes("placeholder=\"Scrivi qui le note sui macro…\" rows={3} style={{ width: '100%', fontSize: 16 }}"), 'niente carattere 16 note macro');

// Inserimento Feedback macro e Note generali compatto solo editor.
assert.ok(editor.includes('<NoteGenerali compatta titolo="Feedback su macro e kcal" conFame'), 'feedback editor compatto');
assert.ok(editor.includes('<NoteGenerali compatta titolo={`Note generali ${pr.nome}`} coachInAlto note={pr.noteGenerali}'), 'note generali editor compatte con lettera programma');
assert.ok(note.includes('conFame, compatta'), 'prop compatta');
assert.ok(note.includes("compatta ? { flex: 1, minWidth: 0, fontSize: 12.5, lineHeight: 1.35, minHeight: 30, padding: '3px 6px'"), 'rigo inserimento compatto');
assert.ok(note.includes("compatta ? { minHeight: 30, padding: '3px 10px', fontSize: 12.5 } : undefined"), 'tasto invio rigo compatto');
assert.ok(note.includes("{ flex: 1, fontSize: 13, minHeight: 31, padding: '3px 8px'"), 'inserimento cliente sottile ON/OFF');
assert.ok(!cliente.includes('compatta'), 'cliente senza compatta');

// Tutte le x di cancellazione si adattano allo spessore della riga di
// riferimento, senza riquadro e senza mai allungare la riga.
assert.equal(conta(editor, 'className="x x-riga-editor"'), 4, 'x macro, programma, esercizio e attivazione/defaticamento');
assert.ok(editor.includes('className="x x-riga-editor" aria-label="Rimuovi esercizio"'), 'x programma piccola');
assert.ok(editor.includes('className="x x-riga-editor" aria-label="Rimuovi riga" onClick={() => rimuoviRiga(sezione, i)}'), 'x attivazione/defaticamento piccola');
assert.ok(css.includes('button.x.x-riga-editor { background: none; border: none; font-size: 11px; font-weight: 800; line-height: 1; width: auto; min-width: 0; height: 1em; min-height: 0; padding: 0 3px; display: inline-flex; align-items: center; justify-content: center; vertical-align: middle; }'), 'x si adatta allo spessore della riga, senza riquadro');
assert.ok(editor.includes('<button type="button" className="x x-riga-editor" onClick={() => rimuoviRiga(\'kcal\', i)}'), 'anche x macro si adatta alla riga');

// Bottoni Aggiungi riga/cardio/esercizio/programma piccoli, carattere
// interno ridotto insieme; colore e stile come "+ Crea alimento"
// della Calcolatrice Macro (fondo bianco semitrasparente, testo
// bordeaux in grassetto, bordo bordeaux tratteggiato), dimensione
// editor invariata.
const calcolatrice = readFileSync(new URL('components/CalcolatriceMacro.js', radice), 'utf8');
assert.ok(calcolatrice.includes("background: 'rgba(255,255,255,.55)'"), 'riferimento crea alimento fondo');
assert.ok(calcolatrice.includes("border: '2px dashed #4d0000'"), 'riferimento crea alimento bordo tratteggiato');
assert.equal(conta(editor, 'btn-aggiungi-editor'), 5, 'aggiungi riga macro, esercizio, riga, cardio, programma');
for (const testo of ['+ Aggiungi riga', '+ Aggiungi cardio', '+ Aggiungi esercizio', '+ Aggiungi programma']) {
  assert.ok(editor.includes(`btn-aggiungi-editor`), 'classe aggiungi presente');
  assert.ok(editor.includes(testo), `tasto ${testo} presente`);
}
assert.ok(css.includes('.btn.btn-aggiungi-editor { font-size: 11.5px; line-height: 1.2; min-height: 30px; padding: 4px 8px; }'), 'bottoni aggiungi piccoli');
assert.ok(css.includes('.scheda-editor .btn.secondario.btn-aggiungi-editor { background: rgba(255,255,255,.55); color: #4d0000; border: 2px dashed #4d0000; border-radius: 8px; font-weight: 700; }'), 'aggiungi stile crea alimento calcolatrice');
assert.ok(editor.includes('className="btn secondario btn-aggiungi-editor" onClick={() => {\n            const lettere'), 'aggiungi programma come gli altri aggiungi');

// Prossimo check e orario stessa riga come anagrafica, x senza
// riquadro a destra dell'orario, stesso stile x riga, cancella entrambi.
assert.ok(editor.includes('className="griglia-prossimo-check-editor"'), 'prossimo check editor dedicato');
// Data e Orario stessa identica dimensione, colonne contenute:
// nessuna sovrapposizione.
assert.ok(css.includes('.griglia-prossimo-check-editor { display: grid; grid-template-columns: minmax(0, 138px) minmax(0, 138px) 24px; gap: 6px; align-items: end; justify-content: start; width: 100%; max-width: 100%; }'), 'data/orario stessa larghezza, x stessa riga senza sovrapposizione');
assert.ok(css.includes('.griglia-prossimo-check-editor input, .griglia-prossimo-check-editor select { font-size: 12.5px; line-height: 1.35; height: 30px; min-height: 30px; padding: 3px 6px; min-width: 0; width: 100%; max-width: 100%; overflow: hidden; }'), 'prossimo/orario stessa altezza come anagrafica');
assert.ok(css.includes('.griglia-prossimo-check-editor input[type="date"] { -webkit-appearance: none; appearance: none; }'), 'data prossimo contenuta su iOS');
// Orario dalle 07:00 alle 21:00 a intervalli di 30 minuti; un
// orario esistente fuori fascia resta selezionabile, non viene perso.
assert.ok(editor.includes('const ORARI_CHECK_30_MINUTI = Array.from({ length: 29 }'), '29 orari dalle 07:00 alle 21:00 ogni 30 minuti');
assert.ok(editor.includes('const minuti = 7 * 60 + i * 30;'), 'primo orario 07:00, intervalli di 30 minuti');
const orariCheck = Array.from({ length: 29 }, (_, i) => {
  const minuti = 7 * 60 + i * 30;
  return `${String(Math.floor(minuti / 60)).padStart(2, '0')}:${String(minuti % 60).padStart(2, '0')}`;
});
assert.equal(orariCheck[0], '07:00', 'primo orario 07:00');
assert.equal(orariCheck[1], '07:30', 'secondo orario 07:30');
assert.equal(orariCheck.at(-2), '20:30', 'penultimo orario 20:30');
assert.equal(orariCheck.at(-1), '21:00', 'ultimo orario 21:00');
assert.ok(editor.includes('<select value={dati.prossimoCheck?.ora'), 'orario a scelta');
assert.ok(!editor.includes('<input type="time" value={dati.prossimoCheck?.ora'), 'niente orario libero');
assert.ok(editor.includes('!ORARI_CHECK_30_MINUTI.includes(dati.prossimoCheck.ora)'), 'orario esistente fuori intervallo preservato');
const iData = editor.indexOf('<label>Data prossimo check</label>');
const iOra = editor.indexOf('<label>Orario del check</label>');
const iX = editor.indexOf('x-prossimo-check-editor');
assert.ok(iData > -1 && iData < iOra && iOra < iX, 'x a destra dell orario');
assert.ok(editor.includes('className="x x-riga-editor x-prossimo-check-editor"'), 'x prossimo stesso stile x riga');
assert.ok(editor.includes("onClick={() => set({ prossimoCheck: { data: '', ora: '' } })}>×</button>"), 'x cancella data e orario');
assert.ok(!editor.includes("border: '2px solid #4d0000', borderRadius: 6, fontWeight: 800, fontSize: 16"), 'niente riquadro x prossimo');

// Cliente invariata: niente classi editor.
for (const classe of ['griglia-cliente-data-editor', 'griglia-compatta-editor', 'note-macro-editor', 'griglia-prossimo-check-editor', 'x-riga-editor', 'btn-aggiungi-editor']) {
  assert.ok(!cliente.includes(classe), `cliente senza ${classe}`);
}

console.log('test-editor-rimpiccioliti: ok');
