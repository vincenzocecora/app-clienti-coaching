// Note generali allenamento: le note inserite dal coach dall'editor
// restano fissate in alto con etichetta "Coach" al posto di
// sett1/sett2/ecc.; sotto, in ordine, le note del cliente con
// sett{n}. Feedback macro editor recente in alto; resto invariato.
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

const radice = new URL('../', import.meta.url);
const note = readFileSync(new URL('components/NoteGenerali.js', radice), 'utf8');
const editor = readFileSync(new URL('components/SchedaEditor.js', radice), 'utf8');
const cliente = readFileSync(new URL('components/SchedaView.js', radice), 'utf8');
const paginaCliente = readFileSync(new URL('app/cliente/scheda/[id]/page.js', radice), 'utf8');
const conta = (testo, ago) => testo.split(ago).length - 1;

// Solo l'inserimento dall'editor marca la nota come del coach.
assert.ok(
  editor.includes("noteGenerali: [...(p.noteGenerali || []), nota]") && editor.includes("autore: 'coach'") && !editor.includes('onNotaCoachInserita'),
  'editor: nota generale marcata Coach',
);
assert.equal(conta(editor, "autore: 'coach'"), 1, 'solo note generali marcate Coach');
assert.ok(
  paginaCliente.includes('noteGenerali: [...(pr.noteGenerali || []), { settimana, testo }]'),
  'cliente: nota senza autore, resta sett{n}',
);

// Coach in alto solo nelle Note generali del programma, cliente ed
// editor (quindi anche ANTEPRIMA CLIENTE).
assert.ok(cliente.includes('<NoteGenerali titolo={`Note generali ${pr.nome}`} coachInAlto note={pr.noteGenerali}'), 'scheda cliente: Note generali con lettera programma e coach in alto');
assert.ok(editor.includes('<NoteGenerali compatta titolo={`Note generali ${pr.nome}`} coachInAlto note={pr.noteGenerali}'), 'editor: Note generali con lettera programma e coach in alto');
assert.equal(conta(cliente, 'coachInAlto'), 1, 'cliente: solo note generali programma');
assert.equal(conta(editor, 'coachInAlto'), 1, 'editor: solo note generali programma');

// Ordinamento: prima le note Coach, poi le altre in ordine originale;
// eliminazione sempre sull'indice originale della nota.
assert.ok(
  note.includes("...elenco.filter(({ n }) => n?.autore === 'coach'), ...elenco.filter(({ n }) => n?.autore !== 'coach')"),
  'note Coach fissate in alto, cliente sotto',
);
assert.ok(note.includes('noteTendina.map(rigaNota)') && note.includes('noteCoach.map(rigaNota)'), 'indice originale conservato');
assert.ok(note.includes('onClick={() => setNotaDaEliminare(i)}'), 'eliminazione nota giusta anche da riordinata');

// Etichetta "Coach" al posto di sett{n} solo per le note del coach;
// linea di separazione tra note Coach e note del cliente.
assert.ok(
  note.includes("{coachInAlto && n?.autore === 'coach' ? 'Coach' : `${etichettaSettimana(n.settimana)}${conFame && formattaDataOra(n?.dataOra) ? ` · ${formattaDataOra(n.dataOra)}` : ''}`}"),
  'etichetta Coach, cliente sett{n} 1-6 senza check (feedback nuovi con data punto 21)',
);
assert.ok(note.includes("border: '1px solid var(--bordo)'"), 'linea tra note Coach e cliente');

console.log('test-note-generali-coach: ok');
