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
