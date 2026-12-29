// Punto 6 audit anomalie: chat cliente/coach speculari, un solo
// componente (components/ChatUnica.js), vecchie regole eliminate.
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

const radice = new URL('../', import.meta.url);
const leggi = (file) => readFileSync(new URL(file, radice), 'utf8');
const chat = leggi('components/ChatUnica.js');
const cliente = leggi('app/cliente/page.js');
const coach = leggi('app/coach/page.js');
const css = leggi('app/globals.css');
const contatore = leggi('components/ContatoreMessaggioChat.js');

// Bolla unica: proprio destra bordeaux/bianco, altro sinistra
// #D8D8D8/nero, bolle 12, data 10, evidenziazioni speculari.
assert.ok(chat.includes("alignSelf: proprio ? 'flex-end' : 'flex-start'"), 'propri destra, altro sinistra');
assert.ok(chat.includes("background: proprio ? GRADIENTE_ARGENTO : GRADIENTE_BORDEAUX"), 'proprio bordeaux, altro grigio sistema');
assert.ok(chat.includes("color: proprio ? '#4d0000' : '#fff'"), 'testo proprio bianco, altro nero');
assert.ok(chat.includes('fontSize: 12') && chat.includes('lineHeight: 1.25'), 'bolle 12/1.25');
assert.ok(chat.includes("fontSize: 10, color: proprio ? '#555' : '#D8D8D8'"), 'data 10 grigi sistema');
assert.ok(chat.includes("coloreEvidenziazione={proprio ? '#4d0000' : '#fff'}"), 'evidenziazioni bianco su bordeaux, bordeaux su grigio');
assert.ok(chat.includes('borderRadius: 10') && chat.includes("padding: '6px 9px'"), 'geometria bolla unica');

// Campo unico: 13 alto 31, placeholder unico, contatore, Invia
// bordeaux, Invio invia / Maiusc+Invio a capo, blocco oltre limite.
assert.ok(chat.includes('placeholder="Scrivi un messaggio…"'), 'placeholder unico');
assert.ok(chat.includes('fontSize: 13, height: 31, minHeight: 31'), 'campo 13 alto 31');
assert.ok(chat.includes('<ContatoreMessaggioChat testo={valore} />'), 'contatore unico');
assert.ok(chat.includes("background: GRADIENTE_ARGENTO") && chat.includes("testoTastoInAzione(invioInCorso, 'Invio…', 'Invia')"), 'tasto Invia bordeaux');
assert.ok(chat.includes("e.key === 'Enter' && !e.shiftKey"), 'Invio invia, Maiusc+Invio a capo');
assert.ok(chat.includes('disabled={invioInCorso || troppoLungo}'), 'invio bloccato in corso/oltre limite');
assert.ok(chat.includes('onSubmit={(e) => { e.preventDefault(); onInvia(); }}'), 'form submit unico');
assert.ok(chat.includes('<StatoVuoto>Nessun messaggio.</StatoVuoto>'), 'stato vuoto unico (Punto 13)');
assert.ok(contatore.includes("'#888'") && !contatore.includes("'#777'"), 'contatore grigio sistema');

// Entrambe le chat usano il componente unico, anteprime comprese.
for (const [nome, sorgente] of [['cliente', cliente], ['coach', coach]]) {
  assert.ok(sorgente.includes("from '../../components/ChatUnica'"), `${nome}: ChatUnica`);
  assert.ok(sorgente.includes('<BollaChat'), `${nome}: bolla unica`);
  assert.ok(sorgente.includes('<CampoInvioChat'), `${nome}: campo unico`);
  assert.ok(sorgente.includes('<StatoVuotoChat />'), `${nome}: stato vuoto unico`);
  assert.ok(!sorgente.includes('TestoMessaggioChat'), `${nome}: niente rendering chat separato`);
  assert.ok(!sorgente.includes('ContatoreMessaggioChat'), `${nome}: contatore solo nel componente unico`);
}
assert.ok(cliente.includes('<BollaChat key={m.id} proprio={false} testo={m.testo} data={m.created_at} />'), 'anteprima nuovi coach bolla altro');
assert.ok(cliente.includes("proprio={modalitaCoach ? msg.lato === 'coach' : msg.lato === 'cliente'}"), 'cliente/coach in HOME cliente: propri a destra');
assert.ok(coach.includes("proprio={msg.lato === 'coach'}"), 'coach: propri a destra');
assert.ok(coach.includes('<BollaChat key={n.id} proprio={false} testo={n.testo} data={n.data} />'), 'anteprima novita bolla altro');

// Unica differenza di ruolo: × elimina solo coach, destra della data.
assert.ok(coach.includes('aria-label="Elimina messaggio"') && coach.includes('order: 2'), '× coach a destra della data');
assert.ok(!cliente.includes('Elimina messaggio'), 'cliente senza × elimina');
assert.ok(chat.includes('azioneElimina'), 'azione elimina solo come slot coach');

// Vecchie regole separate eliminate, nessuna doppia.
for (const vecchio of [
  'Scrivi qui feedback o domanda...',
  'Scrivi un messaggio...',
  'Nessun messaggio ancora. Scrivi qui sotto.',
  'anteprima-messaggio-coach',
  'bolla-cliente',
  'bolla-coach',
  'Invia feedback o domanda',
]) {
  assert.ok(!cliente.includes(vecchio) && !coach.includes(vecchio) && !css.includes(vecchio), `vecchia regola eliminata: ${vecchio}`);
}
assert.ok(css.includes('.home-trasparente .thread-chat{'), 'thread HOME resta');

console.log('test-punto6-chat-speculari: ok');
