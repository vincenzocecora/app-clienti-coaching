// Pop-up + Generatore (Vincenzo 2026-12-28): entrambe le
// modalità, ricerca con suggerimenti, liste suggerimenti e
// aggiunti a scorrimento interno indipendente, pop-up fermo con
// ricerca/Fatto visibili. MANUALE grammatura selezionata + OK,
// resta aperto; AUTOMATICO inserisce subito con grammatura
// automatica, resta aperto. Barra ricerca nel pasto invariata.
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

const radice = new URL('../', import.meta.url);
const leggi = (p) => readFileSync(new URL(p, radice), 'utf8');
const generatore = leggi('components/GeneratoreUnico.js');
const popup = leggi('components/PopupAggiungiAlimento.js');

assert.ok(generatore.includes("import PopupAggiungiAlimento from './PopupAggiungiAlimento';"), 'pop-up + importato');
assert.ok(!generatore.includes('MenuSelezione'), 'vecchio MenuSelezione + eliminato, nessun duplicato');
assert.ok(!generatore.includes('opzioniAggiungiAlimento'), 'vecchie opzioni elenco + eliminate');
assert.ok(generatore.includes('onClick={() => setPopupPiuIndice(indicePasto)}'), '+ apre pop-up del pasto');
assert.ok(generatore.includes('modalita={modalita}'), 'pop-up riceve modalità corrente');
assert.ok(generatore.includes('alimentiPasto={pasti[popupPiuIndice].alimenti || []}'), 'lista aggiunti dai pasti correnti, grammature live');
assert.ok(generatore.includes('aggiungiAlimento(popupPiuIndice, alimento, grammi, { daPopupPiu: true })'), 'aggiunta da pop-up senza azzerare ricerca pasto');
assert.ok(generatore.includes('placeholder="Cerca alimento…"'), 'barra ricerca nel pasto invariata');
assert.ok(generatore.includes('onClick={() => scegliRisultatoRicerca(indicePasto, a.nome)}'), 'ricerca pasto inserimento diretto invariato');

assert.ok(popup.includes('Aggiungi a {titoloPasto}'), 'titolo Aggiungi a pasto');
assert.ok(popup.includes("manuale ? 'MANUALE' : 'AUTOMATICO'"), 'modalità mostrata');
assert.ok(popup.includes('cercaAlimenti(ricerca.trim(), tuttiAlimenti, 30)'), 'suggerimenti mentre scrive, elenco lungo scorrevole');
assert.ok(popup.includes('data-lista-suggerimenti-popup="1"') && popup.includes('data-lista-aggiunti-popup="1"'), 'due liste distinte');
assert.equal((popup.match(/overflowY: 'auto'/g) || []).length, 2, 'scorrimento interno indipendente entrambe liste');
assert.equal((popup.match(/overscrollBehavior: 'contain'/g) || []).length, 2, 'scroll liste non trascina pagina');
assert.ok(popup.includes("height: 'min(680px, calc(100dvh"), 'pop-up fermo entro viewport/tastiera');
assert.ok(popup.includes('Fatto · Chiudi'), 'Fatto sempre visibile in fondo');
assert.ok(popup.includes('useBloccoScrollPopupCentrale(true)'), 'scroll pagina bloccato, regola centrale unica');
assert.ok(popup.includes("if (!manuale) {\n      onAggiungi(alimento, 100);"), 'AUTOMATICO inserisce subito, grammatura poi automatica');
assert.ok(popup.includes('setSelezionato(alimento);') && popup.includes("setGrammi('100');"), 'MANUALE seleziona alimento e grammatura iniziale');
assert.ok(popup.includes('campo.focus();') && popup.includes('campo.select();'), 'grammatura selezionata pronta');
assert.ok(popup.includes('onClick={confermaManuale}') && popup.includes('OK'), 'OK manuale');
assert.ok(popup.includes('onAggiungi(selezionato, numeroGrammi);'), 'OK aggiunge con grammatura scelta');
assert.ok(!popup.includes('onChiudi();\n    setSelezionato(null)'), 'dopo OK pop-up resta aperto');
assert.ok(popup.includes("setRicerca('');\n    focalizzaRicerca();"), 'ricerca pronta per altro alimento');
assert.ok(popup.includes('Aggiunti a {titoloPasto}'), 'lista aggiunti visibile');
assert.ok(popup.includes('testoCampoNumero(alimento.grammi)'), 'grammature aggiunti live inclusa automatica');

console.log('test-generatore-popup-piu ok');
