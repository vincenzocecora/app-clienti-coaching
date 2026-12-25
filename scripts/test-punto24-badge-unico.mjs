// Punto 24 audit anomalie 2026-12-23 (approvato da Vincenzo):
// un solo componente badge, tre ruoli dichiarati: conteggio
// pillola bordeaux/bianco grassetto font 11 (a 0 sparisce),
// etichetta CREATO piccola font 8 stessa famiglia, pallino
// stato unico 10px verde/giallo/rosso (eccezioni Punto 18).
// Numerino icona eccezione dichiarata (lo disegna iPhone);
// pallini pienezza calendario invariati; campanella intatta.
import assert from 'node:assert/strict';
import { readFileSync, readdirSync, statSync } from 'node:fs';

const radice = new URL('../', import.meta.url);
const leggi = (p) => readFileSync(new URL(p, radice), 'utf8');

// Componente unico: tre ruoli, misure e colori esatti.
const badge = leggi('components/Badge.js');
assert.ok(badge.includes('export function BadgeConteggio'), 'ruolo conteggio');
assert.ok(badge.includes('export function BadgeEtichetta'), 'ruolo etichetta');
assert.ok(badge.includes('export function PallinoStato'), 'ruolo stato');
assert.ok(badge.includes('COLORE_BORDEAUX as BORDEAUX') && leggi('lib/gradiente-bordeaux.js').includes("export const COLORE_BORDEAUX = '#4d0000';"), 'bordeaux di sistema definizione unica');
assert.ok(badge.includes('if (n === 0) return null'), 'conteggio a 0 sparisce');
assert.ok(badge.includes("fontSize: 11") && badge.includes('fontWeight: 700'), 'conteggio font 11 grassetto');
assert.ok(badge.includes("padding: '1px 7px'"), 'conteggio pillola stessa misura');
assert.ok(badge.includes('fontSize: 8') && badge.includes('fontWeight: 800'), 'etichetta CREATO font 8');
assert.ok(badge.includes("padding: '1px 5px'"), 'etichetta pillola piccola');
assert.ok(badge.includes('width: 10') && badge.includes('height: 10'), 'pallino stato unico 10px');
assert.ok(!badge.includes('width: 11'), 'niente pallino 11px');
assert.ok(
  badge.includes("from '../lib/colori-stato'")
  && badge.includes('ok: COLORE_STATO_OK')
  && badge.includes('attesa: COLORE_STATO_ATTESA')
  && badge.includes('scaduto: COLORE_STATO_SCADUTO'),
  'stati dalle costanti dichiarate Punto 18',
);
assert.ok(badge.includes("singolare = 'nuovo'") && badge.includes("plurale = 'nuovi'"), 'testo conteggio nuovo/nuovi');

// Pannello COACH: online e conteggi dal componente unico,
// vecchie pillole grigie inline eliminate.
const coach = leggi('app/coach/page.js');
assert.ok(coach.includes("import { BadgeConteggio, PallinoStato } from '../../components/Badge'"), 'pannello importa badge unico');
assert.ok(coach.includes('<PallinoStato stato="ok" titolo="Online adesso"'), 'pallino online unico');
assert.ok(coach.includes('<BadgeConteggio numero={nuoviCheck} />'), 'conteggio cliente unico');
assert.ok(coach.includes('<BadgeConteggio numero={nuoviMacro} />'), 'conteggio macro feedback unico');
assert.ok(!coach.includes("background: '#F2F2F2', color: '#000', borderRadius: 999"), 'vecchie pillole grigie eliminate');
assert.ok(!coach.includes('COLORE_STATO_OK'), 'nessun colore stato sparso nel pannello');

// Calendario COACH: promemoria 10px via componente, stati
// ok/attesa/scaduto, pallini pienezza invariati.
const calendario = leggi('components/CalendarioCoach.js');
assert.ok(calendario.includes("import { PallinoStato } from './Badge'"), 'calendario importa pallino unico');
assert.ok(calendario.includes("? 'ok' : logPromemoria ? 'attesa'"), 'stati promemoria ok/attesa');
assert.ok(calendario.includes("? 'scaduto' : null"), 'stato promemoria scaduto');
assert.ok(calendario.includes('<PallinoStato stato={statoPallino} titolo="Stato promemoria check"'), 'pallino promemoria unico');
assert.ok(!calendario.includes('width: 11, height: 11'), 'vecchio pallino 11px eliminato');
assert.ok(!calendario.includes('COLORE_STATO'), 'nessun colore stato sparso nel calendario');
assert.ok(calendario.includes('palliniPienezza'), 'pallini pienezza calendario invariati');

// CREATO: etichetta unica ovunque, vecchia definizione separata
// in alimentazione-ui eliminata.
for (const [percorso, nome] of [
  ['components/alimentazione-ui.js', 'riga alimento'],
  ['components/DatabaseAlimenti.js', 'Database'],
  ['components/GeneratoreUnico.js', 'alimenti creati Calcolatrice'],
]) {
  const testo = leggi(percorso);
  assert.ok(testo.includes('<BadgeEtichetta>CREATO</BadgeEtichetta>'), `CREATO etichetta unica: ${nome}`);
  assert.ok(!testo.includes('BadgeCreato'), `vecchio BadgeCreato eliminato: ${nome}`);
}

// Numerino icona: eccezione dichiarata, percorso intatto;
// campanella senza badge propri.
const numerino = leggi('lib/numerino-client.js');
assert.ok(numerino.includes('navigator.setAppBadge(n)'), 'numerino icona iPhone intatto');
assert.ok(numerino.includes('navigator.clearAppBadge()'), 'azzeramento numerino intatto');
const campanella = leggi('components/CampanellaNotifiche.js');
assert.ok(!campanella.includes("from './Badge'") && !campanella.includes('BadgeConteggio'), 'campanella intatta');

// Scansione: colori di stato solo nella definizione dichiarata
// e nel componente badge; nessun BadgeCreato residuo.
const ECCEZIONI_COLORE = new Set(['lib/colori-stato.js', 'components/Badge.js']);
function* fileCodice(dir) {
  for (const nome of readdirSync(new URL(dir, radice))) {
    const percorso = `${dir}/${nome}`;
    if (statSync(new URL(percorso, radice)).isDirectory()) yield* fileCodice(percorso);
    else if (/\.js$/.test(nome)) yield percorso;
  }
}
for (const dir of ['app', 'components', 'lib']) {
  for (const percorso of fileCodice(dir)) {
    const testo = leggi(percorso);
    assert.ok(!testo.includes('BadgeCreato'), `BadgeCreato residuo in ${percorso}`);
    if (!ECCEZIONI_COLORE.has(percorso)) {
      assert.ok(!testo.includes('COLORE_STATO'), `colore stato fuori definizione in ${percorso}`);
    }
  }
}

console.log('Punto 24 badge unico: ok');
