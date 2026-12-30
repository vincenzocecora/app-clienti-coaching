// Punto 12 (audit 2026-12-23, approvato da Vincenzo): ricerche con
// un solo campo CampoRicerca in tutta l'app. Formula unica
// «Cerca …» con puntini uguali; nel calendario «Cerca o scrivi
// nome…» (nome manuale resta possibile); pannello COACH senza
// etichetta separata. Misura unica h31, font 13, bordo #b4b4b4,
// placeholder grigio #888 senza grassetto. Comportamento unico:
// risultati mentre si scrive, al tocco seleziona tutto, × svuota
// e rimostra tutto, nessun tasto cerca/Invio. Nel pasto barcode
// nello slot sinistro ex + e lente con + a destra nella barra
// (2026-12-30). Vecchie formule/definizioni eliminate.
import assert from 'node:assert/strict';
import { readFileSync, readdirSync } from 'node:fs';

const radice = new URL('../', import.meta.url);
const leggi = (p) => readFileSync(new URL(p, radice), 'utf8');
const campo = leggi('components/CampoRicerca.js');
const css = leggi('app/globals.css');
const pannello = leggi('app/coach/page.js');
const calendario = leggi('components/CalendarioCoach.js');
const database = leggi('components/DatabaseAlimenti.js');
const generatore = leggi('components/GeneratoreUnico.js');
const calcolatrice = leggi('components/GeneratoreUnico.js');

// Definizione unica: misure e colori di sistema, niente grassetto.
for (const regola of [
  'height: 31,',
  'minHeight: 31,',
  'maxHeight: 31,',
  "border: '1px solid #b4b4b4'",
  'borderRadius: 6,',
  'fontSize: 13,',
  'fontWeight: 400,',
  "background: '#fff'",
  "color: '#000'",
  'className="campo-ricerca no-zoom"',
  'autoComplete="off"',
]) {
  assert.ok(campo.includes(regola), `regola unica: ${regola}`);
}
assert.ok(css.includes('.campo-ricerca::placeholder { color: #888; opacity: 1; font-weight: 400; }'), 'placeholder grigio unico, niente grassetto');

// Comportamento unico: seleziona tutto al tocco, × svuota, niente Invio.
assert.ok(campo.includes('onFocus={selezionaTutto}') && campo.includes('onClick={selezionaTutto}'), 'al tocco seleziona tutto');
assert.ok(campo.includes('campo.setSelectionRange(0, campo.value.length)'), 'selezione intero testo');
assert.ok(campo.includes('aria-label="Svuota ricerca"') && campo.includes("onClick={() => onCambia('')}"), '× svuota e rimostra tutto');
assert.ok(campo.includes("if (e.key === 'Enter') e.preventDefault()"), 'nessun Invio da premere');
assert.ok(campo.includes('paddingRight: conIconaDestra ? 66 : 30'), 'spazio per x e lente');
assert.ok(campo.includes('right: conIconaDestra ? 38 : 4'), 'x a sinistra della lente');

// Occorrenze reali dal componente unico, formule uniche.
assert.ok(pannello.includes('<CampoRicerca valore={ricerca} onCambia={setRicerca} placeholder="Cerca cliente…"'), 'pannello: Cerca cliente…');
assert.ok(!pannello.includes('<label>Cerca cliente</label>'), 'pannello: niente etichetta separata');
assert.equal(calendario.split('<CampoRicerca').length - 1, 2, 'calendario: aggiunta + associazione');
assert.ok(calendario.includes('placeholder="Cerca o scrivi nome…"'), 'calendario: nome manuale resta possibile');
assert.ok(calendario.includes('placeholder="Cerca cliente da associare…"'), 'calendario: associazione formula unica');
assert.ok(database.includes('placeholder="Cerca alimento…"'), 'database: Cerca alimento… identico al pasto');
assert.ok(generatore.includes('placeholder="Cerca alimento…"') && generatore.includes('conIconaDestra'), 'Generatore unico: campo unico con lente a destra');
assert.ok(calcolatrice.includes('placeholder="Cerca alimento…"') && calcolatrice.includes('conIconaDestra'), 'Calcolatrice: campo unico con lente a destra');
assert.ok(generatore.includes('<IconaCodiceABarre') && generatore.includes('slotSinistro'), 'barcode slot sinistro ex +, stessa funzione');
assert.ok(!generatore.includes('stileTastoAggiungiPiu') && !campo.includes('conCodiceABarre'), 'tasto + e vecchia prop barcode eliminati');

// Svuotare rimostra tutto: la × passa dallo stesso onCambia di
// chi usa il campo (filtro/suggerimenti tornano completi) e nel
// calendario azzera anche selezione cliente/conferma associazione.
assert.ok(calendario.includes("onCambia={(testo) => setAggiunta({ ...aggiunta, testo, clienteId: '', nomeManuale: '' })}"), '× calendario azzera selezione');
assert.ok(calendario.includes("onCambia={(testo) => setAssocia({ ...associa, testo, confermaId: '' })}"), '× associazione azzera conferma');

// Vecchie formule/definizioni eliminate ovunque in app/components.
function* fileSorgente(dir) {
  for (const e of readdirSync(new URL(dir, radice), { withFileTypes: true })) {
    if (e.isDirectory()) yield* fileSorgente(`${dir}${e.name}/`);
    else if (e.name.endsWith('.js') || e.name.endsWith('.css')) yield `${dir}${e.name}`;
  }
}
for (const dir of ['app/', 'components/']) {
  for (const file of fileSorgente(dir)) {
    const testo = leggi(file);
    for (const vecchia of [
      'placeholder="Nome cliente"',
      'placeholder="Scrivi nome e cognome"',
      'placeholder="Cerca cliente da associare"',
      'placeholder="Cerca alimento..."',
      '<label>Cerca cliente</label>',
      'stileInput',
    ]) {
      assert.ok(!testo.includes(vecchia), `${file}: vecchia regola ${vecchia} eliminata`);
    }
  }
}

console.log('test-punto12-ricerche: ok');
