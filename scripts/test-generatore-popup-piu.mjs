// Pop-up + compatto completo (Vincenzo 2026-12-28): altezza sul
// contenuto, Fatto 46px fissi sotto lista, liste scroll interno,
// FIX/elimina dentro, web+barcode come barra normale, sessione
// bozza: X annulla tutto, Fatto conferma/salva, nessun autosave
// definitivo prima (pasti, personalizzati, temporanei).
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

const radice = new URL('../', import.meta.url);
const leggi = (p) => readFileSync(new URL(p, radice), 'utf8');
const generatore = leggi('components/GeneratoreUnico.js');
const popup = leggi('components/PopupAggiungiAlimento.js');

assert.ok(generatore.includes("import PopupAggiungiAlimento from './PopupAggiungiAlimento';"), 'pop-up + importato');
assert.ok(!generatore.includes('MenuSelezione'), 'vecchio MenuSelezione + eliminato');
assert.ok(generatore.includes('onClick={() => apriPopupPiu(indicePasto)}'), '+ apre sessione pop-up');
assert.ok(generatore.includes('sessionePopup.pasti[sessionePopup.indicePasto].alimenti'), 'lista aggiunti dalla bozza, grammature live');
assert.ok(generatore.includes('placeholder="Cerca alimento…"'), 'barra ricerca nel pasto invariata');
assert.ok(generatore.includes('onClick={() => scegliRisultatoRicerca(indicePasto, a.nome)}'), 'ricerca pasto diretta invariata');
// Sessione bozza
assert.ok(generatore.includes('pasti: copiaProfonda(pasti)'), 'snapshot pasti apertura');
assert.ok(generatore.includes('alimentiPersonalizzati: copiaProfonda(alimentiPersonalizzati)'), 'snapshot personalizzati');
assert.ok(generatore.includes('temporanei: copiaProfonda(temporanei)'), 'snapshot temporanei');
assert.ok(generatore.includes('onAnnulla={annullaSessionePopup}'), 'X annulla sessione');
assert.ok(generatore.includes('onConferma={confermaSessionePopup}'), 'Fatto conferma sessione');
const annulla = generatore.slice(generatore.indexOf('const annullaSessionePopup'), generatore.indexOf('const confermaSessionePopup'));
assert.ok(!annulla.includes('onChange') && !annulla.includes('salvaGiorno') && !annulla.includes('onAlimentiPersonalizzati') && !annulla.includes('setTemporanei'), 'X non salva nulla');
const conferma = generatore.slice(generatore.indexOf('const confermaSessionePopup'), generatore.indexOf('const salvaAlimentoCreato'));
assert.ok(conferma.includes('onAlimentiPersonalizzati(sessione.alimentiPersonalizzati)'), 'Fatto salva personalizzati web/barcode');
assert.ok(conferma.includes('setTemporanei(sessione.temporanei)'), 'Fatto salva temporanei');
assert.ok(conferma.includes('salvaGiorno(sessione.pasti)'), 'Fatto salva pasti bozza');
const esterno = generatore.slice(generatore.indexOf('const usaEsternoInSessione'), generatore.indexOf('const annullaSessionePopup'));
assert.ok(!esterno.includes('onAlimentiPersonalizzati(') && !esterno.includes('setTemporanei('), 'web/barcode in bozza, nessun salvataggio definitivo prima di Fatto');
assert.ok(generatore.includes('generaPastiAutomatici(pastiBozza)'), 'AUTOMATICO ricalcola sincrono sulla bozza');
assert.ok(generatore.includes('onElimina={eliminaInSessione}') && generatore.includes('onCommutaFix={commutaFixInSessione}'), 'elimina/FIX in sessione');
assert.ok(generatore.includes('onUsaEsterno={usaEsternoInSessione}'), 'web/barcode in sessione');

// Pop-up compatto
assert.ok(popup.includes("height: 'auto'"), 'altezza sul contenuto, niente vuoto');
assert.ok(!popup.includes('min(680px'), 'vecchia altezza fissa eliminata');
assert.ok(popup.includes('height: 46') && popup.includes("flex: '0 0 46px'"), 'Fatto 46px fissi, mai dilatato');
assert.ok(popup.includes('onClick={onConferma}'), 'Fatto conferma');
assert.ok(popup.includes('onClick={onAnnulla}'), 'X annulla');
assert.ok(popup.includes("if (e.key === 'Escape') onAnnulla()"), 'Escape annulla come X');
assert.equal((popup.match(/overflowY: 'auto'/g) || []).length, 2, 'liste scroll interno indipendente');
assert.equal((popup.match(/overscrollBehavior: 'contain'/g) || []).length, 2, 'scroll liste non trascina pagina');
assert.ok(popup.includes('maxHeight: 176'), 'lista aggiunti cappata scorrevole');
assert.ok(popup.includes('useBloccoScrollPopupCentrale(true)'), 'scroll pagina bloccato');
// Ricerca completa come barra normale
assert.ok(popup.includes('conCodiceABarre'), 'barra pop-up con codice a barre');
assert.ok(popup.includes('<IconaCodiceABarre'), 'icona barcode identica');
assert.ok(popup.includes('<CodiceABarre aperto={codiceAperto}'), 'scanner dentro pop-up');
assert.ok(popup.includes('<CercaSulWeb ricerca={ricerca.trim()} onUsa={usaEsterno} />'), 'Cerca sul web come barra normale');
assert.ok(popup.includes('cercaAlimenti(ricerca.trim(), tuttiAlimenti, 30)'), 'suggerimenti mentre scrive');
// Flussi
assert.ok(popup.includes("if (!manuale) {\n      onAggiungi(alimento, 100);"), 'AUTOMATICO inserisce subito');
assert.ok(popup.includes('setSelezionato(alimento);') && popup.includes("setGrammi('100');"), 'MANUALE grammatura');
assert.ok(popup.includes('campo.focus();') && popup.includes('campo.select();'), 'grammatura selezionata');
assert.ok(popup.includes('onAggiungi(selezionato, numeroGrammi);'), 'OK aggiunge grammatura scelta');
assert.ok(popup.includes('setSelezionato(esito);'), 'web/barcode MANUALE grammatura + OK');
assert.ok(popup.includes('onAggiungi(esito, 100);'), 'web/barcode AUTOMATICO automatica');
// FIX/elimina dentro
assert.ok(popup.includes('onClick={() => onCommutaFix(idAlimento)}'), 'FIX/sblocca toccabile dentro');
assert.ok(popup.includes('FIX · fissato a mano'), 'etichetta FIX attivo');
assert.ok(popup.includes('onClick={() => { setConfermaEliminaId(null); onElimina(idAlimento); }}'), 'elimina dentro pop-up');
assert.ok(popup.includes('Annulla eliminazione'), 'annulla eliminazione riga');

console.log('test-generatore-popup-piu ok');
