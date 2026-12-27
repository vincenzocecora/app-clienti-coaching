import assert from 'node:assert/strict';
import { existsSync, readFileSync } from 'node:fs';
const leggi = (f) => readFileSync(new URL('../' + f, import.meta.url), 'utf8');

// Regressione barre completamente immobili (Vincenzo 2026-12-27,
// dopo la PR724: bug restava solo nel pannello COACH, poi ordine
// barra immobile ovunque con la tastiera). Causa residua: la
// variabile di spostamento tastiera cambiava a ogni evento
// scroll della viewport visiva e ridipingeva la pagina; nel
// pannello COACH, superficie piu lunga con seconda tendina
// calendario/promemoria, il repaint restava indietro: barra
// doppia/fantasma, salti, sovrapposizioni. Correzione: sistema
// unico fixed, meccanismo di inseguimento eliminato del tutto.
const css = leggi('app/globals.css');
assert.equal(css.includes('--spostamento-barre-tastiera'), false, 'variabile inseguimento tastiera eliminata');
assert.equal(css.includes('position: sticky'), false, 'nessuno sticky residuo');
assert.equal(css.includes('position:sticky'), false, 'nessuno sticky residuo compatto');
assert.equal(existsSync(new URL('../components/BarreSempreVisibili.js', import.meta.url)), false, 'componente inseguimento eliminato');
assert.equal(leggi('app/layout.js').includes('BarreSempreVisibili'), false, 'layout senza meccanismo inseguimento');
assert.ok(css.includes('[data-barra-superiore="1"] { position: fixed; top: env(safe-area-inset-top); left: 0; right: 0; z-index: 60; }'), 'regola unica barre fixed immobile');
assert.ok(css.includes('.barra-pannello, .barra-editor, .barra-menu { left: 12px; right: 12px; max-width: 936px;'), 'barre container larghe come contenuto');
assert.ok(css.includes('.barra-home { top: max(18px, env(safe-area-inset-top)); left: 14px; right: 14px; max-width: 400px;'), 'barra HOME colonna 400 immobile');
assert.ok(css.includes('.barra-menu { top: calc(env(safe-area-inset-top) + 22px); }'), 'barra MENU posizione di riposo');
assert.ok(css.includes('.contenitore-spazio-barra { padding-top: 46px; }'), 'spazio barra Indietro riservato');
assert.ok(css.includes('.pannello-coach { font-size: 11.5px; line-height: 1.35; padding-top: 38px; }'), 'spazio barra COACH riservato');
assert.ok(css.includes('.editor-coach { padding-top: 54px; }'), 'spazio barra editor riservato');
assert.ok(css.includes('.tendina-barra-coach-fissa{position:fixed;top:calc(env(safe-area-inset-top) + 50px);'), 'calendario/promemoria fixed sotto barra COACH');
assert.ok(css.includes('.totale-giornata-fisso { position: fixed; top: calc(env(safe-area-inset-top) + 54px); left: 12px; right: 12px; max-width: 936px; margin-left: auto; margin-right: auto; z-index: 61; }'), 'TOTALE tastiera chiusa 8px sotto barra, sopra barra a tastiera aperta');
const superficiBarra = [
  ['app/coach/page.js', 1],
  ['app/cliente/page.js', 2],
  ['app/cliente/scheda/[id]/page.js', 2],
  ['app/coach/scheda/[id]/page.js', 1],
  ['components/AlimentazioneUnica.js', 2],
  ['components/alimentazione-ui.js', 1],
];
for (const [f, quante] of superficiBarra) {
  const codice = leggi(f);
  assert.equal((codice.match(/data-barra-superiore="1"/g) || []).length, quante, `${f}: barre marcate`);
  assert.equal(codice.includes("position: 'sticky'"), false, `${f}: nessuno sticky inline`);
}
assert.equal((leggi('components/AlimentazioneUnica.js').match(/contenitore-spazio-barra/g) || []).length, 2, 'Alimentazione: spazio barra riservato');
assert.ok(leggi('app/cliente/page.js').includes('className="barra-home" data-barra-superiore="1"'), 'HOME barra geometria propria');
assert.ok(leggi('app/cliente/page.js').includes('paddingTop: 26'), 'HOME spazio barra riservato');
assert.ok(leggi('app/cliente/scheda/[id]/page.js').includes('paddingTop: 46'), 'MENU spazio barra riservato');
assert.ok(leggi('app/coach/scheda/[id]/page.js').includes('className="editor-coach"'), 'editor spazio barra riservato');
const generatore = leggi('components/GeneratoreUnico.js');
assert.ok(generatore.includes('className="totale-giornata-fisso"'), 'TOTALE fixed dall apertura, sempre visibile');
assert.equal(generatore.includes('totaleFisso'), false, 'TOTALE nessuna ancora dopo scroll');
assert.equal(generatore.includes('totaleSegnapostoRef'), false, 'vecchio segnaposto a soglia eliminato');
assert.ok(generatore.includes('className="segnaposto-totale-giornata" style={{ height: altezzaTotale }}'), 'TOTALE spazio riservato misurato');
assert.ok(generatore.indexOf('segnaposto-totale-giornata') < generatore.indexOf('<NomeDataProgrammazione dati={dati} />'), 'spazio TOTALE prima di nome/data');
assert.ok(generatore.indexOf('<NomeDataProgrammazione dati={dati} />') < generatore.indexOf('<SezioneAlimentazione'), 'nome/data e target sotto spazio TOTALE');
assert.ok(css.includes('.segnaposto-totale-giornata { height: 110px; }'), 'segnaposto TOTALE altezza iniziale');
assert.ok(generatore.includes('window.visualViewport'), 'TOTALE compensa viewport visiva iOS');
assert.equal(generatore.includes('viewportVisiva?.offsetTop'), false, 'TOTALE nessuna compensazione offsetTop residua');
assert.ok(generatore.includes('const riduzioneAssoluta = Math.max(0, window.innerHeight - altezzaVisiva);'), 'refresh a tastiera aperta riconosciuto senza baseline mount');
assert.ok(generatore.includes('const topObiettivo = topBase - 46 * progressoTastiera;'), 'tastiera aperta TOTALE obiettivo safe+8, chiusa safe+54');
assert.ok(generatore.includes('const correzione = topObiettivo - totale.getBoundingClientRect().top;'), 'posizione assoluta corretta sul rettangolo reale, offset residui annullati');
assert.equal(generatore.includes('altezzaMassima'), false, 'nessuna baseline altezza catturata al mount');
assert.equal(generatore.includes('tastieraAttiva'), false, 'nessuno stato tastiera ereditato dal mount');
assert.ok(generatore.includes('(riduzioneAssoluta - 120) / 120'), 'salita segue apertura tastiera assoluta, soglia sopra variazioni barra browser');
assert.ok(generatore.includes("window.matchMedia('(pointer: coarse)').matches"), 'salita solo schermo touch con tastiera');
assert.ok(generatore.includes('totale.style.transform = spostamentoCorrente !== 0'), 'compensazione sincrona diretta solo elemento TOTALE');
for (const evento of ['orientationchange', 'pageshow', 'focusin', 'focusout', 'visibilitychange']) assert.ok(generatore.includes(`addEventListener('${evento}'`), `TOTALE ricalcolo ${evento}`);
assert.ok(generatore.includes("document.addEventListener('scroll', compensaViewportVisiva, { passive: true, capture: true })"), 'TOTALE ricalcolo scroll contenitore Generatore');
assert.ok(generatore.includes("viewportVisiva?.addEventListener('scroll', compensaViewportVisiva, { passive: true })"), 'compensazione immediata allo scroll viewport visiva');
assert.ok(generatore.includes("viewportVisiva?.addEventListener('resize', compensaViewportVisiva, { passive: true })"), 'compensazione immediata apertura/chiusura tastiera');
assert.equal(generatore.includes('requestAnimationFrame'), false, 'TOTALE nessun ritardo frame');
assert.equal(css.includes('--spostamento-tastiera-totale'), false, 'TOTALE nessuna variabile root');
assert.equal(/\.totale-giornata-fisso \{[^}]*transition/.test(css), false, 'TOTALE nessuna transizione/inseguimento morbido');
assert.ok(css.includes('.pagina-login { position: fixed; inset: 0;'), 'login/registrazione/privacy guscio fixed');
assert.ok(css.includes('.popup-centrale { position: fixed; inset: 0;'), 'pop-up centrali fixed');
for (const f of ['app/login/page.js', 'app/registrati/page.js', 'app/privacy/page.js']) {
  assert.equal(leggi(f).includes('data-barra-superiore'), false, `${f}: nessuna barra da spostare`);
}
console.log('barre immobili ovunque ok');
