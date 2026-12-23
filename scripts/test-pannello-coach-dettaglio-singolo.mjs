// Pannello coach: riepilogo leggero per tutti, dettaglio completo
// solo aprendo la tendina di un cliente; conteggi/numerino invariati.
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import {
  SELECT_SCHEDE_RIEPILOGO, schedaRiepilogoDaRiga,
  unisciSchedeRiepilogoDettaglio, unisciRigheRiepilogoDettaglio,
  sezioniAperteSingole, clienteApertoId,
} from '../lib/pannello-coach-riepilogo.js';

const radice = new URL('../', import.meta.url);
const coach = readFileSync(new URL('app/coach/page.js', radice), 'utf8');

// Riepilogo schede: solo campi conteggio/calendario/feedback, niente
// programmi/macro/diario completi.
assert.ok(SELECT_SCHEDE_RIEPILOGO.includes('feedbackMacro:dati->feedbackMacro'));
assert.ok(!SELECT_SCHEDE_RIEPILOGO.includes('programmi'));
const riepilogo = schedaRiepilogoDaRiga({
  id: 's1', cliente_id: 'c1', clienteNome: 'Mario', dataScheda: '2026-12-01',
  cestinata: false, sesso: 'Uomo', prossimoCheck: { data: '2026-12-22', ora: '15:00' },
  feedbackMacro: [{ id: 'f1', testo: 'Fame 5/10' }],
});
assert.equal(riepilogo.__riepilogo, true);
assert.equal(riepilogo.dati.feedbackMacro.length, 1);
assert.equal(riepilogo.dati.programmi, undefined);

// Refresh riepilogo: dettaglio completo resta solo cliente aperto.
const completa = { id: 's1', cliente_id: 'c1', dati: { programmi: [1] } };
const altra = schedaRiepilogoDaRiga({ id: 's2', cliente_id: 'c2', feedbackMacro: [] });
assert.deepEqual(
  unisciSchedeRiepilogoDettaglio([riepilogo, altra], [completa], 'c1').map((s) => s.id).sort(),
  ['s1', 's2'],
);
assert.equal(unisciSchedeRiepilogoDettaglio([riepilogo], [completa], 'c1')[0], completa);
assert.equal(unisciSchedeRiepilogoDettaglio([riepilogo], [completa], null)[0], riepilogo);

// Checks/messaggi non letti del riepilogo vincono su dettaglio vecchio:
// conteggi e numerino non regrediscono al refresh.
const nonLetto = { id: 'm1', cliente_id: 'c1', letto: false };
const lettoVecchio = { id: 'm1', cliente_id: 'c1', letto: true };
const storico = { id: 'm0', cliente_id: 'c1', letto: true };
assert.deepEqual(
  unisciRigheRiepilogoDettaglio([nonLetto], [lettoVecchio, storico], 'c1').map((r) => [r.id, r.letto]),
  [['m1', false], ['m0', true]],
);

// Singola tendina anche da stato salvato vecchio.
assert.deepEqual(sezioniAperteSingole({ c1: true, c2: true }), { c1: true });
assert.equal(clienteApertoId({ c2: true }), 'c2');

// Carica pannello: niente select('*') su schede/checks/messaggi per
// tutti; dettaglio filtrato per cliente_id solo all'apertura.
const carica = coach.slice(coach.indexOf('const carica = async'), coach.indexOf('// Dati calendario/promemoria peso'));
assert.ok(carica.includes("select(SELECT_SCHEDE_RIEPILOGO)"));
assert.ok(carica.includes(".or('letto.is.null,letto.eq.false')"));
assert.ok(!carica.includes("from('schede').select('*')"));
assert.ok(!carica.includes("from('checks').select('*')"));
assert.ok(!carica.includes("from('messaggi').select('*')"));
const dettaglio = coach.slice(coach.indexOf('const caricaDettaglioCliente'), coach.indexOf('const carica = async'));
assert.equal((dettaglio.match(/\.eq\('cliente_id', clienteId\)/g) || []).length, 3);
assert.ok(coach.includes('caricaDettaglioCliente(cliente.id);'));
assert.ok(coach.includes('<CaricamentoSezione />'), 'punto 14: caricamento sezione unico');
assert.ok(coach.includes('{montato && (dettaglio.stato !== \'pronto\''));
// Dal riepilogo non si scrivono dati parziali.
assert.ok(coach.includes('leggiSchedaCompleta'));
assert.ok(coach.includes('schedaRiepilogoDaRiga(esito.scheda)'), 'calendario: scheda fresca dal servizio unico, riepilogo aggiornato');
// Numerino invariato: messaggi + pesi + feedback + pending.
assert.ok(coach.includes('impostaNumerino(messaggiNonLetti + pesiNonVisti + feedbackNuovi + pending)'));

console.log('test-pannello-coach-dettaglio-singolo: ok');
