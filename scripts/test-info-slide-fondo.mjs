import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { rendiFondoSlideTrasparente } from '../lib/info-slide-fondo.js';

// Slide sintetica 10x10: fondo #4c0000, riquadro "foto" bianco con
// pixel bordeaux identico al fondo al suo interno, watermark
// tenue sul fondo, pixel artefatto JPG sul contorno della foto.
const W = 10; const H = 10;
const data = new Uint8ClampedArray(W * H * 4);
const set = (x, y, r, g, b) => {
  const i = (y * W + x) * 4;
  data[i] = r; data[i + 1] = g; data[i + 2] = b; data[i + 3] = 255;
};
const alpha = (x, y) => data[(y * W + x) * 4 + 3];
for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) set(x, y, 0x4c, 0, 0);
for (let y = 3; y <= 6; y++) for (let x = 3; x <= 6; x++) set(x, y, 255, 255, 255);
set(4, 4, 0x4c, 0, 0); // bordeaux dentro la foto: mai buco
set(1, 1, 0x6b, 0x1a, 0x1a); // watermark tenue: preservato
set(2, 4, 0x5c, 0x10, 0x10); // artefatto contorno: feather

const n = rendiFondoSlideTrasparente({ data, width: W, height: H });
assert.ok(n > 70, 'fondo dai bordi reso trasparente');
assert.equal(alpha(0, 0), 0);
assert.equal(alpha(9, 9), 0);
assert.equal(alpha(5, 5), 255, 'foto intatta');
assert.equal(alpha(4, 4), 255, 'bordeaux interno foto intatto (flood-fill, non chroma)');
assert.ok(alpha(1, 1) > 0, 'watermark non cancellato (solo feather sul contorno)');
const aFeather = alpha(2, 4);
assert.ok(aFeather > 0 && aFeather < 255, `feather contorno parziale: ${aFeather}`);

// Viewer: gradiente invariato, cache/adiacenti, fallback originale.
const viewer = readFileSync(new URL('../components/VisualizzatorePdf.js', import.meta.url), 'utf8');
assert.match(viewer, /linear-gradient\(180deg, #4d0000 0%, #330000 100%\)/);
assert.match(viewer, /rendiFondoSlideTrasparente/);
assert.match(viewer, /pagina - 1, pagina \+ 1/);
assert.match(viewer, /slideTrasparenti\[srcPagina\(n\)\] \|\| srcPagina\(n\)/);
assert.match(viewer, /scrollSnapType: 'x mandatory'/);
assert.match(viewer, /doppioTocco/);

console.log('test-info-slide-fondo OK');
