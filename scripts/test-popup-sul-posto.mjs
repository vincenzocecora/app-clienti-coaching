import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { Z_POPUP_SUL_POSTO, calcolaPosizionePopupSulPosto } from '../lib/popup-sul-posto.js';

const leggi = (p) => readFileSync(new URL(`../${p}`, import.meta.url), 'utf8');

// Regola fissa: sopra schermate intere, centrali, offline, timer.
assert.ok(Z_POPUP_SUL_POSTO > 1000, 'z unico sopra ogni elemento');

// Sotto il tasto quando c'è spazio (orario calendario).
assert.deepEqual(
  calcolaPosizionePopupSulPosto({
    ancora: { left: 20, right: 78, top: 100, bottom: 136 },
    larghezza: 92, altezza: 220, larghezzaSchermo: 390, altezzaSchermo: 844,
  }),
  { left: 20, top: 143, sopra: false },
);
// Vicino al fondo: si ribalta sopra, mai tagliato sotto.
assert.deepEqual(
  calcolaPosizionePopupSulPosto({
    ancora: { left: 20, right: 78, top: 760, bottom: 796 },
    larghezza: 92, altezza: 220, larghezzaSchermo: 390, altezzaSchermo: 844,
  }),
  { left: 20, top: 533, sopra: true },
);
// Allineamento destra e clamp ai lati.
assert.equal(calcolaPosizionePopupSulPosto({
  ancora: { left: 340, right: 376, top: 100, bottom: 136 },
  larghezza: 220, altezza: 120, larghezzaSchermo: 390, altezzaSchermo: 844,
  allineamento: 'destra',
}).left, 156);
assert.equal(calcolaPosizionePopupSulPosto({
  ancora: { left: 380, right: 390, top: 100, bottom: 136 },
  larghezza: 220, altezza: 120, larghezzaSchermo: 390, altezzaSchermo: 844,
}).left, 162);

// Unico contenitore portal: fuori da tendine/opacity che tagliano.
const componente = leggi('components/PopupSulPosto.js');
assert.ok(componente.includes('createPortal(') && componente.includes('document.body'), 'portal su body');
assert.ok(componente.includes('zIndex: Z_POPUP_SUL_POSTO'), 'z unico imposto');
assert.ok(componente.includes("addEventListener('scroll', aggiorna, true)"), 'segue scroll attaccato al tasto');

// Inventario completo: ogni pop-up flottante sul posto usa la regola.
for (const [file, minimo] of [
  ['components/CalendarioCoach.js', 3], // orario, conferma elimina, ombra
  ['components/PromemoriaPesoCoach.js', 1], // conferma rimuovi
  ['app/coach/page.js', 2], // M/F, ordina clienti
  ['components/CampanellaNotifiche.js', 1], // avviso campanella
  ['components/SchedaEditor.js', 1], // inverti programma (+ pennello/P con z unico)
]) {
  const testo = leggi(file);
  assert.ok((testo.match(/<PopupSulPosto/g) || []).length >= minimo, `${file} pop-up sul posto con regola unica`);
  assert.ok(!/position: 'absolute'[^}]*zIndex: (50|60|200|1000)/.test(testo), `${file} nessun z locale concorrente`);
}
for (const file of ['components/SchedaEditor.js', 'components/SchedaView.js']) {
  assert.ok(leggi(file).includes('zIndex: Z_POPUP_SUL_POSTO'), `${file} P/D/M/pennello z unico`);
}
console.log('test-popup-sul-posto ok');
