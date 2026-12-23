import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

const leggi = (p) => readFileSync(new URL(`../${p}`, import.meta.url), 'utf8');
const css = leggi('app/globals.css');
const layout = leggi('app/layout.js');
const componente = leggi('components/BarreBloccateTastiera.js');
const generatore = leggi('components/GeneratoreUnico.js');
const ui = leggi('components/alimentazione-ui.js');
const avvisi = leggi('components/AvvisiFissi.js');

// Regola unica barre bloccate con tastiera (Vincenzo 2026-12-23):
// ovunque ci sia compilazione, le barre bloccate restano visibili
// e non scorrono su con tastierino/tastiera.
assert.ok(layout.includes('<BarreBloccateTastiera />'), 'misuratore viewport visiva montato nel layout');
assert.ok(layout.includes("interactiveWidget: 'resizes-content'"), 'tastiera ridimensiona il contenuto dove supportato');
assert.ok(componente.includes('window.visualViewport') && componente.includes('offsetTop'), 'spostamento viewport visiva misurato');
assert.ok(componente.includes("'--spostamento-viewport-visivo'") && componente.includes("'--altezza-viewport-visivo'") && componente.includes("'--altezza-tastiera'"), 'variabili uniche pubblicate');
assert.ok(componente.includes("addEventListener('resize'") && componente.includes("addEventListener('scroll'"), 'aggiornamento su resize/scroll viewport visiva');
assert.ok(css.includes('--spostamento-viewport-visivo: 0px;'), 'a tastiera chiusa spostamento zero');
// Solo i fixed sommano lo spostamento: le barre sticky si
// agganciano già al bordo visibile del proprio contenitore;
// sommarlo anche a loro lasciava un vuoto sopra la barra
// (campo ricerca, Vincenzo 2026-12-23).
assert.match(css, /\.barra-fissa \{ position: sticky; top: env\(safe-area-inset-top\);/, 'pannello COACH ed editor bloccati senza vuoto con tastiera');
assert.match(css, /\.ricerca-cliente-fissa\{position:sticky;top:calc\(50px \+ env\(safe-area-inset-top\)\);/, 'ricerca cliente bloccata sotto barra COACH senza vuoto con tastiera');
assert.ok(css.includes('[data-barra-superiore="1"]:not(.barra-fissa) { top: 0 !important; }'), 'barre superiori sezioni bloccate senza vuoto con tastiera');
assert.ok(css.includes('[data-barra-bloccata="1"] { top: 50px !important; }'), 'TOTALE GIORNATA bloccato sotto barra sezione senza vuoto con tastiera');
assert.match(css, /\.home-trasparente>div>div:first-child\{position:sticky!important;top:0!important;/, 'riga alta HOME bloccata senza vuoto con tastiera');
assert.ok(generatore.includes('barraBloccata') && generatore.includes('top: 50,'), 'TOTALE GIORNATA marcato barra bloccata');
assert.ok(!css.split('\n').some((riga) => riga.includes('sticky') && riga.includes('--spostamento-viewport-visivo')), 'nessuna barra sticky somma lo spostamento: niente vuoto sopra');
assert.ok(ui.includes("data-barra-bloccata={barraBloccata ? '1' : undefined}"), 'BoxTotali espone la marca barra bloccata');
// Vicini coerenti: avvisi sotto barra, pop-up centrali e timer
// restano nella viewport visibile con tastiera aperta.
assert.ok(css.includes('.pila-avvisi { position: fixed; top: calc(12px + env(safe-area-inset-top) + var(--spostamento-viewport-visivo));'), 'pila avvisi segue il bordo visibile');
assert.ok(avvisi.includes('window.visualViewport.offsetTop'), 'misura avvisi riportata in coordinate layout');
assert.ok(css.includes('.popup-centrale { position: fixed; left: 0; right: 0; top: var(--spostamento-viewport-visivo); height: var(--altezza-viewport-visivo);'), 'pop-up centrali nella viewport visibile');
assert.ok(css.includes('max-height: calc(var(--altezza-viewport-visivo) - 36px)'), 'interno pop-up centrale entro viewport visibile');

// Schermata ferma: le schermate a tutto schermo con
// compilazione si agganciano alla viewport visiva.
assert.ok(css.includes('.schermata-bloccata-tastiera { top: var(--spostamento-viewport-visivo) !important; height: var(--altezza-viewport-visivo) !important; bottom: auto !important; }'), 'schermata ferma sopra la tastiera');
for (const f of ['components/AlimentazioneUnica.js', 'app/cliente/page.js', 'app/cliente/scheda/[id]/page.js']) {
  assert.ok(leggi(f).includes('schermata-bloccata-tastiera'), `${f}: schermata ferma con tastiera`);
}
assert.ok(ui.includes('className="schermata-bloccata-tastiera"'), 'overlay Report/Database/Crea fermo con tastiera');
assert.ok(css.includes('.pagina-login { position: fixed; left: 0; right: 0; top: var(--spostamento-viewport-visivo); height: var(--altezza-viewport-visivo);'), 'login/registrati/privacy/INFO fermi con tastiera');

// Ultimi riquadri sopra la tastiera, barre ferme: spazio in
// fondo alle pagine normali e margini di scorrimento dei campi
// sotto le barre bloccate.
assert.ok(componente.includes('window.innerHeight - vv.height'), 'altezza tastiera misurata dalla viewport visiva');
assert.ok(css.includes('--altezza-tastiera: 0px;'), 'a tastiera chiusa altezza tastiera zero');
assert.ok(css.includes('main.container { padding-top: calc(12px + env(safe-area-inset-top)); padding-bottom: calc(12px + var(--altezza-tastiera)); }'), 'ultimi riquadri pagine normali sopra la tastiera');
assert.ok(css.includes('main.container { padding-top: calc(9px + env(safe-area-inset-top)); padding-bottom: calc(9px + var(--altezza-tastiera)); }'), 'ultimi riquadri telefono sopra la tastiera');
assert.ok(css.includes('input, textarea, [contenteditable="true"] { scroll-margin-top: 72px; scroll-margin-bottom: 16px; }'), 'campi sotto barra bloccata e sopra tastiera');
assert.ok(css.includes('.pannello-coach input'), 'campi pannello COACH sotto barra e ricerca bloccate');
assert.ok(generatore.includes('className="generatore-macro"') && css.includes('.generatore-macro input'), 'campi Generatore sotto barra e TOTALE GIORNATA bloccati');

console.log('test-barre-bloccate-tastiera: OK');
