// Editor cliente/data dentro schermo; calendario coach tre lineette
// attivi/disattivati, ricerca attivi/disattivati, riga ricerca in
// cima agli appuntamenti senza diciture grigie, slide mese swipe e
// tasti; calendario storico Calcolatrice slide tasti e scorrimento,
// tasti piccoli come pannello coach, bordo inferiore che segue.
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { clientiCalendario, suggerimentiClientiCalendario } from '../lib/calendario-coach.js';
const radice = new URL('../', import.meta.url);
const css = readFileSync(new URL('app/globals.css', radice), 'utf8');
const calendario = readFileSync(new URL('components/CalendarioCoach.js', radice), 'utf8');
const calcolatrice = readFileSync(new URL('components/CalcolatriceMacro.js', radice), 'utf8');

// Editor: data scheda contenuta nello schermo.
assert.ok(css.includes('grid-template-columns: minmax(0, 1fr) minmax(0, 138px)'), 'data scheda contenuta dentro schermo');
assert.ok(css.includes('grid-template-columns: minmax(0, 138px) minmax(0, 138px) 24px'), 'prossimo data/orario stessa dimensione');
assert.equal(calendario.split('<TastoOrarioScroll').length - 1, 1, 'scroll solo aggiunta, pop-up elenco');
assert.ok(!calendario.includes('RotellaOrario'), 'niente rotella orario fissati');
assert.ok(css.includes('.griglia-cliente-data-editor > div { min-width: 0; }'), 'colonne cliente/data contenute');

// Ricerca calendario: attivi e disattivati, mai pending/cestinati.
const clienti = [
  { id: '1', nome: 'Mario Attivo', email: 'a@x.it', ruolo: 'cliente', stato: 'approved' },
  { id: '2', nome: 'Mario Disattivato', email: 'd@x.it', ruolo: 'cliente', stato: 'disabled' },
  { id: '3', nome: 'Mario Attesa', email: 'p@x.it', ruolo: 'cliente', stato: 'pending' },
];
const voci = clientiCalendario(clienti, [], []);
assert.deepEqual(voci.map((v) => v.cliente.id), ['1', '2'], 'elenco solo attivi e disattivati');
assert.deepEqual(suggerimentiClientiCalendario(voci, 'Mario').map((v) => v.cliente.id), ['1', '2'], 'ricerca attivi e disattivati');

// Tre lineette a sinistra della ricerca, elenco diviso.
assert.ok(calendario.includes('aria-label="Elenco clienti attivi e disattivati"'), 'tasto tre lineette');
assert.ok(calendario.indexOf('Elenco clienti attivi') < calendario.indexOf('aria-label="Cliente"'), 'tre lineette a sinistra ricerca');
assert.ok(calendario.includes("'Clienti attivi', elencoAttivi") && calendario.includes("'Clienti disattivati', elencoDisattivati"), 'elenco diviso attivi/disattivati');
assert.ok(calendario.includes("voce.cliente.stato === 'disabled' ? 'Disattivato' : 'Attivo'"), 'stato nei suggerimenti ricerca');

// Riga elenco/ricerca/orario/+ in cima agli appuntamenti, niente
// titolo Aggiungi appuntamento né diciture grigie.
assert.ok(calendario.indexOf('aria-label="Cliente"') < calendario.indexOf('delGiorno.map'), 'riga ricerca sopra appuntamenti');
assert.ok(!calendario.includes('>Aggiungi appuntamento</h4>'), 'titolo eliminato');
for (const dicitura of ['Nel giorno selezionato sopra:', 'Con scheda si sincronizza con il Prossimo check; senza', 'Scorri sul calendario: mese precedente']) {
  assert.ok(!calendario.includes(dicitura), `dicitura grigia eliminata: ${dicitura}`);
}

// Slide mese calendario coach: swipe e tasti laterali stessa via.
assert.ok(css.includes('@keyframes slide-mese-avanti') && css.includes('@keyframes slide-mese-indietro'), 'animazioni slide mese');
assert.ok(calendario.includes('setSlideMese(delta)'), 'slide da cambiaMese (swipe e tasti)');
assert.ok(calendario.includes("meseAnimRef.current?.animate"), 'slide coach senza ricreare griglia');
assert.ok(calendario.includes('onClick={() => cambiaMese(-1)}') && calendario.includes('cambiaMese(dx < 0 ? 1 : -1)'), 'tasti e swipe coach');

// Calcolatrice storico: slide tasti e scorrimento, tasti piccoli
// come pannello coach (40px, carattere 13, gap 3), bordo segue.
assert.ok(calcolatrice.includes('setSlideMeseCalendario(delta)'), 'slide calcolatrice da cambiaMeseCalendario');
assert.ok(calcolatrice.includes("slideMeseCalendario > 0 ? 'slide-mese-avanti'"), 'classe slide calcolatrice');
assert.ok(calcolatrice.includes('cambiaMeseCalendario(-1)') && calcolatrice.includes('cambiaMeseCalendario(1)'), 'tasti e swipe calcolatrice');
assert.ok(calcolatrice.includes('height: 40,'), 'tasti storico altezza pannello coach');
assert.ok(calcolatrice.includes("flex: '1 0 calc((100% - 18px) / 7)'"), 'gap storico compatto');
assert.ok(calcolatrice.includes("padding: '12px 12px 12px'"), 'bordo inferiore segue contenuto');
console.log('test-calendari-slide-elenco ok');
