// Test notifiche coach: logica pura eventi, campanella pannello,
// barra stessa larghezza riquadri clienti, migrazione coach,
// cliente/promemoria non toccati nei percorsi esistenti.
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import {
  chiaveNotificaCoach,
  contenutoNotificaCoach,
  classificaEsitiPushCoach,
} from '../lib/notifica-coach.js';

const radice = new URL('../', import.meta.url);
const leggi = (file) => readFileSync(new URL(file, radice), 'utf8');

// Chiavi anti-duplicati stabili e distinte per tipo/evento.
assert.equal(
  chiaveNotificaCoach({ tipo: 'messaggio', clienteId: 'c1', riferimentoId: 'm1' }),
  'coach:messaggio:c1:m1',
);
assert.equal(
  chiaveNotificaCoach({ tipo: 'peso', clienteId: 'c1', riferimentoId: 'k1' }),
  'coach:peso:c1:k1',
);
assert.equal(
  chiaveNotificaCoach({ tipo: 'feedback-macro', schedaId: 's1', feedbackId: 'f1' }),
  'coach:feedback-macro:s1:f1',
);

// Titoli contestuali col nome, mai nome app; peso formattato it.
assert.deepEqual(
  contenutoNotificaCoach({ tipo: 'messaggio', nomeCliente: 'Mario Rossi', testo: 'Ciao coach' }),
  { titolo: 'Nuovo messaggio — Mario', corpo: 'Ciao coach' },
);
assert.deepEqual(
  contenutoNotificaCoach({ tipo: 'peso', nomeCliente: 'Mario Rossi', peso: 80.5 }),
  { titolo: 'Nuovo peso — Mario', corpo: 'Peso inviato: 80,5 kg' },
);
assert.deepEqual(
  contenutoNotificaCoach({ tipo: 'feedback-macro', nomeCliente: 'Mario', testo: 'Fame 8/10', settimana: 3 }),
  { titolo: 'Feedback macro — Mario', corpo: 'Settimana 3: Fame 8/10' },
);
assert.equal(
  contenutoNotificaCoach({ tipo: 'messaggio', emailCliente: 'mario@example.it', testo: 'x' }).titolo,
  'Nuovo messaggio — mario',
);

// Classificazione: consegnata / spenta definitiva / riprova.
assert.equal(classificaEsitiPushCoach([{ inviate: 1 }]), 'consegnata');
assert.equal(classificaEsitiPushCoach([{ inviate: 0, motivo: 'nessuna-subscription-attiva' }]), 'spenta');
assert.equal(classificaEsitiPushCoach([{ inviate: 0, motivo: 'errore-lettura-subscription' }]), 'riprova');
assert.equal(classificaEsitiPushCoach([
  { inviate: 0, motivo: 'nessuna-subscription-attiva' },
  { inviate: 0, motivo: 'push-service-500' },
]), 'riprova');
assert.equal(classificaEsitiPushCoach([]), 'riprova');

// Campanella: stessa componente, endpoint/altezza con predefiniti
// cliente invariati (26, rotta cliente, SI/NO solo cliente).
const campanella = leggi('components/CampanellaNotifiche.js');
assert.match(campanella, /endpoint = '\/api\/cliente\/notifiche'/);
assert.match(campanella, /altezza = 26/);
assert.match(campanella, /height: altezza/);
assert.equal(campanella.includes('promemoria'), false);

// Pannello coach: campanella in barra, altezza 34 come gli altri
// tasti, coachId dal profilo verificato.
const pannello = leggi('app/coach/page.js');
assert.match(pannello, /import CampanellaNotifiche/);
assert.match(pannello, /<CampanellaNotifiche userId=\{coachId\} endpoint="\/api\/coach\/notifiche" altezza=\{34\} contornoPieno \/>/);
assert.match(pannello, /setCoachId\(user\.id\)/);

// Barra PANNELLO COACH stessa larghezza riquadri clienti: niente
// più 100vw, resta dentro .container come le .card. Niente barra
// logo in tutta l'app: ancorata alla barra di stato, già in
// posizione a scroll zero: margine
// superiore pari al padding-top di .container (12px, 9px su
// telefono; la safe-area è già nel padding di main.container),
// così in cima non si forma la striscia chiara sopra la barra.
// Margine inferiore 0: niente spazio sotto.
const css = leggi('app/globals.css');
assert.equal(css.includes('.pannello-coach .barra-pannello{width:100vw'), false);
// Niente righetto beige sotto la barra (bordo/ombra della regola
// condivisa rimossi solo qui): il bordeaux prevale fino al bordo
// inferiore, sopra "Cerca cliente". Barra ancorata alla barra
// di stato dalla regola unica data-barra-superiore.
assert.match(css, /\[data-barra-superiore="1"\] \{ position: fixed; top: var\(--safe-area-superiore\);/);
assert.equal(css.includes('.barra-fissa'), false, 'vecchia barra fissa eliminata');
assert.match(css, /\.pannello-coach>\.barra-pannello\{box-sizing:border-box;border-bottom:none;box-shadow:none;background-image: var\(--gradiente-bordeaux-verticale\)\}/);
assert.ok(css.includes('.pannello-coach { padding-top: 41px; }'), 'spazio barra COACH telefono');
// Solo i lati della barra: riempimenti bordeaux fino ai bordi dello
// schermo (::before/::after larghi metà schermo meno metà barra,
// colore dei bordi del gradiente), barra e resto invariati.
assert.match(css, /html,body\{overflow-x:clip\}/);
assert.match(css, /\.pannello-coach>\.barra-pannello::before,\.pannello-coach>\.barra-pannello::after\{content:"";position:absolute;top:0;bottom:0;width:calc\(50dvw - 50%\);background-color:#4d0000;background-image: var\(--gradiente-bordeaux-verticale\);pointer-events:none\}/);
assert.match(css, /\.pannello-coach>\.barra-pannello::before\{right:100%\}/);
assert.match(css, /\.pannello-coach>\.barra-pannello::after\{left:100%\}/);

// Barra editor scheda: niente barra logo in tutta l'app, barra
// editor ancorata alla barra di stato, senza
// striscia chiara sopra (margine negativo
// pari al padding-top di .container), niente righetto sotto e
// lati bordeaux allineati fino ai bordi. Classe dedicata solo
// sulla barra dell'editor, resto invariato.
const editor = leggi('app/coach/scheda/[id]/page.js');
assert.match(editor, /className="no-stampa barra-editor"/);
assert.match(css, /\.barra-editor\{box-sizing:border-box;border-bottom:none;box-shadow:none;background-image: var\(--gradiente-bordeaux-verticale\)\}/);
assert.ok(css.includes('.editor-coach { padding-top: 57px; }'), 'spazio barra editor telefono');
assert.match(css, /\.barra-editor::before,\.barra-editor::after\{content:\"\";position:absolute;top:0;bottom:0;width:calc\(50dvw - 50%\);background-color:#4d0000;background-image: var\(--gradiente-bordeaux-verticale\);pointer-events:none\}/);
assert.match(css, /\.barra-editor::before\{right:100%\}/);
assert.match(css, /\.barra-editor::after\{left:100%\}/);
// Niente più regola PC anti-righino sotto la vecchia barra logo.
assert.equal((css.match(/102px/g) || []).length, 1, '102px solo segnaposto fascia TOTALE, niente regola PC anti-righino');
assert.ok(css.includes('.segnaposto-totale-giornata { height: 102px; }'));
// Blocco ricerca cliente + numero in attesa di approvazione:
// scorre con la pagina come tutte le barre, separato di 8px di
// sistema senza righino sul bordo superiore della ricerca;
// fondo gradiente pagina a tutta larghezza. Punto 12: niente
// etichetta separata, lo dice il campo unico «Cerca cliente…»
// dentro lo stesso blocco, resto invariato.
assert.match(pannello, /<div className="ricerca-cliente">\s*<div style=\{\{ marginBottom: 10 \}\}>\s*<CampoRicerca valore=\{ricerca\} onCambia=\{setRicerca\} placeholder="Cerca cliente…"/);
assert.match(pannello, /clienti in attesa di approvazione\.<\/p>/);
assert.match(css, /\.ricerca-cliente\{position:relative;z-index:1;padding-top:8px;padding-bottom:10px\}/);
assert.match(css, /\.ricerca-cliente::before\{content:"";position:absolute;top:0;bottom:0;left:calc\(50% - 50dvw\);right:calc\(50% - 50dvw\);background-image: var\(--gradiente-argento\);background-size:100dvw 100%;background-position:center;z-index:-1;pointer-events:none\}/);
assert.match(css, /\.ricerca-cliente \.etichetta\{margin-bottom:0\}/);

// Rotta campanella coach: solo coach approvato, niente SI/NO.
const rottaCoach = leggi('app/api/coach/notifiche/route.js');
assert.match(rottaCoach, /ruolo: 'coach'/);
assert.match(leggi('lib/notifiche-campanella-handler.js'), /ruoli: \[ruolo\], stati: \['approved'\]/);
assert.equal(rottaCoach.includes('richiesta-iniziale'), false);
assert.match(rottaCoach, /notifiche_dispositivi/);

// Rotta evento: verifica proprietà sul server, log anti-duplicati,
// 409 in corso, 503 riprova, url /coach.
const rottaEvento = leggi('app/api/cliente/notifica-coach/route.js');
assert.match(rottaEvento, /ruoli: \['cliente'\], stati: \['approved'\]/);
assert.match(rottaEvento, /notifiche_coach_log/);
assert.match(rottaEvento, /invio-in-corso/);
assert.match(rottaEvento, /url: '\/coach'/);
assert.match(rottaEvento, /eq\('autore', 'cliente'\)/);
assert.match(rottaEvento, /feedbackMacro/);
// Reclamo atomico retry: una sola chiamata concorrente vince.
assert.match(rottaEvento, /\.eq\('updated_at', log\.updated_at\)/);
assert.match(rottaEvento, /\.is\('push_inviata_at', null\)/);
assert.match(rottaEvento, /errore-lettura-coach/);

// Cliente: avvisa dopo salvataggio messaggio/peso, accoda se
// transitorio; scheda: feedback con id proprio, avviso dopo save.
const cliente = leggi('app/cliente/page.js');
assert.match(cliente, /avvisaCoach\(\{ tipo: 'peso', riferimentoId: idPeso \}, userId\)/);
assert.match(cliente, /avvisaCoach\(\{ tipo: 'messaggio', riferimentoId: idFeedback \}, userId\)/);
assert.match(cliente, /tipo: 'notifica-coach'/);
const schedaCliente = leggi('app/cliente/scheda/[id]/page.js');
assert.match(schedaCliente, /feedbackDaNotificareRef/);
assert.match(schedaCliente, /\{ id, settimana, testo, dataOra: new Date\(\)\.toISOString\(\) \}/);
assert.match(schedaCliente, /tipo: 'feedback-macro', schedaId: params\.id, feedbackId/);

// Offline: coda notifica-coach deduplicata e rimandata senza
// bloccare le modifiche dati; sync scheda rileva feedback nuovi.
const offline = leggi('lib/offline.js');
assert.match(offline, /voce\.tipo === 'notifica-coach'/);
assert.match(offline, /rimandaNotifica/);
assert.match(offline, /idsServer/);

// Rotazione subscription: coach approvato ammesso come il cliente
// (logica in lib/notifiche-rotazione.js, punto 21 blocco D).
const rotazione = leggi('lib/notifiche-rotazione.js');
assert.match(rotazione, /profilo\.ruolo === 'cliente' \|\| profilo\.ruolo === 'coach'/);
assert.match(leggi('app/api/cliente/notifiche-rotazione/route.js'), /ruotaEndpointNotifiche/);

// Migrazione: trigger/guardia/policy coach, log solo service_role,
// GRANT espliciti.
const migrazione = leggi('supabase/migrations-storiche/20261218_notifiche_coach.sql');
assert.match(migrazione, /new\.ruolo not in \('cliente', 'coach'\)/);
assert.match(migrazione, /if public\.is_coach\(\) then/);
assert.match(migrazione, /dispositivi propri coach/);
assert.match(migrazione, /create table if not exists public\.notifiche_coach_log/);
assert.match(migrazione, /revoke all on public\.notifiche_coach_log from public, anon, authenticated/);
assert.match(migrazione, /grant select, insert, update, delete on public\.notifiche_coach_log to service_role/);
assert.equal(/promemoria/i.test(migrazione.replace(/promemoria check separato[^\n]*/g, '')), false);

console.log('test-notifiche-coach: ok');
