// Test date/orari validi (regola Vincenzo 2026-12-21): orari solo
// 00:00-23:59, date solo esistenti, 29 febbraio solo anni
// bisestili da oggi per i prossimi 100 anni (2100 escluso).
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import {
  anniBisestiliProssimi100, annoBisestile, celleMese, dataDaIso,
  dataItalianaInIso, dataIsoValida, dataValidaOvuota, giorniNelMese,
  oraValida, oraValidaOvuota,
} from '../lib/date-orari.js';
import { celleMese as celleCalendario, dataIsoValida as dataCalendario, oraValida as oraCalendario } from '../lib/calendario-coach.js';
import { dataCheckValida, oraCheckValida, testoPromemoriaCheck } from '../lib/promemoria-check-testo.js';
import { calcolaEta, calcoloSettimane, formattaData, pulisciScheda } from '../lib/scheda.js';
import { arricchisciDiarioConTarget, dataProgrammazioneIso, periodoMacroPerData, unisciDiari } from '../lib/diario-condiviso.js';
import { istanteCheckRoma, normalizzaCandidatoCheck20 } from '../lib/notifica-coach-check-20.js';

// Orari orologio 24h.
for (const ora of ['00:00', '00:01', '07:30', '12:59', '23:59']) {
  assert.equal(oraValida(ora), true, ora);
  assert.equal(oraCalendario(ora), true, ora);
  assert.equal(oraCheckValida(ora), true, ora);
}
for (const ora of ['24:00', '25:99', '23:60', '12:60', '-01:00', '9:00', '09:0', '09:00:00', '', null, undefined, 'ab:cd']) {
  assert.equal(oraValida(ora), false, String(ora));
  assert.equal(oraValidaOvuota(ora), '', String(ora));
}

// Date esistenti / inesistenti.
for (const data of ['2026-12-21', '2028-02-29', '2000-02-29', '2400-02-29', '2027-01-31', '2027-04-30', '2124-02-29']) {
  assert.equal(dataIsoValida(data), true, data);
  assert.equal(dataCalendario(data), true, data);
  assert.equal(dataCheckValida(data), true, data);
}
for (const data of ['2027-02-29', '2100-02-29', '2200-02-29', '2026-02-31', '2026-04-31', '2026-13-01', '2026-00-10', '2026-01-00', '2026-01-32', '0000-01-01', '21-12-2026', '', null]) {
  assert.equal(dataIsoValida(data), false, String(data));
  assert.equal(dataValidaOvuota(data), '', String(data));
  assert.equal(dataDaIso(data), null, String(data));
}
assert.equal(dataItalianaInIso('29-02-2028'), '2028-02-29');
assert.equal(dataItalianaInIso('29/02/2027'), '');
assert.equal(dataItalianaInIso('31-04-2027'), '');

// Bisestili prossimi 100 anni da oggi (2026-12-21 -> 2126).
assert.equal(annoBisestile(2028), true);
assert.equal(annoBisestile(2027), false);
assert.equal(annoBisestile(2100), false, 'secolo non divisibile per 400');
assert.equal(annoBisestile(2000), true);
assert.equal(annoBisestile(2400), true);
const bisestili = anniBisestiliProssimi100(new Date(2026, 11, 21));
assert.equal(bisestili[0], 2028);
assert.equal(bisestili.at(-1), 2124);
assert.ok(!bisestili.includes(2100));
assert.ok(bisestili.includes(2096) && bisestili.includes(2104));
for (let anno = 2026; anno <= 2126; anno += 1) {
  const febbraio = celleMese(anno, 1).filter(Boolean);
  assert.equal(febbraio.length, annoBisestile(anno) ? 29 : 28, `febbraio ${anno}`);
  assert.equal(febbraio.includes(`${anno}-02-29`), annoBisestile(anno), `29-02 ${anno}`);
  assert.equal(giorniNelMese(anno, 2), annoBisestile(anno) ? 29 : 28);
  assert.deepEqual(celleCalendario(anno, 1), celleMese(anno, 1), 'calendario coach stessa griglia');
}
assert.equal(giorniNelMese(2027, 4), 30);
assert.equal(giorniNelMese(2027, 13), 0);

// Scheda: visualizzazione, età, settimane, salvataggio.
assert.equal(formattaData('2028-02-29'), '29-02-2028');
assert.equal(formattaData('2027-02-29'), '', 'data inesistente mai mostrata');
assert.equal(formattaData('2026-02-31'), '');
assert.equal(calcolaEta('2027-02-29'), '');
assert.notEqual(calcolaEta('2000-02-29'), '');
assert.equal(calcoloSettimane('2027-02-29', '').inizioSettimana1, null, 'inizio inesistente escluso');
assert.equal(calcoloSettimane('2026-12-21', '2027-02-29').numeroSettimane, 6, 'check inesistente ignorato');
const pulita = pulisciScheda({
  dataScheda: '2027-02-29',
  anagrafica: { dataNascita: '2026-04-31' },
  prossimoCheck: { data: '2026-02-31', ora: '25:99' },
  kcal: [], attivazione: [], defaticamento: [], programmi: [],
});
assert.equal(pulita.dataScheda, '');
assert.equal(pulita.anagrafica.dataNascita, '');
assert.deepEqual(pulita.prossimoCheck, { data: '', ora: '' });
const pulitaOk = pulisciScheda({
  dataScheda: '2028-02-29',
  anagrafica: { dataNascita: '2000-02-29' },
  prossimoCheck: { data: '2028-02-29', ora: '23:59' },
  kcal: [], attivazione: [], defaticamento: [], programmi: [],
});
assert.equal(pulitaOk.dataScheda, '2028-02-29');
assert.deepEqual(pulitaOk.prossimoCheck, { data: '2028-02-29', ora: '23:59' });

// Diario: chiavi con date inesistenti escluse, periodi validi.
assert.equal(dataProgrammazioneIso({ dati: { dataScheda: '2027-02-29' } }), '');
assert.equal(dataProgrammazioneIso({ dati: { dataScheda: '29-02-2028' } }), '2028-02-29');
const diario = {
  '2027-02-29': { pasti: [] },
  '2028-02-29': { pasti: [] },
  '2026-04-31': { pasti: [] },
};
assert.deepEqual(Object.keys(unisciDiari([diario])), ['2028-02-29']);
assert.deepEqual(Object.keys(arricchisciDiarioConTarget(diario, [])), ['2028-02-29']);
assert.equal(periodoMacroPerData([], '2027-02-29'), null);

// Promemoria / coach-20: nessun avviso per data-ora inesistenti.
assert.equal(testoPromemoriaCheck({ nome: 'Mario Rossi', dataCheck: '2027-02-29', oraCheck: '09:00', sesso: 'Uomo' }), '');
assert.equal(testoPromemoriaCheck({ nome: 'Mario Rossi', dataCheck: '2028-02-29', oraCheck: '25:99', sesso: 'Uomo' }), '');
assert.ok(testoPromemoriaCheck({ nome: 'Mario Rossi', dataCheck: '2028-02-29', oraCheck: '23:59', sesso: 'Uomo' }));
assert.equal(istanteCheckRoma('2027-02-29', '09:00'), null);
assert.equal(istanteCheckRoma('2028-02-29', '24:00'), null);
assert.ok(istanteCheckRoma('2028-02-29', '23:59'));
assert.equal(normalizzaCandidatoCheck20({ soggetto_chiave: 'x', data_check: '2027-02-29', ora_check: '09:00' }), null);
assert.equal(normalizzaCandidatoCheck20({ soggetto_chiave: 'x', data_check: '2028-02-29', ora_check: '25:99' }), null);

// SQL: helper unico, trigger e promemoria lo usano, schema allineato.
const radice = new URL('../', import.meta.url);
const migrazione = readFileSync(new URL('supabase/migrations-storiche/20261221_date_orari_validi.sql', radice), 'utf8');
const schema = readFileSync(new URL('supabase/schema.sql', radice), 'utf8');
for (const testo of [migrazione, schema]) {
  assert.ok(testo.includes('create or replace function public.data_iso_valida(testo text)'));
  assert.ok(testo.includes("'^([01][0-9]|2[0-3]):[0-5][0-9]$'"), 'orari SQL 00:00-23:59');
}
assert.ok(migrazione.includes("public.data_iso_valida(ultima_dati -> 'prossimoCheck' ->> 'data')"));
// Schema consolidato audit21: versione finale sincronizza usa
// data_check_valida (migrazione cestino/date reali successiva).
assert.ok(schema.includes("public.data_check_valida(ultima_dati -> 'prossimoCheck' ->> 'data')"));
assert.ok(schema.includes("ora_check ~ '^([01][0-9]|2[0-3]):[0-5][0-9]$'"), 'check ora_check 00:00-23:59');
assert.ok(migrazione.includes("public.data_iso_valida(u.dati -> 'prossimoCheck' ->> 'data')"), 'promemoria data reale');
assert.ok(!migrazione.includes("coalesce(u.dati -> 'prossimoCheck' ->> 'data', '') ~"), 'vecchia regex data rimossa');

console.log('test-date-orari-validi: ok');
