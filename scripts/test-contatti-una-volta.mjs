// Punto 4: contatti una sola volta visibili identici. Niente
// doppione sulla schermata programmazione scaduta e niente footer
// duplicato nel DOM su login/INFO/HOME (link nascosti sotto le
// schermate a tutto schermo); MENÙ scheda e resto dell'app
// tengono il footer di sempre.
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

const radice = new URL('../', import.meta.url);
const leggi = (p) => readFileSync(new URL(p, radice), 'utf8');
const layout = leggi('app/layout.js');
const footer = leggi('components/FooterContatti.js');
const schedaCliente = leggi('app/cliente/scheda/[id]/page.js');

// Layout: footer unico tramite FooterContatti, niente Contatti
// diretto duplicato.
assert.ok(layout.includes("import FooterContatti from '../components/FooterContatti';"));
assert.ok(layout.includes('<FooterContatti />'));
assert.ok(!layout.includes('<Contatti'));
// Footer identico a prima quando presente.
assert.ok(footer.includes('<footer className="container footer-contatti no-stampa">'));
assert.ok(footer.includes('<Contatti centro />'));
// Fuori dal DOM dove la pagina ha già i contatti propri.
assert.ok(footer.includes("pathname === '/login'"));
assert.ok(footer.includes("pathname === '/info' || pathname.startsWith('/info/')"));
assert.ok(footer.includes("pathname === '/cliente'"));
assert.ok(footer.includes('if (paginaConContattiPropri || schermataScaduta) return null;'));
// Schermata scaduta: contatti propri una volta, footer tolto.
assert.ok(schedaCliente.includes('data-schermata-scaduta="1"'));
assert.equal((schedaCliente.match(/<Contatti/g) || []).length, 1, 'contatti scaduta una sola volta nella pagina');
assert.ok(schedaCliente.includes('<Contatti centro senzaWhatsApp />'), 'Punto 23: scaduta senza WhatsApp ripetuto sotto il tasto grande');
assert.ok(footer.includes("document.querySelector('[data-schermata-scaduta=\"1\"]')"));
// Contatti propri visibili invariati su login/INFO/HOME.
assert.ok(leggi('app/login/page.js').includes('<Contatti chiaro centro />'));
assert.ok(leggi('app/info/page.js').includes('<Contatti chiaro centro />'));
assert.ok(leggi('app/cliente/page.js').includes('<Contatti chiaro centro />'));
assert.ok(leggi('components/VisualizzatorePdf.js').includes('<Contatti chiaro centro />'));

console.log('test-contatti-una-volta: ok');
