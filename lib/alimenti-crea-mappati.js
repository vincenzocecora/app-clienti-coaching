// GENERATO da scripts/genera-alimenti-crea.mjs — non modificare a mano.
// Fonte: CREA – Centro di ricerca Alimenti e Nutrizione, Tabelle di
// Composizione degli Alimenti, www.alimentinutrizione.it.
// 189 alimenti generici mappati su scheda CREA
// ufficiale, valori per 100 g di parte edibile. C = carboidrati
// disponibili CREA. Saturi derivati da % lipidi CREA. I campi CREA
// assenti non sono presenti qui e sono elencati in valoriMancanti:
// l'app conserva per essi il valore attuale o la stima segnalata.
// Ambigui, assenti in CREA e commerciali/proteici NON sono in
// questa mappa. Mozzarella di bufala è mappata ma in app vince
// l'override Vincenzo (188 CREA effettive su 330 voci).

export const ALIMENTI_CREA_MAPPATI = {
  "Avena": {
    "fonte": "CREA",
    "codiceCrea": "003030",
    "nomeCrea": "Fiocchi d'avena",
    "urlCrea": "https://www.alimentinutrizione.it/tabelle-nutrizionali/003030",
    "kcal": 367,
    "c": 66.8,
    "p": 8,
    "g": 7.5,
    "zuccheri": 0.6,
    "fibre": 8.3,
    "amidoCrea": 60.2,
    "valoriMancanti": [
      "grassiSaturi",
      "sodioMg",
      "potassioMg"
    ]
  },
  "Latte intero": {
    "fonte": "CREA",
    "codiceCrea": "135010",
    "nomeCrea": "Latte di vacca, pastorizzato, intero",
    "urlCrea": "https://www.alimentinutrizione.it/tabelle-nutrizionali/135010",
    "kcal": 64,
    "c": 4.9,
    "p": 3.3,
    "g": 3.6,
    "zuccheri": 4.9,
    "fibre": 0,
    "grassiSaturi": 2.3,
    "sodioMg": 50,
    "potassioMg": 150,
    "amidoCrea": 0,
    "valoriMancanti": []
  },
  "Latte scremato": {
    "fonte": "CREA",
    "codiceCrea": "135030",
    "nomeCrea": "Latte di vacca, pastorizzato, scremato",
    "urlCrea": "https://www.alimentinutrizione.it/tabelle-nutrizionali/135030",
    "kcal": 36,
    "c": 5.3,
    "p": 3.6,
    "g": 0.2,
    "zuccheri": 5.3,
    "fibre": 0,
    "grassiSaturi": 0.1,
    "sodioMg": 52,
    "potassioMg": 150,
    "amidoCrea": 0,
    "valoriMancanti": []
  },
  "Uova intere": {
    "fonte": "CREA",
    "codiceCrea": "181100",
    "nomeCrea": "Uova di gallina, intero",
    "urlCrea": "https://www.alimentinutrizione.it/tabelle-nutrizionali/181100",
    "kcal": 128,
    "p": 12.4,
    "g": 8.7,
    "fibre": 0,
    "grassiSaturi": 4,
    "sodioMg": 137,
    "potassioMg": 133,
    "amidoCrea": 0,
    "valoriMancanti": [
      "c",
      "zuccheri"
    ]
  },
  "Albume": {
    "fonte": "CREA",
    "codiceCrea": "182010",
    "nomeCrea": "Uova di gallina, albume",
    "urlCrea": "https://www.alimentinutrizione.it/tabelle-nutrizionali/182010",
    "kcal": 43,
    "p": 10.7,
    "fibre": 0,
    "sodioMg": 179,
    "potassioMg": 135,
    "amidoCrea": 0,
    "valoriMancanti": [
      "c",
      "g",
      "zuccheri",
      "grassiSaturi"
    ]
  },
  "Yogurt greco 0%": {
    "fonte": "CREA",
    "codiceCrea": "150030",
    "nomeCrea": "Yogurt greco, 0% lipidi",
    "urlCrea": "https://www.alimentinutrizione.it/tabelle-nutrizionali/150030",
    "kcal": 51,
    "c": 4,
    "p": 9,
    "g": 0,
    "zuccheri": 4,
    "fibre": 0,
    "amidoCrea": 0,
    "valoriMancanti": [
      "grassiSaturi",
      "sodioMg",
      "potassioMg"
    ]
  },
  "Yogurt greco intero": {
    "fonte": "CREA",
    "codiceCrea": "150020",
    "nomeCrea": "Yogurt greco, da latte intero",
    "urlCrea": "https://www.alimentinutrizione.it/tabelle-nutrizionali/150020",
    "kcal": 115,
    "c": 2,
    "p": 6.4,
    "g": 9.1,
    "zuccheri": 2,
    "fibre": 0,
    "sodioMg": 71,
    "potassioMg": 150,
    "amidoCrea": 0,
    "valoriMancanti": [
      "grassiSaturi"
    ]
  },
  "Pane integrale": {
    "fonte": "CREA",
    "codiceCrea": "000550",
    "nomeCrea": "Pane di tipo integrale",
    "urlCrea": "https://www.alimentinutrizione.it/tabelle-nutrizionali/000550",
    "kcal": 224,
    "c": 44.1,
    "p": 8.5,
    "g": 1.3,
    "zuccheri": 2,
    "fibre": 6.5,
    "sodioMg": 511,
    "potassioMg": 198,
    "amidoCrea": 38.2,
    "valoriMancanti": [
      "grassiSaturi"
    ]
  },
  "Pane bianco": {
    "fonte": "CREA",
    "codiceCrea": "000530",
    "nomeCrea": "Pane bianco",
    "urlCrea": "https://www.alimentinutrizione.it/tabelle-nutrizionali/000530",
    "kcal": 268,
    "c": 59.5,
    "p": 8.1,
    "g": 0.5,
    "zuccheri": 2,
    "fibre": 3.8,
    "sodioMg": 293,
    "amidoCrea": 52.3,
    "valoriMancanti": [
      "grassiSaturi",
      "potassioMg"
    ]
  },
  "Fette biscottate": {
    "fonte": "CREA",
    "codiceCrea": "001500",
    "nomeCrea": "Fette biscottate",
    "urlCrea": "https://www.alimentinutrizione.it/tabelle-nutrizionali/001500",
    "kcal": 387,
    "c": 75,
    "p": 11.3,
    "g": 6,
    "zuccheri": 2.2,
    "fibre": 3.5,
    "amidoCrea": 66.2,
    "valoriMancanti": [
      "grassiSaturi",
      "sodioMg",
      "potassioMg"
    ]
  },
  "Marmellata": {
    "fonte": "CREA",
    "codiceCrea": "204500",
    "nomeCrea": "Marmellata",
    "urlCrea": "https://www.alimentinutrizione.it/tabelle-nutrizionali/204500",
    "kcal": 227,
    "c": 58.7,
    "p": 0.5,
    "zuccheri": 58.7,
    "fibre": 2.2,
    "sodioMg": 12,
    "potassioMg": 100,
    "amidoCrea": 0,
    "valoriMancanti": [
      "g_crea(tr)",
      "grassiSaturi",
      "g"
    ]
  },
  "Miele": {
    "fonte": "CREA",
    "codiceCrea": "210010",
    "nomeCrea": "Miele",
    "urlCrea": "https://www.alimentinutrizione.it/tabelle-nutrizionali/210010",
    "kcal": 304,
    "c": 80.3,
    "p": 0.6,
    "g": 0,
    "zuccheri": 80.3,
    "fibre": 0,
    "sodioMg": 11,
    "potassioMg": 51,
    "amidoCrea": 0,
    "valoriMancanti": [
      "grassiSaturi"
    ]
  },
  "Banana": {
    "fonte": "CREA",
    "codiceCrea": "007510",
    "nomeCrea": "Banane, fresche",
    "urlCrea": "https://www.alimentinutrizione.it/tabelle-nutrizionali/007510",
    "kcal": 76,
    "c": 17.4,
    "p": 1.2,
    "g": 0.3,
    "zuccheri": 14.8,
    "fibre": 1.8,
    "sodioMg": 1,
    "potassioMg": 350,
    "amidoCrea": 2.4,
    "valoriMancanti": [
      "grassiSaturi"
    ]
  },
  "Mela": {
    "fonte": "CREA",
    "codiceCrea": "007120",
    "nomeCrea": "Mele, fresche, con buccia",
    "urlCrea": "https://www.alimentinutrizione.it/tabelle-nutrizionali/007120",
    "kcal": 44,
    "c": 10,
    "p": 0.2,
    "zuccheri": 10,
    "fibre": 2.6,
    "sodioMg": 2,
    "potassioMg": 76,
    "amidoCrea": 0,
    "valoriMancanti": [
      "g_crea(tr)",
      "grassiSaturi",
      "g"
    ]
  },
  "Noci": {
    "fonte": "CREA",
    "codiceCrea": "008570",
    "nomeCrea": "Noci, secche",
    "urlCrea": "https://www.alimentinutrizione.it/tabelle-nutrizionali/008570",
    "kcal": 702,
    "c": 5.1,
    "p": 14.3,
    "g": 68.1,
    "zuccheri": 3.1,
    "fibre": 6.2,
    "grassiSaturi": 6.8,
    "sodioMg": 2,
    "potassioMg": 368,
    "amidoCrea": 1.8,
    "valoriMancanti": []
  },
  "Mandorle": {
    "fonte": "CREA",
    "codiceCrea": "008540",
    "nomeCrea": "Mandorle dolci, secche",
    "urlCrea": "https://www.alimentinutrizione.it/tabelle-nutrizionali/008540",
    "kcal": 628,
    "c": 4.6,
    "p": 22,
    "g": 55.3,
    "zuccheri": 3.7,
    "fibre": 12.7,
    "grassiSaturi": 4.6,
    "sodioMg": 14,
    "potassioMg": 780,
    "amidoCrea": 0.8,
    "valoriMancanti": []
  },
  "Burro di arachidi": {
    "fonte": "CREA",
    "codiceCrea": "009010",
    "nomeCrea": "Burro d'arachidi",
    "urlCrea": "https://www.alimentinutrizione.it/tabelle-nutrizionali/009010",
    "kcal": 625,
    "c": 8,
    "p": 24.9,
    "g": 53.7,
    "zuccheri": 4.4,
    "fibre": 6,
    "grassiSaturi": 11.2,
    "sodioMg": 370,
    "potassioMg": 680,
    "amidoCrea": 3.3,
    "valoriMancanti": []
  },
  "Pasta (cruda)": {
    "fonte": "CREA",
    "codiceCrea": "000800",
    "nomeCrea": "Pasta di semola",
    "urlCrea": "https://www.alimentinutrizione.it/tabelle-nutrizionali/000800",
    "kcal": 341,
    "c": 72.7,
    "p": 13.5,
    "g": 1.2,
    "zuccheri": 2.2,
    "fibre": 1.7,
    "grassiSaturi": 0.2,
    "sodioMg": 4,
    "potassioMg": 192,
    "amidoCrea": 64.1,
    "valoriMancanti": []
  },
  "Riso (crudo)": {
    "fonte": "CREA",
    "codiceCrea": "000100",
    "nomeCrea": "Riso, brillato",
    "urlCrea": "https://www.alimentinutrizione.it/tabelle-nutrizionali/000100",
    "kcal": 334,
    "c": 80.4,
    "p": 6.7,
    "g": 0.4,
    "zuccheri": 0.2,
    "fibre": 1,
    "grassiSaturi": 0.1,
    "sodioMg": 5,
    "potassioMg": 92,
    "amidoCrea": 72.9,
    "valoriMancanti": []
  },
  "Patate": {
    "fonte": "CREA",
    "codiceCrea": "006500",
    "nomeCrea": "Patate, crude",
    "urlCrea": "https://www.alimentinutrizione.it/tabelle-nutrizionali/006500",
    "kcal": 72,
    "c": 16,
    "p": 2,
    "g": 0.1,
    "zuccheri": 1,
    "fibre": 1.8,
    "sodioMg": 7,
    "potassioMg": 570,
    "amidoCrea": 13.5,
    "valoriMancanti": [
      "grassiSaturi"
    ]
  },
  "Cous cous (crudo)": {
    "fonte": "CREA",
    "codiceCrea": "000045",
    "nomeCrea": "Couscous, crudo",
    "urlCrea": "https://www.alimentinutrizione.it/tabelle-nutrizionali/000045",
    "kcal": 361,
    "c": 76.5,
    "p": 13.7,
    "g": 1.1,
    "zuccheri": 2.7,
    "fibre": 4.5,
    "sodioMg": 10,
    "potassioMg": 247,
    "amidoCrea": 67.1,
    "valoriMancanti": [
      "grassiSaturi"
    ]
  },
  "Quinoa (cruda)": {
    "fonte": "CREA",
    "codiceCrea": "000096",
    "nomeCrea": "Quinoa, cruda",
    "urlCrea": "https://www.alimentinutrizione.it/tabelle-nutrizionali/000096",
    "kcal": 376,
    "c": 57.8,
    "p": 15.4,
    "g": 8.1,
    "zuccheri": 5.3,
    "fibre": 12.2,
    "grassiSaturi": 2.7,
    "potassioMg": 655,
    "amidoCrea": 47.7,
    "valoriMancanti": [
      "sodioMg"
    ]
  },
  "Tacchino": {
    "fonte": "CREA",
    "codiceCrea": "106850",
    "nomeCrea": "Tacchino, fesa, crudo",
    "urlCrea": "https://www.alimentinutrizione.it/tabelle-nutrizionali/106850",
    "kcal": 107,
    "c": 0,
    "p": 24,
    "g": 1.2,
    "zuccheri": 0,
    "fibre": 0,
    "grassiSaturi": 0.4,
    "sodioMg": 52,
    "potassioMg": 382,
    "amidoCrea": 0,
    "valoriMancanti": []
  },
  "Maiale magro": {
    "fonte": "CREA",
    "codiceCrea": "105210",
    "nomeCrea": "Maiale, lombo, crudo",
    "urlCrea": "https://www.alimentinutrizione.it/tabelle-nutrizionali/105210",
    "kcal": 146,
    "c": 0,
    "p": 20.7,
    "g": 7,
    "zuccheri": 0,
    "fibre": 0,
    "grassiSaturi": 2.5,
    "sodioMg": 73,
    "potassioMg": 220,
    "amidoCrea": 0,
    "valoriMancanti": []
  },
  "Prosciutto cotto": {
    "fonte": "CREA",
    "codiceCrea": "110400",
    "nomeCrea": "Prosciutto cotto",
    "urlCrea": "https://www.alimentinutrizione.it/tabelle-nutrizionali/110400",
    "kcal": 138,
    "c": 1.7,
    "p": 15.7,
    "g": 7.6,
    "fibre": 0,
    "grassiSaturi": 3,
    "sodioMg": 840,
    "potassioMg": 311,
    "amidoCrea": 0,
    "valoriMancanti": [
      "zuccheri"
    ]
  },
  "Bresaola": {
    "fonte": "CREA",
    "codiceCrea": "110020",
    "nomeCrea": "Bresaola della Valtellina IGP",
    "urlCrea": "https://www.alimentinutrizione.it/tabelle-nutrizionali/110020",
    "kcal": 152,
    "c": 0.4,
    "p": 33.1,
    "g": 2,
    "fibre": 0,
    "grassiSaturi": 0.7,
    "sodioMg": 1600,
    "potassioMg": 630,
    "amidoCrea": 0,
    "valoriMancanti": [
      "zuccheri"
    ]
  },
  "Tonno al naturale": {
    "fonte": "CREA",
    "codiceCrea": "123550",
    "nomeCrea": "Tonno in salamoia, sgocciolato",
    "urlCrea": "https://www.alimentinutrizione.it/tabelle-nutrizionali/123550",
    "kcal": 103,
    "c": 0,
    "p": 25.1,
    "g": 0.3,
    "zuccheri": 0,
    "fibre": 0,
    "sodioMg": 336,
    "potassioMg": 280,
    "amidoCrea": 0,
    "valoriMancanti": [
      "grassiSaturi"
    ]
  },
  "Salmone": {
    "fonte": "CREA",
    "codiceCrea": "122400",
    "nomeCrea": "Salmone",
    "urlCrea": "https://www.alimentinutrizione.it/tabelle-nutrizionali/122400",
    "kcal": 185,
    "c": 1,
    "p": 18.4,
    "g": 12,
    "zuccheri": 1,
    "fibre": 0,
    "grassiSaturi": 3.4,
    "sodioMg": 98,
    "potassioMg": 310,
    "amidoCrea": 0,
    "valoriMancanti": []
  },
  "Merluzzo": {
    "fonte": "CREA",
    "codiceCrea": "121410",
    "nomeCrea": "Merluzzo o nasello",
    "urlCrea": "https://www.alimentinutrizione.it/tabelle-nutrizionali/121410",
    "kcal": 71,
    "c": 0,
    "p": 17,
    "g": 0.3,
    "zuccheri": 0,
    "fibre": 0,
    "grassiSaturi": 0.1,
    "sodioMg": 77,
    "potassioMg": 320,
    "amidoCrea": 0,
    "valoriMancanti": []
  },
  "Orata": {
    "fonte": "CREA",
    "codiceCrea": "121720",
    "nomeCrea": "Orata, filetti",
    "urlCrea": "https://www.alimentinutrizione.it/tabelle-nutrizionali/121720",
    "kcal": 121,
    "c": 1,
    "p": 20.7,
    "g": 3.8,
    "zuccheri": 1,
    "fibre": 0,
    "grassiSaturi": 1.1,
    "amidoCrea": 0,
    "valoriMancanti": [
      "sodioMg",
      "potassioMg"
    ]
  },
  "Gamberi": {
    "fonte": "CREA",
    "codiceCrea": "128100",
    "nomeCrea": "Gamberi",
    "urlCrea": "https://www.alimentinutrizione.it/tabelle-nutrizionali/128100",
    "kcal": 71,
    "c": 2.9,
    "p": 13.6,
    "g": 0.6,
    "zuccheri": 2.9,
    "fibre": 0,
    "sodioMg": 146,
    "potassioMg": 266,
    "amidoCrea": 0,
    "valoriMancanti": [
      "grassiSaturi"
    ]
  },
  "Mozzarella": {
    "fonte": "CREA",
    "codiceCrea": "164820",
    "nomeCrea": "Mozzarella di vacca",
    "urlCrea": "https://www.alimentinutrizione.it/tabelle-nutrizionali/164820",
    "kcal": 253,
    "c": 0.7,
    "p": 18.7,
    "g": 19.5,
    "zuccheri": 0.7,
    "fibre": 0,
    "sodioMg": 200,
    "potassioMg": 145,
    "amidoCrea": 0,
    "valoriMancanti": [
      "grassiSaturi"
    ]
  },
  "Parmigiano": {
    "fonte": "CREA",
    "codiceCrea": "166000",
    "nomeCrea": "Parmigiano Reggiano DOP",
    "urlCrea": "https://www.alimentinutrizione.it/tabelle-nutrizionali/166000",
    "kcal": 397,
    "p": 32.4,
    "g": 29.7,
    "fibre": 0,
    "grassiSaturi": 19.6,
    "sodioMg": 600,
    "potassioMg": 102,
    "amidoCrea": 0,
    "valoriMancanti": [
      "c",
      "zuccheri"
    ]
  },
  "Ricotta": {
    "fonte": "CREA",
    "codiceCrea": "166820",
    "nomeCrea": "Ricotta di vacca",
    "urlCrea": "https://www.alimentinutrizione.it/tabelle-nutrizionali/166820",
    "kcal": 146,
    "c": 3.5,
    "p": 8.8,
    "g": 10.9,
    "zuccheri": 3.5,
    "fibre": 0,
    "grassiSaturi": 7.4,
    "sodioMg": 78,
    "potassioMg": 119,
    "amidoCrea": 0,
    "valoriMancanti": []
  },
  "Fiocchi di latte": {
    "fonte": "CREA",
    "codiceCrea": "170010",
    "nomeCrea": "Fiocchi di formaggio magro",
    "urlCrea": "https://www.alimentinutrizione.it/tabelle-nutrizionali/170010",
    "kcal": 115,
    "c": 3.2,
    "p": 9.7,
    "g": 7.1,
    "zuccheri": 3.2,
    "fibre": 0,
    "sodioMg": 290,
    "amidoCrea": 0,
    "valoriMancanti": [
      "grassiSaturi",
      "potassioMg"
    ]
  },
  "Olio EVO": {
    "fonte": "CREA",
    "codiceCrea": "009210",
    "nomeCrea": "Olio di oliva extra vergine",
    "urlCrea": "https://www.alimentinutrizione.it/tabelle-nutrizionali/009210",
    "kcal": 899,
    "c": 0,
    "p": 0,
    "g": 99.9,
    "zuccheri": 0,
    "fibre": 0,
    "grassiSaturi": 15.3,
    "amidoCrea": 0,
    "valoriMancanti": [
      "sodioMg",
      "potassioMg"
    ]
  },
  "Burro": {
    "fonte": "CREA",
    "codiceCrea": "190010",
    "nomeCrea": "Burro",
    "urlCrea": "https://www.alimentinutrizione.it/tabelle-nutrizionali/190010",
    "kcal": 758,
    "c": 1.1,
    "p": 0.8,
    "g": 83.4,
    "zuccheri": 1.1,
    "fibre": 0,
    "grassiSaturi": 54.2,
    "sodioMg": 7,
    "potassioMg": 15,
    "amidoCrea": 0,
    "valoriMancanti": []
  },
  "Avocado": {
    "fonte": "CREA",
    "codiceCrea": "007490",
    "nomeCrea": "Avocado, fresco",
    "urlCrea": "https://www.alimentinutrizione.it/tabelle-nutrizionali/007490",
    "kcal": 238,
    "c": 1.8,
    "p": 4.4,
    "g": 23,
    "zuccheri": 1.8,
    "fibre": 3.3,
    "grassiSaturi": 2.6,
    "sodioMg": 2,
    "potassioMg": 450,
    "valoriMancanti": [
      "amidoCrea"
    ]
  },
  "Pomodoro": {
    "fonte": "CREA",
    "codiceCrea": "006610",
    "nomeCrea": "Pomodori, maturi, freschi",
    "urlCrea": "https://www.alimentinutrizione.it/tabelle-nutrizionali/006610",
    "kcal": 23,
    "c": 3.5,
    "p": 1,
    "g": 0.2,
    "zuccheri": 3.5,
    "fibre": 2,
    "sodioMg": 6,
    "potassioMg": 297,
    "amidoCrea": 0,
    "valoriMancanti": [
      "grassiSaturi"
    ]
  },
  "Insalata": {
    "fonte": "CREA",
    "codiceCrea": "005410",
    "nomeCrea": "Lattuga, fresca",
    "urlCrea": "https://www.alimentinutrizione.it/tabelle-nutrizionali/005410",
    "kcal": 22,
    "c": 2.2,
    "p": 1.8,
    "g": 0.4,
    "zuccheri": 2.2,
    "fibre": 1.5,
    "sodioMg": 9,
    "potassioMg": 240,
    "amidoCrea": 0,
    "valoriMancanti": [
      "grassiSaturi"
    ]
  },
  "Ceci cotti": {
    "fonte": "CREA",
    "codiceCrea": "004005",
    "nomeCrea": "Ceci, secchi, cotti, bolliti",
    "urlCrea": "https://www.alimentinutrizione.it/tabelle-nutrizionali/004005",
    "kcal": 132,
    "c": 18.9,
    "p": 7,
    "g": 2.4,
    "zuccheri": 1.3,
    "fibre": 5.8,
    "sodioMg": 5,
    "potassioMg": 302,
    "amidoCrea": 16,
    "valoriMancanti": [
      "grassiSaturi"
    ]
  },
  "Fagioli cotti": {
    "fonte": "CREA",
    "codiceCrea": "004105",
    "nomeCrea": "Fagioli, cotti, bolliti",
    "urlCrea": "https://www.alimentinutrizione.it/tabelle-nutrizionali/004105",
    "kcal": 117,
    "c": 17,
    "p": 7.9,
    "g": 0.7,
    "zuccheri": 1.2,
    "fibre": 7.8,
    "amidoCrea": 14.4,
    "valoriMancanti": [
      "grassiSaturi",
      "sodioMg",
      "potassioMg"
    ]
  },
  "Lenticchie cotte": {
    "fonte": "CREA",
    "codiceCrea": "004505",
    "nomeCrea": "Lenticchie, secche, cotte, bollite",
    "urlCrea": "https://www.alimentinutrizione.it/tabelle-nutrizionali/004505",
    "kcal": 109,
    "c": 16.3,
    "p": 6.9,
    "g": 0.4,
    "zuccheri": 0.7,
    "fibre": 8.3,
    "sodioMg": 2,
    "potassioMg": 266,
    "amidoCrea": 13.5,
    "valoriMancanti": [
      "grassiSaturi"
    ]
  },
  "Cioccolato fondente": {
    "fonte": "CREA",
    "codiceCrea": "203020",
    "nomeCrea": "Cioccolato, fondente",
    "urlCrea": "https://www.alimentinutrizione.it/tabelle-nutrizionali/203020",
    "kcal": 531,
    "c": 49.7,
    "p": 6.6,
    "g": 33.6,
    "zuccheri": 49.7,
    "fibre": 8,
    "grassiSaturi": 20.8,
    "sodioMg": 11,
    "potassioMg": 300,
    "valoriMancanti": [
      "amidoCrea"
    ]
  },
  "Agnello": {
    "fonte": "CREA",
    "codiceCrea": "104020",
    "nomeCrea": "Agnello, crudo",
    "urlCrea": "https://www.alimentinutrizione.it/tabelle-nutrizionali/104020",
    "kcal": 159,
    "c": 0,
    "p": 20,
    "g": 8.8,
    "zuccheri": 0,
    "fibre": 0,
    "grassiSaturi": 4.7,
    "sodioMg": 88,
    "potassioMg": 350,
    "amidoCrea": 0,
    "valoriMancanti": []
  },
  "Ananas": {
    "fonte": "CREA",
    "codiceCrea": "007460",
    "nomeCrea": "Ananas, fresco",
    "urlCrea": "https://www.alimentinutrizione.it/tabelle-nutrizionali/007460",
    "kcal": 42,
    "c": 10,
    "p": 0.5,
    "g": 0,
    "zuccheri": 10,
    "fibre": 1,
    "sodioMg": 2,
    "potassioMg": 250,
    "amidoCrea": 0,
    "valoriMancanti": [
      "grassiSaturi"
    ]
  },
  "Arancia": {
    "fonte": "CREA",
    "codiceCrea": "008000",
    "nomeCrea": "Arance, fresche",
    "urlCrea": "https://www.alimentinutrizione.it/tabelle-nutrizionali/008000",
    "kcal": 37,
    "c": 7.8,
    "p": 0.7,
    "g": 0.2,
    "zuccheri": 7.8,
    "fibre": 1.6,
    "sodioMg": 3,
    "potassioMg": 200,
    "amidoCrea": 0,
    "valoriMancanti": [
      "grassiSaturi"
    ]
  },
  "Asparagi": {
    "fonte": "CREA",
    "codiceCrea": "005040",
    "nomeCrea": "Asparagi di campo, crudi",
    "urlCrea": "https://www.alimentinutrizione.it/tabelle-nutrizionali/005040",
    "kcal": 33,
    "c": 3.3,
    "p": 3.6,
    "g": 0.2,
    "zuccheri": 3.3,
    "fibre": 2,
    "sodioMg": 1,
    "potassioMg": 260,
    "amidoCrea": 0,
    "valoriMancanti": [
      "grassiSaturi"
    ]
  },
  "Barbabietola": {
    "fonte": "CREA",
    "codiceCrea": "005060",
    "nomeCrea": "Barbabietole rosse, crude",
    "urlCrea": "https://www.alimentinutrizione.it/tabelle-nutrizionali/005060",
    "kcal": 25,
    "c": 4,
    "p": 1.1,
    "zuccheri": 4,
    "fibre": 2.6,
    "sodioMg": 84,
    "potassioMg": 300,
    "amidoCrea": 0,
    "valoriMancanti": [
      "g",
      "grassiSaturi"
    ]
  },
  "Broccoli": {
    "fonte": "CREA",
    "codiceCrea": "005110",
    "nomeCrea": "Broccolo a testa, crudo",
    "urlCrea": "https://www.alimentinutrizione.it/tabelle-nutrizionali/005110",
    "kcal": 33,
    "c": 3.1,
    "p": 3,
    "g": 0.4,
    "zuccheri": 3.1,
    "fibre": 3.1,
    "sodioMg": 12,
    "potassioMg": 340,
    "amidoCrea": 0,
    "valoriMancanti": [
      "grassiSaturi"
    ]
  },
  "Carote": {
    "fonte": "CREA",
    "codiceCrea": "005150",
    "nomeCrea": "Carote, crude",
    "urlCrea": "https://www.alimentinutrizione.it/tabelle-nutrizionali/005150",
    "kcal": 41,
    "c": 7.6,
    "p": 1.1,
    "g": 0.2,
    "zuccheri": 7.6,
    "fibre": 3.1,
    "sodioMg": 95,
    "potassioMg": 220,
    "amidoCrea": 0,
    "valoriMancanti": [
      "grassiSaturi"
    ]
  },
  "Cavolfiore": {
    "fonte": "CREA",
    "codiceCrea": "005160",
    "nomeCrea": "Cavolfiore, crudo",
    "urlCrea": "https://www.alimentinutrizione.it/tabelle-nutrizionali/005160",
    "kcal": 30,
    "c": 2.7,
    "p": 3.2,
    "g": 0.2,
    "zuccheri": 2.4,
    "fibre": 2.4,
    "sodioMg": 8,
    "potassioMg": 350,
    "amidoCrea": 0.3,
    "valoriMancanti": [
      "grassiSaturi"
    ]
  },
  "Cetriolo": {
    "fonte": "CREA",
    "codiceCrea": "005220",
    "nomeCrea": "Cetrioli, freschi",
    "urlCrea": "https://www.alimentinutrizione.it/tabelle-nutrizionali/005220",
    "kcal": 16,
    "c": 1.8,
    "p": 0.7,
    "g": 0.5,
    "zuccheri": 1.8,
    "fibre": 0.8,
    "sodioMg": 13,
    "potassioMg": 140,
    "amidoCrea": 0,
    "valoriMancanti": [
      "grassiSaturi"
    ]
  },
  "Cipolla": {
    "fonte": "CREA",
    "codiceCrea": "005300",
    "nomeCrea": "Cipolle, crude",
    "urlCrea": "https://www.alimentinutrizione.it/tabelle-nutrizionali/005300",
    "kcal": 28,
    "c": 5.7,
    "p": 1,
    "g": 0.1,
    "zuccheri": 5.7,
    "fibre": 1,
    "sodioMg": 10,
    "potassioMg": 140,
    "amidoCrea": 0,
    "valoriMancanti": [
      "grassiSaturi"
    ]
  },
  "Cornetto": {
    "fonte": "CREA",
    "codiceCrea": "002500",
    "nomeCrea": "Cornetti",
    "urlCrea": "https://www.alimentinutrizione.it/tabelle-nutrizionali/002500",
    "kcal": 403,
    "c": 54.7,
    "p": 7.2,
    "g": 18.3,
    "zuccheri": 10.6,
    "fibre": 2.1,
    "sodioMg": 350,
    "potassioMg": 52,
    "amidoCrea": 40.1,
    "valoriMancanti": [
      "grassiSaturi"
    ]
  },
  "Cozze": {
    "fonte": "CREA",
    "codiceCrea": "127120",
    "nomeCrea": "Cozza o mitilo",
    "urlCrea": "https://www.alimentinutrizione.it/tabelle-nutrizionali/127120",
    "kcal": 84,
    "c": 3.4,
    "p": 11.7,
    "g": 2.7,
    "zuccheri": 0.3,
    "fibre": 0,
    "grassiSaturi": 0.8,
    "sodioMg": 290,
    "potassioMg": 320,
    "amidoCrea": 2.8,
    "valoriMancanti": []
  },
  "Datteri": {
    "fonte": "CREA",
    "codiceCrea": "007630",
    "nomeCrea": "Datteri, secchi",
    "urlCrea": "https://www.alimentinutrizione.it/tabelle-nutrizionali/007630",
    "kcal": 270,
    "c": 63.1,
    "p": 2.7,
    "g": 0.6,
    "zuccheri": 63.1,
    "fibre": 8.7,
    "sodioMg": 5,
    "potassioMg": 750,
    "amidoCrea": 0,
    "valoriMancanti": [
      "grassiSaturi"
    ]
  },
  "Farina di avena": {
    "fonte": "CREA",
    "codiceCrea": "000200",
    "nomeCrea": "Farina d'avena",
    "urlCrea": "https://www.alimentinutrizione.it/tabelle-nutrizionali/000200",
    "kcal": 378,
    "c": 66.3,
    "p": 12.6,
    "g": 7.1,
    "zuccheri": 1.2,
    "fibre": 7.6,
    "grassiSaturi": 1.5,
    "sodioMg": 33,
    "potassioMg": 370,
    "amidoCrea": 59.2,
    "valoriMancanti": []
  },
  "Farro (crudo)": {
    "fonte": "CREA",
    "codiceCrea": "000020",
    "nomeCrea": "Farro perlato, crudo",
    "urlCrea": "https://www.alimentinutrizione.it/tabelle-nutrizionali/000020",
    "kcal": 353,
    "c": 69.3,
    "p": 14.6,
    "g": 2.4,
    "zuccheri": 2.4,
    "fibre": 6.5,
    "sodioMg": 10,
    "potassioMg": 407,
    "amidoCrea": 60.9,
    "valoriMancanti": [
      "grassiSaturi"
    ]
  },
  "Fichi": {
    "fonte": "CREA",
    "codiceCrea": "007050",
    "nomeCrea": "Fichi, freschi",
    "urlCrea": "https://www.alimentinutrizione.it/tabelle-nutrizionali/007050",
    "kcal": 63,
    "c": 14.2,
    "p": 0.9,
    "g": 0.2,
    "zuccheri": 14.2,
    "fibre": 2,
    "sodioMg": 2,
    "potassioMg": 270,
    "amidoCrea": 0,
    "valoriMancanti": [
      "grassiSaturi"
    ]
  },
  "Fragole": {
    "fonte": "CREA",
    "codiceCrea": "007730",
    "nomeCrea": "Fragole, fresche",
    "urlCrea": "https://www.alimentinutrizione.it/tabelle-nutrizionali/007730",
    "kcal": 30,
    "c": 5.3,
    "p": 0.9,
    "g": 0.4,
    "zuccheri": 5.3,
    "fibre": 1.6,
    "sodioMg": 2,
    "potassioMg": 160,
    "amidoCrea": 0,
    "valoriMancanti": [
      "grassiSaturi"
    ]
  },
  "Funghi": {
    "fonte": "CREA",
    "codiceCrea": "006000",
    "nomeCrea": "Funghi coltivati, prataioli, crudi",
    "urlCrea": "https://www.alimentinutrizione.it/tabelle-nutrizionali/006000",
    "kcal": 24,
    "c": 0.8,
    "p": 3.7,
    "g": 0.2,
    "zuccheri": 0.8,
    "fibre": 2.3,
    "sodioMg": 5,
    "potassioMg": 320,
    "amidoCrea": 0,
    "valoriMancanti": [
      "grassiSaturi"
    ]
  },
  "Gnocchi di patate": {
    "fonte": "CREA",
    "codiceCrea": "006590",
    "nomeCrea": "Gnocchi di patate, crudi",
    "urlCrea": "https://www.alimentinutrizione.it/tabelle-nutrizionali/006590",
    "kcal": 164,
    "c": 37.9,
    "p": 3.9,
    "g": 0.3,
    "zuccheri": 1.4,
    "fibre": 1.9,
    "sodioMg": 9,
    "potassioMg": 310,
    "amidoCrea": 33.2,
    "valoriMancanti": [
      "grassiSaturi"
    ]
  },
  "Grana Padano": {
    "fonte": "CREA",
    "codiceCrea": "162410",
    "nomeCrea": "Grana Padano, DOP",
    "urlCrea": "https://www.alimentinutrizione.it/tabelle-nutrizionali/162410",
    "kcal": 392,
    "c": 0,
    "p": 33.9,
    "g": 28.5,
    "zuccheri": 0,
    "fibre": 0,
    "grassiSaturi": 19.5,
    "sodioMg": 700,
    "potassioMg": 120,
    "amidoCrea": 0,
    "valoriMancanti": []
  },
  "Kiwi": {
    "fonte": "CREA",
    "codiceCrea": "007570",
    "nomeCrea": "Kiwi, freschi",
    "urlCrea": "https://www.alimentinutrizione.it/tabelle-nutrizionali/007570",
    "kcal": 48,
    "c": 9,
    "p": 1.2,
    "g": 0.6,
    "zuccheri": 9,
    "fibre": 2.2,
    "sodioMg": 5,
    "potassioMg": 400,
    "valoriMancanti": [
      "amidoCrea",
      "grassiSaturi"
    ]
  },
  "Latte di soia": {
    "fonte": "CREA",
    "codiceCrea": "509010",
    "nomeCrea": "Soia, bevanda",
    "urlCrea": "https://www.alimentinutrizione.it/tabelle-nutrizionali/509010",
    "kcal": 32,
    "c": 0.8,
    "p": 2.9,
    "g": 1.9,
    "zuccheri": 0.8,
    "sodioMg": 32,
    "potassioMg": 120,
    "valoriMancanti": [
      "amidoCrea",
      "fibre",
      "grassiSaturi"
    ]
  },
  "Lattuga": {
    "fonte": "CREA",
    "codiceCrea": "005410",
    "nomeCrea": "Lattuga, fresca",
    "urlCrea": "https://www.alimentinutrizione.it/tabelle-nutrizionali/005410",
    "kcal": 22,
    "c": 2.2,
    "p": 1.8,
    "g": 0.4,
    "zuccheri": 2.2,
    "fibre": 1.5,
    "sodioMg": 9,
    "potassioMg": 240,
    "amidoCrea": 0,
    "valoriMancanti": [
      "grassiSaturi"
    ]
  },
  "Mais dolce": {
    "fonte": "CREA",
    "codiceCrea": "000070",
    "nomeCrea": "Mais, dolce, in scatola, sgocciolato",
    "urlCrea": "https://www.alimentinutrizione.it/tabelle-nutrizionali/000070",
    "kcal": 105,
    "c": 20.5,
    "p": 3.4,
    "g": 1.3,
    "zuccheri": 5.3,
    "fibre": 1.4,
    "sodioMg": 270,
    "potassioMg": 220,
    "amidoCrea": 13.8,
    "valoriMancanti": [
      "grassiSaturi"
    ]
  },
  "Melanzane": {
    "fonte": "CREA",
    "codiceCrea": "005500",
    "nomeCrea": "Melanzane, crude",
    "urlCrea": "https://www.alimentinutrizione.it/tabelle-nutrizionali/005500",
    "kcal": 23,
    "c": 2.6,
    "p": 1,
    "g": 0.4,
    "zuccheri": 2.6,
    "fibre": 2.6,
    "sodioMg": 3,
    "potassioMg": 190,
    "amidoCrea": 0,
    "valoriMancanti": [
      "grassiSaturi"
    ]
  },
  "Mirtilli": {
    "fonte": "CREA",
    "codiceCrea": "007760",
    "nomeCrea": "Mirtilli, freschi",
    "urlCrea": "https://www.alimentinutrizione.it/tabelle-nutrizionali/007760",
    "kcal": 49,
    "c": 10.1,
    "p": 0.9,
    "g": 0.2,
    "zuccheri": 10.1,
    "fibre": 3.1,
    "sodioMg": 2,
    "potassioMg": 160,
    "amidoCrea": 0,
    "valoriMancanti": [
      "grassiSaturi"
    ]
  },
  "Nocciole": {
    "fonte": "CREA",
    "codiceCrea": "008550",
    "nomeCrea": "Nocciole, secche",
    "urlCrea": "https://www.alimentinutrizione.it/tabelle-nutrizionali/008550",
    "kcal": 671,
    "c": 6.1,
    "p": 13.8,
    "g": 64.1,
    "zuccheri": 4.1,
    "fibre": 8.1,
    "grassiSaturi": 4.2,
    "sodioMg": 11,
    "potassioMg": 466,
    "amidoCrea": 1.8,
    "valoriMancanti": []
  },
  "Olio di cocco": {
    "fonte": "CREA",
    "codiceCrea": "009620",
    "nomeCrea": "Olio di cocco",
    "urlCrea": "https://www.alimentinutrizione.it/tabelle-nutrizionali/009620",
    "kcal": 899,
    "c": 0,
    "p": 0,
    "g": 99.9,
    "zuccheri": 0,
    "fibre": 0,
    "grassiSaturi": 91.8,
    "amidoCrea": 0,
    "valoriMancanti": [
      "sodioMg",
      "potassioMg"
    ]
  },
  "Orzo (crudo)": {
    "fonte": "CREA",
    "codiceCrea": "000090",
    "nomeCrea": "Orzo perlato",
    "urlCrea": "https://www.alimentinutrizione.it/tabelle-nutrizionali/000090",
    "kcal": 346,
    "c": 73.7,
    "p": 9.4,
    "g": 1.5,
    "zuccheri": 1.5,
    "fibre": 9.2,
    "grassiSaturi": 0.4,
    "sodioMg": 3,
    "potassioMg": 179,
    "amidoCrea": 65.6,
    "valoriMancanti": []
  },
  "Peperoni": {
    "fonte": "CREA",
    "codiceCrea": "005600",
    "nomeCrea": "Peperoni, crudi",
    "urlCrea": "https://www.alimentinutrizione.it/tabelle-nutrizionali/005600",
    "kcal": 26,
    "c": 4.2,
    "p": 0.9,
    "g": 0.3,
    "zuccheri": 4.2,
    "fibre": 1.9,
    "sodioMg": 2,
    "potassioMg": 210,
    "amidoCrea": 0,
    "valoriMancanti": [
      "grassiSaturi"
    ]
  },
  "Pera": {
    "fonte": "CREA",
    "codiceCrea": "007260",
    "nomeCrea": "Pere, fresche, senza buccia",
    "urlCrea": "https://www.alimentinutrizione.it/tabelle-nutrizionali/007260",
    "kcal": 43,
    "c": 8.8,
    "p": 0.3,
    "g": 0.1,
    "zuccheri": 8.8,
    "fibre": 3.8,
    "sodioMg": 2,
    "potassioMg": 127,
    "amidoCrea": 0,
    "valoriMancanti": [
      "grassiSaturi"
    ]
  },
  "Pesca": {
    "fonte": "CREA",
    "codiceCrea": "007290",
    "nomeCrea": "Pesche, fresche, con buccia",
    "urlCrea": "https://www.alimentinutrizione.it/tabelle-nutrizionali/007290",
    "kcal": 28,
    "c": 5.8,
    "p": 0.7,
    "zuccheri": 5.8,
    "fibre": 1.9,
    "amidoCrea": 0,
    "valoriMancanti": [
      "g",
      "grassiSaturi",
      "sodioMg",
      "potassioMg"
    ]
  },
  "Piselli": {
    "fonte": "CREA",
    "codiceCrea": "004700",
    "nomeCrea": "Piselli, freschi",
    "urlCrea": "https://www.alimentinutrizione.it/tabelle-nutrizionali/004700",
    "kcal": 64,
    "c": 6.5,
    "p": 5.5,
    "g": 0.6,
    "zuccheri": 4,
    "fibre": 6.3,
    "sodioMg": 1,
    "potassioMg": 193,
    "amidoCrea": 2.3,
    "valoriMancanti": [
      "grassiSaturi"
    ]
  },
  "Polenta (cruda)": {
    "fonte": "CREA",
    "codiceCrea": "000075",
    "nomeCrea": "Polenta, cruda",
    "urlCrea": "https://www.alimentinutrizione.it/tabelle-nutrizionali/000075",
    "kcal": 323,
    "c": 72.7,
    "p": 8,
    "g": 0.7,
    "zuccheri": 0.6,
    "fibre": 6.2,
    "sodioMg": 5,
    "potassioMg": 34,
    "amidoCrea": 62.5,
    "valoriMancanti": [
      "grassiSaturi"
    ]
  },
  "Polpo": {
    "fonte": "CREA",
    "codiceCrea": "127150",
    "nomeCrea": "Polpo",
    "urlCrea": "https://www.alimentinutrizione.it/tabelle-nutrizionali/127150",
    "kcal": 57,
    "c": 1.4,
    "p": 10.6,
    "g": 1,
    "zuccheri": 1.4,
    "fibre": 0,
    "grassiSaturi": 0.4,
    "potassioMg": 233,
    "amidoCrea": 0,
    "valoriMancanti": [
      "sodioMg"
    ]
  },
  "Rucola": {
    "fonte": "CREA",
    "codiceCrea": "005460",
    "nomeCrea": "Rucola o Ruchetta, fresca",
    "urlCrea": "https://www.alimentinutrizione.it/tabelle-nutrizionali/005460",
    "kcal": 30,
    "c": 3.9,
    "p": 2.6,
    "g": 0.3,
    "zuccheri": 3.9,
    "fibre": 0.9,
    "potassioMg": 468,
    "amidoCrea": 0,
    "valoriMancanti": [
      "grassiSaturi",
      "sodioMg"
    ]
  },
  "Sardine": {
    "fonte": "CREA",
    "codiceCrea": "122800",
    "nomeCrea": "Sardine",
    "urlCrea": "https://www.alimentinutrizione.it/tabelle-nutrizionali/122800",
    "kcal": 225,
    "c": 1.5,
    "p": 20.3,
    "g": 15.4,
    "zuccheri": 1.5,
    "fibre": 0,
    "grassiSaturi": 5.2,
    "sodioMg": 115,
    "amidoCrea": 0,
    "valoriMancanti": [
      "potassioMg"
    ]
  },
  "Spaghetti (crudi)": {
    "fonte": "CREA",
    "codiceCrea": "000800",
    "nomeCrea": "Pasta di semola",
    "urlCrea": "https://www.alimentinutrizione.it/tabelle-nutrizionali/000800",
    "kcal": 341,
    "c": 72.7,
    "p": 13.5,
    "g": 1.2,
    "zuccheri": 2.2,
    "fibre": 1.7,
    "grassiSaturi": 0.2,
    "sodioMg": 4,
    "potassioMg": 192,
    "amidoCrea": 64.1,
    "valoriMancanti": []
  },
  "Spinaci": {
    "fonte": "CREA",
    "codiceCrea": "005700",
    "nomeCrea": "Spinaci, crudi",
    "urlCrea": "https://www.alimentinutrizione.it/tabelle-nutrizionali/005700",
    "kcal": 35,
    "c": 2.9,
    "p": 3.4,
    "g": 0.7,
    "zuccheri": 0.4,
    "fibre": 1.9,
    "sodioMg": 100,
    "potassioMg": 530,
    "amidoCrea": 2.3,
    "valoriMancanti": [
      "grassiSaturi"
    ]
  },
  "Uva": {
    "fonte": "CREA",
    "codiceCrea": "007380",
    "nomeCrea": "Uva, fresca",
    "urlCrea": "https://www.alimentinutrizione.it/tabelle-nutrizionali/007380",
    "kcal": 64,
    "c": 15.6,
    "p": 0.5,
    "g": 0.1,
    "zuccheri": 15.6,
    "fibre": 1.5,
    "sodioMg": 1,
    "potassioMg": 192,
    "amidoCrea": 0,
    "valoriMancanti": [
      "grassiSaturi"
    ]
  },
  "Wurstel": {
    "fonte": "CREA",
    "codiceCrea": "110906",
    "nomeCrea": "Wurstel di puro suino, cotto",
    "urlCrea": "https://www.alimentinutrizione.it/tabelle-nutrizionali/110906",
    "kcal": 259,
    "c": 0.3,
    "p": 14.6,
    "g": 22.2,
    "fibre": 0,
    "grassiSaturi": 7.1,
    "sodioMg": 920,
    "potassioMg": 223,
    "valoriMancanti": [
      "amidoCrea",
      "zuccheri"
    ]
  },
  "Zucchine": {
    "fonte": "CREA",
    "codiceCrea": "005730",
    "nomeCrea": "Zucchine, crude",
    "urlCrea": "https://www.alimentinutrizione.it/tabelle-nutrizionali/005730",
    "kcal": 16,
    "c": 1.7,
    "p": 1.5,
    "g": 0.1,
    "zuccheri": 1.8,
    "fibre": 1.2,
    "sodioMg": 1,
    "potassioMg": 290,
    "amidoCrea": 0.1,
    "valoriMancanti": [
      "grassiSaturi"
    ]
  },
  "Zucca": {
    "fonte": "CREA",
    "codiceCrea": "005720",
    "nomeCrea": "Zucca gialla, fresca",
    "urlCrea": "https://www.alimentinutrizione.it/tabelle-nutrizionali/005720",
    "kcal": 29,
    "c": 3.5,
    "p": 1.1,
    "g": 0.1,
    "zuccheri": 2.5,
    "fibre": 5.5,
    "amidoCrea": 0.9,
    "valoriMancanti": [
      "grassiSaturi",
      "sodioMg",
      "potassioMg"
    ]
  },
  "Zucchero": {
    "fonte": "CREA",
    "codiceCrea": "201500",
    "nomeCrea": "Zucchero, saccarosio",
    "urlCrea": "https://www.alimentinutrizione.it/tabelle-nutrizionali/201500",
    "kcal": 392,
    "c": 100,
    "p": 0,
    "g": 0,
    "zuccheri": 100,
    "fibre": 0,
    "sodioMg": 1,
    "potassioMg": 2,
    "amidoCrea": 0,
    "valoriMancanti": [
      "grassiSaturi"
    ]
  },
  "Mortadella": {
    "fonte": "CREA",
    "codiceCrea": "110200",
    "nomeCrea": "Mortadella Bologna IGP",
    "urlCrea": "https://www.alimentinutrizione.it/tabelle-nutrizionali/110200",
    "kcal": 288,
    "p": 15.7,
    "g": 25,
    "fibre": 0,
    "grassiSaturi": 7.9,
    "sodioMg": 960,
    "potassioMg": 314,
    "amidoCrea": 0,
    "valoriMancanti": [
      "c",
      "zuccheri"
    ]
  },
  "Speck": {
    "fonte": "CREA",
    "codiceCrea": "110800",
    "nomeCrea": "Speck dell'Alto Adige IGP",
    "urlCrea": "https://www.alimentinutrizione.it/tabelle-nutrizionali/110800",
    "kcal": 299,
    "c": 1.2,
    "p": 30.7,
    "g": 19.1,
    "fibre": 0,
    "grassiSaturi": 6.3,
    "sodioMg": 1640,
    "potassioMg": 658,
    "amidoCrea": 0,
    "valoriMancanti": [
      "zuccheri"
    ]
  },
  "Grissini": {
    "fonte": "CREA",
    "codiceCrea": "002000",
    "nomeCrea": "Grissini",
    "urlCrea": "https://www.alimentinutrizione.it/tabelle-nutrizionali/002000",
    "kcal": 421,
    "c": 65.1,
    "p": 11.3,
    "g": 13.9,
    "zuccheri": 2.2,
    "fibre": 3.5,
    "amidoCrea": 57.2,
    "valoriMancanti": [
      "grassiSaturi",
      "sodioMg",
      "potassioMg"
    ]
  },
  "Cracker integrali": {
    "fonte": "CREA",
    "codiceCrea": "001030",
    "nomeCrea": "Crackers, integrali",
    "urlCrea": "https://www.alimentinutrizione.it/tabelle-nutrizionali/001030",
    "kcal": 402,
    "c": 61.7,
    "p": 12,
    "g": 11.4,
    "zuccheri": 2.1,
    "fibre": 10,
    "sodioMg": 703,
    "amidoCrea": 54.2,
    "valoriMancanti": [
      "grassiSaturi",
      "potassioMg"
    ]
  },
  "Brioche": {
    "fonte": "CREA",
    "codiceCrea": "002510",
    "nomeCrea": "Croissants",
    "urlCrea": "https://www.alimentinutrizione.it/tabelle-nutrizionali/002510",
    "kcal": 362,
    "c": 38,
    "p": 8.3,
    "g": 20.3,
    "zuccheri": 1.1,
    "fibre": 1.6,
    "sodioMg": 390,
    "potassioMg": 140,
    "amidoCrea": 33.5,
    "valoriMancanti": [
      "grassiSaturi"
    ]
  },
  "Birra": {
    "fonte": "CREA",
    "codiceCrea": "404010",
    "nomeCrea": "Bevanda alcolica, Birra chiara",
    "alcol": 2.8,
    "urlCrea": "https://www.alimentinutrizione.it/tabelle-nutrizionali/404010",
    "kcal": 34,
    "c": 3.5,
    "p": 0.2,
    "g": 0,
    "zuccheri": 3.5,
    "fibre": 0,
    "grassiSaturi": 0,
    "sodioMg": 10,
    "potassioMg": 35,
    "amidoCrea": 0,
    "valoriMancanti": []
  },
  "Vino rosso": {
    "fonte": "CREA",
    "codiceCrea": "405020",
    "nomeCrea": "Bevanda alcolica, Vino da pasto rosso",
    "alcol": 10.7,
    "urlCrea": "https://www.alimentinutrizione.it/tabelle-nutrizionali/405020",
    "kcal": 75,
    "g": 0,
    "fibre": 0,
    "grassiSaturi": 0,
    "sodioMg": 4,
    "potassioMg": 61,
    "amidoCrea": 0,
    "valoriMancanti": [
      "c",
      "p",
      "zuccheri"
    ]
  },
  "Ketchup": {
    "fonte": "CREA",
    "codiceCrea": "502260",
    "nomeCrea": "Ketchup, salsa",
    "urlCrea": "https://www.alimentinutrizione.it/tabelle-nutrizionali/502260",
    "kcal": 100,
    "c": 24,
    "p": 2.1,
    "zuccheri": 22.9,
    "fibre": 0.9,
    "sodioMg": 1120,
    "potassioMg": 590,
    "amidoCrea": 1,
    "valoriMancanti": [
      "g",
      "grassiSaturi"
    ]
  },
  "Maionese": {
    "fonte": "CREA",
    "codiceCrea": "502760",
    "nomeCrea": "Maionese, industriale",
    "urlCrea": "https://www.alimentinutrizione.it/tabelle-nutrizionali/502760",
    "kcal": 655,
    "c": 2.1,
    "p": 4.3,
    "g": 70,
    "zuccheri": 2.1,
    "fibre": 0,
    "grassiSaturi": 7.3,
    "amidoCrea": 0,
    "valoriMancanti": [
      "sodioMg",
      "potassioMg"
    ]
  },
  "Pesto": {
    "fonte": "CREA",
    "codiceCrea": "PC0008",
    "nomeCrea": "Pesto alla genovese",
    "urlCrea": "https://www.alimentinutrizione.it/tabelle-nutrizionali/PC0008",
    "kcal": 250,
    "c": 1.8,
    "p": 11,
    "g": 21.8,
    "zuccheri": 1.8,
    "fibre": 1.3,
    "sodioMg": 416,
    "potassioMg": 321,
    "amidoCrea": 0,
    "valoriMancanti": [
      "grassiSaturi"
    ]
  },
  "Sugo di pomodoro": {
    "fonte": "CREA",
    "codiceCrea": "PC0006",
    "nomeCrea": "Sugo di pomodoro",
    "urlCrea": "https://www.alimentinutrizione.it/tabelle-nutrizionali/PC0006",
    "kcal": 74,
    "c": 3.6,
    "p": 1.3,
    "g": 5.7,
    "zuccheri": 3.6,
    "fibre": 1.8,
    "sodioMg": 694,
    "potassioMg": 461,
    "amidoCrea": 0,
    "valoriMancanti": [
      "grassiSaturi"
    ]
  },
  "Lasagne": {
    "fonte": "CREA",
    "codiceCrea": "PC0048",
    "nomeCrea": "Lasagna",
    "urlCrea": "https://www.alimentinutrizione.it/tabelle-nutrizionali/PC0048",
    "kcal": 196,
    "c": 13.4,
    "p": 11.7,
    "g": 10.8,
    "zuccheri": 1.2,
    "fibre": 0.8,
    "amidoCrea": 11.1,
    "valoriMancanti": [
      "grassiSaturi",
      "sodioMg",
      "potassioMg"
    ]
  },
  "Tortellini": {
    "fonte": "CREA",
    "codiceCrea": "000880",
    "nomeCrea": "Tortellini, freschi",
    "urlCrea": "https://www.alimentinutrizione.it/tabelle-nutrizionali/000880",
    "kcal": 302,
    "c": 49.9,
    "p": 12.2,
    "g": 7.1,
    "zuccheri": 1.3,
    "fibre": 1.2,
    "amidoCrea": 44.2,
    "valoriMancanti": [
      "grassiSaturi",
      "sodioMg",
      "potassioMg"
    ]
  },
  "Ravioli": {
    "fonte": "CREA",
    "codiceCrea": "000875",
    "nomeCrea": "Ravioli, crudi, freschi",
    "urlCrea": "https://www.alimentinutrizione.it/tabelle-nutrizionali/000875",
    "kcal": 265,
    "c": 40.7,
    "p": 10.6,
    "g": 7.3,
    "zuccheri": 1.8,
    "fibre": 2.2,
    "amidoCrea": 35.4,
    "valoriMancanti": [
      "grassiSaturi",
      "sodioMg",
      "potassioMg"
    ]
  },
  "Patatine fritte": {
    "fonte": "CREA",
    "codiceCrea": "119080",
    "nomeCrea": "Patatine, fritte, fast food",
    "urlCrea": "https://www.alimentinutrizione.it/tabelle-nutrizionali/119080",
    "kcal": 283,
    "c": 37.6,
    "p": 3.3,
    "g": 13.7,
    "zuccheri": 1.3,
    "fibre": 2.7,
    "grassiSaturi": 1.7,
    "amidoCrea": 36.3,
    "valoriMancanti": [
      "sodioMg",
      "potassioMg"
    ]
  },
  "Muesli": {
    "fonte": "CREA",
    "codiceCrea": "003040",
    "nomeCrea": "Muesli",
    "urlCrea": "https://www.alimentinutrizione.it/tabelle-nutrizionali/003040",
    "kcal": 374,
    "c": 71.7,
    "p": 9.7,
    "g": 6,
    "zuccheri": 26.2,
    "fibre": 6.4,
    "grassiSaturi": 0.3,
    "sodioMg": 380,
    "potassioMg": 440,
    "amidoCrea": 41.4,
    "valoriMancanti": []
  },
  "Petto di tacchino": {
    "fonte": "CREA",
    "codiceCrea": "106850",
    "nomeCrea": "Tacchino, fesa, crudo",
    "urlCrea": "https://www.alimentinutrizione.it/tabelle-nutrizionali/106850",
    "kcal": 107,
    "c": 0,
    "p": 24,
    "g": 1.2,
    "zuccheri": 0,
    "fibre": 0,
    "grassiSaturi": 0.4,
    "sodioMg": 52,
    "potassioMg": 382,
    "amidoCrea": 0,
    "valoriMancanti": []
  },
  "Coniglio magro": {
    "fonte": "CREA",
    "codiceCrea": "107010",
    "nomeCrea": "Coniglio intero, crudo",
    "urlCrea": "https://www.alimentinutrizione.it/tabelle-nutrizionali/107010",
    "kcal": 118,
    "c": 0,
    "p": 19.9,
    "g": 4.3,
    "zuccheri": 0,
    "fibre": 0,
    "grassiSaturi": 1.9,
    "sodioMg": 67,
    "potassioMg": 360,
    "amidoCrea": 0,
    "valoriMancanti": []
  },
  "Vitello magro": {
    "fonte": "CREA",
    "codiceCrea": "101520",
    "nomeCrea": "Vitello, filetto, crudo",
    "urlCrea": "https://www.alimentinutrizione.it/tabelle-nutrizionali/101520",
    "kcal": 107,
    "c": 0,
    "p": 20.7,
    "g": 2.7,
    "zuccheri": 0,
    "fibre": 0,
    "grassiSaturi": 1.2,
    "sodioMg": 89,
    "potassioMg": 360,
    "amidoCrea": 0,
    "valoriMancanti": []
  },
  "Cavallo magro": {
    "fonte": "CREA",
    "codiceCrea": "103020",
    "nomeCrea": "Cavallo, solo tessuto muscolare, crudo",
    "urlCrea": "https://www.alimentinutrizione.it/tabelle-nutrizionali/103020",
    "kcal": 106,
    "c": 0.7,
    "p": 23.5,
    "g": 1,
    "zuccheri": 0,
    "fibre": 0,
    "grassiSaturi": 0.3,
    "amidoCrea": 0.6,
    "valoriMancanti": [
      "sodioMg",
      "potassioMg"
    ]
  },
  "Prosciutto crudo magro": {
    "fonte": "CREA",
    "codiceCrea": "110526",
    "nomeCrea": "Prosciutto crudo, disossato, sgrassato",
    "urlCrea": "https://www.alimentinutrizione.it/tabelle-nutrizionali/110526",
    "kcal": 159,
    "c": 0,
    "p": 29.3,
    "g": 4.6,
    "zuccheri": 0,
    "fibre": 0,
    "sodioMg": 2440,
    "potassioMg": 495,
    "amidoCrea": 0,
    "valoriMancanti": [
      "grassiSaturi"
    ]
  },
  "Tonno a filetti": {
    "fonte": "CREA",
    "codiceCrea": "123610",
    "nomeCrea": "Tonno sott'olio, sgocciolato",
    "urlCrea": "https://www.alimentinutrizione.it/tabelle-nutrizionali/123610",
    "kcal": 192,
    "c": 0,
    "p": 25.2,
    "g": 10.1,
    "zuccheri": 0,
    "fibre": 0,
    "sodioMg": 316,
    "potassioMg": 301,
    "amidoCrea": 0,
    "valoriMancanti": [
      "grassiSaturi"
    ]
  },
  "Salmone a filetti": {
    "fonte": "CREA",
    "codiceCrea": "122400",
    "nomeCrea": "Salmone",
    "urlCrea": "https://www.alimentinutrizione.it/tabelle-nutrizionali/122400",
    "kcal": 185,
    "c": 1,
    "p": 18.4,
    "g": 12,
    "zuccheri": 1,
    "fibre": 0,
    "grassiSaturi": 3.4,
    "sodioMg": 98,
    "potassioMg": 310,
    "amidoCrea": 0,
    "valoriMancanti": []
  },
  "Salmone al naturale": {
    "fonte": "CREA",
    "codiceCrea": "122430",
    "nomeCrea": "Salmone, in salamoia",
    "urlCrea": "https://www.alimentinutrizione.it/tabelle-nutrizionali/122430",
    "kcal": 192,
    "c": 1,
    "p": 21.1,
    "g": 11.5,
    "zuccheri": 1,
    "fibre": 0,
    "sodioMg": 540,
    "potassioMg": 300,
    "amidoCrea": 0,
    "valoriMancanti": [
      "grassiSaturi"
    ]
  },
  "Sgombro": {
    "fonte": "CREA",
    "codiceCrea": "123000",
    "nomeCrea": "Sgombro o maccarello",
    "urlCrea": "https://www.alimentinutrizione.it/tabelle-nutrizionali/123000",
    "kcal": 170,
    "c": 0.5,
    "p": 17,
    "g": 11.1,
    "zuccheri": 0.5,
    "fibre": 0,
    "grassiSaturi": 3.2,
    "sodioMg": 130,
    "potassioMg": 360,
    "amidoCrea": 0,
    "valoriMancanti": []
  },
  "Calamari": {
    "fonte": "CREA",
    "codiceCrea": "127100",
    "nomeCrea": "Calamaro",
    "urlCrea": "https://www.alimentinutrizione.it/tabelle-nutrizionali/127100",
    "kcal": 68,
    "c": 0.6,
    "p": 12.6,
    "g": 1.7,
    "zuccheri": 0.6,
    "fibre": 0,
    "grassiSaturi": 0.9,
    "sodioMg": 185,
    "potassioMg": 145,
    "amidoCrea": 0,
    "valoriMancanti": []
  },
  "Uova sode": {
    "fonte": "CREA",
    "codiceCrea": "181105",
    "nomeCrea": "Uova di gallina, intero, cotto, alla coque o sodo",
    "urlCrea": "https://www.alimentinutrizione.it/tabelle-nutrizionali/181105",
    "kcal": 128,
    "p": 12.4,
    "g": 8.7,
    "fibre": 0,
    "amidoCrea": 0,
    "valoriMancanti": [
      "c",
      "zuccheri",
      "grassiSaturi",
      "sodioMg",
      "potassioMg"
    ]
  },
  "Yogurt bianco": {
    "fonte": "CREA",
    "codiceCrea": "150010",
    "nomeCrea": "Yogurt, da latte intero",
    "urlCrea": "https://www.alimentinutrizione.it/tabelle-nutrizionali/150010",
    "kcal": 66,
    "c": 4.3,
    "p": 3.8,
    "g": 3.9,
    "zuccheri": 4.3,
    "fibre": 0,
    "grassiSaturi": 2.7,
    "sodioMg": 48,
    "potassioMg": 170,
    "amidoCrea": 0,
    "valoriMancanti": []
  },
  "Yogurt magro": {
    "fonte": "CREA",
    "codiceCrea": "152000",
    "nomeCrea": "Yogurt da latte, scremato",
    "urlCrea": "https://www.alimentinutrizione.it/tabelle-nutrizionali/152000",
    "kcal": 36,
    "c": 4,
    "p": 3.3,
    "g": 0.9,
    "zuccheri": 4,
    "fibre": 0,
    "sodioMg": 58,
    "potassioMg": 185,
    "amidoCrea": 0,
    "valoriMancanti": [
      "grassiSaturi"
    ]
  },
  "Yogurt alla frutta": {
    "fonte": "CREA",
    "codiceCrea": "150500",
    "nomeCrea": "Yogurt da latte intero, alla frutta",
    "urlCrea": "https://www.alimentinutrizione.it/tabelle-nutrizionali/150500",
    "kcal": 80,
    "c": 10.5,
    "p": 3.4,
    "g": 2.8,
    "zuccheri": 10.5,
    "fibre": 1,
    "grassiSaturi": 1.8,
    "amidoCrea": 0,
    "valoriMancanti": [
      "sodioMg",
      "potassioMg"
    ]
  },
  "Fior di latte": {
    "fonte": "CREA",
    "codiceCrea": "162010",
    "nomeCrea": "Fior di latte",
    "urlCrea": "https://www.alimentinutrizione.it/tabelle-nutrizionali/162010",
    "kcal": 268,
    "c": 0.7,
    "p": 20.6,
    "g": 20.3,
    "zuccheri": 0.7,
    "fibre": 0,
    "sodioMg": 200,
    "potassioMg": 145,
    "amidoCrea": 0,
    "valoriMancanti": [
      "grassiSaturi"
    ]
  },
  "Anacardi": {
    "fonte": "CREA",
    "codiceCrea": "008610",
    "nomeCrea": "Anacardi",
    "urlCrea": "https://www.alimentinutrizione.it/tabelle-nutrizionali/008610",
    "kcal": 604,
    "c": 33,
    "p": 15,
    "g": 46,
    "zuccheri": 5.6,
    "fibre": 3,
    "grassiSaturi": 9.4,
    "sodioMg": 16,
    "potassioMg": 565,
    "amidoCrea": 24.9,
    "valoriMancanti": []
  },
  "Arachidi": {
    "fonte": "CREA",
    "codiceCrea": "008500",
    "nomeCrea": "Arachidi, tostate",
    "urlCrea": "https://www.alimentinutrizione.it/tabelle-nutrizionali/008500",
    "kcal": 620,
    "c": 8.5,
    "p": 29,
    "g": 50,
    "zuccheri": 3.1,
    "fibre": 10.9,
    "grassiSaturi": 8.1,
    "sodioMg": 6,
    "potassioMg": 680,
    "amidoCrea": 4.9,
    "valoriMancanti": []
  },
  "Pistacchi": {
    "fonte": "CREA",
    "codiceCrea": "008600",
    "nomeCrea": "Pistacchi",
    "urlCrea": "https://www.alimentinutrizione.it/tabelle-nutrizionali/008600",
    "kcal": 629,
    "c": 8.1,
    "p": 18.1,
    "g": 56.1,
    "zuccheri": 4.5,
    "fibre": 10.6,
    "grassiSaturi": 6,
    "sodioMg": 1,
    "potassioMg": 972,
    "amidoCrea": 3.3,
    "valoriMancanti": []
  },
  "Scamorza": {
    "fonte": "CREA",
    "codiceCrea": "167200",
    "nomeCrea": "Scamorza",
    "urlCrea": "https://www.alimentinutrizione.it/tabelle-nutrizionali/167200",
    "kcal": 334,
    "c": 1,
    "p": 25,
    "g": 25.6,
    "zuccheri": 1,
    "fibre": 0,
    "amidoCrea": 0,
    "valoriMancanti": [
      "grassiSaturi",
      "sodioMg",
      "potassioMg"
    ]
  },
  "Caciocavallo": {
    "fonte": "CREA",
    "codiceCrea": "160800",
    "nomeCrea": "Caciocavallo",
    "urlCrea": "https://www.alimentinutrizione.it/tabelle-nutrizionali/160800",
    "kcal": 431,
    "c": 2.3,
    "p": 35.7,
    "g": 31.1,
    "zuccheri": 2.3,
    "fibre": 0,
    "sodioMg": 960,
    "potassioMg": 80,
    "amidoCrea": 0,
    "valoriMancanti": [
      "grassiSaturi"
    ]
  },
  "Pecorino romano": {
    "fonte": "CREA",
    "codiceCrea": "166060",
    "nomeCrea": "Pecorino romano",
    "urlCrea": "https://www.alimentinutrizione.it/tabelle-nutrizionali/166060",
    "kcal": 409,
    "c": 1.8,
    "p": 26,
    "g": 33.1,
    "zuccheri": 1.8,
    "fibre": 0,
    "sodioMg": 1800,
    "amidoCrea": 0,
    "valoriMancanti": [
      "grassiSaturi",
      "potassioMg"
    ]
  },
  "Gorgonzola": {
    "fonte": "CREA",
    "codiceCrea": "162400",
    "nomeCrea": "Gorgonzola",
    "urlCrea": "https://www.alimentinutrizione.it/tabelle-nutrizionali/162400",
    "kcal": 324,
    "c": 1,
    "p": 19.1,
    "g": 27.1,
    "zuccheri": 1,
    "fibre": 0,
    "grassiSaturi": 17.4,
    "sodioMg": 600,
    "potassioMg": 111,
    "amidoCrea": 0,
    "valoriMancanti": []
  },
  "Taleggio": {
    "fonte": "CREA",
    "codiceCrea": "167600",
    "nomeCrea": "Taleggio",
    "urlCrea": "https://www.alimentinutrizione.it/tabelle-nutrizionali/167600",
    "kcal": 315,
    "c": 0.9,
    "p": 19,
    "g": 26.2,
    "zuccheri": 0.9,
    "fibre": 0,
    "sodioMg": 873,
    "potassioMg": 89,
    "amidoCrea": 0,
    "valoriMancanti": [
      "grassiSaturi"
    ]
  },
  "Fontina": {
    "fonte": "CREA",
    "codiceCrea": "162020",
    "nomeCrea": "Fontina",
    "urlCrea": "https://www.alimentinutrizione.it/tabelle-nutrizionali/162020",
    "kcal": 361,
    "c": 0.8,
    "p": 24.5,
    "g": 28.9,
    "zuccheri": 0.8,
    "fibre": 0,
    "grassiSaturi": 18.6,
    "sodioMg": 686,
    "amidoCrea": 0,
    "valoriMancanti": [
      "potassioMg"
    ]
  },
  "Emmental": {
    "fonte": "CREA",
    "codiceCrea": "161610",
    "nomeCrea": "Emmenthal",
    "urlCrea": "https://www.alimentinutrizione.it/tabelle-nutrizionali/161610",
    "kcal": 403,
    "c": 3.6,
    "p": 28.5,
    "g": 30.6,
    "zuccheri": 3.6,
    "fibre": 0,
    "sodioMg": 450,
    "potassioMg": 107,
    "amidoCrea": 0,
    "valoriMancanti": [
      "grassiSaturi"
    ]
  },
  "Robiola": {
    "fonte": "CREA",
    "codiceCrea": "166850",
    "nomeCrea": "Robiola",
    "urlCrea": "https://www.alimentinutrizione.it/tabelle-nutrizionali/166850",
    "kcal": 338,
    "c": 2.3,
    "p": 20,
    "g": 27.7,
    "zuccheri": 2.3,
    "fibre": 0,
    "amidoCrea": 0,
    "valoriMancanti": [
      "grassiSaturi",
      "sodioMg",
      "potassioMg"
    ]
  },
  "Stracchino": {
    "fonte": "CREA",
    "codiceCrea": "167250",
    "nomeCrea": "Stracchino",
    "urlCrea": "https://www.alimentinutrizione.it/tabelle-nutrizionali/167250",
    "kcal": 300,
    "p": 18.5,
    "g": 25.1,
    "fibre": 0,
    "amidoCrea": 0,
    "valoriMancanti": [
      "c",
      "zuccheri",
      "grassiSaturi",
      "sodioMg",
      "potassioMg"
    ]
  },
  "Crescenza": {
    "fonte": "CREA",
    "codiceCrea": "160890",
    "nomeCrea": "Crescenza",
    "urlCrea": "https://www.alimentinutrizione.it/tabelle-nutrizionali/160890",
    "kcal": 281,
    "c": 1.9,
    "p": 16.1,
    "g": 23.3,
    "zuccheri": 1.9,
    "fibre": 0,
    "sodioMg": 350,
    "potassioMg": 110,
    "amidoCrea": 0,
    "valoriMancanti": [
      "grassiSaturi"
    ]
  },
  "Mozzarella di bufala": {
    "fonte": "CREA",
    "codiceCrea": "164810",
    "nomeCrea": "Mozzarella di bufala",
    "urlCrea": "https://www.alimentinutrizione.it/tabelle-nutrizionali/164810",
    "kcal": 288,
    "c": 0.4,
    "p": 16.7,
    "g": 24.4,
    "zuccheri": 0.4,
    "fibre": 0,
    "amidoCrea": 0,
    "valoriMancanti": [
      "grassiSaturi",
      "sodioMg",
      "potassioMg"
    ]
  },
  "Latte parzialmente scremato": {
    "fonte": "CREA",
    "codiceCrea": "135020",
    "nomeCrea": "Latte di vacca, pastorizzato, parzialmente scremato",
    "urlCrea": "https://www.alimentinutrizione.it/tabelle-nutrizionali/135020",
    "kcal": 46,
    "c": 5,
    "p": 3.5,
    "g": 1.5,
    "zuccheri": 5,
    "fibre": 0,
    "grassiSaturi": 0.9,
    "amidoCrea": 0,
    "valoriMancanti": [
      "sodioMg",
      "potassioMg"
    ]
  },
  "Panna da cucina": {
    "fonte": "CREA",
    "codiceCrea": "140400",
    "nomeCrea": "Panna da cucina, sterilizzata, 23% di lipidi",
    "urlCrea": "https://www.alimentinutrizione.it/tabelle-nutrizionali/140400",
    "kcal": 233,
    "c": 4,
    "p": 2.7,
    "g": 23,
    "zuccheri": 4,
    "fibre": 0,
    "grassiSaturi": 14.5,
    "amidoCrea": 0,
    "valoriMancanti": [
      "sodioMg",
      "potassioMg"
    ]
  },
  "Panna leggera": {
    "fonte": "CREA",
    "codiceCrea": "140100",
    "nomeCrea": "Crema di latte, 12% di lipidi",
    "urlCrea": "https://www.alimentinutrizione.it/tabelle-nutrizionali/140100",
    "kcal": 140,
    "c": 4.4,
    "p": 2.8,
    "g": 12.5,
    "zuccheri": 4.4,
    "fibre": 0,
    "amidoCrea": 0,
    "valoriMancanti": [
      "grassiSaturi",
      "sodioMg",
      "potassioMg"
    ]
  },
  "Pasta integrale (cruda)": {
    "fonte": "CREA",
    "codiceCrea": "000850",
    "nomeCrea": "Pasta di semola, integrale",
    "urlCrea": "https://www.alimentinutrizione.it/tabelle-nutrizionali/000850",
    "kcal": 330,
    "c": 64.8,
    "p": 13.3,
    "g": 2.2,
    "zuccheri": 3,
    "fibre": 7.1,
    "sodioMg": 11,
    "potassioMg": 330,
    "amidoCrea": 56.2,
    "valoriMancanti": [
      "grassiSaturi"
    ]
  },
  "Riso basmati (crudo)": {
    "fonte": "CREA",
    "codiceCrea": "000130",
    "nomeCrea": "Riso Basmati, crudo",
    "urlCrea": "https://www.alimentinutrizione.it/tabelle-nutrizionali/000130",
    "kcal": 367,
    "c": 82.9,
    "p": 9,
    "g": 1.9,
    "zuccheri": 1.1,
    "fibre": 1.3,
    "potassioMg": 114,
    "amidoCrea": 74.4,
    "valoriMancanti": [
      "grassiSaturi",
      "sodioMg"
    ]
  },
  "Riso venere (crudo)": {
    "fonte": "CREA",
    "codiceCrea": "000140",
    "nomeCrea": "Riso Venere, crudo",
    "urlCrea": "https://www.alimentinutrizione.it/tabelle-nutrizionali/000140",
    "kcal": 355,
    "c": 80.4,
    "p": 7.8,
    "g": 1.3,
    "zuccheri": 2.2,
    "fibre": 5.1,
    "potassioMg": 280,
    "amidoCrea": 71.1,
    "valoriMancanti": [
      "grassiSaturi",
      "sodioMg"
    ]
  },
  "Riso integrale (crudo)": {
    "fonte": "CREA",
    "codiceCrea": "000110",
    "nomeCrea": "Riso, integrale",
    "urlCrea": "https://www.alimentinutrizione.it/tabelle-nutrizionali/000110",
    "kcal": 341,
    "c": 77.4,
    "p": 7.5,
    "g": 1.9,
    "zuccheri": 1.2,
    "fibre": 1.9,
    "sodioMg": 9,
    "potassioMg": 214,
    "amidoCrea": 69.2,
    "valoriMancanti": [
      "grassiSaturi"
    ]
  },
  "Pane di segale": {
    "fonte": "CREA",
    "codiceCrea": "000510",
    "nomeCrea": "Pane di segale",
    "urlCrea": "https://www.alimentinutrizione.it/tabelle-nutrizionali/000510",
    "kcal": 228,
    "c": 45.4,
    "p": 8.3,
    "g": 1.7,
    "zuccheri": 1.8,
    "fibre": 4.6,
    "sodioMg": 580,
    "potassioMg": 190,
    "amidoCrea": 39.5,
    "valoriMancanti": [
      "grassiSaturi"
    ]
  },
  "Panino all'olio": {
    "fonte": "CREA",
    "codiceCrea": "000590",
    "nomeCrea": "Panini all'olio",
    "urlCrea": "https://www.alimentinutrizione.it/tabelle-nutrizionali/000590",
    "kcal": 288,
    "c": 52.6,
    "p": 7.7,
    "g": 5.8,
    "zuccheri": 4,
    "fibre": 3.7,
    "amidoCrea": 44.2,
    "valoriMancanti": [
      "grassiSaturi",
      "sodioMg",
      "potassioMg"
    ]
  },
  "Corn flakes": {
    "fonte": "CREA",
    "codiceCrea": "003020",
    "nomeCrea": "Corn flakes",
    "urlCrea": "https://www.alimentinutrizione.it/tabelle-nutrizionali/003020",
    "kcal": 367,
    "c": 87.4,
    "p": 6.6,
    "g": 0.8,
    "zuccheri": 10.4,
    "fibre": 2.8,
    "sodioMg": 500,
    "potassioMg": 99,
    "amidoCrea": 70,
    "valoriMancanti": [
      "grassiSaturi"
    ]
  },
  "Fiocchi di mais": {
    "fonte": "CREA",
    "codiceCrea": "003020",
    "nomeCrea": "Corn flakes",
    "urlCrea": "https://www.alimentinutrizione.it/tabelle-nutrizionali/003020",
    "kcal": 367,
    "c": 87.4,
    "p": 6.6,
    "g": 0.8,
    "zuccheri": 10.4,
    "fibre": 2.8,
    "sodioMg": 500,
    "potassioMg": 99,
    "amidoCrea": 70,
    "valoriMancanti": [
      "grassiSaturi"
    ]
  },
  "Miglio (crudo)": {
    "fonte": "CREA",
    "codiceCrea": "000081",
    "nomeCrea": "Miglio, decorticato",
    "urlCrea": "https://www.alimentinutrizione.it/tabelle-nutrizionali/000081",
    "kcal": 342,
    "c": 67.8,
    "p": 11,
    "g": 4.2,
    "zuccheri": 4.9,
    "fibre": 3.1,
    "sodioMg": 1,
    "potassioMg": 174,
    "amidoCrea": 57.2,
    "valoriMancanti": [
      "grassiSaturi"
    ]
  },
  "Fette biscottate integrali": {
    "fonte": "CREA",
    "codiceCrea": "001510",
    "nomeCrea": "Fette biscottate, integrali",
    "urlCrea": "https://www.alimentinutrizione.it/tabelle-nutrizionali/001510",
    "kcal": 394,
    "c": 63,
    "p": 14.2,
    "g": 10,
    "zuccheri": 1.1,
    "fibre": 5.4,
    "amidoCrea": 56.3,
    "valoriMancanti": [
      "grassiSaturi",
      "sodioMg",
      "potassioMg"
    ]
  },
  "Salmone affumicato": {
    "fonte": "CREA",
    "codiceCrea": "122410",
    "nomeCrea": "Salmone, affumicato",
    "urlCrea": "https://www.alimentinutrizione.it/tabelle-nutrizionali/122410",
    "kcal": 147,
    "c": 1.2,
    "p": 25.4,
    "g": 4.5,
    "zuccheri": 1.2,
    "fibre": 0,
    "grassiSaturi": 1.3,
    "sodioMg": 1880,
    "potassioMg": 420,
    "amidoCrea": 0,
    "valoriMancanti": []
  },
  "Trota": {
    "fonte": "CREA",
    "codiceCrea": "124000",
    "nomeCrea": "Trota",
    "urlCrea": "https://www.alimentinutrizione.it/tabelle-nutrizionali/124000",
    "kcal": 86,
    "c": 0,
    "p": 14.7,
    "g": 3,
    "zuccheri": 0,
    "fibre": 0,
    "grassiSaturi": 0.8,
    "sodioMg": 40,
    "potassioMg": 465,
    "amidoCrea": 0,
    "valoriMancanti": []
  },
  "Branzino": {
    "fonte": "CREA",
    "codiceCrea": "123200",
    "nomeCrea": "Spigola",
    "urlCrea": "https://www.alimentinutrizione.it/tabelle-nutrizionali/123200",
    "kcal": 82,
    "c": 0.6,
    "p": 16.5,
    "g": 1.5,
    "zuccheri": 0.6,
    "fibre": 0,
    "grassiSaturi": 0.5,
    "sodioMg": 128,
    "potassioMg": 307,
    "amidoCrea": 0,
    "valoriMancanti": []
  },
  "Spigola": {
    "fonte": "CREA",
    "codiceCrea": "123200",
    "nomeCrea": "Spigola",
    "urlCrea": "https://www.alimentinutrizione.it/tabelle-nutrizionali/123200",
    "kcal": 82,
    "c": 0.6,
    "p": 16.5,
    "g": 1.5,
    "zuccheri": 0.6,
    "fibre": 0,
    "grassiSaturi": 0.5,
    "sodioMg": 128,
    "potassioMg": 307,
    "amidoCrea": 0,
    "valoriMancanti": []
  },
  "Nasello": {
    "fonte": "CREA",
    "codiceCrea": "121410",
    "nomeCrea": "Merluzzo o nasello",
    "urlCrea": "https://www.alimentinutrizione.it/tabelle-nutrizionali/121410",
    "kcal": 71,
    "c": 0,
    "p": 17,
    "g": 0.3,
    "zuccheri": 0,
    "fibre": 0,
    "grassiSaturi": 0.1,
    "sodioMg": 77,
    "potassioMg": 320,
    "amidoCrea": 0,
    "valoriMancanti": []
  },
  "Sogliola": {
    "fonte": "CREA",
    "codiceCrea": "123100",
    "nomeCrea": "Sogliola",
    "urlCrea": "https://www.alimentinutrizione.it/tabelle-nutrizionali/123100",
    "kcal": 83,
    "c": 0.8,
    "p": 16.9,
    "g": 1.4,
    "zuccheri": 0.8,
    "fibre": 0,
    "grassiSaturi": 0.2,
    "sodioMg": 120,
    "potassioMg": 280,
    "amidoCrea": 0,
    "valoriMancanti": []
  },
  "Tonno sott'olio": {
    "fonte": "CREA",
    "codiceCrea": "123610",
    "nomeCrea": "Tonno sott'olio, sgocciolato",
    "urlCrea": "https://www.alimentinutrizione.it/tabelle-nutrizionali/123610",
    "kcal": 192,
    "c": 0,
    "p": 25.2,
    "g": 10.1,
    "zuccheri": 0,
    "fibre": 0,
    "sodioMg": 316,
    "potassioMg": 301,
    "amidoCrea": 0,
    "valoriMancanti": [
      "grassiSaturi"
    ]
  },
  "Mackerel": {
    "fonte": "CREA",
    "codiceCrea": "123000",
    "nomeCrea": "Sgombro o maccarello",
    "urlCrea": "https://www.alimentinutrizione.it/tabelle-nutrizionali/123000",
    "kcal": 170,
    "c": 0.5,
    "p": 17,
    "g": 11.1,
    "zuccheri": 0.5,
    "fibre": 0,
    "grassiSaturi": 3.2,
    "sodioMg": 130,
    "potassioMg": 360,
    "amidoCrea": 0,
    "valoriMancanti": []
  },
  "Alici": {
    "fonte": "CREA",
    "codiceCrea": "120010",
    "nomeCrea": "Acciuga o alice",
    "urlCrea": "https://www.alimentinutrizione.it/tabelle-nutrizionali/120010",
    "kcal": 96,
    "c": 1.5,
    "p": 16.8,
    "g": 2.6,
    "zuccheri": 1.5,
    "fibre": 0,
    "grassiSaturi": 1.3,
    "sodioMg": 110,
    "potassioMg": 278,
    "amidoCrea": 0,
    "valoriMancanti": []
  },
  "Acciughe": {
    "fonte": "CREA",
    "codiceCrea": "120010",
    "nomeCrea": "Acciuga o alice",
    "urlCrea": "https://www.alimentinutrizione.it/tabelle-nutrizionali/120010",
    "kcal": 96,
    "c": 1.5,
    "p": 16.8,
    "g": 2.6,
    "zuccheri": 1.5,
    "fibre": 0,
    "grassiSaturi": 1.3,
    "sodioMg": 110,
    "potassioMg": 278,
    "amidoCrea": 0,
    "valoriMancanti": []
  },
  "Seppie": {
    "fonte": "CREA",
    "codiceCrea": "127160",
    "nomeCrea": "Seppia",
    "urlCrea": "https://www.alimentinutrizione.it/tabelle-nutrizionali/127160",
    "kcal": 72,
    "c": 0.7,
    "p": 14,
    "g": 1.5,
    "zuccheri": 0.7,
    "fibre": 0,
    "sodioMg": 355,
    "potassioMg": 273,
    "amidoCrea": 0,
    "valoriMancanti": [
      "grassiSaturi"
    ]
  },
  "Vongole": {
    "fonte": "CREA",
    "codiceCrea": "127170",
    "nomeCrea": "Vongola",
    "urlCrea": "https://www.alimentinutrizione.it/tabelle-nutrizionali/127170",
    "kcal": 65,
    "c": 3.9,
    "p": 9.8,
    "g": 1.2,
    "zuccheri": 0,
    "fibre": 0,
    "grassiSaturi": 0.4,
    "sodioMg": 591,
    "potassioMg": 206,
    "amidoCrea": 3.6,
    "valoriMancanti": []
  },
  "Filetto di manzo": {
    "fonte": "CREA",
    "codiceCrea": "101170",
    "nomeCrea": "Bovino adulto o vitellone, filetto, crudo",
    "urlCrea": "https://www.alimentinutrizione.it/tabelle-nutrizionali/101170",
    "kcal": 127,
    "c": 0,
    "p": 20.5,
    "g": 5,
    "zuccheri": 0,
    "fibre": 0,
    "grassiSaturi": 1.9,
    "sodioMg": 41,
    "potassioMg": 330,
    "amidoCrea": 0,
    "valoriMancanti": []
  },
  "Hummus": {
    "fonte": "CREA",
    "codiceCrea": "PE0016",
    "nomeCrea": "Hummus",
    "urlCrea": "https://www.alimentinutrizione.it/tabelle-nutrizionali/PE0016",
    "kcal": 168,
    "c": 9.4,
    "p": 6.2,
    "g": 11,
    "zuccheri": 1.1,
    "fibre": 4.6,
    "sodioMg": 582,
    "potassioMg": 117,
    "amidoCrea": 7.5,
    "valoriMancanti": [
      "grassiSaturi"
    ]
  },
  "Piselli surgelati": {
    "fonte": "CREA",
    "codiceCrea": "004730",
    "nomeCrea": "Piselli, surgelati",
    "urlCrea": "https://www.alimentinutrizione.it/tabelle-nutrizionali/004730",
    "kcal": 61,
    "c": 6.5,
    "p": 5.4,
    "g": 0.3,
    "zuccheri": 4,
    "fibre": 6.3,
    "sodioMg": 129,
    "potassioMg": 150,
    "amidoCrea": 2.3,
    "valoriMancanti": [
      "grassiSaturi"
    ]
  },
  "Fagiolini": {
    "fonte": "CREA",
    "codiceCrea": "004310",
    "nomeCrea": "Fagiolini, freschi",
    "urlCrea": "https://www.alimentinutrizione.it/tabelle-nutrizionali/004310",
    "kcal": 24,
    "c": 2.4,
    "p": 2.1,
    "g": 0.1,
    "zuccheri": 2.4,
    "fibre": 2.9,
    "sodioMg": 2,
    "potassioMg": 280,
    "valoriMancanti": [
      "amidoCrea",
      "grassiSaturi"
    ]
  },
  "Zucchine grigliate": {
    "fonte": "CREA",
    "codiceCrea": "PC0051",
    "nomeCrea": "Zucchine grigliate",
    "urlCrea": "https://www.alimentinutrizione.it/tabelle-nutrizionali/PC0051",
    "kcal": 75,
    "c": 5.5,
    "p": 4.3,
    "g": 3.8,
    "zuccheri": 5.5,
    "fibre": 1.6,
    "valoriMancanti": [
      "amidoCrea",
      "grassiSaturi",
      "sodioMg",
      "potassioMg"
    ]
  },
  "Melanzane grigliate": {
    "fonte": "CREA",
    "codiceCrea": "005506",
    "nomeCrea": "Melanzane, cotte, in padella",
    "urlCrea": "https://www.alimentinutrizione.it/tabelle-nutrizionali/005506",
    "kcal": 39,
    "c": 5.4,
    "p": 1.3,
    "g": 0.7,
    "zuccheri": 5.4,
    "fibre": 3.7,
    "sodioMg": 4,
    "potassioMg": 333,
    "amidoCrea": 0,
    "valoriMancanti": [
      "grassiSaturi"
    ]
  },
  "Finocchi": {
    "fonte": "CREA",
    "codiceCrea": "005320",
    "nomeCrea": "Finocchi, crudi",
    "urlCrea": "https://www.alimentinutrizione.it/tabelle-nutrizionali/005320",
    "kcal": 15,
    "c": 1.5,
    "p": 1.2,
    "zuccheri": 1.5,
    "fibre": 2.2,
    "sodioMg": 4,
    "potassioMg": 394,
    "amidoCrea": 0,
    "valoriMancanti": [
      "g",
      "grassiSaturi"
    ]
  },
  "Sedano": {
    "fonte": "CREA",
    "codiceCrea": "005680",
    "nomeCrea": "Sedano, crudo",
    "urlCrea": "https://www.alimentinutrizione.it/tabelle-nutrizionali/005680",
    "kcal": 23,
    "c": 2.4,
    "p": 2.3,
    "g": 0.2,
    "zuccheri": 2.2,
    "fibre": 1.6,
    "sodioMg": 140,
    "potassioMg": 280,
    "amidoCrea": 0.2,
    "valoriMancanti": [
      "grassiSaturi"
    ]
  },
  "Radicchio": {
    "fonte": "CREA",
    "codiceCrea": "005440",
    "nomeCrea": "Radicchio, rosso, fresco",
    "urlCrea": "https://www.alimentinutrizione.it/tabelle-nutrizionali/005440",
    "kcal": 19,
    "c": 1.6,
    "p": 1.4,
    "g": 0.1,
    "zuccheri": 1.6,
    "fibre": 3,
    "sodioMg": 10,
    "potassioMg": 240,
    "amidoCrea": 0,
    "valoriMancanti": [
      "grassiSaturi"
    ]
  },
  "Bietole": {
    "fonte": "CREA",
    "codiceCrea": "005080",
    "nomeCrea": "Bieta, cruda",
    "urlCrea": "https://www.alimentinutrizione.it/tabelle-nutrizionali/005080",
    "kcal": 15,
    "c": 1.8,
    "p": 1.3,
    "g": 0.1,
    "zuccheri": 1.8,
    "fibre": 1.2,
    "sodioMg": 10,
    "potassioMg": 196,
    "amidoCrea": 0,
    "valoriMancanti": [
      "grassiSaturi"
    ]
  },
  "Verza": {
    "fonte": "CREA",
    "codiceCrea": "005210",
    "nomeCrea": "Cavolo verza, cruda",
    "urlCrea": "https://www.alimentinutrizione.it/tabelle-nutrizionali/005210",
    "kcal": 29,
    "c": 3.8,
    "p": 2,
    "g": 0.1,
    "zuccheri": 3.8,
    "fibre": 2.9,
    "valoriMancanti": [
      "grassiSaturi",
      "sodioMg",
      "potassioMg"
    ]
  },
  "Anguria": {
    "fonte": "CREA",
    "codiceCrea": "007040",
    "nomeCrea": "Cocomero, fresco",
    "urlCrea": "https://www.alimentinutrizione.it/tabelle-nutrizionali/007040",
    "kcal": 16,
    "c": 3.7,
    "p": 0.4,
    "zuccheri": 3.7,
    "fibre": 0.2,
    "sodioMg": 3,
    "potassioMg": 280,
    "amidoCrea": 0,
    "valoriMancanti": [
      "grassiSaturi",
      "g"
    ]
  },
  "Albicocche": {
    "fonte": "CREA",
    "codiceCrea": "007000",
    "nomeCrea": "Albicocche, fresche",
    "urlCrea": "https://www.alimentinutrizione.it/tabelle-nutrizionali/007000",
    "kcal": 42,
    "c": 9.8,
    "p": 0.4,
    "g": 0.1,
    "zuccheri": 9.8,
    "fibre": 1.5,
    "sodioMg": 1,
    "potassioMg": 320,
    "amidoCrea": 0,
    "valoriMancanti": [
      "grassiSaturi"
    ]
  },
  "Prugne": {
    "fonte": "CREA",
    "codiceCrea": "007340",
    "nomeCrea": "Prugne, fresche",
    "urlCrea": "https://www.alimentinutrizione.it/tabelle-nutrizionali/007340",
    "kcal": 45,
    "c": 10.5,
    "p": 0.5,
    "g": 0.1,
    "zuccheri": 10.5,
    "fibre": 1.5,
    "sodioMg": 2,
    "potassioMg": 190,
    "amidoCrea": 0,
    "valoriMancanti": [
      "grassiSaturi"
    ]
  },
  "Ciliegie": {
    "fonte": "CREA",
    "codiceCrea": "007710",
    "nomeCrea": "Ciliege, fresche",
    "urlCrea": "https://www.alimentinutrizione.it/tabelle-nutrizionali/007710",
    "kcal": 48,
    "c": 11,
    "p": 0.8,
    "g": 0.1,
    "zuccheri": 11,
    "fibre": 1.3,
    "sodioMg": 3,
    "potassioMg": 229,
    "amidoCrea": 0,
    "valoriMancanti": [
      "grassiSaturi"
    ]
  },
  "Lamponi": {
    "fonte": "CREA",
    "codiceCrea": "007740",
    "nomeCrea": "Lamponi, freschi",
    "urlCrea": "https://www.alimentinutrizione.it/tabelle-nutrizionali/007740",
    "kcal": 49,
    "c": 6.5,
    "p": 1,
    "g": 0.6,
    "zuccheri": 6.5,
    "fibre": 7.4,
    "sodioMg": 3,
    "potassioMg": 220,
    "amidoCrea": 0,
    "valoriMancanti": [
      "grassiSaturi"
    ]
  },
  "More": {
    "fonte": "CREA",
    "codiceCrea": "007750",
    "nomeCrea": "Mora di rovo",
    "urlCrea": "https://www.alimentinutrizione.it/tabelle-nutrizionali/007750",
    "kcal": 42,
    "c": 8.1,
    "p": 1.3,
    "zuccheri": 8.1,
    "fibre": 3.2,
    "sodioMg": 2,
    "potassioMg": 260,
    "amidoCrea": 0,
    "valoriMancanti": [
      "grassiSaturi",
      "g"
    ]
  },
  "Mango": {
    "fonte": "CREA",
    "codiceCrea": "007590",
    "nomeCrea": "Mango, fresco",
    "urlCrea": "https://www.alimentinutrizione.it/tabelle-nutrizionali/007590",
    "kcal": 56,
    "c": 12.6,
    "p": 1,
    "g": 0.2,
    "zuccheri": 12.6,
    "fibre": 1.6,
    "sodioMg": 1,
    "potassioMg": 250,
    "valoriMancanti": [
      "grassiSaturi"
    ]
  },
  "Avocado Hass": {
    "fonte": "CREA",
    "codiceCrea": "007490",
    "nomeCrea": "Avocado, fresco",
    "urlCrea": "https://www.alimentinutrizione.it/tabelle-nutrizionali/007490",
    "kcal": 238,
    "c": 1.8,
    "p": 4.4,
    "g": 23,
    "zuccheri": 1.8,
    "fibre": 3.3,
    "grassiSaturi": 2.6,
    "sodioMg": 2,
    "potassioMg": 450,
    "valoriMancanti": []
  },
  "Castagne": {
    "fonte": "CREA",
    "codiceCrea": "008520",
    "nomeCrea": "Castagne",
    "urlCrea": "https://www.alimentinutrizione.it/tabelle-nutrizionali/008520",
    "kcal": 174,
    "c": 36.7,
    "p": 2.9,
    "g": 1.7,
    "zuccheri": 8.9,
    "fibre": 4.7,
    "sodioMg": 9,
    "potassioMg": 395,
    "amidoCrea": 25.3,
    "valoriMancanti": [
      "grassiSaturi"
    ]
  },
  "Uvetta": {
    "fonte": "CREA",
    "codiceCrea": "007410",
    "nomeCrea": "Uva, secca",
    "urlCrea": "https://www.alimentinutrizione.it/tabelle-nutrizionali/007410",
    "kcal": 293,
    "c": 72,
    "p": 1.9,
    "g": 0.6,
    "zuccheri": 72,
    "fibre": 5.2,
    "sodioMg": 52,
    "potassioMg": 864,
    "amidoCrea": 0,
    "valoriMancanti": [
      "grassiSaturi"
    ]
  },
  "Prugne secche": {
    "fonte": "CREA",
    "codiceCrea": "007370",
    "nomeCrea": "Prugne, secche",
    "urlCrea": "https://www.alimentinutrizione.it/tabelle-nutrizionali/007370",
    "kcal": 236,
    "c": 55,
    "p": 2.2,
    "g": 0.5,
    "zuccheri": 55,
    "fibre": 8.4,
    "sodioMg": 8,
    "potassioMg": 824,
    "amidoCrea": 0,
    "valoriMancanti": [
      "grassiSaturi"
    ]
  },
  "Albicocche secche": {
    "fonte": "CREA",
    "codiceCrea": "007030",
    "nomeCrea": "Albicocche, secche",
    "urlCrea": "https://www.alimentinutrizione.it/tabelle-nutrizionali/007030",
    "kcal": 286,
    "c": 66.5,
    "p": 5,
    "g": 0.5,
    "zuccheri": 66.5,
    "fibre": 6,
    "sodioMg": 26,
    "potassioMg": 979,
    "amidoCrea": 0,
    "valoriMancanti": [
      "grassiSaturi"
    ]
  },
  "Crema di nocciole": {
    "fonte": "CREA",
    "codiceCrea": "203500",
    "nomeCrea": "Crema di nocciole e cacao",
    "urlCrea": "https://www.alimentinutrizione.it/tabelle-nutrizionali/203500",
    "kcal": 537,
    "c": 58.1,
    "p": 6.9,
    "g": 32.4,
    "zuccheri": 58.1,
    "sodioMg": 50,
    "potassioMg": 370,
    "valoriMancanti": [
      "fibre",
      "grassiSaturi"
    ]
  },
  "Olio di girasole": {
    "fonte": "CREA",
    "codiceCrea": "009650",
    "nomeCrea": "Olio di girasole",
    "urlCrea": "https://www.alimentinutrizione.it/tabelle-nutrizionali/009650",
    "kcal": 899,
    "c": 0,
    "p": 0,
    "g": 99.9,
    "zuccheri": 0,
    "fibre": 0,
    "grassiSaturi": 11.9,
    "amidoCrea": 0,
    "valoriMancanti": [
      "sodioMg",
      "potassioMg"
    ]
  },
  "Olio di arachidi": {
    "fonte": "CREA",
    "codiceCrea": "009610",
    "nomeCrea": "Olio di arachide",
    "urlCrea": "https://www.alimentinutrizione.it/tabelle-nutrizionali/009610",
    "kcal": 899,
    "c": 0,
    "p": 0,
    "g": 99.9,
    "zuccheri": 0,
    "fibre": 0,
    "grassiSaturi": 19.4,
    "amidoCrea": 0,
    "valoriMancanti": [
      "sodioMg",
      "potassioMg"
    ]
  },
  "Salsa di soia": {
    "fonte": "CREA",
    "codiceCrea": "509020",
    "nomeCrea": "Soia, salsa",
    "urlCrea": "https://www.alimentinutrizione.it/tabelle-nutrizionali/509020",
    "kcal": 66,
    "c": 8.3,
    "p": 8.7,
    "g": 0,
    "zuccheri": 8.3,
    "fibre": 0,
    "sodioMg": 5720,
    "potassioMg": 360,
    "valoriMancanti": [
      "amidoCrea",
      "grassiSaturi"
    ]
  },
  "Biscotti integrali": {
    "fonte": "CREA",
    "codiceCrea": "000910",
    "nomeCrea": "Biscotti, integrali",
    "urlCrea": "https://www.alimentinutrizione.it/tabelle-nutrizionali/000910",
    "kcal": 419,
    "c": 70.8,
    "p": 7.8,
    "g": 12.3,
    "zuccheri": 28.8,
    "fibre": 6,
    "sodioMg": 225,
    "potassioMg": 280,
    "amidoCrea": 38.2,
    "valoriMancanti": [
      "grassiSaturi"
    ]
  },
  "Biscotti secchi": {
    "fonte": "CREA",
    "codiceCrea": "000950",
    "nomeCrea": "Biscotti, secchi",
    "urlCrea": "https://www.alimentinutrizione.it/tabelle-nutrizionali/000950",
    "kcal": 404,
    "c": 80.4,
    "p": 6.6,
    "g": 7.9,
    "zuccheri": 18.5,
    "fibre": 2.6,
    "sodioMg": 410,
    "potassioMg": 140,
    "amidoCrea": 56.3,
    "valoriMancanti": [
      "grassiSaturi"
    ]
  },
  "Cioccolato al latte": {
    "fonte": "CREA",
    "codiceCrea": "203010",
    "nomeCrea": "Cioccolato, al latte",
    "urlCrea": "https://www.alimentinutrizione.it/tabelle-nutrizionali/203010",
    "kcal": 552,
    "c": 50.5,
    "p": 7.3,
    "g": 36.3,
    "zuccheri": 50.5,
    "fibre": 3.2,
    "grassiSaturi": 23.1,
    "sodioMg": 120,
    "potassioMg": 420,
    "valoriMancanti": []
  },
  "Gelato al cioccolato": {
    "fonte": "CREA",
    "codiceCrea": "206010",
    "nomeCrea": "Gelato confezionato, cacao, in vaschetta",
    "urlCrea": "https://www.alimentinutrizione.it/tabelle-nutrizionali/206010",
    "kcal": 173,
    "c": 25.3,
    "p": 3.6,
    "g": 7.1,
    "zuccheri": 25.3,
    "fibre": 0,
    "valoriMancanti": [
      "grassiSaturi",
      "sodioMg",
      "potassioMg"
    ]
  }
};
