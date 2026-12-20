// Numerino coach + cliente, percorsi separati.
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

const leggi = (p) => readFileSync(new URL(`../${p}`, import.meta.url), 'utf8');
const coach = leggi('lib/numerino-coach.js');
const cliente = leggi('lib/numerino-cliente.js');
const sw = leggi('public/sw.js');
const push = leggi('lib/push-server.js');

assert.ok(coach.includes("eq('tipo', 'feedback-macro')"));
assert.ok(coach.includes("p.stato === 'pending'"));
assert.ok(!coach.includes('check-20'));
assert.ok(cliente.includes("eq('autore', 'coach')"));
assert.ok(sw.includes('setAppBadge'));
assert.ok(sw.includes('clearAppBadge'));
assert.ok(push.includes('numerino'));
assert.ok(leggi('app/api/cliente/notifica-coach/route.js').includes('conteggioNumerinoCoach'));
assert.ok(leggi('app/api/coach/messaggio/route.js').includes('conteggioNumerinoCliente'));
assert.ok(leggi('lib/promemoria-check.js').includes('conteggioNumerinoCliente'));
assert.ok(leggi('lib/promemoria-peso.js').includes('conteggioNumerinoCliente'));

console.log('test-numerino-coach-cliente: ok');
