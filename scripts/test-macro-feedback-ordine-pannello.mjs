// Macro feedback: editor e pannello coach dal più recente in alto al
// più vecchio in basso. Solo nel pannello formato compatto s{n} F,
// macro neri K/C/P/G in grassetto, media (M) con più schemi,
// commento sotto piccolo grigio, cancellazione come Pesi inviati.
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

const radice = new URL('../', import.meta.url);
const note = readFileSync(new URL('components/NoteGenerali.js', radice), 'utf8');
const editor = readFileSync(new URL('components/SchedaEditor.js', radice), 'utf8');
const cliente = readFileSync(new URL('components/SchedaView.js', radice), 'utf8');
const coach = readFileSync(new URL('app/coach/page.js', radice), 'utf8');
const conta = (testo, ago) => testo.split(ago).length - 1;

// Editor: solo Feedback su macro e kcal recente in alto; cliente invariato.
assert.ok(editor.includes('<NoteGenerali compatta titolo="Feedback su macro e kcal" conFame recentiInAlto note={dati.feedbackMacro}'), 'editor feedback recente in alto');
assert.equal(conta(editor, 'recentiInAlto'), 1, 'editor: recentiInAlto solo feedback macro');
assert.equal(conta(cliente, 'recentiInAlto'), 0, 'scheda cliente invariata');
assert.ok(note.includes('? [...elenco].reverse()'), 'elenco invertito recente->vecchio');
assert.ok(note.includes('noteTendina.map(rigaNota)') && note.includes('noteCoach.map(rigaNota)'), 'indice originale conservato per eliminazione');

// Pannello: cronologici invertiti, recente in alto.
assert.ok(coach.includes('{[...mieiMacroCronologici].reverse().map((f) => {'), 'pannello feedback recente in alto');
assert.ok(!coach.includes('{mieiMacro.map((f, i) => ('), 'vecchio elenco pannello rimosso');

// Formato compatto: s{n} attaccato a F in grassetto, macro neri con
// K/C/P/G in grassetto e (M) solo con più schemi.
assert.ok(coach.includes("s{settimanaVistaDaAssoluta(f.settimana, !f.scheda?.dati?.prossimoCheck?.data) ?? '—'}</strong>"), 'etichetta s{n} nel pannello, 1-6 senza check');
assert.ok(coach.includes('<strong>F</strong> {parti.fame}/10'), 'F in grassetto al posto di Fame');
assert.ok(coach.includes("<strong>K</strong>{macro.k}{' '}<strong>C</strong>{macro.c}{' '}<strong>P</strong>{macro.p}{' '}<strong>G</strong>{macro.g}{macro.media ? ' (M)' : ''}"), 'K/C/P/G grassetto, valori neri, (M) a destra');
assert.ok(coach.includes('media: righe.length > 1'), '(M) solo con più schemi');
assert.ok(coach.includes('Math.round(presenti.reduce((somma, v) => somma + v, 0) / presenti.length)'), 'media valori schemi');
assert.ok(coach.includes("color: '#000', fontSize: 12"), 'riga macro nera, font corpo audit B6');

// Commento sotto, piccolo e grigio; Fame separata dal commento.
assert.ok(coach.includes("marginLeft: 28, color: '#555', fontSize: 11"), 'commento sotto piccolo grigio ruolo audit B3');
assert.ok(coach.includes('partiFeedbackMacro(f.testo)'), 'separazione Fame/commento');

// Cancellazione come Pesi inviati: × bordeaux senza riquadro,
// conferma sul posto, nessuna cancellazione immediata dalla ×.
assert.ok(coach.includes('const [confermaEliminaMacroFeedback, setConfermaEliminaMacroFeedback] = useState(null);'), 'stato conferma feedback');
assert.ok(coach.includes('onClick={() => setConfermaEliminaMacroFeedback(f.chiave)}'), '× apre conferma sul posto');
assert.ok(coach.includes('onElimina={() => eliminaMacroFeedback(f.scheda, f.idx)}'), 'Elimina cancella feedback giusto');
assert.ok(coach.includes('onAnnulla={() => setConfermaEliminaMacroFeedback(null)}'), 'Annulla chiude conferma');
// Stesso schema di Pesi inviati: Elimina e Annulla affiancati sulla
// stessa riga, mai in colonna; testo solo Elimina in entrambe.
assert.equal(conta(coach, '<ConfermaEliminaRiga'), 3, 'chat, pesi e macro feedback: conferma riga unica');
assert.ok(!coach.includes("flexDirection: 'column', alignItems: 'flex-end', gap: 2"), 'niente conferma macro feedback in colonna');
assert.ok(!coach.includes('>Conferma elimina</button>'), 'niente Conferma elimina in pesi/macro feedback');
assert.ok(!coach.includes('onClick={() => eliminaMacroFeedback(f.scheda, f.idx)} aria-label="Elimina macro feedback"'), '× non cancella subito');

console.log('test-macro-feedback-ordine-pannello: ok');
