// Editor cliente/data dentro schermo; calendario coach tre lineette
// attivi/disattivati, ricerca attivi/disattivati, riga ricerca in
// cima agli appuntamenti senza diciture grigie, slide mese swipe e
// tasti; calendario storico Calcolatrice slide tasti e scorrimento,
// tasti piccoli come pannello coach, bordo inferiore che segue.
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { clientiCalendario, suggerimentiClientiCalendario } from '../lib/calendario-coach.js';
import { clickBloccatoDopoSwipeMese, direzioneSwipeMese, spostaDataMesi } from '../lib/swipe-mese-calendario.js';
const radice = new URL('../', import.meta.url);
const css = readFileSync(new URL('app/globals.css', radice), 'utf8');
const calendario = readFileSync(new URL('components/CalendarioCoach.js', radice), 'utf8');
const calcolatrice = readFileSync(new URL('components/GeneratoreUnico.js', radice), 'utf8');
const giornate = readFileSync(new URL('components/GiornateSalvate.js', radice), 'utf8');
const editor = readFileSync(new URL('components/SchedaEditor.js', radice), 'utf8');
const generatore = readFileSync(new URL('components/GeneratoreUnico.js', radice), 'utf8');
const report = readFileSync(new URL('components/ReportGenerale.js', radice), 'utf8');
const alimentazioneUi = readFileSync(new URL('components/alimentazione-ui.js', radice), 'utf8');

// Editor: data scheda contenuta nello schermo.
assert.ok(css.includes('grid-template-columns: minmax(0, 1fr) minmax(0, 138px)'), 'data scheda contenuta dentro schermo');
assert.ok(css.includes('grid-template-columns: minmax(0, 138px) minmax(0, 138px) 24px'), 'prossimo data/orario stessa dimensione');
assert.equal(calendario.split('<TastoOrarioScroll').length - 1, 1, 'scroll solo aggiunta, pop-up elenco');
assert.ok(!calendario.includes('RotellaOrario'), 'niente rotella orario fissati');
assert.ok(css.includes('.griglia-cliente-data-editor > div { min-width: 0; }'), 'colonne cliente/data contenute');

// Ricerca calendario: attivi e disattivati, mai pending/cestinati.
const clienti = [
  { id: '1', nome: 'Mario Attivo', email: 'a@x.it', ruolo: 'cliente', stato: 'approved' },
  { id: '2', nome: 'Mario Disattivato', email: 'd@x.it', ruolo: 'cliente', stato: 'disabled' },
  { id: '3', nome: 'Mario Attesa', email: 'p@x.it', ruolo: 'cliente', stato: 'pending' },
];
const voci = clientiCalendario(clienti, [], []);
assert.deepEqual(voci.map((v) => v.cliente.id), ['1', '2'], 'elenco solo attivi e disattivati');
assert.deepEqual(suggerimentiClientiCalendario(voci, 'Mario').map((v) => v.cliente.id), ['1', '2'], 'ricerca attivi e disattivati');

// Tre lineette a sinistra della ricerca, elenco diviso.
assert.ok(calendario.includes('aria-label="Elenco clienti attivi e disattivati"'), 'tasto tre lineette');
assert.ok(calendario.indexOf('Elenco clienti attivi') < calendario.indexOf('ariaLabel="Cliente"'), 'tre lineette a sinistra ricerca');
assert.ok(calendario.includes("'Clienti attivi', elencoAttivi") && calendario.includes("'Clienti disattivati', elencoDisattivati"), 'elenco diviso attivi/disattivati');
assert.ok(calendario.includes("voce.cliente.stato === 'disabled' ? 'Disattivato' : 'Attivo'"), 'stato nei suggerimenti ricerca');

// Riga elenco/ricerca/orario/+ in cima agli appuntamenti, niente
// titolo Aggiungi appuntamento né diciture grigie.
assert.ok(calendario.indexOf('ariaLabel="Cliente"') < calendario.indexOf('delGiorno.map'), 'riga ricerca sopra appuntamenti');
assert.ok(!calendario.includes('>Aggiungi appuntamento</h4>'), 'titolo eliminato');
for (const dicitura of ['Nel giorno selezionato sopra:', 'Con scheda si sincronizza con il Prossimo check; senza', 'Scorri sul calendario: mese precedente']) {
  assert.ok(!calendario.includes(dicitura), `dicitura grigia eliminata: ${dicitura}`);
}

// Slide mese calendario coach: swipe e tasti laterali stessa via.
assert.ok(css.includes('@keyframes slide-mese-avanti') && css.includes('@keyframes slide-mese-indietro'), 'animazioni slide mese');
assert.ok(!calendario.includes('setSlideMese'), 'stato slide morto eliminato, animazione diretta');
assert.ok(calendario.includes("meseAnimRef.current?.animate"), 'slide coach senza ricreare griglia');
assert.ok(calendario.includes('onClick={() => cambiaMese(-1)}') && calendario.includes('useSwipeMese(cambiaMese)'), 'tasti e swipe coach stessa via');

// Calcolatrice storico: slide tasti e scorrimento, tasti piccoli
// come pannello coach (40px, carattere 13, gap 3), bordo segue.
assert.ok(calcolatrice.includes('setSlideMeseCalendario(delta)'), 'slide calcolatrice da cambiaMeseCalendario');
assert.ok(calcolatrice.includes("slideMeseCalendario > 0 ? 'slide-mese-avanti'"), 'classe slide calcolatrice');
assert.ok(calcolatrice.includes('cambiaMeseCalendario(-1)') && calcolatrice.includes('cambiaMeseCalendario(1)'), 'tasti e swipe calcolatrice');
assert.ok(alimentazioneUi.includes('height: 40,'), 'A15 celle calendario cliente altezza 40 unica');
assert.ok(alimentazioneUi.includes("gridTemplateColumns: 'repeat(7,1fr)', gap: 4"), 'A15 griglia calendario cliente gap 4');
// Swipe mese-mese su OGNI calendario (Vincenzo 2026-12-22):
// regola pura unica, un gesto = un mese, verticale mai.
assert.equal(direzioneSwipeMese(-55, 0), 1, 'sinistra mese successivo');
assert.equal(direzioneSwipeMese(55, 0), -1, 'destra mese precedente');
assert.equal(direzioneSwipeMese(-54, 0), 0, 'sotto soglia niente');
assert.equal(direzioneSwipeMese(-80, 90), 0, 'verticale dominante niente (scroll/pull-refresh)');
assert.equal(direzioneSwipeMese(-300, 0), 1, 'swipe lungo un solo mese');
assert.equal(clickBloccatoDopoSwipeMese(20, 2), false, 'tap con piccolo movimento seleziona data cambia data');
assert.equal(clickBloccatoDopoSwipeMese(-54, 0), false, 'sotto soglia click non bloccato');
assert.equal(clickBloccatoDopoSwipeMese(-55, 0), true, 'swipe mese vero click bloccato');
assert.equal(clickBloccatoDopoSwipeMese(-80, 90), false, 'verticale click non bloccato');
assert.equal(spostaDataMesi('2026-01-31', 1), '2026-02-28', '31 gen -> 28 feb');
assert.equal(spostaDataMesi('2028-01-31', 1), '2028-02-29', 'bisestile 29 feb');
assert.equal(spostaDataMesi('2026-12-15', 1), '2027-01-15', 'cambio anno avanti');
assert.equal(spostaDataMesi('2026-01-15', -1), '2025-12-15', 'cambio anno indietro');
assert.equal(spostaDataMesi('', 1), '', 'vuota resta vuota in helper');
// COACH base: hook unico, click bloccato, niente pop-up.
assert.ok(calendario.includes('useSwipeMese(cambiaMese)') && !calendario.includes('spostaPopupMese'), 'coach hook swipe unico senza pop-up');
assert.ok(calendario.includes('swipeMese.clickBloccato()') && !calendario.includes('swipeMesePopup'), 'click dopo swipe ignorato, niente swipe pop-up');
assert.ok(readFileSync(new URL('../lib/swipe-mese-calendario.js', import.meta.url), 'utf8').includes('Math.abs(dx) > 24'), 'tap naturale non sposta griglia sotto il dito');
assert.ok(!calendario.includes('inizioTocco'), 'vecchia regola tocco coach sostituita, niente doppioni');
// Salva diario DATA (Generatore + Giornate Salvate Calcolatrice):
// stesso hook, slide, click giorno bloccato, vecchia regola via.
assert.ok(giornate.includes('useSwipeMese(cambiaMese)'), 'salva diario hook swipe unico');
assert.ok(giornate.includes('swipeMese.clickBloccato()'), 'click giorno dopo swipe ignorato salva diario');
assert.ok(!giornate.includes('dataset.x'), 'vecchia regola dataset salva diario sostituita');
assert.ok(!generatore.includes('PopupSalvaDiario') && giornate.includes('function PopupSalvaDiario'), 'popup CARICA solo nelle giornate salvate, SALVA IN DATA eliminato');
// A15/A16: CalendarioCliente unico, scocca argento orizzontale
// (radiale grigio sostituito), Salva DATA e Calcolatrice varianti;
// calendario COACH escluso.
assert.ok(giornate.includes('<CalendarioCliente') && calcolatrice.includes('<CalendarioCliente'), 'calendario cliente unico salva data e calcolatrice');
assert.ok(alimentazioneUi.includes('background: GRADIENTE_ARGENTO'), 'scocca argento orizzontale');
assert.ok(!giornate.includes('radial-gradient') && !calcolatrice.includes('radial-gradient'), 'vecchio radiale calendario eliminato');
assert.ok(!calendario.includes('CalendarioCliente'), 'calendario COACH escluso dal CalendarioCliente');
// Salva DATA: Annulla bianco come Chiudi, frecce chevron nude sopra
// nella riga titolo mai laterali, nomi giorni bordeaux.
assert.ok(giornate.includes('frecceNelTitolo') && giornate.includes('testoChiusura="Annulla"'), 'salva data frecce nel titolo e Annulla');
assert.ok(alimentazioneUi.includes('className="popup-centrale-annulla"'), 'Annulla/Chiudi bianco pillola font 15 da classe unica');
assert.ok(alimentazioneUi.includes('width: 32,\n        height: 32,'), 'freccia navigazione area tocco 32');
assert.ok(!giornate.includes("left: -16, top: '50%'") && !giornate.includes("right: -16, top: '50%'"), 'niente tasti mese laterali assoluti');
assert.ok(alimentazioneUi.includes("fontSize: 11, fontWeight: 800, color: BORDEAUX"), 'nomi giorni bordeaux calendario cliente');
// Calendario Calcolatrice Macro: pop-up centrale, non pagina intera.
assert.ok(calcolatrice.includes('useBloccoScrollPopupCentrale(calendarioAperto)'), 'scroll/refresh bloccati pop-up calendario calcolatrice');
assert.ok(alimentazioneUi.includes('data-popup-centrale="1"') && calcolatrice.includes('ariaLabel="Calendario"'), 'dialog centrale calendario calcolatrice');
assert.ok(alimentazioneUi.includes('aria-label="Chiudi calendario"') && calcolatrice.includes('testoChiusura="Chiudi"'), 'X e Chiudi calendario calcolatrice');
assert.ok(calcolatrice.includes('if (e.target === e.currentTarget) chiudiCalendario()'), 'chiusura fuori pop-up calendario calcolatrice');
// Calendario macro a due tocchi: primo tocco mostra solo i dati
// nel riepilogo (calendario aperto, giornata non selezionata),
// secondo tocco sulla stessa data seleziona e chiude; altra data
// o cambio mese ricominciano dal primo tocco.
assert.ok(calcolatrice.includes('const [dataProntaCalendario, setDataProntaCalendario] = useState(null);'), 'stato primo tocco calendario macro');
assert.ok(calcolatrice.includes('if (iso !== dataProntaCalendario) {\n      setDataCalendario(iso);\n      setDataProntaCalendario(iso);\n      return;\n    }'), 'primo tocco mostra dati senza selezionare');
assert.ok(calcolatrice.includes('cambiaGiorno(iso);\n    chiudiCalendario();'), 'secondo tocco stessa data seleziona MANUALE e chiude');
assert.ok(!calcolatrice.includes('apriDataCalendario'), 'vecchia selezione immediata calendario macro eliminata');
assert.ok(calcolatrice.includes('selezionata: iso === dataSelezionata') && calcolatrice.includes('pronta: iso === dataProntaCalendario'), 'giornata selezionata distinta da anteprima primo tocco');
assert.ok(alimentazioneUi.includes("boxShadow: cella.pronta ? 'inset 0 0 0 2px #fff' : undefined"), 'cella pronta primo tocco visibile');
assert.ok(calcolatrice.includes('const cambiaMeseCalendario = (delta) => {\n    setDataProntaCalendario(null);'), 'cambio mese azzera primo tocco');
assert.ok(!calcolatrice.includes('Cerca data') && !calcolatrice.includes('ricercaData') && calcolatrice.includes('Giornata compilata') && calcolatrice.includes('<ValoriKCPG valori={totaleDataCalendario} />'), 'ricerca data eliminata, pallini e totale invariati pop-up');
const bloccoCalendarioCalcolatrice = calcolatrice.slice(calcolatrice.indexOf('{calendarioAperto && ('), calcolatrice.indexOf('{reportAperto && ('));
assert.ok(!bloccoCalendarioCalcolatrice.includes('barra-bordeaux-scroll') && !bloccoCalendarioCalcolatrice.includes('maxWidth: 960'), 'niente pagina intera calendario calcolatrice');
// Punto 4, calendari a griglia a due tocchi, una sola regola:
// Salva diario su DATA come COACH e macro — primo tocco giorno
// pronto con avviso di sovrascrittura visibile nel calendario,
// secondo tocco sullo stesso giorno salva; altro giorno o cambio
// mese ricominciano. Niente pop-up centrale dopo il calendario.
// Eccezioni dichiarate: striscia date
// Calcolatrice immediata e campo data editor (sotto).
assert.ok(giornate.includes('const [dataPronta, setDataPronta] = useState(null);'), 'stato primo tocco salva diario su data');
assert.ok(giornate.includes('if (data !== dataPronta) { setDataPronta(data); return; }'), 'primo tocco salva diario prepara senza salvare');
assert.ok(giornate.includes('try { onSalvaDiario(giornata, data); } finally { onChiudi(); }'), 'secondo tocco stesso giorno salva diario e chiude affidabile');
assert.ok(giornate.includes('pronta: data === dataPronta'), 'giorno pronto salva diario distinto');
assert.ok(giornate.includes('Altri dati segnati nel diario di questa data saranno sovrascritti. Tocca di nuovo lo stesso giorno per salvare.'), 'avviso sovrascrittura visibile nel calendario salva diario');
assert.ok(!giornate.includes('setConferma(data)'), 'vecchio pop-up centrale dopo calendario salva diario eliminato');
assert.ok(!giornate.includes('modoIniziale') && !giornate.includes("'OGGI'"), 'vecchia voce salva su oggi eliminata, resta solo salva su data');
assert.ok(giornate.includes('const cambiaMese = (delta) => {\n    setDataPronta(null);'), 'cambio mese azzera giorno pronto salva diario');
// Stesso segno giorno pronto ovunque: bordo bordeaux, fondo
// grigio, anello interno bianco; in CalendarioCliente vince
// sulla giornata selezionata piena, nel COACH idem.
assert.ok(alimentazioneUi.includes('background: cella.pronta ? GRIGIO_FONDO : cella.selezionata ? GRADIENTE_BORDEAUX'), 'segno pronta calendario cliente vince su selezionata');
assert.ok(alimentazioneUi.includes('color: cella.pronta ? BORDEAUX : cella.selezionata'), 'testo pronta bordeaux calendario cliente');
assert.ok(calendario.includes("border: spostamento?.dataPronta === iso ? '2px solid #4d0000'"), 'bordo pronta calendario coach');
assert.ok(calendario.includes("background: spostamento?.dataPronta === iso ? '#F2F2F2'"), 'fondo grigio pronta calendario coach');
// Editor: tre campi data (scheda, nascita, prossimo check) swipe.
assert.equal(editor.split('<CampoDataSwipe').length - 1, 3, 'tre campi data editor swipe mese');
assert.ok(editor.includes('direzioneSwipeMese') && editor.includes('spostaDataMesi'), 'editor regola swipe unica');
// Report: nessun calendario/griglia mese, niente da coprire.
assert.ok(!report.includes('calendario') && !report.includes('type="date"'), 'report senza calendario');
console.log('test-calendari-slide-elenco ok');
