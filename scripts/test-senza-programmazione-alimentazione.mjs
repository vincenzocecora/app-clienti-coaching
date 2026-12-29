// Punto 18: senza programmazioni niente Generatore/Calcolatrice:
// tasti non utilizzabili con avviso in HOME e sezioni bloccate
// anche da URL diretto ?vista=generatore|calcolatrice. Consigli e
// Database restano aperti (non dipendono da una programmazione).
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { senzaProgrammazioneCliente } from '../lib/alimentazione-unica.js';

const radice = new URL('../', import.meta.url);
const leggi = (p) => readFileSync(new URL(p, radice), 'utf8');
const componente = leggi('components/AlimentazioneUnica.js');

assert.equal(senzaProgrammazioneCliente([]), true);
assert.equal(senzaProgrammazioneCliente(null), true);
assert.equal(senzaProgrammazioneCliente([{ id: 'x', dati: { cestinata: true } }]), true, 'solo Cestino: senza programmazione');
assert.equal(senzaProgrammazioneCliente([{ id: 'x', dati: { dataScheda: '2026-12-01' } }]), false);

// Card HOME: Generatore/Calcolatrice disabilitati con avviso,
// Consigli disabilitato solo da scaduta come prima. In gestione
// coach la scadenza non blocca, senza programmazione sì.
assert.ok(componente.includes('const scaduta = !gestioneCoach && programmazioneScadutaCliente(schede, oggi);'));
assert.ok(componente.includes('const bloccatiMacro = scaduta || senzaProgrammazione;'));
assert.ok(componente.includes("disabled={bloccatiMacro} onClick={() => onApri('generatore')}"));
assert.ok(!componente.includes("onApri('calcolatrice')"), 'niente tasto Calcolatrice');
assert.ok(componente.includes("disabled={scaduta} onClick={() => onApri('consigli')}"));
assert.ok(componente.includes('La tua programmazione sarà disponibile appena il coach la inserirà.'), 'frase cliente TARGET');
assert.ok(componente.includes('Nessuna programmazione: crea prima una programmazione dal pannello coach.'), 'frase coach TARGET invariata');
// URL diretto: sezione bloccata con avviso e Indietro, Consigli no.
assert.ok(componente.includes("if (sezione !== 'consigli' && senzaProgrammazioneCliente(schede)) {"));
assert.ok(componente.includes('NESSUNA<br />PROGRAMMAZIONE'));

console.log('test-senza-programmazione-alimentazione: ok');
