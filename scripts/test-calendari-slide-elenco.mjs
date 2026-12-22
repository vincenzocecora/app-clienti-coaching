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
const calcolatrice = readFileSync(new URL('components/CalcolatriceMacro.js', radice), 'utf8');
const giornate = readFileSync(new URL('components/GiornateSalvate.js', radice), 'utf8');
const editor = readFileSync(new URL('components/SchedaEditor.js', radice), 'utf8');
const generatore = readFileSync(new URL('components/GeneratoreAlimentare.js', radice), 'utf8');
const report = readFileSync(new URL('components/ReportGenerale.js', radice), 'utf8');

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
assert.ok(calendario.indexOf('Elenco clienti attivi') < calendario.indexOf('aria-label="Cliente"'), 'tre lineette a sinistra ricerca');
assert.ok(calendario.includes("'Clienti attivi', elencoAttivi") && calendario.includes("'Clienti disattivati', elencoDisattivati"), 'elenco diviso attivi/disattivati');
assert.ok(calendario.includes("voce.cliente.stato === 'disabled' ? 'Disattivato' : 'Attivo'"), 'stato nei suggerimenti ricerca');

// Riga elenco/ricerca/orario/+ in cima agli appuntamenti, niente
// titolo Aggiungi appuntamento né diciture grigie.
assert.ok(calendario.indexOf('aria-label="Cliente"') < calendario.indexOf('delGiorno.map'), 'riga ricerca sopra appuntamenti');
assert.ok(!calendario.includes('>Aggiungi appuntamento</h4>'), 'titolo eliminato');
for (const dicitura of ['Nel giorno selezionato sopra:', 'Con scheda si sincronizza con il Prossimo check; senza', 'Scorri sul calendario: mese precedente']) {
  assert.ok(!calendario.includes(dicitura), `dicitura grigia eliminata: ${dicitura}`);
}

// Slide mese calendario coach: swipe e tasti laterali stessa via.
assert.ok(css.includes('@keyframes slide-mese-avanti') && css.includes('@keyframes slide-mese-indietro'), 'animazioni slide mese');
assert.ok(calendario.includes('setSlideMese(delta)'), 'slide da cambiaMese (swipe e tasti)');
assert.ok(calendario.includes("meseAnimRef.current?.animate"), 'slide coach senza ricreare griglia');
assert.ok(calendario.includes('onClick={() => cambiaMese(-1)}') && calendario.includes('useSwipeMese(cambiaMese)'), 'tasti e swipe coach stessa via');

// Calcolatrice storico: slide tasti e scorrimento, tasti piccoli
// come pannello coach (40px, carattere 13, gap 3), bordo segue.
assert.ok(calcolatrice.includes('setSlideMeseCalendario(delta)'), 'slide calcolatrice da cambiaMeseCalendario');
assert.ok(calcolatrice.includes("slideMeseCalendario > 0 ? 'slide-mese-avanti'"), 'classe slide calcolatrice');
assert.ok(calcolatrice.includes('cambiaMeseCalendario(-1)') && calcolatrice.includes('cambiaMeseCalendario(1)'), 'tasti e swipe calcolatrice');
assert.ok(calcolatrice.includes('height: 40,'), 'tasti storico altezza pannello coach');
assert.ok(calcolatrice.includes("flex: '1 0 calc((100% - 18px) / 7)'"), 'gap storico compatto');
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
// COACH principale + pop-up cambia data: hook unico, click bloccato.
assert.ok(calendario.includes('useSwipeMese(cambiaMese)') && calendario.includes('useSwipeMese(spostaPopupMese)'), 'coach e popup hook swipe unico');
assert.ok(calendario.includes('swipeMese.clickBloccato()') && calendario.includes('swipeMesePopup.clickBloccato()'), 'click data dopo swipe ignorato coach/popup');
assert.ok(readFileSync(new URL('../lib/swipe-mese-calendario.js', import.meta.url), 'utf8').includes('Math.abs(dx) > 24'), 'tap naturale non sposta griglia sotto il dito');
assert.ok(!calendario.includes('inizioTocco'), 'vecchia regola tocco coach sostituita, niente doppioni');
// Salva diario DATA (Generatore + Giornate Salvate Calcolatrice):
// stesso hook, slide, click giorno bloccato, vecchia regola via.
assert.ok(giornate.includes('useSwipeMese(cambiaMese)'), 'salva diario hook swipe unico');
assert.ok(giornate.includes('swipeMese.clickBloccato()'), 'click giorno dopo swipe ignorato salva diario');
assert.ok(!giornate.includes('dataset.x'), 'vecchia regola dataset salva diario sostituita');
assert.ok(generatore.includes('PopupSalvaDiario'), 'generatore usa popup salva diario unico');
// Sfondo intero solo Salva diario DATA: grigio angoli, bianco centro.
const sfondoSalvaDiario = 'radial-gradient(ellipse at center, #fff 0%, #fff 35%, #b8b8b8 78%, #8f8f8f 100%)';
assert.ok(giornate.includes(sfondoSalvaDiario), 'sfondo radiale calendario salva diario');
assert.ok(!calendario.includes(sfondoSalvaDiario), 'calendario COACH escluso sfondo radiale');
assert.ok(calcolatrice.includes(sfondoSalvaDiario), 'calcolatrice macro stesso sfondo radiale salva diario');
// Salva DATA: Annulla grigio-bianco, tasti mese sopra ai lati del
// titolo senza bordi bianchi, nomi giorni bordeaux; COACH invariato.
assert.ok(css.includes('.popup-centrale-annulla.calendario-annulla') && css.includes('linear-gradient(90deg, #8f8f8f 0%, #fff 30%, #fff 70%, #8f8f8f 100%)'), 'annulla salva data lati grigi bianco centrale');
assert.ok(giornate.includes('popup-centrale-annulla calendario-annulla'), 'annulla salva data classe dedicata');
assert.ok(css.includes('.btn.calendario-mese { background: var(--gradiente-bordeaux); color: #fff; border: none;'), 'tasti mese senza bordi bianchi');
assert.ok(css.includes('width: 32px; height: 32px'), 'tasti mese piccoli');
assert.ok(!giornate.includes("left: -16, top: '50%'") && !giornate.includes("right: -16, top: '50%'"), 'niente tasti mese laterali assoluti');
const intestazioneSalvaData = giornate.slice(giornate.indexOf("justifyContent: 'space-between'"), giornate.indexOf('{...swipeMese.gestori}'));
assert.ok(intestazioneSalvaData.indexOf('Mese precedente') < intestazioneSalvaData.indexOf('popup-centrale-titolo') && intestazioneSalvaData.indexOf('popup-centrale-titolo') < intestazioneSalvaData.indexOf('Mese successivo'), 'tasti mese sopra ai lati del titolo');
assert.ok(giornate.includes("color: '#4d0000' }}>{giorno}"), 'nomi giorni bordeaux salva data');
// Calendario Calcolatrice Macro: pop-up centrale, non pagina intera.
assert.ok(calcolatrice.includes('useBloccoScrollPopupCentrale(calendarioAperto)'), 'scroll/refresh bloccati pop-up calendario calcolatrice');
assert.ok(calcolatrice.includes('data-popup-centrale="1"') && calcolatrice.includes('aria-label="Calendario"'), 'dialog centrale calendario calcolatrice');
assert.ok(calcolatrice.includes('aria-label="Chiudi calendario"') && calcolatrice.includes('>Chiudi</button>'), 'X e Chiudi calendario calcolatrice');
assert.ok(calcolatrice.includes('if (e.target === e.currentTarget) setCalendarioAperto(false)'), 'chiusura fuori pop-up calendario calcolatrice');
assert.ok(calcolatrice.includes('placeholder="Cerca data: GG-MM-AAAA"') && calcolatrice.includes('Giornata compilata') && calcolatrice.includes('testoValori(totaleDataCalendario)'), 'ricerca pallini totale invariati pop-up');
const bloccoCalendarioCalcolatrice = calcolatrice.slice(calcolatrice.indexOf('{calendarioAperto && ('), calcolatrice.indexOf('{reportAperto && ('));
assert.ok(!bloccoCalendarioCalcolatrice.includes('barra-bordeaux-scroll') && !bloccoCalendarioCalcolatrice.includes('maxWidth: 960'), 'niente pagina intera calendario calcolatrice');
// Editor: tre campi data (scheda, nascita, prossimo check) swipe.
assert.equal(editor.split('<CampoDataSwipe').length - 1, 3, 'tre campi data editor swipe mese');
assert.ok(editor.includes('direzioneSwipeMese') && editor.includes('spostaDataMesi'), 'editor regola swipe unica');
// Report: nessun calendario/griglia mese, niente da coprire.
assert.ok(!report.includes('calendario') && !report.includes('type="date"'), 'report senza calendario');
console.log('test-calendari-slide-elenco ok');
