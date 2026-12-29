// Pannello coach: tasto calendario, tasto bilancia promemoria peso
// e tasto ordina clienti da chiusi bordeaux/bianchi e da aperti
// bianchi/bordeaux; alla chiusura tornano bordeaux/bianchi.
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

const radice = new URL('../', import.meta.url);
const pagina = readFileSync(new URL('app/coach/page.js', radice), 'utf8');
const css = readFileSync(new URL('app/globals.css', radice), 'utf8');

const invertito = "{ background: '#fff', color: '#4d0000', border: '1px solid #4d0000' }";

assert.ok(
  pagina.includes(`aria-expanded={calendarioAperto} style={{ width: 34, height: 34, minWidth: 34, minHeight: 34, padding: 0, display: 'flex', alignItems: 'center', justifyContent: 'center', ...(calendarioAperto ? ${invertito} : {}) }}`),
  'tasto calendario bianco solo a calendario aperto',
);
assert.ok(
  pagina.includes(`aria-expanded={menuOrdina} style={{ width: 34, height: 34, minWidth: 34, minHeight: 34, padding: 0, display: 'flex', alignItems: 'center', justifyContent: 'center', ...(menuOrdina ? ${invertito} : {}) }}`),
  'tasto ordina bianco solo a tendina aperta',
);
assert.ok(
  pagina.includes(`aria-expanded={promemoriaPesoAperto} style={{ width: 34, height: 34, minWidth: 34, minHeight: 34, padding: 0, display: 'flex', alignItems: 'center', justifyContent: 'center', ...(promemoriaPesoAperto ? ${invertito} : {}) }}`),
  'tasto bilancia bianco solo a tendina peso aperta',
);
assert.equal(pagina.split(invertito).length - 1, 3, 'stato aperto bianco solo sui tre tasti');
assert.ok(
  css.includes('.pannello-coach .btn.secondario, .barra-editor .btn.secondario, .scheda-editor .btn.secondario, .btn.btn-invertito-coach.secondario { background: var(--gradiente-argento); color: var(--bordeaux); border: 1px solid var(--bordeaux); }'),
  'alla chiusura i tasti tornano bordeaux/bianchi',
);
assert.ok(pagina.includes('<Tendina aperto={calendarioAperto} className="tendina-barra-coach-fissa">'), 'calendario fissato sotto barra COACH');
assert.ok(pagina.includes('{menuOrdina && <PopupSulPosto contesto="coach" ancora={tastoOrdinaRef}'), 'tendina ordina con regola unica sopra tutto, contesto coach audit B1');

console.log('test-pannello-coach-tasti-aperti: ok');
