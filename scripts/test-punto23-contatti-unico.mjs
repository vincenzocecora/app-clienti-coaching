// Punto 23 audit anomalie 2026-12-23 (approvato da Vincenzo):
// contatti in una sola forma e da una sola fonte. Blocco
// informativo unico WhatsApp · mail · Instagram, colore solo
// secondo il fondo (#D8D8D8 su bordeaux, #555555 su chiaro);
// programmazione scaduta con grande tasto WhatsApp e sotto solo
// mail e Instagram; intestazione scheda e Privacy solo testo
// dalla stessa fonte, Instagram senza @.
import assert from 'node:assert/strict';
import { readFileSync, readdirSync, statSync } from 'node:fs';
import {
  TELEFONO_COACH, LINK_WHATSAPP_COACH, EMAIL_COACH, LINK_EMAIL_COACH,
  INSTAGRAM_COACH, LINK_INSTAGRAM_COACH,
} from '../lib/contatti.js';

const radice = new URL('../', import.meta.url);
const leggi = (p) => readFileSync(new URL(p, radice), 'utf8');

// Fonte unica: valori esatti.
assert.equal(TELEFONO_COACH, '346 82 72 627');
assert.equal(LINK_WHATSAPP_COACH, 'https://wa.me/393468272627');
assert.equal(EMAIL_COACH, 'vcecora@gmail.com');
assert.equal(LINK_EMAIL_COACH, 'mailto:vcecora@gmail.com');
assert.equal(INSTAGRAM_COACH, 'vincech_92');
assert.equal(LINK_INSTAGRAM_COACH, 'https://instagram.com/vincech_92');

// Blocco unico: ordine, misura, icone, colore secondo fondo.
const contatti = leggi('components/Contatti.js');
assert.ok(contatti.includes("from '../lib/contatti'"), 'blocco dalla fonte unica');
assert.ok(
  contatti.indexOf('LINK_WHATSAPP_COACH') < contatti.indexOf('LINK_EMAIL_COACH')
  && contatti.indexOf('LINK_EMAIL_COACH') < contatti.indexOf('LINK_INSTAGRAM_COACH'),
  'ordine WhatsApp · mail · Instagram',
);
assert.ok(contatti.includes("chiaro ? '#D8D8D8' : '#555555'"), '#D8D8D8 su bordeaux, #555555 su chiaro');
assert.ok(!contatti.includes('rgba(255,255,255,.75)'), 'vecchio bianco semitrasparente eliminato');
assert.ok(contatti.includes('fontSize: 12') && contatti.includes('lineHeight: 1.35'), 'misura unica blocco');
assert.ok(contatti.includes("display: 'grid'") && contatti.includes('repeat(${senzaWhatsApp ? 2 : 3}, minmax(0, 1fr))'), 'contatti in una sola riga a colonne ovunque');
assert.ok(contatti.includes("flexDirection: 'column'") && contatti.includes("alignItems: 'center'"), 'icona sopra e valore sotto in ogni colonna');
assert.ok(!contatti.includes('lineHeight: 1.9'), 'vecchia disposizione su tre righe eliminata');
assert.ok(contatti.includes('width: 15, height: 15'), 'icone 15 uniche');
assert.ok(contatti.includes('senzaWhatsApp = false') && contatti.includes('{!senzaWhatsApp && ('), 'variante senza WhatsApp dichiarata');

// Programmazione scaduta: tasto grande dalla fonte, sotto solo
// mail e Instagram, WhatsApp non ripetuto.
const scaduta = leggi('app/cliente/scheda/[id]/page.js');
assert.ok(scaduta.includes('href={LINK_WHATSAPP_COACH}'), 'tasto grande WhatsApp dalla fonte');
assert.ok(scaduta.includes('>WhatsApp {TELEFONO_COACH}</a>'), 'numero tasto grande dalla fonte');
assert.ok(scaduta.includes('<Contatti centro senzaWhatsApp />'), 'sotto solo mail e Instagram');
assert.equal((scaduta.match(/senzaWhatsApp/g) || []).length, 1, 'senzaWhatsApp solo sulla scaduta');

// Forme solo testo dalla stessa fonte, Instagram senza @.
const schedaView = leggi('components/SchedaView.js');
assert.ok(schedaView.includes('Tel. {TELEFONO_COACH} · Instagram {INSTAGRAM_COACH}'), 'intestazione scheda dalla fonte, senza @');
assert.ok(!schedaView.includes('@vincech_92'), "@ eliminata dall'intestazione");
const privacy = leggi('app/privacy/page.js');
assert.ok(privacy.includes('Tel./WhatsApp {TELEFONO_COACH}.'), 'Privacy dalla fonte unica');

// MENÙ footer su bordeaux: stesso #D8D8D8 del blocco chiaro.
const css = leggi('app/globals.css');
assert.ok(css.includes('body:has(.menu-cliente)>footer,body:has(.menu-cliente)>footer a{color:#D8D8D8!important}'), 'footer MENÙ #D8D8D8');
assert.ok(css.includes('body:has(.menu-cliente)>footer svg{fill:#D8D8D8!important}'), 'loghi footer MENÙ #D8D8D8');

// Scansione: nessun dato contatto riscritto fuori dalla fonte
// unica in app/components/lib. Eccezioni dichiarate: fallback
// tecnico VAPID nelle notifiche push (percorsi separati, non
// contatti a schermo) e dati alimenti.
const ECCEZIONI = new Set([
  'lib/contatti.js',
  'lib/push-server.js',
  'lib/notifica-coach-check-20-dispositivi.js',
  'lib/alimenti-crea-mappati.js',
]);
const DATI = ['346 82 72 627', '393468272627', 'vcecora@gmail.com', 'vincech_92'];
function* fileCodice(dir) {
  for (const nome of readdirSync(new URL(dir, radice))) {
    const percorso = `${dir}/${nome}`;
    if (statSync(new URL(percorso, radice)).isDirectory()) yield* fileCodice(percorso);
    else if (/\.(js|css)$/.test(nome)) yield percorso;
  }
}
for (const dir of ['app', 'components', 'lib']) {
  for (const percorso of fileCodice(dir)) {
    if (ECCEZIONI.has(percorso)) continue;
    const testo = leggi(percorso);
    for (const dato of DATI) {
      assert.ok(!testo.includes(dato), `${percorso}: dato contatto riscritto fuori dalla fonte unica (${dato})`);
    }
  }
}

console.log('test-punto23-contatti-unico: ok');
