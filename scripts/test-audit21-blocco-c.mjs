// Audit21 BLOCCO C (sistema): coda offline/quarantena/quota/logout,
// pop-up sul posto vs tendina coach, stampa bianca, pulizia mirata,
// date/cambio giorno (logica pura, nessun conflitto blocchi A/B).
import assert from 'node:assert/strict';
import { existsSync, readFileSync } from 'node:fs';
import {
  TIPI_CODA_OFFLINE, errorePermanenteCoda, spostaVoceInQuarantena,
} from '../lib/coda-offline.js';
import {
  celleMese, compleannoOggi, dataDaIso, isoDaData, spostaMese,
} from '../lib/date-orari.js';

const radice = new URL('../', import.meta.url);
const leggi = (p) => readFileSync(new URL(p, radice), 'utf8');

// --- 10: classificazione permanente per tipo, resto parte ---
for (const stato of [400, 403, 404, 409, 410, 422]) {
  assert.equal(errorePermanenteCoda({ status: stato }), true, `HTTP ${stato} permanente`);
}
for (const stato of [401, 408, 425, 429, 500, 502, 503]) {
  assert.equal(errorePermanenteCoda({ status: stato }), false, `HTTP ${stato} transitorio`);
}
assert.equal(errorePermanenteCoda(new TypeError('Failed to fetch')), false, 'rete transitoria');
assert.equal(errorePermanenteCoda({ code: '23514' }), true, 'vincolo DB permanente');
assert.equal(errorePermanenteCoda({ code: '42501' }), true, 'RLS permanente');
assert.equal(errorePermanenteCoda({ code: 'PGRST204' }), true, 'schema PostgREST permanente');
assert.equal(errorePermanenteCoda(null), false);
assert.ok(TIPI_CODA_OFFLINE.has('scheda-cliente') && TIPI_CODA_OFFLINE.has('messaggi-letti'));

const voce = { id: 'a', tipo: 'check', peso: 80 };
const resto = { id: 'b', tipo: 'messaggio', testo: 'ciao' };
const spostata = spostaVoceInQuarantena([voce, resto], [], voce, { status: 422, message: 'peso non valido' }, '2026-12-25T10:00:00.000Z');
assert.deepEqual(spostata.coda, [resto], 'il resto della coda parte');
assert.equal(spostata.quarantena.length, 1);
assert.equal(spostata.quarantena[0].quarantenaMotivo, 'peso non valido');
const rispostata = spostaVoceInQuarantena([voce], spostata.quarantena, voce, { status: 400 }, '2026-12-25T11:00:00.000Z');
assert.equal(rispostata.quarantena.length, 1, 'stessa voce non duplicata in quarantena');

const offline = leggi('lib/offline.js');
assert.ok(offline.includes('spostaVoceInQuarantena(leggiCoda(), leggiQuarantena(), voce, error)'), 'quarantena nel loop sync');
assert.ok(offline.includes("voce.tipo !== 'notifica-coach' && errorePermanenteCoda(error)"), 'notifiche percorso separato, mai quarantena da qui');
assert.ok(offline.includes('coda = leggiCoda();\n          continue;'), 'dopo quarantena il resto continua');
assert.ok(!offline.includes('voce sconosciuta: scartata'), 'vecchio scarto silenzioso eliminato');
assert.ok(offline.includes('TESTO_QUARANTENA_CODA_OFFLINE'), 'quarantena segnalata');
// Quota: esito esplicito, avviso, eviction snapshot, niente falso salvato.
assert.ok(offline.includes('return scriviCoda(coda) ? coda.length : -1;'), 'accoda -1 se non salvata');
assert.ok(offline.includes('avvisaQuota'), 'quota segnalata');
assert.ok(offline.includes('liberaSnapshot'), 'coda prioritaria sugli snapshot');
const home = leggi('app/cliente/page.js');
assert.ok(home.includes('if (inCoda) { setMessaggio(TESTO_OFFLINE_PESO_TELEFONO'), 'peso salvato solo se in coda');
assert.ok(home.includes('if (inCoda) { setMessaggio(TESTO_OFFLINE_MESSAGGIO_TELEFONO'), 'messaggio salvato solo se in coda');
for (const file of ['app/cliente/scheda/[id]/page.js', 'app/coach/scheda/[id]/page.js', 'components/AlimentazioneUnica.js']) {
  assert.ok(leggi(file).includes('codaFallita'), `${file}: coda fallita distinta`);
}
// Logout pendenti: conferma esplicita, annullo resta dentro.
const auth = leggi('lib/auth.js');
assert.ok(auth.includes('pendentiOffline()') && auth.includes('quarantenaOffline()'), 'logout conta pendenti e quarantena');
assert.ok(auth.includes('window.confirm(') && auth.includes('Vuoi uscire lo stesso?'), 'avviso logout pendenti');
assert.ok(auth.includes('if (!conferma)'), 'annullo logout possibile');

// --- 14: pop-up sul posto non chiude tendina né segna letti ---
const coach = leggi('app/coach/page.js');
assert.ok(coach.includes("[data-popup-centrale=\"1\"], [data-popup-sul-posto]"), 'click pop-up sul posto escluso dalla chiusura tendina');
assert.ok(leggi('components/PopupSulPosto.js').includes('data-popup-sul-posto'), 'pop-up marcato sul posto');

// --- 16: stampa bianca, strato argento nascosto, contenuto invariato ---
const css = leggi('app/globals.css');
assert.equal((css.match(/@media print/g) || []).length, 1, 'unico blocco print');
assert.ok(css.includes('html, body { background-color: #fff !important; background-image: none !important; color: var(--testo) !important; }'), 'bianco garantito in stampa');
assert.ok(css.includes('body::before, body:has(.menu-cliente)::after { display: none !important; }'), 'strato argento nascosto');
assert.ok(css.includes('.no-stampa { display: none !important; }'), 'no-stampa invariato');
assert.ok(css.includes('.riga-range, .riga-range *'), 'contenuto range invariato in PDF');

// --- 20: pulizia mirata e definizioni uniche ---
assert.equal(existsSync(new URL('components/RitardoTasti.js', radice)), false, 'RitardoTasti orfano eliminato');
assert.ok(!/^\.griglia \{/m.test(css) && !css.includes('  .griglia {'), '.griglia morta eliminata');
assert.ok(!/(^|[,\s])\.ok([,\s{:.]|$)/m.test(css), 'alias .ok eliminato');
assert.ok(!leggi('scripts/test-punto18-colori-ufficiali.mjs').includes("'#6f6f6f'"), 'allowlist vecchia rimossa');
assert.ok(leggi('lib/gradiente-bordeaux.js').includes("export const COLORE_BORDEAUX = '#4d0000';"), 'bordeaux definizione unica');
assert.ok(!leggi('components/Badge.js').includes("const BORDEAUX = '#4d0000'"), 'Badge senza duplicato');
assert.ok(!leggi('components/alimentazione-ui.js').includes("export const BORDEAUX = '#4d0000'"), 'Alimentazione senza duplicato');
assert.ok(leggi('lib/date-orari.js').includes('GIORNI_SETTIMANA_BREVI'), 'giorni brevi definizione unica');
assert.ok(!leggi('components/CalendarioCoach.js').includes("const GIORNI = ['LUN'"), 'calendario senza duplicato giorni');
assert.ok(!leggi('components/GeneratoreUnico.js').includes("const GIORNI = ['LUN'"), 'generatore senza duplicato giorni');
// Errori grezzi: messaggi-letti generico a schermo.
const rottaLetti = leggi('app/api/cliente/messaggi-letti/route.js');
assert.ok(!rottaLetti.includes('errore: error.message'), 'nessun errore grezzo messaggi-letti');

// --- Date/cambio giorno: comportamento puro ---
assert.deepEqual(spostaMese(2026, 11, 1), { anno: 2027, mese: 0 }, 'dicembre -> gennaio anno dopo');
assert.deepEqual(spostaMese(2027, 0, -1), { anno: 2026, mese: 11 }, 'gennaio -> dicembre anno prima');
assert.equal(isoDaData(dataDaIso('2028-02-29')), '2028-02-29', 'bisestile stabile');
assert.equal(celleMese(2028, 1).filter(Boolean).at(-1), '2028-02-29');
assert.equal(celleMese(2027, 1).filter(Boolean).at(-1), '2027-02-28');
// Cambio giorno Europe/Rome: 23:30 UTC del 24/12 è già 25/12 a Roma.
assert.equal(compleannoOggi('1990-12-25', new Date('2026-12-24T23:30:00Z')), true, 'giorno Roma dopo mezzanotte locale');
assert.equal(compleannoOggi('1990-12-24', new Date('2026-12-24T23:30:00Z')), false, 'giorno precedente chiuso a Roma');
assert.equal(compleannoOggi('1990-12-24', new Date('2026-12-24T22:30:00Z')), true, 'prima di mezzanotte Roma stesso giorno');

console.log('test-audit21-blocco-c: ok');
