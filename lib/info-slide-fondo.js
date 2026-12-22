// Slide INFO (Chi sono / Panoramica APP): le JPG hanno fondo
// bordeaux uniforme #4c0000 incorporato, il viewer ha gradiente
// verticale #4d0000 -> #330000. Per raccordare senza stacco il
// fondo della slide diventa trasparente e traspare il gradiente.
// Flood-fill dai bordi (non chroma globale): solo il bordeaux
// connesso ai bordi sparisce, eventuali bordeaux dentro foto o
// grafiche restano intatti. Soglia stretta sul fondo uniforme;
// feather di un pixel sul bordo del flood per gli artefatti JPG
// vicino a testi/foto/watermark, che restano preservati.

export const FONDO_SLIDE_INFO = { r: 0x4c, g: 0x00, b: 0x00 };

// Distanza dal fondo uniforme: canale rosso dominante, verde e
// blu quasi nulli. Il watermark tenue e' piu' chiaro e resta.
function distanzaFondo(data, i) {
  const dr = Math.abs(data[i] - FONDO_SLIDE_INFO.r);
  const dg = data[i + 1] - FONDO_SLIDE_INFO.g;
  const db = data[i + 2] - FONDO_SLIDE_INFO.b;
  return Math.max(dr, dg, db);
}

const SOGLIA_FONDO = 14; // pixel di fondo certo (JPG quasi uniforme)
const SOGLIA_FEATHER = 42; // bordo sfumato vicino ai contenuti

// imageData: { data: Uint8ClampedArray, width, height }.
// Modifica alpha in place; ritorna quanti pixel resi trasparenti.
export function rendiFondoSlideTrasparente(imageData) {
  const { data, width, height } = imageData;
  if (!data || !width || !height) return 0;
  const totale = width * height;
  const visitato = new Uint8Array(totale);
  const coda = new Int32Array(totale);
  let testa = 0;
  let codaFine = 0;
  const spingi = (p) => {
    if (visitato[p]) return;
    if (distanzaFondo(data, p * 4) > SOGLIA_FONDO) return;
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
  let trasparenti = 0;
  while (testa < codaFine) {
    const p = coda[testa++];
    data[p * 4 + 3] = 0;
    trasparenti++;
    const x = p % width;
    if (x > 0) spingi(p - 1);
    if (x < width - 1) spingi(p + 1);
    if (p >= width) spingi(p - width);
    if (p < totale - width) spingi(p + width);
  }
  // Feather: solo pixel non visitati adiacenti al flood e ancora
  // vicini al fondo (artefatti JPG sul contorno dei contenuti).
  for (let p = 0; p < totale; p++) {
    if (visitato[p]) continue;
    const x = p % width;
    const vicinoFlood = (x > 0 && visitato[p - 1])
      || (x < width - 1 && visitato[p + 1])
      || (p >= width && visitato[p - width])
      || (p < totale - width && visitato[p + width]);
    if (!vicinoFlood) continue;
    const d = distanzaFondo(data, p * 4);
    if (d <= SOGLIA_FONDO || d >= SOGLIA_FEATHER) continue;
    const quota = (d - SOGLIA_FONDO) / (SOGLIA_FEATHER - SOGLIA_FONDO);
    data[p * 4 + 3] = Math.round(255 * quota);
  }
  return trasparenti;
}
