// Editor: Kg e REPC allineati in alto agli altri riquadri della riga;
// intestazione REPC solo editor, scheda cliente resta "Rep chiuse".
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

const radice = new URL('../', import.meta.url);
const editor = readFileSync(new URL('components/SchedaEditor.js', radice), 'utf8');
const cliente = readFileSync(new URL('components/SchedaView.js', radice), 'utf8');
const css = readFileSync(new URL('app/globals.css', radice), 'utf8');

assert.ok(editor.includes('className="tabella tabella-editor-programma"'), 'tabella editor dedicata');
assert.ok(editor.includes('<th>Kg</th><th>REPC</th>'), 'intestazione editor Kg/REPC');
assert.ok(!editor.includes('<th>Rep chiuse</th>'), 'niente Rep chiuse nell editor');
assert.ok(editor.includes('ariaLabel={`REPC ${e.nome || \'\'}`}'), 'aria REPC editor');
assert.ok(
  css.includes('.tabella.tabella-editor-programma td:has(> textarea.input-kg-rep) { vertical-align: top; }'),
  'Kg/REPC editor allineati in alto alla riga',
);
// Cliente invariata: intestazione e allineamento centrale esistenti.
assert.ok(cliente.includes('<th>Kg</th><th>Rep chiuse</th>'), 'cliente resta Rep chiuse');
assert.ok(css.includes('.tabella td:has(> textarea.input-kg-rep) { vertical-align: middle; }'), 'cliente invariata');

console.log('test-editor-kg-repc: ok');
