// Pop-up grammatura solo inserimento da ricerca MANUALE
// (Vincenzo 2026-12-27): conteggio K/C/P/G live, niente per100g,
// campo 100 g selezionato, Conferma solo grammi > 0. AUTOMATICO,
// elenco +, web/barcode e modifica inline alimento inserito
// restano diretti/inline, TOTALE GIORNATA live invariato.
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { calcolaTotaliAlimenti } from '../lib/giornate-salvate.js';
import { formattaIntero, formattaNumero, numeroConVirgola } from '../lib/numeri-non-negativi.js';

const radice = new URL('../', import.meta.url);
const leggi = (p) => readFileSync(new URL(p, radice), 'utf8');
const componente = leggi('components/GeneratoreUnico.js');
const conferma = leggi('components/ConfermaCentrale.js');

const uova = { nome: 'Uova intere', kcal: 128, c: 1.1, p: 12.4, g: 8.7 };
const conteggio = (grammi) => {
  const valori = calcolaTotaliAlimenti([{ ...uova, grammi }]);
  return `K${formattaIntero(valori.kcal)}  C${formattaNumero(valori.c + 1e-9, 1, 1)}  P${formattaNumero(valori.p + 1e-9, 1, 1)}  G${formattaNumero(valori.g + 1e-9, 1, 1)}`;
};
assert.equal(conteggio(100), 'K128  C1,1  P12,4  G8,7');
assert.equal(conteggio(150), 'K192  C1,7  P18,6  G13,1');
assert.equal(numeroConVirgola('150,5'), 150.5);
assert.ok(!(numeroConVirgola('0') > 0));
assert.ok(!(numeroConVirgola('') > 0));

assert.ok(componente.includes("import ConfermaCentrale from './ConfermaCentrale';"), 'pop-up centrale unico');
assert.ok(componente.includes('function PopupGrammiManuale'), 'componente pop-up grammatura unico');
assert.ok(componente.includes('titolo={alimento.nome}') && componente.includes('sottotitolo={conteggio}'), 'titolo alimento e conteggio live');
assert.ok(!componente.slice(componente.indexOf('function PopupGrammiManuale'), componente.indexOf('export default function GeneratoreUnico')).includes('per 100'), 'niente per100g nel pop-up');
assert.ok(componente.includes("setInserimentoManuale({ indicePasto, alimento, grammi: '100' })"), 'campo parte da 100 g');
assert.ok(componente.includes('autoFocus') && componente.includes('onFocus={selezionaGrammatura}'), 'campo selezionato all apertura');
assert.ok(componente.includes('pulisciNumeroNonNegativo(e.target.value)'), 'decimali virgola, niente negativi');
assert.ok(componente.includes('disabilitatoConferma={!valido}'), 'Conferma solo grammi maggiori di zero');
assert.ok(conferma.includes('disabled={disabilitato || disabilitatoConferma}'), 'Annulla resta attivo con Conferma disattivata');
assert.ok(componente.includes("if (modalitaRef.current === 'manuale')"), 'pop-up solo MANUALE');
assert.ok(componente.includes('onClick={() => scegliRisultatoRicerca(indicePasto, a.nome)}'), 'solo risultato ricerca apre pop-up MANUALE');
assert.ok(componente.includes('onScegli={(v) => scegliAlimento(indicePasto, v)}'), 'elenco + resta inserimento diretto');
assert.equal((componente.match(/usaAlimentoEsterno\(indicePasto, alimento, salva\)/g) || []).length, 2, 'web/barcode percorso invariato');
assert.ok(componente.includes('aggiungiAlimento(indicePasto, pronto);'), 'web/barcode inserimento diretto invariato');
assert.ok(componente.includes('onAnnulla={() => setInserimentoManuale(null)}'), 'Annulla chiude senza inserire');
assert.ok(componente.includes('aggiungiAlimento(indicePasto, alimento, grammi);'), 'Conferma inserisce grammatura scelta');
assert.ok(componente.includes('onChange={(e) => aggiornaGrammi(indicePasto, indiceAlimento, pulisciNumeroNonNegativo(e.target.value))}'), 'alimento inserito: grammi inline, nessun pop-up');
assert.ok(componente.includes('>TOTALE GIORNATA</strong>'), 'TOTALE GIORNATA presente e live dai pasti');

console.log('test-generatore-popup-grammi-manuale ok');
