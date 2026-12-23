// Punto 16 (audit 2026-12-23, approvato da Vincenzo): errori non
// uniformi -> un solo traduttore. Formula unica "cosa non è
// riuscito. Cosa fare.", cause conosciute in italiano chiaro, mai
// messaggi grezzi a schermo (codice/dettaglio solo nei log),
// registrazione senza Supabase/impostazioni/"v1", azione fallita
// sempre avviso fisso di errore, tipo sempre esplicito mai dedotto
// dal testo. Colori avvisi invariati (Punto 1).
import assert from 'node:assert/strict';
import { readFileSync, readdirSync } from 'node:fs';
import { traduciErrore } from '../lib/errori.js';
import { normalizzaTipoAvviso } from '../lib/avvisi.js';
import { motivoPushNonConsegnata } from '../lib/testo-errori-push.js';

// Log tecnico catturato: il dettaglio va lì, non nel testo mostrato.
const logOriginale = console.error;
const log = [];
console.error = (...args) => log.push(args.join(' '));
try {
  assert.equal(
    traduciErrore(new TypeError('Failed to fetch'), { esito: 'Peso non inviato' }),
    'Peso non inviato. Controlla la connessione e riprova.',
  );
  assert.equal(
    traduciErrore({ code: 'PGRST301', message: 'JWT expired' }, { esito: 'Scheda non eliminata', ruolo: 'coach' }),
    'Scheda non eliminata. Sessione scaduta: accedi di nuovo e riprova.',
  );
  assert.equal(
    traduciErrore({ message: 'User already registered' }, { esito: 'Registrazione non riuscita' }),
    'Account già registrato. Accedi con email e password.',
  );
  assert.equal(
    traduciErrore({ code: '23505', message: 'duplicate key value violates unique constraint "x"' }, { esito: 'Alimento non salvato' }),
    'Alimento non salvato. Dato già presente: controlla i dati e riprova.',
  );
  assert.equal(
    traduciErrore({ code: '42501', message: 'new row violates row-level security policy' }, { esito: 'Appuntamento non salvato', ruolo: 'coach' }),
    'Appuntamento non salvato. Permessi non validi: esci, rientra come coach e riprova.',
  );
  assert.equal(
    traduciErrore({ code: 'P0001', message: 'trigger storico rifiuta' }, { esito: 'Appuntamento non salvato', ruolo: 'coach' }),
    'Appuntamento non salvato. Riprova.',
  );
  assert.equal(
    traduciErrore({ message: 'qualcosa di tecnico in inglese' }, { esito: 'Messaggio non inviato' }),
    'Messaggio non inviato. Riprova; se continua, contatta il coach.',
  );
  assert.equal(
    traduciErrore('Messaggio troppo lungo: massimo 1500 caratteri.', { esito: 'Invio non riuscito', ruolo: 'coach' }),
    'Messaggio troppo lungo: massimo 1500 caratteri. Accorcialo e riprova.',
  );
  // Motivo push: niente termini tecnici a schermo.
  assert.equal(motivoPushNonConsegnata('vapid-mancanti'), 'Le notifiche non sono disponibili in questo momento.');
  assert.equal(motivoPushNonConsegnata('push-service-500'), 'Le notifiche non sono disponibili in questo momento.');
  assert.equal(motivoPushNonConsegnata('nessuna-subscription-attiva'), 'Il cliente non ha le notifiche attive sul telefono.');
} finally {
  console.error = logOriginale;
}
assert.ok(log.some((riga) => riga.includes('trigger storico rifiuta')), 'dettaglio tecnico nei log');
assert.ok(log.some((riga) => riga.includes('vapid-mancanti')), 'motivo push tecnico nei log');

// Tipo sempre esplicito: senza tipo è neutro, mai dedotto/verde.
assert.equal(normalizzaTipoAvviso('ok'), 'ok');
assert.equal(normalizzaTipoAvviso('successo'), 'ok');
assert.equal(normalizzaTipoAvviso('errore'), 'errore');
assert.equal(normalizzaTipoAvviso('info'), 'info');
assert.equal(normalizzaTipoAvviso(undefined), 'info');

const radice = new URL('../', import.meta.url);
const leggi = (p) => readFileSync(new URL(p, radice), 'utf8');
const avvisi = leggi('lib/avvisi.js');
assert.ok(!avvisi.includes('classificaAvviso'), 'vecchia deduzione dal testo eliminata');
assert.ok(avvisi.includes("mostraAvviso(traduciErrore(errore, opzioni), 'errore')"), 'azione fallita: avviso fisso errore tradotto');

// Scansione app/components: niente messaggi grezzi a schermo,
// niente "Errore: ..." e niente tipo dedotto.
const fileJs = [];
const raccogli = (dir) => {
  for (const voce of readdirSync(new URL(dir, radice), { withFileTypes: true })) {
    const percorso = `${dir}/${voce.name}`;
    if (voce.isDirectory()) raccogli(percorso);
    else if (voce.name.endsWith('.js')) fileJs.push(percorso);
  }
};
raccogli('app');
raccogli('components');
for (const file of fileJs) {
  const testo = leggi(file);
  assert.ok(!/`Errore: \$\{/.test(testo), `${file}: niente Errore grezzo interpolato`);
  assert.ok(!/errore: \w+Error\.message/.test(testo), `${file}: niente error.message in risposta API`);
  assert.ok(!/mostraAvviso\([^,)]*\);/.test(testo), `${file}: tipo avviso sempre esplicito`);
  assert.ok(!testo.includes('classificaAvviso'), `${file}: niente deduzione tipo`);
}
const registrati = leggi('app/registrati/page.js');
assert.ok(!/impostazioni Supabase|in v1/.test(registrati), 'registrazione senza istruzioni tecniche');
assert.ok(registrati.includes('Registrazione non completata. Riprova; se continua, contatta il coach.'), 'registrazione formula unica');
assert.ok(!leggi('lib/calendario-coach-percorso.js').includes('dettaglio'), 'calendario: dettaglio solo nei log');
assert.ok(!leggi('components/CampanellaNotifiche.js').includes('e?.message'), 'campanella: niente messaggio grezzo');

console.log('test-punto16-errori ok');
