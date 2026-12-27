// Test promemoria peso separato: testo esatto, finestra solo
// nell'ora scelta 06/14/20 Europe/Rome (ora solare/legale, giorni
// settimana), chat sempre, banner solo campanella attiva,
// anti-duplicati e retry solo banner nella stessa ora, tendina
// bilancia come anteprima approvata. Nessuna rete: admin/push finti.
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import {
  GIORNI_PROMEMORIA_PESO,
  ORARI_PROMEMORIA_PESO,
  TESTO_PROMEMORIA_PESO,
  analizzaTestoPromemoriaPeso,
  formattaOraPromemoriaPeso,
  nomeGiornoPromemoriaPeso,
} from '../lib/promemoria-peso-testo.js';
import {
  chiavePromemoriaPeso,
  eseguiPromemoriaPeso,
  finestraPromemoriaPeso,
} from '../lib/promemoria-peso.js';

// --- Testo esatto e costanti ---
assert.equal(TESTO_PROMEMORIA_PESO, 'Ricordati di inviarmi il PESO nella sezione ANDAMENTO PESO ⚖️');
assert.deepEqual(analizzaTestoPromemoriaPeso(TESTO_PROMEMORIA_PESO), { testo: TESTO_PROMEMORIA_PESO });
assert.equal(analizzaTestoPromemoriaPeso('Ricordati di inviarmi il peso ⚖️'), null);
assert.deepEqual(ORARI_PROMEMORIA_PESO, ['06:00', '14:00', '20:00']);
assert.deepEqual(GIORNI_PROMEMORIA_PESO.map((g) => g.nome),
  ['Lunedì', 'Martedì', 'Mercoledì', 'Giovedì', 'Venerdì', 'Sabato', 'Domenica']);
assert.equal(nomeGiornoPromemoriaPeso(1), 'Lunedì');
assert.equal(nomeGiornoPromemoriaPeso(7), 'Domenica');
assert.equal(formattaOraPromemoriaPeso('06:00'), '6:00');
assert.equal(formattaOraPromemoriaPeso('14:00'), '14:00');
assert.equal(chiavePromemoriaPeso('cliente-1', '2026-12-21', '14:00'),
  'promemoria-peso:cliente-1:2026-12-21:14:00');

// --- Finestra Europe/Rome: solo l'ora scelta ---
// Lunedì 2026-12-21 inverno CET (UTC+1): 13:00 UTC = 14:00 Roma.
let f = finestraPromemoriaPeso(new Date('2026-12-21T13:00:00Z'));
assert.deepEqual([f.attiva, f.data, f.giorno, f.ora], [true, '2026-12-21', 1, '14:00']);
// Retry nella stessa ora, chiusura alle 15:00 Roma.
assert.equal(finestraPromemoriaPeso(new Date('2026-12-21T13:45:00Z')).attiva, true);
assert.equal(finestraPromemoriaPeso(new Date('2026-12-21T14:00:00Z')).attiva, false);
assert.equal(finestraPromemoriaPeso(new Date('2026-12-21T12:59:00Z')).attiva, false);
// 06:00 e 20:00 Roma dello stesso lunedì.
f = finestraPromemoriaPeso(new Date('2026-12-21T05:00:00Z'));
assert.deepEqual([f.attiva, f.giorno, f.ora], [true, 1, '06:00']);
f = finestraPromemoriaPeso(new Date('2026-12-21T19:00:00Z'));
assert.deepEqual([f.attiva, f.giorno, f.ora], [true, 1, '20:00']);
// Domenica 2026-12-20 20:00 Roma = giorno 7.
f = finestraPromemoriaPeso(new Date('2026-12-20T19:00:00Z'));
assert.deepEqual([f.attiva, f.data, f.giorno, f.ora], [true, '2026-12-20', 7, '20:00']);
// Estate CEST (UTC+2): lunedì 2027-07-12 12:00 UTC = 14:00 Roma.
f = finestraPromemoriaPeso(new Date('2027-07-12T12:00:00Z'));
assert.deepEqual([f.attiva, f.data, f.giorno, f.ora], [true, '2027-07-12', 1, '14:00']);

// --- Admin finto con tabelle log/messaggi e vincoli unici ---
function creaAdmin(candidati) {
  const log = [];
  const messaggi = [];
  let seq = 0;
  const admin = {
    log,
    messaggi,
    async rpc(nome, args) {
      assert.equal(nome, 'promemoria_peso_candidati');
      assert.equal(args.giorno_target, 1);
      assert.equal(args.ora_target, '14:00');
      return { data: candidati, error: null };
    },
    from(tabella) {
      const righe = tabella === 'promemoria_peso_log' ? log : messaggi;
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
          const duplicato = tabella === 'promemoria_peso_log'
            ? righe.some((r) => r.chiave === payload.chiave
              || (r.cliente_id === payload.cliente_id
                && r.data_invito === payload.data_invito && r.ora === payload.ora))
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

const candidato = { cliente_id: 'cliente-1', giorno: 1, ora: '14:00' };
const alle14 = new Date('2026-12-21T13:00:00Z');
const alle1415 = new Date('2026-12-21T13:15:00Z');

// Campanella attiva: chat + banner, seconda corsa nessun duplicato.
{
  const admin = creaAdmin([candidato]);
  const pushChiamate = [];
  const inviaPush = async (client, clienteId, opzioni) => {
    pushChiamate.push({ clienteId, opzioni });
    return { inviate: 1, fallite: 0, configurata: true };
  };
  let esito = await eseguiPromemoriaPeso({ admin, adesso: alle14, inviaPush });
  assert.equal(esito.risultati[0].esito, 'inviato');
  assert.equal(admin.messaggi.length, 1);
  assert.equal(admin.messaggi[0].autore, 'coach');
  assert.equal(admin.messaggi[0].letto, false);
  assert.equal(admin.messaggi[0].testo, TESTO_PROMEMORIA_PESO);
  assert.equal(pushChiamate.length, 1);
  assert.equal(pushChiamate[0].opzioni.titolo, 'Promemoria peso');
  assert.equal(pushChiamate[0].opzioni.corpo, TESTO_PROMEMORIA_PESO);
  assert.equal(pushChiamate[0].opzioni.tag, 'promemoria-peso:cliente-1:2026-12-21:14:00');

  esito = await eseguiPromemoriaPeso({ admin, adesso: alle1415, inviaPush });
  assert.equal(esito.risultati[0].esito, 'gia-inviato');
  assert.equal(admin.messaggi.length, 1);
  assert.equal(pushChiamate.length, 1);
}

// Campanella disattivata alle 14:00: chat sempre, banner no.
// Attivata dopo: retry alle 14:15 solo banner, nessun 2° messaggio.
{
  const admin = creaAdmin([candidato]);
  let attiva = false;
  const inviaPush = async () => (attiva
    ? { inviate: 1, fallite: 0, configurata: true }
    : { inviate: 0, fallite: 0, configurata: true, motivo: 'nessuna-subscription-attiva' });
  let esito = await eseguiPromemoriaPeso({ admin, adesso: alle14, inviaPush });
  assert.equal(esito.risultati[0].esito, 'chat-senza-banner');
  assert.equal(admin.messaggi.length, 1);
  assert.equal(admin.log[0].push_inviata_at, null);

  attiva = true;
  esito = await eseguiPromemoriaPeso({ admin, adesso: alle1415, inviaPush });
  assert.equal(esito.risultati[0].esito, 'inviato');
  assert.equal(esito.risultati[0].messaggioCreato, false);
  assert.equal(admin.messaggi.length, 1);
  assert.equal(admin.log[0].tentativi, 2);
  assert.ok(admin.log[0].push_inviata_at);
}

// Messaggio eliminato dal coach: non ricreato, nessun banner.
{
  const admin = creaAdmin([candidato]);
  const inviaPush = async () => ({ inviate: 0, fallite: 0, configurata: true, motivo: 'nessuna-subscription-attiva' });
  await eseguiPromemoriaPeso({ admin, adesso: alle14, inviaPush });
  admin.messaggi.length = 0;
  const esito = await eseguiPromemoriaPeso({ admin, adesso: alle1415, inviaPush });
  assert.equal(esito.risultati[0].esito, 'messaggio-eliminato');
  assert.equal(admin.messaggi.length, 0);
}

// Fuori dall'ora scelta: nessuna lettura candidati, nessun messaggio.
{
  const admin = creaAdmin([candidato]);
  const esito = await eseguiPromemoriaPeso({
    admin,
    adesso: new Date('2026-12-21T14:00:00Z'), // 15:00 Roma
    inviaPush: async () => ({ inviate: 1, fallite: 0, configurata: true }),
  });
  assert.equal(esito.attiva, false);
  assert.equal(admin.messaggi.length, 0);
}

// --- Integrazione separata: campanella/check intatti, UI approvata ---
const radice = new URL('../', import.meta.url);
const leggi = (file) => readFileSync(new URL(file, radice), 'utf8');
const campanella = leggi('components/CampanellaNotifiche.js');
assert.equal(campanella.includes('promemoria'), false);
const componenteChat = leggi('components/TestoMessaggioChat.js');
assert.match(componenteChat, /analizzaTestoPromemoriaPeso/);
assert.match(componenteChat, />PESO</);
assert.match(componenteChat, />ANDAMENTO PESO</);
assert.match(componenteChat, /#4d0000/);
assert.match(componenteChat, /fontWeight: 800/);
assert.equal(componenteChat.includes('<a'), false);

const tendina = leggi('components/PromemoriaPesoCoach.js');
assert.match(tendina, /Promemoria peso/);
assert.match(tendina, /settimanale/);
assert.match(tendina, /GIORNI_PROMEMORIA_PESO\.map/);
assert.match(tendina, /ORARI_PROMEMORIA_PESO\.map/);
assert.match(tendina, /Seleziona cliente attivo/);
assert.equal(tendina.includes('Clienti attivi'), false);
assert.equal(tendina.includes('Messaggio inviato al cliente'), false);
assert.match(tendina, /<ConfermaEliminaRiga/);
assert.equal(tendina.includes('<PopupSulPosto'), false);
assert.match(tendina, /CHIAVE_VISTA_PROMEMORIA_PESO/);
assert.match(leggi('lib/promemoria-peso-testo.js'), /export const CHIAVE_VISTA_PROMEMORIA_PESO = 'promemoria-peso-vista';/);
assert.match(tendina, /stato === 'approved'/);

const coach = leggi('app/coach/page.js');
assert.match(coach, /PromemoriaPesoCoach/);
assert.match(coach, /aria-label="Promemoria peso"/);
assert.match(coach, /aria-expanded=\{promemoriaPesoAperto\}/);
assert.match(coach, /promemoriaPesoAperto \? \{ background: '#fff', color: '#4d0000', border: '1px solid #4d0000' \}/);
assert.match(coach, /promemoria-peso-aperto/);
assert.match(coach, /from\('promemoria_peso_clienti'\)/);
assert.match(coach, /promemoriaPeso: promemoriaPesoData/);
// Pulsante bilancia a destra del calendario, prima di COACH.
assert.ok(coach.indexOf('aria-label="Calendario appuntamenti"')
  < coach.indexOf('aria-label="Promemoria peso"'));
assert.ok(coach.indexOf('aria-label="Promemoria peso"') < coach.indexOf('>COACH</h1>'));

const vercel = JSON.parse(leggi('vercel.json'));
assert.deepEqual(vercel.crons, [
  { path: '/api/cron/promemoria-check', schedule: '0 * * * *' },
  { path: '/api/cron/promemoria-peso', schedule: '*/15 * * * *' },
  { path: '/api/cron/notifica-coach-check-20', schedule: '* * * * *' },
  { path: '/api/cron/pulizia-frammenti-eliminati', schedule: '0 3 1 */2 *' },
  { path: '/api/cron/notifica-timer-allenamento', schedule: '* * * * *' },
]);
const rotta = leggi('app/api/cron/promemoria-peso/route.js');
assert.match(rotta, /CRON_SECRET/);
assert.match(rotta, /inviaPushCliente/);
assert.match(rotta, /eseguiPromemoriaPeso/);

const migrazione = leggi('supabase/migrations-storiche/20261219_promemoria_peso_separato.sql');
assert.match(migrazione, /create table if not exists public\.promemoria_peso_clienti/);
assert.match(migrazione, /unique \(cliente_id, giorno, ora\)/);
assert.match(migrazione, /ora in \('06:00', '14:00', '20:00'\)/);
assert.match(migrazione, /create policy "promemoria peso solo coach"/);
assert.match(migrazione, /grant select, insert, update, delete on public\.promemoria_peso_clienti to authenticated/);
assert.match(migrazione, /grant select, insert, update, delete on public\.promemoria_peso_clienti to service_role/);
assert.match(migrazione, /create table if not exists public\.promemoria_peso_log/);
assert.match(migrazione, /unique \(cliente_id, data_invito, ora\)/);
assert.match(migrazione, /grant select, insert, update, delete on public\.promemoria_peso_log to service_role/);
assert.match(migrazione, /revoke all on public\.promemoria_peso_log from public, anon, authenticated/);
assert.match(migrazione, /promemoria_peso_candidati/);
assert.match(migrazione, /p\.stato = 'approved'/);
assert.equal(/(create|alter|drop) table[^;]*notifiche_dispositivi/i.test(migrazione), false);
assert.equal(/(create|alter|drop) table[^;]*promemoria_check_log/i.test(migrazione), false);

const schema = leggi('supabase/schema.sql');
assert.match(schema, /20261219_promemoria_peso_separato\.sql/);
assert.match(schema, /create table if not exists public\.promemoria_peso_clienti/);
assert.match(schema, /create table if not exists public\.promemoria_peso_log/);
assert.match(leggi('app/privacy/page.js'), /promemoria settimanale del peso/);
assert.match(leggi('docs/promemoria-peso.md'), /Rimozione completa/);

console.log('test-promemoria-peso: ok');
