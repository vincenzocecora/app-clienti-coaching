// Tendine velocita uniforme (approvato Vincenzo 2026-12-26,
// dopo GIF prima/dopo): durata dinamica proporzionale
// all'altezza reale del contenuto, min 240 max 450 ms, in
// apertura e chiusura, morph pillola-riquadro sincronizzato
// con la stessa durata. Programmazioni una riga ~240 ms, piu
// righe aumenta da sola; Alimentazione ~340 ms; Chat ~330 ms
// secondo altezza. Sistema unico Tendina per tutte le tendine
// equivalenti; dimensioni/colori/font/spazi/bounce/contenuti
// invariati, campanella/notifiche intatte.
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import {
  DURATA_TENDINA_MIN_MS,
  DURATA_TENDINA_MAX_MS,
  durataTendinaMs,
} from '../lib/movimenti.js';

const leggi = (p) => readFileSync(new URL(`../${p}`, import.meta.url), 'utf8');
const css = leggi('app/globals.css');
const tendina = leggi('components/Tendina.js');
const movimenti = leggi('lib/movimenti.js');

// Formula: minimo, proporzione, tetto, valori limite.
assert.equal(DURATA_TENDINA_MIN_MS, 240, 'minimo 240 ms');
assert.equal(DURATA_TENDINA_MAX_MS, 450, 'massimo 450 ms');
assert.equal(durataTendinaMs(0), 240, 'vuota = minimo');
assert.equal(durataTendinaMs(50), 240, 'Programmazioni una riga ~50px = 240 ms');
assert.equal(durataTendinaMs(95), 270, 'due righe: durata aumenta da sola');
assert.equal(durataTendinaMs(140), 300, 'tre righe: durata aumenta ancora');
assert.ok(durataTendinaMs(185) >= 325 && durataTendinaMs(185) <= 335, 'Chat ~185px circa 330 ms');
assert.equal(durataTendinaMs(200), 340, 'Alimentazione ~200px = 340 ms');
assert.equal(durataTendinaMs(365), 450, 'tetto raggiunto circa 365px');
assert.equal(durataTendinaMs(2000), 450, 'contenuto altissimo resta al tetto');
assert.equal(durataTendinaMs(Number.NaN), 240, 'misura non valida = minimo');
let precedente = 0;
for (let altezza = 0; altezza <= 600; altezza += 10) {
  const durata = durataTendinaMs(altezza);
  assert.ok(durata >= precedente && durata >= 240 && durata <= 450, `monotona e nei limiti a ${altezza}px`);
  precedente = durata;
}

// Vecchia regola fissa eliminata, niente override/duplicati.
assert.ok(!css.includes('--movimento-tendina'), 'vecchia variabile fissa eliminata dal CSS');
assert.ok(!tendina.includes('MOVIMENTO_TENDINA_MS'), 'vecchia costante fissa eliminata da Tendina');
assert.ok(!movimenti.includes('MOVIMENTO_TENDINA_MS'), 'vecchia costante fissa eliminata da movimenti');
assert.equal((css.match(/--durata-tendina:/g) || []).length, 1, '--durata-tendina definita una volta sola');
assert.ok(css.includes('--durata-tendina: .24s;'), 'default = minimo, poi misura reale');

// Altezza e morph stessa durata dinamica ovunque.
for (const regola of [
  '.tendina-griglia { display: grid; grid-template-rows: 0fr; transition: grid-template-rows var(--durata-tendina) ease; }',
  '.tendina-pillola-riquadro { --radius-tendina-chiusa: var(--radius-tasto); --radius-tendina-aperta: 8px; border-radius: var(--radius-tendina-chiusa); transition: border-radius var(--durata-tendina) ease; }',
  '.intestazione-pasto { border-radius: calc(var(--radius-tendina-chiusa) - 2px); padding: 10px 14px; transition: border-radius var(--durata-tendina) ease; }',
  'transition:border-radius var(--durata-tendina) ease!important',
  // Programmazioni: il div:last-child e la .tendina-griglia, la
  // transition include altezza e radius insieme (regressione
  // 2026-12-26: solo border-radius = nessuna animazione).
  '.home-trasparente .riquadro-programmazioni-home>.tendina-griglia:last-child{background-image:var(--gradiente-argento);border-radius:0 0 var(--radius-tendina-chiusa) var(--radius-tendina-chiusa);transition:grid-template-rows var(--durata-tendina) ease,border-radius var(--durata-tendina) ease}',
]) {
  assert.ok(css.includes(regola), `durata dinamica sincronizzata: ${regola.slice(0, 60)}`);
}

// Regressione struttura Programmazioni: nessuna regola CSS che
// puo colpire la .tendina-griglia (selettore con tendina-griglia
// o il div:last-child di Programmazioni) deve dichiarare una
// transition senza grid-template-rows, perche sostituirebbe
// quella della tendina e l'altezza cambierebbe di colpo.
for (const blocco of css.matchAll(/([^{}]+)\{([^{}]*)\}/g)) {
  const selettore = blocco[1].trim();
  const corpo = blocco[2];
  const colpisceGriglia = selettore.includes('.tendina-griglia')
    || selettore.includes('.riquadro-programmazioni-home>.tendina-griglia');
  if (!colpisceGriglia || !corpo.includes('transition')) continue;
  assert.ok(
    corpo.includes('grid-template-rows var(--durata-tendina)'),
    `transition senza altezza sulla griglia tendina: ${selettore.slice(0, 80)}`,
  );
}
assert.ok(!/transition:[^;]*\.45s/.test(css), 'nessuna transizione fissa .45s residua');

// Componente unico: misura reale a apertura e chiusura,
// variabile sul contenitore pillola-riquadro (morph ereditato)
// o sulla griglia (niente contenitori condivisi toccati),
// smontaggio a durata misurata finita.
assert.ok(tendina.includes("import { durataTendinaMs } from '../lib/movimenti';"), 'formula unica importata');
assert.ok(tendina.includes('refInterno.current.scrollHeight'), 'altezza reale del contenuto misurata');
assert.ok(tendina.includes("genitore.classList.contains('tendina-pillola-riquadro') ? genitore : griglia"), 'variabile su contenitore pillola o griglia');
assert.ok(tendina.includes("bersaglio.style.setProperty('--durata-tendina', `${durata}ms`)"), 'durata impostata prima del cambio classe');
assert.equal((tendina.match(/impostaDurata\(\)/g) || []).length, 2, 'misura in apertura e in chiusura');
assert.ok(tendina.includes('setTimeout(() => setMontato(false), durata + 10)'), 'smontaggio dopo durata misurata');
assert.ok(tendina.includes('{montato ? children : null}'), 'contenuto chiuso fuori dal DOM invariato');
assert.ok(tendina.includes('ref.current.inert = !aperto;'), 'inert invariato');

// Superfici equivalenti tutte sullo stesso componente/sistema.
const cliente = leggi('app/cliente/page.js');
assert.ok(cliente.includes('<Tendina aperto={progAperto}>'), 'HOME Programmazioni');
assert.ok(cliente.includes('<Tendina aperto={chatAperta}>'), 'HOME Chat');
assert.ok(leggi('components/AlimentazioneUnica.js').includes('<Tendina aperto={aperto}>'), 'HOME Alimentazione');
const coach = leggi('app/coach/page.js');
assert.ok(coach.includes('<Tendina aperto={aperta}>'), 'riga cliente coach');
assert.ok(coach.includes('card card-cliente-coach tendina-pillola-riquadro'), 'coach morph sincronizzato');
assert.ok(leggi('components/GeneratoreUnico.js').includes('<Tendina aperto={aperto}>'), 'pasti Generatore');
assert.ok(leggi('components/GiornateSalvate.js').includes('<Tendina aperto={aperte}>'), 'Giornate salvate');
assert.ok(leggi('components/AndamentoPeso.js').includes('<Tendina aperto={aperto}>'), 'Andamento peso editor stessa regola');
assert.ok(leggi('components/NoteGenerali.js').includes('<Tendina aperto={aperto}>'), 'Note generali stessa regola');
// Audit completo 2026-12-26: ogni superficie a tendina usa il
// componente unico, nessuna espansione condizionale senza
// animazione (riga Database alimenti corretta).
for (const [file, uso] of [
  ['app/coach/page.js', '<Tendina aperto={!!chatAperte[cliente.id]}>'],
  ['app/coach/page.js', '<Tendina aperto={!!pesiAperti[cliente.id]}>'],
  ['app/coach/page.js', '<Tendina aperto={!!macroAperti[cliente.id]}>'],
  ['app/coach/page.js', '<Tendina aperto={calendarioAperto} className="tendina-barra-coach-fissa">'],
  ['app/coach/page.js', '<Tendina aperto={promemoriaPesoAperto} className="tendina-barra-coach-fissa">'],
  ['app/coach/page.js', '<Tendina aperto={attiviAperti}>'],
  ['app/coach/page.js', '<Tendina aperto={disattivatiAperti}>'],
  ['app/coach/page.js', '<Tendina aperto={cestinoAperto}>'],
  ['app/coach/page.js', '<Tendina aperto={resetAperto}>'],
  ['components/DatabaseAlimenti.js', '<Tendina aperto={aperto}>'],
]) {
  assert.ok(leggi(file).includes(uso), `superficie tendina animata: ${uso}`);
}
const database = leggi('components/DatabaseAlimenti.js');
assert.ok(!database.includes('{aperto && (\n        <div style={{ padding:'), 'dettaglio Database non piu condizionale istantaneo');
assert.ok(database.includes('dettaglioMontato'), 'valori Database restano durante la chiusura');
// La classe extra calendario/promemoria non dichiara transition:
// non puo sostituire quella della griglia.
assert.ok(!/\.tendina-barra-coach-fissa\{[^}]*transition/.test(css), 'barra coach fissa senza transition propria');

// Neighbours invariati: bounce, campanella, radius chiusi.
assert.ok(css.includes('--movimento-tocco: .35s;'), 'bounce invariato');
assert.ok(leggi('components/CampanellaNotifiche.js').includes("className={bounce ? 'tasto-bounce' : undefined}"), 'campanella intatta');
assert.ok(css.includes('--radius-tendina-chiusa:35px;--radius-tendina-aperta:18px'), 'radius HOME invariati');
assert.ok(css.includes('.pasto-generatore { --radius-tendina-chiusa: 20px;'), 'radius pasto invariato');
assert.ok(css.includes('.giornate-salvate { --radius-tendina-chiusa: 14px;'), 'radius giornate invariato');

console.log('tendine velocita uniforme ok');
