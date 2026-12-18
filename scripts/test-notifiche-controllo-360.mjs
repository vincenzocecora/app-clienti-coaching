// Test controllo 360 notifiche/sicurezza (logica pura, nessuna rete):
// validazione endpoint/chiavi push, operazione campanella pendente,
// paginazione oltre 1000 righe, assenza totale del promemoria
// automatico da codice/cron/testi.
import assert from 'node:assert/strict';
import { existsSync, readFileSync } from 'node:fs';
import { endpointPushValido, chiavePushValida, subscriptionPushValida } from '../lib/push-endpoint.js';
import { caricaTutteLeRighe } from '../lib/paginazione-supabase.js';

// --- Endpoint: solo push service reali ---
assert.equal(endpointPushValido('https://fcm.googleapis.com/fcm/send/abc'), true);
assert.equal(endpointPushValido('https://updates.push.services.mozilla.com/wpush/v2/abc'), true);
assert.equal(endpointPushValido('https://web.push.apple.com/abc'), true);
assert.equal(endpointPushValido('https://db5p.notify.windows.com/w/?token=abc'), true);
assert.equal(endpointPushValido('https://evil.example.com/push'), false);
assert.equal(endpointPushValido('https://169.254.169.254/latest/meta-data'), false);
assert.equal(endpointPushValido('https://localhost/push'), false);
assert.equal(endpointPushValido('http://fcm.googleapis.com/fcm/send/abc'), false);
assert.equal(endpointPushValido('https://user:pass@fcm.googleapis.com/fcm/send/abc'), false);
assert.equal(endpointPushValido('https://fcm.googleapis.com:8443/fcm/send/abc'), false);
assert.equal(endpointPushValido('https://fcm.googleapis.com/fcm/send/abc#frag'), false);
assert.equal(endpointPushValido('https://fcm.googleapis.com.evil.com/fcm/send/abc'), false);

// --- Chiavi subscription: lunghezze esatte ---
const p256dh = Buffer.concat([Buffer.from([4]), Buffer.alloc(64, 7)]).toString('base64url');
const auth = Buffer.alloc(16, 9).toString('base64url');
assert.equal(chiavePushValida(p256dh, 'p256dh'), true);
assert.equal(chiavePushValida(auth, 'auth'), true);
assert.equal(chiavePushValida('x', 'p256dh'), false);
assert.equal(chiavePushValida(Buffer.alloc(16, 1).toString('base64url'), 'p256dh'), false);
assert.equal(subscriptionPushValida({
  endpoint: 'https://fcm.googleapis.com/fcm/send/abc',
  keys: { p256dh, auth },
}), true);
assert.equal(subscriptionPushValida({
  endpoint: 'https://evil.example.com/push',
  keys: { p256dh, auth },
}), false);

// --- Operazione campanella pendente persistente ---
const storage = new Map();
globalThis.window = {
  localStorage: {
    getItem: (k) => storage.get(k) ?? null,
    setItem: (k, v) => storage.set(k, String(v)),
    removeItem: (k) => storage.delete(k),
  },
};
const {
  leggiOperazionePendente,
  salvaOperazionePendente,
  cancellaOperazionePendente,
} = await import('../lib/notifiche-operazioni.js');
salvaOperazionePendente('cliente-1', {
  attive: false, endpoint: 'https://fcm.googleapis.com/fcm/send/abc',
  dispositivoId: 'dispositivo-1', aggiornatoIl: 123,
});
assert.deepEqual(leggiOperazionePendente('cliente-1'), {
  attive: false, endpoint: 'https://fcm.googleapis.com/fcm/send/abc',
  dispositivoId: 'dispositivo-1', aggiornatoIl: 123,
});
// Cancellazione con istante diverso non rimuove la scelta recente.
cancellaOperazionePendente('cliente-1', 999);
assert.notEqual(leggiOperazionePendente('cliente-1'), null);
cancellaOperazionePendente('cliente-1', 123);
assert.equal(leggiOperazionePendente('cliente-1'), null);

// --- Paginazione oltre il tetto 1000 ---
{
  const totale = 2500;
  const creaQuery = () => ({
    range: async (inizio, fine) => ({
      data: Array.from(
        { length: Math.max(0, Math.min(fine + 1, totale) - inizio) },
        (_, i) => ({ id: inizio + i }),
      ),
      error: null,
    }),
  });
  const { data, error } = await caricaTutteLeRighe(creaQuery, 1000);
  assert.equal(error, null);
  assert.equal(data.length, totale);
  assert.equal(data[totale - 1].id, totale - 1);
}

// --- Promemoria automatico eliminato per intero ---
const radice = new URL('../', import.meta.url);
assert.equal(existsSync(new URL('app/api/cron/promemoria-check/route.js', radice)), false);
assert.equal(existsSync(new URL('lib/promemoria-check.js', radice)), false);
assert.equal(existsSync(new URL('scripts/test-promemoria-check.mjs', radice)), false);
const vercel = readFileSync(new URL('vercel.json', radice), 'utf8');
assert.equal(vercel.includes('cron'), false);
const campanella = readFileSync(new URL('components/CampanellaNotifiche.js', radice), 'utf8');
assert.equal(campanella.includes('promemoria dei check'), false);
assert.match(campanella, /nuovi messaggi del coach in chat/);
const migrazione = readFileSync(
  new URL('supabase/migrations/20261218_notifiche_controllo_360.sql', radice), 'utf8',
);
assert.match(migrazione, /drop table if exists public\.promemoria_check/);
assert.match(migrazione, /drop column if exists chiave_promemoria/);
assert.match(migrazione, /drop column if exists tipo/);

console.log('test-notifiche-controllo-360: ok');
