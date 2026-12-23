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
  'pasta (cruda)': [6, 223, 3.2, 0.3, 2.7], 'spaghetti (crudi)': [6, 223, 3.2, 0.3, 2.7],
  'riso (crudo)': [5, 115, 1.3, 0.2, 0.1], 'patate': [6, 421, 2.2, 0, 0.8],
  'patate dolci': [55, 337, 3, 0, 4.2], 'petto di pollo': [74, 256, 0, 0.3, 0],
  'tacchino': [70, 300, 0, 0.3, 0], 'petto di tacchino': [70, 300, 0, 0.3, 0],
  'manzo magro': [72, 318, 0, 2.5, 0], 'bresaola': [1600, 350, 0, 0.8, 0],
  'prosciutto cotto': [900, 300, 0, 2, 1], 'prosciutto crudo': [1800, 320, 0, 5, 0.5],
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
  'tofu': [7, 121, 0.3, 0.7, 0.6], 'salsa di soia': [5493, 435, 0.8, 0, 0.4],
  'proteine in polvere': [200, 400, 1, 1.5, 2], 'proteine isolate': [180, 350, 0.5, 0.5, 1],
  'hamburger di manzo': [75, 300, 0, 7, 0],
  // Hamburger di pollo: etichetta italiana rappresentativa crudo
  // (K138 C2,8 P18 G6,1, saturi 2,4, sale 1,4g -> sodio 560mg);
  // potassio stimato, resta segnalato extraStimati.
  'hamburger di pollo': [560, 320, 0, 2.4, 0.9], 'salmone affumicato': [1200, 360, 0, 2.5, 0],
  'olive': [1556, 42, 3.3, 1.4, 0], 'pizza margherita': [600, 250, 2.3, 4.5, 3],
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
  'pancake proteici', 'crema proteica', 'biscotti proteici', 'gelato proteico', 'tofu', 'tempeh',
  'edamame', 'latte di soia', 'gainer'];
const NON_NOBILI = ['latte di mandorla', 'latte di avena', 'latte di riso', 'crema proteica spalmabile'];

function stima(alimento) {
  const nome = norm(alimento.nome);
  const c = parseFloat(alimento.c) || 0;
  const p = parseFloat(alimento.p) || 0;
  const g = parseFloat(alimento.g) || 0;
  const rif = RIFERIMENTI[nome];
  if (rif) {
    const [sodioMg, potassioMg, fibre, grassiSaturi, zuccheri] = rif;
    return { sodioMg, potassioMg, fibre, grassiSaturi, zuccheri };
  }
  const frutta = contiene(nome, ['banana', 'mela', 'pera', 'pesca', 'arancia', 'ananas', 'kiwi', 'fragole',
    'mirtilli', 'uva', 'fichi', 'datteri', 'anguria', 'melone', 'albicocche', 'prugne', 'ciliegie',
    'lamponi', 'more', 'mango', 'castagne', 'uvetta', 'succo', 'smoothie']);
  const verdura = contiene(nome, ['verdure', 'pomodoro', 'insalata', 'lattuga', 'asparagi', 'barbabietola',
    'broccoli', 'carote', 'cavolfiore', 'cetriolo', 'cipolla', 'funghi', 'melanzane', 'peperoni',
    'rucola', 'spinaci', 'zucchine', 'zucca', 'fagiolini', 'carciofi', 'finocchi', 'sedano', 'radicchio',
    'valeriana', 'songino', 'bietole', 'cavolo', 'verza']);
  const legumi = contiene(nome, ['legumi', 'ceci', 'fagioli', 'lenticchie', 'piselli', 'fave', 'hummus', 'edamame']);
  const cereali = contiene(nome, ['pasta', 'riso', 'pane', 'avena', 'farro', 'cous', 'quinoa', 'orzo',
    'polenta', 'gnocchi', 'gallette', 'wasa', 'cracker', 'fette biscottate', 'grissini', 'focaccia',
    'tortilla', 'piadina', 'baguet', 'panino', 'corn', 'fiocchi di mais', 'cereali', 'muesli', 'granola',
    'bulgur', 'miglio', 'noodles', 'crema di riso', 'porridge', 'spaghetti', 'lasagne', 'tortellini', 'ravioli', 'pizza', 'popcorn']);
  const integrale = contiene(nome, ['integrale', 'integrali', 'segale', 'cereali', 'avena', 'farro', 'orzo', 'quinoa']);
  const dolce = contiene(nome, ['marmellata', 'miele', 'zucchero', 'cioccolato', 'nutella', 'crema di nocciole',
    'biscotti', 'cornetto', 'brioche', 'torta', 'crostata', 'gelato', 'sorbetto', 'tiramisu', 'cheesecake',
    'panna cotta', 'budino al cioccolato', 'oreo', 'digestive', 'pan di stelle', 'kinder', 'sciroppo',
    'coca', 'energy', 'te freddo', 'barretta ai cereali']);
  const latticino = contiene(nome, ['latte', 'yogurt', 'skyr', 'kefir', 'mozzarella', 'ricotta', 'formagg',
    'fiocchi di latte', 'burrata', 'stracciatella', 'scamorza', 'provola', 'caciocavallo', 'pecorino',
    'gorgonzola', 'taleggio', 'fontina', 'emmental', 'robiola', 'stracchino', 'crescenza', 'fior di latte', 'panna', 'parmigiano', 'grana']);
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

  let sodioMg = 30;
  if (nome === 'sale') sodioMg = 39300;
  else if (contiene(nome, ['salsa di soia'])) sodioMg = 5500;
  else if (insaccato) sodioMg = 1200;
  else if (contiene(nome, ['parmigiano', 'grana', 'pecorino'])) sodioMg = 1500;
  else if (latticino) sodioMg = g > 15 ? 600 : 60;
  else if (contiene(nome, ['pane', 'pizza', 'focaccia', 'grissini', 'cracker', 'wasa', 'tortilla', 'piadina', 'baguet', 'panino'])) sodioMg = 480;
  else if (contiene(nome, ['ketchup', 'salsa barbecue', 'senape'])) sodioMg = 900;
  else if (contiene(nome, ['tonno', 'sardine', 'sgombro', 'mackerel', 'alici', 'acciughe'])) sodioMg = 350;
  else if (dolce || cereali) sodioMg = 220;
  else if (carnePesce) sodioMg = 75;
  else if (frutta || verdura || legumi) sodioMg = 15;

  let potassioMg = 150;
  if (olioPuro) potassioMg = 10;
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
  if (olioPuro) fibre = 0;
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
  else if (latticino) quotaSaturi = 0.65;
  else if (insaccato || contiene(nome, ['manzo', 'maiale', 'agnello', 'hamburger', 'macinato', 'bistecca', 'salsiccia'])) quotaSaturi = 0.45;
  else if (dolce) quotaSaturi = 0.5;
  else if (carnePesce) quotaSaturi = 0.28;
  else if (olio || fruttaSecca) quotaSaturi = 0.14;
  const grassiSaturi = Math.round(g * quotaSaturi * 10) / 10;

  let quotaZuccheri = 0.05;
  if (dolce) quotaZuccheri = 0.85;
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
  const nome = norm(alimento.nome);
  const p = parseFloat(alimento.p) || 0;
  if (contiene(nome, NON_NOBILI)) return 0;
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
  const campi = ['sodioMg', 'potassioMg', 'fibre', 'grassiSaturi', 'zuccheri'];
  const mancanti = campi.filter((k) => alimento[k] === undefined || alimento[k] === null || alimento[k] === '');
  // Snapshot già arricchiti (diario/giornate salvate): conserva la
  // segnalazione dei campi che erano stimati, anche se ora presenti.
  const extraMancanti = [...new Set([...mancanti, ...(alimento.extraMancanti || [])])]
    .filter((k) => campi.includes(k));
  const extra = {};
  campi.forEach((k) => { extra[k] = mancanti.includes(k) ? stimati[k] : parseFloat(alimento[k]) || 0; });
  extra.grassiSaturi = Math.min(extra.grassiSaturi, g);
  extra.zuccheri = Math.min(extra.zuccheri, c);
  return {
    ...alimento,
    ...extra,
    grassiInsaturi: Math.max(0, Math.round((g - extra.grassiSaturi) * 10) / 10),
    carboidratiComplessi: Math.max(0, Math.round((c - extra.zuccheri) * 10) / 10),
    proteineNobili: alimento.proteineNobili !== undefined && alimento.proteineNobili !== null
      ? parseFloat(alimento.proteineNobili) || 0
      : proteineNobiliDi(alimento),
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
  const sodioG = num(n.sodium_100g);
  const saleG = num(n.salt_100g);
  if (sodioG !== null) extra.sodioMg = Math.round(sodioG * 1000);
  else if (saleG !== null) extra.sodioMg = Math.round((saleG / 2.5) * 1000);
  const potassioG = num(n.potassium_100g);
  if (potassioG !== null) extra.potassioMg = Math.round(potassioG * 1000);
  const fibre = num(n.fiber_100g);
  if (fibre !== null) extra.fibre = Math.round(fibre * 10) / 10;
  const saturi = num(n['saturated-fat_100g']);
  if (saturi !== null) extra.grassiSaturi = Math.round(saturi * 10) / 10;
  const zuccheri = num(n.sugars_100g);
  if (zuccheri !== null) extra.zuccheri = Math.round(zuccheri * 10) / 10;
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
