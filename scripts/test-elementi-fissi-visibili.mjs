// Elementi fissi sempre visibili (2026-12-23): tastiera e
// scorrimento pagina invariati; solo le barre fissate in alto
// sommano lo spostamento della viewport visiva al proprio top.
import assert from 'node:assert/strict';
import { existsSync, readFileSync } from 'node:fs';

const radice = new URL('../', import.meta.url);
const leggi = (p) => readFileSync(new URL(p, radice), 'utf8');
const VAR = 'var(--spostamento-viewport-visivo, 0px)';

const componente = leggi('components/ElementiFissiVisibili.js');
assert.ok(componente.includes('visualViewport.offsetTop'), 'misura solo lo spostamento viewport visiva');
assert.ok(componente.includes("setProperty(\n        '--spostamento-viewport-visivo'"), 'pubblica la variabile unica');
assert.ok(!componente.includes('scrollTo') && !componente.includes('scrollIntoView'), 'nessuno scroll forzato');
assert.ok(!componente.includes('offsetHeight') && !componente.includes('innerHeight'), 'nessun ridimensionamento schermata');
assert.equal(existsSync(new URL('components/BarreBloccateTastiera.js', radice)), false, 'vecchio sistema tastiera eliminato');

const layout = leggi('app/layout.js');
assert.ok(layout.includes("import ElementiFissiVisibili from '../components/ElementiFissiVisibili';"), 'montato in layout');
assert.ok(layout.includes('<ElementiFissiVisibili />'), 'montato una volta');
assert.ok(!layout.includes('interactiveWidget'), 'viewport invariata, tastiera come prima');

for (const p of ['components/AlimentazioneUnica.js', 'components/alimentazione-ui.js', 'app/cliente/page.js', 'app/cliente/scheda/[id]/page.js']) {
  assert.ok(leggi(p).includes(`top: '${VAR}'`), `${p}: barra Indietro sempre visibile`);
}
assert.ok(leggi('components/GeneratoreUnico.js').includes(`top: 'calc(50px + ${VAR})'`), 'TOTALE GIORNATA sempre visibile sotto la barra');
const css = leggi('app/globals.css');
assert.ok(css.includes(`.barra-fissa { position: sticky; top: calc(env(safe-area-inset-top) + ${VAR});`), 'barra pannello COACH/editor sempre visibile');
assert.ok(css.includes(`.ricerca-cliente-fissa{position:sticky;top:calc(50px + env(safe-area-inset-top) + ${VAR});`), 'ricerca cliente sempre visibile');
assert.ok(css.includes(`.striscia-superiore{position:fixed;top:${VAR};`), 'striscia superiore sempre visibile');
assert.ok(!css.includes('schermata-bloccata-tastiera'), 'nessuna schermata bloccata');
assert.ok(leggi('components/AvvisiFissi.js').includes('window.visualViewport?.offsetTop'), 'avvisi sotto la barra visibile');

console.log('test-elementi-fissi-visibili: OK');
