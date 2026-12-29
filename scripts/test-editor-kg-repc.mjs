// Editor da capo: Kg/Rep chiuse allineati alla riga, nome REP CHIUSE
// intero con colonna allargata verso destra (sinistra invariata),
// Tecnica dinamica verso destra, anagrafica e macro sottili in linea
// ON/OFF con carattere ridotto, nota Attivazione/Defaticamento
// modificabile nella colonna NOTE senza scritta nera duplicata.
// Scheda cliente invariata.
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

const radice = new URL('../', import.meta.url);
const editor = readFileSync(new URL('components/SchedaEditor.js', radice), 'utf8');
const cliente = readFileSync(new URL('components/SchedaView.js', radice), 'utf8');
const css = readFileSync(new URL('app/globals.css', radice), 'utf8');

// Allineamento Kg/Rep chiuse solo editor; cliente centrata come prima.
assert.ok(editor.includes('className="tabella tabella-editor-programma"'), 'tabella editor dedicata');
assert.ok(
  css.includes('.tabella.tabella-editor-programma td:has(> textarea.input-kg-rep) { vertical-align: top; }'),
  'Kg/Rep chiuse editor allineati in alto alla riga',
);
assert.ok(css.includes('.tabella td:has(> textarea.input-kg-rep) { vertical-align: middle; }'), 'cliente invariata');

// Nome REP CHIUSE intero, niente REPC.
assert.ok(!editor.includes('REPC'), 'niente REPC nell editor');
assert.ok(
  editor.includes('<th>Kg</th><th style={{ whiteSpace: \'nowrap\' }}>REP CHIUSE</th>'),
  'intestazione editor REP CHIUSE su una riga',
);
assert.ok(editor.includes('ariaLabel={`Rep chiuse ${e.nome || \'\'}`}'), 'aria Rep chiuse editor');

// Colonne a sinistra fisse come prima, REP CHIUSE 84px verso destra,
// Tecnica dinamica verso destra, tabella allungata a destra.
assert.ok(
  editor.includes(
    '<colgroup><col style={{ width: 28 }} /><col style={{ width: 28 }} /><col style={{ width: 233 }} /><col style={{ width: 43 }} /><col style={{ width: 43 }} /><col style={{ width: 43 }} /><col style={{ width: 48 }} /><col style={{ width: 84 }} /><col style={{ width: larghezzaTecnica(pr) }} /><col style={{ width: 21 }} /></colgroup>',
  ),
  'SET REP REC uguali, spazio a ESERCIZIO, KG/REP CHIUSE/Tecnica invariati',
);
assert.ok(editor.includes('minWidth: 571 + larghezzaTecnica(pr)'), 'tabella si allunga verso destra');
assert.ok(editor.includes('return Math.max(48, Math.ceil(piuLunga * 7.2) + 36);'), 'Tecnica si dilata col nome selezionato');
// La tecnica piu lunga (Time-Constrast, 14) deve dare spazio al nome intero.
assert.ok(Math.max(48, Math.ceil(14 * 7.2) + 36) >= 130, 'nome tecnica intero leggibile');
assert.ok(Math.max(48, Math.ceil(0 * 7.2) + 36) === 48, 'senza tecnica larghezza di prima');

// Anagrafica e macro sottili solo editor, carattere interno ridotto.
assert.ok(editor.includes('className="griglia-dati"'), 'griglia Dati unica editor/cliente');
assert.ok(
  css.includes('.scheda-editor .griglia-dati input { font-size: 12.5px; min-height: 30px; padding: 3px 6px; min-width: 0; max-width: 100%; }'),
  'righe Dati sottili carattere ridotto',
);
assert.ok(editor.includes('className="tabella tabella-macro-editor"'), 'macro editor dedicata');
assert.ok(
  css.includes('.tabella.tabella-macro-editor td { padding: 2px 4px; vertical-align: middle; }'),
  'righe macro in linea ON/OFF',
);
assert.ok(
  css.includes('.tabella.tabella-macro-editor input, .tabella.tabella-macro-editor textarea { font-size: 12px; min-height: 28px; padding: 3px 5px; }'),
  'righe macro sottili carattere ridotto',
);

// Attivazione/Defaticamento: nota modificabile in colonna NOTE sempre
// presente, niente + Nota/textarea sotto esercizio, niente testo nero.
assert.ok(!editor.includes('haNote'), 'colonna NOTE sempre presente');
assert.ok(editor.includes('<th>Rec</th><th>Note</th>'), 'intestazione Note');
assert.ok(!editor.includes('nota-btn'), 'niente tasto + Nota sotto esercizio');
assert.ok(!editor.includes('<td>{r.nota'), 'niente scritta nera non modificabile');
assert.ok(
  editor.includes('<td><textarea className="nota-attivazione-editor" rows={1} value={r.nota || \'\'} onChange={(e) => aggiornaRiga(sezione, i, { nota: e.target.value, notaAperta: true })} placeholder="Nota" aria-label="Nota" /></td>'),
  'nota modificabile direttamente in colonna NOTE',
);

// Cliente: Rep chiuse invariata; nota in sola lettura scorrevole
// (TestoScorrevole, stessa classe tecnica-scorrevole): è la forma
// attuale voluta, già coperta da test-scorrimento-testo, non una
// regressione dell'editor.
assert.ok(cliente.includes('<th>Kg</th><th>Rep chiuse</th>'), 'cliente resta Rep chiuse');
assert.ok(cliente.includes('<td><TestoScorrevole className="tecnica-scorrevole">{r.nota || \'\'}</TestoScorrevole></td>'), 'nota cliente sola lettura scorrevole');

console.log('test-editor-kg-repc: ok');
