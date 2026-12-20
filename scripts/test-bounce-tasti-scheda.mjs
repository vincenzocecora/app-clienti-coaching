// Bounce alla stessa velocità per: cartella Apri, Consigli Elenchi,
// Generatore alimentare, Calcolatrice macro, Dati, Macro & Integrazione
// e Allenamento. Tutti usano lo stesso gestore e la stessa classe CSS
// degli altri tasti bounce; resto invariato.
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

const radice = new URL('../', import.meta.url);
const leggi = (p) => readFileSync(new URL(p, radice), 'utf8');
const home = leggi('app/cliente/page.js');
const scheda = leggi('app/cliente/scheda/[id]/page.js');
const transizione = leggi('components/TransizionePagina.js');
const css = leggi('app/globals.css');

// Homepage Programmazioni: il tasto cartella + Apri entra nel bounce comune.
assert.ok(
  home.includes('<Link href={`/cliente/scheda/${s.id}`} data-bounce="1" aria-label="Apri la scheda"'),
  'cartella Apri con bounce comune',
);
assert.ok(home.includes('</svg>Apri</Link>'), 'dicitura cartella Apri invariata');

// Scheda: i due gruppi generano tutti e sei i tasti richiesti e ciascun
// gruppo usa un unico template con data-bounce, quindi nessun tasto resta fuori.
for (const sezione of ['consigli', 'generatore', 'calcolatrice', 'dati', 'macro', 'allenamento']) {
  assert.ok(scheda.includes(`sezione: '${sezione}'`), `tasto ${sezione} presente`);
}
assert.equal((scheda.match(/data-bounce="1"/g) || []).length, 1, 'bounce rettangolari');
assert.ok(scheda.includes("nomeSezione === 'macro' ? 'tasto-pressione'"), 'pressione solo Macro');
assert.ok(css.includes('.tasto-pressione:active'), 'pressione attiva');
assert.ok(scheda.includes('Consigli<br />Elenchi'), 'Consigli Elenchi invariato');
assert.ok(scheda.includes('Generatore<br />alimentare'), 'Generatore alimentare invariato');
assert.ok(scheda.includes('Calcolatrice<br />macro'), 'Calcolatrice macro invariata');
assert.ok(scheda.includes("testo: 'Dati'"), 'Dati invariato');
assert.ok(scheda.includes('Macro &amp;<br />Integrazione'), 'Macro & Integrazione invariata');
assert.ok(scheda.includes("testo: 'Allenamento'"), 'Allenamento invariato');

// Stessa velocità degli altri bounce: unico gestore globale, unica classe,
// unica durata/curva e stesso ritardo prima dell'azione/navigazione.
assert.ok(transizione.includes("el.dataset.bounce === '1'"), 'gestore bounce comune');
assert.ok(transizione.includes("el.classList.add('tasto-bounce')"), 'classe bounce comune');
assert.ok(transizione.includes('}, 320);'), 'stesso ritardo bounce');
assert.ok(
  css.includes('.tasto-bounce { animation: bounce-tasto .35s cubic-bezier(.34,1.56,.64,1) both; }'),
  'stessa durata e curva bounce',
);
assert.equal((css.match(/\.tasto-bounce\s*\{/g) || []).length, 1, 'nessuna velocità bounce separata');

console.log('test-bounce-tasti-scheda: ok');
