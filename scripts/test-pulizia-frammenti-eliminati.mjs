// Pulizia bimestrale frammenti eliminati definitivamente:
// cron ogni 2 mesi, RPC solo orfani provabili, mai Cestino/clienti
// attivi/nomi manuali, Auth solo con registrazione definitiva e
// profilo assente.
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { eseguiPuliziaFrammentiEliminati } from '../lib/pulizia-frammenti-eliminati.js';

const leggi = (percorso) => readFileSync(
  new URL(`../${percorso}`, import.meta.url),
  'utf8',
);

// --- Comportamento Auth con admin finto ---
const profili = new Map([
  ['attivo', { id: 'attivo' }],
  ['cestinato', { id: 'cestinato' }],
]);
const registrazioni = [
  { cliente_id: 'attivo' },
  { cliente_id: 'cestinato' },
  { cliente_id: 'eliminato' },
  { cliente_id: 'auth-gia-assente' },
  { cliente_id: 'auth-errore' },
];
const authEliminati = [];
const registrazioniRimosse = [];

function query(tabella) {
  const q = {
    tabella,
    filtroId: null,
    select() { return q; },
    order() { return q; },
    limit() {
      return Promise.resolve({ data: registrazioni, error: null });
    },
    eq(_colonna, valore) {
      q.filtroId = valore;
      if (tabella === 'eliminazioni_definitive_clienti') {
        registrazioniRimosse.push(valore);
        return Promise.resolve({ error: null });
      }
      return q;
    },
    maybeSingle() {
      return Promise.resolve({
        data: profili.get(q.filtroId) || null,
        error: null,
      });
    },
    delete() { return q; },
  };
  return q;
}

const admin = {
  async rpc(nome) {
    assert.equal(nome, 'pulizia_frammenti_eliminati');
    return { data: { schede: 2, totale: 2 }, error: null };
  },
  from(tabella) { return query(tabella); },
  auth: {
    admin: {
      async deleteUser(id) {
        authEliminati.push(id);
        if (id === 'auth-gia-assente') {
          return { error: { message: 'User not found' } };
        }
        if (id === 'auth-errore') {
          return { error: { message: 'Errore temporaneo' } };
        }
        return { error: null };
      },
    },
  },
};

const esito = await eseguiPuliziaFrammentiEliminati({ admin });
assert.equal(esito.ok, false, 'errore Auth segnalato');
assert.deepEqual(esito.conteggi, { schede: 2, totale: 2 });
assert.equal(esito.profiliPresenti, 2, 'attivo e cestinato mai toccati');
assert.equal(esito.authEliminati, 1);
assert.equal(esito.authGiaAssenti, 1);
assert.equal(esito.erroriAuth, 1);
assert.deepEqual(
  authEliminati,
  ['eliminato', 'auth-gia-assente', 'auth-errore'],
  'Auth solo per profili assenti registrati',
);
assert.deepEqual(
  registrazioniRimosse,
  ['eliminato', 'auth-gia-assente'],
  'registrazione conservata se profilo presente o errore Auth',
);

// --- Cron, rotta, eliminazione definitiva, SQL ---
const vercel = JSON.parse(leggi('vercel.json'));
assert.ok(
  vercel.crons.some((c) => (
    c.path === '/api/cron/pulizia-frammenti-eliminati'
    && c.schedule === '0 3 1 */2 *'
  )),
  'cron ogni 2 mesi',
);

const rotta = leggi('app/api/cron/pulizia-frammenti-eliminati/route.js');
assert.match(rotta, /cronAutorizzato, segretoCronConfigurato \} from '..\/..\/..\/..\/lib\/api-auth'/);
const apiAuth = leggi('lib/api-auth.js');
assert.match(apiAuth, /CRON_SECRET/);
assert.match(apiAuth, /timingSafeEqual/);
assert.match(rotta, /eseguiPuliziaFrammentiEliminati/);

const eliminaCliente = leggi('app/api/coach/elimina-cliente/route.js');
assert.match(
  eliminaCliente,
  /from\('eliminazioni_definitive_clienti'\)[\s\S]*\.upsert\(\{ cliente_id: userId \}/,
  'eliminazione definitiva registrata per Auth residuo',
);
assert.match(
  eliminaCliente,
  /from\('appuntamenti_calendario_coach'\)\.delete\(\)\.eq\('cliente_id', userId\)/,
  'calendario cliente eliminato non resta frammento',
);
assert.match(
  eliminaCliente,
  /from\('notifica_coach_check_20_log'\)\.delete\(\)\.eq\('cliente_id', userId\)/,
  'log coach cliente eliminato non resta frammento',
);

const migrazione = leggi(
  'supabase/migrations-storiche/20261221_pulizia_frammenti_eliminati.sql',
);
assert.match(migrazione, /create table if not exists public\.eliminazioni_definitive_clienti/);
assert.match(migrazione, /create or replace function public\.pulizia_frammenti_eliminati\(\)/);
assert.match(migrazione, /pg_advisory_xact_lock/);
assert.doesNotMatch(
  migrazione,
  /delete from public\.profiles/i,
  'mai eliminare profili attivi o nel Cestino',
);
assert.match(
  migrazione,
  /delete from public\.schede s[\s\S]*coalesce\(s\.dati ->> 'cestinata', 'false'\) <> 'true'/,
  'schede cestinate sempre conservate',
);
assert.match(
  migrazione,
  /a\.cliente_id is null and a\.nome_calendario is null/,
  'nomi manuali calendario conservati',
);
assert.match(
  migrazione,
  /delete from public\.notifica_coach_check_20_log l[\s\S]*l\.cliente_id is not null/,
  'log coach nome manuale conservato',
);
assert.match(
  migrazione,
  /foreign key \(cliente_id\) references public\.profiles\(id\)[\s\S]*on delete cascade/,
  'calendario/log coach in cascade col profilo eliminato',
);
assert.match(
  migrazione,
  /revoke all on function public\.pulizia_frammenti_eliminati\(\)[\s\S]*from public, anon, authenticated/,
);
assert.match(
  migrazione,
  /grant execute on function public\.pulizia_frammenti_eliminati\(\)[\s\S]*to service_role/,
);
assert.match(
  migrazione,
  /grant select, insert, update, delete[\s\S]*on public\.eliminazioni_definitive_clienti to service_role/,
);

const schema = leggi('supabase/schema.sql');
assert.match(schema, /create table if not exists public\.eliminazioni_definitive_clienti/);
assert.doesNotMatch(
  schema,
  /appuntamenti_calendario_coach[\s\S]{0,300}on delete set null/,
  'schema calendario senza frammento set null',
);

console.log('test-pulizia-frammenti-eliminati: ok');
