// Test consegna push end-to-end (logica pura + handler service worker).
// Copre le cause di "campanella attiva, consegna zero" in ogni stato
// dell'app (aperta/background/chiusa/logout):
// - lettura subscription: un vuoto RLS del primo client non deve
//   nascondere le righe visibili all'admin;
// - coppia VAPID non corrispondente/non valida: deve risultare non
//   configurata, non un falso "attivate" con invii rifiutati;
// - subscription esistente senza applicationServerKey esposta: non
//   va ricreata a ogni sincronizzazione (endpoint in churn);
// - service worker: handler push con fallback e rotazione
//   subscription presenti.
import assert from 'node:assert/strict';
import { createECDH } from 'node:crypto';
import { readFileSync } from 'node:fs';
import {
  coppiaVapidCorrisponde,
  endpointSpentiDaPreferenze,
  statoConfigurazionePush,
  titoloPush,
  unisciSubscriptions,
} from '../lib/push-server.js';
import { chiaveInByte, chiaveVapidDiversaCerta } from '../lib/notifiche-client-core.js';

// --- Lettura subscription coach + admin ---
const riga = { id: '1', endpoint: 'https://push.example/a' };
assert.deepEqual(unisciSubscriptions([[], [riga]]), [riga]);
assert.deepEqual(unisciSubscriptions([[riga], [riga]]), [riga]);
assert.deepEqual(unisciSubscriptions([null, undefined, []]), []);
assert.equal(
  unisciSubscriptions([[{ endpoint: 'https://push.example/a' }], [{ endpoint: 'https://push.example/b' }]]).length,
  2,
);

// --- Coppia VAPID ---
function generaCoppia() {
  const ecdh = createECDH('prime256v1');
  ecdh.generateKeys();
  return {
    pubblica: ecdh.getPublicKey(null, 'uncompressed').toString('base64url'),
    privata: ecdh.getPrivateKey().toString('base64url'),
  };
}
const coppia = generaCoppia();
const altra = generaCoppia();
assert.equal(coppia.pubblica.length, 87);
assert.equal(coppia.privata.length, 43);
assert.equal(coppiaVapidCorrisponde(coppia.pubblica, coppia.privata), true);
assert.equal(coppiaVapidCorrisponde(coppia.pubblica, altra.privata), false);
assert.equal(coppiaVapidCorrisponde(altra.pubblica, coppia.privata), false);
assert.equal(coppiaVapidCorrisponde('', coppia.privata), false);
assert.equal(coppiaVapidCorrisponde(coppia.pubblica, 'troppo-corta'), false);
assert.equal(coppiaVapidCorrisponde(`"${coppia.pubblica}"`, `'${coppia.privata}'`), true);

const envOk = {
  NEXT_PUBLIC_VAPID_PUBLIC_KEY: coppia.pubblica,
  VAPID_PRIVATE_KEY: coppia.privata,
  VAPID_SUBJECT: 'mailto:vcecora@gmail.com',
};
assert.deepEqual(statoConfigurazionePush(envOk), { configurata: true, motivo: null });
assert.equal(statoConfigurazionePush({}).motivo, 'vapid-mancanti');
assert.equal(
  statoConfigurazionePush({ ...envOk, VAPID_PRIVATE_KEY: altra.privata }).motivo,
  'vapid-non-corrispondenti',
);
assert.equal(
  statoConfigurazionePush({ ...envOk, VAPID_PRIVATE_KEY: 'x' }).motivo,
  'vapid-non-valide',
);
assert.equal(
  statoConfigurazionePush({ ...envOk, VAPID_SUBJECT: 'non-un-contatto' }).motivo,
  'vapid-subject-non-valido',
);

// --- Niente churn subscription lato client ---
const bytePubblica = chiaveInByte(coppia.pubblica);
assert.equal(bytePubblica.length, 65);
assert.equal(chiaveVapidDiversaCerta(null, coppia.pubblica), false);
assert.equal(chiaveVapidDiversaCerta(undefined, coppia.pubblica), false);
assert.equal(chiaveVapidDiversaCerta(bytePubblica.buffer, coppia.pubblica), false);
assert.equal(chiaveVapidDiversaCerta(chiaveInByte(altra.pubblica).buffer, coppia.pubblica), true);

// --- Preferenze: helper conservato, ma l'invio non lo usa più ---
assert.deepEqual(
  [...endpointSpentiDaPreferenze([
    { endpoint: 'https://push.example/a', attive: true },
    { endpoint: 'https://push.example/a', attive: false },
  ])],
  [],
);
const sorgentePush = readFileSync(new URL('../lib/push-server.js', import.meta.url), 'utf8');
assert.equal(sorgentePush.includes("from('preferenze_notifiche')"), false);

// --- Intestazione: mai il nome app come titolo (doppione iOS) ---
assert.equal(titoloPush('VINCENZO CECORA APP COACHING'), 'Nuovo avviso');
assert.equal(titoloPush('Nuovo messaggio dal coach'), 'Nuovo messaggio dal coach');

// --- Service worker: push visibile + rotazione subscription ---
const sw = readFileSync(new URL('../public/sw.js', import.meta.url), 'utf8');
assert.match(sw, /addEventListener\('push'/);
assert.match(sw, /showNotification/);
assert.match(sw, /addEventListener\('pushsubscriptionchange'/);
assert.match(sw, /notifiche-rotazione/);
assert.match(sw, /VERSIONE = 'v5'/);

console.log('test-push-consegna: ok');

// --- inviaPushCliente: vuoto coach non nasconde l'admin ---
const { inviaPushCliente } = await import('../lib/push-server.js');
process.env.NEXT_PUBLIC_VAPID_PUBLIC_KEY = coppia.pubblica;
process.env.VAPID_PRIVATE_KEY = coppia.privata;
process.env.VAPID_SUBJECT = 'mailto:vcecora@gmail.com';

function clientFinto(righe, aggiornamenti) {
  return {
    from() {
      return {
        select() { return this; },
        eq() { return this; },
        update(patch) {
          aggiornamenti.push(patch);
          return { eq: () => ({ select: async () => ({ data: [{ id: '1' }], error: null }) }) };
        },
        then(risolvi) { risolvi({ data: righe, error: null }); },
      };
    },
  };
}
const aggiornamenti = [];
const esito = await inviaPushCliente(
  [clientFinto([], []), clientFinto([{ id: '1', endpoint: 'https://push.example/a', p256dh: 'x', auth: 'y' }], aggiornamenti)],
  'cliente-1',
  { titolo: 'Nuovo messaggio dal coach', corpo: 'Prova' },
);
assert.equal(esito.inviate, 0);
assert.equal(esito.fallite, 1);
assert.equal(esito.motivo, 'push-service-subscription-non-valida');
assert.equal(aggiornamenti[0]?.attiva, false);

const clientRotto = {
  from() {
    return {
      select() { return this; },
      eq() { return this; },
      then(risolvi) { risolvi({ data: null, error: { code: '42501', message: 'permission denied' } }); },
    };
  },
};
const esitoLettura = await inviaPushCliente([clientRotto], 'cliente-1', { titolo: 'x', corpo: 'y' });
assert.equal(esitoLettura.motivo, 'errore-lettura-subscription');

console.log('test-push-consegna integrazione: ok');
