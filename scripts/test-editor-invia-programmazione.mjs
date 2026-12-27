// Tasto Invia editor: percorso separato, testo esatto, pop-up di
// conferma, salvataggio online prima dell'invio e anti-duplicati.
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import {
  TESTO_NUOVA_PROGRAMMAZIONE,
  isMessaggioNuovaProgrammazione,
} from '../lib/messaggio-nuova-programmazione.js';
import {
  classificaPushNuovaProgrammazione,
  contenutoNotificaNuovaProgrammazione,
} from '../lib/notifica-nuova-programmazione.js';

const radice = new URL('../', import.meta.url);
const leggi = (p) => readFileSync(new URL(p, radice), 'utf8');
const editor = leggi('app/coach/scheda/[id]/page.js');
const schedaEditor = leggi('components/SchedaEditor.js');
const rotta = leggi('app/api/coach/invia-programmazione/route.js');
const rendering = leggi('components/TestoMessaggioChat.js');
const migrazione = leggi('supabase/migrations-storiche/20261220_notifica_nuova_programmazione_separata.sql');

assert.equal(TESTO_NUOVA_PROGRAMMAZIONE, 'Nuova programmazione pronta in APP! 💪🏻📲');
assert.equal(isMessaggioNuovaProgrammazione(TESTO_NUOVA_PROGRAMMAZIONE), true);
assert.equal(isMessaggioNuovaProgrammazione(`${TESTO_NUOVA_PROGRAMMAZIONE} `), false);
assert.deepEqual(contenutoNotificaNuovaProgrammazione(), {
  titolo: 'Nuovo messaggio dal coach',
  corpo: TESTO_NUOVA_PROGRAMMAZIONE,
  testoChat: TESTO_NUOVA_PROGRAMMAZIONE,
});
assert.equal(classificaPushNuovaProgrammazione({ inviate: 1 }), 'consegnata');
assert.equal(classificaPushNuovaProgrammazione({ inviate: 0, motivo: 'nessuna-subscription-attiva' }), 'definitiva');
assert.equal(classificaPushNuovaProgrammazione({ inviate: 0, motivo: 'cliente-non-approvato' }), 'definitiva');
assert.equal(classificaPushNuovaProgrammazione({ inviate: 0, motivo: 'push-service-500' }), 'riprova');

// Tre tasti sulla stessa riga, nomi corti, stesso stile coach.
assert.match(editor, /onClick=\{copiaProgrammi\}[^>]*>Copia<\/button>/);
assert.ok(editor.includes('onClick={incollaProgrammi}') && editor.includes('>Incolla</button>'));
assert.match(editor, /onClick=\{apriPopUpInvia\}[^>]*>Invia<\/button>/);
assert.equal(editor.includes('>Copia programma</button>'), false);
assert.equal(editor.includes('>Incolla programma</button>'), false);
assert.equal((editor.match(/flex: '1 1 0', minWidth: 0/g) || []).length >= 3, true);
assert.ok(schedaEditor.includes('premi “Incolla”'));

// Pop-up conferma prima ed esito dopo; salvataggio online prima
// dell'invio; rotta dedicata, mai quella della chat normale.
assert.ok(editor.includes('Inviare al cliente?'));
assert.ok(editor.includes('Messaggio inviato.'));
assert.ok(editor.includes("fetchAutenticata('/api/coach/invia-programmazione'"));
assert.equal(editor.includes("fetchAutenticata('/api/coach/messaggio'"), false);
assert.ok(editor.indexOf('salvata = await salva()') < editor.indexOf("fetchAutenticata('/api/coach/invia-programmazione'"));
assert.ok(editor.includes('Messaggio non inviato. Scheda non salvata online.'));

// Rotta separata: coach approvato, scheda del cliente, testo solo
// server, log dedicato, chiave idempotenza su log e messaggio.
assert.ok(rotta.includes("ruoli: ['coach'], stati: ['approved']"));
assert.ok(rotta.includes("from('notifica_nuova_programmazione_log')"));
assert.ok(rotta.includes('contenutoNotificaNuovaProgrammazione()'));
assert.equal(rotta.includes('body?.testo'), false);
assert.ok(rotta.includes("tag: `nuova-programmazione-${chiave}`"));
assert.ok(rotta.includes("motivo: 'invio-in-corso'"));

// Rendering esatto in grassetto bordeaux tramite colore condiviso.
assert.ok(rendering.includes('isMessaggioNuovaProgrammazione(testo)'));
assert.ok(rendering.includes('<strong style={evidenziato}>Nuova programmazione</strong>'));
assert.ok(rendering.includes('<strong style={evidenziato}>APP</strong>'));

// Migrazione: solo log dedicato, RLS, nessun accesso anon/authenticated,
// GRANT service_role espliciti anche sulle tabelle lette/scritte.
assert.ok(migrazione.includes('create table if not exists public.notifica_nuova_programmazione_log'));
assert.ok(migrazione.includes('enable row level security'));
assert.ok(migrazione.includes('revoke all on public.notifica_nuova_programmazione_log from public, anon, authenticated'));
assert.ok(migrazione.includes('grant select, insert, update, delete on public.notifica_nuova_programmazione_log to service_role'));
assert.ok(migrazione.includes('grant select, insert, update on public.messaggi to service_role'));

console.log('test-editor-invia-programmazione: ok');
