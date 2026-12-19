// Pannello coach: tasto calendario e tasto ordina clienti invertiti
// (fondo bordeaux, bordo e icona/frecce bianchi) solo mentre calendario
// o tendina ordina sono aperti; alla chiusura tornano normali.
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

const radice = new URL('../', import.meta.url);
const pagina = readFileSync(new URL('app/coach/page.js', radice), 'utf8');
const css = readFileSync(new URL('app/globals.css', radice), 'utf8');

const invertito = "{ background: '#4d0000', color: '#fff', border: '1px solid #fff' }";

assert.ok(
  pagina.includes(`aria-expanded={calendarioAperto} style={{ width: 34, height: 34, minWidth: 34, minHeight: 34, padding: 0, display: 'flex', alignItems: 'center', justifyContent: 'center', ...(calendarioAperto ? ${invertito} : {}) }}`),
  'tasto calendario invertito solo a calendario aperto',
);
assert.ok(
  pagina.includes(`aria-expanded={menuOrdina} style={{ width: 34, height: 34, minWidth: 34, minHeight: 34, padding: 0, display: 'flex', alignItems: 'center', justifyContent: 'center', ...(menuOrdina ? ${invertito} : {}) }}`),
  'tasto ordina invertito solo a tendina aperta',
);
assert.equal(pagina.split(invertito).length - 1, 2, 'inversione solo sui due tasti');
assert.ok(
  css.includes('.btn.secondario { background: #fff; color: var(--bordeaux); border: 1px solid var(--bordeaux); }'),
  'alla chiusura i tasti tornano normali',
);
assert.ok(pagina.includes('{calendarioAperto && <CalendarioCoach'), 'calendario invariato');
assert.ok(pagina.includes('{menuOrdina && <div className="card"'), 'tendina ordina invariata');

console.log('test-pannello-coach-tasti-aperti: ok');
