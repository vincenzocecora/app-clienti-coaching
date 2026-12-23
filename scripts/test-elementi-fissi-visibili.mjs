// Elementi fissi sempre visibili (2026-12-23): tastiera e
// scorrimento pagina invariati; solo le barre in alto e gli
// elementi fissati in alto seguono lo spostamento della
// viewport visiva, con transform applicato a loro soli e
// livello grafico pre-creato. Niente flash: gli eventi della
// viewport su iOS arrivano dopo la pittura e la barra spariva
// per qualche fotogramma, quindi lo spostamento si legge e si
// applica a ogni fotogramma prima della pittura finche un
// campo e attivo o la tastiera si sta chiudendo.
import assert from 'node:assert/strict';
import { existsSync, readFileSync } from 'node:fs';

const radice = new URL('../', import.meta.url);
const leggi = (p) => readFileSync(new URL(p, radice), 'utf8');

const componente = leggi('components/ElementiFissiVisibili.js');
assert.ok(componente.includes('visualViewport.offsetTop'), 'misura solo lo spostamento viewport visiva');
assert.ok(componente.includes('translate3d(0, ${spostamento}px, 0)'), 'spostamento con transform solo sugli elementi fissi');
assert.ok(componente.includes('fotogramma = requestAnimationFrame(controlla)'), 'controllo a ogni fotogramma prima della pittura (niente flash)');
assert.ok(!componente.includes("viewport.addEventListener"), 'nessun evento viewport in ritardo su iOS');
assert.ok(componente.includes("window.addEventListener('focusin', avvia)"), 'controllo avviato al tocco sul campo, prima che la tastiera salga');
assert.ok(componente.includes("window.addEventListener('focusout', avvia)"), 'controllo attivo anche in chiusura tastiera');
assert.ok(componente.includes("elemento.style.willChange = 'transform'"), 'livello grafico pre-creato, niente ridipintura apertura tastiera');
for (const selettore of ['[data-barra-superiore="1"]', '[data-elemento-fisso="1"]', '.barra-fissa', '.ricerca-cliente-fissa', '.striscia-superiore']) {
  assert.ok(componente.includes(selettore), `elemento fisso coperto: ${selettore}`);
}
assert.ok(!componente.includes('setProperty'), 'nessuna variabile CSS sulla radice');
assert.ok(!componente.includes('scrollTo') && !componente.includes('scrollIntoView'), 'nessuno scroll forzato');
assert.ok(!componente.includes('offsetHeight') && !componente.includes('innerHeight'), 'nessun ridimensionamento schermata');
assert.equal(existsSync(new URL('components/BarreBloccateTastiera.js', radice)), false, 'vecchio sistema tastiera eliminato');

const layout = leggi('app/layout.js');
assert.ok(layout.includes("import ElementiFissiVisibili from '../components/ElementiFissiVisibili';"), 'montato in layout');
assert.ok(layout.includes('<ElementiFissiVisibili />'), 'montato una volta');
assert.ok(!layout.includes('interactiveWidget'), 'viewport invariata, tastiera come prima');

// Top di base invariati ovunque: la vecchia variabile non deve
// restare in nessun file dell'app.
for (const p of ['components/AlimentazioneUnica.js', 'components/alimentazione-ui.js', 'app/cliente/page.js', 'app/cliente/scheda/[id]/page.js', 'components/GeneratoreUnico.js', 'app/globals.css']) {
  assert.ok(!leggi(p).includes('--spostamento-viewport-visivo'), `${p}: vecchia variabile eliminata`);
}
for (const p of ['components/AlimentazioneUnica.js', 'app/cliente/page.js', 'app/cliente/scheda/[id]/page.js']) {
  assert.ok(leggi(p).includes("position: 'sticky', top: 0"), `${p}: barra Indietro top di base`);
}
assert.ok(leggi('components/alimentazione-ui.js').includes('top: 0,'), 'overlay top di base');
assert.ok(leggi('components/alimentazione-ui.js').includes("data-elemento-fisso={fisso ? '1' : undefined}"), 'TOTALE marcato elemento fisso');
assert.ok(leggi('components/GeneratoreUnico.js').includes('top: 50,'), 'TOTALE GIORNATA top di base sotto la barra');
assert.ok(leggi('components/GeneratoreUnico.js').includes('<BoxTotali\n        fisso'), 'TOTALE GIORNATA elemento fisso');
const css = leggi('app/globals.css');
assert.ok(css.includes('.barra-fissa { position: sticky; top: env(safe-area-inset-top);'), 'barra pannello COACH/editor top di base');
assert.ok(css.includes('.ricerca-cliente-fissa{position:sticky;top:calc(50px + env(safe-area-inset-top));'), 'ricerca cliente top di base');
assert.ok(css.includes('.striscia-superiore{position:fixed;top:0;'), 'striscia superiore top di base');
assert.ok(!css.includes('schermata-bloccata-tastiera'), 'nessuna schermata bloccata');
assert.ok(leggi('components/AvvisiFissi.js').includes('window.visualViewport?.offsetTop'), 'avvisi sotto la barra visibile');

console.log('test-elementi-fissi-visibili: OK');
