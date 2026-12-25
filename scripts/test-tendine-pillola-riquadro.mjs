// Tendine pillola-riquadro (approvato Vincenzo 2026-12-25):
// passaggio graduale sincronizzato con altezza/contenuto, in
// apertura e chiusura, senza scatto. Sistema unico
// .tendina-pillola-riquadro; radius chiuso finito (meta altezza
// chiusa) perche con 999px il browser tronca e il morph resta
// brusco. Superfici equivalenti: HOME Programmazioni,
// Alimentazione, Chat e riga cliente coach. Andamento peso e
// tasto di navigazione, resta pillola. Pasti/sezioni/database/
// editor non sono pillola da chiusi (testate radius 6/8) e
// restano invariati.
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

const leggi = (p) => readFileSync(new URL(`../${p}`, import.meta.url), 'utf8');
const css = leggi('app/globals.css');

assert.ok(css.includes('.tendina-pillola-riquadro { --radius-tendina-chiusa: var(--radius-tasto); --radius-tendina-aperta: 8px; border-radius: var(--radius-tendina-chiusa); transition: border-radius var(--movimento-tendina) ease; }'), 'sistema unico morph stessa durata tendina');
assert.ok(css.includes('.tendina-griglia { display: grid; grid-template-rows: 0fr; transition: grid-template-rows var(--movimento-tendina) ease; }'), 'altezza tendina stessa durata/easing');
assert.ok(css.includes('--radius-tendina-chiusa:35px;--radius-tendina-aperta:18px'), 'Programmazioni/Alimentazione chiuse pillola, aperte card 18');
assert.ok(css.includes('.home-trasparente .riquadro-home:has(textarea){--radius-tendina-chiusa:52px;--radius-tendina-aperta:18px'), 'Chat chiusa pillola, aperta card 18 non ovale');
assert.ok(css.includes('.home-trasparente .riquadro-home.tendina-pillola-riquadro:has(.tendina-griglia.aperta){border-radius:var(--radius-tendina-aperta)}'), 'HOME aperta riquadro');
assert.ok(css.includes('border-radius:var(--radius-tendina-chiusa)!important;transition:border-radius var(--movimento-tendina) ease!important'), 'anello bordo Programmazioni/Alimentazione morph sincronizzato');
assert.ok(css.includes('border-radius:0 0 var(--radius-tendina-chiusa) var(--radius-tendina-chiusa);transition:border-radius var(--movimento-tendina) ease'), 'fondo argento Programmazioni morph sincronizzato');
assert.ok(css.includes('.card-cliente-coach { --radius-tendina-chiusa: 21px; --radius-tendina-aperta: 8px; }'), 'riga cliente chiusa pillola');
assert.ok(css.includes('.card-cliente-coach[data-tendina-cliente-aperta] { border-radius: var(--radius-tendina-aperta); }'), 'riga cliente aperta card 8');
assert.ok(!css.includes('.card-cliente-coach { border-radius: var(--radius-tasto); }'), 'vecchia regola radius riga cliente eliminata');
assert.ok(!css.includes('.home-trasparente .riquadro-home:has(.tendina-griglia.aperta){border-radius:18px}'), 'vecchia regola radius HOME eliminata');

const cliente = leggi('app/cliente/page.js');
assert.equal((cliente.match(/riquadro-home tendina-pillola-riquadro/g) || []).length, 2, 'HOME Programmazioni e Chat nel sistema unico');
assert.ok(cliente.includes('<button className="riquadro-home" type="button" onClick={() => apriVista(\'peso\')}'), 'Andamento peso navigazione resta pillola senza morph');
assert.ok(leggi('components/AlimentazioneUnica.js').includes('riquadro-home riquadro-alimentazione tendina-pillola-riquadro'), 'Alimentazione nel sistema unico');
assert.ok(leggi('app/coach/page.js').includes('card card-cliente-coach tendina-pillola-riquadro'), 'riga cliente coach nel sistema unico');

// Non equivalenti invariati: testate integrate radius 6/8.
assert.ok(leggi('components/alimentazione-ui.js').includes('borderRadius: 6,'), 'intestazione pasto invariata');
assert.ok(leggi('components/AndamentoPeso.js').includes("borderRadius: aperto ? '6px 6px 0 0' : 6"), 'Andamento peso editor invariato');
assert.ok(leggi('components/NoteGenerali.js').includes("borderRadius: (aperto || noteCoach.length > 0) ? '6px 6px 0 0' : 6"), 'Note generali invariata');
assert.ok(leggi('components/DatabaseAlimenti.js').includes('borderRadius: 8, background:'), 'riga database invariata');

console.log('tendine pillola-riquadro ok');
