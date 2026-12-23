// Punto 18 audit anomalie 2026-12-23 (approvato da Vincenzo):
// solo colori ufficiali di sistema. Vecchi valori non ufficiali
// sostituiti, nessuna regola doppia; eccezioni funzionali
// dichiarate con una sola definizione (segnali di stato in
// lib/colori-stato.js, verde/rosso avvisi fissi Punto 1, pixel
// slide INFO). Questa scansione blocca ogni colore non dichiarato.
import assert from 'node:assert/strict';
import { readFileSync, readdirSync, statSync } from 'node:fs';
import { COLORE_STATO_ATTESA, COLORE_STATO_OK, COLORE_STATO_SCADUTO } from '../lib/colori-stato.js';

assert.equal(COLORE_STATO_OK, '#22c55e');
assert.equal(COLORE_STATO_ATTESA, '#eab308');
assert.equal(COLORE_STATO_SCADUTO, '#dc2626');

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

// Palette ufficiale: bordeaux e gradiente, nero/bianco, scala
// grigi unica Punto 19 (4 ruoli base, funzioni dichiarate,
// eccezioni campanella e TARGET/DATA-ORA) ed errore coach #8a1f1f.
const PALETTE = new Set([
  '#ffffff', '#000000', '#1c1c1c',
  '#4d0000', '#6b0f0f', '#330000', '#8a1f1f',
  '#555555', '#888888', '#d8d8d8', '#f2f2f2',
  '#bebebe', '#b4b4b4', '#6f6f6f',
  '#7f7f7f', '#d3d3d3', '#c9c9c9',
]);
// Eccezioni dichiarate: ammesse solo nel loro unico file.
const ECCEZIONI = new Map([
  ['#22c55e', 'lib/colori-stato.js'],
  ['#eab308', 'lib/colori-stato.js'],
  ['#dc2626', 'lib/colori-stato.js'],
  ['#e6f4ea', 'app/globals.css'],
  ['#2e7d32', 'app/globals.css'],
  ['#fde8e8', 'app/globals.css'],
  ['#b91c1c', 'app/globals.css'],
  ['#4c0000', 'lib/info-slide-fondo.js'],
  ['#360000', 'lib/info-slide-fondo.js'],
]);
const normalizza = (hex) => {
  const h = hex.toLowerCase();
  return h.length === 4 ? `#${h[1]}${h[1]}${h[2]}${h[2]}${h[3]}${h[3]}` : h;
};
// rgba ammessi: ombre/veli nero e bianco, argento #bebebe e
// bordeaux scuro #330000 trasparenti. Velo campanella rgba(26,0,0)
// eccezione dichiarata: campanella intatta, solo in quel file.
const RGBA_AMMESSI = new Set(['0,0,0', '255,255,255', '190,190,190', '51,0,0']);

for (const percorso of sorgenti) {
  const testo = leggi(percorso);
  for (const match of testo.matchAll(/#[0-9a-fA-F]{3,8}\b/g)) {
    const colore = normalizza(match[0]);
    assert.ok(
      PALETTE.has(colore) || ECCEZIONI.get(colore) === percorso,
      `${percorso}: colore non ufficiale ${match[0]}`,
    );
  }
  for (const match of testo.matchAll(/rgba?\(\s*(\d+)\s*,\s*(\d+)\s*,\s*(\d+)/g)) {
    const rgb = `${match[1]},${match[2]},${match[3]}`;
    assert.ok(
      RGBA_AMMESSI.has(rgb) || (rgb === '26,0,0' && percorso === 'components/CampanellaNotifiche.js'),
      `${percorso}: rgba non ufficiale ${match[0]}`,
    );
  }
}

// Vecchi valori eliminati ovunque, sostituzioni approvate presenti.
const tutto = sorgenti.map((p) => leggi(p)).join('\n');
for (const vecchio of ['#7a1a1a', '#230000', '#1a0000', '#c00000', '#8a6a6a', '#e8d6d6', '#b8b8b8', '#c8c8c8', '#ddd', '#bbb', '#666', '#333']) {
  assert.ok(!new RegExp(`${vecchio}\\b`, 'i').test(tutto), `vecchio colore ${vecchio} eliminato`);
}
const css = leggi('app/globals.css');
assert.equal((css.match(/#6b0f0f !important/g) || []).length, 4, 'autofill login #6b0f0f');
assert.ok(css.includes('linear-gradient(90deg,#888 0%,#bebebe 50%,#888 100%)'), 'fascio INFO argento ufficiale');
assert.ok(css.includes('.home-trasparente .riquadro-home:first-child>div:last-child span{color:#330000!important}'), 'testo HOME #330000');
assert.ok(leggi('app/cliente/page.js').includes('stroke="#4d0000" strokeWidth="4"'), 'lancetta peso bordeaux logo');
assert.ok(leggi('components/AvvisiFissi.js').includes("border: '1px solid #330000'"), 'bordo pastiglia Offline #330000');
assert.ok(leggi('components/alimentazione-ui.js').includes("VALORI_SU_BORDEAUX = '#D8D8D8'"), 'valori su bordeaux #D8D8D8');
assert.ok(leggi('components/GeneratoreUnico.js').includes("linear-gradient(90deg,#D8D8D8 0%,#fff 100%)"), 'mini-barra totale #D8D8D8 su bordeaux');
for (const f of ['components/PullRefresh.js', 'components/TransizionePagina.js']) {
  assert.ok(leggi(f).includes("'1px solid #D8D8D8'"), `${f}: bordo rotella #D8D8D8`);
}
assert.ok(leggi('components/TimerAllenamento.js').includes("color: n === valore ? '#4d0000' : '#c9c9c9'"), 'numeri timer #c9c9c9 dichiarato');
assert.ok(leggi('components/Contatti.js').includes("chiaro ? '#D8D8D8' : '#555555'"), 'contatti #D8D8D8 su bordeaux, #555555 su chiaro (Punto 23)');
const alimentazione = leggi('components/AlimentazioneUnica.js');
assert.ok(alimentazione.includes("color: '#1c1c1c'") && alimentazione.includes("color: '#555'"), 'Consigli nero sistema, data #555');
const calendario = leggi('components/CalendarioCoach.js');
assert.ok((calendario.match(/color: '#888'/g) || []).length >= 2, 'storico calendario #888');

// Segnali di stato: una sola definizione, usati dalle costanti
// solo dal pallino unico Punto 24.
const badge = leggi('components/Badge.js');
assert.ok(
  badge.includes('ok: COLORE_STATO_OK') && badge.includes('attesa: COLORE_STATO_ATTESA') && badge.includes('scaduto: COLORE_STATO_SCADUTO'),
  'stati dalla definizione unica nel badge unico',
);
assert.ok(leggi('app/coach/page.js').includes('<PallinoStato stato="ok"'), 'online pallino unico');
assert.ok(calendario.includes('<PallinoStato stato={statoPallino}'), 'promemoria pallino unico');

console.log('test-punto18-colori-ufficiali: ok');
