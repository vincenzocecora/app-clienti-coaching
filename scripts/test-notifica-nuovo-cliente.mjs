// Test notifica coach nuovo cliente: logica pura, percorso
// separato registrazione -> rotta dedicata -> banner coach,
// migrazione/log dedicati, rimozione documentata e nessun
// riferimento a chat/peso/feedback/promemoria/campanella.
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import {
  chiaveNotificaNuovoCliente,
  contenutoNotificaNuovoCliente,
  classificaEsitiPushNuovoCliente,
} from '../lib/notifica-nuovo-cliente.js';

const radice = new URL('../', import.meta.url);
const leggi = (file) => readFileSync(new URL(file, radice), 'utf8');

// Chiave stabile per cliente e contenuto banner contestuale.
assert.equal(chiaveNotificaNuovoCliente('c1'), 'nuovo-cliente:c1');
assert.deepEqual(
  contenutoNotificaNuovoCliente({ nomeCliente: 'Mario Rossi', emailCliente: 'mario@example.it' }),
  {
    titolo: 'Nuovo cliente — Mario Rossi',
    corpo: 'Richiesta di approvazione in attesa.',
  },
);
assert.deepEqual(
  contenutoNotificaNuovoCliente({ nomeCliente: '  Mario   Rossi  ' }),
  {
    titolo: 'Nuovo cliente — Mario Rossi',
    corpo: 'Richiesta di approvazione in attesa.',
  },
);
assert.equal(
  contenutoNotificaNuovoCliente({ emailCliente: 'mario@example.it' }).titolo,
  'Nuovo cliente — mario@example.it',
);
assert.equal(
  contenutoNotificaNuovoCliente({}).titolo,
  'Nuovo cliente — Nuovo cliente',
);

// Classificazione: consegnata / spenta definitiva / riprova.
assert.equal(classificaEsitiPushNuovoCliente([{ inviate: 1 }]), 'consegnata');
assert.equal(
  classificaEsitiPushNuovoCliente([{ inviate: 0, motivo: 'nessuna-subscription-attiva' }]),
  'spenta',
);
assert.equal(
  classificaEsitiPushNuovoCliente([{ inviate: 0, motivo: 'errore-lettura-subscription' }]),
  'riprova',
);
assert.equal(classificaEsitiPushNuovoCliente([
  { inviate: 0, motivo: 'nessuna-subscription-attiva' },
  { inviate: 0, motivo: 'push-service-500' },
]), 'riprova');
assert.equal(classificaEsitiPushNuovoCliente([]), 'riprova');

// Registrazione: avviso solo dopo profilo pending creato e prima
// della navigazione in attesa; recupero anche per pending esistente
// (log server anti-duplicati: mai secondo banner).
const registrazione = leggi('app/registrati/page.js');
assert.match(registrazione, /import \{ avvisaCoachNuovoCliente \}/);
const indiceProfilo = registrazione.indexOf("stato: 'pending'");
const indiceAvviso = registrazione.indexOf('await avvisaCoachNuovoCliente(data.session?.access_token)');
const indiceAttesa = registrazione.indexOf("window.location.replace('/login?attesa=1')");
assert.ok(indiceProfilo >= 0 && indiceAvviso > indiceProfilo);
assert.ok(indiceAttesa > indiceAvviso);
assert.equal(registrazione.match(/avvisaCoachNuovoCliente\(/g)?.length, 2);

// Client separato: endpoint dedicato, bearer token, retry solo
// 409/503/rete con scadenza, mai eccezioni verso la registrazione.
const client = leggi('lib/notifica-nuovo-cliente-client.js');
assert.match(client, /\/api\/registrazione\/notifica-nuovo-cliente/);
assert.match(client, /Authorization: `Bearer \$\{token\}`/);
assert.match(client, /SCADENZA_TOTALE_MS = 25000/);
assert.match(client, /risposta\.status === 409/);
assert.match(client, /risposta\.status === 503/);
assert.match(client, /catch \{\s*return false;\s*\}/);

// Rotta separata: solo cliente pending verificato, nome/email dal
// profilo server, log dedicato, claim atomico/reclamo, banner
// coach con url pannello, 409 in corso e 503 transitorio.
const rotta = leggi('app/api/registrazione/notifica-nuovo-cliente/route.js');
assert.match(rotta, /ruoli: \['cliente'\], stati: \['pending'\]/);
assert.match(rotta, /notifiche_nuovo_cliente_log/);
assert.match(rotta, /nomeCliente: profile\?\.nome/);
assert.match(rotta, /emailCliente: profile\?\.email/);
assert.match(rotta, /eq\('ruolo', 'coach'\)/);
assert.match(rotta, /eq\('stato', 'approved'\)/);
assert.match(rotta, /inviaPushAccount\(admin, profiloCoach\.id/);
assert.match(rotta, /url: '\/coach'/);
assert.match(rotta, /invio-in-corso/);
assert.match(rotta, /status: 409/);
assert.match(rotta, /status: 503/);
assert.match(rotta, /completata_at/);
assert.equal(rotta.includes('req.json'), false);

// Isolamento: il modulo non legge/scrive chat, peso, feedback o
// promemoria e non importa la campanella. La consegna push è
// l'unico servizio condiviso, senza modificarlo.
for (const [nome, contenuto] of [
  ['logica', leggi('lib/notifica-nuovo-cliente.js')],
  ['client', client],
  ['rotta', rotta],
]) {
  assert.equal(/from\('messaggi'\)|from\('checks'\)|feedbackMacro|promemoria_check|CampanellaNotifiche/.test(contenuto), false, nome);
}

// Migrazione: solo log dedicato, cliente unico, RLS senza policy
// authenticated/anon, GRANT service_role espliciti e rimozione.
const migrazione = leggi('supabase/migrations-storiche/20261218_notifica_nuovo_cliente.sql');
assert.match(migrazione, /create table if not exists public\.notifiche_nuovo_cliente_log/);
assert.match(migrazione, /cliente_id uuid not null unique references public\.profiles\(id\) on delete cascade/);
assert.match(migrazione, /alter table public\.notifiche_nuovo_cliente_log enable row level security/);
assert.match(migrazione, /revoke all on public\.notifiche_nuovo_cliente_log from public, anon, authenticated/);
assert.match(migrazione, /grant select, insert, update, delete on public\.notifiche_nuovo_cliente_log to service_role/);
assert.match(migrazione, /grant select on public\.profiles to service_role/);
assert.match(migrazione, /grant select, update on public\.notifiche_dispositivi to service_role/);
assert.match(migrazione, /drop table if exists public\.notifiche_nuovo_cliente_log/);
assert.equal(/create policy|alter table public\.notifiche_dispositivi|create table if not exists public\.(messaggi|checks|promemoria_check_log|notifiche_coach_log)/.test(migrazione), false);

// Schema e documentazione allineati, rimozione completa scritta.
const schema = leggi('supabase/schema.sql');
assert.match(schema, /20261218_notifica_nuovo_cliente\.sql/);
assert.match(schema, /create table if not exists public\.notifiche_nuovo_cliente_log/);
assert.match(schema, /grant select, insert, update, delete on public\.notifiche_nuovo_cliente_log to service_role/);
const docs = leggi('docs/notifica-nuovo-cliente.md');
assert.match(docs, /Rimozione completa/);
assert.match(docs, /drop table if exists public\.notifiche_nuovo_cliente_log/);
assert.match(docs, /non blocca mai la registrazione/);

console.log('test-notifica-nuovo-cliente: ok');
