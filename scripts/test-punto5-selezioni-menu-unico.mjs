import assert from 'node:assert/strict';
import { readFileSync, readdirSync } from 'node:fs';

const leggi = (p) => readFileSync(new URL(`../${p}`, import.meta.url), 'utf8');
const menu = leggi('components/MenuSelezione.js');

// Menu unico sul posto: sopra tutto, chiude fuori/scegliendo,
// liste lunghe scorrono dentro, opzioni 32, selezionata bordeaux.
assert.match(menu, /PopupSulPosto/);
assert.match(menu, /useChiusuraClickFuori\(\(\) => setAperto\(false\)\)/);
assert.match(menu, /maxHeight: 260, overflowY: 'auto'/);
assert.match(menu, /height: 32, minHeight: 32/);
assert.match(menu, /background: selezionata \? GRADIENTE_BORDEAUX : '#fff', color: selezionata \? '#fff'/);
assert.match(menu, /borderRadius: 10/);
// SceltaDue M/F: due tasti affiancati, selezionato bordeaux.
assert.match(menu, /export function SceltaDue/);
assert.match(menu, /aria-pressed=\{selezionata\}/);

// Nessuna tendina del telefono né radio M/F in tutta l'app.
const sorgenti = [];
for (const dir of ['app', 'components']) {
  for (const nome of readdirSync(new URL(`../${dir}`, import.meta.url), { recursive: true })) {
    if (String(nome).endsWith('.js')) sorgenti.push(`${dir}/${nome}`);
  }
}
for (const p of sorgenti) {
  const t = leggi(p);
  assert.doesNotMatch(t, /<select[\s>]/, `${p}: tendina nativa residua`);
  assert.doesNotMatch(t, /type="radio"/, `${p}: radio residuo`);
}

// Tutte le selezioni passano dal menu unico / SceltaDue.
for (const [p, atteso] of [
  ['components/SchedaEditor.js', /MenuSelezione[\s\S]*SceltaDue/],
  ['components/PromemoriaPesoCoach.js', /MenuSelezione/],
  ['components/GeneratoreAlimentare.js', /MenuSelezione[\s\S]*testoTasto="\+"/],
  ['components/CalcolatriceMacro.js', /MenuSelezione[\s\S]*testoTasto="\+"/],
  ['app/coach/page.js', /MenuSelezione[\s\S]*SceltaDue/],
  ['app/registrati/page.js', /SceltaDue/],
]) assert.match(leggi(p), atteso, p);

// Vecchie scocche menu duplicate eliminate: una sola definizione.
for (const p of ['app/coach/page.js', 'components/SchedaEditor.js', 'components/CalendarioCoach.js']) {
  assert.doesNotMatch(leggi(p), /const STILE_POPUP_(MENU_)?COACH =/, p);
  assert.match(leggi(p), /STILE_MENU_SELEZIONE/, p);
}
assert.doesNotMatch(leggi('app/globals.css'), /(^|[\s,])select[,:{ ]/m, 'globals: regole select morte');
console.log('test-punto5-selezioni-menu-unico ok');
