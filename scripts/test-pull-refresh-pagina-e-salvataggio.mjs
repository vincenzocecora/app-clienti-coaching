// Punto 3: abbassando la pagina dall'alto scende anche la pagina
// insieme al cerchietto refresh, sopra bordeaux continuo niente
// bianco, su tutte le pagine col pull-refresh attivo, esclusioni
// esistenti invariate (pop-up centrali/sul posto, testo
// scorrevole, P/D/M, timer).
// Punto 12: tasto aggiorna e pull-refresh salvano le modifiche in
// attesa (debounce diario/scheda) prima di ricaricare.
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

const radice = new URL('../', import.meta.url);
const leggi = (p) => readFileSync(new URL(p, radice), 'utf8');
const pull = leggi('components/PullRefresh.js');
const pulsante = leggi('components/PulsanteRefresh.js');
const refresh = leggi('lib/refresh-pagina.js');

// Pagina e cerchietto scendono insieme, stessa distanza.
assert.ok(pull.includes('const px = Math.min(dy * 0.5, 90);'));
assert.ok(pull.includes('setDistanza(px);'));
assert.ok(pull.includes('spostaPagina(px);'));
// Schermate a tutto schermo: si sposta il riquadro fisso; pagine
// normali: margine superiore del main (filigrana/pop-up fissi non
// saltano).
assert.ok(pull.includes("window.getComputedStyle(nodo).position === 'fixed'"));
assert.ok(pull.includes("document.querySelector('main.container')"));
assert.ok(pull.includes("elemento.style.transform = px ? `translateY(${px}px)` : '';"));
assert.ok(pull.includes("elemento.style.marginTop = px ? `${px}px` : '';"));
// Sopra bordeaux continuo colore barra, niente bianco.
assert.ok(pull.includes("height: distanza, backgroundColor: '#4d0000'"));
// Sotto soglia la pagina torna su morbida; sopra soglia ricarica.
assert.ok(pull.includes('spostaPagina(56, true);'));
assert.ok(pull.includes('tornaSu();'));
// Esclusioni esistenti invariate.
assert.ok(pull.includes('[data-popup-sul-posto], [data-popup-centrale="1"], .popup-centrale'));
assert.ok(pull.includes('[data-no-pull-refresh]'));
assert.ok(pull.includes('[data-rotella-peso], [data-rotella-timer]'));
assert.ok(pull.includes("document.querySelector('[data-popup-centrale=\"1\"], .popup-centrale')"));

// Tasto aggiorna e pull-refresh: stessa ricarica dopo salvataggi.
assert.ok(pulsante.includes('ricaricaPaginaDopoSalvataggi()'));
assert.ok(!pulsante.includes('window.location.reload()'));
assert.ok(pull.includes('ricaricaPaginaDopoSalvataggi({ ritardoMinimo: 250 })'));
// Chi ha debounce ascolta e mette la promessa in dettaglio.promesse.
for (const [file, uso] of [
  ['components/AlimentazioneUnica.js', 'e.detail.promesse.push(salva())'],
  ['app/cliente/scheda/[id]/page.js', 'e.detail.promesse.push(salva())'],
  ['app/coach/scheda/[id]/page.js', 'e.detail.promesse.push((async () => {'],
]) {
  assert.ok(leggi(file).includes(uso), `${file} salva prima del refresh`);
  assert.ok(leggi(file).includes("window.addEventListener('prima-pull-refresh', gestisci);"), file);
}
// Alimentazione: anche salvataggio già in corso aspettato, timer
// debounce azzerato.
const alimentazione = leggi('components/AlimentazioneUnica.js');
assert.ok(alimentazione.includes('if (sporcoRef.current || salvataggioInCorsoRef.current)'));
assert.ok(alimentazione.includes('clearTimeout(timerRef.current); timerRef.current = null;'));

// Comportamento helper: aspetta tutti i salvataggi, poi ricarica;
// un salvataggio in errore non blocca il reload.
const ascoltatori = [];
let ricariche = 0;
globalThis.window = {
  addEventListener: (nome, fn) => ascoltatori.push([nome, fn]),
  dispatchEvent: (evento) => {
    ascoltatori.filter(([nome]) => nome === evento.type).forEach(([, fn]) => fn(evento));
    return true;
  },
  location: { reload: () => { ricariche += 1; } },
};
const { ricaricaPaginaDopoSalvataggi } = await import('../lib/refresh-pagina.js');
let salvato = false;
window.addEventListener('prima-pull-refresh', (e) => {
  e.detail.promesse.push(new Promise((risolvi) => setTimeout(() => { salvato = true; risolvi(); }, 30)));
  e.detail.promesse.push(Promise.reject(new Error('offline')));
});
await ricaricaPaginaDopoSalvataggi();
assert.equal(salvato, true, 'salvataggio in attesa completato prima del reload');
assert.equal(ricariche, 1);

console.log('test-pull-refresh-pagina-e-salvataggio: ok');
