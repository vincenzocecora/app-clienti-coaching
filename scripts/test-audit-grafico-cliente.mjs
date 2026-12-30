// Audit grafico 2026-12-22, area cliente/globals (A1-A10, A16, B1):
// shell unica registrati/privacy, variabili gradienti/grigi ruolo,
// inline morti rimossi, Consigli .sezione vera, radius/altezze,
// disabilitato .55, aria-expanded, focus, messaggi, icone HOME,
// scocca argento pop-up centrali, contesto coach opt-in.
// Alimentazione (fuori HOME), coach e campanella non sono toccati.
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

const radice = new URL('../', import.meta.url);
const leggi = (p) => readFileSync(new URL(p, radice), 'utf8');
const css = leggi('app/globals.css');
const login = leggi('app/login/page.js');
const registrati = leggi('app/registrati/page.js');
const privacy = leggi('app/privacy/page.js');
const info = leggi('app/info/page.js');
const home = leggi('app/cliente/page.js');
const scheda = leggi('app/cliente/scheda/[id]/page.js');
const footer = leggi('components/FooterContatti.js');
const consigli = leggi('components/ConsigliDatabase.js');
const note = leggi('components/NoteGenerali.js');
const schedaView = leggi('components/SchedaView.js');
const timer = leggi('components/TimerAllenamento.js');
const alimentazione = leggi('components/AlimentazioneUnica.js');
const conferma = leggi('components/ConfermaCentrale.js');
const popup = leggi('components/PopupSulPosto.js');

// A2/A4 variabili uniche e 4 grigi ruolo, eccezioni dichiarate.
for (const v of [
  '--gradiente-argento: linear-gradient(90deg, #bebebe 0%, #fff 22%, #fff 78%, #bebebe 100%);',
  '--gradiente-bordeaux-verticale: linear-gradient(180deg, #4d0000 0%, #330000 100%);',
  '--gradiente-testo: linear-gradient(90deg, #7f7f7f 0%, #fff 30%, #fff 70%, #7f7f7f 100%);',
  '--gradiente-testo-titoli: linear-gradient(90deg, #7f7f7f 0%, #fff 45%, #fff 100%);',
  '--grigio-testo-secondario: #555;',
  '--grigio-attenuato: #888;',
  '--bordo: #D8D8D8;',
  '--grigio-fondo-tenue: #F2F2F2;',
]) assert.ok(css.includes(v), `variabile ${v}`);
assert.ok(css.includes('Eccezioni funzionali dichiarate'), 'eccezioni grigi dichiarate');
assert.ok(!css.includes('#d8c9c9') && !home.includes('#d8c9c9'), 'vecchio bordo rosato eliminato');
for (const [nome, testo] of [['css', css], ['home', home], ['scheda', scheda], ['note', note], ['schedaView', schedaView]]) {
  assert.ok(!/linear-gradient\(90deg,#bebebe|linear-gradient\(180deg,#4d0000|linear-gradient\(90deg,#7f7f7f/.test(testo), `${nome}: niente letterali gradiente duplicati`);
}

// A1 shell registrati/privacy come login/INFO.
for (const [nome, pagina, classe] of [['registrati', registrati, 'pagina-registrati'], ['privacy', privacy, 'pagina-privacy']]) {
  assert.ok(pagina.includes(`className="pagina-login ${classe}"`), `${nome} shell pagina-login`);
  assert.ok(pagina.includes('className="login-logo"') && pagina.includes('APP COACHING'), `${nome} logo e APP COACHING`);
  assert.ok(pagina.includes('className="login-card"'), `${nome} login-card`);
  assert.ok(pagina.includes('<TastoIndietro variante="shell"'), `${nome} unico Torna bianco sottolineato (Punto 9)`);
  assert.ok(pagina.includes('<Contatti chiaro centro />'), `${nome} contatti propri in shell`);
  assert.ok(!pagina.includes('className="card"'), `${nome} vecchia card eliminata`);
}
assert.ok(registrati.includes('className="riga-sesso-shell"'), 'M/F riga propria');
assert.ok(registrati.includes('SceltaDue'), 'M/F due tasti affiancati (Punto 5)');
assert.ok(registrati.includes('Hai già un account? <Link href="/login">Accedi</Link>'), 'registrati mantiene link Accedi');
assert.ok(privacy.includes('<TastoIndietro variante="shell" href="/registrati" testo="‹ Torna a Registrati" />'), 'Punto 9: privacy Torna a Registrati, destinazione /registrati');
assert.ok(registrati.includes('Registrazione ricevuta') && registrati.includes('pagina-registrati'), 'stato fatto in shell');
assert.ok(footer.includes("pathname === '/registrati' || pathname === '/privacy'"), 'footer esclude registrati/privacy');
assert.ok(css.includes('.pagina-login .login-card h1 { font-size: 19px; font-weight: 800;'), 'titolo shell 19/800');
assert.ok(css.includes('.pagina-login .login-card form button.btn, .pagina-login .login-card a.tasto-info-login { width: 50%; height: 44px; min-height: 44px; margin-inline: auto; padding: 0; font-size: 13px; line-height: 1.2; display: flex; align-items: center; justify-content: center; }'), 'Accedi Registrati INFO stessa misura metà card 44/13 centrati');
assert.ok(css.includes('.pagina-login .login-card a.tasto-info-fascio { width: 100%; min-height: 44px; padding: 12px; font-size: 15px; }'), 'Chi sono Panoramica APP invariati tutta larghezza 44/15');
assert.ok(!css.includes('.pagina-login .login-card .btn { width: 100%;'), 'vecchia misura unica tasti shell eliminata');

// A3 inline morti e selettore fragile eliminati, classi bolla/thread.
assert.ok(!css.includes('div[style*='), 'selettore fragile bolla eliminato');
assert.ok(home.includes('<BollaChat') && home.includes('ChatUnica'), 'bolla chat componente unico Punto 6');
assert.ok(home.includes('className="thread-chat"'), 'thread chat classe vera');
assert.ok(!css.includes('.bolla-coach') && css.includes('.home-trasparente .thread-chat{'), 'vecchia bolla eliminata, thread in globals');
assert.ok(!home.includes("background: 'rgba(40,0,0,.58)', color: '#fff' }}"), 'textarea chat inline morto rimosso');
assert.ok(!home.includes("borderRadius: 10, overflow: 'hidden'") && !home.includes("borderRadius: 10, padding: 14"), 'card HOME radius inline morto rimosso');
assert.ok(!css.includes('opacity: 0.75'), 'opacity login morta rimossa');
assert.ok(alimentazione.includes('const tasto = {') && !alimentazione.slice(alimentazione.indexOf('const tasto = {'), alimentazione.indexOf('const tastoMacro')).includes('linear-gradient'), 'tasto Alimentazione HOME senza gradiente inline duplicato');

// A5 Consigli usa .sezione/h2/.corpo veri.
assert.equal((consigli.match(/<section className="sezione"/g) || []).length, 2, 'Consigli due .sezione');
assert.equal((consigli.match(/<div className="corpo">/g) || []).length, 2, 'Consigli due .corpo');
assert.ok(!consigli.includes('style={titolo}') && !consigli.includes('style={riquadro}'), 'Consigli niente stili sezione inline');

// A6 radius e rientri.
assert.ok(!home.includes('borderRadius: 5'), 'niente radius 5 HOME (invia chat unico in ChatUnica)');
assert.ok(timer.includes("borderRadius: 'var(--radius-tasto)', width: 30"), 'timer pillola');
assert.ok(css.includes('.selezione-settimana-pillola-ferma { position: absolute; left: 50%; top: 50%; z-index: 2; width: 54px; height: 30px; transform: translate(-50%, -50%); border-radius: 999px; background: var(--gradiente-bordeaux); box-shadow: inset 0 0 0 1px #330000, inset 0 2px 0 rgba(255,255,255,.35), inset 0 -2px 3px rgba(0,0,0,.35); pointer-events: none; }'), 'settimana attiva pillola bordeaux in rilievo');
assert.ok(alimentazione.includes("borderRadius: 'var(--radius-tasto)',") && alimentazione.includes('className="contenuto-home-interno"') && css.includes('.contenuto-home-interno{background-image:var(--gradiente-argento);margin:0 14px 14px;border-radius:8px;padding:10px}'), 'tasti Alimentazione HOME pillola, cornice interna unica rientro 14');
assert.ok(schedaView.includes('className="separatore-programmi"') && css.includes('.separatore-programmi, .separatore-generatore { height: 10px;') && css.includes('.separatore-generatore { margin: 12px 0 8px; }'), 'separatore programmi classe, non sborda');
assert.ok(note.includes("borderRadius: (aperto || noteCoach.length > 0) ? '6px 6px 0 0' : 6"), 'NoteGenerali angoli concentrici');

// A7/A8 altezze e font ruolo.
assert.ok(css.includes('.sezione .corpo { padding: 8px; }'), 'padding sezione 8');
assert.ok(home.includes('minHeight: 44') && home.includes('fontSize: 15'), 'principale pagina 44/15');
assert.ok(note.includes('minHeight: compatta || feedbackCliente ? undefined : 37'), 'Note generali cliente 37, editor compatto invariato');
assert.ok(note.includes("const feedbackCliente = conFame && !compatta;") && note.includes("className={feedbackCliente ? 'titolo-feedback-macro' : undefined}"), 'Feedback cliente usa regola titoli sezione');
assert.ok(css.includes('.sezione > h2, .titolo-feedback-macro { margin: 0; background: var(--gradiente-bordeaux); color: #fff; padding: 8px 11px; font-size: 13.5px; }'), 'Feedback stessa altezza/font titoli sezione');
assert.ok(css.includes('.sezione > h2, .titolo-feedback-macro { font-size: 12.5px; padding: 7px 8px; }'), 'Feedback stessa altezza/font titoli su telefono');
assert.ok(alimentazione.includes('minHeight: 45'), 'nav HOME 45/11/800');
assert.ok(info.includes('className="login-dettagli testo-sfumato-info"') && !info.includes('opacity'), 'Dott. INFO 11 senza opacity');
assert.ok(scheda.includes('className="ruolo-app-coaching-menu"'), 'APP COACHING MENÙ ruolo dichiarato');
assert.ok(scheda.includes('fontSize: 24') && !scheda.includes('fontSize: 28'), 'titolo schermata vuota 24');

// A9 disabilitato, aria-expanded, focus, messaggi.
assert.ok(css.includes('button:disabled, input:disabled, textarea:disabled, [aria-disabled="true"] { opacity: .55;'), 'disabilitato unico .55');
assert.ok(alimentazione.includes('? 0.55 : 1'), 'Alimentazione HOME disabilitato .55');
assert.ok(!home.includes('opacity: messaggioChatTroppoLungo'), 'invia chat disabilitato da regola unica');
for (const [nome, testo] of [['home prog', home], ['note', note], ['schedaView', schedaView], ['alimentazione', alimentazione]]) {
  assert.ok(testo.includes('aria-expanded={'), `${nome} aria-expanded`);
}
assert.ok(css.includes(':focus-visible { outline: 2px solid var(--bordeaux);'), 'focus-visible bordeaux su chiaro');
assert.ok(css.includes('.pagina-login :focus-visible, .home-trasparente :focus-visible'), 'focus-visible bianco su bordeaux');
for (const v of ['messaggio-info', 'messaggio-ok', 'messaggio-errore']) {
  assert.ok(css.includes(`.${v}`), `variante messaggio ${v}`);
}
assert.ok(!css.includes('.messaggio-neutro') && !css.includes('.messaggio-su-scuro'), 'classi messaggio morte eliminate');
assert.ok(login.includes('messaggio messaggio-info') && login.includes("mostraAvviso(testo, 'errore')"), 'login attesa in pagina, errore nella pila fissa');

// A10 icone HOME 40x40 ombra singola.
assert.ok(!home.includes('width="42" height="42"'), 'icona Chat 40 non 42');
assert.equal((home.match(/filter: 'drop-shadow\(2px 3px 2px rgba\(0,0,0,\.45\)\)'/g) || []).length, 3, 'icone HOME ombra singola (solo svg)');

// A16 scocca argento pop-up centrali, tasti invariati.
assert.ok(css.includes('.popup-centrale-riquadro { background-color: #fff; background-image: var(--gradiente-argento);'), 'scocca argento centrale');
assert.ok(css.includes('.popup-centrale-annulla { background: #fff; color: #000; border: 1px solid #4d0000; }'), 'Annulla bianco/bordo sottile/nero');
assert.ok(css.includes('.popup-centrale-conferma { background: var(--gradiente-bordeaux); color: #fff;'), 'Conferma gradiente bordeaux bianco');
assert.ok(css.includes('.popup-centrale-annulla, .popup-centrale-conferma { flex: 1; min-width: 0; border-radius: var(--radius-tasto); padding: 11px 8px; font-size: 15px;'), 'tasti centrali pillola font 15');
assert.ok(conferma.includes('scocca argento orizzontale') && !conferma.includes('Salvare nel diario" (regola'), 'commento ConfermaCentrale riscritto');

// B1 contesto coach opt-in, default invariato.
assert.ok(popup.includes("contesto === 'coach' ? 'popup-sul-posto-contesto-coach'"), 'PopupSulPosto contesto coach opt-in');
assert.ok(css.includes('.popup-sul-posto-contesto-coach .btn {') && css.includes('min-height: 32px'), 'contesto coach inversione e misura 32');
assert.ok(popup.includes('zIndex: Z_POPUP_SUL_POSTO'), 'posizione/z-index popup intatti');

console.log('test-audit-grafico-cliente: ok');
