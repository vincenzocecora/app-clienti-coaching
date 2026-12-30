// Inserimento ricerca MANUALE senza pop-up (Vincenzo
// 2026-12-27, sostituisce PR #732): clic inserisce subito con ultima grammatura del pasto,
// riquadro grammi della riga inserita/duplicato unito in focus
// con valore selezionato e tastiera numerica; digitando,
// TOTALE GIORNATA si aggiorna live. AUTOMATICO, elenco lente,
// web/barcode, FIX ed Elimina swipe restano invariati.
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { calcolaTotaliAlimenti, idStabileAlimento } from '../lib/giornate-salvate.js';

const radice = new URL('../', import.meta.url);
const leggi = (p) => readFileSync(new URL(p, radice), 'utf8');
const componente = leggi('components/GeneratoreUnico.js');
const conferma = leggi('components/ConfermaCentrale.js');

const uova = { nome: 'Uova intere', kcal: 128, c: 1.1, p: 12.4, g: 8.7 };
assert.equal(calcolaTotaliAlimenti([{ ...uova, grammi: 100 }]).kcal, 128);
assert.equal(calcolaTotaliAlimenti([{ ...uova, grammi: 150 }]).kcal, 192);
assert.equal(idStabileAlimento(uova), idStabileAlimento({ ...uova, grammi: 100 }), 'id riga inserita stabile');

assert.ok(!componente.includes('PopupGrammiManuale'), 'componente pop-up grammi eliminato');
assert.ok(!componente.includes('inserimentoManuale'), 'stato pop-up grammi eliminato');
assert.equal((componente.match(/<ConfermaCentrale/g) || []).length, 1, 'ConfermaCentrale solo pop-up duplicato, niente pop-up grammi');
assert.ok(componente.includes('titolo="Giornata già salvata"'), 'unico ConfermaCentrale e il duplicato');
assert.ok(!conferma.includes('disabilitatoConferma'), 'prop morta del pop-up grammi eliminata');
assert.ok(componente.includes("if (modalitaRef.current !== 'manuale')"), 'focus/selezione solo MANUALE');
assert.ok(componente.includes('flushSync(() => aggiungiAlimento(indicePasto, alimento));'), 'MANUALE inserisce subito nel gesto di tocco');
assert.ok(componente.includes('const aggiungiAlimento = (indicePasto, alimentoDiretto) => {') && componente.includes('grammiInserimentoAlimento(alimento, grammiRecenti)'), 'inserimento diretto ultima grammatura pasto (100 g se mai usato)');
assert.ok(componente.includes('data-indice-pasto={indicePasto}'), 'pasto identificato per focus');
assert.ok(componente.includes('data-campo-grammi="1"') && componente.includes('data-id-alimento={alimento.id'), 'riquadro grammi identificato');
assert.ok(componente.includes('campo.focus();') && componente.includes('campo.select();'), 'focus e grammatura selezionata');
assert.ok(componente.includes('campo.setSelectionRange(0, campo.value.length)'), 'selezione completa pronta a digitare');
assert.ok(componente.includes('inputMode="decimal"'), 'tastiera numerica');
assert.ok(componente.includes('onClick={() => scegliRisultatoRicerca(indicePasto, a.nome)}'), 'solo risultato ricerca seleziona grammi MANUALE');
assert.ok(!componente.includes('apriPopupPiu') && componente.includes('onScegli={(nome) => scegliRisultatoRicerca(ricercaCompletaAperta, nome)}'), 'tasto + eliminato: elenco lente stesso inserimento');
assert.ok(!componente.includes('MenuSelezione'), 'vecchio elenco lungo + eliminato');
assert.equal((componente.match(/usaAlimentoEsterno\(indicePasto, alimento, salva\)/g) || []).length, 2, 'web/barcode percorso invariato');
assert.ok(componente.includes('onChange={(e) => aggiornaGrammi(indicePasto, indiceAlimento, pulisciNumeroNonNegativo(e.target.value))}'), 'grammi inline mentre si digita');
assert.ok(componente.includes('const totaleGiornata = calcolaReport(') && componente.includes('>TOTALE GIORNATA</strong>'), 'TOTALE GIORNATA live dai pasti aggiornati');
assert.ok(componente.includes('onElimina={() => eliminaAlimento(dataSelezionata, pasto.nome, alimento.id || idStabileAlimento(alimento))}'), 'Elimina swipe invariato');
assert.ok(componente.includes('onDestra={() => commutaFissaggio(dataSelezionata, pasto.nome, alimento.id || idStabileAlimento(alimento))}'), 'FIX swipe invariato');

console.log('test-generatore-inserimento-diretto-manuale ok');
