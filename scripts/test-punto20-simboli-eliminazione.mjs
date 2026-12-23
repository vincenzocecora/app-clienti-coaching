// Punto 20 audit anomalie 2026-12-23 (approvato da Vincenzo):
// simboli eliminazione con un solo componente e una sola regola.
// Simbolo unico × (vecchio ✕ eliminato), due misure dichiarate
// (compatta 11 chat/righe editor/note compatte, riga 15 pesi/
// macro feedback/Alimentazione/calendario/promemoria/
// programmazione/note normali), colore secondo il fondo
// (bordeaux su chiaro, bianco su bordeaux, grigio #888 solo
// storico). Ruoli separati dichiarati: svuota ricerca × 15
// grigia, chiusura calendario × 20 bordeaux. Vecchie definizioni
// eliminate, nessuna regola doppia.
import assert from 'node:assert/strict';
import { readFileSync, readdirSync, statSync } from 'node:fs';

const radice = new URL('../', import.meta.url);
const leggi = (p) => readFileSync(new URL(p, radice), 'utf8');

function fileSorgente(dir) {
  return readdirSync(new URL(dir, radice)).flatMap((nome) => {
    const percorso = `${dir}/${nome}`;
    if (statSync(new URL(percorso, radice)).isDirectory()) return fileSorgente(percorso);
    return /\.(js|css)$/.test(nome) ? [percorso] : [];
  });
}
const sorgenti = ['app', 'components', 'lib'].flatMap(fileSorgente);
assert.ok(sorgenti.length > 50, 'scansione su tutta l’app');

// Componente unico: misure, colori e simbolo.
const tastoX = leggi('components/TastoX.js');
assert.ok(tastoX.includes('compatta: 11'), 'compatta 11');
assert.ok(tastoX.includes('riga: 15'), 'riga 15');
assert.ok(tastoX.includes('svuota: 15'), 'svuota ricerca 15 dichiarata');
assert.ok(tastoX.includes('chiusura: 20'), 'chiusura calendario 20 dichiarata');
assert.ok(tastoX.includes("? '#fff'"), 'bianco su bordeaux');
assert.ok(tastoX.includes("? '#888'"), 'grigio attenuato storico/svuota');
assert.ok(tastoX.includes(": '#4d0000'"), 'bordeaux su chiaro');
assert.ok(tastoX.includes("height: '1em'"), 'compatta si adatta alla riga senza cambiarne lo spessore');
assert.ok(tastoX.includes('data-tasto-x={variante}'), 'variante dichiarata nel DOM');

// Il simbolo × a schermo vive solo nel componente unico e il
// vecchio ✕ non esiste piu' in nessuna schermata (solo il
// commento storico nel componente lo nomina).
for (const percorso of sorgenti) {
  const testo = leggi(percorso);
  if (percorso !== 'components/TastoX.js') {
    assert.ok(!testo.includes('✕'), `${percorso}: vecchio ✕ eliminato`);
    assert.ok(!/>×</.test(testo), `${percorso}: × fuori dal componente unico`);
  }
  assert.ok(!testo.includes('x-riga-editor {'), `${percorso}: vecchia classe x editor eliminata`);
  assert.ok(!/className="x[ "]/.test(testo), `${percorso}: vecchia classe .x eliminata`);
}
const css = leggi('app/globals.css');
assert.ok(!/^\.x \{/m.test(css), 'regola .x globale eliminata');
assert.ok(!css.includes('.x { min-width: 44px'), 'minimi .x eliminati');
assert.ok(css.includes('button[data-tasto-x="compatta"]'), 'centratura riga editor sul componente unico');

// Migrazioni approvate, posto per posto.
const coach = leggi('app/coach/page.js');
assert.ok(coach.includes('<TastoX variante="compatta" suBordeaux={msg.lato === \'coach\'}'), 'chat compatta, bianco su bordeaux e bordeaux su grigio');
assert.ok(coach.includes('<TastoX aria-label="Elimina pesata"'), 'pesi riga 15 bordeaux');
assert.ok(coach.includes('<TastoX aria-label="Elimina macro feedback"'), 'macro feedback riga 15 bordeaux');

const editor = leggi('components/SchedaEditor.js');
assert.ok(editor.includes('<TastoX onClick={onEliminaProgrammazione}'), 'programmazione × riga 15, niente ✕ 16');
assert.equal((editor.match(/<TastoX variante="compatta"/g) || []).length, 5, 'righe editor compatte 11');

const note = leggi('components/NoteGenerali.js');
assert.ok(note.includes("variante={compatta ? 'compatta' : 'riga'}"), 'note compatta 11 editor, riga 15 normale, bordeaux');

const calendario = leggi('components/CalendarioCoach.js');
assert.ok(calendario.includes('<TastoX\n                suBordeaux'), 'appuntamento bianco su bordeaux riga 15');
assert.ok(calendario.includes('<TastoX\n                attenuata'), 'storico grigio attenuato riga 15');

const promemoria = leggi('components/PromemoriaPesoCoach.js');
assert.ok(promemoria.includes('<TastoX'), 'promemoria peso × unica');
assert.ok(!promemoria.includes('fontSize: 20'), 'promemoria da 20 a riga 15');

const campo = leggi('components/CampoRicerca.js');
assert.ok(campo.includes('variante="svuota"'), 'svuota ricerca ruolo separato dichiarato');

const alimentazioneUi = leggi('components/alimentazione-ui.js');
assert.ok(alimentazioneUi.includes("import TastoX from './TastoX';"), 'chiusura calendario dal componente unico');
assert.ok(!alimentazioneUi.includes('export function TastoX'), 'vecchia definizione TastoX Alimentazione eliminata');
assert.ok(alimentazioneUi.includes('variante="chiusura"'), 'chiusura calendario × 20 bordeaux dichiarata');
for (const f of ['components/DatabaseAlimenti.js', 'components/GiornateSalvate.js', 'components/GeneratoreAlimentare.js', 'components/CalcolatriceMacro.js']) {
  assert.ok(leggi(f).includes("import TastoX from './TastoX';"), `${f}: × dal componente unico, bordeaux su chiaro`);
}

console.log('test-punto20-simboli-eliminazione: ok');
