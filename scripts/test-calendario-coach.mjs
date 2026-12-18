// Test calendario appuntamenti COACH: titolo rinominato, tasto
// calendario a sinistra, swipe mese-mese, click data -> elenco giorno
// orario a sinistra, click cliente -> menu sul posto Elimina/Modifica,
// aggiungi cliente/data/orario, modifica data+orario, elimina e
// sincronizzazione prossimoCheck sulla programmazione più recente.
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import {
  appuntamentiCalendario, celleMese, dataIsoValida, oraValida, spostaMese,
} from '../lib/calendario-coach.js';

const radice = new URL('../', import.meta.url);
const coach = readFileSync(new URL('app/coach/page.js', radice), 'utf8');
const calendario = readFileSync(new URL('components/CalendarioCoach.js', radice), 'utf8');

// Barra: COACH (non più PANNELLO COACH), tasto calendario a sinistra.
assert.ok(!coach.includes('>PANNELLO COACH</h1>'), 'titolo rinominato COACH');
assert.ok(coach.includes('>COACH</h1>'));
assert.ok(coach.indexOf('aria-label="Calendario appuntamenti"') < coach.indexOf('>COACH</h1>'), 'tasto calendario a sinistra della scritta');
assert.ok(coach.includes('aria-expanded={calendarioAperto}'));
assert.ok(coach.includes('{calendarioAperto && <CalendarioCoach clienti={clienti} schede={schede} onSalvaCheck={salvaCheckCalendario} />}'), 'calendario si apre sotto la barra');

// Sincronizzazione: scrive prossimoCheck sulla scheda, verifica il
// ritorno e aggiorna lo stato locale; elimina azzera data+orario.
assert.ok(coach.includes('const dati = { ...(scheda.dati || {}), prossimoCheck };'));
assert.ok(coach.includes("salvato?.data !== prossimoCheck.data || salvato?.ora !== prossimoCheck.ora"));
assert.ok(calendario.includes("onSalvaCheck(appuntamento.scheda, { data: '', ora: '' })"), 'elimina rimuove data check dalla programmazione');

// Swipe dito mese-mese + frecce, click data, elenco orario a sinistra.
assert.ok(calendario.includes('onTouchStart={inizioTocco}'));
assert.ok(calendario.includes('onTouchEnd={fineTocco}'));
assert.ok(calendario.includes("touchAction: 'pan-y'"), 'scroll verticale libero durante swipe');
assert.ok(calendario.includes('cambiaMese(dx < 0 ? 1 : -1)'), 'swipe sinistra mese successivo, destra precedente');
assert.ok(calendario.includes('onClick={() => { setGiornoSel(iso);'), 'click data seleziona il giorno');
assert.ok(calendario.indexOf('{a.ora || \'--:--\'}') < calendario.indexOf('{nomeCliente(a.cliente)}'), 'orario a sinistra del cliente');

// Click cliente: menu sul posto con Modifica ed Elimina affiancati,
// conferma rimozione sul posto (niente pop-up centrale).
assert.ok(calendario.includes('setMenuClienteId(menuClienteId === a.cliente.id ? null : a.cliente.id)'));
assert.ok(calendario.includes('>Modifica</button>'));
assert.ok(calendario.includes('>Elimina</button>'));
assert.ok(calendario.includes('Rimuovere questo appuntamento?'));

// Modifica: sia data sia orario. Aggiungi: cliente + data + orario.
assert.ok(calendario.includes('aria-label="Nuova data check"'));
assert.ok(calendario.includes('aria-label="Nuovo orario check"'));
assert.ok(calendario.includes('salva(a.cliente.id, modifica.data, modifica.ora'));
assert.ok(calendario.includes('Aggiungi appuntamento'));
assert.ok(calendario.includes('aria-label="Cliente"'));
assert.ok(calendario.includes('aria-label="Data check"'));
assert.ok(calendario.includes('aria-label="Orario check"'));
assert.ok(calendario.includes('Si sincronizza con il Prossimo check nella scheda.'));

// Logica pura: mese, celle lunedì-domenica, validazioni.
assert.deepEqual(spostaMese(2026, 11, 1), { anno: 2027, mese: 0 });
assert.deepEqual(spostaMese(2027, 0, -1), { anno: 2026, mese: 11 });
const dicembre = celleMese(2026, 11); // 1 dicembre 2026 = martedì
assert.equal(dicembre[0], null);
assert.equal(dicembre[1], '2026-12-01');
assert.equal(dicembre.at(-1), '2026-12-31');
assert.ok(dataIsoValida('2026-12-19'));
assert.ok(!dataIsoValida('2026-02-30'));
assert.ok(!dataIsoValida('19-12-2026'));
assert.ok(oraValida('09:30'));
assert.ok(!oraValida('24:00'));
assert.ok(!oraValida(''));

// Appuntamenti: solo programmazione più recente non cestinata,
// clienti cestinati esclusi, ordine data/orario/nome.
const clienti = [
  { id: 'c1', ruolo: 'cliente', stato: 'approved', nome: 'Mario' },
  { id: 'c2', ruolo: 'cliente', stato: 'approved', nome: 'Anna' },
  { id: 'c3', ruolo: 'cliente', stato: 'trashed:approved', nome: 'Cestinato' },
  { id: 'coach', ruolo: 'coach', stato: 'approved', nome: 'Coach' },
];
const schede = [
  { id: 's1-vecchia', cliente_id: 'c1', created_at: '2026-11-01', dati: { dataScheda: '2026-11-01', prossimoCheck: { data: '2026-12-20', ora: '10:00' } } },
  { id: 's1-nuova', cliente_id: 'c1', created_at: '2026-12-01', dati: { dataScheda: '2026-12-01', prossimoCheck: { data: '2026-12-19', ora: '11:00' } } },
  { id: 's1-cestino', cliente_id: 'c1', created_at: '2026-12-10', dati: { dataScheda: '2026-12-10', cestinata: true, prossimoCheck: { data: '2026-12-25', ora: '09:00' } } },
  { id: 's2', cliente_id: 'c2', created_at: '2026-12-01', dati: { dataScheda: '2026-12-01', prossimoCheck: { data: '2026-12-19', ora: '09:00' } } },
  { id: 's3', cliente_id: 'c3', created_at: '2026-12-01', dati: { dataScheda: '2026-12-01', prossimoCheck: { data: '2026-12-19', ora: '08:00' } } },
];
const appuntamenti = appuntamentiCalendario(clienti, schede);
assert.deepEqual(appuntamenti.map((a) => [a.cliente.nome, a.data, a.ora, a.scheda.id]), [
  ['Anna', '2026-12-19', '09:00', 's2'],
  ['Mario', '2026-12-19', '11:00', 's1-nuova'],
]);

console.log('test-calendario-coach: ok');
