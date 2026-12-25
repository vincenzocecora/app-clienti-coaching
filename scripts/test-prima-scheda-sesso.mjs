// Prima scheda: il sesso nasce da quello scelto in registrazione
// (profilo Uomo/Donna). Dalla seconda in poi comanda la programmazione
// precedente, come prima. Senza sesso noto: vuoto, nessuna assunzione Uomo (audit21).
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { sessoNuovaScheda } from '../lib/scheda.js';

// Prima scheda, nessuna precedente.
assert.equal(sessoNuovaScheda('Donna', undefined), 'Donna');
assert.equal(sessoNuovaScheda('Uomo', undefined), 'Uomo');
assert.equal(sessoNuovaScheda('Donna', null), 'Donna');
assert.equal(sessoNuovaScheda('Donna', ''), 'Donna');

// Programmazione precedente presente: comanda lei.
assert.equal(sessoNuovaScheda('Donna', 'Donna'), 'Donna');
assert.equal(sessoNuovaScheda('Uomo', 'Uomo'), 'Uomo');
assert.equal(sessoNuovaScheda('Donna', 'Uomo'), 'Uomo');
assert.equal(sessoNuovaScheda(null, 'Donna'), 'Donna');

// Senza sesso e nessuna precedente: vuoto, nessun pallino.
assert.equal(sessoNuovaScheda(null, undefined), '');
assert.equal(sessoNuovaScheda('', ''), '');
assert.equal(sessoNuovaScheda(undefined, undefined), '');

// Valori non validi non passano.
assert.equal(sessoNuovaScheda('F', undefined), '');
assert.equal(sessoNuovaScheda('Donna', 'F'), 'Donna');

// Il pannello coach usa la regola unica alla creazione della scheda,
// con il sesso del profilo (caricato dalla query profiles).
const radice = new URL('../', import.meta.url);
const pannello = readFileSync(new URL('app/coach/page.js', radice), 'utf8');
assert.ok(pannello.includes('dati.sesso = sessoNuovaScheda(cliente.sesso, precedente?.dati?.sesso);'));
assert.ok(pannello.includes("select('id, email, nome, ruolo, stato, sesso,"));
assert.ok(!pannello.includes('if (precedente.dati.sesso) dati.sesso = precedente.dati.sesso;'));

console.log('test-prima-scheda-sesso ok');
