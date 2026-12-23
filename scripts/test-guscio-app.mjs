// Guscio app (Vincenzo 2026-12-23): barre ferme fuori,
// contenuto scorrevole dentro. La pagina fuori non scorre mai,
// il guscio e' alto quanto la zona visibile sopra la tastiera
// e dentro scorre solo il contenuto: niente flash delle barre.
// Vecchio sistema che spostava le barre con transform eliminato.
import assert from 'node:assert/strict';
import { existsSync, readFileSync } from 'node:fs';

const radice = new URL('../', import.meta.url);
const leggi = (p) => readFileSync(new URL(p, radice), 'utf8');

assert.equal(existsSync(new URL('components/ElementiFissiVisibili.js', radice)), false, 'vecchio sistema barre che inseguono eliminato');
const guscio = leggi('components/GuscioApp.js');
assert.ok(guscio.includes("setProperty('--vv-top'"), 'guscio segue la zona visibile (alto)');
assert.ok(guscio.includes("setProperty('--vv-altezza'"), 'guscio alto quanto la zona visibile sopra la tastiera');
assert.ok(guscio.includes('window.scrollTo(0, 0)'), 'pagina fuori rimessa a zero, mai spostata dalla tastiera');
assert.ok(guscio.includes('mostraCampo'), 'campo attivo portato in vista dentro il contenitore');
assert.ok(!guscio.includes('translate3d'), 'nessuna barra spostata con transform');
assert.ok(guscio.includes("viewport.addEventListener('resize', avvia)"), 'aggiornamento a ogni cambio zona visibile');

const layout = leggi('app/layout.js');
assert.ok(layout.includes("import GuscioApp from '../components/GuscioApp';"), 'guscio montato in layout');
assert.ok(layout.includes('<GuscioApp />'), 'guscio montato una volta');
assert.ok(!layout.includes('ElementiFissiVisibili'), 'vecchio componente fuori dal layout');
assert.ok(layout.includes("interactiveWidget: 'resizes-content'"), 'tastiera accorcia la pagina dove supportato');
assert.ok(layout.indexOf('<FooterContatti />') > layout.indexOf('<main'), 'footer dentro il guscio, scorre col contenuto');

const css = leggi('app/globals.css');
assert.ok(css.includes('html, body { height: 100%; overflow: hidden; }'), 'pagina fuori bloccata');
assert.ok(css.includes('main.container { position: fixed; left: 0; right: 0; top: var(--vv-top); height: var(--vv-altezza); overflow-y: auto;'), 'guscio pagine normali fermo, contenuto dentro');
assert.ok(css.includes('.schermata-intera { position: fixed; left: 0; right: 0; top: var(--vv-top); height: var(--vv-altezza); overflow-y: auto;'), 'schermate a tutto schermo stesso guscio');
assert.ok(css.includes('.pagina-login { position: fixed; left: 0; right: 0; top: var(--vv-top); height: var(--vv-altezza);'), 'login stesso guscio');
assert.ok(css.includes('.barra-fissa { position: sticky; top: env(safe-area-inset-top);'), 'barra pannello COACH/editor sticky nel guscio');
assert.ok(css.includes('box-shadow:0 -100vh 0 0 #4d0000'), 'riempimento bordeaux sopra le barre resta');

for (const p of ['app/cliente/page.js', 'app/cliente/scheda/[id]/page.js', 'components/AlimentazioneUnica.js', 'components/alimentazione-ui.js']) {
  const testo = leggi(p);
  assert.ok(testo.includes('schermata-intera'), `${p}: schermata nel guscio`);
  assert.ok(!testo.includes("position: 'fixed', inset: 0, zIndex: 100, overflowY: 'auto'"), `${p}: vecchio tutto schermo fuori dal guscio eliminato`);
}
assert.ok(leggi('components/GeneratoreUnico.js').includes('top: 50,'), 'TOTALE GIORNATA si fissa sotto la barra scorrendo');
assert.ok(leggi('components/TransizionePagina.js').includes("querySelector('main.container')"), 'posizione scroll salvata nel guscio');
assert.ok(!leggi('components/TransizionePagina.js').includes('window.scrollY'), 'niente scroll pagina fuori');

console.log('test-guscio-app: OK');
