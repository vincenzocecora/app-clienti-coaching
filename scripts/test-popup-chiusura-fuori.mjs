import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

const leggi = (p) => readFileSync(new URL(`../${p}`, import.meta.url), 'utf8');

// Regola unica: premendo qualsiasi punto fuori, il pop-up a
// comparsa scompare; dentro [data-popup-sul-posto] non chiude.
const hook = leggi('lib/chiusura-click-fuori.js');
for (const evento of ['pointerdown', 'mousedown', 'touchstart']) {
  assert.ok(hook.includes(`addEventListener('${evento}'`), `hook ascolta ${evento}`);
  assert.ok(hook.includes(`removeEventListener('${evento}'`), `hook rimuove ${evento}`);
}
assert.ok(hook.includes("closest?.('[data-popup-sul-posto]')"), 'dentro il pop-up non chiude');
assert.ok(hook.includes('REGOLA UNICA'), 'regola vecchi/futuri documentata');

// Ogni superficie con pop-up a comparsa usa l'hook unico e marca
// tasto/pop-up; nessun listener proprio di chiusura fuori.
const superfici = [
  ['app/coach/page.js', [
    'setSessoPopupId(null)', 'setMenuOrdina(false)',
    'setConfermaElimina(null)', 'setConfermaEliminaCliente(null)',
    'setConfermaEliminaDefinitiva(null)', 'setConfermaSvuotaCestino(false)',
    'setConfermaEliminaMsg(null)', 'setConfermaEliminaPesata(null)',
    'setConfermaEliminaMacroFeedback(null)',
  ]],
  ['components/SchedaEditor.js', ['chiudiPopUpPennello()', 'setPopUpInverti(null)']],
  ['components/CalendarioCoach.js', [
    'setPopupOra(null)', 'setConfermaEliminaId(null)',
    'setPosizioneConfermaElimina(null)', 'setMenuClienteId(null)',
    'setAssocia(null)',
  ]],
  ['components/PromemoriaPesoCoach.js', ['setConfermaRimuoviId(null)', 'setPosizioneConferma(null)']],
  ['components/CampanellaNotifiche.js', ['setPopUp(null)']],
];
for (const [file, chiusure] of superfici) {
  const testo = leggi(file);
  assert.ok(testo.includes('useChiusuraClickFuori('), `${file} usa hook unico`);
  assert.ok(testo.includes('data-popup-sul-posto'), `${file} marca pop-up sul posto`);
  for (const chiusura of chiusure) {
    assert.ok(testo.includes(chiusura), `${file} chiude fuori: ${chiusura}`);
  }
  assert.ok(!testo.includes("addEventListener('mousedown'"), `${file} niente listener proprio mousedown`);
  assert.ok(!testo.includes("addEventListener('pointerdown'"), `${file} niente listener proprio pointerdown`);
}
console.log('test-popup-chiusura-fuori: ok');
