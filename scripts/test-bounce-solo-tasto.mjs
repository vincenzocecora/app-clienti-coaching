// Bounce solo alla pressione del tasto: trascinando una didascalia
// scorrevole dentro un tasto bounce scorre solo il testo, senza
// bounce né click; premendo il tasto senza trascinare il bounce
// parte (al rilascio se il tocco nasce sul testo) e l'azione segue
// a bounce finito, come per gli altri tasti.
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

const leggi = (p) => readFileSync(new URL(`../${p}`, import.meta.url), 'utf8');
const transizione = leggi('components/TransizionePagina.js');
const testoScorrevole = leggi('components/TestoScorrevole.js');

// Il testo in overflow reale si marca da solo: unica sorgente.
assert.ok(
  testoScorrevole.includes(`data-testo-scorrevole={scorrevole ? '1' : undefined}`),
  'TestoScorrevole marca solo il testo realmente scorrevole',
);

// Tocco nato sul testo scorrevole del tasto: bounce in attesa.
assert.ok(
  transizione.includes(`e.target.closest('[data-testo-scorrevole="1"]')`),
  'il gestore unico riconosce il tocco sul testo scorrevole',
);
assert.ok(
  transizione.includes('if (!attesaTesto) avviaBounce(el, true);'),
  'sul testo scorrevole il bounce non parte al pointerdown',
);

// Trascinamento oltre 4px (stessa soglia di TestoScorrevole):
// niente bounce e click soppresso anche tornando al punto iniziale.
assert.ok(transizione.includes('if (distanza > 4) pressione.trascinato = true;'), 'soglia trascinamento testo 4px');
assert.ok(
  transizione.includes('clicDaSopprimereFino.set(pressione.el, Date.now() + 350);'),
  'click dopo trascinamento testo soppresso',
);
assert.ok(
  transizione.includes('if (Date.now() < (clicDaSopprimereFino.get(el) || 0))'),
  'il gestore click onora la soppressione dopo trascinamento',
);

// Semplice pressione senza trascinamento: bounce al rilascio, poi
// azione a bounce finito tramite il click che segue.
assert.ok(
  transizione.includes('Semplice pressione del tasto: bounce ora'),
  'pressione semplice sul testo: bounce al rilascio',
);
assert.ok(transizione.includes('Bounce finito, poi pagina/azione'), 'azione solo a bounce finito, invariata');

// Fuori dal testo scorrevole tutto come prima: bounce al tocco,
// annullato solo da uno scorrimento vero partito dal tasto.
assert.ok(transizione.includes('if (distanza > 12)'), 'scorrimento dal tasto annulla il bounce come prima');
assert.ok(
  transizione.includes("document.addEventListener('pointerdown', tocco, true)"),
  'unico gestore bounce al tocco, nessuna regola duplicata',
);
assert.equal(
  (transizione.match(/classList\.add\('tasto-bounce'\)/g) || []).length,
  1,
  'una sola classe bounce avviata dal gestore unico',
);

console.log('test-bounce-solo-tasto: ok');
