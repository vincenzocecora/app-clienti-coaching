// Barra editor stessa grandezza pannello (34, icone 22), campanella
// contorno pieno solo pannello coach, didascalie HOME dimensione di
// prima bloccata, calendario/promemoria fissati in alto.
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
const leggi = (p) => readFileSync(new URL(`../${p}`, import.meta.url), 'utf8');
const css = leggi('app/globals.css');
const indietro = leggi('components/TastoIndietro.js');
const refresh = leggi('components/PulsanteRefresh.js');
const editorPagina = leggi('app/coach/scheda/[id]/page.js');
const campanella = leggi('components/CampanellaNotifiche.js');
const pannello = leggi('app/coach/page.js');
const home = leggi('app/cliente/page.js');
const tendina = leggi('components/Tendina.js');
const didascaliaHome = leggi('components/DidascaliaHome.js');
const sw = leggi('public/sw.js');

// Barra editor: <, Salva, aggiorna, undo tutti 34, icone 22.
assert.ok(indietro.includes('width: 34, height: 34, minWidth: 34, minHeight: 34') && indietro.includes('<svg width="16" height="24"'), '< editor 34 angolo aperto');
assert.ok(!refresh.includes('width: 42') && refresh.includes('pannello COACH ed editor (34)'), 'aggiorna editor 34, eccezione 42 eliminata');
assert.ok(editorPagina.includes('width: 34, height: 34, minWidth: 34, minHeight: 34') && editorPagina.includes('<svg width="22" height="22" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true" style={{ display: \'block\' }}><path d="M12.5 8c-2.65'), 'undo editor 34 icona 22');
assert.ok(css.includes('.barra-editor .btn.btn-salva-invariato { background: var(--gradiente-bordeaux); color: #fff; border: 1px solid #fff; height: 34px; min-height: 34px;'), 'Salva alto 34');
assert.ok(!editorPagina.includes('width: 42') && !indietro.includes('width: 42'), 'nessuna misura 42 residua barra editor');

// Campanella: contorno pieno solo pannello coach, cliente invariata.
assert.ok(pannello.includes('<CampanellaNotifiche userId={coachId} endpoint="/api/coach/notifiche" altezza={34} contornoPieno />'), 'pannello campanella contorno pieno');
assert.ok(!home.includes('contornoPieno'), 'HOME cliente campanella invariata');
assert.ok(campanella.includes("border: contornoPieno ? '1px solid #fff' : '1px solid rgba(255,255,255,.5)'"), 'unica regola bordo campanella');

// Didascalie rifatte da capo: componente unico, bianche, carattere
// piccolo 12 diretto sull'elemento, niente ingrandimento automatico,
// vecchia regola CSS eliminata; cache rinnovata v12 sul telefono.
assert.ok(didascaliaHome.includes('fontSize: 12') && didascaliaHome.includes("colore = '#fff'") && didascaliaHome.includes('color: colore') && didascaliaHome.includes("WebkitTextSizeAdjust: 'none'"), 'didascalie dimensione di prima diretta');
assert.ok(!css.includes('didascalia-programmazioni') && !css.includes('didascalia-alimentazione'), 'vecchia regola CSS didascalie eliminata');
assert.ok(sw.includes("const VERSIONE = 'v12';"), 'cache service worker rinnovata v12');

// Calendario e promemoria fissati subito sotto la barra COACH
// ancorata alla barra di stato, scorrimento interno.
assert.ok(pannello.includes('<Tendina aperto={calendarioAperto} className="tendina-barra-coach-fissa"><div className="tendina-barra-coach-contenuto">'), 'calendario fissato');
assert.ok(pannello.includes('<Tendina aperto={promemoriaPesoAperto} className="tendina-barra-coach-fissa"><div className="tendina-barra-coach-contenuto">'), 'promemoria fissato');
assert.ok(css.includes('.tendina-barra-coach-fissa{position:sticky;top:calc(env(safe-area-inset-top) + 50px + var(--spostamento-barre-tastiera, 0px));z-index:55;'), 'sticky sotto la barra COACH ancorata');
assert.ok(css.includes('.tendina-barra-coach-contenuto{max-height:calc(100dvh - env(safe-area-inset-top) - 50px);overflow-y:auto;overscroll-behavior:contain;'), 'scorrimento interno riquadro fissato');
assert.equal(css.includes('transform: translateY(var(--spostamento-barre-tastiera'), false, 'tastiera nel top, niente transform sulle barre');
assert.ok(tendina.includes('className') && tendina.includes('tendina-griglia'), 'Tendina unica con classe aggiuntiva');

console.log('test-barra-campanella-didascalie-calendario: OK');
