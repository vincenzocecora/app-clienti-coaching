// Test promemoria check separato: RPC candidati v2 (quella in
// produzione, confermata), testo esatto, finestra
// 09:00-11:59 Europe/Rome (ora solare/legale, cambio anno),
// chat sempre, banner solo campanella attiva, anti-duplicati e
// retry solo banner. Nessuna rete: admin e push finti.
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import {
  analizzaTestoCorrezionePromemoriaCheck,
  analizzaTestoPromemoriaCheck,
  testoCorrezionePromemoriaCheck,
  testoPromemoriaCheck,
} from '../lib/promemoria-check-testo.js';
import {
  chiavePromemoriaCheck,
  eseguiPromemoriaCheck,
  finestraPromemoria,
} from '../lib/promemoria-check.js';

// --- Testo esatto ---
const testo = testoPromemoriaCheck({ nome: 'Mario Rossi', dataCheck: '2026-12-20', oraCheck: '10:30' });
assert.equal(
  testo,
  "Ciao Mario! Ti ricordo l'appuntamento per il check di domani 20-12-2026 | 10:30. Conferma il tuo appuntamento quì in chat. 💪🏻 Ricorda di venire a *digiuno* da almeno *1h30m*. Dammi una conferma quì in chat. ☑️",
);
assert.deepEqual(analizzaTestoPromemoriaCheck(testo), { nome: 'Mario', data: '20-12-2026', ora: '10:30', aggiunta: ' Ricorda di venire a *digiuno* da almeno *1h30m*. Dammi una conferma quì in chat. ☑️' });
assert.equal(testoPromemoriaCheck({ nome: 'mario@example.com', dataCheck: '2026-12-20', oraCheck: '10:30' }), '');
assert.equal(testoPromemoriaCheck({ nome: 'Mario', dataCheck: '2026-02-31', oraCheck: '10:30' }), '');
assert.equal(testoPromemoriaCheck({ nome: 'Mario', dataCheck: '2026-12-20', oraCheck: '25:00' }), '');
assert.equal(testoPromemoriaCheck({ nome: 'Mario', dataCheck: '2026-12-20', oraCheck: '' }), '');
assert.equal(analizzaTestoPromemoriaCheck('Ciao Mario! Ci vediamo domani 20-12-2026 | 10:30'), null);
assert.equal(chiavePromemoriaCheck('cliente-1', '2026-12-20'), 'promemoria-check:cliente-1:2026-12-20');

// --- Finestra Europe/Rome ---
// Inverno CET (UTC+1): 08:00 UTC = 09:00 Roma, check domani.
let f = finestraPromemoria(new Date('2026-12-19T08:00:00Z'));
assert.deepEqual([f.attiva, f.oggi, f.dataCheck, f.oraRoma], [true, '2026-12-19', '2026-12-20', 9]);
// Retry 10 e 11, chiusura 12:00 Roma.
assert.equal(finestraPromemoria(new Date('2026-12-19T09:00:00Z')).attiva, true);
assert.equal(finestraPromemoria(new Date('2026-12-19T10:59:00Z')).attiva, true);
assert.equal(finestraPromemoria(new Date('2026-12-19T11:00:00Z')).attiva, false);
assert.equal(finestraPromemoria(new Date('2026-12-19T07:59:00Z')).attiva, false);
// Estate CEST (UTC+2): 07:00 UTC = 09:00 Roma.
f = finestraPromemoria(new Date('2027-07-10T07:00:00Z'));
assert.deepEqual([f.attiva, f.dataCheck, f.oraRoma], [true, '2027-07-11', 9]);
// Cambio anno: 31-12 09:00 Roma -> check 01-01 anno dopo.
f = finestraPromemoria(new Date('2026-12-31T08:00:00Z'));
assert.deepEqual([f.attiva, f.oggi, f.dataCheck], [true, '2026-12-31', '2027-01-01']);

// --- Admin finto con tabelle log/messaggi e vincoli unici ---
function creaAdmin(candidati) {
  const log = [];
  const messaggi = [];
  let seq = 0;
  const admin = {
    log,
    messaggi,
    async rpc(nome, args) {
      assert.equal(nome, 'promemoria_check_candidati_v2');
      assert.equal(typeof args.data_target, 'string');
      return { data: candidati, error: null };
    },
    from(tabella) {
      const righe = tabella === 'promemoria_check_log' ? log : messaggi;
      let operazione = null;
      let payload = null;
      const filtri = [];
      const builder = {
        insert(riga) { operazione = 'insert'; payload = riga; return builder; },
        update(patch) { operazione = 'update'; payload = patch; return builder; },
        select() { if (!operazione) operazione = 'select'; return builder; },
        eq(colonna, valore) { filtri.push([colonna, valore]); return builder; },
        is(colonna, valore) { filtri.push([colonna, valore]); return builder; },
        single: async () => esegui(true),
        maybeSingle: async () => esegui(false),
        then(risolvi) { risolvi(esegui(false)); },
      };
      function esegui(singola) {
        if (operazione === 'insert') {
          const duplicato = tabella === 'promemoria_check_log'
            ? righe.some((r) => r.chiave === payload.chiave
              || (r.cliente_id === payload.cliente_id && r.data_check === payload.data_check))
            : righe.some((r) => r.chiave_idempotenza === payload.chiave_idempotenza);
          if (duplicato) return { data: null, error: { code: '23505' } };
          seq += 1;
          const riga = {
            id: `${tabella}-${seq}`,
            tentativi: 0,
            messaggio_id: null,
            push_inviata_at: null,
            created_at: new Date().toISOString(),
            updated_at: new Date().toISOString(),
            ...payload,
          };
          righe.push(riga);
          return { data: { ...riga }, error: null };
        }
        const trovate = righe.filter((r) => filtri.every(([c, v]) => r[c] === v));
        if (operazione === 'update') {
          for (const r of trovate) Object.assign(r, payload);
          return { data: trovate[0] ? { ...trovate[0] } : null, error: null };
        }
        if (singola) {
          return trovate[0]
            ? { data: { ...trovate[0] }, error: null }
            : { data: null, error: { code: 'PGRST116' } };
        }
        return { data: trovate[0] ? { ...trovate[0] } : null, error: null };
      }
      return builder;
    },
  };
  return admin;
}

const candidato = {
  cliente_id: 'cliente-1',
  nome_profilo: 'Mario Rossi',
  nome_scheda: 'Mario Rossi',
  scheda_id: 'scheda-1',
  ora_check: '10:30',
};
const alle9 = new Date('2026-12-19T08:00:00Z');
const alle10 = new Date('2026-12-19T09:00:00Z');

// Campanella attiva: chat + banner, seconda corsa nessun duplicato.
{
  const admin = creaAdmin([candidato]);
  const pushChiamate = [];
  const inviaPush = async (client, clienteId, opzioni) => {
    pushChiamate.push({ clienteId, opzioni });
    return { inviate: 1, fallite: 0, configurata: true };
  };
  let esito = await eseguiPromemoriaCheck({ admin, adesso: alle9, inviaPush });
  assert.equal(esito.risultati[0].esito, 'inviato');
  assert.equal(admin.messaggi.length, 1);
  assert.equal(admin.messaggi[0].autore, 'coach');
  assert.equal(admin.messaggi[0].letto, false);
  assert.equal(admin.messaggi[0].testo, testo);
  assert.equal(pushChiamate.length, 1);
  assert.equal(pushChiamate[0].opzioni.titolo, 'Promemoria check');
  assert.equal(pushChiamate[0].opzioni.corpo, testo);
  assert.equal(pushChiamate[0].opzioni.tag, 'promemoria-check:cliente-1:2026-12-20');

  esito = await eseguiPromemoriaCheck({ admin, adesso: alle10, inviaPush });
  assert.equal(esito.risultati[0].esito, 'gia-inviato');
  assert.equal(admin.messaggi.length, 1);
  assert.equal(pushChiamate.length, 1);
}

// Campanella disattivata alle 9: chat sempre, banner no.
// Attivata dopo: retry alle 10 solo banner, nessun secondo messaggio.
{
  const admin = creaAdmin([candidato]);
  let attiva = false;
  const inviaPush = async () => (attiva
    ? { inviate: 1, fallite: 0, configurata: true }
    : { inviate: 0, fallite: 0, configurata: true, motivo: 'nessuna-subscription-attiva' });
  let esito = await eseguiPromemoriaCheck({ admin, adesso: alle9, inviaPush });
  assert.equal(esito.risultati[0].esito, 'chat-senza-banner');
  assert.equal(admin.messaggi.length, 1);
  assert.equal(admin.log[0].push_inviata_at, null);

  attiva = true;
  esito = await eseguiPromemoriaCheck({ admin, adesso: alle10, inviaPush });
  assert.equal(esito.risultati[0].esito, 'inviato');
  assert.equal(esito.risultati[0].messaggioCreato, false);
  assert.equal(admin.messaggi.length, 1);
  assert.equal(admin.log[0].tentativi, 2);
  assert.ok(admin.log[0].push_inviata_at);
}

// Due retry paralleli sullo stesso log: reclamo atomico, un banner.
{
  const admin = creaAdmin([candidato]);
  let attiva = false;
  let chiamate = 0;
  const inviaPush = async () => {
    chiamate += 1;
    await new Promise((r) => setTimeout(r, 10));
    return attiva
      ? { inviate: 1, fallite: 0, configurata: true }
      : { inviate: 0, fallite: 0, configurata: true, motivo: 'nessuna-subscription-attiva' };
  };
  await eseguiPromemoriaCheck({ admin, adesso: alle9, inviaPush });
  attiva = true;
  const esiti = await Promise.all([
    eseguiPromemoriaCheck({ admin, adesso: alle10, inviaPush }),
    eseguiPromemoriaCheck({ admin, adesso: alle10, inviaPush }),
  ]);
  assert.equal(admin.messaggi.length, 1);
  assert.equal(chiamate, 2); // 9:00 senza banner + un solo retry parallelo
  assert.deepEqual(esiti.map((e) => e.risultati[0].esito).sort(), ['in-corso', 'inviato']);
}

// Fuori finestra: nessuna lettura candidati, nessun messaggio.
{
  const admin = creaAdmin([candidato]);
  const esito = await eseguiPromemoriaCheck({
    admin,
    adesso: new Date('2026-12-19T11:00:00Z'),
    inviaPush: async () => ({ inviate: 1, fallite: 0, configurata: true }),
  });
  assert.equal(esito.attiva, false);
  assert.equal(admin.messaggi.length, 0);
}


// --- Punto 9: cambio ora pendente / già inviato ---
const alle11 = new Date('2026-12-19T10:00:00Z');
const testoCorrezione = testoCorrezionePromemoriaCheck({ nome: 'Mario Rossi', dataCheck: '2026-12-20', oraCheck: '11:00' });
assert.equal(testoCorrezione, "Ciao Mario! ⚠️ Correzione orario: l'appuntamento per il check di domani 20-12-2026 è alle 11:00. Conferma il tuo appuntamento quì in chat. 💪🏻");
assert.deepEqual(analizzaTestoCorrezionePromemoriaCheck(testoCorrezione), { nome: 'Mario', data: '20-12-2026', ora: '11:00' });

// Pendente (chat senza banner alle 9, ora 10:30 -> 11:00): stesso
// messaggio aggiornato in chat, banner col testo nuovo, nessun doppione.
{
  const candidati = [{ ...candidato }];
  const admin = creaAdmin(candidati);
  let attiva = false;
  const corpi = [];
  const inviaPush = async (client, clienteId, opzioni) => {
    corpi.push(opzioni.corpo);
    return attiva
      ? { inviate: 1, fallite: 0, configurata: true }
      : { inviate: 0, fallite: 0, configurata: true, motivo: 'nessuna-subscription-attiva' };
  };
  let esito = await eseguiPromemoriaCheck({ admin, adesso: alle9, inviaPush });
  assert.equal(esito.risultati[0].esito, 'chat-senza-banner');
  const idMessaggio = admin.messaggi[0].id;
  candidati[0] = { ...candidato, ora_check: '11:00' };
  attiva = true;
  esito = await eseguiPromemoriaCheck({ admin, adesso: alle10, inviaPush });
  assert.equal(esito.risultati[0].esito, 'inviato');
  assert.equal(admin.messaggi.length, 1);
  assert.equal(admin.messaggi[0].id, idMessaggio);
  assert.match(admin.messaggi[0].testo, /\| 11:00\./);
  assert.match(corpi[1], /\| 11:00\./);
  assert.equal(admin.log[0].ora_check, '11:00');
}

// Già inviato (banner alle 9, ora cambia): correttivo chiaro nuovo
// messaggio+banner; corsa successiva stessa ora: nessun doppione.
{
  const candidati = [{ ...candidato }];
  const admin = creaAdmin(candidati);
  const pushChiamate = [];
  const inviaPush = async (client, clienteId, opzioni) => {
    pushChiamate.push(opzioni);
    return { inviate: 1, fallite: 0, configurata: true };
  };
  await eseguiPromemoriaCheck({ admin, adesso: alle9, inviaPush });
  candidati[0] = { ...candidato, ora_check: '11:00' };
  let esito = await eseguiPromemoriaCheck({ admin, adesso: alle10, inviaPush });
  assert.equal(esito.risultati[0].esito, 'correzione-inviata');
  assert.equal(admin.messaggi.length, 2);
  assert.equal(admin.messaggi[1].testo, testoCorrezione);
  assert.equal(pushChiamate[1].titolo, 'Correzione orario check');
  assert.equal(pushChiamate[1].corpo, testoCorrezione);
  assert.equal(admin.log[0].ora_check, '11:00');
  esito = await eseguiPromemoriaCheck({ admin, adesso: alle11, inviaPush });
  assert.equal(esito.risultati[0].esito, 'gia-inviato');
  assert.equal(admin.messaggi.length, 2);
  assert.equal(pushChiamate.length, 2);
}

// Correttivo senza banner (campanella spenta alla corsa del cambio):
// chat subito, corsa dopo riprova solo il banner, un solo correttivo.
{
  const candidati = [{ ...candidato }];
  const admin = creaAdmin(candidati);
  let attiva = true;
  let tentativiCorrezione = 0;
  const inviaPush = async (client, clienteId, opzioni) => {
    if (opzioni.titolo === 'Correzione orario check') tentativiCorrezione += 1;
    return attiva
      ? { inviate: 1, fallite: 0, configurata: true }
      : { inviate: 0, fallite: 0, configurata: true, motivo: 'nessuna-subscription-attiva' };
  };
  await eseguiPromemoriaCheck({ admin, adesso: alle9, inviaPush });
  candidati[0] = { ...candidato, ora_check: '11:00' };
  attiva = false;
  let esito = await eseguiPromemoriaCheck({ admin, adesso: alle10, inviaPush });
  assert.equal(esito.risultati[0].esito, 'correzione-chat-senza-banner');
  assert.equal(admin.messaggi.length, 2);
  assert.equal(admin.log[0].ora_check, '10:30'); // fino a consegna banner
  attiva = true;
  esito = await eseguiPromemoriaCheck({ admin, adesso: alle11, inviaPush });
  assert.equal(esito.risultati[0].esito, 'correzione-inviata');
  assert.equal(esito.risultati[0].messaggioCreato, false);
  assert.equal(admin.messaggi.length, 2);
  assert.equal(tentativiCorrezione, 2);
  assert.equal(admin.log[0].ora_check, '11:00');
}

// --- Integrazione separata: campanella intatta, chat evidenzia ---
const radice = new URL('../', import.meta.url);
const campanella = readFileSync(new URL('components/CampanellaNotifiche.js', radice), 'utf8');
assert.equal(campanella.includes('promemoria'), false);
const componente = readFileSync(new URL('components/TestoMessaggioChat.js', radice), 'utf8');
assert.match(componente, /#4d0000/);
assert.match(componente, /fontWeight: 800/);
assert.equal(componente.includes('<a'), false);
for (const file of ['app/cliente/page.js', 'app/coach/page.js']) {
  assert.match(readFileSync(new URL(file, radice), 'utf8'), /ChatUnica/);
}
assert.match(readFileSync(new URL('components/ChatUnica.js', radice), 'utf8'), /TestoMessaggioChat/);
const layout = readFileSync(new URL('app/layout.js', radice), 'utf8');
assert.match(layout, /format-detection.*date=no/);
const vercel = JSON.parse(readFileSync(new URL('vercel.json', radice), 'utf8'));
assert.deepEqual(vercel.crons, [
  { path: '/api/cron/promemoria-check', schedule: '0 * * * *' },
  { path: '/api/cron/promemoria-peso', schedule: '*/15 * * * *' },
  { path: '/api/cron/notifica-coach-check-20', schedule: '* * * * *' },
  { path: '/api/cron/pulizia-frammenti-eliminati', schedule: '0 3 1 */2 *' },
  { path: '/api/cron/notifica-timer-allenamento', schedule: '* * * * *' },
]);
const rotta = readFileSync(new URL('app/api/cron/promemoria-check/route.js', radice), 'utf8');
assert.match(rotta, /CRON_SECRET/);
assert.match(rotta, /inviaPushCliente/);
const migrazione = readFileSync(
  new URL('supabase/migrations-storiche/20261218_promemoria_check_separato.sql', radice), 'utf8',
);
assert.match(migrazione, /create table if not exists public\.promemoria_check_log/);
assert.match(migrazione, /unique \(cliente_id, data_check\)/);
assert.match(migrazione, /grant select, insert, update, delete on public\.promemoria_check_log to service_role/);
assert.match(migrazione, /revoke all on public\.promemoria_check_log from public, anon, authenticated/);
assert.match(migrazione, /promemoria_check_candidati/);
assert.match(migrazione, /p\.stato = 'approved'/);
assert.equal(/(create|alter|drop) table[^;]*notifiche_dispositivi/i.test(migrazione), false);

// Stessa fonte/precedenza promemoria cliente e avviso coach 20:
// scheda completa prima, calendario solo senza check completo in
// scheda; percorsi separati, vecchia RPC v1 rimossa.
const migrazioneSync = readFileSync(
  new URL('../supabase/migrations-storiche/20261221_sync_check_editor_calendario.sql', import.meta.url),
  'utf8',
);
assert.ok(migrazioneSync.includes('drop function if exists public.promemoria_check_candidati(date);'));
assert.match(migrazioneSync, /da_scheda as \([\s\S]*?0 as priorita/);
assert.match(migrazioneSync, /da_calendario as \([\s\S]*?1 as priorita/);
assert.ok(migrazioneSync.includes("and not ("), 'calendario soppresso con check completo in scheda');
assert.ok(migrazioneSync.includes('create or replace function public.notifica_coach_check_20_candidati'));
assert.equal((migrazioneSync.match(/u\.ora_scheda ~ '\^\(\[01\]\?\[0-9\]\|2\[0-3\]\):\[0-5\]\[0-9\]\(\:\[0-5\]\[0-9\]\)\?\$'/g) || []).length, 3, 'coach20: scheda governa solo con orario valido');
assert.ok(migrazioneSync.includes('grant execute on function public.promemoria_check_candidati_v2(date) to service_role;'));
assert.ok(migrazioneSync.includes('grant execute on function public.notifica_coach_check_20_candidati(date, date)'));

console.log('test-promemoria-check: ok');
