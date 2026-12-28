// Valori nutrizionali extra per 100g, usati SOLO dal Report generale.
// La ricerca/selezione alimenti continua a mostrare solo K C P G.
//
// Campi extra: sodioMg, potassioMg, fibre (g), grassiSaturi (g),
// grassiInsaturi (g), zuccheri (g), carboidratiComplessi (g),
// proteineNobili (g).
//
// Trasparenza: le 189 voci generiche mappate CREA portano i valori
// extra CREA dove presenti in scheda; quelli assenti (segnalati in
// `valoriMancanti`/`extraMancanti`) restano STIME da categoria
// alimentare (flag `extraStimati: true`), non analisi di
// laboratorio. Per alimenti da web/codice a barre si usano i valori
// Open Food Facts quando presenti; quelli mancanti vengono stimati e
// restano segnalati in `extraMancanti`.
// Proteine nobili = proteine da fonti animali (carne, pesce, uova,
// latticini, whey/caseina) e da soia (tofu, tempeh, edamame, latte di
// soia, seitan escluso perché glutine). Le altre proteine vegetali
// non contano come nobili in questo report.

import { formattaNumero } from './numeri-non-negativi.js';

const norm = (t) => String(t || '').toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '');

// Formattazione condivisa dei valori nutrizionali (Generatore unico,
// Database alimenti): una sola regola, niente copie locali.
export function formattaValoreNutriente(v, decimali = 1) {
  return formattaNumero(v, decimali);
}

const contiene = (nome, parole) => parole.some((p) => nome.includes(p));

// Valori di riferimento più precisi per alimenti comuni:
// [sodioMg, potassioMg, fibre, grassiSaturi, zuccheri]
const RIFERIMENTI = {
  'sale': [39300, 8, 0, 0, 0],
  'avena': [2, 429, 10, 1.2, 1], 'farina di avena': [2, 429, 10, 1.2, 1],
  'latte intero': [43, 132, 0, 2.3, 5], 'latte scremato': [44, 156, 0, 0.1, 5],
  'latte parzialmente scremato': [44, 150, 0, 1, 5],
  'uova intere': [142, 138, 0, 3.1, 1.1], 'uova sode': [124, 126, 0, 3.3, 1.1],
  'albume': [166, 163, 0, 0, 0.7],
  'yogurt greco 0%': [36, 141, 0, 0.1, 3.2], 'yogurt greco intero': [36, 141, 0, 3.2, 3.2],
  'yogurt greco 2%': [36, 141, 0, 1.3, 3.4], 'yogurt greco 5%': [36, 141, 0, 3.2, 3.2],
  'skyr': [40, 150, 0, 0.1, 3.6], 'pane integrale': [400, 254, 7, 0.7, 2.5],
  'pane bianco': [490, 115, 2.7, 0.7, 5], 'banana': [1, 358, 2.6, 0.1, 12],
  'mela': [1, 107, 2.4, 0, 10], 'noci': [2, 441, 6.7, 6.1, 2.6],
  'mandorle': [1, 733, 12.5, 3.8, 4.4], 'burro di arachidi': [5, 649, 6, 10, 9],
  'pasta': [6, 223, 3.2, 0.3, 2.7], 'spaghetti': [6, 223, 3.2, 0.3, 2.7],
  'riso': [5, 115, 1.3, 0.2, 0.1], 'patate': [6, 421, 2.2, 0, 0.8],
  'patate dolci': [55, 337, 3, 0, 4.2], 'petto di pollo': [74, 256, 0, 0.3, 0],
  'tacchino': [70, 300, 0, 0.3, 0], 'petto di tacchino': [70, 300, 0, 0.3, 0],
  'bresaola': [1600, 350, 0, 0.8, 0],
  'prosciutto cotto': [900, 300, 0, 2, 1],
  'tonno al naturale': [350, 280, 0, 0.3, 0], 'salmone': [59, 363, 0, 3.1, 0],
  'merluzzo': [54, 413, 0, 0.1, 0], 'mozzarella': [373, 76, 0, 13, 1],
  'parmigiano': [1600, 125, 0, 19, 0], 'grana padano': [1500, 120, 0, 18, 0],
  'ricotta': [84, 105, 0, 8, 3], 'fiocchi di latte': [364, 104, 0, 2.7, 2.7],
  'olio evo': [2, 1, 0, 14, 0], 'burro': [11, 24, 0, 51, 0.1],
  'avocado': [7, 485, 6.7, 2.1, 0.7], 'legumi cotti': [5, 350, 7, 0.1, 1],
  'ceci cotti': [7, 291, 7.6, 0.3, 4.8], 'fagioli cotti': [5, 355, 6.4, 0.1, 0.3],
  'lenticchie cotte': [6, 369, 7.9, 0.1, 1.8], 'cioccolato fondente': [24, 715, 11, 19, 24],
  'miele': [4, 52, 0.2, 0, 82], 'marmellata': [12, 77, 1.1, 0, 55],
  'zucchero': [1, 2, 0, 0, 100], 'broccoli': [33, 316, 2.6, 0, 1.7],
  'spinaci': [79, 558, 2.2, 0.1, 0.4], 'pomodoro': [5, 237, 1.2, 0, 2.6],
  'carote': [69, 320, 2.8, 0, 4.7], 'kiwi': [3, 312, 3, 0, 9],
  'arancia': [0, 181, 2.4, 0, 9], 'fragole': [1, 153, 2, 0, 4.9],
  'salsa di soia': [5493, 435, 0.8, 0, 0.4],
  'proteine in polvere': [200, 400, 1, 1.5, 2], 'proteine isolate': [180, 350, 0, 0, 0],
  'hamburger di manzo': [75, 300, 0, 7, 0],
  // Hamburger di pollo: etichetta italiana rappresentativa crudo
  // (K138 C2,8 P18 G6,1, saturi 2,4, sale 1,4g -> sodio 560mg);
  // potassio stimato, resta segnalato extraStimati.
  'hamburger di pollo': [560, 320, 0, 2.4, 0.9], 'salmone affumicato': [1200, 360, 0, 2.5, 0],
  'olive': [1556, 42, 3.3, 1.4, 0], 'pizza margherita': [600, 250, 2.3, 4.5, 3],
  // Ricontrollo completo 2026-12-23: extra da etichetta/fonte,
  // sostituiscono le stime di categoria sbagliate.
  'manzo magro': [55, 335, 0, 1.14, 0], 'vitello': [89, 360, 0, 1.2, 0],
  'straccetti di pollo': [74, 256, 0, 0.3, 0],
  'fesa di tacchino (affettato)': [650, 320, 0, 0.5, 0.5],
  'fesa di pollo (affettato)': [700, 320, 0, 0.5, 0.5],
  'arrosto di tacchino': [68, 457, 0, 0.4, 0],
  'hamburger di tacchino': [400, 320, 1, 2.3, 0.5],
  'cotoletta di pollo': [560, 320, 1, 1.8, 0.7],
  'nuggets di pollo': [400, 320, 1.2, 1.5, 0.5],
  'polpette di manzo': [440, 320, 1, 7.2, 0.5],
  'polpette di pollo': [440, 320, 1, 1.6, 0.5],
  'prosciutto crudo': [2240, 454, 0, 4.2, 0],
  'pancetta': [1200, 369, 0, 17.1, 0],
  'salame': [1560, 320, 0, 11, 0.5],
  'salsiccia': [1200, 320, 0, 10, 0.3],
  'pesce spada': [90, 400, 0, 1.3, 0],
  'platessa': [75, 320, 0, 0.4, 0],
  'totani': [185, 273, 0, 0.4, 0.7],
  'filetti di pesce azzurro': [130, 360, 0, 3.2, 0.5],
  'fiocchi di latte light': [300, 140, 0, 0.5, 2.7],
  'mozzarella light': [200, 140, 0, 6.5, 0.7],
  'formaggio spalmabile light': [320, 140, 0, 3.9, 3.6],
  'burrata': [240, 140, 0, 14, 1.5],
  'stracciatella': [280, 140, 0, 14, 2],
  'formaggi molli': [350, 110, 0, 15.1, 1.9],
  'formaggi freschi': [200, 145, 0, 13, 0.7],
  'formaggio a fette': [1240, 140, 3, 9.3, 4.5],
  'kefir': [40, 150, 0, 1.6, 4.4],
  'budino proteico · muller milk pro': [148, 150, 0, 1, 4.8],
  'high protein pudding': [48, 150, 0, 1, 4],
  'budino proteico': [48, 150, 0, 1, 4],
  'high protein drink': [60, 150, 0, 0.2, 4.5],
  'latte proteico': [60, 150, 0, 0.2, 4.5],
  'bevanda proteica drink proteico · muller milk pro': [60, 150, 0, 0.2, 4.5],
  'bevanda proteica': [60, 150, 0, 0.2, 4.5],
  'barretta proteica': [200, 200, 5, 6, 3.5],
  'biscotti proteici': [200, 200, 6, 8.5, 3],
  'crema proteica spalmabile': [60, 200, 2, 5, 2],
  'pancake proteici (mix)': [160, 200, 5, 1.4, 5],
  'gainer': [150, 300, 2, 1.4, 15],
  'gelato proteico': [80, 180, 1.5, 2.5, 15.3],
  'caseina in polvere': [400, 300, 0, 0.8, 3],
  'tofu': [20, 150, 1, 1.3, 0.5],
  'tempeh': [9, 412, 5.5, 2.5, 0],
  'seitan': [400, 100, 1, 0.6, 0.5],
  'edamame': [6, 436, 5.2, 0.6, 2.2],
  'semi di chia': [16, 407, 34.4, 3.3, 0],
  'semi di lino': [30, 813, 27.3, 3.7, 1.6],
  'semi di zucca': [7, 809, 6, 8.7, 1.4],
  'semi di girasole': [9, 645, 8.6, 4.5, 2.6],
  'tahina': [30, 414, 9.3, 7.6, 0.5],
  'burro di mandorle': [7, 748, 10.3, 4.2, 4.4],
  'frutta secca mista': [30, 600, 8, 8, 4],
  'bevanda alla cola · coca-cola': [4, 2, 0, 0, 10.6],
  'energy drink': [40, 0, 0, 0, 11],
  'te freddo': [10, 10, 0, 0, 7],
  'succo di frutta': [15, 200, 0.2, 0, 13],
  'acqua di cocco': [105, 250, 0, 0.2, 2.6],
  'latte di avena': [40, 100, 1.5, 0.2, 3.3],
  'latte di riso': [40, 60, 0.3, 0.1, 8],
  'latte di mandorla': [56, 60, 0.2, 0.1, 3],
  'olio di semi di lino': [0, 0, 0, 9, 0],
  'burro chiarificato': [2, 5, 0, 61.9, 0],
  'cous cous integrale': [10, 280, 7, 0.7, 2.6],
  'pasta di legumi': [5, 350, 9, 0.5, 1.5],
  'bulgur': [17, 410, 12.5, 0.4, 0.4],
  'porridge di avena': [10, 90, 1.7, 0.6, 0.7],
  'crema di riso (polvere)': [20, 130, 0.7, 0.4, 0.5],
  'gallette di riso': [60, 130, 1.5, 0.8, 0.8],
  'gallette di mais': [60, 130, 1.5, 0.6, 0.8],
  'cracker integrali · wasa': [480, 200, 10, 1.1, 2],
  'cereali per colazione': [220, 130, 3, 0.3, 25],
  'granola': [30, 350, 7, 5.4, 20],
  'pane proteico': [480, 280, 8, 2.1, 1],
  'pomodori secchi': [100, 3427, 12.3, 0.9, 37.6],
  'carciofi': [15, 370, 5.4, 0.1, 1],
  'cavolo nero': [38, 491, 3.6, 0.3, 2.3],
  'zucca delica': [15, 280, 5.5, 0, 2.5],
  'melone': [15, 267, 0.9, 0, 7.4],
  'valeriana': [15, 459, 1.8, 0.1, 1.4],
  'songino': [15, 459, 1.8, 0.1, 1.4],
  'maionese light': [440, 30, 0, 1.8, 4],
  'salsa rosa': [640, 100, 0, 2.7, 6.5],
  'salsa barbecue': [900, 150, 0.9, 0.2, 33],
  'salsa yogurt': [400, 140, 0, 1.5, 4],
  'guacamole': [320, 350, 4.5, 1.8, 0.5],
  'senape': [1280, 150, 3, 0.3, 2],
  'biscotti dell\'infanzia': [240, 180, 2.7, 3.8, 25],
  'biscotti secchi · oreo': [300, 180, 2.9, 5.4, 35],
  'biscotti secchi pan stelle · mulino bianco': [190, 180, 4, 7.8, 23.5],
  'digestive': [400, 180, 3.5, 11, 17],
  'barretta ai cereali · kinder': [150, 280, 1.5, 16.5, 38],
  'barretta ai cereali': [220, 180, 4, 5, 35],
  'torta / crostata': [220, 180, 2.5, 7.8, 32],
  'crema di nocciole · nutella': [43, 370, 3.4, 10.6, 56.3],
  'cioccolato bianco': [90, 180, 0, 19, 59],
  'marmellata light': [20, 80, 1, 0.1, 27.2],
  'sciroppo d\'acero': [12, 212, 0, 0.1, 60.5],
  'gelato alla crema': [70, 180, 0, 4.8, 23.8],
  'sorbetto': [20, 80, 0, 0, 29.1],
  'tiramisu': [150, 180, 0.5, 7.5, 20],
  'cheesecake': [150, 180, 0.5, 10, 18],
  'panna cotta': [60, 140, 0, 8.5, 18.7],
  'budino al cioccolato': [80, 180, 0.5, 1.5, 17],
  'popcorn': [8, 329, 14.5, 0.6, 0.9],
};

const NOBILI = ['pollo', 'tacchino', 'manzo', 'vitello', 'maiale', 'agnello', 'coniglio', 'cavallo',
  'prosciutto', 'bresaola', 'mortadella', 'salame', 'speck', 'pancetta', 'salsiccia', 'wurstel',
  'hamburger', 'cotoletta', 'nuggets', 'polpette', 'bistecca', 'filetto', 'macinato', 'arrosto',
  'straccetti', 'coscia', 'ali di', 'fesa', 'carne', 'tonno', 'salmone', 'merluzzo', 'orata',
  'gamberi', 'cozze', 'sardine', 'sgombro', 'mackerel', 'pesce', 'calamari', 'polpo', 'seppie',
  'totani', 'vongole', 'alici', 'acciughe', 'trota', 'branzino', 'spigola', 'nasello', 'platessa',
  'sogliola', 'uova', 'uovo', 'albume', 'latte', 'yogurt', 'skyr', 'kefir', 'mozzarella', 'parmigiano',
  'grana', 'ricotta', 'formaggi', 'formaggio', 'fiocchi di latte', 'burrata', 'stracciatella',
  'scamorza', 'provola', 'caciocavallo', 'pecorino', 'gorgonzola', 'taleggio', 'fontina', 'emmental',
  'robiola', 'stracchino', 'crescenza', 'fior di latte', 'panna', 'proteine', 'caseina', 'whey',
  'milk pro', 'budino proteico', 'drink proteico', 'bevanda proteica', 'barretta proteica',
  'high protein', 'protein pudding', 'protein drink',
  'pancake proteici', 'crema proteica', 'biscotti proteici', 'gelato proteico', 'tofu', 'tempeh',
  'fage', 'hipro', 'ehrmann', 'müller', 'muller', 'philadelphia', 'galbani', 'yomo', 'activia',
  'zymil', 'mila', 'quark', 'frittata', 'kebab', 'cheeseburger', 'bastoncini', 'findus',
  'edamame', 'latte di soia', 'gainer'];
const NON_NOBILI = ['latte di mandorla', 'latte di avena', 'latte di riso', 'latte di cocco'];
// Prodotti misti: frazione nobile unica dichiarata, non 0/100 a caso.
const FRAZIONE_NOBILE = {
  'barretta proteica': 0.7, 'pancake proteici (mix)': 0.7,
  'biscotti proteici': 0.7, 'gelato proteico': 0.7,
  'crema proteica spalmabile': 0.7, 'gainer': 0.7,
  'pizza margherita': 0.5, 'lasagne': 0.5, 'tortellini': 0.5,
  'ravioli': 0.5, 'pesto': 0.5, 'salsa yogurt': 0.5,
  'cioccolato al latte': 0.6,
};

function stima(alimento) {
  // Categoria da alimentoBase prima che dal nome: il descrittore
  // di marca (gusto/ingrediente) non deve spostare la stima.
  // Riferimento esatto di prodotto prima, poi riferimento base.
  const nome = norm(alimento.alimentoBase || alimento.nome);
  const c = parseFloat(alimento.c) || 0;
  const g = parseFloat(alimento.g) || 0;
  const rif = RIFERIMENTI[norm(alimento.nome)] || RIFERIMENTI[nome];
  if (rif) {
    const [sodioMg, potassioMg, fibre, grassiSaturi, zuccheri] = rif;
    return { sodioMg, potassioMg, fibre, grassiSaturi, zuccheri };
  }
  const frutta = contiene(nome, ['banana', 'mela', 'pera', 'pesca', 'arancia', 'ananas', 'kiwi', 'fragole',
    'mirtilli', 'uva', 'fichi', 'datteri', 'anguria', 'melone', 'albicocche', 'prugne', 'ciliegie',
    'lamponi', 'more', 'mango', 'castagne', 'uvetta', 'succo', 'smoothie', 'limone', 'pompelmo',
    'mandarino', 'clementine', 'cachi', 'melograno', 'papaya', 'cocco fresco']);
  const verdura = contiene(nome, ['verdure', 'pomodoro', 'insalata', 'lattuga', 'asparagi', 'barbabietola',
    'broccoli', 'carote', 'cavolfiore', 'cetriolo', 'cipolla', 'funghi', 'melanzane', 'peperoni',
    'rucola', 'spinaci', 'zucchine', 'zucca', 'fagiolini', 'carciofi', 'finocchi', 'sedano', 'radicchio',
    'valeriana', 'songino', 'bietole', 'cavolo', 'verza', 'aglio', 'porro']);
  const legumi = contiene(nome, ['legumi', 'ceci', 'fagioli', 'lenticchie', 'piselli', 'fave', 'hummus', 'edamame']);
  const cereali = contiene(nome, ['pasta', 'riso', 'pane', 'avena', 'farro', 'cous', 'quinoa', 'orzo',
    'polenta', 'gnocchi', 'gallette', 'wasa', 'cracker', 'fette biscottate', 'grissini', 'focaccia',
    'tortilla', 'piadina', 'baguet', 'panino', 'corn', 'fiocchi di mais', 'cereali', 'muesli', 'granola',
    'bulgur', 'miglio', 'noodles', 'crema di riso', 'porridge', 'spaghetti', 'penne', 'lasagne', 'tortellini', 'ravioli', 'pizza', 'popcorn', 'semola', 'bauletto', 'formelle', 'special k', 'weetabix', 'taralli']);
  const integrale = contiene(nome, ['integrale', 'integrali', 'segale', 'cereali', 'avena', 'farro', 'orzo', 'quinoa']);
  const dolce = contiene(nome, ['marmellata', 'miele', 'zucchero', 'cioccolato', 'nutella', 'crema di nocciole',
    'biscotti', 'cornetto', 'brioche', 'torta', 'crostata', 'gelato', 'sorbetto', 'tiramisu', 'cheesecake',
    'panna cotta', 'budino al cioccolato', 'oreo', 'digestive', 'pan di stelle', 'kinder', 'sciroppo',
    'coca', 'energy', 'te freddo', 'barretta ai cereali', 'kitkat', 'snickers', 'mars', 'twix', 'bounty', 'taralli', 'patatine in busta']);
  const latticino = contiene(nome, ['latte', 'yogurt', 'skyr', 'kefir', 'mozzarella', 'ricotta', 'formagg',
    'fiocchi di latte', 'burrata', 'stracciatella', 'scamorza', 'provola', 'caciocavallo', 'pecorino',
    'gorgonzola', 'taleggio', 'fontina', 'emmental', 'robiola', 'stracchino', 'crescenza', 'fior di latte', 'panna', 'parmigiano', 'grana', 'fage', 'hipro', 'ehrmann', 'philadelphia', 'galbani', 'yomo', 'activia', 'zymil', 'mila', 'quark']);
  const insaccato = contiene(nome, ['prosciutto', 'bresaola', 'mortadella', 'salame', 'speck', 'pancetta',
    'salsiccia', 'wurstel', 'fesa di tacchino (affettato)', 'fesa di pollo (affettato)', 'salmone affumicato']);
  const carnePesce = contiene(nome, NOBILI) && !latticino;
  const fruttaSecca = contiene(nome, ['noci', 'mandorle', 'nocciole', 'anacardi', 'arachidi', 'pistacchi',
    'semi di', 'tahina', 'burro di arachidi', 'burro di mandorle', 'frutta secca']);
  const olio = contiene(nome, ['olio', 'burro', 'maionese', 'pesto', 'guacamole', 'avocado', 'olive']);
  // Olio puro e burro di frutta secca non sono semi/frutta secca né
  // burro vaccino: niente fibre/potassio da seme, saturi da frutta
  // secca (audit 2026-12-23: Olio di semi di lino fibre 8 -> 0,
  // Burro di mandorle saturi 47,6 -> quota frutta secca).
  const olioPuro = nome.startsWith('olio ');
  const burroFruttaSecca = nome.startsWith('burro di ');
  const bevanda = contiene(nome, ['coca', 'cola zero', 'pepsi', 'red bull', 'monster', 'estathe', 'powerade', 'gatorade', 'energy', 'te freddo', 'succo', 'smoothie', 'acqua di cocco']);
  const latteVegetale = contiene(nome, ['latte di mandorla', 'latte di avena', 'latte di riso', 'latte di soia', 'latte di cocco']);

  let sodioMg = 30;
  if (nome === 'sale') sodioMg = 39300;
  else if (contiene(nome, ['salsa di soia'])) sodioMg = 5500;
  else if (insaccato) sodioMg = 1200;
  else if (contiene(nome, ['parmigiano', 'grana', 'pecorino'])) sodioMg = 1500;
  else if (latticino) sodioMg = g > 15 ? 600 : 60;
  else if (contiene(nome, ['pane', 'pizza', 'focaccia', 'grissini', 'cracker', 'wasa', 'tortilla', 'piadina', 'baguet', 'panino'])) sodioMg = 480;
  else if (contiene(nome, ['ketchup', 'salsa barbecue', 'senape'])) sodioMg = 900;
  else if (contiene(nome, ['tonno', 'sardine', 'sgombro', 'mackerel', 'alici', 'acciughe'])) sodioMg = 350;
  else if (bevanda) sodioMg = 20;
  else if (dolce || cereali) sodioMg = 220;
  else if (carnePesce) sodioMg = 75;
  else if (frutta || verdura || legumi) sodioMg = 15;

  let potassioMg = 150;
  if (olioPuro || bevanda) potassioMg = 10;
  else if (fruttaSecca) potassioMg = 600;
  else if (legumi) potassioMg = 350;
  else if (carnePesce) potassioMg = 320;
  else if (verdura) potassioMg = 280;
  else if (frutta) potassioMg = 200;
  else if (cereali) potassioMg = integrale ? 280 : 130;
  else if (latticino) potassioMg = 140;
  else if (dolce) potassioMg = 180;
  if (contiene(nome, ['patate'])) potassioMg = 420;
  if (nome === 'sale') potassioMg = 8;

  let fibre = 0;
  if (olioPuro || bevanda || latticino) fibre = 0;
  else if (legumi) fibre = 7;
  else if (fruttaSecca) fibre = 8;
  else if (frutta) fibre = 2.2;
  else if (verdura) fibre = 2.4;
  else if (cereali) fibre = integrale ? 7 : 2.5;
  else if (dolce) fibre = 1.5;
  if (contiene(nome, ['patate'])) fibre = 2.2;

  let quotaSaturi = 0.3;
  if (burroFruttaSecca) quotaSaturi = 0.14;
  else if (contiene(nome, ['olio di cocco', 'burro'])) quotaSaturi = 0.85;
  else if (latteVegetale) quotaSaturi = 0.1;
  else if (latticino) quotaSaturi = 0.65;
  else if (insaccato || contiene(nome, ['manzo', 'maiale', 'agnello', 'hamburger', 'macinato', 'bistecca', 'salsiccia'])) quotaSaturi = 0.45;
  else if (dolce) quotaSaturi = 0.5;
  else if (carnePesce) quotaSaturi = 0.28;
  else if (olio || fruttaSecca) quotaSaturi = 0.14;
  const grassiSaturi = Math.round(g * quotaSaturi * 10) / 10;

  let quotaZuccheri = 0.05;
  if (contiene(nome, ['biscotti', 'barretta', 'digestive', 'oreo', 'pan di stelle', 'kinder', 'torta', 'crostata'])) quotaZuccheri = 0.4;
  else if (dolce) quotaZuccheri = 0.85;
  else if (frutta) quotaZuccheri = 0.8;
  else if (latticino) quotaZuccheri = contiene(nome, ['frutta']) ? 0.75 : 0.9;
  else if (verdura) quotaZuccheri = 0.4;
  else if (legumi) quotaZuccheri = 0.1;
  else if (cereali) quotaZuccheri = 0.04;
  else if (carnePesce) quotaZuccheri = 0;
  const zuccheri = Math.min(c, Math.round(c * quotaZuccheri * 10) / 10);

  return { sodioMg, potassioMg, fibre, grassiSaturi, zuccheri };
}

export function proteineNobiliDi(alimento) {
  // alimentoBase prima del nome di marca, come per la stima extra.
  const nome = norm(alimento.alimentoBase || alimento.nome);
  const p = parseFloat(alimento.p) || 0;
  if (contiene(nome, NON_NOBILI)) return 0;
  const frazione = FRAZIONE_NOBILE[nome];
  if (frazione !== undefined) return Math.round(p * frazione * 10) / 10;
  // Piatti misti di marca (es. Rana Tortellini, Buitoni Pizza):
  // stessa frazione nobile dichiarata delle voci base.
  if (contiene(nome, ['tortellini', 'pizza', 'lasagne', 'ravioli', 'pesto', 'cheeseburger', 'hamburger completo'])) {
    return Math.round(p * 0.5 * 10) / 10;
  }
  return contiene(nome, NOBILI) ? p : 0;
}

// Restituisce l'alimento con i campi extra per 100g. I valori già
// presenti (web/barcode/salvati) restano; i mancanti vengono stimati
// e segnalati. Non modifica kcal/c/p/g.
export function arricchisciAlimento(alimento) {
  if (!alimento) return alimento;
  // Override Vincenzo Petto di pollo: saturi 0,3g/100g, resto
  // invariato. Vale anche per gli snapshot già nel diario, così
  // Report e Database mostrano subito il valore aggiornato.
  if (norm(alimento.nome) === 'petto di pollo') {
    alimento = {
      ...alimento,
      sodioMg: 74, potassioMg: 256, fibre: 0, grassiSaturi: 0.3, zuccheri: 0, extraStimati: false,
      extraMancanti: (alimento.extraMancanti || []).filter((k) => !['sodioMg', 'potassioMg', 'fibre', 'grassiSaturi', 'zuccheri'].includes(k)),
      valoriMancanti: (alimento.valoriMancanti || []).filter((k) => !['sodioMg', 'potassioMg', 'fibre', 'grassiSaturi', 'zuccheri'].includes(k)),
    };
  }
  const c = parseFloat(alimento.c) || 0;
  const g = parseFloat(alimento.g) || 0;
  const stimati = stima(alimento);
  // Voci corrette nel ricontrollo 2026-12-23: gli extra verificati
  // sostituiscono anche quelli salvati in vecchi snapshot.
  const rifCorretto = RIFERIMENTI[norm(alimento.nome)];
  const extraForzati = Boolean(rifCorretto && alimento.fonte !== 'CREA'
    && norm(alimento.nome) !== 'petto di pollo' && norm(alimento.nome) !== 'sale');
  if (rifCorretto && alimento.fonte !== 'CREA') {
    const [sodioMg, potassioMg, fibre, grassiSaturi, zuccheri] = rifCorretto;
    alimento = { ...alimento, sodioMg, potassioMg, fibre, grassiSaturi, zuccheri };
  }
  const campi = ['sodioMg', 'potassioMg', 'fibre', 'grassiSaturi', 'zuccheri'];
  const mancanti = campi.filter((k) => alimento[k] === undefined || alimento[k] === null || alimento[k] === '');
  // Snapshot già arricchiti (diario/giornate salvate): conserva la
  // segnalazione dei campi che erano stimati, anche se ora presenti.
  const extraMancanti = [...new Set([...mancanti, ...(alimento.extraMancanti || []),
    ...(extraForzati ? campi : [])])].filter((k) => campi.includes(k));
  const extra = {};
  campi.forEach((k) => { extra[k] = mancanti.includes(k) ? (alimento.extraNonStimare ? null : stimati[k]) : parseFloat(alimento[k]) || 0; });
  if (extra.grassiSaturi !== null) extra.grassiSaturi = Math.min(extra.grassiSaturi, g);
  if (extra.zuccheri !== null) extra.zuccheri = Math.min(extra.zuccheri, c);
  return {
    ...alimento,
    ...extra,
    grassiInsaturi: extra.grassiSaturi === null ? null : Math.max(0, Math.round((g - extra.grassiSaturi) * 10) / 10),
    carboidratiComplessi: extra.zuccheri === null ? null : Math.max(0, Math.round((c - extra.zuccheri) * 10) / 10),
    proteineNobili: proteineNobiliDi(alimento),
    // Stimato anche se un macro CREA era assente in scheda e si è
    // conservato il valore precedente (valoriMancanti).
    extraStimati: (extraMancanti.length > 0 || alimento.extraStimati === true
      || (alimento.valoriMancanti || []).some((k) => ['kcal', 'c', 'p', 'g'].includes(k)))
      && norm(alimento.nome) !== 'sale',
    extraMancanti,
  };
}

// Estrae i valori extra Open Food Facts (per 100g) quando disponibili.
// OFF: sodium_100g e potassium_100g in grammi, salt_100g in grammi.
export function extraDaOpenFoodFacts(nutrimenti) {
  const n = nutrimenti || {};
  const num = (v) => {
    const x = parseFloat(String(v ?? '').replace(',', '.'));
    return Number.isFinite(x) ? x : null;
  };
  const extra = {};
  // Precisione fonte conservata: niente arrotondamento a 1
  // decimale; solo pulizia float nella conversione g -> mg.
  const mg = (grammi) => Math.round(grammi * 1000 * 1000) / 1000;
  const sodioG = num(n.sodium_100g);
  const saleG = num(n.salt_100g);
  if (sodioG !== null) extra.sodioMg = mg(sodioG);
  else if (saleG !== null) extra.sodioMg = mg(saleG / 2.5);
  const potassioG = num(n.potassium_100g);
  if (potassioG !== null) extra.potassioMg = mg(potassioG);
  const fibre = num(n.fiber_100g);
  if (fibre !== null) extra.fibre = fibre;
  const saturi = num(n['saturated-fat_100g']);
  if (saturi !== null) extra.grassiSaturi = saturi;
  const zuccheri = num(n.sugars_100g);
  if (zuccheri !== null) extra.zuccheri = zuccheri;
  const polioli = num(n.polyols_100g);
  if (polioli !== null) extra.polioli = polioli;
  const alcol = num(n.alcohol_100g);
  if (alcol !== null) extra.alcol = alcol;
  return extra;
}

// Totali report da alimenti con grammi. `risolvi(nome)` può restituire
// l'alimento di database aggiornato per vecchi snapshot senza extra.
export function calcolaReport(alimenti, risolvi) {
  const totale = {
    kcal: 0, c: 0, p: 0, g: 0, sodioMg: 0, potassioMg: 0, fibre: 0,
    grassiSaturi: 0, grassiInsaturi: 0, zuccheri: 0, carboidratiComplessi: 0,
    proteineNobili: 0, alimenti: 0, conStime: 0, nomiConStime: [], conCrea: 0,
  };
  (alimenti || []).forEach((voce) => {
    const grammi = parseFloat(String(voce.grammi).replace(',', '.')) || 0;
    if (grammi <= 0) return;
    const base = risolvi ? (risolvi(voce.nome) || voce) : voce;
    // Lo snapshot del diario vince per KCPG; gli extra mancanti si
    // prendono dal database aggiornato o si stimano.
    const unito = { ...base, ...voce };
    ['sodioMg', 'potassioMg', 'fibre', 'grassiSaturi', 'zuccheri', 'proteineNobili'].forEach((k) => {
      if (voce[k] === undefined || voce[k] === null) unito[k] = base[k];
    });
    const a = arricchisciAlimento(unito);
    const f = grammi / 100;
    totale.kcal += Math.max(0, parseFloat(a.kcal) || 0) * f;
    totale.c += Math.max(0, parseFloat(a.c) || 0) * f;
    totale.p += Math.max(0, parseFloat(a.p) || 0) * f;
    totale.g += Math.max(0, parseFloat(a.g) || 0) * f;
    ['sodioMg', 'potassioMg', 'fibre', 'grassiSaturi', 'grassiInsaturi', 'zuccheri', 'carboidratiComplessi', 'proteineNobili']
      .forEach((k) => { totale[k] += Math.max(0, parseFloat(a[k]) || 0) * f; });
    totale.alimenti += 1;
    if (a.fonte === 'CREA') totale.conCrea += 1;
    if (a.extraStimati) { totale.conStime += 1; totale.nomiConStime.push(a.nome); }
  });
  const kcalMacro = totale.c * 4 + totale.p * 4 + totale.g * 9;
  totale.rapportoCarbGrassi = totale.g > 0 ? totale.c / totale.g : null;
  totale.ripartizione = kcalMacro > 0 ? {
    c: (totale.c * 4 / kcalMacro) * 100,
    p: (totale.p * 4 / kcalMacro) * 100,
    g: (totale.g * 9 / kcalMacro) * 100,
  } : { c: 0, p: 0, g: 0 };
  return totale;
}
