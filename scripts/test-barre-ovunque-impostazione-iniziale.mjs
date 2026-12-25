// Tutte le barre superiori ancorate alla barra di stato,
// ovunque: pannello coach, editor, HOME, MENÙ, sezioni
// Dati/Macro/Allenamento, Andamento peso, Alimentazione e
// overlay Report/Database/Crea. Una sola regola sticky per le
// barre marcate data-barra-superiore; calendario e promemoria
// peso fissati subito sotto la barra COACH. TOTALE GIORNATA
// ancorato sotto la barra Alimentazione, sempre visibile;
// ricerca cliente scorre con la pagina.
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
const leggi = (p) => readFileSync(new URL(`../${p}`, import.meta.url), 'utf8');
const css = leggi('app/globals.css');

// Regola barre + calendario/promemoria + TOTALE: tre sticky.
assert.equal((css.match(/position: ?sticky/g) || []).length, 3, 'sticky solo regola barre + calendario/promemoria + TOTALE GIORNATA');
assert.ok(css.includes('.totale-giornata-fisso { position: sticky; top: calc(env(safe-area-inset-top) + var(--spostamento-barre-tastiera, 0px) + 54px); z-index: 55; }'), 'TOTALE GIORNATA ancorato sotto la barra, tastiera inclusa');
assert.ok(css.includes('[data-barra-superiore="1"] { position: sticky; top: calc(env(safe-area-inset-top) + var(--spostamento-barre-tastiera, 0px)); z-index: 60; }'), 'barre ancorate alla barra di stato, tastiera inclusa');
assert.ok(css.includes('.tendina-barra-coach-fissa{position:sticky;top:calc(env(safe-area-inset-top) + 50px + var(--spostamento-barre-tastiera, 0px));z-index:55;'), 'calendario/promemoria sotto la barra COACH ancorata');
assert.ok(css.includes('.tendina-barra-coach-contenuto{max-height:calc(100dvh - env(safe-area-inset-top) - 50px);overflow-y:auto;'), 'scorrimento interno riquadro fissato');
assert.equal(css.includes('transform: translateY(var(--spostamento-barre-tastiera'), false, 'niente transform sulle barre: dialogo campanella a tutto schermo');
assert.equal(css.includes('barra-fissa'), false, 'vecchia .barra-fissa eliminata');
assert.equal(css.includes('data-barra-tastiera'), false, 'vecchio marcatore tastiera eliminato');
assert.equal(css.includes('barra-home'), false, 'barra HOME trasparente: vecchia regola fondo pieno eliminata');
assert.ok(css.includes('.barra-menu::before { content: ""; position: absolute;'), 'fondo pieno barra MENÙ ancorata');
assert.ok(css.includes('left: calc(50% - 50dvw); right: calc(50% - 50dvw); z-index: -1; pointer-events: none; background-image: var(--gradiente-argento); background-size: 100% 100%;'), 'fondo MENÙ argento a tutta larghezza visibile, PC incluso');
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
assert.ok(leggi('app/cliente/page.js').includes('<div data-barra-superiore="1" style={{ display: \'flex\', alignItems: \'center\', justifyContent: \'space-between\' }}>'), 'riga alta HOME ancorata e trasparente');
assert.equal(leggi('app/cliente/page.js').includes('barra-home'), false, 'nessuna classe fondo HOME residua');
assert.ok(leggi('app/cliente/scheda/[id]/page.js').includes('className="barra-menu" data-barra-superiore="1"'), 'riga MENÙ ancorata');
assert.ok(leggi('app/cliente/scheda/[id]/page.js').includes("sezione === 'allenamento' && <TimerAllenamento />"), 'barra Allenamento con timer invariata');
assert.ok(leggi('components/alimentazione-ui.js').includes('export function OverlayPagina'), 'overlay Report/Database/Crea presente');

// TOTALE GIORNATA: ancorato sotto la barra, sempre visibile.
const generatore = leggi('components/GeneratoreUnico.js');
assert.ok(generatore.includes('className="totale-giornata-fisso"'), 'TOTALE GIORNATA con classe di ancoraggio');
assert.equal(generatore.includes("position: 'sticky'"), false, 'ancora TOTALE solo nella regola CSS unica');
assert.equal(generatore.includes('data-barra-superiore'), false, 'TOTALE GIORNATA non è una barra superiore');

// Calendario/promemoria fissati, tastiera via variabile unica.
const pannello = leggi('app/coach/page.js');
assert.ok(pannello.includes('<Tendina aperto={calendarioAperto} className="tendina-barra-coach-fissa">'), 'calendario fissato');
assert.ok(pannello.includes('<Tendina aperto={promemoriaPesoAperto} className="tendina-barra-coach-fissa">'), 'promemoria fissato');
const barreTastiera = leggi('components/BarreSempreVisibili.js');
assert.ok(barreTastiera.includes('--spostamento-barre-tastiera'), 'variabile tastiera unica');
assert.ok(barreTastiera.includes('requestAnimationFrame(passo)') && barreTastiera.includes('Math.exp(-dt / 70)'), 'spostamento tastiera continuo fotogramma per fotogramma: niente flash');
assert.ok(barreTastiera.includes('cancelAnimationFrame(fotogramma)'), 'animazione tastiera fermata allo smontaggio');
assert.ok(barreTastiera.includes("if (valore === ultimoValore) return;"), 'stesso valore non riscritto');
assert.ok(barreTastiera.includes("const opzioni = { passive: true };"), 'eventi viewport passivi');

console.log('test-barre-ancorate-stato: OK');
