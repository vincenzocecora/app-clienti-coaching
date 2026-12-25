// Blocco D audit21, minori punto 21: cache profilo con scadenza e
// rotazione endpoint con riallineamento. Mock puri, nessuna rete,
// nessuna notifica reale. Numerino campanella spenta: regola
// invariata (il conteggio non guarda la campanella).
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import {
  profiloDaCache, SCADENZA_CACHE_PROFILO_MS,
} from '../lib/cache-profilo.js';
import { ruotaEndpointNotifiche } from '../lib/notifiche-rotazione.js';

// --- Cache profilo: fresca ok, scaduta/futura/altro utente no ---
{
  const adesso = Date.parse('2026-12-25T12:00:00Z');
  const profilo = { id: 'u1', ruolo: 'cliente', stato: 'approved' };
  const grezzo = (salvatoIl, valore = profilo) => JSON.stringify({ salvatoIl, valore });
  assert.deepEqual(profiloDaCache(grezzo('2026-12-25T11:00:00Z'), 'u1', adesso), profilo);
  assert.deepEqual(
    profiloDaCache(grezzo(new Date(adesso - SCADENZA_CACHE_PROFILO_MS).toISOString()), 'u1', adesso),
    profilo,
  );
  assert.equal(
    profiloDaCache(grezzo(new Date(adesso - SCADENZA_CACHE_PROFILO_MS - 1).toISOString()), 'u1', adesso),
    null,
  );
  assert.equal(profiloDaCache(grezzo('2026-12-26T12:00:00Z'), 'u1', adesso), null);
  assert.equal(profiloDaCache(grezzo('2026-12-25T11:00:00Z'), 'u2', adesso), null);
  assert.equal(profiloDaCache(JSON.stringify({ valore: profilo }), 'u1', adesso), null);
  assert.equal(profiloDaCache('non-json', 'u1', adesso), null);
  assert.equal(profiloDaCache(null, 'u1', adesso), null);
  // Solo letture con scadenza: auth e login non usano leggiCache profilo.
  for (const file of ['lib/auth.js', 'app/login/page.js']) {
    const sorgente = readFileSync(new URL(`../${file}`, import.meta.url), 'utf8');
    assert.ok(sorgente.includes('leggiProfiloCache'), file);
    assert.equal(sorgente.includes('leggiCache(`profilo:'), false, file);
  }
}

// --- Rotazione endpoint: mock tabelle notifiche_dispositivi/profiles ---
function creaAdmin(righe, profili) {
  return {
    righe,
    from(tabella) {
      const dati = tabella === 'profiles' ? profili : righe;
      let operazione = 'select';
      let payload = null;
      const filtri = [];
      const builder = {
        select() { return builder; },
        update(patch) { operazione = 'update'; payload = patch; return builder; },
        eq(colonna, valore) { filtri.push([colonna, valore]); return builder; },
        maybeSingle: async () => {
          const trovate = dati.filter((r) => filtri.every(([c, v]) => r[c] === v));
          if (operazione === 'update') {
            for (const r of trovate) Object.assign(r, payload);
            return { data: trovate[0] ? { ...trovate[0] } : null, error: null };
          }
          return { data: trovate[0] ? { ...trovate[0] } : null, error: null };
        },
        then(risolvi) {
          const trovate = dati.filter((r) => filtri.every(([c, v]) => r[c] === v));
          if (operazione === 'update') for (const r of trovate) Object.assign(r, payload);
          risolvi({ data: trovate[0] ? { ...trovate[0] } : null, error: null });
        },
      };
      return builder;
    },
  };
}
const subNuova = { endpoint: 'https://web.push.apple.com/nuovo', keys: { p256dh: 'p-nuova', auth: 'a-nuova' } };
const vecchio = 'https://web.push.apple.com/vecchio';

// Rotazione normale: stessa riga, endpoint/chiavi nuovi.
{
  const admin = creaAdmin(
    [{ cliente_id: 'u1', dispositivo_id: 'd1', attive: true, endpoint: vecchio, p256dh: 'p', auth: 'a' }],
    [{ id: 'u1', ruolo: 'cliente', stato: 'approved' }],
  );
  const esito = await ruotaEndpointNotifiche(admin, { vecchioEndpoint: vecchio, subscription: subNuova });
  assert.deepEqual([esito.status, esito.ok], [200, true]);
  assert.equal(admin.righe[0].endpoint, subNuova.endpoint);
  assert.equal(admin.righe[0].p256dh, 'p-nuova');
}

// Riallineamento: nuovo endpoint già su altra riga stesso account
// con chiavi vecchie e attive false -> attiva con chiavi fresche,
// vecchia riga liberata (scelta conservata).
{
  const admin = creaAdmin(
    [
      { cliente_id: 'u1', dispositivo_id: 'd1', attive: true, endpoint: vecchio, p256dh: 'p', auth: 'a' },
      { cliente_id: 'u1', dispositivo_id: 'd2', attive: false, endpoint: subNuova.endpoint, p256dh: 'p-vecchia', auth: 'a-vecchia' },
    ],
    [{ id: 'u1', ruolo: 'cliente', stato: 'approved' }],
  );
  const esito = await ruotaEndpointNotifiche(admin, { vecchioEndpoint: vecchio, subscription: subNuova });
  assert.deepEqual([esito.status, esito.giaAllineata], [200, true]);
  assert.deepEqual(
    [admin.righe[1].attive, admin.righe[1].p256dh, admin.righe[1].auth],
    [true, 'p-nuova', 'a-nuova'],
  );
  assert.deepEqual([admin.righe[0].endpoint, admin.righe[0].attive], [null, true]);
}

// Nuovo endpoint di altro account: 409, nessuna riga toccata.
{
  const admin = creaAdmin(
    [
      { cliente_id: 'u1', dispositivo_id: 'd1', attive: true, endpoint: vecchio, p256dh: 'p', auth: 'a' },
      { cliente_id: 'u2', dispositivo_id: 'd9', attive: true, endpoint: subNuova.endpoint, p256dh: 'x', auth: 'y' },
    ],
    [{ id: 'u1', ruolo: 'cliente', stato: 'approved' }],
  );
  const esito = await ruotaEndpointNotifiche(admin, { vecchioEndpoint: vecchio, subscription: subNuova });
  assert.equal(esito.status, 409);
  assert.equal(admin.righe[0].endpoint, vecchio);
  assert.equal(admin.righe[1].p256dh, 'x');
}

// Account non più approvato: 410 e riga spenta/liberata.
{
  const admin = creaAdmin(
    [{ cliente_id: 'u1', dispositivo_id: 'd1', attive: true, endpoint: vecchio, p256dh: 'p', auth: 'a' }],
    [{ id: 'u1', ruolo: 'cliente', stato: 'disabled' }],
  );
  const esito = await ruotaEndpointNotifiche(admin, { vecchioEndpoint: vecchio, subscription: subNuova });
  assert.equal(esito.status, 410);
  assert.deepEqual([admin.righe[0].attive, admin.righe[0].endpoint], [false, null]);
}

// Numerino campanella spenta invariato: il conteggio coach non
// legge notifiche_dispositivi né la scelta campanella.
{
  const numerino = readFileSync(new URL('../lib/numerino-coach.js', import.meta.url), 'utf8');
  assert.equal(numerino.includes('notifiche_dispositivi'), false);
  assert.equal(numerino.includes('attive'), false);
}

console.log('test-notifiche-audit21-blocco-d: ok');
