// Punto 3 audit anomalie: eliminazioni a due livelli, una sola
// regola. A importante/irreversibile = pop-up centrale argento
// (Annulla bianco / Elimina bordeaux, conseguenza nel
// sottotitolo). B riga piccola = Elimina sottolineato bordeaux /
// Annulla grigio affiancati sulla stessa riga. Swipe alimenti
// approvato invariato. Vecchi cinque meccanismi e vecchie
// diciture eliminati, nessuna regola doppia.
import assert from 'node:assert/strict';
import { readFileSync, readdirSync } from 'node:fs';

const leggi = (p) => readFileSync(new URL(`../${p}`, import.meta.url), 'utf8');
const componente = leggi('components/ConfermaEliminazione.js');
assert.ok(componente.includes("testoAnnulla=\"Annulla\" testoConferma=\"Elimina\""), 'centrale: testi unici Elimina/Annulla');
assert.ok(componente.includes("color: suBordeaux ? '#fff' : '#4d0000'"), 'riga: Elimina bordeaux (bianco su bordeaux)');
assert.ok(componente.includes("color: suBordeaux ? '#D8D8D8' : '#555'"), 'riga: Annulla grigio sistema');
assert.ok(componente.includes('textDecoration: \'underline\''), 'riga: Elimina sottolineato');

// A: superfici importanti usano il centrale unico.
for (const [file, minimo] of [
  ['app/coach/page.js', 5], // cliente/scheda -> Cestino, definitiva x2, svuota
  ['app/coach/scheda/[id]/page.js', 1], // programmazione editor
  ['components/SchedaEditor.js', 1], // programma intero
  ['components/NoteGenerali.js', 1],
  ['components/DatabaseAlimenti.js', 1],
  ['components/GiornateSalvate.js', 1],
  ['components/CalcolatriceMacro.js', 2], // alimento creato + tutti i creati
]) {
  const testo = leggi(file);
  assert.ok((testo.match(/<ConfermaEliminaCentrale/g) || []).length >= minimo, `${file}: centrale eliminazione`);
}
// Conseguenza nel sottotitolo, mai nel tasto.
const pannello = leggi('app/coach/page.js');
assert.ok(pannello.includes('va nel Cestino: da lì puoi ripristinarlo'), 'cliente: Cestino nel sottotitolo');
assert.ok(pannello.includes('sarà eliminato definitivamente'), 'cliente definitiva nel sottotitolo');
assert.ok(pannello.includes('saranno eliminati definitivamente'), 'svuota Cestino nel sottotitolo');

// B: righe piccole usano la conferma riga unica.
for (const [file, minimo] of [
  ['app/coach/page.js', 3], // messaggio, pesata, macro feedback
  ['components/CalendarioCoach.js', 2], // appuntamento, ombra storico
  ['components/PromemoriaPesoCoach.js', 1],
  ['components/SchedaEditor.js', 4], // kcal, esercizio, prossimo check, attivazione
  ['components/CalcolatriceMacro.js', 1], // spuntino extra
]) {
  const testo = leggi(file);
  assert.ok((testo.match(/<ConfermaEliminaRiga/g) || []).length >= minimo, `${file}: conferma riga`);
}
// Niente pop-up sul posto per calendario/promemoria eliminazioni.
assert.equal((leggi('components/CalendarioCoach.js').match(/<PopupSulPosto/g) || []).length, 1, 'calendario: solo pop-up orario');
assert.ok(!leggi('components/PromemoriaPesoCoach.js').includes('<PopupSulPosto'), 'promemoria: niente pop-up');
// Editor: nessuna x cancella subito.
const editor = leggi('components/SchedaEditor.js');
assert.ok(!editor.includes("onClick={() => rimuoviRiga('kcal', i)}"), 'x kcal non cancella subito');
assert.ok(!editor.includes('onClick={() => rimuoviRiga(sezione, i)}'), 'x attivazione non cancella subito');
assert.ok(editor.includes('setProgrammaDaEliminare(pi)'), 'x programma apre centrale');

// Swipe alimenti: gesto approvato, stessa scritta/bordeaux.
const swipe = leggi('components/SwipeElimina.js');
assert.ok(swipe.includes('Elimina') && swipe.includes('#4d0000'), 'swipe alimenti Elimina bordeaux');

// Vecchie diciture/meccanismi assenti in tutta l'app.
const sorgenti = [];
for (const dir of ['app', 'components']) {
  const cammina = (d) => {
    for (const voce of readdirSync(new URL(`../${d}`, import.meta.url), { withFileTypes: true })) {
      if (voce.isDirectory()) cammina(`${d}/${voce.name}`);
      else if (voce.name.endsWith('.js')) sorgenti.push(`${d}/${voce.name}`);
    }
  };
  cammina(dir);
}
for (const file of sorgenti) {
  const testo = leggi(file);
  for (const vietata of ['Conferma elimina definitiva', 'Elimina tutto', '→ Cestino', '>Rimuovi<', 'Rimozione…', 'Rimuovere appuntamento?', 'Rimuovere dal promemoria?']) {
    assert.ok(!testo.includes(vietata), `${file}: vecchia dicitura ${vietata}`);
  }
}
console.log('test-eliminazioni-due-livelli: ok');
