import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

const leggi = (p) => readFileSync(new URL(`../${p}`, import.meta.url), 'utf8');
const hook = leggi('lib/blocco-scroll-popup-centrale.js');
assert.ok(hook.includes('aperti += 1') && hook.includes('aperti = Math.max(0, aperti - 1)'), 'conteggio pop-up centrali annidati');
assert.ok(hook.includes("body.style.position = 'fixed'"), 'pagina bloccata');
assert.ok(hook.includes('window.scrollTo(x, y)'), 'posizione ripristinata');
assert.ok(hook.includes("'[data-popup-centrale=\"1\"]'"), 'scorre solo interno pop-up centrale');
assert.ok(hook.includes("addEventListener('keydown', fermaTasti"), 'tasti scroll bloccati fuori dal centrale');
const css = leggi('app/globals.css');
assert.ok(css.includes('[data-popup-centrale="1"] > * { max-height: calc(var(--altezza-viewport-visivo) - 36px); overflow-y: auto; overscroll-behavior: contain; }'), 'scroll solo interno riquadro centrale');

assert.ok(!leggi('components/CalendarioCoach.js').includes('popupData'), 'calendario coach senza pop-up cambia data');
for (const [file, uso] of [
  ['components/ConfermaCentrale.js', 'useBloccoScrollPopupCentrale()'],
  ['components/GiornateSalvate.js', 'useBloccoScrollPopupCentrale(true)'],
  ['components/CampanellaNotifiche.js', 'useBloccoScrollPopupCentrale(richiestaAperta)'],
  ['app/coach/scheda/[id]/page.js', 'useBloccoScrollPopupCentrale(Boolean(popUpInvia))'],
]) {
  const testo = leggi(file);
  assert.ok(testo.includes(uso), `${file} blocco scroll centrale`);
  // A15: il calendario Salva DATA è marcato centrale nel
  // CalendarioCliente unico (alimentazione-ui), non in Giornate.
  const marcato = file === 'components/GiornateSalvate.js'
    ? leggi('components/alimentazione-ui.js').includes('data-popup-centrale="1"')
    : testo.includes('data-popup-centrale="1"');
  assert.ok(marcato, `${file} marcato centrale`);
}

// Refresh mai con click attivo su pop-up centrali o a comparsa sul
// posto (regola unica in PullRefresh, vale anche per i futuri) e
// tasti P/D/M tenuti premuti; centrale aperto durante il gesto lo
// annulla.
const pullRefresh = leggi('components/PullRefresh.js');
assert.ok(pullRefresh.includes('[data-popup-sul-posto], [data-popup-centrale="1"], .popup-centrale'), 'pull-refresh escluso su pop-up a comparsa e centrali');
assert.ok(pullRefresh.includes("document.querySelector('[data-popup-centrale=\"1\"], .popup-centrale')"), 'centrale aperto durante gesto annulla refresh');
assert.ok(pullRefresh.includes('[data-no-pull-refresh]'), 'pull-refresh escluso sulle zone marcate');
assert.ok(pullRefresh.includes('if (e.touches.length !== 1) { annulla(); return; }'), 'secondo dito annulla il gesto refresh');
const vista = leggi('components/SchedaView.js');
assert.equal((vista.match(/data-no-pull-refresh="1"/g) || []).length, 2, 'D/M e P cliente senza pull-refresh');
assert.ok(leggi('components/SchedaEditor.js').includes('data-no-pull-refresh="1"'), 'P editor senza pull-refresh');

// Eccezione Vincenzo solo tasto P: fixed ancorato subito sopra il
// tasto premuto. D/M cliente restano absolute attaccati alla pagina.
for (const file of ['components/SchedaView.js', 'components/SchedaEditor.js']) {
  const testo = leggi(file);
  assert.ok(testo.includes("position: 'fixed', left: '50%'"), `${file} P fixed sopra tasto`);
  assert.ok(testo.includes('window.innerHeight - r.top + 8'), `${file} P bottom dal rect`);
}
assert.ok(vista.includes("position: 'absolute', left: '50%'"), 'D/M cliente absolute');
console.log('test-popup-scroll: ok');
