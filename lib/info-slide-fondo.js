// Slide INFO smartphone (Chi sono / Panoramica APP): le SVG con WebP incorporata
// hanno già fondo bordeaux sfumato e filigrana incorporati, il
// viewer ha gradiente verticale #4d0000 -> #330000. Per
// raccordare senza stacco e senza scurire due volte la sfumatura
// già presente, per ogni riga si individua il rosso dominante
// della famiglia fondo+filigrana connessa ai bordi e la si
// sposta sul gradiente reale del viewer: il fondo segue il
// viewer e la filigrana mantiene il suo contrasto originale.
// Flood-fill dai bordi (non chroma globale): bordeaux dentro
// foto o box restano intatti. Niente feather, niente alpha.

export const GRADIENTE_VIEWER_INFO = { alto: 0x4d, basso: 0x33 };

// Famiglia fondo+filigrana delle slide sfumate: rosso 24-82,
// verde/blu quasi nulli; box bordeaux (93,23,23) esclusi.
function famigliaFondo(data, i) {
  return data[i] >= 24 && data[i] <= 82 && data[i + 1] <= 4 && data[i + 2] <= 4;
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
  const rossiPerRiga = new Uint32Array(height * 256);
  let testa = 0;
  let codaFine = 0;
  const spingi = (p) => {
    if (visitato[p]) return;
    const i = p * 4;
    if (!famigliaFondo(data, i)) return;
    visitato[p] = 1;
    coda[codaFine++] = p;
    rossiPerRiga[Math.floor(p / width) * 256 + data[i]]++;
  };
  for (let x = 0; x < width; x++) {
    spingi(x);
    spingi((height - 1) * width + x);
  }
  for (let y = 0; y < height; y++) {
    spingi(y * width);
    spingi(y * width + width - 1);
  }
  while (testa < codaFine) {
    const p = coda[testa++];
    if (p >= width) spingi(p - width);
    if (p < totale - width) spingi(p + width);
    if (p % width > 0) spingi(p - 1);
    if (p % width < width - 1) spingi(p + 1);
  }
  // Delta per riga: gradiente viewer alla y reale meno il rosso
  // dominante del fondo già sfumato in quella riga.
  const deltaRiga = new Int16Array(height);
  for (let y = 0; y < height; y++) {
    let dominante = -1;
    let conteggio = 0;
    for (let r = 24; r <= 82; r++) {
      const n = rossiPerRiga[y * 256 + r];
      if (n > conteggio) { conteggio = n; dominante = r; }
    }
    if (dominante < 0) continue;
    const yViewer = topSlide + ((y + 0.5) / height) * altezzaSlide;
    deltaRiga[y] = rossoGradienteViewer(yViewer, altezzaViewer) - dominante;
  }
  let ricolorati = 0;
  for (let p = 0; p < totale; p++) {
    if (!visitato[p]) continue;
    const i = p * 4;
    data[i] = Math.min(255, Math.max(0, data[i] + deltaRiga[Math.floor(p / width)]));
    ricolorati++;
  }
  return ricolorati;
}
