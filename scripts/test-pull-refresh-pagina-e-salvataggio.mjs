// Punto 3 corretto Vincenzo 2026-12-22: tirando giù scende solo
// il cerchietto refresh sopra la pagina ferma; la pagina non si
// sposta mai e non compare nessuna striscia sopra. Esclusioni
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

// Solo il cerchietto scende, con la stessa distanza di prima.
assert.ok(pull.includes('setDistanza(Math.min(dy * 0.5, 90));'));
assert.ok(pull.includes('transform: `translate(-50%, ${distanza - 52}px)`'));
// Pagina mai spostata: nessuna logica di spostamento pagina e
// nessuna striscia bordeaux sopra.
for (const vietato of ['paginaDaSpostare', 'spostaPagina', 's.pagina', 's.spostata', "document.querySelector('main.container')", 'elemento.style.transform', 'elemento.style.marginTop', "height: distanza, backgroundColor: '#4d0000'"]) {
  assert.ok(!pull.includes(vietato), `niente spostamento pagina: ${vietato}`);
}
// Soglia invariata: sotto torna su morbido, sopra ricarica.
assert.ok(pull.includes('if (s.attivo && s.dy > 70)'));
assert.ok(pull.includes('setDistanza(56);'));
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
