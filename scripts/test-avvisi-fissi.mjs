// Avvisi conferma/errore: pila fissa unica sotto la barra, nuovo in
// alto e vecchi sotto, timer indipendente 5s, niente countdown.
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { DURATA_AVVISO_MS, normalizzaTipoAvviso } from '../lib/avvisi.js';

assert.equal(DURATA_AVVISO_MS, 5000);
// Punto 16: tipo sempre esplicito, mai dedotto dal testo; senza
// tipo dichiarato l'avviso è neutro, non verde "ok".
assert.equal(normalizzaTipoAvviso('ok'), 'ok');
assert.equal(normalizzaTipoAvviso('errore'), 'errore');
assert.equal(normalizzaTipoAvviso('info'), 'info');
assert.equal(normalizzaTipoAvviso('successo'), 'ok');
assert.equal(normalizzaTipoAvviso(undefined), 'info');

const radice = new URL('../', import.meta.url);
const leggi = (p) => readFileSync(new URL(p, radice), 'utf8');
const pila = leggi('components/AvvisiFissi.js');
const css = leggi('app/globals.css');
const layout = leggi('app/layout.js');
assert.ok(layout.includes('<AvvisiFissi />'), 'pila montata nel layout');
assert.ok(pila.includes('[{ id, testo, tipo }, ...correnti]'), 'nuovo in alto, vecchi sotto');
assert.ok(pila.includes('DURATA_AVVISO_MS'), 'timer 5s per avviso');
assert.ok(!/className=.*countdown|secondiResidui|tempoResiduo/.test(pila), 'niente barra countdown');
// Punto 2: niente altezza fissa unica; senza barra 12px dal bordo,
// con barra misura vera + 8px sotto (marcatori data-barra-superiore).
assert.ok(css.includes('.pila-avvisi { position: fixed; top: calc(12px + env(safe-area-inset-top))'), 'senza barra: 12px dal bordo');
assert.ok(!css.includes('top: calc(60px'), 'vecchia regola 60px eliminata');
assert.ok(pila.includes('data-barra-superiore="1"') && pila.includes('DISTANZA_SOTTO_BARRA_PX = 8'), 'misura barra vera, 8px sotto');
for (const file of ['app/coach/page.js','app/coach/scheda/[id]/page.js','app/cliente/page.js','app/cliente/scheda/[id]/page.js','components/AlimentazioneUnica.js','components/alimentazione-ui.js']) {
  assert.ok(leggi(file).includes('data-barra-superiore="1"'), `${file} marca la barra superiore`);
}
assert.ok(css.includes('pointer-events: none'), 'non blocca i tocchi');
// Punto 17: pastiglia Offline in prima posizione nella stessa pila.
assert.ok(pila.includes('EVENTO_PASTIGLIA_OFFLINE') && pila.includes('⚠️ Offline'), 'pastiglia offline nella pila');
assert.ok(pila.indexOf('⚠️ Offline') < pila.indexOf('{avvisi.map'), 'pastiglia prima degli avvisi');

// Vecchie regole eliminate: niente stato/render avviso nelle pagine migrate.
for (const [file, vietati] of [
  ['app/coach/page.js', ['chatErrore', '{messaggio && <div className="ok">']],
  ['app/cliente/page.js', ['messaggio-su-scuro', 'messaggio-ok']],
  ['app/login/page.js', ['{errore && <div className="messaggio messaggio-errore">']],
  ['app/registrati/page.js', ['{errore && <div className="messaggio messaggio-errore">']],
  ['components/CalendarioCoach.js', ['const [errore, setErrore]']],
  ['components/PromemoriaPesoCoach.js', ['const [errore, setErrore]']],
  ['components/CalcolatriceMacro.js', ['messaggioTrasferimento &&']],
]) {
  const testo = leggi(file);
  assert.ok(testo.includes("from '../../lib/avvisi'") || testo.includes("from '../lib/avvisi'"), `${file} usa lib/avvisi`);
  for (const v of vietati) assert.ok(!testo.includes(v), `${file} senza vecchia regola: ${v}`);
}
console.log('test-avvisi-fissi ok');
