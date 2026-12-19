// Editor, Integrazione: righe assottigliate con carattere di nomi e
// dosaggi ridotto insieme allo spessore; dosaggio basso con una riga
// visibile e swipe col dito dentro il riquadro per vedere il resto,
// niente doppione fisso sotto il nome degli integratori. Scheda
// cliente e resto invariati.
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

// Riga assottigliata dedicata, dosaggio modificabile a una riga
// visibile, non piu campo che si allunga da solo.
assert.ok(editor.includes('<div key={supp.nome} className="riga-integrazione-editor">'), 'riga integrazione dedicata');
assert.ok(
  editor.includes('<textarea className="dosaggio-integrazione-editor" rows={1} value={riga.note || \'\'}'),
  'dosaggio in textarea rows=1, una riga visibile',
);
assert.ok(editor.includes('placeholder="Quantità e modalità"'), 'placeholder dosaggio invariato');
assert.ok(editor.includes('aria-label={`Dosaggio ${supp.nome}`}'), 'aria dosaggio');
assert.ok(
  editor.includes("{riga.selezionato && ("),
  'dosaggio mostrato solo se integratore selezionato, come prima',
);

// Spessore ridotto e carattere ridotto insieme: riga compatta,
// nome 11.5px in grassetto allineato alla casella da 14px, dosaggio
// alto 28px con carattere 11.5px e swipe verticale per il resto.
assert.ok(
  css.includes('.riga-integrazione-editor { display: flex; gap: 8px; align-items: center; margin-bottom: 6px; }'),
  'riga integrazione assottigliata e compatta',
);
assert.ok(css.includes('input.casella-integratore-editor { flex: 0 0 auto; width: 14px; height: 14px; min-height: 0; margin: 0; padding: 0; }'), 'casella integratore ridotta');
assert.ok(css.includes('.nome-integratore-editor { font-size: 11.5px; font-weight: 700; line-height: 1.2; }'), 'nome integratore carattere ridotto in grassetto');
assert.ok(
  css.includes(
    'textarea.dosaggio-integrazione-editor { flex: 1 1 0; min-width: 0; width: auto; height: 28px; font-size: 11.5px; line-height: 1.2; min-height: 0; padding: 3px 6px; resize: none; overflow-y: auto; -webkit-overflow-scrolling: touch; overscroll-behavior: contain; }',
  ),
  'dosaggio basso, carattere ridotto, swipe dentro il riquadro',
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
assert.ok(!cliente.includes('riga-integrazione-editor'), 'riga assottigliata solo editor');

console.log('test-editor-integrazione: ok');
