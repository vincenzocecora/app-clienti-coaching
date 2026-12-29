// Punto 18 + buco MANGIA: regola unica di blocco Alimentazione.
// Senza programmazioni niente Generatore (card, MANGIA, URL
// diretto ?vista=generatore|calcolatrice), Consigli e Database
// aperti. Programmazione scaduta: Generatore e Consigli
// bloccati per il cliente anche da MANGIA/URL diretto, come
// nella card HOME; in gestione coach (casetta) si entra
// comunque. Senza programmazione resta bloccato anche il coach.
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { bloccoSezioneAlimentazione, senzaProgrammazioneCliente } from '../lib/alimentazione-unica.js';

const radice = new URL('../', import.meta.url);
const leggi = (p) => readFileSync(new URL(p, radice), 'utf8');
const componente = leggi('components/AlimentazioneUnica.js');

assert.equal(senzaProgrammazioneCliente([]), true);
assert.equal(senzaProgrammazioneCliente(null), true);
assert.equal(senzaProgrammazioneCliente([{ id: 'x', dati: { cestinata: true } }]), true, 'solo Cestino: senza programmazione');
assert.equal(senzaProgrammazioneCliente([{ id: 'x', dati: { dataScheda: '2026-12-01' } }]), false);

// Regola unica funzionale.
const oggi = '2026-12-29';
const attiva = [{ id: 'a', dati: { dataScheda: '2026-12-01', prossimoCheck: { data: '2027-01-12' } } }];
const scaduta = [{ id: 'a', dati: { dataScheda: '2026-11-01', prossimoCheck: { data: '2026-12-10' } } }];
const decimoGiorno = [{ id: 'a', dati: { dataScheda: '2026-11-01', prossimoCheck: { data: '2026-12-19' } } }];
// Attiva: nessuna sezione bloccata.
assert.equal(bloccoSezioneAlimentazione('generatore', attiva, oggi), null);
assert.equal(bloccoSezioneAlimentazione('consigli', attiva, oggi), null);
// Decimo giorno dopo il check incluso: ancora aperta.
assert.equal(bloccoSezioneAlimentazione('generatore', decimoGiorno, oggi), null, '10° giorno incluso');
// Scaduta (11° giorno): cliente bloccato su entrambe le sezioni.
assert.equal(bloccoSezioneAlimentazione('generatore', scaduta, oggi), 'scaduta');
assert.equal(bloccoSezioneAlimentazione('consigli', scaduta, oggi), 'scaduta');
// Casetta coach: la scadenza non blocca il coach.
assert.equal(bloccoSezioneAlimentazione('generatore', scaduta, oggi, true), null, 'casetta entra comunque');
assert.equal(bloccoSezioneAlimentazione('consigli', scaduta, oggi, true), null, 'casetta entra comunque');
// Senza programmazione: solo Generatore bloccato, anche coach.
assert.equal(bloccoSezioneAlimentazione('generatore', [], oggi), 'senza-programmazione');
assert.equal(bloccoSezioneAlimentazione('generatore', [], oggi, true), 'senza-programmazione');
assert.equal(bloccoSezioneAlimentazione('consigli', [], oggi), null, 'Consigli aperti senza programmazione');
assert.equal(bloccoSezioneAlimentazione('consigli', [], oggi, true), null);

// Card HOME e sezione aperta usano la stessa regola unica.
assert.ok(componente.includes("bloccoSezioneAlimentazione('generatore', schede, oggi, gestioneCoach)"), 'card: regola unica Generatore');
assert.ok(componente.includes("bloccoSezioneAlimentazione('consigli', schede, oggi, gestioneCoach)"), 'card: regola unica Consigli');
assert.ok(componente.includes("disabled={bloccatiMacro} onClick={() => onApri('generatore')}"));
assert.ok(!componente.includes("onApri('calcolatrice')"), 'niente tasto Calcolatrice');
assert.ok(componente.includes("disabled={scaduta} onClick={() => onApri('consigli')}"));
assert.ok(componente.includes('La tua programmazione sarà disponibile appena il coach la inserirà.'), 'frase cliente TARGET');
assert.ok(componente.includes('Nessuna programmazione: crea prima una programmazione dal pannello coach.'), 'frase coach TARGET invariata');
// MANGIA/URL diretto: sezione bloccata con avviso e Indietro.
assert.ok(componente.includes('const bloccoSezione = bloccoSezioneAlimentazione(sezione, schede, oggi, gestioneCoach);'));
assert.ok(componente.includes('if (bloccoSezione) {'));
assert.ok(componente.includes('PROGRAMMAZIONE<br />SCADUTA'), 'avviso scaduta esistente');
assert.ok(componente.includes('Contatta il coach per fissare il nuovo check e riattivare la tua programmazione.'));
assert.ok(componente.includes('NESSUNA<br />PROGRAMMAZIONE'));

console.log('test-senza-programmazione-alimentazione: ok');
