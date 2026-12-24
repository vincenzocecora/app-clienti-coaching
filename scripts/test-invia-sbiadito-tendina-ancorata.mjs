// Chat cliente: tasto Invia sbiadito durante l'invio come chat
// coach (stesso CampoInvioChat, colori del sistema). Pannello
// coach: aprendo la tendina con un messaggio nuovo la lista resta
// ancorata sulla card, senza tornare in cima.
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

const cliente = readFileSync(new URL('../app/cliente/page.js', import.meta.url), 'utf8');
const coach = readFileSync(new URL('../app/coach/page.js', import.meta.url), 'utf8');
const chat = readFileSync(new URL('../components/ChatUnica.js', import.meta.url), 'utf8');

// Stato visivo acceso all'inizio e spento nel finally (successo,
// errore e offline), passato al componente unico.
assert.ok(cliente.includes('const [invioFeedbackInCorso, setInvioFeedbackInCorso] = useState(false);'), 'stato invio cliente');
assert.ok(cliente.includes('setInvioFeedbackInCorso(true);'), 'acceso a inizio invio');
assert.ok(cliente.includes('setInvioFeedbackInCorso(false);'), 'spento a fine invio');
assert.ok(cliente.includes('invioInCorso={invioFeedbackInCorso}'), 'passato a CampoInvioChat');
// Coach invariato, stesso componente e stessa regola sbiadita.
assert.ok(coach.includes('invioInCorso={!!chatInInvio[cliente.id]}'), 'coach invariato');
assert.ok(chat.includes("testoTastoInAzione(invioInCorso, 'Invio…', 'Invia')"), 'testo Invio… unico');
assert.ok(chat.includes('disabled={invioInCorso || troppoLungo}'), 'disabilitato durante invio');

// Tendina ancorata: posizione card catturata prima dell'apertura
// e riallineata durante l'animazione; scorrimento utente annulla.
const inizio = coach.indexOf('const apriChiudiSezione = async');
const fine = coach.indexOf('apriChiudiSezioneRef.current = apriChiudiSezione', inizio);
const sezione = coach.slice(inizio, fine);
assert.ok(sezione.includes('const topIniziale = card.getBoundingClientRect().top;'), 'posizione catturata');
assert.ok(sezione.includes('window.scrollBy(0, delta)'), 'riallineamento card');
assert.ok(sezione.includes("window.addEventListener('touchmove', ferma"), 'scroll utente annulla');
assert.ok(!sezione.includes('\n    carica();'), 'niente ricaricamento completo in apertura/chiusura');

console.log('test-invia-sbiadito-tendina-ancorata: ok');
