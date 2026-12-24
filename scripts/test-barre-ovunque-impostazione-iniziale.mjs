// Barre impostazione iniziale ovunque: Alimentazione, Dati, Macro,
// Allenamento, Andamento peso, HOME, pannello coach, editor,
// ricerca cliente e overlay Report/Database/Crea scorrono con la
// pagina, nessuna ancora in alto e nessun sistema tastiera sulle
// barre. Unica eccezione dichiarata: calendario e promemoria peso
// del pannello coach, fissati su richiesta esplicita di Vincenzo.
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
const leggi = (p) => readFileSync(new URL(`../${p}`, import.meta.url), 'utf8');
const css = leggi('app/globals.css');

// Nessuna barra ancorata: in tutto il CSS resta un solo sticky,
// il riquadro fissato calendario/promemoria.
assert.equal((css.match(/position:sticky/g) || []).length, 1, 'unico sticky CSS: calendario/promemoria fissati');
assert.ok(css.includes('.tendina-barra-coach-fissa{position:sticky;top:env(safe-area-inset-top);'), 'calendario/promemoria fissati in alto');
assert.equal(css.includes('barra-fissa'), false, 'vecchia .barra-fissa eliminata');
assert.equal(css.includes('ricerca-cliente-fissa'), false, 'vecchia ricerca fissa eliminata');
assert.equal(css.includes('data-barra-tastiera'), false, 'nessuna barra nel sistema tastiera');
assert.ok(css.includes('.barra-pannello, .barra-editor { position: relative;'), 'barre pannello/editor nel flusso');
assert.ok(css.includes('.ricerca-cliente{position:relative;'), 'ricerca cliente nel flusso');
assert.ok(css.includes('.home-trasparente>div>div:first-child{background-color:transparent!important;'), 'riga alta HOME nel flusso');

// Sezioni cliente Dati/Macro/Allenamento, Andamento peso,
// Alimentazione, overlay, pannello, editor: niente sticky inline,
// niente marcatore tastiera.
for (const f of [
  'app/cliente/scheda/[id]/page.js',
  'app/cliente/page.js',
  'components/AlimentazioneUnica.js',
  'components/GeneratoreUnico.js',
  'components/alimentazione-ui.js',
  'app/coach/page.js',
  'app/coach/scheda/[id]/page.js',
]) {
  const codice = leggi(f);
  assert.equal(codice.includes("position: 'sticky'"), false, `${f}: barra non ancorata`);
  assert.equal(codice.includes('data-barra-tastiera'), false, `${f}: fuori dal sistema tastiera`);
  assert.equal(codice.includes('barra-fissa'), false, `${f}: vecchia classe eliminata`);
}

// Barre presenti e invariate per contenuto/funzioni.
assert.ok(leggi('app/cliente/scheda/[id]/page.js').includes("sezione === 'allenamento' && <TimerAllenamento />"), 'barra Allenamento con timer invariata');
assert.ok(leggi('app/coach/page.js').includes('className="barra-pannello"'), 'barra pannello coach presente');
assert.ok(leggi('app/coach/scheda/[id]/page.js').includes('className="no-stampa barra-editor"'), 'barra editor presente');
assert.ok(leggi('app/coach/page.js').includes('className="ricerca-cliente"'), 'ricerca cliente presente');
assert.ok(leggi('components/alimentazione-ui.js').includes('export function OverlayPagina'), 'overlay Report/Database/Crea presente');

// Calendario/promemoria: fissati, scorrimento interno, tastiera.
const pannello = leggi('app/coach/page.js');
assert.ok(pannello.includes('<Tendina aperto={calendarioAperto} className="tendina-barra-coach-fissa">'), 'calendario fissato');
assert.ok(pannello.includes('<Tendina aperto={promemoriaPesoAperto} className="tendina-barra-coach-fissa">'), 'promemoria fissato');
assert.ok(css.includes('.tendina-barra-coach-contenuto{max-height:calc(100dvh - env(safe-area-inset-top));overflow-y:auto;'), 'scorrimento interno riquadro fissato');
assert.ok(css.includes('.tendina-barra-coach-fissa { transform: translateY(var(--spostamento-barre-tastiera, 0px)); }'), 'riquadro fissato segue la tastiera');

console.log('test-barre-ovunque-impostazione-iniziale: OK');
