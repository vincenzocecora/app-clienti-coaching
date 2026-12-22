// Slide INFO (Chi sono / Panoramica APP): le JPG hanno fondo
// bordeaux uniforme #4c0000 e filigrana #360000 incorporati, il
// viewer ha gradiente verticale #4d0000 -> #330000. Per
// raccordare senza stacco e senza compromettere la filigrana,
// fondo e filigrana (stessa famiglia: rosso 48-82, verde/blu
// quasi nulli) vengono ricolorati con lo stesso delta del
// gradiente per riga: il fondo segue il gradiente del viewer e
// la filigrana mantiene ovunque il contrasto originale di -22.
// Flood-fill dai bordi (non chroma globale): solo la famiglia
// fondo+filigrana connessa ai bordi viene ricolorata, bordeaux
// dentro foto o box restano intatti. Niente feather, niente
// alpha: i pixel di contorno restano quelli originali.

export const FONDO_SLIDE_INFO = { r: 0x4c, g: 0x00, b: 0x00 };
export const GRADIENTE_VIEWER_INFO = { alto: 0x4d, basso: 0x33 };

// Famiglia fondo+filigrana: fondo r=76, filigrana r=54,
// antialias intermedi inclusi; box bordeaux (93,23,23) esclusi.
function famigliaFondo(data, i) {
  return data[i] >= 48 && data[i] <= 82 && data[i + 1] <= 4 && data[i + 2] <= 4;
}

// Rosso del gradiente viewer alla y reale (px CSS) nel viewer.
export function rossoGradienteViewer(yViewer, altezzaViewer) {
  const t = Math.min(1, Math.max(0, yViewer / altezzaViewer));
  return Math.round(GRADIENTE_VIEWER_INFO.alto
    + (GRADIENTE_VIEWER_INFO.basso - GRADIENTE_VIEWER_INFO.alto) * t);
}

// imageData: { data: Uint8ClampedArray, width, height }.
// geometria: { altezzaViewer, topSlide, altezzaSlide } in px CSS
// reali nel viewer, cosi' il delta e' ancorato alla posizione
// vera della slide sullo schermo. Modifica il rosso in place;
// ritorna quanti pixel ricolorati.
export function adattaFondoSlideGradiente(imageData, geometria) {
  const { data, width, height } = imageData;
  const { altezzaViewer, topSlide, altezzaSlide } = geometria || {};
  if (!data || !width || !height || !altezzaViewer || !altezzaSlide) return 0;
  const totale = width * height;
  const visitato = new Uint8Array(totale);
  const coda = new Int32Array(totale);
  let testa = 0;
  let codaFine = 0;
  const spingi = (p) => {
    if (visitato[p]) return;
    if (!famigliaFondo(data, p * 4)) return;
    visitato[p] = 1;
    coda[codaFine++] = p;
  };
  for (let x = 0; x < width; x++) {
    spingi(x);
    spingi((height - 1) * width + x);
  }
  for (let y = 0; y < height; y++) {
    spingi(y * width);
    spingi(y * width + width - 1);
  }
  // Delta per riga immagine: gradiente alla y reale della riga
  // nel viewer meno il rosso del fondo originale (76).
  const deltaRiga = new Int16Array(height);
  for (let y = 0; y < height; y++) {
    const yViewer = topSlide + ((y + 0.5) / height) * altezzaSlide;
    deltaRiga[y] = rossoGradienteViewer(yViewer, altezzaViewer) - FONDO_SLIDE_INFO.r;
  }
  let ricolorati = 0;
  while (testa < codaFine) {
    const p = coda[testa++];
    const i = p * 4;
    data[i] = Math.min(255, Math.max(0, data[i] + deltaRiga[Math.floor(p / width)]));
    ricolorati++;
    const x = p % width;
    if (x > 0) spingi(p - 1);
    if (x < width - 1) spingi(p + 1);
    if (p >= width) spingi(p - width);
    if (p < totale - width) spingi(p + width);
  }
  return ricolorati;
}
