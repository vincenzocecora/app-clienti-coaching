// Editor, Integrazione: dosaggi modificabili con lo stesso carattere e
// la stessa impostazione dei riquadri di Attivazione e Defaticamento
// (carattere piccolo, poche righe visibili, swipe col dito dentro il
// riquadro per vedere il resto), niente doppione fisso sotto il nome
// degli integratori. Scheda cliente e resto invariati.
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

const radice = new URL('../', import.meta.url);
const editor = readFileSync(new URL('components/SchedaEditor.js', radice), 'utf8');
const cliente = readFileSync(new URL('components/SchedaView.js', radice), 'utf8');
const css = readFileSync(new URL('app/globals.css', radice), 'utf8');

// Niente doppione fisso (dose non modificabile) sotto il nome: resta
// solo checkbox e nome. La dose standard continua a precompilare il
// dosaggio modificabile alla selezione, come prima.
assert.ok(!editor.includes('<span className="etichetta">{supp.dose}</span>'), 'niente doppione fisso sotto il nome');
assert.ok(editor.includes('<span className="nome-integratore-editor">{supp.nome}</span>'), 'solo nome integratore, in grassetto');
assert.ok(
  editor.includes("if (selezionato) return { ...r, selezionato: true, note: r.note || dose };"),
  'dose standard precompilata nel dosaggio modificabile come prima',
);

// Dosaggio modificabile: textarea a poche righe (2, come le note di
// Attivazione/Defaticamento), non piu campo che si allunga da solo.
assert.ok(
  editor.includes('<textarea className="dosaggio-integrazione-editor" rows={2} value={riga.note || \'\'}'),
  'dosaggio in textarea rows=2 come le note attivazione/defaticamento',
);
assert.ok(editor.includes('placeholder="Quantità e modalità"'), 'placeholder dosaggio invariato');
assert.ok(editor.includes('aria-label={`Dosaggio ${supp.nome}`}'), 'aria dosaggio');
assert.ok(
  editor.includes("{riga.selezionato && ("),
  'dosaggio mostrato solo se integratore selezionato, come prima',
);

// Stesso carattere e stessa impostazione dei riquadri di Attivazione e
// Defaticamento: textarea delle tabelle 12.5px, padding 5px 6px,
// min-height 0; swipe verticale dentro il riquadro per il resto.
assert.ok(
  css.includes('.tabella input, .tabella select, .tabella textarea { font-size: 12.5px; }'),
  'riferimento carattere attivazione/defaticamento',
);
assert.ok(css.includes('.tabella textarea { min-height: 0; padding: 5px 6px; }'), 'riferimento riquadro attivazione/defaticamento');
assert.ok(
  css.includes(
    'textarea.dosaggio-integrazione-editor { flex: 1 1 0; min-width: 0; width: auto; font-size: 12.5px; line-height: 1.35; min-height: 0; padding: 5px 6px; resize: none; overflow-y: auto; -webkit-overflow-scrolling: touch; overscroll-behavior: contain; }',
  ),
  'dosaggio carattere piccolo, poche righe, swipe dentro il riquadro',
);
// La regola mobile generale (16px) non deve ingrandire il dosaggio:
// il selettore con classe batte quello per elemento.
assert.ok(css.indexOf('textarea.dosaggio-integrazione-editor') < css.indexOf('@media (max-width: 600px)'), 'regola dosaggio dedicata presente');

// Nota Attivazione/Defaticamento invariata (il riferimento resta quello).
assert.ok(
  editor.includes('<td><textarea className="nota-attivazione-editor" rows={1} value={r.nota || \'\'} onChange={(e) => aggiornaRiga(sezione, i, { nota: e.target.value, notaAperta: true })} placeholder="Nota" aria-label="Nota" /></td>'),
  'nota attivazione/defaticamento una riga, si adatta allo spessore del resto',
);

// Scheda cliente invariata: integrazione in sola lettura come prima.
assert.ok(cliente.includes('<h2>Integrazione</h2>'), 'integrazione cliente invariata');
assert.ok(!cliente.includes('dosaggio-integrazione-editor'), 'classe dosaggio solo editor');

console.log('test-editor-integrazione: ok');
