// Calendario coach e promemoria peso: montati/caricati solo alla
// prima apertura (o ripristino aperto), aggiornati ogni 60s solo
// da aperti; comportamento e cache invariati una volta aperti.
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

const radice = new URL('../', import.meta.url);
const coach = readFileSync(new URL('app/coach/page.js', radice), 'utf8');

// Montaggio differito, poi resta montato (stato/animazione invariati).
assert.ok(coach.includes('const [calendarioMontato, setCalendarioMontato]'));
assert.ok(coach.includes('const [promemoriaPesoMontato, setPromemoriaPesoMontato]'));
assert.ok(coach.includes('{calendarioMontato && <CalendarioCoach'));
assert.ok(coach.includes('{promemoriaPesoMontato && <PromemoriaPesoCoach'));
assert.ok(!coach.includes('setCalendarioMontato(false)'));
assert.ok(!coach.includes('setPromemoriaPesoMontato(false)'));
// Ripristino aperto (pull-refresh/sessione): montato subito.
assert.ok(coach.includes("window.sessionStorage.getItem(CHIAVE_CALENDARIO_PULL_REFRESH) === '1'"));
assert.ok(coach.includes("window.sessionStorage.getItem(CHIAVE_PROMEMORIA_PESO_APERTO) === '1'"));

// Le tre tabelle dedicate non stanno più nella carica generale:
// solo nei caricatori all'apertura.
const caricaGenerale = coach.slice(coach.indexOf('const carica = async'), coach.indexOf('const caricaCalendario = async'));
assert.ok(!caricaGenerale.includes("from('appuntamenti_calendario_coach')"), 'calendario fuori carica generale');
assert.ok(!caricaGenerale.includes("from('promemoria_check_log')"), 'log promemoria fuori carica generale');
assert.ok(!caricaGenerale.includes("from('promemoria_peso_clienti')"), 'promemoria peso fuori carica generale');
assert.ok(coach.includes('if (calendarioAperto && coachId) caricaCalendario();'));
assert.ok(coach.includes('if (promemoriaPesoAperto && coachId) caricaPromemoriaPeso();'));
// Aggiornamento 60s solo da aperti.
assert.ok(coach.includes('if (calendarioApertoRef.current) caricaCalendario();'));
assert.ok(coach.includes('if (promemoriaPesoApertoRef.current) caricaPromemoriaPeso();'));
// Cache coach non viene svuotata dalla carica generale.
assert.ok(coach.includes('appuntamentiSenzaScheda: datiCalendarioRef.current.appuntamentiSenzaScheda'));
assert.ok(coach.includes('promemoriaPeso: promemoriaPesoRef.current'));

console.log('test-caricamento-apertura-calendario-promemoria: ok');
