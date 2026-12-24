import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { NOME_APP_PUSH, titoloPush } from '../lib/push-server.js';

const NOME = 'VINCENZO CECORA APP COACHING';
assert.equal(NOME_APP_PUSH, NOME);
// iOS aggiunge "from <nome Home>": il titolo non deve ripetere il nome app.
assert.equal(titoloPush(NOME), 'Nuovo avviso');
assert.equal(titoloPush('Vincenzo Cecora app coaching'), 'Nuovo avviso');
assert.equal(titoloPush(''), 'Nuovo avviso');
assert.equal(titoloPush('Nuovo messaggio dal coach'), 'Nuovo messaggio dal coach');
assert.equal(titoloPush('Nuovo messaggio dal coach'), 'Nuovo messaggio dal coach');

const manifest = JSON.parse(readFileSync(new URL('../public/manifest.webmanifest', import.meta.url), 'utf8'));
assert.equal(manifest.name, NOME);
assert.equal(manifest.short_name, NOME);

const layout = readFileSync(new URL('../app/layout.js', import.meta.url), 'utf8');
assert.match(layout, /title: 'VINCENZO CECORA APP COACHING'/);
assert.match(layout, /appleWebApp: \{ capable: true, title: 'VINCENZO CECORA APP COACHING'/);

const coach = readFileSync(new URL('../app/api/coach/messaggio/route.js', import.meta.url), 'utf8');
assert.match(coach, /titolo: 'Nuovo messaggio dal coach'/);
assert.doesNotMatch(coach, /titolo: 'Vincenzo Cecora app coaching'/);

const sw = readFileSync(new URL('../public/sw.js', import.meta.url), 'utf8');
assert.match(sw, /from VINCENZO CECORA APP COACHING/);
assert.doesNotMatch(sw, /dati\.titolo \|\| 'Vincenzo Cecora app coaching'/);

// Le notifiche verso il coach devono aprire /coach, non ripiegare
// sulla home cliente: allowlist SW allineata alle rotte push.
assert.equal((sw.match(/cliente\|coach\|login/g) || []).length, 2);
assert.match(sw, /const VERSIONE = 'v12'/);

console.log('test-push-intestazione: ok');
