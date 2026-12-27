import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

const leggi = (p) => readFileSync(new URL(`../${p}`, import.meta.url), 'utf8');
const campanella = leggi('components/CampanellaNotifiche.js');
const cliente = leggi('app/api/cliente/notifiche/route.js');
const coach = leggi('app/api/coach/notifiche/route.js');
const registrati = leggi('app/registrati/page.js');
const notificaCoach = leggi('app/api/cliente/notifica-coach/route.js');
const messaggioCoach = leggi('app/api/coach/messaggio/route.js');
const offline = leggi('lib/offline.js');
const push = leggi('lib/push-trasporto.js');
const handlerCampanella = leggi('lib/notifiche-campanella-handler.js');
const promemoria = leggi('lib/promemoria-check.js');
const migrazione = leggi('supabase/migrations-storiche/20261218_audit_notifiche.sql');

// Scelta campanella non confermata: resta pendente e vince sulla sync.
assert.match(campanella, /pendente: dati\.pendente === true/);
assert.match(campanella, /salvaScelta\(userId, vuoleAttive, true\)/);
assert.match(campanella, /if \(pendente\?\.pendente\)/);
assert.match(campanella, /await sincronizzazioneRef\.current/);
assert.match(campanella, /sub\.endpoint !== stato\.endpointCorrente/);

// Attiva/scelta atomiche, tetto 10 con endpoint, endpoint corrente:
// handler condiviso audit C, endpoint e ruoli separati nelle rotte.
assert.match(handlerCampanella, /endpointCorrente: data\?\.endpoint/);
assert.match(handlerCampanella, /onConflict: 'cliente_id,dispositivo_id'/);
assert.doesNotMatch(handlerCampanella, /onConflict: 'endpoint'/);
assert.match(handlerCampanella, /altri\.slice\(9\)/);
assert.match(handlerCampanella, /\.not\('endpoint', 'is', null\)/);
assert.match(cliente, /ruolo: 'cliente'/);
assert.match(coach, /ruolo: 'coach'/);

// Nuovo cliente: recupero pending esistente e profilo orfano.
assert.match(registrati, /Recupero account orfano/);
assert.match(registrati, /avvisaCoachNuovoCliente\(accesso\.session\?\.access_token\)/);

// Coach spenta terminale; chat coach claim oltre durata push+retry.
assert.match(notificaCoach, /completata_at/);
assert.match(notificaCoach, /classificazione === 'riprova' \? null : adesso/);
assert.match(messaggioCoach, /etaMs < 30000/);

// Coda letti a blocchi 500, retry push rete, cron errore visibile.
assert.match(offline, /i \+= 500/);
assert.match(push, /export function errorePushTransitorio/);
assert.match(push, /stato === 0 \|\| stato === 429 \|\| stato >= 500/);
assert.match(promemoria, /ok: errori === 0/);

// Guardie SQL: niente bypass current_user nel codice eseguibile.
const sqlEseguibile = migrazione.split('\n').filter((r) => !r.trim().startsWith('--')).join('\n');
assert.doesNotMatch(sqlEseguibile, /current_user/);
assert.match(migrazione, /add column if not exists completata_at/);
assert.match(migrazione, /old\.stato like 'trashed:%'/);
assert.match(migrazione, /notifiche_richiesta_scadenza > now\(\)/);

console.log('test-audit-notifiche: ok');
