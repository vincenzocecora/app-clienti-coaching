// Punto 19 audit anomalie 2026-12-23 (approvato da Vincenzo):
// scala grigi unica, un grigio per ruolo. 4 ruoli base
// (#555 secondario, #888 attenuato, #D8D8D8 bordo/chat,
// #F2F2F2 fondo), funzioni dichiarate (#b4b4b4 campo/pasto,
// #bebebe argento, #7f7f7f testo sfumato, #c9c9c9 suggerimenti),
// eccezioni intatte (campanella #d3d3d3, TARGET/DATA-ORA
// #6f6f6f). Vecchi grigi quasi uguali eliminati, nessuna regola
// doppia; questa scansione blocca nuovi grigi fuori scala.
import assert from 'node:assert/strict';
import { readFileSync, readdirSync, statSync } from 'node:fs';

const radice = new URL('../', import.meta.url);
const leggi = (p) => readFileSync(new URL(p, radice), 'utf8');

function fileSorgente(dir) {
  return readdirSync(new URL(dir, radice)).flatMap((nome) => {
    const percorso = `${dir}/${nome}`;
    if (statSync(new URL(percorso, radice)).isDirectory()) return fileSorgente(percorso);
    return /\.(js|css)$/.test(nome) ? [percorso] : [];
  });
}
const sorgenti = ['app', 'components', 'lib'].flatMap(fileSorgente);
assert.ok(sorgenti.length > 50, 'scansione su tutta l’app');

const GRIGI_SCALA = new Set([
  '#000000', '#1c1c1c', '#ffffff',
  '#555555', '#888888', '#d8d8d8', '#f2f2f2',
  '#b4b4b4', '#bebebe', '#7f7f7f', '#c9c9c9',
  '#d3d3d3', '#6f6f6f',
]);
const normalizza = (hex) => {
  const h = hex.toLowerCase();
  return h.length === 4 ? `#${h[1]}${h[1]}${h[2]}${h[2]}${h[3]}${h[3]}` : h;
};
const eGrigio = (hex) => hex.slice(1, 3) === hex.slice(3, 5) && hex.slice(3, 5) === hex.slice(5, 7);

for (const percorso of sorgenti) {
  for (const match of leggi(percorso).matchAll(/#[0-9a-fA-F]{3,8}\b/g)) {
    const colore = normalizza(match[0]);
    if (colore.length === 7 && eGrigio(colore)) {
      assert.ok(GRIGI_SCALA.has(colore), `${percorso}: grigio fuori scala ${match[0]}`);
    }
  }
}

// Vecchi valori quasi uguali eliminati ovunque (accorpamenti
// approvati, inclusi quelli gia fatti al Punto 18).
const tutto = sorgenti.map((p) => leggi(p)).join('\n');
for (const vecchio of ['#666666', '#666', '#8f8f8f', '#b8b8b8', '#bbbbbb', '#bbb', '#c7c7c7', '#c8c8c8', '#d9d9d9', '#dddddd', '#ddd', '#e6e6e6', '#ededed']) {
  assert.ok(!new RegExp(`${vecchio}\\b`, 'i').test(tutto), `vecchio grigio ${vecchio} eliminato`);
}

// Sostituzioni approvate presenti nei loro posti.
const css = leggi('app/globals.css');
assert.ok(css.includes('Scala grigi unica (Punto 19'), 'scala definita in globals.css');
assert.ok(css.includes('linear-gradient(90deg,#888 0%,#fff 30%,#fff 70%,#888 100%)'), 'Accedi/Annulla calendario: lati #888');
assert.ok(css.includes('linear-gradient(90deg,#888 0%,#bebebe 50%,#888 100%)'), 'fascio INFO: lati #888, centro argento');
assert.ok(!css.includes('didascalia-alimentazione') && leggi('components/DidascaliaHome.js').includes("colore = '#fff'"), 'didascalie HOME bianche nel componente unico, vecchia regola CSS eliminata');
assert.ok(!css.includes('calendario-giorno'), 'vecchie classi calendario Calcolatrice eliminate');
assert.ok(css.includes('.home-trasparente .richiesta-notifiche-no { background: #F2F2F2;'), 'tasto NO #F2F2F2');
const schedaCliente = leggi('app/cliente/scheda/[id]/page.js');
assert.ok(schedaCliente.includes("linear-gradient(90deg,#D8D8D8 0%,#ffffff 50%,#D8D8D8 100%)"), 'separatore MENÙ #D8D8D8');
const home = leggi('app/cliente/page.js');
assert.ok(home.includes('fill="#F2F2F2" stroke="#b4b4b4"'), 'piega cartella Programmazioni #F2F2F2');
assert.ok(home.includes('fill="#D8D8D8" stroke="#4d0000"'), 'corpo bilancia Andamento peso #D8D8D8');
assert.ok(leggi('components/TimerAllenamento.js').includes("background: '#F2F2F2', borderRadius: 6"), 'riquadri timer #F2F2F2');

// Eccezioni intatte, solo nei loro posti.
assert.ok(leggi('components/CampanellaNotifiche.js').includes('#d3d3d3'), 'campanella #d3d3d3 intatta');
for (const percorso of sorgenti) {
  // Solo campanella, piu la definizione della scala in globals.css.
  if (percorso !== 'components/CampanellaNotifiche.js' && percorso !== 'app/globals.css') {
    assert.ok(!/#d3d3d3\b/i.test(leggi(percorso)), `${percorso}: #d3d3d3 solo campanella`);
  }
}
assert.ok(!css.includes('etichetta-macro-target-alimentazione'), 'vecchie lettere TARGET #6f6f6f eliminate, intestazioni a colonne');
assert.ok(schedaCliente.includes('<span className="pillola-argento">DATA</span>') && schedaCliente.includes('<span className="pillola-argento">ORA</span>') && !schedaCliente.includes('#6f6f6f'), 'DATA/ORA pillole argento come ON/OFF, vecchio grigio eliminato');

console.log('test-punto19-scala-grigi: ok');
