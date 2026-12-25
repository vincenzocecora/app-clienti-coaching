// Suggerimenti carichi: l'ultimo Kg / Rep chiuse inserito viene
// riportato in grigio nella settimana successiva e in tutte le
// successive fino a fine programmazione, anche con settimane
// intermedie vuote. Scheda cliente (e ANTEPRIMA CLIENTE) ed editor
// usano lo stesso helper. Resto invariato.
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { suggerimentoCaricoSettimana } from '../lib/scheda.js';

const radice = new URL('../', import.meta.url);
const cliente = readFileSync(new URL('components/SchedaView.js', radice), 'utf8');
const editor = readFileSync(new URL('components/SchedaEditor.js', radice), 'utf8');

// Settimana 1 inserita: suggerimento in tutte le successive, anche
// oltre la 6 (programmazioni più lunghe), finché non c'è un nuovo valore.
const soloPrima = { settimane: { 1: { kg: '80', repChiuse: '10-8' } } };
for (const w of [2, 3, 4, 5, 6, 10]) {
  assert.equal(suggerimentoCaricoSettimana(soloPrima, 'kg', w), '80', `kg suggerito settimana ${w}`);
  assert.equal(suggerimentoCaricoSettimana(soloPrima, 'repChiuse', w), '10-8', `rep suggerite settimana ${w}`);
}
assert.equal(suggerimentoCaricoSettimana(soloPrima, 'kg', 1), '', 'settimana 1 con check: nessun suggerimento');

// Nuovo valore in settimana 3: prima resta il vecchio suggerimento,
// dalla 4 in poi vale il nuovo; la 3 stessa suggerisce la 1.
const aggiornata = { settimane: { 1: { kg: '80' }, 3: { kg: '85' } } };
assert.equal(suggerimentoCaricoSettimana(aggiornata, 'kg', 2), '80');
assert.equal(suggerimentoCaricoSettimana(aggiornata, 'kg', 3), '80', 'la settimana stessa non si suggerisce da sola');
for (const w of [4, 5, 6]) {
  assert.equal(suggerimentoCaricoSettimana(aggiornata, 'kg', w), '85', `nuovo carico settimana ${w}`);
}

// Settimane intermedie vuote o con soli spazi non interrompono il riporto.
const conVuote = { settimane: { 1: { kg: '60' }, 2: { kg: '' }, 3: { kg: '  ' }, 4: {} } };
assert.equal(suggerimentoCaricoSettimana(conVuote, 'kg', 5), '60');
assert.equal(suggerimentoCaricoSettimana(conVuote, 'kg', 6), '60');

// Kg e Rep chiuse indipendenti.
const indipendenti = { settimane: { 1: { kg: '80', repChiuse: '10' }, 2: { kg: '82,5' } } };
assert.equal(suggerimentoCaricoSettimana(indipendenti, 'kg', 4), '82,5');
assert.equal(suggerimentoCaricoSettimana(indipendenti, 'repChiuse', 4), '10');

// Vecchio valore singolo senza settimane[1]: vale come settimana 1
// per tutte le successive. Se settimane[1] è stata svuotata, il
// vecchio valore non ricompare.
const legacy = { kg: '70', repChiuse: '12' };
assert.equal(suggerimentoCaricoSettimana(legacy, 'kg', 2), '70');
assert.equal(suggerimentoCaricoSettimana(legacy, 'kg', 6), '70');
assert.equal(suggerimentoCaricoSettimana(legacy, 'repChiuse', 6), '12');
const svuotata = { kg: '70', settimane: { 1: { kg: '' } } };
assert.equal(suggerimentoCaricoSettimana(svuotata, 'kg', 2), '');
assert.equal(suggerimentoCaricoSettimana(svuotata, 'kg', 6), '');

// Nessun valore precedente: nessun suggerimento.
assert.equal(suggerimentoCaricoSettimana({}, 'kg', 3), '');
assert.equal(suggerimentoCaricoSettimana({ settimane: {} }, 'repChiuse', 6), '');
assert.equal(suggerimentoCaricoSettimana(null, 'kg', 3), '');

// Prima Settimana 1 assoluta: nessun suggerimento grigio, il
// cliente vede la programmazione precedente col tasto P. Nella
// Settimana 1 di un nuovo ciclo senza check (assoluta 7) il
// suggerimento è l'ultimo valore del ciclo precedente, dalla
// sua settimana 6 indietro se la 6 è vuota.
const ciclo = { settimane: { 4: { kg: '90', repChiuse: '8' } } };
assert.equal(suggerimentoCaricoSettimana(ciclo, 'kg', 1), '');
assert.equal(suggerimentoCaricoSettimana(ciclo, 'repChiuse', 1), '');
assert.equal(suggerimentoCaricoSettimana({ settimane: { 6: { kg: '95', repChiuse: '7' }, 4: { kg: '90' } } }, 'kg', 7), '95', 'nuova settimana 1: kg settimana 6 precedente');
assert.equal(suggerimentoCaricoSettimana({ settimane: { 6: { kg: '95', repChiuse: '7' } } }, 'repChiuse', 7), '7', 'nuova settimana 1: rep settimana 6 precedente');
assert.equal(suggerimentoCaricoSettimana(ciclo, 'kg', 7), '90', 'settimana 6 vuota: ultimo valore del ciclo');
assert.equal(suggerimentoCaricoSettimana({}, 'kg', 7), '');

// Stesso helper in scheda cliente ed editor, per Kg e Rep chiuse,
// con il placeholder vuoto unico • (Punto 22, cliente ed editor) e senza
// più il vecchio sguardo alla sola settimana precedente.
for (const [nome, sorgente] of [['cliente', cliente], ['editor', editor]]) {
  assert.ok(sorgente.includes('suggerimentoCaricoSettimana,'), `${nome}: helper importato`);
  for (const campo of ['kg', 'repChiuse']) {
    assert.ok(
      sorgente.includes(`placeholder={suggerimentoCaricoSettimana(e, '${campo}', settimanaAssoluta) || SEGNO_CAMPO_DA_COMPILARE}`),
      `${nome}: suggerimento ${campo} settimane successive`,
    );
  }
  assert.ok(!sorgente.includes('settimanaCorrente) - 1)]'), `${nome}: niente sola settimana precedente`);
}

console.log('test-suggerimenti-carichi-settimane: ok');
