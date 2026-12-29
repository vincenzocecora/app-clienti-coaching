// Tutte le barre superiori ancorate alla barra di stato,
// ovunque: pannello coach, editor, HOME, MENÙ, sezioni
// Dati/Macro/Allenamento, Andamento peso, Alimentazione e
// overlay Report/Database/Crea. Una sola regola fixed immobile per le
// barre marcate data-barra-superiore; calendario e promemoria
// peso fissati subito sotto la barra COACH. TOTALE GIORNATA
// ancorato sotto la barra Alimentazione, sempre visibile;
// ricerca cliente scorre con la pagina.
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
const leggi = (p) => readFileSync(new URL(`../${p}`, import.meta.url), 'utf8');
const css = leggi('app/globals.css');

// Nessuno sticky: barre, calendario/promemoria e TOTALE fixed immobili.
assert.equal((css.match(/position: ?sticky/g) || []).length, 0, 'nessuno sticky residuo');
assert.ok(css.includes('.totale-giornata-fisso { position: fixed; top: calc(var(--spazio-barra-superiore) + 8px);'), 'TOTALE GIORNATA fixed immobile sotto la barra');
assert.ok(css.includes('[data-barra-superiore="1"] { position: fixed; top: var(--safe-area-superiore); left: 0; right: 0; z-index: 60; }'), 'barre fixed immobili sotto safe-area');
assert.ok(css.includes('.tendina-barra-coach-fissa{position:fixed;top:calc(env(safe-area-inset-top) + 50px);'), 'calendario/promemoria sotto la barra COACH ancorata');
assert.ok(css.includes('.tendina-barra-coach-contenuto{max-height:calc(100dvh - env(safe-area-inset-top) - 50px);overflow-y:auto;'), 'scorrimento interno riquadro fissato');
assert.equal(css.includes('--spostamento-barre-tastiera'), false, 'nessuna variabile inseguimento tastiera');
assert.equal(css.includes('barra-fissa'), false, 'vecchia .barra-fissa eliminata');
assert.equal(css.includes('data-barra-tastiera'), false, 'vecchio marcatore tastiera eliminato');
assert.ok(css.includes('.barra-home { top: max(18px, var(--safe-area-superiore));'), 'barra HOME geometria immobile, fondo trasparente invariato');
assert.ok(css.includes('.barra-menu::before { content: ""; position: absolute;'), 'fondo pieno barra MENÙ ancorata');
assert.ok(css.includes('left: calc(50% - 50dvw); right: calc(50% - 50dvw); z-index: -1; pointer-events: none; background-color: #4d0000; background-image: var(--gradiente-bordeaux-verticale); background-size: 100% 100%; background-position: center;'), 'fondo MENÙ argento a tutta larghezza visibile, PC incluso');
assert.ok(css.includes('.ricerca-cliente{position:relative;'), 'ricerca cliente scorre sotto la barra COACH');

// Ogni schermata con barra superiore la marca data-barra-superiore.
const marcate = {
  'app/coach/page.js': 1,
  'app/coach/scheda/[id]/page.js': 1,
  'app/cliente/page.js': 2,
  'app/cliente/scheda/[id]/page.js': 2,
  'components/AlimentazioneUnica.js': 2,
  'components/alimentazione-ui.js': 1,
};
for (const [f, quante] of Object.entries(marcate)) {
  const codice = leggi(f);
  assert.equal((codice.match(/data-barra-superiore="1"/g) || []).length, quante, `${f}: barre marcate`);
  assert.equal(codice.includes("position: 'sticky'"), false, `${f}: nessuna ancora inline duplicata`);
}
assert.ok(leggi('app/cliente/page.js').includes('className="barra-home" data-barra-superiore="1"'), 'riga alta HOME immobile e trasparente');
assert.ok(leggi('app/cliente/page.js').includes('className="contenuto-home"') && css.includes('.contenuto-home { max-width: 400px; margin: 0 auto; padding-top: calc(26px + max(0px, var(--safe-area-superiore) - 18px)); }'), 'HOME spazio barra riservato con safe-area');
assert.ok(leggi('app/cliente/scheda/[id]/page.js').includes('className="barra-menu" data-barra-superiore="1"'), 'riga MENÙ ancorata');
assert.ok(leggi('app/cliente/scheda/[id]/page.js').includes("sezione === 'allenamento' && <TimerAllenamento />"), 'barra Allenamento con timer invariata');
assert.ok(leggi('components/alimentazione-ui.js').includes('export function OverlayPagina'), 'overlay Report/Database/Crea presente');

// TOTALE GIORNATA: ancorato sotto la barra, sempre visibile.
const generatore = leggi('components/GeneratoreUnico.js');
assert.ok(generatore.includes('className="totale-giornata-fisso"'), 'TOTALE GIORNATA fixed dall apertura');
assert.equal(generatore.includes("position: 'sticky'"), false, 'ancora TOTALE solo nella regola CSS unica');
assert.equal(generatore.includes('totaleFisso'), false, 'TOTALE nessuna soglia scroll');
assert.ok(generatore.includes('className="segnaposto-totale-giornata"'), 'TOTALE spazio riservato in testa');

// Calendario/promemoria fixed; meccanismo inseguimento eliminato.
const pannello = leggi('app/coach/page.js');
assert.ok(pannello.includes('<Tendina aperto={calendarioAperto} className="tendina-barra-coach-fissa">'), 'calendario fissato');
assert.ok(pannello.includes('<Tendina aperto={promemoriaPesoAperto} className="tendina-barra-coach-fissa">'), 'promemoria fissato');
assert.equal(leggi('app/layout.js').includes('BarreSempreVisibili'), false, 'inseguimento tastiera eliminato dal layout');

console.log('test-barre-ancorate-stato: OK');
