// Punto 8 (audit 2026-12-23, approvato da Vincenzo): refresh
// unico. Icona sempre 22 (eliminate 32 editor e 18 HOME);
// contenitore secondo la barra (riquadro COACH/editor/HOME,
// icona libera barre Indietro e MENÙ senza pillola bordeaux);
// schermate pubbliche senza tasto, solo pull-to-refresh.
// Una sola definizione in PulsanteRefresh: nessuna schermata
// scrive stili o dimensioni proprie. Stesso comportamento del
// pull: salva prima, doppio tocco bloccato, niente refresh
// sotto un pop-up centrale.
import assert from 'node:assert/strict';
import { readFileSync, readdirSync } from 'node:fs';

const radice = new URL('../', import.meta.url);
const leggi = (p) => readFileSync(new URL(p, radice), 'utf8');
const pulsante = leggi('components/PulsanteRefresh.js');

// Icona unica 22, nessuna dimensione passata dalle schermate.
assert.ok(pulsante.includes('<IconaRefresh dimensione={22} />'), 'icona refresh sempre 22');
assert.ok(!pulsante.includes('dimensioneIcona'), 'niente dimensione icona dalle schermate');
assert.ok(pulsante.includes("function PulsanteRefresh({ variante = 'barra' })") && !pulsante.includes('className, style,'), 'niente classe/stile dalle schermate, solo variante');

// Varianti uniche secondo la barra.
for (const variante of ['pannello', 'editor', 'home', 'barra', 'menu']) {
  assert.ok(pulsante.includes(`${variante}: {`), `variante ${variante} definita nel componente`);
}
assert.ok(pulsante.includes('width: 34, height: 34'), 'riquadro pannello 34 come i vicini');
assert.ok(!pulsante.includes('width: 42') && (pulsante.match(/width: 34, height: 34/g) || []).length === 2, 'riquadro editor 34 come pannello e vicini, vecchia eccezione 42 eliminata');
assert.ok(pulsante.includes('height: 26'), 'riquadro HOME alto 26 come INFO/Esci');
assert.ok(pulsante.includes("menu: {\n    style: { background: 'none'"), 'MENÙ icona libera, niente pillola bordeaux');
assert.ok(pulsante.includes("color: '#4d0000'"), 'MENÙ icona bordeaux sul chiaro');

// Comportamento unico: salva prima, doppio tocco bloccato,
// niente refresh sotto pop-up centrale.
assert.ok(pulsante.includes('ricaricaPaginaDopoSalvataggi()'), 'salva prima di ricaricare');
assert.ok(pulsante.includes('if (ricaricaInCorsoRef.current) return;'), 'doppio tocco bloccato');
assert.ok(pulsante.includes("document.querySelector('[data-popup-centrale=\"1\"], .popup-centrale')"), 'niente refresh sotto pop-up centrale');

// Ogni uso dichiara solo la variante: niente stili locali.
const usiAttesi = {
  'app/coach/page.js': ['pannello'],
  'app/coach/scheda/[id]/page.js': ['editor'],
  'app/cliente/page.js': ['barra', 'home'],
  'app/cliente/scheda/[id]/page.js': ['barra', 'menu'],
  'components/AlimentazioneUnica.js': ['barra', 'barra'],
  'components/alimentazione-ui.js': ['barra'],
};
for (const [file, varianti] of Object.entries(usiAttesi)) {
  const sorgente = leggi(file);
  const usi = [...sorgente.matchAll(/<PulsanteRefresh ([^>]*)\/>/g)].map((m) => m[1].trim());
  assert.deepEqual(usi, varianti.map((v) => `variante="${v}"`), `${file}: solo varianti uniche`);
}

// Schermate pubbliche: nessun tasto refresh, solo pull.
for (const pagina of ['app/login/page.js', 'app/info/page.js', 'app/registrati/page.js', 'app/privacy/page.js']) {
  assert.ok(!leggi(pagina).includes('PulsanteRefresh'), `${pagina} senza tasto refresh`);
}

// Nessuna vecchia misura residua in app/components.
const raccogli = (dir) => readdirSync(new URL(dir, radice), { withFileTypes: true })
  .flatMap((voce) => (voce.isDirectory() ? raccogli(`${dir}/${voce.name}`) : [`${dir}/${voce.name}`]))
  .filter((f) => f.endsWith('.js'));
for (const file of [...raccogli('app'), ...raccogli('components')]) {
  const sorgente = leggi(file);
  assert.ok(!sorgente.includes('dimensioneIcona={32}') && !sorgente.includes('dimensioneIcona={18}'), `${file}: vecchie icone 32/18 eliminate`);
}

console.log('test-punto8-refresh-unico: ok');
