// Audit21 Blocco E — minori isolati: conteggi M/F/attivi fuori
// dalla ricerca con fonte sesso coerente, compleanno dalla scheda
// recente/corretta, quota SPUNTINO EXTRA, striscia giorni tocchi
// rapidi/annullati, ON/OFF non ereditato dalla programmazione
// precedente, SALVA IN DATA sul mese visualizzato.
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import {
  compleannoClienteOggi, conteggiClientiAttivi, sessoClienteCoerente,
} from '../lib/pannello-coach-conteggi.js';
import { quotaPastoGeneratore } from '../lib/generatore-giornata.js';
import { creaNavigatoreStrisciaGiorni } from '../lib/striscia-giorni.js';
import { arricchisciDiarioConTarget } from '../lib/diario-condiviso.js';
import { meseDaDataIso } from '../lib/date-orari.js';

const radice = new URL('../', import.meta.url);
const leggi = (p) => readFileSync(new URL(p, radice), 'utf8');
const scheda = (id, dataScheda, dati, created = '2026-01-01T00:00:00Z') => ({
  id, cliente_id: 'c', created_at: created, dati: { dataScheda, ...dati },
});

// --- Fonte sesso coerente: scheda attiva più recente, poi profilo.
const schedeSex = [
  scheda('vecchia', '2026-09-01', { sesso: 'Uomo' }, '2026-12-01T00:00:00Z'),
  scheda('recente', '2026-12-01', { sesso: 'Donna' }, '2026-11-01T00:00:00Z'),
];
assert.equal(sessoClienteCoerente({ sesso: 'Uomo' }, schedeSex), 'Donna', 'recente per data programmazione, non per creazione');
assert.equal(sessoClienteCoerente({ sesso: 'Donna' }, []), 'Donna', 'senza schede: profilo');
assert.equal(sessoClienteCoerente({ sesso: null }, [scheda('s', '2026-12-01', {})]), null, 'sesso mancante: nessun Uomo assunto');
assert.equal(sessoClienteCoerente({ sesso: 'F' }, []), null, 'valore non valido non passa');

// --- Conteggi: attivi/M/F su tutti, pending inclusi come prima,
// disattivati/Cestino/coach esclusi, senza sesso fuori da M/F.
const clienti = [
  { id: 'a', ruolo: 'cliente', stato: 'approved', sesso: 'Uomo' },
  { id: 'b', ruolo: 'cliente', stato: 'pending', sesso: 'Donna' },
  { id: 'c', ruolo: 'cliente', stato: 'approved', sesso: null },
  { id: 'd', ruolo: 'cliente', stato: 'disabled', sesso: 'Uomo' },
  { id: 'e', ruolo: 'cliente', stato: 'trashed-2026', sesso: 'Donna' },
  { id: 'f', ruolo: 'coach', stato: 'approved', sesso: 'Uomo' },
];
const perCliente = new Map([['a', schedeSex]]); // a: profilo Uomo, scheda recente Donna
assert.deepEqual(conteggiClientiAttivi(clienti, perCliente), { attivi: 3, maschi: 0, femmine: 2, senzaSesso: 1 });
const pannello = leggi('app/coach/page.js');
assert.ok(pannello.includes('conteggiClientiAttivi(clienti, schedeAttivePerCliente)'), 'conteggi da elenco completo, non filtrato dalla ricerca');
assert.ok(pannello.includes('Clienti attivi ({conteggiAttivi.attivi})'));
assert.ok(!pannello.includes("|| 'Uomo';\n  const maschiAttivi"), 'vecchia regola conteggi eliminata');

// --- Compleanno: correzione recente vince, vecchia da sola no.
const adesso = new Date('2026-12-25T10:00:00Z'); // 11:00 Roma
assert.equal(compleannoClienteOggi([
  scheda('vecchia', '2026-09-01', { anagrafica: { dataNascita: '1990-12-25' } }),
  scheda('recente', '2026-12-01', { anagrafica: { dataNascita: '1990-06-10' } }),
], adesso), false, 'data corretta sulla recente: niente torta dalla vecchia');
assert.equal(compleannoClienteOggi([
  scheda('vecchia', '2026-09-01', { anagrafica: { dataNascita: '1990-06-10' } }),
  scheda('recente', '2026-12-01', { anagrafica: { dataNascita: '1990-12-25' } }),
], adesso), true);
assert.equal(compleannoClienteOggi([
  scheda('vecchia', '2026-09-01', { anagrafica: { dataNascita: '1990-12-25' } }),
  scheda('recente', '2026-12-01', { anagrafica: { dataNascita: '' } }),
], adesso), true, 'recente senza data: resta la nascita nota più recente');
assert.equal(compleannoClienteOggi([], adesso), false);
assert.ok(pannello.includes('compleannoClienteOggi(mieSchede)'));

// --- Quota SPUNTINO EXTRA coerente con Spuntino.
assert.equal(quotaPastoGeneratore('Spuntino'), 0.10);
assert.equal(quotaPastoGeneratore('SPUNTINO EXTRA +'), 0.10);
assert.equal(quotaPastoGeneratore('SPUNTINO EXTRA ++'), 0.10);
assert.equal(quotaPastoGeneratore('spuntino extra'), 0.10);
assert.equal(quotaPastoGeneratore('Colazione'), 0.25);
assert.equal(quotaPastoGeneratore('Pasto libero'), 0.05, 'pasto sconosciuto: quota generica invariata');

// --- Striscia giorni: tocchi rapidi sommati, annullato senza effetto.
{
  let timerFn = null;
  const arrivi = [];
  const scostamenti = [];
  const nav = creaNavigatoreStrisciaGiorni({
    programma: (fn) => { timerFn = fn; return 1; },
    annullaProgramma: () => { timerFn = null; },
    onScostamento: (v) => scostamenti.push(v),
    onArrivo: (base, giorni) => arrivi.push([base, giorni]),
  });
  nav.vai(1, '2026-12-25');
  nav.vai(1, '2026-12-25'); // rapido: si somma, non si perde
  nav.vai(-1, '2026-12-25');
  assert.deepEqual(scostamenti, [1, 2, 1]);
  timerFn();
  assert.deepEqual(arrivi, [['2026-12-25', 1]], 'un solo arrivo con spostamento totale');
  nav.annulla();
  assert.equal(scostamenti.at(-1), 0, 'annullato senza attesa: striscia al centro');
  assert.equal(arrivi.length, 1, 'annullato: nessun cambio giorno');
}
const generatore = leggi('components/GeneratoreUnico.js');
assert.ok(generatore.includes('onPointerCancel={annullaScorrimentoGiorni}'), 'pointercancel non conferma più lo scorrimento');
assert.ok(!generatore.includes('onPointerCancel={fineScorrimentoGiorni}'));

// --- ON/OFF: nuova programmazione non eredita la riga precedente.
{
  const righe = (nome) => [{ nome: 'ON', proteine: '100', carboidrati: '100', grassi: '50' }, { nome: 'OFF', proteine: '80', carboidrati: '50', grassi: '50' }];
  const schede = [
    { id: 'set', created_at: '2026-09-01T00:00:00Z', dati: { dataScheda: '2026-09-01', kcal: righe() } },
    { id: 'dic', created_at: '2026-12-01T00:00:00Z', dati: { dataScheda: '2026-12-01', kcal: righe() } },
  ];
  const diario = {
    // Giornata di dicembre compilata prima che esistesse la nuova
    // programmazione: snapshot settembre con OFF selezionato.
    '2026-12-10': {
      rigaNome: 'OFF', pasti: [],
      targetMacro: { versione: 1, schedaId: 'set', dataProgrammazione: '2026-09-01', dataInizioTarget: '2026-09-01', rigaNome: 'OFF', righe: righe() },
    },
    // Giornata di settembre: stessa programmazione, OFF resta.
    '2026-09-10': {
      rigaNome: 'OFF', pasti: [],
      targetMacro: { versione: 1, schedaId: 'set', dataProgrammazione: '2026-09-01', dataInizioTarget: '2026-09-01', rigaNome: 'OFF', righe: righe() },
    },
  };
  const arricchito = arricchisciDiarioConTarget(diario, schede);
  assert.equal(arricchito['2026-12-10'].rigaNome, 'ON', 'nuova programmazione: prima riga, non OFF precedente');
  assert.equal(arricchito['2026-12-10'].targetMacro.rigaNome, 'ON');
  assert.equal(arricchito['2026-12-10'].targetMacro.dataProgrammazione, '2026-12-01');
  assert.equal(arricchito['2026-09-10'].rigaNome, 'OFF', 'stessa programmazione: scelta conservata');
}

// --- SALVA IN DATA: mese visualizzato, non mese di oggi.
assert.equal(meseDaDataIso('2026-09-15').getMonth(), 8);
assert.equal(meseDaDataIso('2026-09-15').getDate(), 1);
assert.equal(meseDaDataIso('2026-02-31', new Date(2026, 11, 25)).getMonth(), 11, 'data inesistente: mese corrente');
assert.ok(generatore.includes('dataIniziale={dataSelezionata}'), 'SALVA IN DATA passa il giorno visualizzato');
assert.ok(leggi('components/GiornateSalvate.js').includes('meseDaDataIso(dataIniziale)'));

console.log('test-audit21-blocco-e: ok');
