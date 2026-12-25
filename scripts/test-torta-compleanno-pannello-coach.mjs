// Torta compleanno pannello coach: solo il giorno del compleanno
// (Europe/Rome), a sinistra del nome; online = pallino e torta.
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { compleannoOggi } from '../lib/date-orari.js';
import { SELECT_SCHEDE_RIEPILOGO, schedaRiepilogoDaRiga } from '../lib/pannello-coach-riepilogo.js';

const radice = new URL('../', import.meta.url);
const coach = readFileSync(new URL('app/coach/page.js', radice), 'utf8');

// 24-12-2026 06:35 Europe/Rome = 05:35 UTC.
const adesso = new Date('2026-12-24T05:35:00Z');
assert.equal(compleannoOggi('1990-12-24', adesso), true);
assert.equal(compleannoOggi('24-12-1990', adesso), true);
assert.equal(compleannoOggi('1990-12-25', adesso), false);
assert.equal(compleannoOggi('', adesso), false);
assert.equal(compleannoOggi('1990-02-31', adesso), false);
// Mezzanotte Rome: 23:30 UTC del 23-12 è già 24-12 a Roma.
assert.equal(compleannoOggi('1990-12-24', new Date('2026-12-23T23:30:00Z')), true);
assert.equal(compleannoOggi('1990-12-23', new Date('2026-12-23T23:30:00Z')), false);
// 29 febbraio: torta solo il 29 febbraio.
assert.equal(compleannoOggi('2000-02-29', new Date('2028-02-29T10:00:00Z')), true);
assert.equal(compleannoOggi('2000-02-29', new Date('2027-02-28T10:00:00Z')), false);
assert.equal(compleannoOggi('2000-02-29', new Date('2027-03-01T10:00:00Z')), false);

// La data di nascita arriva col riepilogo leggero: torta visibile
// anche a tendina chiusa, senza caricare il dettaglio.
assert.ok(SELECT_SCHEDE_RIEPILOGO.includes('dataNascita:dati->anagrafica->>dataNascita'));
const riepilogo = schedaRiepilogoDaRiga({ id: 's1', cliente_id: 'c1', dataNascita: '1990-12-24' });
assert.equal(riepilogo.dati.anagrafica.dataNascita, '1990-12-24');
const completa = schedaRiepilogoDaRiga({ id: 's2', cliente_id: 'c2', dati: { anagrafica: { dataNascita: '1990-12-24' } } });
assert.equal(completa.dati.anagrafica.dataNascita, '1990-12-24');

// Riga cliente: triangolino, pallino online, torta, nome in fila
// con la stessa distanza (gap 5), niente accavallamenti.
const riga = coach.slice(coach.indexOf("display: 'inline-flex', alignItems: 'center', gap: 5"));
assert.ok(riga.indexOf("'▾' : '▸'") < riga.indexOf('PallinoStato'));
assert.ok(riga.indexOf('PallinoStato') < riga.indexOf('🎂'));
assert.ok(riga.indexOf('🎂') < riga.indexOf('cliente.nome || cliente.email'));
assert.ok(coach.includes('compleannoClienteOggi(mieSchede)'), 'compleanno dalla scheda recente/corretta, non da una vecchia qualsiasi');

console.log('test-torta-compleanno-pannello-coach: ok');
