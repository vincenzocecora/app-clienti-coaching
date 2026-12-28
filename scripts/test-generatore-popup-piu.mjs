// Pop-up + compatto completo (Vincenzo 2026-12-28): centrato
// nell'area utile sotto TOTALE GIORNATA, bordo superiore almeno
// 8px sotto TOTALE, tastiera aperta tra TOTALE e tastiera,
// altezza sul contenuto con tetto all'area utile, Fatto 46px
// fissi sotto lista, liste scroll interno indipendente,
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
assert.equal((popup.match(/overflowY: 'auto'/g) || []).length, 1, 'lista aggiunti scroll interno');
assert.ok(popup.includes("overflowY: selezionato ? 'visible' : 'auto'"), 'suggerimenti scroll, scheda grammatura intera mai tagliata');
assert.equal((popup.match(/overscrollBehavior: 'contain'/g) || []).length, 2, 'scroll liste non trascina pagina');
assert.ok(!popup.includes('maxHeight: 176') && !popup.includes('maxHeight: 300'), 'vecchi tetti fissi liste eliminati: crescono fino all area utile');
assert.equal((popup.match(/flex: '0 1 auto'/g) || []).length, 2, 'blocco aggiunti e lista aggiunti si restringono nell area utile');
assert.ok(popup.includes("flex: selezionato ? '0 0 auto' : '0 1 auto'"), 'scheda selezionato altezza intera, suggerimenti si restringono');
assert.ok(popup.includes("alignItems: 'center'"), 'riquadro centrato verticalmente nell area utile');
assert.ok(!popup.includes("alignItems: 'flex-start'"), 'vecchia posizione in alto eliminata, nessun duplicato');
assert.ok(popup.includes("maxHeight: '100%'"), 'altezza contenuto con tetto all area utile sotto TOTALE');
assert.ok(!popup.includes("maxHeight: 'calc(100dvh - env(safe-area-inset-top) - 24px)'"), 'vecchio tetto tutta schermata eliminato');
assert.ok(popup.includes("document.querySelector('.totale-giornata-fisso')") && popup.includes('totale.getBoundingClientRect().bottom') && popup.includes('fondoTotale + spostamento + 8'), 'bordo superiore almeno 8px sotto il bordo inferiore reale di TOTALE');
assert.ok(popup.includes('sfondo.style.paddingTop'), 'area utile inizia sotto TOTALE, regola unica');
assert.ok(popup.includes('viewportVisiva?.height') && popup.includes('viewportVisiva?.offsetTop'), 'geometria viewport visiva: tastiera aperta tra TOTALE e tastiera');
assert.ok(popup.includes('bottom: 0') && popup.includes("height: 'auto'"), 'velo tutta altezza layout, niente SALVA fantasma');
assert.ok(popup.includes('fondoTotale + spostamento + 8') && !popup.includes('translate3d'), 'offset viewport contato una sola volta, nessuna accumulazione');
assert.ok(popup.includes("viewportVisiva?.addEventListener('resize', programma") && popup.includes("viewportVisiva?.addEventListener('scroll', programma") && popup.includes('requestAnimationFrame(posiziona)'), 'riposizionamento coalesciato a tastiera che si apre/chiude/scorre');
assert.ok(!popup.includes("addEventListener('focus"), 'nessun ricalcolo su focus: niente salti/ghost');
assert.ok(popup.includes('window.innerHeight - spostamento - altezzaVisiva') && popup.includes('copertaBasso + 12'), 'tastiera aperta: area utile finisce 12px sopra tastiera/accessoria');
assert.ok(generatore.includes('sessionePopup ? { zIndex: 301 } : undefined'), 'TOTALE sopra il velo solo a pop-up + aperto');
assert.ok(generatore.includes("pointerEvents: sessionePopup ? 'none' : 'auto'"), 'REPORT non cliccabile durante la sessione pop-up');
assert.ok(popup.includes('useBloccoScrollPopupCentrale(true)'), 'scroll pagina bloccato');
// Ricerca completa come barra normale
assert.ok(popup.includes('conCodiceABarre'), 'barra pop-up con codice a barre');
assert.ok(popup.includes('<IconaCodiceABarre'), 'icona barcode identica');
assert.ok(popup.includes('<CodiceABarre') && popup.includes('aperto={codiceAperto}'), 'scanner dentro pop-up');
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

// Focus ricerca: Aggiunti scompaiono, dopo inserito ricompaiono
assert.ok(popup.includes('const mostraAggiunti = !ricercaAttiva && !ricerca.trim() && !selezionato && !codiceAperto;'), 'unica regola visibilita Aggiunti');
assert.ok(popup.includes('{mostraAggiunti && ('), 'blocco Aggiunti condizionale, nessun duplicato');
assert.ok(popup.includes('onFocusCapture') && popup.includes("if (e.target.closest('input')) setRicercaAttiva(true);"), 'focus campo ricerca nasconde Aggiunti');
assert.ok(popup.includes('if (testo.trim()) setRicercaAttiva(true);'), 'scrittura ricerca nasconde Aggiunti');
assert.ok((popup.match(/setRicercaAttiva\(false\);/g) || []).length >= 5, 'inserimento MANUALE/AUTOMATICO/web/barcode e chiusure scanner fanno ricomparire Aggiunti');
assert.ok(popup.includes("getAttribute('aria-label') === 'Svuota ricerca'"), 'x svuota ricerca fa ricomparire Aggiunti');

console.log('test-generatore-popup-piu ok');

// Selezione neutra iniziale/ritorno, primo click tastiera pronta
assert.ok(!popup.includes('focalizzaRicerca'), 'autofocus ricerca eliminato: non consuma il primo click');
assert.ok(popup.includes('const ritornaInizialeNeutro'), 'ritorno unico iniziale neutro');
assert.ok((popup.match(/ritornaInizialeNeutro\(\);/g) || []).length >= 4, 'MANUALE/AUTOMATICO/web-barcode/scanner tornano neutri tastiera chiusa');
assert.ok(popup.includes('document.activeElement.blur()'), 'blur chiude tastiera e toglie caret/selezione');
assert.ok(popup.includes('Apertura neutra anche se fuori dal pop-up'), 'apertura senza focus ereditato');

// 3 punti Vincenzo 2026-12-28 (video PR742): primo click
// centro+scrivibile stesso gesto, TOTALE live bozza+anteprima,
// grammature Aggiunti modificabili nel pop-up.
const pointerDown = popup.slice(popup.indexOf('onPointerDownCapture'), popup.indexOf('onFocusCapture'));
assert.ok(!pointerDown.includes('setRicercaAttiva(true)'), 'pointerdown non muove layout a meta gesto: iOS concede focus/tastiera al primo click');
assert.ok(popup.includes('Mai attivare la fase ricerca su pointerdown'), 'regola primo click unico documentata nel codice');
assert.ok(generatore.includes('sessionePopup ? sessionePopup.pasti : pasti'), 'TOTALE live sulla bozza a pop-up aperto');
assert.ok(generatore.includes('sessionePopup && anteprimaPopup ? [anteprimaPopup]'), 'grammatura selezionata prima di OK nel TOTALE live');
assert.ok(generatore.includes('risolviBozzaPopup || risolviAlimento'), 'Na/K TOTALE live dal database bozza');
assert.ok(popup.includes('onAnteprima(selezionato && grammiValidi ? { ...selezionato, grammi: numeroGrammi } : null)'), 'anteprima grammatura in corso, vuota/invalida nessuna');
assert.ok(generatore.includes('onAnteprima={setAnteprimaPopup}'), 'anteprima collegata');
const aggiungi = generatore.slice(generatore.indexOf('const aggiungiInSessione'), generatore.indexOf('const eliminaInSessione'));
assert.ok(aggiungi.includes('setAnteprimaPopup(null);'), 'inserimento azzera anteprima stesso gesto: nessun doppio conteggio');
assert.ok(popup.includes('data-grammi-aggiunti-popup="1"'), 'campo grammi modificabile in lista Aggiunti');
assert.ok(popup.includes('onChange={(e) => onModificaGrammi(idAlimento, pulisciNumeroNonNegativo(e.target.value))}'), 'modifica grammi Aggiunti inline');
assert.ok(popup.includes('Tocca i grammi per modificarli: TOTALE live.'), 'hint grammi modificabili');
assert.ok(generatore.includes('onModificaGrammi={modificaGrammiInSessione}'), 'modifica grammi in sessione collegata');
const modifica = generatore.slice(generatore.indexOf('const modificaGrammiInSessione'), generatore.indexOf('const usaEsternoInSessione'));
assert.ok(modifica.includes("modalitaRef.current === 'automatico'") && modifica.includes('fissato: true, grammiFissati: numeroGrammi'), 'AUTOMATICO modifica grammi fissa alimento');
assert.ok(modifica.includes('if (!valido) return { ...alimento, grammi: valore };'), 'campo svuotato resta testo, ricalcolo bloccato da grammiInModifica');
assert.ok(modifica.includes('{ unisciDuplicati: false }'), 'duplicati non uniti mentre si scrive');
assert.ok(generatore.includes('generaPastiAutomatici(pastiBozza) || pastiBozza'), 'AUTOMATICO ricalcola altri sincrono su bozza, vuoto blocca');
console.log('test-generatore-popup-piu 3 punti ok');
