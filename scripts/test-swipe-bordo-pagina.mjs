import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { bordoSwipePagina, daBloccareSwipeBordo, passoIndietroPila, registraUrlInPila, seminaPilaNavigazione, swipeIndietroConfermato } from '../lib/swipe-bordo-pagina.js';
const L=390;
// Bordi e blocco gesto nativo (entrambi i bordi, niente fantasma)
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
// Swipe indietro confermato solo dal bordo sinistro verso destra
assert.equal(swipeIndietroConfermato({inizioX:5,inizioY:400,x:90,y:410,larghezza:L,durataMs:900}),true);
assert.equal(swipeIndietroConfermato({inizioX:5,inizioY:400,x:45,y:405,larghezza:L,durataMs:200}),true); // flick
assert.equal(swipeIndietroConfermato({inizioX:5,inizioY:400,x:45,y:405,larghezza:L,durataMs:900}),false); // corto e lento
assert.equal(swipeIndietroConfermato({inizioX:385,inizioY:400,x:300,y:400,larghezza:L,durataMs:200}),false); // bordo destro: niente avanti
assert.equal(swipeIndietroConfermato({inizioX:100,inizioY:400,x:220,y:400,larghezza:L,durataMs:200}),false);
assert.equal(swipeIndietroConfermato({inizioX:5,inizioY:400,x:90,y:520,larghezza:L,durataMs:200}),false); // verticale dominante
// Pila: ogni apertura crea il gradino, ritorno a ritroso fino a HOME
let pila=[];
pila=registraUrlInPila(pila,'/cliente');
assert.deepEqual(pila,['/cliente']);
pila=registraUrlInPila(pila,'/cliente/scheda/9'); // HOME -> MENÙ
pila=registraUrlInPila(pila,'/cliente/scheda/9?sezione=allenamento'); // MENÙ -> Allenamento
assert.deepEqual(pila,['/cliente','/cliente/scheda/9','/cliente/scheda/9?sezione=allenamento']);
assert.deepEqual(passoIndietroPila(pila),{pila:['/cliente','/cliente/scheda/9'],url:'/cliente/scheda/9'}); // Allenamento -> MENÙ
pila=passoIndietroPila(pila).pila;
assert.deepEqual(passoIndietroPila(pila),{pila:['/cliente'],url:'/cliente'}); // MENÙ -> HOME
assert.equal(passoIndietroPila(['/cliente']),null); // radice: non esce
// Stessa successione con Dati e con Alimentazione da HOME
pila=['/cliente'];
pila=registraUrlInPila(pila,'/cliente/scheda/9');
pila=registraUrlInPila(pila,'/cliente/scheda/9?sezione=dati');
assert.equal(passoIndietroPila(pila).url,'/cliente/scheda/9');
pila=['/cliente'];
pila=registraUrlInPila(pila,'/cliente?vista=generatore');
assert.deepEqual(pila,['/cliente','/cliente?vista=generatore']);
assert.equal(passoIndietroPila(pila).url,'/cliente');
// Tasto Indietro/Torna: indirizzo già in pila tronca, niente doppioni
pila=['/cliente','/cliente/scheda/9','/cliente/scheda/9?sezione=macro'];
assert.deepEqual(registraUrlInPila(pila,'/cliente/scheda/9'),['/cliente','/cliente/scheda/9']);
assert.deepEqual(registraUrlInPila(pila,'/cliente'),['/cliente']); // TORNA AD HOME: radice
assert.deepEqual(registraUrlInPila(pila,'/cliente/scheda/9?sezione=macro'),pila); // refresh: invariata
// Coach, INFO, login
pila=registraUrlInPila([],'/coach');
pila=registraUrlInPila(pila,'/coach/scheda/3');
assert.equal(passoIndietroPila(pila).url,'/coach');
assert.deepEqual(registraUrlInPila(pila,'/coach'),['/coach']);
pila=['/login'];
pila=registraUrlInPila(pila,'/info');
pila=registraUrlInPila(pila,'/info/chi-sono');
assert.equal(passoIndietroPila(pila).url,'/info');
assert.deepEqual(registraUrlInPila(['/login','/info'],'/cliente'),['/cliente']); // dopo login niente ritorno al login
// Ingresso diretto/ricarica senza pila: genitori noti fino alla radice
assert.deepEqual(seminaPilaNavigazione('/cliente/scheda/9?sezione=dati'),['/cliente','/cliente/scheda/9','/cliente/scheda/9?sezione=dati']);
assert.deepEqual(seminaPilaNavigazione('/cliente?vista=calcolatrice'),['/cliente','/cliente?vista=calcolatrice']);
assert.deepEqual(seminaPilaNavigazione('/coach/scheda/3'),['/coach','/coach/scheda/3']);
assert.deepEqual(seminaPilaNavigazione('/info/panoramica-app'),['/info','/info/panoramica-app']);
// Codice: gestore unico, salvataggio prima di lasciare, overlay/pop-up
const radice=new URL('../',import.meta.url); const leggi=p=>readFileSync(new URL(p,radice),'utf8');
const t=leggi('components/TransizionePagina.js');
assert.ok(t.includes("document.addEventListener('touchmove', muovi, { passive: false, capture: true })"));
assert.ok(t.includes('scorrimentoInternoPossibile')||t.includes('internoPossibile'));
assert.ok(t.includes('swipeIndietroConfermato'));
assert.ok(t.includes('passoIndietroPila'));
assert.ok(t.includes('salvaPrimaDiLasciare'));
assert.ok(t.includes('data-overlay-pagina'));
assert.ok(t.includes('data-popup-centrale'));
assert.ok(t.includes("'pila-navigazione'"));
assert.ok(!t.includes('inScorrimentoOrizzontale'));
assert.ok(leggi('app/cliente/page.js').includes("'pila-url-cambiato'"));
assert.ok(leggi('app/cliente/page.js').includes("'pila-navigazione'"));
assert.ok(leggi('app/cliente/scheda/[id]/page.js').includes("'pila-url-cambiato'"));
assert.ok(leggi('components/alimentazione-ui.js').includes('data-indietro-overlay'));
assert.ok(leggi('app/globals.css').includes('html,body{overscroll-behavior:none}'));
// Altri swipe approvati intatti
assert.ok(leggi('lib/swipe-mese-calendario.js').includes('SOGLIA_SWIPE_MESE = 55'));
assert.ok(leggi('components/SwipeElimina.js').includes('touchAction'));
assert.ok(leggi('components/PullRefresh.js').includes('ricaricaPaginaDopoSalvataggi'));
console.log('pila navigazione e swipe indietro ok');
