// Punto 17 audit anomalie: offline, tre segnali con tre compiti.
// Pastiglia rete nella stessa pila avvisi (dopo 30 s, avvisi sotto,
// mai sovrapposti), avviso salvataggio locale una sola volta per
// periodo offline ovunque, barra «Salvataggio…» -> «Salvato sul
// telefono» finché è in coda -> «Salvato» a sincronizzazione
// riuscita. Peso/messaggio stessa formula col nome, ogni invio.
// Nessun «Di nuovo online», errori veri rossi separati.
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import {
  TESTO_OFFLINE_MESSAGGIO_TELEFONO,
  TESTO_OFFLINE_PESO_TELEFONO,
  TESTO_OFFLINE_SALVATO_TELEFONO,
  TESTO_SALVATO_TELEFONO,
} from '../lib/salvataggio-automatico.js';

assert.equal(TESTO_SALVATO_TELEFONO, 'Salvato sul telefono');
assert.equal(TESTO_OFFLINE_SALVATO_TELEFONO, 'Offline: modifiche salvate sul telefono. Si sincronizzano al ritorno della rete.');
assert.equal(TESTO_OFFLINE_PESO_TELEFONO, 'Offline: peso salvato sul telefono. Si sincronizza al ritorno della rete.');
assert.equal(TESTO_OFFLINE_MESSAGGIO_TELEFONO, 'Offline: messaggio salvato sul telefono. Si sincronizza al ritorno della rete.');

// Avviso una sola volta per periodo: segno in sessione, riarma
// quando la rete torna / un salvataggio riesce.
const eventi = [];
const sessione = new Map();
globalThis.window = { dispatchEvent: (e) => { eventi.push(e); return true; } };
globalThis.sessionStorage = {
  getItem: (k) => sessione.get(k) ?? null,
  setItem: (k, v) => sessione.set(k, v),
  removeItem: (k) => sessione.delete(k),
};
const { mostraAvvisoOfflineUnaVolta, riarmaAvvisoOffline, impostaPastigliaOffline, pastigliaOfflineVisibile } = await import('../lib/avvisi.js');
mostraAvvisoOfflineUnaVolta();
mostraAvvisoOfflineUnaVolta();
assert.equal(eventi.filter((e) => e.type === 'avviso-fisso').length, 1, 'avviso offline una sola volta');
assert.equal(eventi[0].detail.testo, TESTO_OFFLINE_SALVATO_TELEFONO);
assert.equal(eventi[0].detail.tipo, 'info');
riarmaAvvisoOffline();
mostraAvvisoOfflineUnaVolta();
assert.equal(eventi.filter((e) => e.type === 'avviso-fisso').length, 2, 'dopo riarma avvisa di nuovo');
impostaPastigliaOffline(true);
assert.equal(pastigliaOfflineVisibile(), true);
impostaPastigliaOffline(false);
assert.equal(pastigliaOfflineVisibile(), false);

const radice = new URL('../', import.meta.url);
const leggi = (p) => readFileSync(new URL(p, radice), 'utf8');
const offline = leggi('components/Offline.js');
const pila = leggi('components/AvvisiFissi.js');
const editor = leggi('app/coach/scheda/[id]/page.js');
const cliente = leggi('app/cliente/scheda/[id]/page.js');
const alimentazione = leggi('components/AlimentazioneUnica.js');
const home = leggi('app/cliente/page.js');
const coda = leggi('lib/offline.js');

// Rete: 30 secondi, pastiglia nella pila, niente posizione sua,
// niente «Di nuovo online», sync silenziosa al ritorno.
assert.ok(offline.includes('30000 - (Date.now() - offlineDa.current)'), 'pastiglia dopo 30 secondi');
assert.ok(offline.includes('impostaPastigliaOffline') && offline.includes('riarmaAvvisoOffline()'), 'offline pilota pastiglia e riarma avviso');
assert.ok(!offline.includes('60px') && !offline.includes('position:'), 'vecchio pop-up fisso offline eliminato');
assert.ok(pila.includes('pastigliaOffline &&') && pila.indexOf('⚠️ Offline') < pila.indexOf('{avvisi.map'), 'pastiglia prima, avvisi sotto');
assert.ok(!`${offline}${pila}`.includes('Di nuovo online'), 'nessun avviso Di nuovo online');

// Barra uguale nelle tre schermate a modifiche continue.
for (const [nome, sorgente] of [['editor', editor], ['cliente', cliente], ['alimentazione', alimentazione]]) {
  assert.ok(sorgente.includes('TESTO_SALVATAGGIO_IN_CORSO'), `${nome}: Salvataggio…`);
  assert.ok(sorgente.includes('TESTO_SALVATO_TELEFONO'), `${nome}: Salvato sul telefono in coda`);
  assert.ok(sorgente.includes('mostraAvvisoOfflineUnaVolta()'), `${nome}: avviso una volta`);
  assert.ok(sorgente.includes('schedaInCodaOffline('), `${nome}: stato dalla coda vera`);
  assert.ok(sorgente.includes("'offline-sincronizzato'"), `${nome}: Salvato a sync riuscita`);
  assert.ok(sorgente.includes('riarmaAvvisoOffline()'), `${nome}: successo riarma avviso`);
  assert.ok(!sorgente.includes('TESTO_OFFLINE_SALVATO_TELEFONO'), `${nome}: vecchia formula diretta eliminata`);
}
assert.ok(!alimentazione.includes("setSalvataggio('')"), 'alimentazione barra mai vuota in coda');
assert.ok(coda.includes('export function schedaInCodaOffline'), 'coda interrogabile per scheda/cliente');

// Azioni singole: peso e messaggio stessa formula col nome.
assert.ok(home.includes('setMessaggio(TESTO_OFFLINE_PESO_TELEFONO'), 'peso formula unica');
assert.ok(home.includes('setMessaggio(TESTO_OFFLINE_MESSAGGIO_TELEFONO'), 'messaggio formula unica');
assert.ok(!home.includes('verrà inviato al ritorno della rete'), 'vecchie formule peso/messaggio eliminate');

console.log('test-punto17-offline-segnali: ok');
