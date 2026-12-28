// Punto 15 (audit 2026-12-23, approvato da Vincenzo): movimenti
// con una sola scala. Tocco bounce .35s solo tasti
// cliente gia approvati (coach/editor inversione colori,
// campanella intatta con lo stesso bounce); tendine durata
// dinamica proporzionale altezza 240-450 ms (approvata
// 2026-12-26, test dedicato); cambio mese .26s identico frecce e swipe; ritorni
// .25s (avviso fisso scende 8px senza dissolvenza, swipe
// alimenti, pull-refresh, rotella indietro, timer pop-up,
// striscia giorni). Pagine e pop-up centrali fermi. Eccezioni
// funzionali dichiarate: flash fine recupero .6s, rotella
// refresh che gira .7s. Vecchie durate .18/.22/.23/.28 eliminate,
// nessuna regola doppia: definizione unica in globals.css
// (variabili) + lib/movimenti.js (millisecondi JS gemelli).
import assert from 'node:assert/strict';
import { readFileSync, readdirSync } from 'node:fs';
import {
  MOVIMENTO_TOCCO_MS,
  MOVIMENTO_MESE_MS,
  MOVIMENTO_RITORNO_MS,
  DURATA_TENDINA_MIN_MS,
  DURATA_TENDINA_MAX_MS,
  durataTendinaMs,
} from '../lib/movimenti.js';

const radice = new URL('../', import.meta.url);
const leggi = (p) => readFileSync(new URL(p, radice), 'utf8');
const css = leggi('app/globals.css');

// Scala unica dichiarata una volta sola, CSS e JS gemelli.
for (const [variabile, valore, ms] of [
  ['--movimento-tocco', '.35s', MOVIMENTO_TOCCO_MS],
  ['--movimento-mese', '.26s', MOVIMENTO_MESE_MS],
  ['--movimento-ritorno', '.25s', MOVIMENTO_RITORNO_MS],
]) {
  assert.equal((css.match(new RegExp(`${variabile}:`, 'g')) || []).length, 1, `${variabile} definita una volta`);
  assert.ok(css.includes(`${variabile}: ${valore};`), `${variabile} = ${valore}`);
  assert.equal(ms, Math.round(parseFloat(valore) * 1000), `${variabile} ms gemelli`);
}
assert.ok(css.includes('--movimento-flash-timer: .6s;'), 'eccezione flash timer dichiarata');
assert.ok(css.includes('--movimento-rotella-refresh: .7s;'), 'eccezione rotella refresh dichiarata');

// Ogni movimento usa la scala, nessuno letterale proprio.
for (const regola of [
  '.tasto-bounce { animation: bounce-tasto var(--movimento-tocco) cubic-bezier(.34,1.56,.64,1) both; }',
  '@keyframes bounce-tasto { 0% { transform: scale(1); } 30% { transform: scale(.86); } 55% { transform: scale(1.05); } 75% { transform: scale(.97); } 100% { transform: scale(1); } }',
  '.tendina-griglia { display: grid; grid-template-rows: 0fr; transition: grid-template-rows var(--durata-tendina) ease; }',
  '.slide-mese-avanti { animation: slide-mese-avanti var(--movimento-mese) ease; }',
  '.slide-mese-indietro { animation: slide-mese-indietro var(--movimento-mese) ease; }',
  'animation: avviso-entra var(--movimento-ritorno) ease;',
  '@keyframes avviso-entra { from { transform: translateY(-8px); } to { transform: translateY(0); } }',
  '.timer-allenamento-popup { top: calc(env(safe-area-inset-top) + 6px); transition: top var(--movimento-ritorno) ease; }',
  '.timer-allenamento-finito { animation: timer-allenamento-flash var(--movimento-flash-timer) ease-in-out infinite; }',
]) {
  assert.ok(css.includes(regola), `regola scala: ${regola.slice(0, 60)}`);
}
// Avviso fisso senza dissolvenza: niente opacity nei keyframes.
assert.ok(!css.includes('@keyframes avviso-entra { from { opacity'), 'avviso senza dissolvenza');

// Swipe mese e striscia giorni sulla stessa scala.
assert.ok(leggi('lib/swipe-mese-calendario.js').includes("'transform var(--movimento-mese) ease'"), 'swipe mese = frecce .26s');
const calcolatrice = leggi('components/GeneratoreUnico.js');
assert.ok(calcolatrice.includes("'transform var(--movimento-mese) ease'"), 'calendario macro swipe .26s');
assert.ok(calcolatrice.includes("'left var(--movimento-ritorno) ease, transform var(--movimento-ritorno) ease, color var(--movimento-ritorno) ease'"), 'striscia giorni ritorno .25s');
assert.ok(calcolatrice.includes('ritardoMs: MOVIMENTO_RITORNO_MS,'), 'timer striscia giorni gemello (navigatore tocchi rapidi)');

// Ritorni .25s ovunque: swipe alimenti, pull, rotella indietro.
const swipe = leggi('components/SwipeElimina.js');
for (const regola of [
  "'opacity var(--movimento-ritorno) ease'",
  "'width var(--movimento-ritorno) ease, opacity var(--movimento-ritorno) ease'",
  "'transform var(--movimento-ritorno) ease, opacity var(--movimento-ritorno) ease'",
]) {
  assert.ok(swipe.includes(regola), `swipe alimenti: ${regola}`);
}
assert.equal((swipe.match(/MOVIMENTO_RITORNO_MS/g) || []).length, 3, 'timer swipe gemelli (import + 2)');
const pull = leggi('components/PullRefresh.js');
assert.ok(pull.includes("'transform var(--movimento-ritorno) ease'"), 'pull-refresh ritorno .25s');
assert.ok(pull.includes("'gira-refresh var(--movimento-rotella-refresh) linear infinite'"), 'rotella refresh eccezione');
const transizione = leggi('components/TransizionePagina.js');
assert.ok(transizione.includes("'transform var(--movimento-ritorno) ease'"), 'rotella indietro ritorno .25s');
assert.ok(transizione.includes("'width var(--movimento-ritorno) ease, height var(--movimento-ritorno) ease'"), 'rotella indietro misura .25s');
assert.equal((transizione.match(/MOVIMENTO_TOCCO_MS/g) || []).length, 4, 'durata bounce unica anche per attesa fine bounce');
assert.ok(leggi('components/Tendina.js').includes('durata + 10'), 'smontaggio tendina a animazione finita');
// Campanella intatta: stesso bounce unico, nessuna durata sua.
assert.ok(leggi('components/CampanellaNotifiche.js').includes("className={bounce ? 'tasto-bounce' : undefined}"), 'campanella bounce unico');

// Nessuna vecchia durata residua in tutta l'app (CSS e inline):
// ogni transition/animation passa dalla scala, unica eccezione
// il trucco autofill login 5000s, che non e un movimento.
const cartelle = ['app', 'components', 'lib'];
const fileApp = [];
for (const cartella of cartelle) {
  for (const nome of readdirSync(new URL(`${cartella}/`, radice), { recursive: true })) {
    if (/\.(js|css)$/.test(nome)) fileApp.push(`${cartella}/${nome}`);
  }
}
for (const file of fileApp) {
  const sorgente = leggi(file);
  for (const vecchia of ['.18s', '.22s', '.23s', '.28s']) {
    assert.ok(!sorgente.includes(vecchia), `${file}: vecchia durata ${vecchia} eliminata`);
  }
  for (const riga of sorgente.split('\n')) {
    if (/(transition|animation):/.test(riga) && !riga.includes('5000s')) {
      assert.ok(
        riga.includes('var(--movimento-') || riga.includes('var(--durata-tendina)') || riga.includes('transition: transizione'),
        `${file}: movimento fuori scala: ${riga.trim().slice(0, 90)}`,
      );
    }
  }
}
// Tendine: vecchia durata fissa eliminata ovunque, resta la
// dinamica 240-450 ms proporzionale all'altezza.
assert.ok(!css.includes('--movimento-tendina'), 'vecchia variabile tendina fissa eliminata');
assert.equal((css.match(/--durata-tendina:/g) || []).length, 1, '--durata-tendina definita una volta');
assert.ok(css.includes('--durata-tendina: .24s;'), 'default tendina = minimo 240 ms');
assert.equal(DURATA_TENDINA_MIN_MS, 240);
assert.equal(DURATA_TENDINA_MAX_MS, 450);
assert.equal(durataTendinaMs(50), 240, 'una riga ~50px = 240 ms');
assert.equal(durataTendinaMs(200), 340, 'Alimentazione ~200px = 340 ms');
assert.equal(durataTendinaMs(10000), 450, 'tetto 450 ms');
console.log('Punto 15 movimenti: scala unica ok');
