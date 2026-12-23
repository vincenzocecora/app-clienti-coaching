// Attribuzione e override del database ibrido (330 voci, audit
// 2026-12-23: 188 CREA effettive + 48 ambigue + 46 assenti CREA +
// 44 commerciali/proteiche + 4 override). Le 189 chiavi mappate
// CREA sono in lib/alimenti-crea-mappati.js: Mozzarella di bufala
// è mappata ma vince l'override Vincenzo qui sotto.
//
// Priorità (dalla più alta alla più bassa):
// 1. override Vincenzo (Petto di pollo, Sale, Carne bianca magra,
//    Mozzarella di bufala)
// 2. voci commerciali/proteiche utili preservate
// 3. CREA per alimenti generici italiani
// Open Food Facts resta separato: confezionati, marche e codici a barre,
// cercati su richiesta e salvati solo nella scheda del cliente o usati
// temporaneamente, come già avviene nell'app.

// Attribuzione: fonte alimenti generici CREA – Centro di ricerca
// Alimenti e Nutrizione, Tabelle di Composizione degli Alimenti,
// www.alimentinutrizione.it. Valori per 100 g di parte edibile;
// adattamenti e voci aggiuntive indicati separatamente.

export const OVERRIDE_VINCENZO = [
  {
    nome: 'Petto di pollo', kcal: 106, c: 0, p: 24, g: 1.1,
    sodioMg: 74, potassioMg: 256, fibre: 0, grassiSaturi: 0.3, zuccheri: 0,
    fonte: 'Override Vincenzo', extraStimati: false, extraMancanti: [],
  },
  {
    nome: 'Sale', kcal: 0, c: 0, p: 0, g: 0,
    sodioMg: 39300, potassioMg: 8, fibre: 0, grassiSaturi: 0, zuccheri: 0,
    fonte: 'Override Vincenzo', extraStimati: false, extraMancanti: [],
  },
  {
    nome: 'Carne bianca magra', kcal: 116, c: 0, p: 20, g: 4,
    sodioMg: 75, potassioMg: 320, fibre: 0, grassiSaturi: 1.1, zuccheri: 0,
    proteineNobili: 20,
    fonte: 'Override Vincenzo', extraStimati: true,
    extraMancanti: ['sodioMg', 'potassioMg', 'grassiSaturi'],
    valoriMancanti: ['sodioMg', 'potassioMg', 'grassiSaturi'],
  },
  {
    nome: 'Mozzarella di bufala', kcal: 280, c: 1, p: 15, g: 24,
    sodioMg: 280, potassioMg: 145, fibre: 0, grassiSaturi: 16, zuccheri: 0.6,
    proteineNobili: 15,
    fonte: 'Override Vincenzo', extraStimati: true, extraMancanti: ['potassioMg'],
    valoriMancanti: ['potassioMg'],
  },
];

// Correzioni verificate (ricontrollo completo 2026-12-23): schede
// CREA che non rappresentano il prodotto d'uso comune o campi
// residui non CREA, sostituiti da etichette italiane/valori
// rappresentativi. Una sola regola attiva per voce: questa mappa
// vince sulla scheda CREA, gli override Vincenzo vincono su tutto.
export const CORREZIONI_VERIFICATE = {
  // Carboidrati residui non CREA: parmigiano e mortadella ~0.
  'Parmigiano': { c: 0, zuccheri: 0 },
  'Mortadella': { c: 0, zuccheri: 0 },
  // Fiocchi di latte commerciali: grassi ~4,5, non 7,1.
  'Fiocchi di latte': { kcal: 98, c: 3.1, p: 10.5, g: 4.5, grassiSaturi: 3.2, zuccheri: 3.1, fibre: 0, sodioMg: 320, potassioMg: 104 },
  // Robiola/stracchino freschi commerciali: proteine molto sotto
  // le schede CREA di prodotti stagionati/diversi.
  'Robiola': { kcal: 310, c: 2, p: 7, g: 30, grassiSaturi: 21, zuccheri: 2, fibre: 0, sodioMg: 240, potassioMg: 140 },
  'Stracchino': { kcal: 310, c: 2.6, p: 14, g: 27, grassiSaturi: 19, zuccheri: 2.6, fibre: 0, sodioMg: 360, potassioMg: 140 },
  // Panna da cucina: sodio da panna, non da formaggio.
  'Panna da cucina': { sodioMg: 60 },
  // Uova intere/sode: stessi extra (saturi reali ~3).
  'Uova intere': { grassiSaturi: 3, sodioMg: 130, potassioMg: 130 },
  'Uova sode': { grassiSaturi: 3, sodioMg: 130, potassioMg: 130 },
  // Tonno al naturale: saturi non possono essere tutti i grassi.
  'Tonno al naturale': { grassiSaturi: 0.1 },
  // Latte di soia: saturi/fibre da bevanda di soia, non da latte.
  'Latte di soia': { grassiSaturi: 0.3, fibre: 0.6 },
  // Crema di nocciole: extra da etichetta tipo Nutella.
  'Crema di nocciole': { fibre: 3.4, grassiSaturi: 10.6, sodioMg: 43, potassioMg: 370 },
  // Oli puri CREA senza sodio/potassio in scheda: zero, non stima.
  'Olio di cocco': { sodioMg: 0, potassioMg: 0 },
  'Olio di girasole': { sodioMg: 0, potassioMg: 0 },
  'Olio di arachidi': { sodioMg: 0, potassioMg: 0 },
  // Cereali crudi senza sale: sodio ~5, non 220 da categoria.
  'Quinoa (cruda)': { sodioMg: 5 },
  'Riso basmati (crudo)': { sodioMg: 5 },
  'Riso venere (crudo)': { sodioMg: 5 },
  // Fette biscottate/grissini: sale da etichetta.
  'Fette biscottate': { sodioMg: 360, potassioMg: 150 },
  'Grissini': { sodioMg: 720, potassioMg: 130 },
  // Piatti pronti: sodio da etichetta, non 220 da categoria.
  'Tortellini': { sodioMg: 560, potassioMg: 250 },
  'Ravioli': { sodioMg: 440, potassioMg: 250 },
  'Lasagne': { sodioMg: 440, potassioMg: 280 },
  'Patatine fritte': { sodioMg: 300, potassioMg: 550 },
  'Maionese': { sodioMg: 440, potassioMg: 20 },
  'Gelato al cioccolato': { sodioMg: 70, potassioMg: 200 },
  'Hummus': { grassiSaturi: 1.5 },
};
