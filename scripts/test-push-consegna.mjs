// Test sistema notifiche da zero: coppia VAPID, invio da una sola
// tabella con solo client admin, endpoint morto cancellato con
// scelta conservata, service worker push/rotazione, campanella
// senza bundle VAPID né vecchie tabelle/moduli.
import assert from 'node:assert/strict';
import { createECDH } from 'node:crypto';
import { existsSync, readFileSync } from 'node:fs';
import {
  coppiaVapidCorrisponde,
  statoConfigurazionePush,
  titoloPush,
} from '../lib/push-server.js';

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
assert.equal(coppiaVapidCorrisponde(coppia.pubblica, coppia.privata), true);
assert.equal(coppiaVapidCorrisponde(coppia.pubblica, altra.privata), false);
assert.equal(coppiaVapidCorrisponde('', coppia.privata), false);

const envOk = {
  NEXT_PUBLIC_VAPID_PUBLIC_KEY: coppia.pubblica,
  VAPID_PRIVATE_KEY: coppia.privata,
  VAPID_SUBJECT: 'mailto:vcecora@gmail.com',
};
assert.deepEqual(statoConfigurazionePush(envOk), { configurata: true, motivo: null });
assert.equal(statoConfigurazionePush({}).motivo, 'vapid-mancanti');
assert.equal(statoConfigurazionePush({ ...envOk, VAPID_PRIVATE_KEY: altra.privata }).motivo, 'vapid-non-corrispondenti');
assert.equal(statoConfigurazionePush({ ...envOk, VAPID_PRIVATE_KEY: 'x' }).motivo, 'vapid-non-valide');
assert.equal(statoConfigurazionePush({ ...envOk, VAPID_SUBJECT: 'non-un-contatto' }).motivo, 'vapid-subject-non-valido');

assert.equal(titoloPush('VINCENZO CECORA APP COACHING'), 'Nuovo avviso');
assert.equal(titoloPush('Nuovo messaggio dal coach'), 'Nuovo messaggio dal coach');

// Vecchio sistema eliminato per intero.
const radice = new URL('../', import.meta.url);
assert.equal(existsSync(new URL('lib/notifiche-operazioni.js', radice)), false);
assert.equal(existsSync(new URL('lib/notifiche-client-core.js', radice)), false);
for (const file of [
  'lib/push-server.js',
  'components/CampanellaNotifiche.js',
  'app/api/cliente/notifiche/route.js',
  'app/api/cliente/notifiche-rotazione/route.js',
  'app/api/coach/messaggio/route.js',
  'app/api/coach/elimina-cliente/route.js',
  'lib/auth.js',
  'lib/offline.js',
  'supabase/schema.sql',
]) {
  const sorgente = readFileSync(new URL(file, radice), 'utf8');
  assert.equal(sorgente.includes('push_subscriptions'), false, file);
  assert.equal(sorgente.includes('preferenze_notifiche'), false, file);
  assert.equal(sorgente.includes('notifiche-operazioni'), false, file);
}
const campanella = readFileSync(new URL('components/CampanellaNotifiche.js', radice), 'utf8');
// Chiave pubblica solo dal server, mai dal bundle client.
assert.equal(campanella.includes('NEXT_PUBLIC_VAPID_PUBLIC_KEY'), false);
assert.match(campanella, /attivaSubscriptionSicura/);
assert.match(campanella, /opacity: attive \? \(inCorso \? 0\.6 : 1\) : 0\.35/);
assert.match(campanella, /background: GRADIENTE_BORDEAUX, color: '#d3d3d3', border: '1px solid #d3d3d3'/);
assert.match(campanella, /nuovi messaggi del coach in chat/);
assert.equal(campanella.includes('promemoria'), false);

const migrazione = readFileSync(
  new URL('supabase/migrations-storiche/20261218_notifiche_da_zero.sql', radice), 'utf8',
);
assert.match(migrazione, /drop table if exists public\.push_subscriptions cascade/);
assert.match(migrazione, /drop table if exists public\.preferenze_notifiche cascade/);
assert.match(migrazione, /create table if not exists public\.notifiche_dispositivi/);
assert.match(migrazione, /grant select, insert, update, delete on public\.notifiche_dispositivi to authenticated/);
assert.match(migrazione, /grant select, insert, update, delete on public\.notifiche_dispositivi to service_role/);
assert.equal(/create table[^;]*promemoria/i.test(migrazione), false);

const sw = readFileSync(new URL('public/sw.js', radice), 'utf8');
assert.match(sw, /VERSIONE = 'v12'/);
assert.match(sw, /addEventListener\('push'/);
assert.match(sw, /showNotification/);
assert.match(sw, /addEventListener\('pushsubscriptionchange'/);
assert.match(sw, /notifiche-rotazione/);

console.log('test-push-consegna: ok');

// --- inviaPushCliente: una tabella, admin prima, coach ripiego ---
const { inviaPushCliente } = await import('../lib/push-server.js');
process.env.NEXT_PUBLIC_VAPID_PUBLIC_KEY = coppia.pubblica;
process.env.VAPID_PRIVATE_KEY = coppia.privata;
process.env.VAPID_SUBJECT = 'mailto:vcecora@gmail.com';

function adminFinto(righe, aggiornamenti, erroreLettura = null) {
  return {
    from(tabella) {
      assert.equal(tabella, 'notifiche_dispositivi');
      return {
        select() { return this; },
        eq() { return this; },
        not() { return this; },
        update(patch) {
          aggiornamenti.push(patch);
          const catena = { eq: () => catena, catch: () => catena };
          catena.then = (risolvi) => risolvi({ data: null, error: erroreLettura });
          return catena;
        },
        then(risolvi) {
          risolvi(erroreLettura ? { data: null, error: erroreLettura } : { data: righe, error: null });
        },
      };
    },
  };
}

// Nessun dispositivo attivo: motivo esplicito, mai silenzio.
let esito = await inviaPushCliente(adminFinto([], []), 'cliente-1', { titolo: 'x', corpo: 'y' });
assert.equal(esito.motivo, 'nessuna-subscription-attiva');

// Lettura fallita: motivo esplicito.
esito = await inviaPushCliente(
  adminFinto([], [], { code: '42501', message: 'permission denied' }),
  'cliente-1', { titolo: 'x', corpo: 'y' },
);
assert.equal(esito.motivo, 'errore-lettura-subscription');

// Endpoint malformato: cancellato, scelta conservata (attive non toccata).
const aggiornamenti = [];
esito = await inviaPushCliente(
  adminFinto([{
    cliente_id: 'cliente-1', dispositivo_id: 'disp-1',
    endpoint: 'https://evil.example.com/push', p256dh: 'x', auth: 'y',
  }], aggiornamenti),
  'cliente-1', { titolo: 'Nuovo messaggio dal coach', corpo: 'Prova' },
);
assert.equal(esito.inviate, 0);
assert.equal(esito.fallite, 1);
assert.equal(esito.motivo, 'push-service-subscription-non-valida');
assert.equal(aggiornamenti[0]?.endpoint, null);
assert.equal('attive' in (aggiornamenti[0] || {}), false);

console.log('test-push-consegna integrazione: ok');

// Lettura admin fallita (GRANT service_role): ripiega sul client
// coach invece di consegna zero. Il dispositivo malformato viene
// comunque trovato e cancellato tramite il ripiego.
const aggiornamentiRipiego = [];
esito = await inviaPushCliente(
  [
    adminFinto([], [], { code: '42501', message: 'permission denied' }),
    adminFinto([{
      cliente_id: 'cliente-1', dispositivo_id: 'disp-1',
      endpoint: 'https://evil.example.com/push', p256dh: 'x', auth: 'y',
    }], aggiornamentiRipiego),
  ],
  'cliente-1', { titolo: 'Nuovo messaggio dal coach', corpo: 'Prova' },
);
assert.equal(esito.motivo, 'push-service-subscription-non-valida');
assert.equal(aggiornamentiRipiego[0]?.endpoint, null);

// Admin assente: il solo client coach basta.
esito = await inviaPushCliente(
  [null, adminFinto([], [])],
  'cliente-1', { titolo: 'x', corpo: 'y' },
);
assert.equal(esito.motivo, 'nessuna-subscription-attiva');

// Rotta messaggio coach: push con [admin, utente], errori JSON,
// messaggio salvato mai trasformato in invio fallito da errore push.
const rottaMessaggio = readFileSync(new URL('app/api/coach/messaggio/route.js', radice), 'utf8');
assert.match(rottaMessaggio, /inviaBannerChatCoach/);
assert.match(rottaMessaggio, /clienti: \[admin, utente\]/);
assert.match(rottaMessaggio, /gestisciInvio/);
assert.equal(rottaMessaggio.includes('inserimento.error.message'), false);
const pannelloCoach = readFileSync(new URL('app/coach/page.js', radice), 'utf8');
assert.match(pannelloCoach, /riprovaServer: true/);
assert.match(pannelloCoach, /invio-in-corso/);
const migrazioneCoach = readFileSync(
  new URL('supabase/migrations-storiche/20261218_messaggio_coach_push.sql', radice), 'utf8',
);
assert.match(migrazioneCoach, /dispositivi coach legge aggiorna/);
assert.match(migrazioneCoach, /grant select, insert, update, delete on public\.messaggi to service_role/);

console.log('test-push-consegna ripiego coach: ok');
