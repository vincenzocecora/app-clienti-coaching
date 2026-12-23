import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { bordoSwipePagina, daBloccareSwipeBordo } from '../lib/swipe-bordo-pagina.js';
const L=390;
// Bordi e blocco gesto nativo (entrambi i bordi, niente fantasma,
// nessuna azione al rilascio: navigazione solo con i tasti)
assert.equal(bordoSwipePagina(24,L),'sinistro');
assert.equal(bordoSwipePagina(25,L),null);
assert.equal(bordoSwipePagina(366,L),'destro');
assert.equal(bordoSwipePagina(365,L),null);
assert.equal(daBloccareSwipeBordo({inizioX:5,inizioY:400,x:9,y:401,larghezza:L}),true);
assert.equal(daBloccareSwipeBordo({inizioX:385,inizioY:400,x:381,y:399,larghezza:L}),true);
assert.equal(daBloccareSwipeBordo({inizioX:5,inizioY:400,x:60,y:400,larghezza:L,scorrimentoInternoPossibile:true}),false);
assert.equal(daBloccareSwipeBordo({inizioX:100,inizioY:400,x:220,y:400,larghezza:L}),false);
assert.equal(daBloccareSwipeBordo({inizioX:5,inizioY:400,x:0,y:400,larghezza:L}),false);
assert.equal(daBloccareSwipeBordo({inizioX:5,inizioY:400,x:9,y:520,larghezza:L}),false);
assert.equal(daBloccareSwipeBordo({inizioX:5,inizioY:400,x:7,y:401,larghezza:L}),false);
// Codice: swipe pagina e pila eliminati, nessuna regola residua
const radice=new URL('../',import.meta.url); const leggi=p=>readFileSync(new URL(p,radice),'utf8');
const t=leggi('components/TransizionePagina.js');
assert.ok(t.includes("document.addEventListener('touchmove', muovi, { passive: false, capture: true })"));
assert.ok(t.includes('scorrimentoInternoPossibile')||t.includes('internoPossibile'));
assert.ok(!t.includes('swipeIndietroConfermato'));
assert.ok(!t.includes('passoIndietroPila'));
assert.ok(!t.includes('pila-navigazione'));
assert.ok(!t.includes('pila-url-cambiato'));
assert.ok(!t.includes('data-overlay-pagina'));
assert.ok(!t.includes('inScorrimentoOrizzontale'));
const lib=leggi('lib/swipe-bordo-pagina.js');
assert.ok(!lib.includes('registraUrlInPila'));
assert.ok(!lib.includes('seminaPilaNavigazione'));
assert.ok(!leggi('app/cliente/page.js').includes('pila-'));
assert.ok(!leggi('app/cliente/scheda/[id]/page.js').includes('pila-'));
assert.ok(!leggi('components/alimentazione-ui.js').includes('data-indietro-overlay'));
assert.ok(leggi('app/globals.css').includes('html,body{overscroll-behavior:none}'));
// Altri swipe approvati intatti
assert.ok(leggi('lib/swipe-mese-calendario.js').includes('SOGLIA_SWIPE_MESE = 55'));
assert.ok(leggi('components/SwipeElimina.js').includes('touchAction'));
assert.ok(leggi('components/PullRefresh.js').includes('ricaricaPaginaDopoSalvataggi'));
console.log('swipe pagina eliminato, navigazione solo tasti ok');
