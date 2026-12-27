import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
const leggi = (f) => readFileSync(new URL('../' + f, import.meta.url), 'utf8');

// Regressione delirio tastiera+scorrimento (video 2026-12-27):
// offsetTop inseguito sempre con ritardo lasciava la barra a
// metà schermo durante lo scorrimento con tastiera aperta.
const barre = leggi('components/BarreSempreVisibili.js');
// Inseguimento morbido solo mentre la tastiera si muove:
// altezza viewport in cambiamento o finestra dopo focus.
assert.ok(barre.includes('tastieraInMovimentoFinoA'), 'finestra tastiera in movimento');
assert.ok(barre.includes('Math.abs(viewport.height - altezzaViewport) > 0.5'), 'movimento tastiera da altezza viewport');
assert.ok(barre.includes("window.addEventListener('focusin', cambioFocus"), 'focusin apre la finestra morbida');
assert.ok(barre.includes("window.addEventListener('focusout', cambioFocus"), 'focusout apre la finestra morbida');
// A tastiera ferma aggancio sincrono nello stesso evento.
assert.ok(barre.includes('fermaInseguimento();\n        mostrato = obiettivo;\n        applica();'), 'scorrimento a tastiera ferma: aggancio immediato');
// Mai indietro oltre 80px nemmeno durante l'apertura.
assert.ok(barre.includes('Math.abs(obiettivo - mostrato) > 80'), 'ritardo massimo 80px');
// Vecchia regola (inseguimento incondizionato) eliminata:
// aggiornamento senza controllo finestra non deve esistere.
assert.equal(barre.includes("window.addEventListener('focusin', aggiorna"), false, 'vecchio focusin diretto eliminato');
assert.equal(barre.includes("window.addEventListener('focusout', aggiorna"), false, 'vecchio focusout diretto eliminato');
// Variabile unica e ascoltatori viewport invariati.
assert.ok(barre.includes("document.documentElement.style.setProperty('--spostamento-barre-tastiera', valore);"), 'variabile tastiera unica');
assert.ok(barre.includes("viewport.addEventListener('scroll', aggiorna"), 'scroll viewport ascoltato');
assert.ok(barre.includes("viewport.addEventListener('resize', aggiorna"), 'resize viewport ascoltato');
assert.ok(leggi('app/layout.js').includes('<BarreSempreVisibili />'), 'meccanismo comune in layout: ogni superficie');

// Inventario superfici con barra superiore: tutte marcate,
// tutte seguono la stessa variabile unica.
const css = leggi('app/globals.css');
assert.ok(css.includes('[data-barra-superiore="1"] { position: sticky; top: calc(env(safe-area-inset-top) + var(--spostamento-barre-tastiera, 0px)); z-index: 60; }'), 'regola unica barre');
assert.ok(css.includes('.totale-giornata-fisso { position: sticky; top: calc(env(safe-area-inset-top) + var(--spostamento-barre-tastiera, 0px) + 54px); z-index: 55; }'), 'TOTALE GIORNATA stessa variabile');
assert.ok(css.includes('.tendina-barra-coach-fissa{position:sticky;top:calc(env(safe-area-inset-top) + 50px + var(--spostamento-barre-tastiera, 0px));'), 'calendario/promemoria COACH stessa variabile');
const superficiBarra = [
  ['app/coach/page.js', 1], // pannello COACH: ricerca, chat, calendario, promemoria
  ['app/cliente/page.js', 2], // HOME + vista sezione (chat/peso)
  ['app/cliente/scheda/[id]/page.js', 2], // MENÙ + Dati/Macro/Allenamento
  ['app/coach/scheda/[id]/page.js', 1], // editor
  ['components/AlimentazioneUnica.js', 2], // Alimentazione/Generatore/Consigli
  ['components/alimentazione-ui.js', 1], // overlay Database/Report/Crea
];
for (const [f, quante] of superficiBarra) {
  assert.equal((leggi(f).match(/data-barra-superiore="1"/g) || []).length, quante, `${f}: barre marcate`);
}
// Superfici con input senza barra propria: login/registrazione
// sono gusci fixed a tutto schermo, pop-up centrali fixed:
// nessuna barra sticky da spostare, meccanismo non le tocca.
assert.ok(css.includes('.pagina-login { position: fixed; inset: 0;'), 'login/registrazione guscio fixed');
assert.ok(css.includes('.popup-centrale { position: fixed; inset: 0;'), 'pop-up centrali fixed');
for (const f of ['app/login/page.js', 'app/registrati/page.js']) {
  assert.equal(leggi(f).includes('data-barra-superiore'), false, `${f}: nessuna barra sticky`);
}
// Campanella/notifiche e bounce fuori dal meccanismo.
assert.equal(barre.includes('Campanella'), false, 'campanella non toccata');
assert.equal(css.includes('transform: translateY(var(--spostamento-barre-tastiera'), false, 'niente transform sulle barre');
console.log('barre tastiera scorrimento ok');
