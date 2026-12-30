// Punti 6/9/10 audit: regole CSS morte rimosse, doppioni uniti,
// codice morto/README/package puliti. Schermate e comportamento
// invariati: qui si blocca che le copie non tornino.
import assert from 'node:assert/strict';
import { readFileSync, readdirSync } from 'node:fs';
import { chiaveNomeAlimento as chiaveGiornate } from '../lib/giornate-salvate.js';
import { chiaveNomeAlimento as chiavePersonalizzati } from '../lib/alimenti-personalizzati.js';
import { ORARI_MEZZORA } from '../lib/calendario-coach.js';
import { GRADIENTE_BORDEAUX } from '../lib/gradiente-bordeaux.js';

const radice = new URL('../', import.meta.url);
const leggi = (p) => readFileSync(new URL(p, radice), 'utf8');
const css = leggi('app/globals.css');
const RADIALE = 'radial-gradient(ellipse at 50% 30%, #6b0f0f 0%, #4d0000 55%, #330000 100%)';

// Gradiente bordeaux: valore una sola volta, in :root; JS usa il riferimento.
assert.equal(css.split(RADIALE).length - 1, 1, 'valore radiale definito una sola volta');
assert.ok(css.includes(`--gradiente-bordeaux: ${RADIALE};`), 'variabile CSS unica in :root');
assert.equal(GRADIENTE_BORDEAUX, 'var(--gradiente-bordeaux)', 'costante JS = riferimento alla variabile');
for (const cartella of ['app', 'components', 'lib']) {
  for (const nome of readdirSync(new URL(`${cartella}/`, radice), { recursive: true })) {
    if (!String(nome).endsWith('.js')) continue;
    assert.ok(!leggi(`${cartella}/${nome}`).includes(RADIALE), `${cartella}/${nome}: niente copia del valore radiale`);
  }
}
// Audit grafico A11-A24: gradienti Alimentazione solo da
// alimentazione-ui (riferimenti unici lib/gradiente-bordeaux), niente definizioni locali.
const alimentazioneUi = leggi('components/alimentazione-ui.js');
assert.ok(alimentazioneUi.includes("from '../lib/gradiente-bordeaux'"), 'alimentazione-ui: gradiente bordeaux condiviso');
for (const f of ['components/ReportGenerale.js', 'components/GeneratoreUnico.js', 'components/GiornateSalvate.js', 'components/DatabaseAlimenti.js']) {
  assert.ok(!leggi(f).includes('const GRADIENTE ='), `${f}: niente definizione locale GRADIENTE`);
  assert.ok(!leggi(f).includes('linear-gradient(90deg,#bebebe'), `${f}: niente gradiente argento letterale, solo var unica`);
}

// Regole CSS morte/contrastanti rimosse, valori finali conservati.
assert.ok(!css.includes('--sfondo'), 'variabile sfondo superata rimossa');
assert.ok(!/body \{[^}]*background: var\(--sfondo\)/.test(css), 'body background superato rimosso');
assert.ok(!css.includes('.btn.pericolo { background: #8a1a1a; }'), '.btn.pericolo sovrascritta rimossa');
assert.ok(css.includes('.pannello-coach .btn.pericolo'), 'pericolo coach/editor invariato');
assert.equal((css.match(/\.scheda-intestazione \{/g) || []).length, 1, 'scheda-intestazione: una sola regola');
assert.equal((css.match(/\.scheda-intestazione img \{/g) || []).length, 1, 'scheda-intestazione img: una sola regola');
assert.ok(css.includes('.scheda-intestazione { background: #fff; border-bottom: 3px solid var(--bordeaux); padding: 9px 0;'), 'intestazione valori a schermo invariati');
assert.equal((css.match(/\.risultato-jp strong \{/g) || []).length, 1, 'risultato-jp strong: una sola regola');
assert.ok(css.includes('.risultato-jp strong { font-size: 15px; }'), 'risultato-jp strong unico editor/cliente');
assert.ok(css.includes('.messaggio, .messaggio-info { background: rgba(190,190,190,.55); border: 1px solid #bebebe;'), 'messaggio grigio come a schermo');
assert.ok(!css.includes('.messaggio-neutro') && !css.includes('.messaggio-su-scuro'), 'classi messaggio morte eliminate');
assert.ok(!css.includes('#fff3cd') && !css.includes('#d9a400'), 'messaggio vecchio giallo rimosso');
assert.ok(css.includes('.messaggio,.messaggio *{color:#000!important}'), 'messaggio testo nero come a schermo');
const schedaCliente = leggi('app/cliente/scheda/[id]/page.js');
assert.ok(schedaCliente.includes('<p className="messaggio suggerimenti-allenamento no-stampa">\n'), 'suggerimenti Allenamento classe dedicata, senza inline radiale morto');
assert.ok(css.includes('.messaggio.suggerimenti-allenamento { background: rgba(190,190,190,.30); }'), 'suggerimenti Allenamento semitrasparenti .30, solo quel riquadro');

// Orari 07-21/30min: definizione unica calendario-coach, editor la usa.
assert.equal(ORARI_MEZZORA.length, 29);
assert.equal(ORARI_MEZZORA[0], '07:00');
assert.equal(ORARI_MEZZORA.at(-1), '21:00');
const editor = leggi('components/SchedaEditor.js');
assert.ok(editor.includes("import { ORARI_MEZZORA } from '../lib/calendario-coach';"), 'editor usa orari unici');
assert.ok(!editor.includes('ORARI_CHECK_30_MINUTI'), 'niente copia orari editor');

// chiaveNomeAlimento: una definizione, stessa funzione ri-esportata.
assert.equal(chiavePersonalizzati, chiaveGiornate, 'chiaveNomeAlimento unica');
assert.equal(chiaveGiornate('  Pane   Integrale '), 'pane integrale');

// A12: IntestazionePasto unica in alimentazione-ui, usata in
// selezione e giornata generata del Generatore.
const generatore = leggi('components/GeneratoreUnico.js');
assert.equal((alimentazioneUi.match(/export function IntestazionePasto/g) || []).length, 1, 'intestazione pasto definita una volta');
assert.equal((generatore.match(/<IntestazionePasto/g) || []).length, 1, 'intestazione pasto unica, niente doppia sezione');

// Icona refresh unica PullRefresh/PulsanteRefresh.
const icona = leggi('components/IconaRefresh.js');
assert.ok(icona.includes('M12 4V1L8 5l4 4V6'), 'sagoma refresh in IconaRefresh');
for (const f of ['components/PullRefresh.js', 'components/PulsanteRefresh.js']) {
  const codice = leggi(f);
  assert.ok(codice.includes("import IconaRefresh from './IconaRefresh';"), `${f}: usa icona unica`);
  assert.ok(!codice.includes('M12 4V1L8 5l4 4V6'), `${f}: niente copia sagoma refresh`);
}

// Auth cron unica; percorsi delle quattro rotte restano separati.
const apiAuth = leggi('lib/api-auth.js');
assert.equal((apiAuth.match(/export function cronAutorizzato/g) || []).length, 1, 'cronAutorizzato definita una volta');
assert.equal((apiAuth.match(/timingSafeEqual/g) || []).length, 2, 'timingSafeEqual solo in api-auth (import + uso)');
for (const rotta of ['promemoria-check', 'promemoria-peso', 'notifica-coach-check-20', 'pulizia-frammenti-eliminati']) {
  const codice = leggi(`app/api/cron/${rotta}/route.js`);
  assert.ok(codice.includes('cronAutorizzato, segretoCronConfigurato'), `${rotta}: auth cron condivisa`);
  assert.ok(!codice.includes('timingSafeEqual') && !codice.includes('function cronAutorizzato'), `${rotta}: niente copia auth cron`);
}

// Codice morto punto 10.
const coach = leggi('app/coach/page.js');
assert.ok(!coach.includes('kcalDaMacro'), 'coach: import kcalDaMacro inutilizzato rimosso');
assert.ok(!coach.includes('schedeSenzaCliente'), 'coach: costante schedeSenzaCliente rimossa');
assert.ok(!leggi('app/cliente/page.js').includes('const domande ='), 'cliente: costante domande rimossa');
const crea = leggi('lib/alimenti-crea.js');
assert.ok(!crea.includes('export const ATTRIBUZIONE_CREA'), 'ATTRIBUZIONE_CREA export inutilizzato rimosso');
assert.ok(crea.includes('Attribuzione: fonte alimenti generici CREA'), 'attribuzione CREA conservata come commento');
const transizione = leggi('components/TransizionePagina.js');
for (const dicitura of ['torna ai macro', 'torna al menù', 'generatore alimentare', 'generatorealimentare', 'calcolatricemacro', 'consigliedatabase', 'apri la scheda']) {
  assert.ok(!transizione.includes(`'${dicitura}'`), `dicitura bounce obsoleta rimossa: ${dicitura}`);
}
for (const f of ['lib/auth.js', 'app/login/page.js']) {
  const codice = leggi(f);
  assert.equal((codice.match(/signOut\(\{ scope: 'local' \}\)/g) || []).length, 1, `${f}: un solo signOut locale`);
  assert.ok(!codice.includes('logout globale'), `${f}: commento logout globale obsoleto rimosso`);
}

// Audit pulizia 2026-12-24: dichiarazioni mai usate eliminate.
const giornate = leggi('lib/giornate-salvate.js');
assert.ok(!giornate.includes('PASTI_GENERATORE'), 'PASTI_GENERATORE inutilizzato rimosso');
assert.ok(!giornate.includes('pastoGeneratoreDi'), 'pastoGeneratoreDi inutilizzato rimosso');
assert.ok(!schedaCliente.includes('setSalvataggio'), 'setSalvataggio inutilizzato rimosso');

// README attuale senza prezzi/indirizzo; package con test e lint
// leggero senza dipendenze (node --check, niente eslint finto).
const readme = leggi('README.md');
assert.ok(readme.startsWith('# Vincenzo Cecora app coaching'), 'README nome app attuale');
assert.ok(!/Via Adriano|€\s?\d/.test(readme), 'README senza indirizzo studio e senza prezzi');
const pkg = JSON.parse(leggi('package.json'));
assert.ok(pkg.scripts.test.includes('scripts/test-*.mjs'), 'script test esegue scripts/test-*.mjs');
assert.ok(pkg.scripts.lint.includes('node --check'), 'lint = node --check, nessuna dipendenza lint aggiunta');
assert.ok(!pkg.scripts.lint.includes('eslint'), 'niente eslint senza config');
assert.equal(pkg.engines.node, '>=22', 'engines node >=22');

console.log('test-pulizia-css-doppioni: ok');
