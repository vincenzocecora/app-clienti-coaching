// Test notifica coach 20 minuti prima del check separata:
// finestra Europe/Rome, nome/orario nel banner, anti-duplicati,
// retry fino al check, nomi manuali, migrazione/cron separati.
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import {
  MINUTI_PRIMA_CHECK,
  chiaveNotificaCoachCheck20,
  contenutoNotificaCoachCheck20,
  eseguiNotificaCoachCheck20,
  finestraNotificaCoachCheck20,
  istanteCheckRoma,
  minutiAlCheck,
} from '../lib/notifica-coach-check-20.js';

assert.equal(MINUTI_PRIMA_CHECK, 20);

// Contenuto: nome e orario del check.
assert.deepEqual(
  contenutoNotificaCoachCheck20({ nome: '  Mario   Rossi ', ora_check: '18:00' }),
  { titolo: 'VINCENZO CECORA APP COACHING', corpo: 'Mario Rossi · 18:00 · check' },
);
assert.equal(
  chiaveNotificaCoachCheck20({
    soggetto_chiave: 'cliente:abc', data_check: '2026-12-19', ora_check: '18:00',
  }),
  'notifica-coach-check-20:cliente:abc:2026-12-19:18:00',
);

// Ora solare e legale: 17:40 Europe/Rome = 20 minuti prima delle
// 18:00 in entrambe le stagioni.
for (const [adesso, data] of [
  [new Date('2026-12-19T16:40:00Z'), '2026-12-19'], // Roma 17:40
  [new Date('2026-07-19T15:40:00Z'), '2026-07-19'], // Roma 17:40
]) {
  assert.equal(minutiAlCheck({ data_check: data, ora_check: '18:00' }, adesso), 20);
  assert.equal(istanteCheckRoma(data, '18:00').getTime() - adesso.getTime(), 20 * 60000);
}
// Check dopo mezzanotte: finestra a cavallo di due date.
assert.deepEqual(
  finestraNotificaCoachCheck20(new Date('2026-12-19T22:50:00Z')), // Roma 23:50
  { dataInizio: '2026-12-19', dataFine: '2026-12-20', oraRoma: 23, minutoRoma: 50 },
);
assert.equal(
  minutiAlCheck(
    { data_check: '2026-12-20', ora_check: '00:10' },
    new Date('2026-12-19T22:50:00Z'),
  ),
  20,
);
assert.equal(istanteCheckRoma('2026-02-31', '18:00'), null);
assert.equal(minutiAlCheck({ data_check: '2026-12-19', ora_check: '25:00' }), null);

// --- Admin finto: RPC candidati, profili coach, log dedicato ---
function creaAdmin(candidati) {
  const log = [];
  const chiamateRpc = [];
  let prossimoId = 1;

  class Query {
    constructor(tabella) {
      this.tabella = tabella;
      this.operazione = 'select';
      this.filtri = [];
      this.patch = null;
      this.riga = null;
    }
    select() { return this; }
    insert(riga) { this.operazione = 'insert'; this.riga = riga; return this; }
    update(patch) { this.operazione = 'update'; this.patch = patch; return this; }
    eq(colonna, valore) { this.filtri.push([colonna, valore]); return this; }
    is(colonna, valore) { this.filtri.push([colonna, valore]); return this; }
    corrisponde(riga) {
      return this.filtri.every(([colonna, valore]) => (riga[colonna] ?? null) === valore);
    }
    esegui() {
      if (this.tabella === 'profiles') return { data: [{ id: 'coach-1' }], error: null };
      if (this.operazione === 'insert') {
        const duplicato = log.some((r) => r.chiave === this.riga.chiave
          || (r.soggetto_chiave === this.riga.soggetto_chiave
            && r.data_check === this.riga.data_check
            && r.ora_check === this.riga.ora_check));
        if (duplicato) return { data: null, error: { code: '23505' } };
        const riga = {
          id: `log-${prossimoId++}`,
          tentativi: 0,
          push_esito: null,
          push_inviata_at: null,
          created_at: '2026-12-19T16:40:00.000Z',
          updated_at: '2026-12-19T16:40:00.000Z',
          ...this.riga,
        };
        log.push(riga);
        return { data: riga, error: null };
      }
      if (this.operazione === 'update') {
        const riga = log.find((r) => this.corrisponde(r));
        if (!riga) return { data: null, error: null };
        Object.assign(riga, this.patch);
        return { data: riga, error: null };
      }
      const riga = log.find((r) => this.corrisponde(r));
      return { data: riga || null, error: null };
    }
    async single() { return this.esegui(); }
    async maybeSingle() { return this.esegui(); }
    then(risolvi, rifiuta) {
      return Promise.resolve(this.esegui()).then(risolvi, rifiuta);
    }
  }

  return {
    log,
    chiamateRpc,
    from(tabella) { return new Query(tabella); },
    async rpc(nome, argomenti) {
      chiamateRpc.push({ nome, argomenti });
      assert.equal(nome, 'notifica_coach_check_20_candidati');
      return { data: candidati, error: null };
    },
  };
}

const candidato = {
  soggetto_chiave: 'cliente:cliente-1',
  cliente_id: 'cliente-1',
  nome: 'Mario Rossi',
  data_check: '2026-12-19',
  ora_check: '18:00',
  fonte: 'scheda',
};
const adesso20 = new Date('2026-12-19T16:40:00Z'); // Roma 17:40

// Consegna a 20 minuti: titolo esatto, corpo nome/orario/check, /coach.
{
  const admin = creaAdmin([candidato]);
  const push = [];
  const inviaPush = async (client, coachId, opzioni) => {
    push.push({ coachId, opzioni });
    return { inviate: 1, fallite: 0, configurata: true };
  };
  const esito = await eseguiNotificaCoachCheck20({ admin, adesso: adesso20, inviaPush });
  assert.equal(esito.ok, true);
  assert.equal(esito.candidati, 1);
  assert.equal(esito.risultati[0].esito, 'inviato');
  assert.deepEqual(admin.chiamateRpc[0].argomenti, {
    data_inizio: '2026-12-19', data_fine: '2026-12-20',
  });
  assert.equal(push.length, 1);
  assert.equal(push[0].coachId, 'coach-1');
  assert.equal(push[0].opzioni.titolo, 'VINCENZO CECORA APP COACHING');
  assert.equal(push[0].opzioni.titoloEsatto, true);
  assert.equal(push[0].opzioni.corpo, 'Mario Rossi · 18:00 · check');
  assert.equal(push[0].opzioni.url, '/coach');
  assert.equal(push[0].opzioni.tag, 'notifica-coach-check-20:cliente:cliente-1:2026-12-19:18:00');
  assert.equal(admin.log.length, 1);
  assert.equal(admin.log[0].tentativi, 1);
  assert.ok(admin.log[0].push_inviata_at);

  // Corsa successiva: nessun duplicato.
  const secondo = await eseguiNotificaCoachCheck20({
    admin,
    adesso: new Date('2026-12-19T16:41:00Z'),
    inviaPush,
  });
  assert.equal(secondo.risultati[0].esito, 'gia-inviato');
  assert.equal(push.length, 1);
}

// Campanella spenta: retry al minuto dopo, consegna se attivata.
{
  const admin = creaAdmin([candidato]);
  let tentativiPush = 0;
  const inviaPush = async () => {
    tentativiPush += 1;
    return tentativiPush === 1
      ? { inviate: 0, fallite: 0, configurata: true, motivo: 'nessuna-subscription-attiva' }
      : { inviate: 1, fallite: 0, configurata: true };
  };
  const primo = await eseguiNotificaCoachCheck20({ admin, adesso: adesso20, inviaPush });
  assert.equal(primo.risultati[0].esito, 'non-consegnato');
  const secondo = await eseguiNotificaCoachCheck20({
    admin,
    adesso: new Date('2026-12-19T16:41:00Z'),
    inviaPush,
  });
  assert.equal(secondo.risultati[0].esito, 'inviato');
  assert.equal(tentativiPush, 2);
  assert.equal(admin.log[0].tentativi, 2);
}

// Inserito quando mancano già 19 minuti o meno: nessun primo
// invio in ritardo e nessun claim (17:41, 17:50 e 17:59 Roma
// per check 18:00). Il retry sopra resta possibile solo perché
// il log del tentativo delle 17:40 esiste già.
for (const adesso of [
  new Date('2026-12-19T16:41:00Z'),
  new Date('2026-12-19T16:50:00Z'),
  new Date('2026-12-19T16:59:00Z'),
]) {
  const admin = creaAdmin([candidato]);
  let push = 0;
  const esito = await eseguiNotificaCoachCheck20({
    admin,
    adesso,
    inviaPush: async () => { push += 1; return { inviate: 1, fallite: 0, configurata: true }; },
  });
  assert.equal(esito.candidati, 1);
  assert.equal(esito.risultati[0].esito, 'inserito-meno-20');
  assert.equal(push, 0);
  assert.equal(admin.log.length, 0);
}

// Fuori finestra: 21 minuti prima e check già iniziato = niente.
for (const adesso of [new Date('2026-12-19T16:39:00Z'), new Date('2026-12-19T17:00:00Z')]) {
  const admin = creaAdmin([candidato]);
  let push = 0;
  const esito = await eseguiNotificaCoachCheck20({
    admin,
    adesso,
    inviaPush: async () => { push += 1; return { inviate: 1 }; },
  });
  assert.equal(esito.candidati, 0);
  assert.equal(push, 0);
  assert.equal(admin.log.length, 0);
}

// Nome manuale solo-calendario: stesso avviso, cliente_id nullo.
{
  const manuale = {
    soggetto_chiave: 'manuale:appuntamento-1',
    cliente_id: null,
    nome: 'Luca Verdi',
    data_check: '2026-12-19',
    ora_check: '18:00',
    fonte: 'manuale',
  };
  const admin = creaAdmin([manuale]);
  const titoli = [];
  const esito = await eseguiNotificaCoachCheck20({
    admin,
    adesso: adesso20,
    inviaPush: async (client, coachId, opzioni) => {
      titoli.push(opzioni.titolo);
      return { inviate: 1, fallite: 0, configurata: true };
    },
  });
  assert.equal(esito.risultati[0].esito, 'inviato');
  assert.deepEqual(titoli, ['VINCENZO CECORA APP COACHING']);
  assert.equal(admin.log[0].cliente_id, null);
}

// --- Integrazione separata: cron, rotta, migrazione, docs ---
const radice = new URL('../', import.meta.url);
const leggi = (file) => readFileSync(new URL(file, radice), 'utf8');

const vercel = JSON.parse(leggi('vercel.json'));
assert.deepEqual(vercel.crons, [
  { path: '/api/cron/promemoria-check', schedule: '0 * * * *' },
  { path: '/api/cron/promemoria-peso', schedule: '*/15 * * * *' },
  { path: '/api/cron/notifica-coach-check-20', schedule: '* * * * *' },
]);
const rotta = leggi('app/api/cron/notifica-coach-check-20/route.js');
assert.match(rotta, /CRON_SECRET/);
assert.match(rotta, /inviaPushAccount/);
assert.match(rotta, /eseguiNotificaCoachCheck20/);
assert.equal(rotta.includes('messaggi'), false);

const lib = leggi('lib/notifica-coach-check-20.js');
assert.equal(lib.includes("from('messaggi')"), false);
assert.equal(lib.includes('notifiche_dispositivi'), false);
assert.match(lib, /titolo: 'VINCENZO CECORA APP COACHING'/);
assert.match(lib, /corpo: `\$\{nome\} · \$\{ora\} · check`/);
assert.match(lib, /titoloEsatto: true/);
assert.match(lib, /inserito-meno-20/);
assert.equal(lib.includes('Check tra 20 minuti —'), false);
assert.equal(lib.includes('Orario check:'), false);

const migrazione = leggi('supabase/migrations/20261219_notifica_coach_check_20_separata.sql');
assert.match(migrazione, /create table if not exists public\.notifica_coach_check_20_log/);
assert.match(migrazione, /unique \(soggetto_chiave, data_check, ora_check\)/);
assert.match(migrazione, /alter table public\.notifica_coach_check_20_log enable row level security/);
assert.match(migrazione, /revoke all on public\.notifica_coach_check_20_log from public, anon, authenticated/);
assert.match(migrazione, /grant select, insert, update, delete on public\.notifica_coach_check_20_log to service_role/);
assert.match(migrazione, /grant select on public\.appuntamenti_calendario_coach to service_role/);
assert.match(migrazione, /notifica_coach_check_20_candidati/);
assert.match(migrazione, /appuntamenti_calendario_coach/);
assert.match(migrazione, /not like 'trashed%'/);
assert.match(migrazione, /grant execute on function public\.notifica_coach_check_20_candidati\(date, date\)/);
assert.equal(/(create|alter|drop) table[^;]*(notifiche_dispositivi|messaggi|promemoria_check_log|promemoria_peso_log)/i.test(migrazione), false);

const schema = leggi('supabase/schema.sql');
assert.match(schema, /20261219_notifica_coach_check_20_separata\.sql/);
assert.match(schema, /create table if not exists public\.notifica_coach_check_20_log/);
assert.match(leggi('app/privacy/page.js'), /check è tra 20 minuti/);
const pushServer = leggi('lib/push-server.js');
assert.match(pushServer, /titoloEsatto \? String\(titolo \|\| ''\)\.trim\(\) : titoloPush\(titolo\)/);
// Solo push: il flag titoloEsatto viaggia nel payload solo per
// questa notifica, così il service worker mostra il titolo esatto
// sullo schermo/barra notifiche invece di "Nuovo avviso"; le altre
// push non portano il flag e restano invariate.
assert.match(pushServer, /\.\.\.\(titoloEsatto \? \{ titoloEsatto: true \} : \{\}\)/);
const serviceWorker = leggi('public/sw.js');
assert.match(serviceWorker, /dati\.titoloEsatto === true && titoloGrezzo/);
assert.match(serviceWorker, /showNotification\(titolo/);
assert.match(serviceWorker, /silent: false/);
assert.match(lib, /SOLO una notifica push/);
assert.match(lib, /nessun avviso dentro l'app/);
assert.match(leggi('docs/notifica-coach-check-20.md'), /Rimozione completa/);
assert.match(leggi('docs/notifica-coach-check-20.md'), /VINCENZO CECORA APP COACHING/);
assert.match(leggi('docs/notifica-coach-check-20.md'), /nessun avviso in ritardo/);
assert.match(leggi('docs/notifica-coach-check-20.md'), /Solo \*\*notifica push\*\*/);
assert.match(leggi('docs/notifica-coach-check-20.md'), /nessun avviso dentro l'app/);

console.log('test-notifica-coach-check-20: ok');
