// Solo editor: caratteri dentro i riquadri allineati a sinistra e
// centrati in verticale; Integrazione nomi in grassetto allineati alle
// caselle a spunta; note Attivazione/Defaticamento adattate allo
// spessore del resto della riga; tutte le x di cancellazione adattate
// allo spessore della riga di riferimento, mai la riga alla x.
// Scheda cliente e resto invariati.
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

const radice = new URL('../', import.meta.url);
const editor = readFileSync(new URL('components/SchedaEditor.js', radice), 'utf8');
const note = readFileSync(new URL('components/NoteGenerali.js', radice), 'utf8');
const cliente = readFileSync(new URL('components/SchedaView.js', radice), 'utf8');
const css = readFileSync(new URL('app/globals.css', radice), 'utf8');

// Ambito solo editor.
assert.ok(editor.includes('<div className="scheda-editor" onKeyDown={frecceRiquadri}>'), 'radice editor dedicata');
assert.ok(!cliente.includes('scheda-editor'), 'cliente senza ambito editor');

// Caratteri a sinistra e centrati in verticale dentro i riquadri.
assert.ok(
  css.includes('.scheda-editor input, .scheda-editor select, .scheda-editor textarea { text-align: left; }'),
  'caratteri editor a sinistra',
);
assert.ok(
  css.includes('.scheda-editor input, .scheda-editor select { vertical-align: middle; }'),
  'input e select editor centrati in verticale',
);
assert.ok(
  css.includes('.scheda-editor textarea { align-content: center; }'),
  'textarea editor centrate in verticale',
);

// Integrazione: nome in grassetto, allineato alla casella a spunta.
assert.ok(editor.includes('<label className="integratore-editor">'), 'riga integratore dedicata');
assert.ok(editor.includes('<input type="checkbox" className="casella-integratore-editor"'), 'casella integratore dedicata');
assert.ok(editor.includes('<span className="nome-integratore-editor">{supp.nome}</span>'), 'nome integratore dedicato');
assert.ok(
  css.includes('label.integratore-editor { display: flex; align-items: center; gap: 6px; flex: 1 1 0; min-width: 0; margin-bottom: 0; cursor: pointer; }'),
  'nome allineato in verticale alla casella',
);
assert.ok(
  css.includes('input.casella-integratore-editor { flex: 0 0 auto; width: 14px; height: 14px; min-height: 0; margin: 0; padding: 0; }'),
  'casella a spunta senza altezza che sposti il nome',
);
assert.ok(css.includes('.nome-integratore-editor { font-size: 11.5px; font-weight: 700; line-height: 1.2; }'), 'nome integratore carattere ridotto in grassetto');
assert.ok(!cliente.includes('nome-integratore-editor'), 'cliente senza nome integratore editor');

// Note Attivazione/Defaticamento: una riga, si adattano allo spessore
// del resto; swipe interno per il resto del testo, salvataggio uguale.
assert.ok(editor.includes('<textarea className="nota-attivazione-editor" rows={1}'), 'nota una riga sola');
assert.ok(editor.includes('nota: e.target.value, notaAperta: true'), 'salvataggio nota invariato');
assert.ok(
  css.includes('textarea.nota-attivazione-editor { font-size: 12.5px; line-height: 1.2; height: calc(1.2em + 12px); min-height: 0; padding: 5px 6px; resize: none; overflow-y: auto; -webkit-overflow-scrolling: touch; overscroll-behavior: contain; }'),
  'nota stessa altezza degli altri riquadri, swipe interno',
);
assert.ok(!cliente.includes('nota-attivazione-editor'), 'cliente senza nota editor');

// Tutte le x di cancellazione dell'editor si adattano alla riga:
// macro, programma, esercizio, attivazione/defaticamento, prossimo
// check e note/feedback (solo compatta, cioe solo editor).
assert.ok(editor.includes('className="x x-riga-editor" onClick={() => rimuoviRiga(\'kcal\', i)}'), 'x macro adattata');
assert.ok(editor.includes('className="x x-riga-editor" aria-label={`Rimuovi programma ${pr.nome}`}'), 'x programma adattata');
assert.ok(editor.includes('className="x x-riga-editor" aria-label="Rimuovi esercizio"'), 'x esercizio adattata');
assert.ok(editor.includes('className="x x-riga-editor" aria-label="Rimuovi riga" onClick={() => rimuoviRiga(sezione, i)}'), 'x attivazione/defaticamento adattata');
assert.ok(editor.includes('className="x x-riga-editor x-prossimo-check-editor"'), 'x prossimo check adattata');
assert.ok(note.includes("className={compatta ? 'x x-riga-editor' : undefined}"), 'x nota solo editor adattata');
assert.ok(note.includes('width: 16, height: 16'), 'x nota cliente invariata');
assert.ok(
  css.includes('button.x.x-riga-editor { background: none; border: none; font-size: 11px; font-weight: 800; line-height: 1; width: auto; min-width: 0; height: 1em; min-height: 0; padding: 0 3px; display: inline-flex; align-items: center; justify-content: center; vertical-align: middle; }'),
  'x altezza 1em, nessun minimo che allunghi la riga, centrata in verticale',
);
assert.ok(
  css.includes('.scheda-editor .tabella td:has(> textarea.nota-attivazione-editor), .scheda-editor .tabella td:has(> button.x.x-riga-editor) { vertical-align: middle; }'),
  'nota e x centrate in verticale nella riga',
);
// La x del prossimo check resta alta quanto il riquadro orario (30px):
// si adatta alla riga senza modificarne lo spessore.
assert.ok(
  css.includes('button.x.x-riga-editor.x-prossimo-check-editor { align-self: end; height: 30px; margin-bottom: 0; }'),
  'x prossimo check alta quanto il riquadro orario',
);
assert.ok(!cliente.includes('x-riga-editor'), 'cliente senza x editor');

console.log('test-editor-allineamenti: ok');
