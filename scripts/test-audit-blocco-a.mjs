// Audit 21 punti, Blocco A (punti 6,7,8,5,1,2,11,12,13):
// comportamento dati/nomi/ricerca/validazione, non solo stringhe.
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import {
  ALIMENTI, NOMI_ALIMENTI_BASE, cercaAlimenti, creaAlimentoPersonalizzato,
  risolutoreAlimenti,
} from '../lib/alimenti.js';
import {
  kcalDaValori, nomeAlimentoMarca, targetMacroCompleto, validaAlimento,
} from '../lib/regole-alimenti.js';
import { limitiAlimento } from '../lib/generatore-giornata.js';
import { completaAlimentoWeb, alimentoDaOpenFoodFacts } from '../lib/ricerca-web.js';
import { modificaAlimentoPersonalizzato } from '../lib/alimenti-personalizzati.js';
import { normalizzaAlimentoGiornata } from '../lib/giornate-salvate.js';

const perNome = (nome) => ALIMENTI.find((a) => a.nome === nome);
const primo = (query) => cercaAlimenti(query, ALIMENTI, 3)[0]?.alimento.nome;

// Conteggi reali dopo eliminazioni/inserimenti verificati.
assert.equal(ALIMENTI.length, 2310);
assert.equal(ALIMENTI.filter((a) => a.tipo === 'base').length, 428);
assert.equal(ALIMENTI.filter((a) => a.tipo === 'marca').length, 1882);
assert.equal(new Set(ALIMENTI.map((a) => a.nome.toLowerCase())).size, ALIMENTI.length, 'nomi unici');

// Punto 6: Zymil parzialmente/scremato/Benefit, niente duplicati.
const zymil = ALIMENTI.filter((a) => /zymil/i.test(a.nome) && /latte/i.test(a.nome));
assert.deepEqual(zymil.map((a) => a.nome).sort(), [
  'Latte parzialmente scremato · Parmalat Zymil',
  'Latte proteico Benefit Proteine · Parmalat Zymil',
  'Latte scremato · Parmalat Zymil',
]);
assert.deepEqual(
  (({ kcal, c, p, g }) => [kcal, c, p, g])(perNome('Latte parzialmente scremato · Parmalat Zymil')),
  [41, 4.9, 3.2, 1],
);
assert.deepEqual(
  (({ kcal, c, p, g, grassiSaturi }) => [kcal, c, p, g, grassiSaturi])(
    perNome('Latte scremato · Parmalat Zymil')),
  [34, 4.9, 3.3, 0.1, 0.07],
);
assert.equal(perNome('Latte proteico Benefit Proteine · Parmalat Zymil').grassiSaturi, 0.07);

// Punto 7: oli puri di marca per 100g, classificazioni corrette.
const oliMarca = ALIMENTI.filter((a) => a.tipo === 'marca' && /^Olio/.test(a.alimentoBase || ''));
assert.equal(oliMarca.length, 29);
oliMarca.forEach((a) => {
  assert.equal(a.g, 100, a.nome);
  assert.ok(a.kcal === 899 || a.kcal === 900, `${a.nome} kcal ${a.kcal}`);
  assert.equal(a.c, 0); assert.equal(a.p, 0); assert.equal(a.fibre, 0);
  assert.ok(a.potassioMg <= 10, `${a.nome} potassio stimato implausibile`);
});
assert.equal(perNome('Olio di sesamo · Kikkoman').kcal, 899);
assert.equal(perNome('Olio di sesamo · Kikkoman').grassiSaturi, 14);
assert.ok(ALIMENTI.filter((a) => a.alimentoBase === 'Miele').length >= 5);
assert.equal(perNome('Cornetto cioccolato · Algida')?.alimentoBase, undefined);
assert.ok(ALIMENTI.some((a) => a.alimentoBase === 'Gelato cono' && a.marca === 'Algida'));
assert.ok(perNome('Panna fresca · Granarolo'));
assert.ok(perNome('Pandoro · Balocco') && perNome('Colomba classica · Bauli') && perNome('Panettone Classico · Bauli'));

// Punto 8: formula fibre/polioli/alcol, estremi, proteine isolate.
assert.equal(Math.round(kcalDaValori({ c: 55, p: 3.6, g: 30, fibre: 3.4, polioli: 51 }) * 10) / 10, 429.6);
assert.equal(Math.round(kcalDaValori({ c: 0, p: 0, g: 0, alcol: 10.7 }) * 10) / 10, 74.9);
const isolate = perNome('Proteine isolate');
assert.deepEqual([isolate.kcal, isolate.c, isolate.p, isolate.g, isolate.fibre, isolate.grassiSaturi, isolate.zuccheri],
  [360, 0, 90, 0, 0, 0, 0]);
assert.equal(perNome('Zucchero').c, 100);
assert.equal(perNome('Vino rosso').alcol, 10.7);
assert.equal(perNome('Birra').alcol, 2.8);
assert.ok(ALIMENTI.filter((a) => !a.macroNonDichiarati).every((a) => a.c <= 100 && a.p <= 100 && a.g <= 100));
const disc50 = ALIMENTI.filter((a) => !a.integratore && Math.abs(a.kcal - kcalDaValori(a)) > 50);
assert.ok(disc50.length <= 3, `discrepanze >50: ${disc50.map((a) => a.nome)}`);

// Punto 5: nomi marca, crudo, snapshot vecchi.
assert.ok(ALIMENTI.filter((a) => a.tipo === 'marca').every((a) => a.nome.includes(' · ')));
assert.ok(!ALIMENTI.some((a) => /\b(?:crudo|cruda|crudi|crude)\b/i.test(a.nome)
  && !/^prosciutto crudo/i.test(a.nome) && !/crudolio/i.test(a.nome)));
assert.equal(nomeAlimentoMarca({ nome: 'Barilla Spaghetti (pasta cruda)', marca: 'Barilla', alimentoBase: 'Pasta' }),
  'Pasta Spaghetti · Barilla');
const risolvi = risolutoreAlimenti(ALIMENTI);
assert.equal(risolvi('Barilla Spaghetti (pasta cruda)').nome, 'Pasta Spaghetti · Barilla');
assert.equal(risolvi('Pasta (cruda)').nome, 'Pasta');
assert.equal(risolvi('Nutella').nome, 'Crema di nocciole · Nutella');
assert.equal(risolvi('Pan di stelle').nome, 'Biscotti secchi Pan Stelle · Mulino Bianco');
// Snapshot completo vecchio: nome/valori intatti, nomePrecedente scartato.
const snapshot = normalizzaAlimentoGiornata(
  { nome: 'Barilla Spaghetti (pasta cruda)', grammi: 80, kcal: 350, c: 70, p: 12, g: 1.5, nomePrecedente: 'x' },
  risolvi,
);
assert.equal(snapshot.nome, 'Barilla Spaghetti (pasta cruda)');
assert.equal(snapshot.kcal, 350);
assert.equal(snapshot.nomePrecedente, undefined);
// Snapshot incompleto vecchio: completato dal database nuovo.
const incompleto = normalizzaAlimentoGiornata({ nome: 'Pasta (cruda)', grammi: 80 }, risolvi);
assert.equal(incompleto.nome, 'Pasta (cruda)');
assert.ok(incompleto.kcal > 0);

// Punto 1: target completo.
assert.equal(targetMacroCompleto({ kcal: 2000, c: 250, p: 150, g: 60 }), true);
assert.equal(targetMacroCompleto({ kcal: 2000, c: 0, p: 150, g: 60 }), false);
assert.equal(targetMacroCompleto({ kcal: 2000 }), false);
assert.equal(targetMacroCompleto({ c: 250, p: 150, g: 60 }), true);
const generatore = readFileSync(new URL('../components/GeneratoreUnico.js', import.meta.url), 'utf8');
assert.match(generatore, /targetMacroCompleto\(targetRef\.current\)/);
assert.match(generatore, /AUTOMATICO bloccato, grammature MANUALE invariate/);

// Punto 2: categoria da alimentoBase prima del nome.
assert.equal(limitiAlimento({ nome: 'Pesto noci · Marca', alimentoBase: 'Pesto', c: 6, p: 4, g: 34, kcal: 350 }).categoria, 'condimenti');
assert.equal(limitiAlimento({ nome: 'Granola noci cioccolato · Marca', alimentoBase: 'Granola', c: 60, p: 8, g: 15, kcal: 430 }).categoria, 'carboBase');
assert.equal(limitiAlimento({ nome: 'Miele · Marca', alimentoBase: 'Miele', c: 80, p: 0, g: 0, kcal: 324 }).categoria, 'dolcificanti');
assert.ok(ALIMENTI.every((a) => limitiAlimento(a).categoria !== 'altro'));

// Punto 11: SALVA IN DATA stessa data, MANUALE, chiusura affidabile.
const giornate = readFileSync(new URL('../components/GiornateSalvate.js', import.meta.url), 'utf8');
assert.match(giornate, /dataSelezionata/);
assert.match(giornate, /try \{ onSalvaDiario\(giornata, data\); \} finally \{ onChiudi\(\); \}/);
assert.match(generatore, /if \(data === dataSelezionata\) impostaManuale\(\);/);
assert.match(generatore, /dataIniziale=\{dataSelezionata\}/);

// Punto 12: validazione creati/web/barcode.
const creato = creaAlimentoPersonalizzato({ nome: 'Skyr bianco casa', c: '3,75', p: '11,25', g: '0,15' });
assert.deepEqual(creato.errori, []);
assert.equal(creato.alimento.tipo, 'personalizzato');
assert.equal(creato.alimento.fonte, 'Creato');
assert.equal(creato.alimento.c, 3.75);
assert.ok(creaAlimentoPersonalizzato({ nome: 'X', c: -1, p: 20, g: 2 }).errori.length);
assert.ok(creaAlimentoPersonalizzato({ nome: 'Impossibile', c: 80, p: 40, g: 30 }).errori.length);
assert.ok(creaAlimentoPersonalizzato({ nome: 'Pasta cruda casa', c: 70, p: 12, g: 1 }).errori.length);
const modificato = modificaAlimentoPersonalizzato(
  { nome: 'Vecchio', kcal: 100, c: 10, p: 10, g: 2, tipo: 'marca', marca: 'Marca', alimentoBase: 'Yogurt bianco', fonte: 'Open Food Facts', fonteUrl: 'https://it.openfoodfacts.org/product/12345678' },
  { nome: 'Yogurt bianco · Marca', kcal: '', c: '4,25', p: '10,5', g: '1,5' },
);
assert.equal(modificato.errore, undefined);
assert.equal(modificato.alimento.fonteUrl, 'https://it.openfoodfacts.org/product/12345678');
assert.ok(modificaAlimentoPersonalizzato({ nome: 'Y' }, { nome: 'Yogurt', kcal: 10, c: 50, p: 50, g: 50 }).errore);
const prodottoOff = {
  code: '8000500413654', product_name: 'Croissant', brands: 'Nutella',
  generic_name: 'Cornetto', categories_tags: ['en:pastries'],
  nutriments: {
    'energy-kcal_100g': 471.25, carbohydrates_100g: 44.95, proteins_100g: 7.85,
    fat_100g: 28.65, sugars_100g: 16.75, 'saturated-fat_100g': 15.55,
    fiber_100g: 2.25, polyols_100g: 1.25, sodium_100g: 0.123,
  },
};
const daOff = alimentoDaOpenFoodFacts(prodottoOff, { origine: 'barcode', basi: NOMI_ALIMENTI_BASE });
assert.equal(daOff.nome, 'Cornetto · Nutella');
assert.equal(daOff.fonteUrl, 'https://it.openfoodfacts.org/product/8000500413654');
assert.equal(daOff.kcal, 471.25);
assert.equal(daOff.c, 44.95);
assert.equal(daOff.polioli, 1.25);
const completato = completaAlimentoWeb(daOff, {}, { basi: NOMI_ALIMENTI_BASE });
assert.deepEqual(completato.errori, []);
assert.equal(completato.alimento.tipo, 'marca');
assert.equal(completato.alimento.alimentoBase, 'Cornetto');
assert.ok(validaAlimento({ ...daOff, zuccheri: 99 }, { origine: 'web', basi: NOMI_ALIMENTI_BASE }).errori.length);
assert.ok(validaAlimento({ ...daOff, fonteUrl: '' }, { origine: 'web', basi: NOMI_ALIMENTI_BASE }).errori.length);

// Punto 13: ricerca marca completa+alimento prima base, generiche no marca.
assert.equal(primo('olio'), 'Olio EVO');
assert.equal(primo('yogurt greco'), 'Yogurt greco 0%');
assert.equal(primo('pasta'), 'Pasta');
assert.equal(primo('tonno'), 'Tonno al naturale');
assert.equal(primo('riso'), 'Riso');
assert.equal(primo('cola'), 'Cola zero');
assert.equal(primo('coca-cola'), 'Bevanda alla cola · Coca-Cola');
assert.equal(primo('barilla spaghetti'), 'Pasta Spaghetti · Barilla');
assert.equal(primo('rio mare tonno'), 'Tonno al naturale · Rio Mare');
assert.equal(primo('mulino bianco pan di stelle'), 'Biscotti secchi Pan Stelle · Mulino Bianco');
assert.equal(primo('parmalat zymil latte scremato'), 'Latte scremato · Parmalat Zymil');
assert.equal(primo('nutella'), 'Crema di nocciole · Nutella');
assert.equal(primo('latte'), 'Latte parzialmente scremato');

console.log('audit blocco A ok: 2310 alimenti, Zymil/oli/nomi/ricerca/validazione');
