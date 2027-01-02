// Logica pura del Generatore alimentare: ottimizzazione della
// giornata sui macro target con equilibri di porzione.
// Alimenti fissati: grammatura esatta, mai mossa dal ricalcolo.
// Alimenti non fissati (compreso quello appena sbloccato con
// swipe a destra): grammatura libera, varia nel ricalcolo insieme
// agli altri non fissati per tornare sui macro target.

// Campo grammi in modifica (vuoto o non valido): non è uno zero
// confermato. Finché un campo della giornata è così, AUTOMATICO
// non ricalcola: un FIX svuotato per riscriverlo non deve mai
// diventare 0 g fissato e gli altri alimenti non si muovono.
// Lo zero digitato ("0") è valido e conferma 0 g.
export function grammiInModifica(pasti) {
  return (pasti || []).some((pasto) => (pasto?.alimenti || []).some((alimento) => {
    const grammi = parseFloat(String(alimento?.grammi ?? '').replace(',', '.'));
    return !Number.isFinite(grammi) || grammi < 0;
  }));
}

// Risolve le quantità (in etti) minimizzando lo scarto dai target C/P/G
// con discesa a coordinate: semplice e stabile per pochi alimenti.
function genera(alimenti, target) {
  const n = alimenti.length;
  if (!n) return [];
  let x = alimenti.map(() => 1);
  const errore = (v) => {
    let c = 0, p = 0, g = 0;
    alimenti.forEach((a, i) => { c += a.c * v[i]; p += a.p * v[i]; g += a.g * v[i]; });
    return ((c - target.c) / 10) ** 2 + ((p - target.p) / 10) ** 2 + ((g - target.g) / 5) ** 2;
  };
  let passo = 1;
  for (let iter = 0; iter < 4000 && passo > 0.001; iter++) {
    let migliorato = false;
    for (let i = 0; i < n; i++) {
      for (const d of [passo, -passo]) {
        const prova = [...x];
        prova[i] = Math.max(0, Math.min(6, prova[i] + d));
        if (errore(prova) < errore(x) - 1e-9) { x = prova; migliorato = true; }
      }
    }
    if (!migliorato) passo /= 2;
  }
  return alimenti.map((a, i) => ({ ...a, grammi: x[i] * 100 })).filter((a) => a.grammi > 0);
}


// Parametri ed equilibri di porzione per categoria (regole di
// Vincenzo + alimentazioni di professionisti del settore).
// idealeMin/idealeMax = porzione equilibrata; min/max = limiti
// estremi, superati solo se i macro lo richiedono davvero.
export function limitiAlimento(a) {
  // Categoria da alimentoBase prima che dal nome di marca:
  // gusto/ingrediente nel descrittore (noci nel pesto, cioccolato
  // nella granola) non deve spostare la categoria. Senza base
  // (creati/snapshot vecchi) si usa il nome, poi i macro.
  const nome = String(a.alimentoBase || a.nome || '').toLowerCase();
  const regola = (categoria, min, idealeMin, idealeMax, max) => ({ categoria, min, idealeMin, idealeMax, max, preferito: (idealeMin + idealeMax) / 2 });
  if (a.classeDose === 'DOSE_FIX' && Number(a.doseGrammi) > 0) return regola('integratoreDose', Math.min(1, Number(a.doseGrammi)), Number(a.doseGrammi), Number(a.doseGrammi), Number(a.doseGrammi));
  if (a.integratore && /carboidrati in polvere/.test(nome)) return regola('carboPolvere', 20, 30, 60, 100);
  if (a.integratore && /snack proteico/.test(nome)) return regola('barrette', 25, 40, 60, 120);
  if (a.integratore && /gainer|pasto sostitutivo/.test(nome)) return regola('proteinePolvere', 30, 50, 100, 150);
  if (a.integratore) return regola('integratore', 1, 5, 30, 60);
  // Categorie esplicite per le voci che il riconoscimento per
  // sottostringa sbagliava (ricontrollo 2026-12-23): una sola
  // regola attiva, prima di ogni regex generica.
  const ESPLICITE = {
    'sale': ['sale', 0, 1, 5, 10],
    'caseina in polvere': ['proteinePolvere', 15, 25, 40, 60],
    'gainer': ['proteinePolvere', 30, 50, 100, 150],
    'pancake proteici (mix)': ['proteinePolvere', 30, 40, 80, 120],
    'tonno sott\'olio': ['tonno', 50, 80, 120, 160],
    'panino all\'olio': ['pane', 30, 60, 120, 200],
    'cioccolato al latte': ['cioccolato', 5, 10, 25, 45],
    'salsa di soia': ['condimenti', 3, 5, 15, 30],
    'salsa yogurt': ['condimenti', 10, 20, 50, 80],
    'salsa rosa': ['condimenti', 10, 20, 50, 80],
    'guacamole': ['condimenti', 10, 20, 50, 80],
    'hummus': ['condimenti', 30, 50, 100, 150],
    'panna da cucina': ['condimenti', 10, 20, 50, 80],
    'panna leggera': ['condimenti', 10, 20, 50, 80],
    'panna fresca': ['condimenti', 10, 20, 50, 80],
    'gelato cono': ['dolci', 20, 30, 60, 100],
    'granola': ['carboBase', 25, 40, 120, 220],
    'pandoro': ['dolci', 20, 30, 60, 100],
    'colomba': ['dolci', 20, 30, 60, 100],
    'panettone': ['dolci', 20, 30, 60, 100],
    'sugo di pomodoro': ['condimenti', 30, 50, 100, 150],
    'pasta di legumi': ['carboBase', 25, 40, 100, 180],
    'fiocchi di mais': ['carboBase', 25, 40, 120, 220],
    'mais dolce': ['verdure', 60, 150, 250, 450],
    'fagiolini': ['verdure', 60, 200, 250, 450],
    'fave cotte': ['legumi', 80, 150, 250, 400],
    'edamame': ['legumi', 80, 150, 250, 400],
    'pomodori secchi': ['fruttaEssiccata', 5, 10, 30, 50],
    'datteri': ['fruttaEssiccata', 10, 20, 40, 80],
    'uvetta': ['fruttaEssiccata', 10, 20, 40, 80],
    'prugne secche': ['fruttaEssiccata', 10, 20, 40, 80],
    'albicocche secche': ['fruttaEssiccata', 10, 20, 40, 80],
    'castagne': ['fruttaEssiccata', 50, 80, 120, 200],
    'bevanda alla cola': ['bevande', 100, 200, 330, 500],
    'cola zero': ['bevande', 100, 200, 330, 500],
    'energy drink': ['bevande', 100, 200, 330, 500],
    'tè freddo': ['bevande', 100, 200, 330, 500],
    'succo di frutta': ['bevande', 100, 200, 330, 500],
    'smoothie alla frutta': ['bevande', 100, 200, 330, 500],
    'acqua di cocco': ['bevande', 100, 200, 330, 500],
    'birra': ['bevande', 100, 200, 330, 500],
    'vino rosso': ['bevande', 100, 125, 150, 250],
    'bevanda proteica': ['yogurtGreco', 100, 200, 300, 400],
    'kefir': ['yogurt', 100, 150, 250, 400],
    'barretta proteica': ['barrette', 25, 40, 60, 90],
    'barretta ai cereali': ['barrette', 25, 40, 60, 90],
    'budino al cioccolato': ['dolci', 50, 80, 150, 250],
    'gelato alla crema': ['dolci', 50, 80, 150, 250],
    'gelato al cioccolato': ['dolci', 50, 80, 150, 250],
    'sorbetto': ['dolci', 50, 80, 150, 250],
    'pizza margherita': ['piatti', 100, 150, 300, 450],
    'lasagne': ['piatti', 100, 150, 300, 450],
    'tortellini': ['piatti', 100, 150, 300, 450],
    'ravioli': ['piatti', 100, 150, 300, 450],
    'patatine fritte': ['dolci', 20, 30, 60, 120],
    'popcorn': ['dolci', 20, 30, 50, 100],
    'porridge di avena': ['carboBase', 100, 150, 250, 400],
    'baguette': ['pane', 30, 60, 120, 200],
    'hamburger di manzo': ['proteina', 70, 120, 200, 320],
    'cotoletta di pollo': ['proteina', 70, 120, 200, 320],
    'nuggets di pollo': ['proteina', 70, 120, 200, 320],
    'polpette di manzo': ['proteina', 70, 120, 200, 320],
    'polpette di pollo': ['proteina', 70, 120, 200, 320],
    'coscia di pollo': ['proteina', 70, 120, 200, 320],
    'ali di pollo': ['proteina', 70, 120, 200, 320],
    'macinato magro': ['proteina', 70, 120, 200, 320],
    'macinato misto': ['proteina', 70, 120, 200, 320],
    'vongole': ['proteinaNobile', 70, 120, 260, 400],
    'trota': ['proteinaNobile', 70, 120, 260, 400],
    'branzino': ['proteinaNobile', 70, 120, 260, 400],
    'spigola': ['proteinaNobile', 70, 120, 260, 400],
    'nasello': ['proteinaNobile', 70, 120, 260, 400],
    'platessa': ['proteinaNobile', 70, 120, 260, 400],
    'sogliola': ['proteinaNobile', 70, 120, 260, 400],
    'seppie': ['proteinaNobile', 70, 120, 260, 400],
    'totani': ['proteinaNobile', 70, 120, 260, 400],
    'mackerel': ['tonno', 50, 80, 160, 250],
    'filetti di pesce azzurro': ['tonno', 50, 80, 160, 250],
    'alici': ['proteina', 70, 120, 200, 320],
    'acciughe': ['proteina', 70, 120, 200, 320],
    'robiola': ['formaggi', 20, 30, 60, 100],
    'stracchino': ['formaggi', 20, 30, 60, 100],
    'crescenza': ['formaggi', 20, 30, 60, 100],
    'emmental': ['formaggi', 20, 30, 60, 100],
  };
  if (ESPLICITE[nome]) return regola(...ESPLICITE[nome]);
  if (/cheeseburger|hamburger completo|tortellini|pizza margherita|pizza surgelata|calzone|lasagne|cannelloni|ravioli|minestrone|zuppa pronta|risotto pronto|crocchette|cordon bleu|sofficini|arancini|burger vegetale|cotoletta vegetale|falafel/.test(nome)) return regola('piatti', 100, 150, 300, 450);
  if (/cola zero|coca-cola zero|pepsi|red bull|monster|estathé|powerade|gatorade|bevanda sportiva|bevanda alla cola|aranciata|limonata|chinotto|acqua tonica|energy drink|tè freddo|succo di|nettare di|birra|vino bianco|yogurt da bere|latte al cacao/.test(nome)) return regola('bevande', 100, 200, 330, 500);
  if (/^olio /.test(nome)) return regola('olio', 3, 5, 15, 60);
  if (/burro di|crema di nocciole|crema di arachidi|crema di pistacchio|tahina|nutella|crema proteica|crema spalmabile/.test(nome)) return regola('creme', 5, 10, 30, 50);
  if (/yogurt greco|skyr|yogurt proteico|milk pro|high protein|hipro|ehrmann|dessert proteico|quark/.test(nome)) return regola('yogurtGreco', 80, 150, 300, 400);
  if (/yogurt/.test(nome)) return regola('yogurt', 60, 120, 150, 250);
  if (/proteine in polvere|proteine isolate|proteine vegane|whey|caseina|collagene|maltodestrine|gel energetico/.test(nome)) return regola('proteinePolvere', 15, 25, 40, 60);
  if (/uova|uovo|frittata/.test(nome)) return regola('uova', 40, 50, 105, 180);
  if (/albume/.test(nome)) return regola('albumi', 80, 150, 300, 400);
  if (/noci|mandorle|nocciole|anacardi|arachidi|pistacchi|frutta secca|semi di/.test(nome)) return regola('fruttaSecca', 5, 10, 25, 40);
  if (/avocado/.test(nome)) return regola('avocado', 30, 50, 100, 150);
  if (/miele|marmellata|sciroppo|zucchero/.test(nome)) return regola('dolcificanti', 5, 10, 30, 50);
  if (/cioccolato/.test(nome)) return regola('cioccolato', 5, 10, 25, 45);
  if (/budino|gelato|biscotti proteici/.test(nome)) return regola('dolciProteici', 50, 100, 200, 300);
  if (/cornetto|brioche|torta|crostata|biscotti|digestive|oreo|pan di stelle|kinder|kitkat|snickers|mars|twix|bounty|taralli|patatine in busta|tiramisù|cheesecake|panna cotta|wafer|plumcake|muffin|merendina|caramelle|barretta al cioccolato|barretta energetica|barretta proteica|barretta ai cereali|tortilla chips|pretzel|gelato alla vaniglia|gelato al pistacchio/.test(nome)) return regola('dolci', 20, 30, 60, 100);
  if (/fiocchi di latte|ricotta|cottage/.test(nome)) return regola('fiocchiRicotta', 60, 100, 200, 300);
  if (/formagg|mozzarella|parmigiano|grana|pecorino|gorgonzola|taleggio|fontina|burrata|stracciatella|scamorza|provola|caciocavallo|fior di latte|spalmabile|robiola|stracchino|crescenza|emmental|philadelphia|galbani|mascarpone|feta/.test(nome)) return regola('formaggi', 20, 30, 60, 100);
  if (/latte/.test(nome)) return regola('latte', 100, 200, 300, 500);
  if (/tonno|sardine|sgombro|surimi/.test(nome)) return regola('tonno', 50, 80, 160, 250);
  if (/prosciutto|bresaola|fesa|speck|salame|mortadella|pancetta|salsiccia|wurstel|guanciale|coppa|soppressata|nduja/.test(nome)) return regola('salumi', 30, 50, 100, 180);
  if (/legumi|ceci|fagioli|lenticchie|piselli|soia|tofu|tempeh/.test(nome)) return regola('legumi', 80, 150, 250, 400);
  if (/patate|gnocchi|patatine prefritte|mccain/.test(nome)) return regola('patate', 100, 200, 400, 600);
  if (/pane|pan bauletto|piadina|tortilla|focaccia|grissini|cracker|wasa|fette biscottate|gallette|panino per|pangrattato|pasta sfoglia/.test(nome)) return regola('pane', 30, 60, 120, 200);
  if (/riso|pasta|spaghetti|penne|avena|cous|quinoa|farro|orzo|polenta|cereali|muesli|crema di riso|farina|semola|bulgur|miglio|noodles|corn flakes|special k|weetabix|formelle|quaker|amido di mais|cacao amaro/.test(nome)) return regola('carboBase', 25, 40, 120, 220);
  if (/pollo|tacchino|manzo magro|manzo|vitello|coniglio|cavallo|merluzzo|orata|pesce azzurro|carne bianca magra|carne magra/.test(nome)) return regola('proteinaNobile', 70, 120, 260, 400);
  if (/maiale|agnello|salmone|gamberi|polpo|calamari|cozze|pesce|hamburger|cotoletta|nuggets|bastoncini|kebab|carne|seitan/.test(nome)) return regola('proteina', 70, 120, 200, 320);
  if (/mais dolce|verdure|broccoli|spinaci|insalata|lattuga|pomodoro|carote|cavolfiore|zucchine|melanzane|peperoni|cetriolo|cipolla|funghi|asparagi|rucola|zucca|barbabietola|carciofi|finocchi|sedano|radicchio|valeriana|songino|bietole|cavolo|verza|aglio|porro/.test(nome)) return regola('verdure', 60, 200, 250, 450);
  if (/banana|mela|pera|arancia|ananas|fragole|mirtilli|kiwi|pesca|uva|fichi|frutta|anguria|melone|albicocche|prugne|ciliegie|lamponi|more|mango|limone|pompelmo|mandarino|clementine|cachi|melograno|papaya|cocco fresco/.test(nome)) return regola('frutta', 60, 150, 200, 350);
  if (/maionese|mayo|pesto|salsa|sugo|ketchup|senape|burro|olive|capperi|passata|polpa di pomodoro|concentrato|ragù|aceto|glassa|margarina|cetriolini|panna da cucina|panna leggera|hummus/.test(nome)) return regola('condimenti', 5, 10, 30, 80);
  // Alimenti creati dal cliente: categoria dedotta dai macro.
  if (a.p >= 18 && a.c <= 6) return regola('proteina', 70, 120, 220, 350);
  if (a.c >= 40 && a.kcal >= 250) return regola('carboBase', 25, 40, 120, 220);
  if (a.g >= 35) return regola('fruttaSecca', 5, 10, 25, 40);
  if (a.kcal <= 70) return regola('verdure', 60, 150, 250, 450);
  return regola('altro', 20, 50, 150, 500);
}

// Regola unica Generatore (2027-01-02): FIX intoccabili, poi
// C/P/G con priorità assoluta sulle kcal, poi equilibrio.
// Le kcal non entrano nell'obiettivo: sono una conseguenza delle
// macro raggiunte e restano visibili come scarto. Entro la banda
// C/P ±1 g e G ±0,5 g decide l'equilibrio (porzioni ideali,
// quote pasto, ripartizione proporzionale); fuori banda vince
// sempre la riduzione dello scarto macro, qualunque sia il
// costo di equilibrio. I limiti si rompono solo con le leve
// adatte al macro mancante, allargate insieme in proporzione
// alla loro
// porzione ideale: carboidrati da fonti complesse, proteine da
// fonti nobili (se mancano proteine salgono quelle, mai
// compensazione con altri alimenti), grassi principalmente
// dall'olio: è l'olio che sale/scende per il G esatto, tenendo
// conto dei grassi già presenti nella fonte proteica scelta
// (più è grassa, meno olio serve; più è magra, più olio sale).
// Avocado e altre fonti grasse restano alla porzione ideale se
// c'è olio libero e diventano leva solo senza olio. Verdure e
// frutta sono supporto (mai la strategia per i carboidrati).
// Nessuna leva adatta ha un tetto rigido, né per occorrenza né
// giornaliero: pane, carbo complessi, proteine nobili, albumi,
// yogurt greco, legumi, patate, olio e avocado salgono oltre i
// vecchi limiti quanto serve a raggiungere le macro, anche se
// sono l'unica fonte del pasto o della giornata; con più fonti
// l'allargamento resta ripartito in proporzione. Tetti rigidi
// solo per supporto (verdure/frutta) e categorie protette.
const LEVE_MACRO = {
  c: ['carboBase', 'patate', 'pane', 'legumi'],
  p: ['proteinaNobile', 'albumi', 'yogurtGreco'],
  g: ['olio', 'avocado'],
};
const CATEGORIE_LEVA = [...LEVE_MACRO.c, ...LEVE_MACRO.p, ...LEVE_MACRO.g];
const CATEGORIE_SUPPORTO = ['verdure', 'frutta'];
const CATEGORIE_PROTETTE = [
  'sale', 'integratore', 'integratoreDose', 'proteinePolvere',
  'carboPolvere', 'barrette', 'dolcificanti', 'cioccolato',
  'dolci', 'dolciProteici', 'formaggi', 'salumi', 'fruttaSecca',
  'creme', 'condimenti', 'tonno', 'bevande', 'uova',
];
// Tetto per singola occorrenza: le leve adatte non ne hanno
// (Infinity), così nessun limite impedisce di raggiungere le
// macro. Supporto cappellato: verdure mai oltre 300 g a pasto,
// frutta 240 g. Le altre categorie restano al limite normale.
export function tettoOccorrenzaAlimento(a) {
  const limiti = limitiAlimento(a);
  if (CATEGORIE_LEVA.includes(limiti.categoria)) return Infinity;
  if (limiti.categoria === 'verdure') return Math.min(limiti.max, 300);
  if (limiti.categoria === 'frutta') return Math.min(limiti.max, 240);
  return limiti.max;
}
// Tetto aggregato giornaliero: solo per supporto e categorie
// non leva (niente verdure 300+300+300). Le leve adatte non
// hanno tetto giornaliero: salgono in proporzione quanto serve
// alle macro. Verdure e frutta scalano col numero di
// occorrenze, con un massimo giornaliero.
const TETTI_GIORNALIERI = {
  proteina: 700,
  fiocchiRicotta: 500,
  yogurt: 500,
  latte: 800,
  uova: 360,
  formaggi: 180,
  salumi: 240,
  fruttaSecca: 70,
  creme: 80,
  dolcificanti: 80,
  cioccolato: 70,
  dolci: 180,
  dolciProteici: 400,
  barrette: 120,
  tonno: 320,
  proteinePolvere: 90,
  carboPolvere: 120,
  integratore: 90,
  condimenti: 160,
  bevande: 1000,
  piatti: 900,
  fruttaEssiccata: 120,
  sale: 10,
  altro: 1000,
};
export function tettoGiornalieroCategoria(categoria, occorrenze = 1) {
  if (CATEGORIE_LEVA.includes(categoria)) return Infinity;
  if (categoria === 'verdure') return Math.min(750, 300 * Math.max(1, occorrenze));
  if (categoria === 'frutta') return Math.min(480, 240 * Math.max(1, occorrenze));
  return TETTI_GIORNALIERI[categoria] ?? Infinity;
}

// Ottimizza tutta la giornata insieme: prima i macro target, poi
// l'equilibrio tra pasti. Tutti gli alimenti scelti restano presenti.
// Quote pasto dell'equilibrio giornaliero: lo SPUNTINO EXTRA
// (con i suoi + progressivi) ha la stessa quota dello Spuntino,
// non la quota generica dei pasti sconosciuti.
export function quotaPastoGeneratore(pasto) {
  const quote = { Colazione: 0.25, Spuntino: 0.10, Pranzo: 0.325, Cena: 0.325 };
  const nome = String(pasto || '').trim().replace(/\s+/g, ' ');
  if (/^spuntino extra(?:\s*\+*)?$/i.test(nome)) return quote.Spuntino;
  const titolo = nome.charAt(0).toUpperCase() + nome.slice(1).toLowerCase();
  return quote[nome] ?? quote[titolo] ?? 0.05;
}

export function generaGiornataConAvvisi(perPasto, target) {
  // Fissato = grammatura esatta inserita (anche 0g o decimale, mai
  // arrotondata né alzata a 1g): il valore fissato è un numero,
  // 0 compreso. Non fissato — compreso l'alimento appena
  // sbloccato — = null: la sua grammatura precedente non fa da
  // ancora e varia liberamente nel ricalcolo. Perciò ogni controllo
  // sul fissaggio è `!== null`, mai di verità (0 è falsy).
  const grammiEsatti = (a) => {
    const fissati = parseFloat(a.grammiFissati);
    if (Number.isFinite(fissati) && fissati >= 0) return fissati;
    const attuali = parseFloat(a.grammi);
    return Number.isFinite(attuali) && attuali >= 0 ? attuali : 0;
  };
  const voci = Object.entries(perPasto).flatMap(([pasto, alimenti]) => (alimenti || []).map((a) => ({
    ...a,
    pasto,
    limiti: limitiAlimento(a),
    tetto: tettoOccorrenzaAlimento(a),
    fissato: a.fissato ? grammiEsatti(a) : null,
  })));
  if (!voci.length) return { alimenti: [], avvisi: [] };
  const pastiPresenti = [...new Set(voci.map((v) => v.pasto))];
  // Grassi: leva principale l'olio. Se c'è olio libero, avocado
  // e le altre fonti grasse sono secondarie (porzione ideale);
  // senza olio libero l'avocado torna leva dei grassi.
  const olioLiberoPresente = voci.some((v) => v.fissato === null && v.limiti.categoria === 'olio');
  const CATEGORIE_GRASSE_SECONDARIE = ['avocado', 'formaggi', 'salumi', 'fruttaSecca', 'creme', 'cioccolato', 'uova', 'tonno', 'condimenti'];
  const categorieLevaEffettive = (macro) => (macro === 'g' && olioLiberoPresente ? ['olio'] : LEVE_MACRO[macro]);
  const quotaPasto = quotaPastoGeneratore;
  const sommaQuote = pastiPresenti.reduce((t, pasto) => t + quotaPasto(pasto), 0) || 1;
  const energiaTarget = 4 * target.c + 4 * target.p + 9 * target.g;

  // Tetti aggregati effettivi: se i FIX di una categoria già
  // superano il tetto giornaliero, i liberi restano almeno al
  // loro minimo ma non possono più crescere oltre.
  const tettiAggregati = {};
  [...new Set(voci.map((v) => v.limiti.categoria))].forEach((categoria) => {
    const dellaCategoria = voci.filter((v) => v.limiti.categoria === categoria);
    const base = tettoGiornalieroCategoria(categoria, dellaCategoria.length);
    if (!Number.isFinite(base)) { tettiAggregati[categoria] = Infinity; return; }
    const fissati = dellaCategoria.reduce((t, v) => t + (v.fissato ?? 0), 0);
    const minimiLiberi = dellaCategoria.reduce((t, v) => t + (v.fissato === null ? v.limiti.min : 0), 0);
    tettiAggregati[categoria] = Math.max(base, fissati + minimiLiberi);
  });
  const aggregatiValidi = (grammi) => {
    const somme = {};
    voci.forEach((v, i) => { somme[v.limiti.categoria] = (somme[v.limiti.categoria] || 0) + grammi[i]; });
    return Object.entries(somme).every(([categoria, somma]) => somma <= tettiAggregati[categoria] + 1e-9);
  };
  // Riporta una partenza dentro i tetti aggregati riducendo i
  // liberi della categoria in proporzione allo spazio sopra il
  // minimo: nessuna occorrenza viene schiacciata da sola.
  const riparaAggregati = (grammi) => {
    const x = [...grammi];
    Object.keys(tettiAggregati).forEach((categoria) => {
      const tetto = tettiAggregati[categoria];
      if (!Number.isFinite(tetto)) return;
      const indici = voci.map((v, i) => (v.limiti.categoria === categoria ? i : -1)).filter((i) => i >= 0);
      let eccesso = indici.reduce((t, i) => t + x[i], 0) - tetto;
      if (eccesso <= 0) return;
      const liberi = indici.filter((i) => voci[i].fissato === null && x[i] > voci[i].limiti.min);
      const spazio = liberi.reduce((t, i) => t + (x[i] - voci[i].limiti.min), 0);
      if (spazio <= 0) return;
      liberi.forEach((i) => {
        const taglio = Math.min(x[i] - voci[i].limiti.min, eccesso * (x[i] - voci[i].limiti.min) / spazio);
        x[i] -= taglio;
      });
      eccesso = indici.reduce((t, i) => t + x[i], 0) - tetto;
      // Residuo da arrotondamento: toglilo dal libero più grande.
      if (eccesso > 0 && liberi.length) {
        const i = liberi.reduce((m, j) => (x[j] > x[m] ? j : m), liberi[0]);
        x[i] = Math.max(voci[i].limiti.min, x[i] - eccesso);
      }
    });
    return x;
  };

  const totaliDi = (grammi) => {
    const totali = { kcal: 0, c: 0, p: 0, g: 0 };
    voci.forEach((v, i) => {
      totali.kcal += v.kcal * grammi[i] / 100;
      totali.c += v.c * grammi[i] / 100;
      totali.p += v.p * grammi[i] / 100;
      totali.g += v.g * grammi[i] / 100;
    });
    return totali;
  };
  // Priorità lessicografica: [scarto macro fuori banda,
  // equilibrio, scarto macro esatto]. Le kcal non compaiono.
  const punteggio = (grammi) => {
    const t = totaliDi(grammi);
    const dc = t.c - target.c;
    const dp = t.p - target.p;
    const dg = t.g - target.g;
    const fuoriBanda = (Math.max(0, Math.abs(dc) - 1) / 2) ** 2
      + (Math.max(0, Math.abs(dp) - 1) / 2) ** 2
      + Math.max(0, Math.abs(dg) - 0.5) ** 2;
    const esatto = (dc / 2) ** 2 + (dp / 2) ** 2 + (dg / 1.5) ** 2;

    let equilibrio = 0;
    // Quote pasto sull'energia da macro (4/4/9), non sulle kcal
    // dichiarate: così una kcal incoerente non sposta i pasti.
    const energiaPasto = {};
    voci.forEach((v, i) => {
      energiaPasto[v.pasto] = (energiaPasto[v.pasto] || 0)
        + (4 * v.c + 4 * v.p + 9 * v.g) * grammi[i] / 100;
    });
    if (energiaTarget > 0) {
      pastiPresenti.forEach((pasto) => {
        const quota = quotaPasto(pasto) / sommaQuote;
        equilibrio += 12 * ((energiaPasto[pasto] - energiaTarget * quota) / energiaTarget) ** 2;
      });
    }
    voci.forEach((v, i) => {
      if (v.fissato !== null) return;
      const { categoria, idealeMin, idealeMax, max } = v.limiti;
      const eLeva = CATEGORIE_LEVA.includes(categoria);
      const eSupporto = CATEGORIE_SUPPORTO.includes(categoria);
      const eProtetta = CATEGORIE_PROTETTE.includes(categoria);
      // Scostamento relativo dalla porzione ideale: la stessa
      // percentuale sopra l'ideale costa uguale su ogni leva,
      // quindi l'allargamento si ripartisce in proporzione
      // invece di scaricarsi su un solo alimento.
      if (grammi[i] < idealeMin) {
        const fattore = eLeva ? 1.2 : eSupporto ? 3 : eProtetta ? 4 : 2.5;
        equilibrio += fattore * ((idealeMin - grammi[i]) / idealeMin) ** 2;
      }
      if (grammi[i] > idealeMax) {
        const fattore = eLeva ? 2.2 : eSupporto ? 14 : eProtetta ? 30 : 6;
        equilibrio += fattore * ((grammi[i] - idealeMax) / idealeMax) ** 2;
      }
      // Oltre il limite normale: costo crescente, solo quanto
      // basta per raggiungere le macro.
      if (grammi[i] > max) {
        equilibrio += 0.8 * (grammi[i] - max) / max + 5 * ((grammi[i] - max) / max) ** 2;
      }
    });
    // Dispersione dentro ogni gruppo di leve: i rapporti alla
    // porzione ideale devono restare vicini tra loro (proteine
    // nobili che salgono insieme, carbo complessi insieme,
    // grassi ripartiti), mai una fonte al tetto e l'altra ferma.
    Object.keys(LEVE_MACRO).forEach((macro) => {
      const categorie = categorieLevaEffettive(macro);
      const rapporti = voci
        .map((v, i) => (categorie.includes(v.limiti.categoria) && v.fissato === null
          ? grammi[i] / v.limiti.idealeMax
          : null))
        .filter((r) => r !== null);
      for (let x = 0; x < rapporti.length; x++) {
        for (let y = x + 1; y < rapporti.length; y++) {
          equilibrio += 10 * (rapporti[x] - rapporti[y]) ** 2;
        }
      }
    });
    // Stessa categoria in pasti diversi: porzioni eque.
    const categorieEque = ['olio', 'carboBase', 'proteina', 'proteinaNobile', 'verdure', 'frutta', 'patate', 'pane'];
    categorieEque.forEach((categoria) => {
      const indici = voci.map((v, i) => (v.limiti.categoria === categoria && v.fissato === null ? i : -1)).filter((i) => i >= 0);
      for (let x = 0; x < indici.length; x++) {
        for (let y = x + 1; y < indici.length; y++) {
          if (voci[indici[x]].pasto !== voci[indici[y]].pasto) {
            equilibrio += 2 * ((grammi[indici[x]] - grammi[indici[y]]) / voci[indici[x]].limiti.idealeMax) ** 2;
          }
        }
      }
    });
    // Avvicinamento al tetto aggregato: costo crescente.
    const somme = {};
    voci.forEach((v, i) => { somme[v.limiti.categoria] = (somme[v.limiti.categoria] || 0) + grammi[i]; });
    Object.entries(somme).forEach(([categoria, somma]) => {
      const tetto = tettiAggregati[categoria];
      if (Number.isFinite(tetto) && tetto > 0 && somma > tetto * 0.8) {
        equilibrio += 1.5 * (somma / tetto - 0.8) ** 2;
      }
    });
    return [fuoriBanda, equilibrio, esatto];
  };
  const miglioreDi = (a, b) => {
    for (let k = 0; k < a.length; k++) {
      if (a[k] < b[k] - 1e-9) return true;
      if (a[k] > b[k] + 1e-9) return false;
    }
    return false;
  };

  // Ottimizzazione con tetti per occorrenza dati (cappelli[i]):
  // nella prova piena sono i tetti di leva/supporto, nella
  // prova bilanciata i cappelli ridotti delle non-leve.
  const ottimizza = (inizio, cappelli, passoIniziale, passoMinimo, interi = false) => {
    const limita = (g, i) => {
      const limitato = Math.max(voci[i].limiti.min, Math.min(cappelli[i], g));
      return interi ? Math.round(limitato) : limitato;
    };
    let x = riparaAggregati(inizio.map((g, i) => voci[i].fissato ?? limita(g, i)));
    if (interi) x = x.map((g, i) => voci[i].fissato ?? Math.round(g));
    let punteggioX = punteggio(x);
    const provaMossa = (prova) => {
      if (!aggregatiValidi(prova)) return false;
      const punteggioProva = punteggio(prova);
      if (!miglioreDi(punteggioProva, punteggioX)) return false;
      x = prova;
      punteggioX = punteggioProva;
      return true;
    };
    let passo = passoIniziale;
    while (passo >= passoMinimo) {
      let migliorato = false;
      for (let i = 0; i < voci.length; i++) {
        if (voci[i].fissato !== null) continue;
        for (const d of [passo, -passo]) {
          const prova = [...x];
          prova[i] = limita(prova[i] + d, i);
          if (prova[i] !== x[i] && provaMossa(prova)) migliorato = true;
        }
      }
      if (!migliorato) {
        // Mosse accoppiate tra due liberi (uno sale, l'altro
        // scende): esce dai minimi locali senza muovere i FIX.
        coppie: for (let i = 0; i < voci.length; i++) {
          if (voci[i].fissato !== null) continue;
          for (let j = i + 1; j < voci.length; j++) {
            if (voci[j].fissato !== null) continue;
            for (const d of [passo, -passo]) {
              const prova = [...x];
              prova[i] = limita(prova[i] + d, i);
              prova[j] = limita(prova[j] - d, j);
              if (prova[i] === x[i] || prova[j] === x[j]) continue;
              if (provaMossa(prova)) { migliorato = true; break coppie; }
            }
          }
        }
      }
      if (!migliorato) {
        // Scambio proporzionale tra due leve dello stesso macro:
        // una scende e l'altra sale a parità di macro (delta
        // scalato sulla densità), così le fonti si riequilibrano
        // senza rompere la banda C/P/G.
        scambi: for (const macro of Object.keys(LEVE_MACRO)) {
          const categorie = categorieLevaEffettive(macro);
          const indici = voci
            .map((v, i) => (v.fissato === null && categorie.includes(v.limiti.categoria) ? i : -1))
            .filter((i) => i >= 0);
          for (let a = 0; a < indici.length; a++) {
            for (let b = 0; b < indici.length; b++) {
              if (a === b) continue;
              const i = indici[a];
              const j = indici[b];
              if (!(voci[j][macro] > 0)) continue;
              const deltaI = interi
                ? Math.max(1, Math.round(passo * voci[i].limiti.idealeMax / 200))
                : passo * voci[i].limiti.idealeMax / 200;
              const deltaJ = deltaI * voci[i][macro] / voci[j][macro];
              const prova = [...x];
              prova[i] = limita(prova[i] - deltaI, i);
              prova[j] = limita(prova[j] + (interi ? Math.round(deltaJ) : deltaJ), j);
              if (prova[i] === x[i] || prova[j] === x[j]) continue;
              if (provaMossa(prova)) { migliorato = true; break scambi; }
            }
          }
        }
      }
      if (!migliorato) {
        // Mossa proporzionale di gruppo: tutte le leve dello
        // stesso macro salgono o scendono insieme, ciascuna in
        // proporzione alla propria porzione ideale.
        for (const macro of Object.keys(LEVE_MACRO)) {
          const categorie = categorieLevaEffettive(macro);
          for (const segno of [1, -1]) {
            const prova = [...x];
            let mosso = false;
            voci.forEach((v, i) => {
              if (v.fissato !== null || !categorie.includes(v.limiti.categoria)) return;
              const delta = interi
                ? Math.max(1, Math.round(passo * v.limiti.idealeMax / 200))
                : passo * v.limiti.idealeMax / 200;
              prova[i] = limita(prova[i] + segno * delta, i);
              if (prova[i] !== x[i]) mosso = true;
            });
            if (mosso && provaMossa(prova)) migliorato = true;
          }
        }
      }
      if (!migliorato) passo /= 2;
    }
    return x;
  };

  const partenzaPasti = voci.map((v) => {
    const quota = quotaPasto(v.pasto) / sommaQuote;
    const generati = genera(perPasto[v.pasto], { c: target.c * quota, p: target.p * quota, g: target.g * quota });
    const trovato = generati.find((g) => g.nome === v.nome);
    return v.fissato ?? (trovato ? trovato.grammi : v.limiti.preferito);
  });
  // Partenza proporzionale: ogni gruppo di leve parte allo
  // stesso rapporto alla porzione ideale, stimato dal target
  // al netto del contributo di supporto/protette/FIX. Le fonti
  // nascono già ripartite e l'ottimizzazione rifinisce.
  const partenzaProporzionale = (() => {
    const fattori = {};
    Object.keys(LEVE_MACRO).forEach((macro) => {
      const categorie = categorieLevaEffettive(macro);
      let capacitaLeve = 0;
      let contributoAltri = 0;
      voci.forEach((v) => {
        if (v.fissato !== null) contributoAltri += v[macro] * v.fissato / 100;
        else if (categorie.includes(v.limiti.categoria)) capacitaLeve += v[macro] * v.limiti.idealeMax / 100;
        else contributoAltri += v[macro] * v.limiti.preferito / 100;
      });
      fattori[macro] = capacitaLeve > 0
        ? Math.max(0.3, Math.min(3, (target[macro] - contributoAltri) / capacitaLeve))
        : 1;
    });
    return voci.map((v) => {
      if (v.fissato !== null) return v.fissato;
      const macro = Object.keys(LEVE_MACRO).find((m) => categorieLevaEffettive(m).includes(v.limiti.categoria));
      return macro ? v.limiti.idealeMax * fattori[macro] : v.limiti.preferito;
    });
  })();
  const partenze = [
    partenzaProporzionale,
    partenzaPasti,
    voci.map((v) => v.fissato ?? (Number.isFinite(parseFloat(v.grammi)) ? parseFloat(v.grammi) : v.limiti.preferito)),
    voci.map((v) => v.limiti.preferito),
    voci.map((v) => v.limiti.idealeMax),
    voci.map((v) => v.limiti.min),
    // Leve già allargate in proporzione: partenza per i target
    // estremi, così l'ottimizzazione non deve salire un grammo
    // alla volta da un solo alimento.
    voci.map((v) => (CATEGORIE_LEVA.includes(v.limiti.categoria)
      ? Math.min(v.tetto, v.limiti.idealeMax * 1.8)
      : v.limiti.preferito)),
  ];
  const risolvi = (cappelli) => {
    let migliore = null;
    let punteggioMigliore = null;
    partenze.forEach((partenza) => {
      const x = ottimizza(partenza, cappelli, 80, 1);
      const p = punteggio(x);
      if (!migliore || miglioreDi(p, punteggioMigliore)) { migliore = x; punteggioMigliore = p; }
    });
    // Precisione chirurgica senza virgola: grammature libere a
    // grammi interi uno a uno, mai arrotondate a 5 g. I fissati
    // restano esattamente come inseriti, decimali compresi.
    const interi = migliore.map((g, i) => voci[i].fissato ?? Math.max(
      voci[i].limiti.min,
      Math.min(cappelli[i], Math.round(g)),
    ));
    return ottimizza(interi, cappelli, 8, 1, true);
  };

  const cappelliPieni = voci.map((v) => (olioLiberoPresente && CATEGORIE_GRASSE_SECONDARIE.includes(v.limiti.categoria)
    ? Math.min(v.tetto, v.limiti.idealeMax)
    : v.tetto));
  let grammi = risolvi(cappelliPieni);
  let totali = totaliDi(grammi);
  const corti = {
    c: target.c - totali.c > 12,
    p: target.p - totali.p > 12,
    g: target.g - totali.g > 6,
  };
  if (corti.c || corti.p || corti.g) {
    // Macro irraggiungibile senza sbilanciare: si riprova
    // cappellando supporto e protette alla porzione ideale e
    // lasciando allargabili solo le leve del macro corto.
    // Niente compensazioni improprie: se mancano proteine le
    // fonti di carboidrati restano alla porzione ideale (non
    // salgono per le loro proteine), se mancano carboidrati
    // verdure/frutta/yogurt non diventano la strategia. Le
    // fonti nobili restano quanto serviva a tenere le
    // proteine già raggiunte; lo yogurt resta alla porzione
    // ideale se ci sono altre fonti nobili, altrimenti quanto
    // serviva alle proteine. Si ferma bilanciato e l'avviso
    // dice quale fonte aggiungere.
    const grammiPrimaProva = grammi;
    const altraFonteNobile = voci.some((v) => v.fissato === null
      && (v.limiti.categoria === 'proteinaNobile' || v.limiti.categoria === 'albumi'));
    const cappelliBilanciati = voci.map((v, i) => {
      const { categoria, idealeMax } = v.limiti;
      const levaCorta = (corti.c && LEVE_MACRO.c.includes(categoria))
        || (corti.p && LEVE_MACRO.p.includes(categoria))
        || (corti.g && categorieLevaEffettive('g').includes(categoria));
      if (levaCorta) return v.tetto;
      if (CATEGORIE_SUPPORTO.includes(categoria) || CATEGORIE_PROTETTE.includes(categoria)) {
        return Math.min(v.tetto, idealeMax);
      }
      if (categoria === 'yogurtGreco') {
        return altraFonteNobile
          ? Math.min(v.tetto, idealeMax)
          : Math.min(v.tetto, Math.max(idealeMax, grammiPrimaProva[i]));
      }
      if (LEVE_MACRO.p.includes(categoria)) {
        // Fonti nobili: mai tagliate sotto quanto serviva alle
        // proteine, mai usate per compensare altri macro.
        return Math.min(v.tetto, Math.max(idealeMax, grammiPrimaProva[i]));
      }
      if (LEVE_MACRO.c.includes(categoria)) {
        // Fonti complesse: porzione ideale se mancano proteine
        // (niente compensazione), altrimenti quanto serviva ai
        // carboidrati già raggiunti.
        return corti.p
          ? Math.min(v.tetto, idealeMax)
          : Math.min(v.tetto, Math.max(idealeMax, grammiPrimaProva[i]));
      }
      if (categoria === 'olio') return v.tetto;
      if (categoria === 'avocado') return olioLiberoPresente ? Math.min(v.tetto, idealeMax) : v.tetto;
      return v.tetto;
    });
    grammi = risolvi(cappelliBilanciati);
    totali = totaliDi(grammi);
  }

  // Rifinitura grassi con l'olio: sale/scende a grammi interi,
  // ripartito in proporzione tra le occorrenze libere, per il
  // G esatto. I grassi già presenti negli altri alimenti (fonte
  // proteica più o meno grassa compresa) sono nel totale: l'olio
  // copre solo la differenza, in più o in meno. C/P invariati
  // (olio C0 P0), FIX mai toccati.
  if (olioLiberoPresente) {
    const indiciOlio = voci.map((v, i) => (v.fissato === null && v.limiti.categoria === 'olio' ? i : -1)).filter((i) => i >= 0);
    const densita = indiciOlio.reduce((t, i) => t + voci[i].g, 0) / indiciOlio.length / 100;
    if (densita > 0) {
      let deltaTotale = Math.round((target.g - totali.g) / densita);
      const ordine = [...indiciOlio].sort((a, b) => grammi[b] - grammi[a]);
      while (deltaTotale !== 0) {
        let mosso = false;
        for (const i of ordine) {
          if (deltaTotale === 0) break;
          const passoOlio = deltaTotale > 0 ? 1 : -1;
          if (passoOlio < 0 && grammi[i] <= voci[i].limiti.min) continue;
          grammi[i] += passoOlio;
          deltaTotale -= passoOlio;
          mosso = true;
        }
        if (!mosso) break;
      }
      totali = totaliDi(grammi);
    }
  }

  // Avviso fonte mancante: solo se lo scarto resta rilevante
  // dopo la prova bilanciata E manca davvero una leva adatta
  // libera per quel macro. Se la leva c'è (pane a pranzo, carne
  // nobile, olio) sale lei oltre i limiti: mai avvisare di
  // aggiungere una fonte già presente.
  const avvisi = [];
  const pastiPrincipali = ['Pranzo', 'Cena'].filter((pasto) => pastiPresenti.includes(pasto));
  const pastiSenzaLeva = (categorie) => pastiPrincipali.filter((pasto) => !voci.some(
    (v) => v.pasto === pasto && v.fissato === null && categorie.includes(v.limiti.categoria),
  ));
  const dove = (pasti) => (pasti.length ? ` a ${pasti.map((p) => p.toLowerCase()).join(' o ')}` : ' a pranzo o cena');
  const haLevaLibera = (categorie) => voci.some(
    (v) => v.fissato === null && categorie.includes(v.limiti.categoria),
  );
  if (target.c - totali.c > 12 && !haLevaLibera(LEVE_MACRO.c)) {
    avvisi.push(`Per raggiungere i carboidrati aggiungi una fonte complessa (pasta, riso, patate, pane o legumi)${dove(pastiSenzaLeva(LEVE_MACRO.c))}.`);
  }
  if (target.p - totali.p > 12 && !haLevaLibera(LEVE_MACRO.p)) {
    avvisi.push(`Per raggiungere le proteine aggiungi una fonte proteica nobile (pollo, tacchino, pesce magro, albume o yogurt greco)${dove(pastiSenzaLeva(LEVE_MACRO.p))}.`);
  }
  if (target.g - totali.g > 6 && !haLevaLibera(LEVE_MACRO.g)) {
    avvisi.push(`Per raggiungere i grassi aggiungi una fonte di grassi (olio, avocado o frutta secca)${dove(pastiSenzaLeva(LEVE_MACRO.g))}.`);
  }

  const alimenti = voci.map((v, i) => {
    const { limiti, tetto, fissato, grammiFissati, ...alimento } = v;
    // grammiFissati resta nel risultato: ai ricalcoli successivi
    // (sblocco di un altro alimento, aggiunta, modifica) i fissati
    // restano esatti al grammo inserito, gli sbloccati liberi.
    return { ...alimento, grammi: grammi[i], fissato: fissato !== null, grammiFissati: fissato !== null ? grammi[i] : null };
  });
  return { alimenti, avvisi };
}

export function generaGiornata(perPasto, target) {
  return generaGiornataConAvvisi(perPasto, target).alimenti;
}
