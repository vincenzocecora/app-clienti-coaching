// Punto 22 (Vincenzo, 2026-12-23) — numeri con la virgola:
// decimali a schermo sempre con virgola (peso, grammi Calcolatrice,
// valori alimento), in scrittura virgola e punto accettati e
// normalizzati; Generatore intero/scarto firmato invariato con
// fissato decimale esatto; totali/macro interi compatti; zero vero
// = 0, mancante = —, campo = •, ora mancante = --:--.
import assert from 'node:assert/strict';
import { readFileSync, readdirSync, statSync } from 'node:fs';
import {
  SEGNO_CAMPO_DA_COMPILARE, SEGNO_DATO_MANCANTE, SEGNO_ORA_MANCANTE,
  formattaIntero, formattaNumero, formattaNumeroEsatto, formattaScarto,
  formattaValoreOMancante, numeroConVirgola, primoValorePresente,
  pulisciNumeroNonNegativo, testoCampoNumero, testoValoriAlimento,
} from '../lib/numeri-non-negativi.js';
import { formattaGrammiEsatti, formattaInteroPreciso, formattaScartoPreciso } from '../lib/giornate-salvate.js';
import { formattaValoreNutriente } from '../lib/nutrienti.js';
import { contenutoNotificaCoach } from '../lib/notifica-coach.js';

const radice = new URL('../', import.meta.url);
const leggi = (p) => readFileSync(new URL(p, radice), 'utf8');

// Virgola a schermo, niente separatore migliaia, zero ≠ mancante.
assert.equal(formattaNumero(82.4, 1), '82,4');
assert.equal(formattaNumero('82.4', 1), '82,4');
assert.equal(formattaNumero(3070, 0), '3070');
assert.equal(formattaNumero(1410.5, 1), '1410,5');
assert.equal(formattaNumero(0, 1), '0');
assert.equal(formattaNumero('0', 1), '0');
assert.equal(formattaNumero(null), '—');
assert.equal(formattaNumero(''), '—');
assert.equal(formattaNumero(undefined), '—');
assert.equal(formattaNumero(73.5, 1, 1), '73,5');
assert.equal(formattaNumero(73, 1, 1), '73,0');
assert.equal(formattaIntero(3070.4), '3070');
assert.equal(formattaIntero(0), '0');
assert.equal(formattaIntero(null), '—');
assert.equal(formattaScarto(10), '+10');
assert.equal(formattaScarto(-3), '-3');
assert.equal(formattaScarto(0), '0');
assert.equal(formattaNumeroEsatto(123.5), '123,5');
assert.equal(formattaNumeroEsatto(1.1), '1,1');
assert.equal(formattaValoreOMancante('0'), '0');
assert.equal(formattaValoreOMancante(0), '0');
assert.equal(formattaValoreOMancante(''), '—');
assert.equal(formattaValoreOMancante('150.5'), '150,5');
assert.equal(primoValorePresente(null, '', 0, 5), 0);
assert.equal(primoValorePresente(null, ''), undefined);
assert.equal(SEGNO_DATO_MANCANTE, '—');
assert.equal(SEGNO_CAMPO_DA_COMPILARE, '•');
assert.equal(SEGNO_ORA_MANCANTE, '--:--');

// Scrittura: virgola e punto accettati, normalizzati alla virgola.
assert.equal(numeroConVirgola('123,5'), 123.5);
assert.equal(numeroConVirgola('123.5'), 123.5);
assert.ok(Number.isNaN(numeroConVirgola('1,2,3')));
assert.equal(pulisciNumeroNonNegativo('123.5'), '123,5');
assert.equal(pulisciNumeroNonNegativo('123,5'), '123,5');
assert.equal(pulisciNumeroNonNegativo('-123.5'), '123,5');
assert.equal(pulisciNumeroNonNegativo(''), '');
assert.equal(testoCampoNumero(123.5), '123,5');
assert.equal(testoCampoNumero('123,'), '123,');
assert.equal(testoCampoNumero(''), '');
assert.equal(testoCampoNumero(null), '');
assert.equal(testoCampoNumero(0), '0');

// Valori alimento e deleghe uniche (niente copie locali).
assert.equal(testoValoriAlimento({ kcal: 106, c: 0, p: 24, g: 1.1 }), 'K106 C0 P24 G1,1');
assert.equal(testoValoriAlimento({ kcal: null, c: null, p: 24, g: null }), 'K— C— P24 G—');
assert.equal(testoValoriAlimento(null), null);
assert.equal(formattaValoreNutriente(1.1), '1,1');
assert.equal(formattaValoreNutriente(0), '0');
assert.equal(formattaValoreNutriente(null), '—');
assert.equal(formattaValoreNutriente(1410, 0), '1410');
assert.equal(formattaInteroPreciso(3070), '3070');
assert.equal(formattaScartoPreciso(10), '+10');
assert.equal(formattaScartoPreciso(-3), '-3');
assert.equal(formattaGrammiEsatti(123.5), '123,5');
assert.equal(formattaGrammiEsatti(123), '123');
assert.equal(contenutoNotificaCoach({ tipo: 'peso', nomeCliente: 'Mario', peso: 82.4 }).corpo, 'Peso inviato: 82,4 kg');

// Posti migrati: peso pannello/cliente, grammi Calcolatrice,
// valori alimento, target zero vero, ora mancante, campo •.
const coach = leggi('app/coach/page.js');
assert.ok(coach.includes('Peso: {formattaNumero(k.peso, 1)} kg'));
assert.ok(coach.includes('Peso aggiornato: ${formattaNumero(k.peso, 1)} kg'));
const andamentoPeso = leggi('components/AndamentoPeso.js');
assert.ok(andamentoPeso.includes('{formattaNumero(p.peso, 1)} kg'));
const calcolatrice = leggi('components/GeneratoreUnico.js');
assert.ok(calcolatrice.includes('value={testoCampoNumero(alimento.grammi)}'));
assert.ok(calcolatrice.includes('testoValoriAlimento(a)'));
const generatore = leggi('components/GeneratoreUnico.js');
assert.ok(generatore.includes('testoValoriAlimento(a)'));
assert.ok(generatore.includes('formattaScartoPreciso(totaleGiornata.c - target.c)'), 'scarto Generatore invariato');
const schedaView = leggi('components/SchedaView.js');
assert.ok(schedaView.includes('SEGNO_CAMPO_DA_COMPILARE'));
assert.ok(schedaView.includes('SEGNO_ORA_MANCANTE'));
assert.ok(leggi('app/cliente/scheda/[id]/page.js').includes('SEGNO_ORA_MANCANTE'));

// Scansione app: niente formattazioni numeriche locali a schermo
// (toLocaleString it-IT / toFixed(1) fuori dal formattatore unico;
// coordinate SVG del grafico peso escluse, non sono numeri a schermo).
function* fileJs(dir) {
  for (const nome of readdirSync(new URL(dir, radice))) {
    const percorso = `${dir}/${nome}`;
    if (statSync(new URL(percorso, radice)).isDirectory()) yield* fileJs(percorso);
    else if (nome.endsWith('.js')) yield percorso;
  }
}
for (const dir of ['app', 'components', 'lib']) {
  for (const percorso of fileJs(dir)) {
    const testo = leggi(percorso);
    assert.ok(!testo.includes("toLocaleString('it-IT'"), `${percorso}: niente toLocaleString locale`);
    if (percorso !== 'components/AndamentoPeso.js') {
      assert.ok(!/\.toFixed\(1\)/.test(testo), `${percorso}: niente toFixed(1) a schermo`);
    }
    assert.ok(!/K\$\{a\.kcal\}/.test(testo), `${percorso}: niente valori alimento grezzi`);
    assert.ok(!/(carboidrati|proteine|grassi|target|kcalNuovoAlimento)[^\n]*\|\| '—'/.test(testo),
      `${percorso}: zero vero mai confuso col mancante`);
  }
}

console.log('test-punto22-numeri-virgola ok');
