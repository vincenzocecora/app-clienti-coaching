// Tendine pillola-riquadro (approvato Vincenzo 2026-12-25):
// passaggio graduale sincronizzato con altezza/contenuto, in
// apertura e chiusura, senza scatto. Sistema unico
// .tendina-pillola-riquadro; radius chiuso finito (meta altezza
// chiusa) perche con 999px il browser tronca e il morph resta
// brusco. Superfici equivalenti: HOME Programmazioni,
// Alimentazione, Chat, riga cliente coach, pasti Generatore e
// GIORNATE SALVATE. Andamento peso e tasto di navigazione, resta
// pillola. Sezioni/database/editor non sono pillola da chiusi
// (testate radius 6/8) e restano invariati.
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

const leggi = (p) => readFileSync(new URL(`../${p}`, import.meta.url), 'utf8');
const css = leggi('app/globals.css');

assert.ok(css.includes('.tendina-pillola-riquadro { --radius-tendina-chiusa: var(--radius-tasto); --radius-tendina-aperta: 8px; border-radius: var(--radius-tendina-chiusa); transition: border-radius var(--durata-tendina) ease; }'), 'sistema unico morph stessa durata tendina');
assert.ok(css.includes('.tendina-griglia { display: grid; grid-template-rows: 0fr; transition: grid-template-rows var(--durata-tendina) ease; }'), 'altezza tendina stessa durata/easing');
assert.ok(css.includes('--radius-tendina-chiusa:35px;--radius-tendina-aperta:18px'), 'Programmazioni/Alimentazione chiuse pillola, aperte card 18');
assert.ok(css.includes('.riquadro-home-bordeaux.riquadro-chat-home{--radius-tendina-chiusa:35px;--radius-tendina-aperta:18px}'), 'Chat chiusa pulita stessa forma altre card, aperta card 18');
assert.ok(css.includes('.tendina-pillola-riquadro:has(> .tendina-griglia.aperta) { border-radius: var(--radius-tendina-aperta); }'), 'aperta riquadro, regola unica per HOME/coach/Generatore');
assert.ok(css.includes('border-radius:var(--radius-tendina-chiusa)!important;transition:border-radius var(--durata-tendina) ease!important'), 'anello bordo Programmazioni/Alimentazione morph sincronizzato');
assert.ok(css.includes('.tendina-griglia { display: grid; grid-template-rows: 0fr; transition: grid-template-rows var(--durata-tendina) ease; }') && css.includes('.home-trasparente .contenuto-home-interno{background-image:var(--gradiente-argento);margin:0 14px 14px;border-radius:8px;padding:10px}') && !css.includes('.riquadro-programmazioni-home>.tendina-griglia:last-child{background-image'), 'Programmazioni cornice interna unica, altezza tendina sincronizzata senza argento a filo');
assert.ok(css.includes('.card-cliente-coach { --radius-tendina-chiusa: 21px; --radius-tendina-aperta: 8px; }'), 'riga cliente chiusa pillola');
assert.ok(!css.includes('.card-cliente-coach[data-tendina-cliente-aperta] { border-radius:'), 'vecchia regola aperta coach eliminata, resta la generica');
assert.ok(!css.includes('.home-trasparente .riquadro-home.tendina-pillola-riquadro:has(.tendina-griglia.aperta){border-radius:'), 'vecchia regola aperta HOME eliminata, resta la generica');
assert.ok(!css.includes('.card-cliente-coach { border-radius: var(--radius-tasto); }'), 'vecchia regola radius riga cliente eliminata');
assert.ok(!css.includes('.home-trasparente .riquadro-home:has(.tendina-griglia.aperta){border-radius:18px}'), 'vecchia regola radius HOME eliminata');

const cliente = leggi('app/cliente/page.js');
assert.equal((cliente.match(/tendina-pillola-riquadro/g) || []).length, 2, 'HOME Programmazioni e Chat nel sistema unico');
assert.ok(cliente.includes('<button className="riquadro-home riquadro-home-bordeaux riquadro-andamento-home" type="button" data-bounce="1" onClick={() => { chiudiTutteTendineHome(); apriVista(\'peso\'); }}'), 'Andamento peso navigazione resta pillola senza morph');
assert.ok(leggi('components/AlimentazioneUnica.js').includes('riquadro-home riquadro-home-bordeaux riquadro-alimentazione tendina-pillola-riquadro'), 'Alimentazione nel sistema unico');
assert.ok(leggi('app/coach/page.js').includes('card card-cliente-coach tendina-pillola-riquadro'), 'riga cliente coach nel sistema unico');
const generatore = leggi('components/GeneratoreUnico.js');
const giornate = leggi('components/GiornateSalvate.js');
const alimentazioneUi = leggi('components/alimentazione-ui.js');
assert.ok(generatore.includes('className="pasto-generatore tendina-pillola-riquadro"'), 'pasti nel sistema unico');
assert.ok(css.includes('.pasto-generatore { --radius-tendina-chiusa: 20px; --radius-tendina-aperta: 8px; border: 2px solid #b4b4b4; margin-bottom: 8px; }'), 'pasto chiuso pillola, aperto riquadro 8');
assert.ok(css.includes('.intestazione-pasto { border-radius: calc(var(--radius-tendina-chiusa) - 2px); padding: 10px 14px; transition: border-radius var(--durata-tendina) ease; }'), 'testata pasto integrata fino ai bordi, morph sincronizzato');
assert.ok(css.includes('.pasto-generatore:has(> .tendina-griglia.aperta) > .intestazione-pasto { border-radius: 6px 6px 0 0; }'), 'pasto aperto testata integrata nel riquadro');
assert.ok(css.includes('.contenuto-pasto { padding: 6px 8px; }'), 'contenuto pasto rientri invariati');
assert.ok(alimentazioneUi.includes('className="intestazione-pasto"') && !alimentazioneUi.includes('stileContornoPasto'), 'vecchio contorno pasto quadrato eliminato');
assert.ok(giornate.includes('className="giornate-salvate tendina-pillola-riquadro"'), 'GIORNATE SALVATE nel sistema unico');
assert.ok(css.includes('.giornate-salvate { --radius-tendina-chiusa: 14px; --radius-tendina-aperta: 8px; border: 2px solid var(--bordeaux); margin-bottom: 8px; overflow: hidden; background: rgba(255,255,255,.55); }'), 'giornate chiuse pillola bordeaux, aperte riquadro 8');
assert.ok(css.includes('.titolo-giornate-salvate { width: 100%; text-align: left; border: none; border-radius: 0;'), 'testata giornate integrata, niente pillola nel quadrato');
assert.ok(!giornate.includes('stileRiquadroSezione') && !giornate.includes('stileTitoloSezione'), 'vecchie regole giornate eliminate');
assert.ok(generatore.includes("border: 'none',\n          borderRadius: 0,\n          padding: '11px 24px',"), 'TOTALE GIORNATA fascia angoli dritti senza contorno, altezza invariata');

// Non equivalenti invariati: testate integrate radius 6/8.
assert.ok(leggi('components/alimentazione-ui.js').includes('borderRadius: 6,'), 'campi/righe radius 6 invariati');
assert.ok(leggi('components/AndamentoPeso.js').includes("borderRadius: aperto ? '6px 6px 0 0' : 6"), 'Andamento peso editor invariato');
assert.ok(leggi('components/NoteGenerali.js').includes("borderRadius: (aperto || noteCoach.length > 0) ? '6px 6px 0 0' : 6"), 'Note generali invariata');
const databaseAlimenti = leggi('components/DatabaseAlimenti.js');
assert.ok(databaseAlimenti.includes('borderRadius: 8, background: GRADIENTE_ARGENTO'), 'riga database riquadro unico argento, niente bianco angoli');
assert.ok(databaseAlimenti.includes("borderRadius: aperto ? '6px 6px 0 0' : 6"), 'testata database raggio concentrico, niente pillola interna');
assert.ok(!databaseAlimenti.includes("background: 'rgba(255,255,255,.55)'"), 'vecchio fondo bianco database eliminato');

console.log('tendine pillola-riquadro ok');
