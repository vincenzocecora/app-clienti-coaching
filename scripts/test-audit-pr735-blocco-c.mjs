// Audit PR735 blocco C: CI senza duplicati, docs allineati a
// checkpoint PR #743 / produzione almeno PR #743, package Node 22 + lint
// leggero, schema idempotente senza seed reali, migrazioni storiche
// vietate al replay con schema.sql unico restore.
import assert from 'node:assert/strict';
import { existsSync, readFileSync, readdirSync } from 'node:fs';

const radice = new URL('../', import.meta.url);
const leggi = (p) => readFileSync(new URL(p, radice), 'utf8');
const esiste = (p) => existsSync(new URL(p, radice));

// --- CI: una sola esecuzione, concurrency, timeout ---
const ci = leggi('.github/workflows/test.yml');
assert.ok(ci.includes('push:\n    branches: [main]'), 'CI push solo su main');
assert.ok(ci.includes('pull_request:'), 'CI su pull_request');
assert.ok(!/^  push:\n  [a-z]/m.test(ci), 'CI niente push su tutte le branch (duplicato con PR)');
assert.ok(ci.includes('concurrency:'), 'CI concurrency presente');
assert.ok(ci.includes('cancel-in-progress: true'), 'CI cancella esecuzioni superate');
assert.ok(/timeout-minutes: \d+/.test(ci), 'CI timeout job presente');
assert.ok(ci.includes('node-version: 22'), 'CI Node 22');
assert.ok(ci.includes('npm ci --ignore-scripts'), 'CI npm ci');
assert.ok(ci.includes('npm run lint'), 'CI esegue lint');
assert.ok(ci.includes('npm test') && ci.includes('npm run build'), 'CI test + build');

// --- Package: engines, lint senza dipendenze pesanti, .nvmrc ---
const pkg = JSON.parse(leggi('package.json'));
assert.equal(pkg.engines.node, '>=22', 'engines node >=22');
assert.ok(pkg.scripts.lint.includes('node --check'), 'lint = node --check');
assert.ok(!pkg.scripts.lint.includes('eslint'), 'niente eslint finto');
assert.ok(!('eslint' in (pkg.devDependencies || {})), 'nessuna dipendenza eslint aggiunta');
assert.equal(leggi('.nvmrc').trim(), '22', '.nvmrc 22');

// --- Docs attuali: PR #743 checkpoint/produzione minima, niente 710 ---
for (const f of ['README.md', 'docs/ripristino-checkpoint.md']) {
  const testo = leggi(f);
  assert.ok(testo.includes('PR #743'), `${f}: checkpoint PR #743`);
  assert.ok(testo.includes('almeno PR #743'), `${f}: produzione almeno PR #743`);
  assert.ok(!testo.includes('710'), `${f}: nessun riferimento PR #710 come attuale`);
}
const readme = leggi('README.md');
assert.ok(readme.includes('npm ci'), 'README npm ci');
assert.ok(!readme.includes('npm install'), 'README niente npm install');
assert.ok(readme.includes('migrations-storiche/'), 'README migrazioni storiche');

// --- Documenti storici marcati, con riferimento attuale in banner ---
for (const f of ['AUDIT-21-STATO.md', 'docs/audit21-caricamento-prove.md', 'docs/audit21-blocco-c.md']) {
  const testo = leggi(f);
  const testa = testo.slice(0, 800);
  assert.ok(testa.includes('Documento storico'), `${f}: banner storico in testa`);
  assert.ok(testa.includes('PR #743') && testa.includes('almeno PR #743'), `${f}: banner con riferimento checkpoint`);
}

// --- Schema: intestazione attuale, transazione, idempotenza, no seed ---
const schema = leggi('supabase/schema.sql');
const intestazione = schema.slice(0, schema.indexOf('begin;'));
assert.ok(intestazione.includes('checkpoint attivo PR #743') && intestazione.includes('almeno PR #743'), 'schema intestazione checkpoint PR #743');
assert.ok(!intestazione.includes('710'), 'schema intestazione senza PR #710');
assert.ok(/^begin;$/m.test(schema), 'schema apre transazione');
assert.ok(schema.trimEnd().endsWith('commit;'), 'schema chiude transazione');
assert.equal((schema.match(/^begin;$/gm) || []).length, 1, 'schema una sola transazione');
assert.ok(
  schema.includes('create or replace function public.promemoria_check_candidati_v2(data_target date)'),
  'promemoria_check_candidati_v2 create or replace',
);
assert.ok(
  !/^create function /m.test(schema),
  'schema nessuna create function non idempotente',
);
for (const nome of ['Giovanni Principe', 'Andrea Tizzano', 'Walter Rossi']) {
  assert.ok(!schema.includes(nome), `schema senza nome reale ${nome}`);
}
assert.ok(!schema.includes('Seed storico'), 'schema senza seed storico');

// --- Migrazioni storiche: spostate, replay vietato, schema unico restore ---
assert.ok(!esiste('supabase/migrations'), 'vecchia cartella supabase/migrations rimossa');
assert.ok(esiste('supabase/migrations-storiche'), 'cartella migrations-storiche presente');
const storiche = readdirSync(new URL('supabase/migrations-storiche/', radice))
  .filter((n) => n.endsWith('.sql'));
assert.equal(storiche.length, 36, '36 migrazioni storiche conservate');
const readmeStoriche = leggi('supabase/migrations-storiche/README.md');
assert.ok(readmeStoriche.includes('NON rieseguire'), 'README storiche vieta replay');
assert.ok(readmeStoriche.includes('vietato il replay'), 'README storiche: replay vietato esplicito');
assert.ok(readmeStoriche.includes('supabase/schema.sql'), 'README storiche: schema unico restore');
assert.ok(readmeStoriche.includes('PR #743') && readmeStoriche.includes('almeno PR #743'), 'README storiche riferimento checkpoint');

// Nessun riferimento residuo al vecchio percorso in docs/test/schema.
const vecchioPercorso = ['supabase', 'migrations', ''].join('/');
for (const cartella of ['docs', 'scripts']) {
  for (const nome of readdirSync(new URL(`${cartella}/`, radice))) {
    if (!/\.(md|mjs)$/.test(nome)) continue;
    assert.ok(
      !leggi(`${cartella}/${nome}`).includes(vecchioPercorso),
      `${cartella}/${nome}: niente vecchio percorso migrazioni`,
    );
  }
}
assert.ok(!schema.includes(vecchioPercorso), 'schema niente vecchio percorso migrazioni');
assert.ok(!readme.includes(vecchioPercorso), 'README niente vecchio percorso migrazioni');

console.log('test-audit-pr735-blocco-c: ok');
