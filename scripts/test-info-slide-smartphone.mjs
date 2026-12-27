import assert from 'node:assert/strict';
import { existsSync, readFileSync, readdirSync, statSync } from 'node:fs';

const radice = new URL('../', import.meta.url);
const leggi = (p) => readFileSync(new URL(p, radice), 'utf8');

// Un solo set attivo smartphone: 15 Chi sono + 15 Panoramica APP,
// percorsi pagina-1..15.svg (WebP incorporata), nessun vecchio
// JPG formato PC e nessun WebP sciolto duplicato.
for (const cartella of ['chi-sono', 'panoramica-app']) {
  const dir = new URL(`public/info-immagini/${cartella}/`, radice);
  const files = readdirSync(dir).sort();
  assert.deepEqual(
    files,
    Array.from({ length: 15 }, (_, i) => `pagina-${i + 1}.svg`).sort(),
    `${cartella}: esattamente 15 slide SVG`,
  );
  for (let n = 1; n <= 15; n++) {
    const percorso = new URL(`pagina-${n}.svg`, dir);
    const svg = readFileSync(percorso, 'utf8');
    assert.ok(svg.startsWith('<svg xmlns="http://www.w3.org/2000/svg" width="1080" height="1920" viewBox="0 0 1080 1920">'));
    const incorporata = svg.match(/href="data:image\/webp;base64,([A-Za-z0-9+/=]+)"/);
    assert.ok(incorporata, `${cartella} ${n}: WebP incorporata`);
    const bytes = Buffer.from(incorporata[1], 'base64');
    assert.equal(bytes.toString('ascii', 0, 4), 'RIFF');
    assert.equal(bytes.toString('ascii', 8, 12), 'WEBP');
    assert.equal(bytes.toString('ascii', 12, 16), 'VP8 ');
    assert.equal(bytes.readUInt16LE(26) & 0x3fff, 1080, `${cartella} ${n}: larghezza smartphone`);
    assert.equal(bytes.readUInt16LE(28) & 0x3fff, 1920, `${cartella} ${n}: altezza smartphone`);
    assert.ok(statSync(percorso).size < 175_000, `${cartella} ${n}: peso ottimizzato`);
    assert.equal(existsSync(new URL(`pagina-${n}.jpg`, dir)), false, `${cartella} ${n}: vecchio JPG rimosso`);
    assert.equal(existsSync(new URL(`pagina-${n}.webp`, dir)), false, `${cartella} ${n}: nessun duplicato WebP`);
  }
}

assert.ok(leggi('app/info/chi-sono/page.js').includes('cartella="chi-sono" pagine={15}'));
assert.ok(leggi('app/info/panoramica-app/page.js').includes('cartella="panoramica-app" pagine={15}'));

// Viewer invariato: swipe laterale con snap, contatore, doppio
// tocco/pinch zoom, Torna a INFO e contatti.
const viewer = leggi('components/VisualizzatorePdf.js');
assert.ok(viewer.includes('/info-immagini/${cartella}/pagina-${n}.svg'));
assert.ok(!viewer.includes('pagina-${n}.jpg'));
assert.ok(viewer.includes("scrollSnapType: 'x mandatory'"));
assert.ok(viewer.includes('{pagina} / {pagine}'));
assert.ok(viewer.includes('function fineTocco(e, contesto, azione)'));
assert.ok(viewer.includes('dita.current.size === 2'));
assert.ok(viewer.includes('<TastoIndietro variante="slide" href="/info" />'));
assert.ok(viewer.includes('<Contatti chiaro centro />'));

console.log('test-info-slide-smartphone OK');
