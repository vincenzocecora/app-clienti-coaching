// Blocco audit A: pop-up centrale unico, bounce unico, morti rimossi.
// - Niente CSS globale sui dialog: lo stile conferma vive solo nelle
//   classi .popup-centrale* usate da ConfermaCentrale.
// - Titolo sempre nero grassetto, didascalia/sottotitolo sempre
//   grigio (regola Vincenzo 2026-12-21, anche nuovi pop-up); Annulla
//   bianco/bordo bordeaux sottile/testo nero; Conferma/Elimina
//   sfumato scuro ai lati/testo bianco/rigo bianco sottile; riquadro
//   senza bordo esterno; nessun bounce sui tasti dentro i pop-up.
// - Pop-up complessi (calendario coach/diario, Invia coach, richiesta
//   notifiche): solo classi titolo/sottotitolo comuni, struttura e
//   tasti propri invariati, un solo dialog ciascuno.
// - HOME: il bianco globale esclude l'intero sottoalbero centrale
//   (vecchi e futuri), così titolo nero/sottotitolo grigio/tasti
//   valgono senza eccezioni locali; SI/NO richiesta notifiche
//   restano identici.
// - Bounce: gestore unico con router Next per i link interni, blocco
//   per singolo tasto, opt-out data-bounce="0"; scroll legato alla
//   route corrente (usePathname).
// - BarraProgresso/VideoEsplorazioneApp e CSS esplorazione/
//   scivolamento rimossi senza riferimenti residui.
import assert from 'node:assert/strict';
import { existsSync, readFileSync, readdirSync } from 'node:fs';

const radice = new URL('../', import.meta.url);
const leggi = (p) => readFileSync(new URL(p, radice), 'utf8');
const css = leggi('app/globals.css');
const conferma = leggi('components/ConfermaCentrale.js');
const note = leggi('components/NoteGenerali.js');
const calendario = leggi('components/CalendarioCoach.js');
const editorPagina = leggi('app/coach/scheda/[id]/page.js');
const transizione = leggi('components/TransizionePagina.js');
const campanella = leggi('components/CampanellaNotifiche.js');
const giornate = leggi('components/GiornateSalvate.js');

// Nessuna regola globale sui dialog, nessuna dichiarazione morta nota.
assert.ok(!css.includes('[role="dialog"]'), 'niente CSS globale dialog');
assert.ok(!css.includes('conferma-nota-editor'), 'conferma nota editor invertita rimossa');
assert.ok(!css.includes('esplorazione-app'), 'CSS esplorazione rimosso');
assert.ok(!css.includes('scivolamento'), 'CSS scivolamento rimosso');
assert.ok(!css.includes('login-piede'), 'login-piede morto rimosso');
assert.ok(!css.includes('.nota-btn'), 'nota-btn morta rimossa');
assert.ok(css.includes('.popup-centrale-annulla.calendario-annulla') && giornate.includes('calendario-annulla'), 'calendario-annulla usata solo Salva DATA');

// Stile unico pop-up centrale, valori approvati.
assert.ok(css.includes('.popup-centrale-riquadro { background: #fff; border: none; border-radius: 16px; padding: 20px; max-width: 360px;'), 'riquadro senza bordo esterno');
assert.ok(css.includes('.popup-centrale-titolo { font-size: 18px; font-weight: 800; color: #000; }'), 'titolo nero grassetto');
assert.ok(css.includes('.popup-centrale-sottotitolo { font-size: 12px; color: #888; margin-top: 8px; }'), 'sottotitolo grigio');
assert.equal((css.match(/^\.popup-centrale-titolo \{/gm) || []).length, 1, 'una sola regola titolo');
assert.equal((css.match(/^\.popup-centrale-sottotitolo \{/gm) || []).length, 1, 'una sola regola sottotitolo');
assert.ok(!css.includes('popup-centrale-titolo-nero'), 'variante titolo nero rimossa: nero è la regola');
assert.ok(!css.includes('.richiesta-notifiche-titolo { color: #4d0000'), 'titolo richiesta notifiche non più bordeaux');
assert.ok(css.includes('.popup-centrale-annulla { background: #fff; color: #000; border: 1px solid #4d0000; }'), 'Annulla bianco/nero/bordo sottile');
assert.ok(css.includes('.popup-centrale-conferma { background: var(--gradiente-bordeaux); color: #fff; border: 1px solid #fff; }'), 'Conferma sfumata/rigo bianco');
assert.equal((css.match(/^\.popup-centrale-annulla \{/gm) || []).length, 1, 'una sola regola Annulla');
assert.equal((css.match(/^\.popup-centrale-conferma \{/gm) || []).length, 1, 'una sola regola Conferma');

// Componente unico senza stili inline; usato da NoteGenerali ed editor.
assert.ok(!conferma.includes('style={{'), 'ConfermaCentrale senza stili inline');
assert.ok(conferma.includes('className="popup-centrale-riquadro"'), 'riquadro popup-centrale');
assert.ok(conferma.includes('className="popup-centrale-titolo"'), 'titolo classe unica');
assert.ok(conferma.includes('className="popup-centrale-sottotitolo"'), 'sottotitolo classe unica');
assert.ok(!conferma.includes('titoloNero') && !giornate.includes('titoloNero'), 'niente prop titoloNero residua');
assert.ok(!conferma.includes('data-bounce'), 'nessun bounce tasti pop-up centrale');
assert.ok(note.includes('<ConfermaCentrale') && note.includes('testoConferma="Elimina"'), 'NoteGenerali usa ConfermaCentrale');
assert.ok(!note.includes('role="dialog"'), 'NoteGenerali senza dialog proprio');
assert.ok(editorPagina.includes('<ConfermaCentrale') && editorPagina.includes('onSfondo='), 'elimina programmazione usa ConfermaCentrale');

// Pop-up complessi: un solo dialog, classi proprie per struttura e
// tasti, classi comuni solo per titolo nero grassetto/sottotitolo
// grigio; nessun attributo duplicato nel calendario.
assert.equal((calendario.match(/role="dialog"/g) || []).length, 1, 'calendario coach un solo dialog');
assert.ok(calendario.includes('className="popup-calendario-coach"'), 'calendario coach classe propria');
assert.ok(calendario.includes('className="popup-centrale-titolo"'), 'calendario coach titolo nero grassetto');
assert.ok(calendario.includes('className="popup-centrale-sottotitolo"'), 'calendario coach sottotitolo grigio');
assert.ok(!calendario.includes('popup-centrale-riquadro') && !calendario.includes('popup-centrale-annulla'), 'calendario coach struttura/tasti propri');
assert.equal((editorPagina.match(/role="dialog"/g) || []).length, 1, 'editor un solo dialog proprio (Invia)');
assert.ok(editorPagina.includes('className="popup-invia-coach"'), 'Invia classe propria');
assert.equal((editorPagina.match(/className="popup-centrale-titolo"/g) || []).length, 2, 'Invia titoli nero grassetto');
assert.equal((editorPagina.match(/className="popup-centrale-sottotitolo"/g) || []).length, 2, 'Invia didascalie grigie');
assert.ok(giornate.includes('className="popup-centrale-titolo"'), 'calendario diario titolo nero grassetto');
// Richiesta notifiche campanella: un solo dialog (il riquadro),
// lo sfondo non è più un dialog annidato; stile proprio invariato.
assert.equal((campanella.match(/role="dialog"/g) || []).length, 1, 'campanella un solo dialog');
assert.ok(campanella.includes('className="richiesta-notifiche-sfondo"'), 'sfondo richiesta notifiche invariato');
assert.ok(campanella.includes('className="richiesta-notifiche"'), 'riquadro richiesta notifiche invariato');
assert.ok(campanella.includes('richiesta-notifiche-titolo popup-centrale-titolo'), 'richiesta notifiche titolo nero grassetto');
assert.ok(campanella.includes('richiesta-notifiche-testo popup-centrale-sottotitolo'), 'richiesta notifiche didascalia grigia');
assert.ok(campanella.includes('data-popup-centrale="1"'), 'richiesta notifiche marcata centrale');

// HOME: niente trappola bianco-su-bianco. La regola bianca esclude
// root e discendenti centrali; anche il fondo tasti della prima
// riga HOME esclude i tasti dentro un pop-up centrale. Niente
// eccezioni colore richiesta-notifiche: titolo/sottotitolo sono
// solo le classi uniche sopra; SI/NO invariati senza !important.
assert.ok(!css.includes('.home-trasparente,.home-trasparente *{color:#fff!important}'), 'vecchia trappola bianco HOME rimossa');
assert.ok(css.includes('.home-trasparente *:not([data-popup-centrale="1"],.popup-centrale,[data-popup-centrale="1"] *,.popup-centrale *){color:#fff!important}'), 'bianco HOME esclude sottoalbero centrale');
assert.ok(css.includes('.home-trasparente>div>div:first-child button:not([data-popup-centrale="1"] *,.popup-centrale *){background:var(--gradiente-bordeaux)!important}'), 'fondo tasti HOME esclude pop-up centrali');
assert.ok(!css.includes('.home-trasparente .richiesta-notifiche *'), 'niente eccezione colore richiesta notifiche');
assert.ok(!css.includes('.richiesta-notifiche-testo { color: #555'), 'sottotitolo richiesta solo grigio unico #888');
assert.ok(css.includes('.home-trasparente .richiesta-notifiche-si { background: var(--gradiente-bordeaux); color: #fff; border: none; }'), 'tasto SI invariato');
assert.ok(css.includes('.home-trasparente .richiesta-notifiche-no { background: #e6e6e6; color: #4d0000; border: 1px solid #4d0000; }'), 'tasto NO invariato');

// Login/home consolidati: niente override morti in cascata.
assert.equal((css.match(/\.pagina-login \.login-card \{/g) || []).length, 1, 'login-card regola unica');
assert.ok(css.includes('.pagina-login .login-card { background: transparent;'), 'login-card trasparente in base');
assert.ok(!css.includes('button[type="submit"]'), 'override submit morto rimosso');
assert.equal((css.match(/html,body\{overflow-x:clip\}/g) || []).length, 1, 'overflow-x clip unico');

// Bounce unico + scroll per route.
assert.ok(transizione.includes('usePathname'), 'scroll legato alla route corrente');
assert.ok(transizione.includes('}, [pathname]);'), 'effetto scroll per route');
assert.ok(transizione.includes('routerRef.current.push(href)'), 'link interni con router Next');
assert.ok(!transizione.includes('window.location.href = href'), 'niente ricaricamento completo per link interni');
assert.ok(transizione.includes("el.dataset.bounce === '0'"), 'opt-out bounce locale');
assert.ok(!transizione.includes('let inCorso'), 'niente lucchetto bounce globale');
assert.ok(transizione.includes('}, 320);'), 'ritardo bounce invariato');

// Componenti morti rimossi e senza riferimenti in app/components.
assert.ok(!existsSync(new URL('components/BarraProgresso.js', radice)), 'BarraProgresso rimossa');
assert.ok(!existsSync(new URL('components/VideoEsplorazioneApp.js', radice)), 'VideoEsplorazioneApp rimossa');
const sorgenti = [
  ...readdirSync(new URL('components/', radice)).filter((f) => f.endsWith('.js')).map((f) => `components/${f}`),
];
for (const f of sorgenti) {
  const testo = leggi(f);
  assert.ok(!testo.includes('BarraProgresso') && !testo.includes('VideoEsplorazioneApp'), `${f} senza riferimenti morti`);
}

console.log('test-popup-centrale-audit: ok');
