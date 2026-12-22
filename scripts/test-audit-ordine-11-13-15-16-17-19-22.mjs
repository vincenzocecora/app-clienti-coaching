// Punti 11,13,15,16,17,19,22 dell'ordine unico Vincenzo 2026-12-22.
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { diarioCanonico } from '../lib/diario-condiviso.js';
import { giornateSalvateCanoniche } from '../lib/giornate-salvate.js';
import { alimentiPersonalizzatiCanonici } from '../lib/alimenti-personalizzati.js';
import { adottaCopiaServer, propagazioneNecessaria } from '../lib/revisioni-condivise.js';
import { ordinaSchedePerDataProgrammazione } from '../lib/scheda.js';
import { programmaPrecedentePerLettera } from '../lib/programma-precedente.js';
import { generaGiornata } from '../lib/generatore-giornata.js';

const radice = new URL('../', import.meta.url);
const leggi = (p) => readFileSync(new URL(p, radice), 'utf8');

// --- 13: a pari revisione niente unione, eliminazioni non resuscitano.
const giorno = { rigaNome: 'ON', pasti: [{ nome: 'CENA', alimenti: [{ nome: 'Salmone', grammi: 150, kcal: 100, c: 0, p: 20, g: 2 }] }] };
const diarioPari = diarioCanonico([
  { dati: { diarioAlimentare: {}, diarioAlimentareMeta: { revisione: 5000 } } },
  { dati: { diarioAlimentare: { '2026-12-17': giorno }, diarioAlimentareMeta: { revisione: 5000 } } },
]);
assert.deepEqual(diarioPari.diario, {}, 'diario: giornata eliminata a pari revisione non ricompare');
assert.equal(diarioPari.meta.revisione, 5000);
assert.equal(diarioPari.daPropagare, false, 'pari diversa non riavvia propagazione a ogni apertura');

const giornata = (riga) => ({ riga, pasti: [{ pasto: 'PRANZO', alimenti: [{ nome: 'Pollo', kcal: 100, c: 0, p: 20, g: 2, grammi: 100 }] }] });
const giornatePari = giornateSalvateCanoniche([
  { dati: { giornateAlimentari: [giornata('ON')], giornateAlimentariMeta: { revisione: 7000 } } },
  { dati: { giornateAlimentari: [giornata('ON'), giornata('Eliminata')], giornateAlimentariMeta: { revisione: 7000 } } },
]);
assert.deepEqual(giornatePari.giornate.map((g) => g.riga), ['ON']);

const alimentiPari = alimentiPersonalizzatiCanonici([
  { dati: { alimentiPersonalizzati: [], alimentiPersonalizzatiMeta: { revisione: 9000 } } },
  { dati: { alimentiPersonalizzati: [{ nome: 'Eliminato', kcal: 10, c: 1, p: 1, g: 0 }], alimentiPersonalizzatiMeta: { revisione: 9000 } } },
]);
assert.deepEqual(alimentiPari.alimenti, []);

// Adozione/propagazione: pari diversa vince server, pari uguale nulla,
// locale più alta si propaga, server indietro si scrive.
assert.equal(adottaCopiaServer(5, 5, false), true);
assert.equal(adottaCopiaServer(5, 5, true), false);
assert.equal(adottaCopiaServer(6, 5, false), true);
assert.equal(adottaCopiaServer(4, 5, false), false);
assert.equal(propagazioneNecessaria(4, 5), true);
assert.equal(propagazioneNecessaria(5, 5), false);
assert.equal(propagazioneNecessaria(6, 5), false);

// --- 15: ultima scheda per date reali, inesistenti escluse.
const schedeDate = [
  { id: 'inesistente', created_at: '2027-01-01T00:00:00Z', dati: { dataScheda: '2027-02-31' } },
  { id: 'italiana', created_at: '2026-01-01T00:00:00Z', dati: { dataScheda: '05-01-2027' } },
  { id: 'iso', created_at: '2026-06-01T00:00:00Z', dati: { dataScheda: '2026-12-01' } },
  { id: 'bisestile-no', created_at: '2027-06-01T00:00:00Z', dati: { dataScheda: '2027-02-29' } },
];
assert.deepEqual(
  ordinaSchedePerDataProgrammazione(schedeDate).map((s) => s.id),
  ['italiana', 'iso', 'bisestile-no', 'inesistente'],
  'data reale più recente prima; inesistenti in fondo per creazione',
);
// Spareggio id deterministico a parità data+creazione (come SQL).
assert.equal(ordinaSchedePerDataProgrammazione([
  { id: 'a', created_at: '2026-01-01T00:00:00Z', dati: { dataScheda: '2026-01-01' } },
  { id: 'b', created_at: '2026-01-01T00:00:00Z', dati: { dataScheda: '2026-01-01' } },
])[0].id, 'b');

// --- 16: ricalcolo su nuova riga cambia le grammature (logica usata
// da cambiaRiga) e fissati restano esatti.
const perPasto = {
  Colazione: [{ nome: 'Avena', kcal: 380, c: 60, p: 13, g: 7, grammi: 50 }],
  Spuntino: [],
  Pranzo: [{ nome: 'Pollo', kcal: 110, c: 0, p: 23, g: 2, grammi: 150, fissato: true, grammiFissati: 150 }],
  Cena: [{ nome: 'Riso', kcal: 360, c: 80, p: 7, g: 1, grammi: 80 }],
};
const on = generaGiornata(perPasto, { kcal: 3000, c: 350, p: 200, g: 80 });
const off = generaGiornata(perPasto, { kcal: 2000, c: 150, p: 200, g: 70 });
const grammi = (elenco, nome) => elenco.find((a) => a.nome === nome).grammi;
assert.notEqual(grammi(on, 'Riso'), grammi(off, 'Riso'), 'cambio riga ricalcola grammature');
assert.equal(grammi(on, 'Pollo'), 150);
assert.equal(grammi(off, 'Pollo'), 150, 'fissato esatto anche dopo cambio riga');
const generatore = leggi('components/GeneratoreAlimentare.js');
assert.ok(generatore.includes('onClick={() => cambiaRiga(i)}'));
assert.ok(generatore.includes('rigaIdxValido'), 'indice fuori range riallineato');

// --- 22: tasto P lettera mancante / ultimo con due lettere.
const prog = (...nomi) => nomi.map((nome) => ({ nome, esercizi: [{ nome: 'Esercizio' }] }));
assert.equal(programmaPrecedentePerLettera(prog('A', 'B', 'C'), 'C', prog('A', 'B')).nome, 'B', 'B/C: C mostra B');
assert.equal(programmaPrecedentePerLettera(prog('A', 'B', 'C'), 'B', prog('A', 'B')).nome, 'B');
assert.equal(programmaPrecedentePerLettera(prog('A', 'B', 'C', 'D'), 'D', prog('A', 'B')), null, 'mai tre lettere');
assert.equal(programmaPrecedentePerLettera(prog('A', 'C'), 'C', prog('A', 'B')), null, 'lettera mancante, stessi programmi: nulla');
assert.equal(programmaPrecedentePerLettera(prog('A', 'B'), 'B', prog('A')).nome, 'A', 'A/B');
assert.equal(programmaPrecedentePerLettera(prog('A', 'B'), 'A', prog('B')), null);
assert.equal(programmaPrecedentePerLettera(prog('A'), 'A', []), null);
for (const f of ['components/SchedaView.js', 'components/SchedaEditor.js']) {
  const testo = leggi(f);
  assert.ok(testo.includes('programmaPrecedentePerLettera(dati.programmi, pr.nome, programmiPrecedenti)'), f);
  assert.ok(!testo.includes('|| (programmiPrecedenti || [])[pi]'), `${f}: niente fallback per indice`);
}

// --- 11/17/19: percorsi UI/server (assert sul codice, comportamento
// verificato a mano: niente Supabase in questo test).
const pannello = leggi('app/coach/page.js');
assert.ok(pannello.includes(".eq('dati->>cestinata', 'true')"), 'delete definitiva condizionata lato server');
assert.ok(pannello.includes('Lista fresca dal server (punto 11)'), 'Svuota con lista fresca');
assert.ok(pannello.includes('la scheda non è nel Cestino, niente da ripristinare'), 'Ripristina ricontrolla stato fresco');
assert.ok(pannello.includes('Rollback: si rimette il sesso precedente'), 'cambio M/F con rollback');
const fnSesso = pannello.slice(pannello.indexOf('const cambiaSesso'), pannello.indexOf('const segnaDaSviluppare'));
assert.ok(fnSesso.indexOf('setSessoPopupId(null);') > fnSesso.indexOf('profiloToccato = true;'), 'popup M/F si chiude dopo conferma');
const rottaElimina = leggi('app/api/coach/elimina-cliente/route.js');
assert.ok(rottaElimina.includes("startsWith('trashed')"), 'rotta elimina-cliente ricontrolla Cestino lato server');
const offline = leggi('lib/offline.js');
assert.ok(offline.includes('if (server.cestinata) base.cestinata = true;'), 'coda offline non resuscita cestinata');
const campanella = leggi('components/CampanellaNotifiche.js');
assert.ok(!campanella.includes('azzeraNumerino'), 'campanella non azzera mai il numerino');
const clienteHome = leggi('app/cliente/page.js');
assert.ok(clienteHome.includes('if (!userId || caricamento) return;'), 'numerino cliente non azzerato prima del caricamento');
const editor = leggi('app/coach/scheda/[id]/page.js');
assert.ok(editor.includes('if (attuale.dati.cestinata) pulita.cestinata = true;'), 'autosave editor non resuscita');
const clienteScheda = leggi('app/cliente/scheda/[id]/page.js');
assert.ok(clienteScheda.includes('pulita = { ...pulita, cestinata: true }'), 'autosave cliente non resuscita');
const migrazione = leggi('supabase/migrations/20261222_cestino_e_ultima_scheda_date_reali.sql');
assert.ok(migrazione.includes('data_programmazione_scheda'), 'SQL ultima scheda date reali');
assert.ok(migrazione.includes('proteggi_cestino_scheda'), 'SQL anti-resurrezione');
assert.ok(migrazione.includes('proteggi_delete_scheda'), 'SQL delete solo cestinata');
assert.ok(!migrazione.includes("nullif(s.dati ->> 'dataScheda', '') desc"), 'SQL niente ordine per stringa');

console.log('test-audit-ordine-11-13-15-16-17-19-22: ok');
