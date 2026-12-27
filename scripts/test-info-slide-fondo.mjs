import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { adattaFondoSlideGradiente, rossoGradienteViewer } from '../lib/info-slide-fondo.js';

// Gradiente viewer: #4d0000 alto -> #330000 basso.
assert.equal(rossoGradienteViewer(0, 1000), 0x4d);
assert.equal(rossoGradienteViewer(1000, 1000), 0x33);
assert.equal(rossoGradienteViewer(500, 1000), Math.round((0x4d + 0x33) / 2));

// Slide sintetica 10x10: fondo #4c0000 (76), filigrana #360000
// (54, contrasto -22), riquadro "foto" bianco con bordeaux
// identico al fondo al suo interno, box bordeaux (93,23,23).
function slideSintetica() {
  const W = 10; const H = 10;
  const data = new Uint8ClampedArray(W * H * 4);
  const set = (x, y, r, g, b) => {
    const i = (y * W + x) * 4;
    data[i] = r; data[i + 1] = g; data[i + 2] = b; data[i + 3] = 255;
  };
  for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) set(x, y, 76, 0, 0);
  for (let y = 3; y <= 6; y++) for (let x = 3; x <= 6; x++) set(x, y, 255, 255, 255);
  set(4, 4, 76, 0, 0); // bordeaux dentro la foto: mai ricolorato
  set(1, 1, 54, 0, 0); // filigrana sul fondo
  set(8, 1, 65, 2, 2); // antialias filigrana: stessa famiglia
  set(8, 8, 93, 23, 23); // box bordeaux: fuori famiglia
  return { data, width: W, height: H };
}
const rosso = (img, x, y) => img.data[(y * img.width + x) * 4];
const alpha = (img, x, y) => img.data[(y * img.width + x) * 4 + 3];

// Slide in alto nel viewer: fondo segue gradiente alto (77),
// filigrana 55, contrasto -22 preservato, niente alpha/feather.
const alto = slideSintetica();
const nAlto = adattaFondoSlideGradiente(alto, { altezzaViewer: 1000, topSlide: 0, altezzaSlide: 10 });
assert.ok(nAlto > 70, 'fondo+filigrana dai bordi ricolorati');
assert.equal(rosso(alto, 0, 0), 77, 'fondo raccordato gradiente alto');
assert.equal(rosso(alto, 1, 1), 55, 'filigrana ricolorata stesso delta');
assert.equal(rosso(alto, 1, 1) - rosso(alto, 0, 1), -22, 'contrasto filigrana -22 in alto');
assert.equal(alpha(alto, 0, 0), 255, 'niente alpha');
assert.equal(alpha(alto, 1, 1), 255, 'filigrana non semi-trasparente');
assert.equal(rosso(alto, 4, 4), 76, 'bordeaux interno foto intatto (flood, non chroma)');
assert.equal(rosso(alto, 5, 5), 255, 'foto intatta');
assert.equal(rosso(alto, 8, 8), 93, 'box bordeaux intatto');
assert.equal(alto.data[(8 * 10 + 8) * 4 + 1], 23, 'box verde intatto');

// Slide in basso nel viewer: fondo segue gradiente basso (51),
// filigrana 29, contrasto -22 anche in basso (mai invertita).
const basso = slideSintetica();
adattaFondoSlideGradiente(basso, { altezzaViewer: 1000, topSlide: 990, altezzaSlide: 10 });
assert.equal(rosso(basso, 0, 9), 51, 'fondo raccordato gradiente basso');
assert.equal(rosso(basso, 1, 1), 29, 'filigrana ricolorata stesso delta in basso');
assert.equal(rosso(basso, 1, 1) - rosso(basso, 0, 1), -22, 'contrasto filigrana -22 in basso');
assert.equal(rosso(basso, 4, 4), 76, 'bordeaux interno foto intatto in basso');
assert.equal(rosso(basso, 8, 8), 93, 'box bordeaux intatto in basso');

// Slide smartphone già sfumata: fondo 70 in alto -> 51 in basso,
// filigrana 20 sotto il fondo. Il raccordo sposta ogni riga sul
// gradiente viewer senza scurire due volte la sfumatura.
const sfumata = slideSintetica();
for (let y = 0; y < 10; y++) {
  const fondo = Math.round(70 + (51 - 70) * y / 9);
  for (let x = 0; x < 10; x++) {
    const i = (y * 10 + x) * 4;
    if (sfumata.data[i + 1] === 0 && sfumata.data[i + 2] === 0 && sfumata.data[i] <= 82) {
      sfumata.data[i] = sfumata.data[i] === 54 ? fondo - 20 : fondo;
    }
  }
}
adattaFondoSlideGradiente(sfumata, { altezzaViewer: 1000, topSlide: 0, altezzaSlide: 1000 });
assert.equal(rosso(sfumata, 0, 0), rossoGradienteViewer(50, 1000), 'alto sfumato raccordato una volta');
assert.equal(rosso(sfumata, 0, 9), rossoGradienteViewer(950, 1000), 'basso sfumato raccordato una volta');
assert.equal(rosso(sfumata, 1, 1) - rosso(sfumata, 0, 1), -20, 'contrasto filigrana smartphone preservato');

// Geometria mancante: nessuna modifica, fallback originale.
const senza = slideSintetica();
assert.equal(adattaFondoSlideGradiente(senza, null), 0);
assert.equal(rosso(senza, 0, 0), 76);

// Viewer: gradiente invariato, geometria reale passata, cache/
// adiacenti/resize, fallback originale, swipe/pinch invariati.
const viewer = readFileSync(new URL('../components/VisualizzatorePdf.js', import.meta.url), 'utf8');
assert.match(viewer, /backgroundImage: 'var\(--gradiente-bordeaux-verticale\)'/);
assert.match(viewer, /adattaFondoSlideGradiente\(imageData, geometria\)/);
assert.match(viewer, /altezzaViewer: window\.innerHeight/);
assert.match(viewer, /topSlide: rettArea\.top/);
assert.match(viewer, /pagina - 1, pagina \+ 1/);
assert.match(viewer, /slideAdattate\[srcPagina\(n\)\] \|\| srcPagina\(n\)/);
assert.match(viewer, /versioneGeometria/);
assert.match(viewer, /scrollSnapType: 'x mandatory'/);
// Doppio tocco unico: niente click sulle slide (arrivava anche
// dopo swipe e trascinamento), solo tocco fermo rilasciato in
// fretta, secondo tocco vicino e nello stesso contesto; pinch lo
// annulla. Unico onClick ammesso: frecce desktop vaiAPagina.
assert.doesNotMatch(viewer, /doppioTocco/);
assert.equal((viewer.match(/onClick/g) || []).length, 1, 'unico onClick: frecce desktop');
assert.match(viewer, /onClick=\{\(\) => vaiAPagina\(pagina \+ delta\)\}/);
assert.match(viewer, /function fineTocco\(e, contesto, azione\)/);
assert.match(viewer, /t\.spostato \|\| dita\.current\.size > 1 \|\| Date\.now\(\) - t\.ora > 350/);
assert.match(viewer, /ora - prima\.ora <= 400 && Math\.hypot\(e\.clientX - prima\.x, e\.clientY - prima\.y\) <= 56/);
assert.match(viewer, /> 12\) t\.spostato = true/);
assert.match(viewer, /fineTocco\(e, `slide-\$\{i \+ 1\}`/);
assert.match(viewer, /fineTocco\(e, 'zoom'/);
assert.match(viewer, /centraInAttesa\.current = true; setScala\(1\.5\)/);
assert.doesNotMatch(viewer, /rendiFondoSlideTrasparente/);

console.log('test-info-slide-fondo OK');
