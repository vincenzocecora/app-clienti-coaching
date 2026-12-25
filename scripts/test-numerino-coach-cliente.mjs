// Numerino coach + cliente, percorsi separati.
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { conteggioNumerinoCoach } from '../lib/numerino-coach.js';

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


// --- Punto 21: numerino coach oltre 1000 righe (mock paginato) ---
{
  // Mock PostgREST: range() restituisce al massimo la pagina chiesta;
  // una select unica senza range troncherebbe a 1000.
  const tabelle = {
    profiles: [
      ...Array.from({ length: 1200 }, (_, i) => ({ id: `c${i}`, ruolo: 'cliente', stato: 'approved' })),
      { id: 'p1', ruolo: 'cliente', stato: 'pending' },
      { id: 'coach', ruolo: 'coach', stato: 'approved' },
    ],
    messaggi: [
      ...Array.from({ length: 1500 }, (_, i) => ({ id: `m${i}`, cliente_id: `c${i % 1200}`, autore: 'cliente', letto: false })),
      { id: 'mx', cliente_id: 'p1', autore: 'cliente', letto: false },
    ],
    checks: Array.from({ length: 1100 }, (_, i) => ({ id: `k${i}`, cliente_id: `c${i % 1200}`, letto: false, peso: 80 })),
    numerino_coach_stato: [],
    notifiche_coach_log: [],
  };
  const admin = {
    from(tabella) {
      const filtri = [];
      let conteggio = false;
      const builder = {
        select(colonne, opzioni) { conteggio = opzioni?.count === 'exact'; return builder; },
        eq(c, v) { filtri.push((r) => r[c] === v); return builder; },
        gt() { return builder; },
        not() { return builder; },
        order() { return builder; },
        range: async (inizio, fine) => {
          const righe = tabelle[tabella].filter((r) => filtri.every((f) => f(r)));
          return { data: righe.slice(inizio, fine + 1), error: null };
        },
        maybeSingle: async () => ({ data: null, error: null }),
        then(risolvi) {
          const righe = tabelle[tabella].filter((r) => filtri.every((f) => f(r)));
          risolvi(conteggio
            ? { count: 7, error: null }
            : { data: righe.slice(0, 1000), error: null });
        },
      };
      return builder;
    },
  };
  // 1500 messaggi approvati + 1100 pesi + 7 feedback + 1 pending.
  assert.equal(await conteggioNumerinoCoach(admin, 'coach'), 1500 + 1100 + 7 + 1);
}

console.log('test-numerino-coach-cliente: ok');
