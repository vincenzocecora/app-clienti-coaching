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
assert.ok(css.includes('[data-barra-superiore="1"] { position: fixed; top: var(--safe-area-superiore); left: 0; right: 0; z-index: 60; }'), 'regola unica barre fixed immobile');
assert.ok(css.includes('.barra-pannello, .barra-editor, .barra-menu { left: 12px; right: 12px; max-width: 936px;'), 'barre container larghe come contenuto');
assert.ok(css.includes('.barra-home { top: max(18px, var(--safe-area-superiore)); left: 14px; right: 14px; max-width: 400px;'), 'barra HOME colonna 400 immobile');
assert.ok(css.includes('.barra-menu { top: calc(env(safe-area-inset-top) + 22px); }'), 'barra MENU posizione di riposo');
assert.ok(css.includes('.contenitore-spazio-barra { padding-top: var(--spazio-barra-superiore); }'), 'spazio barra Indietro riservato');
assert.ok(css.includes('.pannello-coach { font-size: 11.5px; line-height: 1.35; padding-top: 38px; }'), 'spazio barra COACH riservato');
assert.ok(css.includes('.editor-coach { padding-top: 54px; }'), 'spazio barra editor riservato');
assert.ok(css.includes('.tendina-barra-coach-fissa{position:fixed;top:calc(env(safe-area-inset-top) + 50px);'), 'calendario/promemoria fixed sotto barra COACH');
assert.ok(css.includes('.totale-giornata-fisso { position: fixed; top: var(--spazio-barra-superiore); left: 0; right: 0; z-index: 61; pointer-events: none; }'), 'TOTALE fascia tastiera chiusa attaccata sotto barra Indietro, tutta larghezza');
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
assert.ok(leggi('app/cliente/page.js').includes('className="contenuto-home"') && css.includes('.contenuto-home { max-width: 400px; margin: 0 auto; padding-top: calc(26px + max(0px, var(--safe-area-superiore) - 18px)); }'), 'HOME spazio barra riservato con safe-area');
assert.ok(leggi('app/cliente/scheda/[id]/page.js').includes('paddingTop: 46'), 'MENU spazio barra riservato');
assert.ok(leggi('app/coach/scheda/[id]/page.js').includes('className="editor-coach"'), 'editor spazio barra riservato');
const generatore = leggi('components/GeneratoreUnico.js');
assert.ok(generatore.includes('className="totale-giornata-fisso"'), 'TOTALE fixed dall apertura, sempre visibile');
assert.equal(generatore.includes('totaleFisso'), false, 'TOTALE nessuna ancora dopo scroll');
assert.equal(generatore.includes('totaleSegnapostoRef'), false, 'vecchio segnaposto a soglia eliminato');
assert.ok(generatore.includes('className="segnaposto-totale-giornata" style={{ height: altezzaTotale }}'), 'TOTALE spazio riservato misurato');
assert.ok(generatore.indexOf('segnaposto-totale-giornata') < generatore.indexOf('<NomeDataProgrammazione dati={dati} />'), 'spazio TOTALE prima di nome/data');
assert.ok(generatore.indexOf('<NomeDataProgrammazione dati={dati} />') < generatore.indexOf('aria-label="Modalità Generatore"'), 'nome/data e campi sotto spazio TOTALE');
assert.ok(css.includes('.segnaposto-totale-giornata { height: 102px; }'), 'segnaposto TOTALE altezza fascia iniziale');
assert.ok(css.includes('.totale-giornata-fisso { position: fixed; top: var(--spazio-barra-superiore);'), 'TOTALE due sole posizioni: safe+46 chiusa, safe+0 solo tastiera aperta');
assert.ok(css.includes('z-index: 61; pointer-events: none;'), 'TOTALE z-index 61, tocchi passano fuori da REPORT');
assert.ok(generatore.includes("pointerEvents: 'auto', flex: '0 0 auto'"), 'REPORT sempre cliccabile sulla fascia TOTALE');
assert.ok(!generatore.includes('sessionePopup'), 'nessuna sessione pop-up + sulla fascia TOTALE');
assert.ok(generatore.includes('window.visualViewport'), 'TOTALE compensa viewport visiva iOS');
assert.ok(generatore.includes('const spostamento = (viewportVisiva?.offsetTop || 0) - (tastieraAperta ? 46 : 0);'), 'TOTALE transform idempotente offsetTop meno 46 binari solo tastiera aperta');
assert.ok(generatore.includes('const riduzione = window.innerHeight - viewportVisiva.height;') && generatore.includes('riduzione > 120 || rapportoSchermo < 0.72') && generatore.includes('riduzione < 40 && rapportoSchermo > 0.8'), 'TOTALE stato tastiera binario assoluto con isteresi, refresh incluso');
assert.ok(generatore.includes('useState(102)') && generatore.includes('setAltezzaTotale(totale.offsetHeight)'), 'segnaposto TOTALE sola altezza fascia');
assert.equal(generatore.includes('getBoundingClientRect().top'), false, 'TOTALE nessuna correzione sul rettangolo (feedback/ghost eliminato)');
assert.equal(generatore.includes('spostamentoCorrente +='), false, 'TOTALE nessuna accumulazione correzioni');
assert.equal(generatore.includes('progressoTastiera'), false, 'TOTALE nessun progresso tastiera parziale');
assert.equal(generatore.includes('progresso'), false, 'TOTALE nessuna posizione intermedia');
assert.equal(generatore.includes('altezzaMassima'), false, 'nessuna baseline altezza catturata al mount');
assert.ok(generatore.includes('Math.abs(spostamento - spostamentoApplicato) <= 0.5'), 'TOTALE riscrive transform solo se offset cambia davvero');
for (const evento of ['pageshow', 'orientationchange', 'focusin', 'focusout', 'visibilitychange']) assert.ok(generatore.includes(`addEventListener('${evento}'`), `TOTALE ricalcolo ${evento}`);
assert.equal(generatore.includes("document.addEventListener('scroll'"), false, 'TOTALE nessun listener scroll contenitore');
assert.equal(generatore.includes("window.addEventListener('scroll'"), false, 'TOTALE nessun listener scroll pagina');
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
