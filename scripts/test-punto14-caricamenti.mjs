// Punto 14 (audit 2026-12-23, approvato da Vincenzo): caricamenti
// con UN solo componente Caricamento, tre livelli. Pagina bordeaux
// "Caricamento…" bianco; sezione interna "Caricamento…" font 12
// #555 margine 4px; ricerca "Ricerca…" identica web/barcode;
// tasto in azione sempre scritta con … e disattivato opacita
// unica 0,55. Aggiunte "Invio peso…", "Svuotamento…",
// "Eliminazione…" dove mancava la scritta. Campanella intatta.
// Vecchie formule/misure eliminate, nessuna regola doppia.
import assert from 'node:assert/strict';
import { readFileSync, readdirSync } from 'node:fs';

const radice = new URL('../', import.meta.url);
const leggi = (p) => readFileSync(new URL(p, radice), 'utf8');
const componente = leggi('components/Caricamento.js');
const css = leggi('app/globals.css');

// Definizione unica tre livelli + scritta tasto in azione.
for (const regola of [
  'fontSize: 12,',
  "color: '#555',",
  'lineHeight: 1.35,',
  "margin: '4px 0',",
  'className="caricamento-pagina">Caricamento…',
  '>Caricamento…</p>',
  '>Ricerca…</p>',
  'export function testoTastoInAzione(inCorso, testoInAzione, testo)',
]) {
  assert.ok(componente.includes(regola), `regola unica: ${regola}`);
}
assert.ok(css.includes('.caricamento-pagina { position: fixed; left: 0; right: 0; top: var(--vv-top); height: var(--vv-altezza);'), 'pagina bordeaux unica');
assert.ok(css.includes('button:disabled, input:disabled, textarea:disabled, [aria-disabled="true"] { opacity: .55;'), 'opacita disattivato unica 0,55');

// Livello 1: tutte le pagine dal componente unico.
for (const f of [
  'app/page.js', 'app/login/page.js', 'app/coach/page.js',
  'app/coach/scheda/[id]/page.js', 'app/cliente/page.js',
  'app/cliente/scheda/[id]/page.js',
]) {
  const sorgente = leggi(f);
  assert.ok(sorgente.includes('<CaricamentoPagina />'), `${f}: CaricamentoPagina`);
  assert.ok(!sorgente.includes('className="caricamento-pagina"'), `${f}: niente pagina inline`);
}
// Livello 2: dettaglio cliente pannello COACH.
assert.ok(leggi('app/coach/page.js').includes('<CaricamentoSezione />'), 'sezione interna unica');
// Livello 3: ricerca web e barcode identiche.
for (const f of ['components/CercaSulWeb.js', 'components/CodiceABarre.js']) {
  assert.ok(leggi(f).includes('<CaricamentoRicerca />'), `${f}: Ricerca… unica`);
}

// Livello 4: scritta con … ovunque, comprese le aggiunte.
const tasti = {
  'app/login/page.js': "testoTastoInAzione(caricamento, 'Accesso…', 'Accedi')",
  'app/registrati/page.js': "testoTastoInAzione(caricamento, 'Registrazione…', 'Registrati')",
  'components/ChatUnica.js': "testoTastoInAzione(invioInCorso, 'Invio…', 'Invia')",
  'components/CalendarioCoach.js': "testoTastoInAzione(salvataggio, 'Associazione…', 'Associa')",
  'app/coach/scheda/[id]/page.js': "testoTastoInAzione(popUpInvia.fase === 'invio', 'Invio…', 'Invia')",
  'app/cliente/page.js': "testoTastoInAzione(invioPesoInCorso, 'Invio peso…', 'Invia peso')",
  'app/coach/page.js': "testoTastoInAzione(svuotamentoCestino, 'Svuotamento…', 'Svuota cestino')",
};
for (const [file, testo] of Object.entries(tasti)) {
  assert.ok(leggi(file).includes(testo), `${file}: ${testo}`);
}
// Invia peso: stato in corso + tasto disattivato (prima solo ref).
const cliente = leggi('app/cliente/page.js');
assert.ok(cliente.includes('const [invioPesoInCorso, setInvioPesoInCorso] = useState(false);'), 'stato invio peso');
assert.ok(cliente.includes('disabled={invioPesoInCorso}'), 'Invia peso disattivato in azione');
assert.ok(cliente.includes('setInvioPesoInCorso(false);'), 'stato invio peso azzerato');
// Pop-up centrali: Eliminazione… dal componente unico.
const centrale = leggi('components/ConfermaCentrale.js');
assert.ok(centrale.includes('testoConfermaInAzione'), 'centrale: scritta in azione');
assert.ok(centrale.includes('disabled={disabilitato}'), 'centrale: disattivato 0,55 globale');
const eliminazione = leggi('components/ConfermaEliminazione.js');
assert.ok(eliminazione.includes("testoConfermaInAzione = 'Eliminazione…'"), 'centrale elimina: Eliminazione…');
assert.ok(eliminazione.includes("testoTastoInAzione(disabilitato, 'Eliminazione…', 'Elimina')"), 'riga elimina: Eliminazione…');
// Campanella intatta: nessun uso del componente caricamenti.
assert.ok(!leggi('components/CampanellaNotifiche.js').includes('Caricamento'), 'campanella intatta');

// Vecchie formule/misure eliminate ovunque in app/components.
function* fileSorgente(dir) {
  for (const e of readdirSync(new URL(dir, radice), { withFileTypes: true })) {
    if (e.isDirectory()) yield* fileSorgente(`${dir}${e.name}/`);
    else if (e.name.endsWith('.js')) yield `${dir}${e.name}`;
  }
}
for (const dir of ['app/', 'components/']) {
  for (const file of fileSorgente(dir)) {
    if (file === 'components/Caricamento.js') continue;
    const testo = leggi(file);
    for (const vecchia of [
      'Caricamento dettagli…',
      'Ricerca in corso…',
      'Ricerca prodotto…',
      'className="caricamento-pagina">Caricamento…',
      'fontSize: 12.5, color: GRIGIO_SCURO }}>Ricerca',
      'opacity: caricamento ? 0.55 : 1',
    ]) {
      assert.ok(!testo.includes(vecchia), `${file}: vecchia regola ${vecchia} eliminata`);
    }
  }
}

console.log('test-punto14-caricamenti: ok');
