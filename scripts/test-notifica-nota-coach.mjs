// Notifica nota coach: percorso separato, solo dal giorno dopo la
// creazione scheda Europe/Rome, push senza chat, anti-duplicati.
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import {
  classificaPushNotaCoach,
  contenutoNotificaNotaCoach,
  dataRoma,
  notaCoachDaNotificare,
} from '../lib/notifica-nota-coach.js';

const radice = new URL('../', import.meta.url);
const leggi = (p) => readFileSync(new URL(p, radice), 'utf8');
const editorPagina = leggi('app/coach/scheda/[id]/page.js');
const editor = leggi('components/SchedaEditor.js');
const rotta = leggi('app/api/coach/notifica-nota-coach/route.js');
const client = leggi('lib/notifica-nota-coach-client.js');
const migrazione = leggi('supabase/migrations/20261220_notifica_nota_coach_separata.sql');

// Giorno Europe/Rome, anche intorno a mezzanotte UTC.
assert.equal(dataRoma('2026-12-20T22:30:00.000Z'), '2026-12-20');
assert.equal(dataRoma('2026-12-20T23:30:00.000Z'), '2026-12-21');
assert.equal(notaCoachDaNotificare({
  schedaCreataIl: '2026-12-20T09:00:00.000Z',
  notaCreataIl: '2026-12-20T20:00:00.000Z',
}), false, 'stesso giorno scheda: nessuna notifica');
assert.equal(notaCoachDaNotificare({
  schedaCreataIl: '2026-12-20T22:30:00.000Z',
  notaCreataIl: '2026-12-20T23:30:00.000Z',
}), true, 'giorno Roma successivo: notifica');
assert.equal(notaCoachDaNotificare({
  schedaCreataIl: '2026-12-20T09:00:00.000Z',
  notaCreataIl: 'non-data',
}), false);

assert.deepEqual(contenutoNotificaNotaCoach({ programmaNome: 'A', testo: '  Mantieni   tecnica pulita  ' }), {
  titolo: 'Nuova nota del coach',
  corpo: 'Note generali A: Mantieni tecnica pulita',
});
assert.equal(classificaPushNotaCoach({ inviate: 1 }), 'consegnata');
assert.equal(classificaPushNotaCoach({ inviate: 0, motivo: 'nessuna-subscription-attiva' }), 'definitiva');
assert.equal(classificaPushNotaCoach({ inviate: 0, motivo: 'push-service-500' }), 'riprova');

// Inserimento diretto editor: id, autore coach e data; callback
// separata. Copia/incolla non chiama il callback.
assert.ok(editor.includes("autore: 'coach', creataIl: new Date().toISOString()"));
assert.ok(editor.includes('onNotaCoachInserita(nota)'));
assert.ok(editorPagina.includes('onNotaCoachInserita={onNotaCoachInserita}'));
assert.ok(editorPagina.includes('schedaCreataIlRef.current = data.created_at'));
assert.ok(editorPagina.includes('accodaNotaCoach(params.id, nota.id)'));
assert.ok(client.includes("fetchAutenticata('/api/coach/notifica-nota-coach'"));

// Rotta dedicata: verifica server, nessuna scrittura chat, log
// dedicato, apertura sezione Allenamento.
assert.ok(rotta.includes("ruoli: ['coach'], stati: ['approved']"));
assert.ok(rotta.includes("from('notifica_nota_coach_log')"));
assert.ok(rotta.includes('notaCoachDaNotificare({ schedaCreataIl: scheda.created_at, notaCreataIl: nota.creataIl })'));
assert.ok(rotta.includes("url: `/cliente/scheda/${schedaId}?sezione=allenamento`"));
assert.equal(rotta.includes("from('messaggi')"), false);
assert.ok(rotta.includes("motivo: 'giorno-creazione-scheda'"));
assert.ok(rotta.includes("'nota-duplicata'"));

// Migrazione: solo log dedicato, RLS e GRANT service_role.
assert.ok(migrazione.includes('create table if not exists public.notifica_nota_coach_log'));
assert.ok(migrazione.includes('nota_id uuid not null unique'));
assert.ok(migrazione.includes('enable row level security'));
assert.ok(migrazione.includes('revoke all on public.notifica_nota_coach_log from public, anon, authenticated'));
assert.ok(migrazione.includes('grant select, insert, update, delete on public.notifica_nota_coach_log to service_role'));

console.log('test-notifica-nota-coach: ok');
