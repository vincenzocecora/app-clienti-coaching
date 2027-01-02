// Tasti veri in pillole (approvato Vincenzo 2026-12-25):
// sistema unico --radius-tasto, eccezioni dichiarate invariati.
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

const leggi = (p) => readFileSync(new URL(`../${p}`, import.meta.url), 'utf8');
const css = leggi('app/globals.css');

assert.ok(css.includes('--radius-tasto: 999px;'), 'radius unico definito una volta');
assert.ok(css.includes('button, .btn { font: inherit; cursor: pointer; border-radius: var(--radius-tasto); }'), 'regola unica tasti veri e link .btn');
assert.ok(!css.includes('.btn { background: var(--gradiente-bordeaux); color: #fff; border: none; border-radius:'), 'vecchio radius .btn eliminato, niente doppione');
assert.ok(css.includes('.popup-centrale-annulla, .popup-centrale-conferma { flex: 1; min-width: 0; border-radius: var(--radius-tasto);'), 'pop-up centrali pillola');
assert.ok(css.includes('border-radius:var(--radius-tasto)!important;background-image:var(--gradiente-argento)'), 'pillola argento ON/OFF/TARGET/DATA/ORA');
assert.ok(css.includes('.card-cliente-coach { --radius-tendina-chiusa: 21px; --radius-tendina-aperta: 8px; }'), 'riga cliente chiusa pillola');
assert.ok(css.includes('.tendina-pillola-riquadro:has(> .tendina-griglia.aperta) { border-radius: var(--radius-tendina-aperta); }'), 'tendine aperte card contenuto, regola unica');
assert.ok(css.includes('.pasto-generatore { --radius-tendina-chiusa: 20px;') && css.includes('.giornate-salvate { --radius-tendina-chiusa: 14px;'), 'pasti e giornate chiusi pillola');

// Definizioni uniche condivise: ON/OFF, azioni, aggiungi, opzioni.
for (const [file, atteso] of [
  ['components/alimentazione-ui.js', "borderRadius: 'var(--radius-tasto)',\n        padding: '6px 9px',\n        minHeight: 38,"],
  ['components/alimentazione-ui.js', "height: 44,\n  borderRadius: 'var(--radius-tasto)',"],
  ['components/TastoAggiungi.js', "borderRadius: 'var(--radius-tasto)',"],
  ['components/MenuSelezione.js', "border: selezionata || evidenziata ? '1px solid #4d0000' : '1px solid #D8D8D8', borderRadius: 'var(--radius-tasto)',"],
  ['components/MenuSelezione.js', "height: 32, minHeight: 32, minWidth: 44, padding: '0 10px', borderRadius: 'var(--radius-tasto)',"],
  ['components/AlimentazioneUnica.js', "borderRadius: 'var(--radius-tasto)',"],
  ['components/ChatUnica.js', "borderRadius: 'var(--radius-tasto)',"],
  ['components/CampanellaNotifiche.js', "borderRadius: 'var(--radius-tasto)', height: altezza"],
  ['components/PulsanteRefresh.js', "borderRadius: 'var(--radius-tasto)', height: 26"],
  ['components/LampadinaIstruzioni.js', "borderRadius: 'var(--radius-tasto)',"],
  ['components/TimerAllenamento.js', "borderRadius: 'var(--radius-tasto)', width: 30"],
]) {
  assert.ok(leggi(file).includes(atteso), `${file}: tasto pillola`);
}

// Eccezioni invariati: campi/ricerca, giorni/settimana, checkbox,
// x eliminazione, cerchi, card/sezioni/contenuti, testate integrate.
assert.ok(css.includes('input, textarea { font: inherit; padding: 6px 8px; border: 1px solid var(--bordo); border-radius: 6px;'), 'campi radius 6');
assert.ok(leggi('components/CampoRicerca.js').includes('borderRadius: 6,'), 'ricerca radius 6');
assert.ok(css.includes('.selezione-settimana-pillola-ferma { position: absolute; left: 50%; top: 50%; z-index: 2; width: 54px; height: 30px; transform: translate(-50%, -50%); border-radius: 999px; background: var(--gradiente-bordeaux); box-shadow: inset 0 0 0 1px #330000, inset 0 2px 0 rgba(255,255,255,.35), inset 0 -2px 3px rgba(0,0,0,.35); pointer-events: none; }'), 'settimana selezionata pillola');
assert.ok(leggi('components/alimentazione-ui.js').includes('borderRadius: 8,\n                    cursor:'), 'giorno calendario radius 8');
assert.ok(leggi('app/coach/page.js').includes('borderRadius: 3,'), 'checkbox radius 3');
assert.ok(leggi('components/PromemoriaPesoCoach.js').includes('borderRadius: 6, cursor: salvataggio'), 'x eliminazione invariata');
assert.ok(leggi('app/cliente/scheda/[id]/page.js').includes("borderRadius: '50%'"), 'cerchi MENU invariati');
assert.ok(css.includes('.card { background: #fff; border: 1px solid var(--bordo); border-radius: 8px;'), 'card contenuto radius 8');
assert.ok(leggi('components/AndamentoPeso.js').includes("borderRadius: aperto ? '6px 6px 0 0' : 6"), 'testata integrata invariata');
assert.ok(leggi('components/MenuSelezione.js').includes("border: '1px solid #b4b4b4', borderRadius: 6,"), 'trigger selezione campo invariato');

console.log('tasti pillole ok');
