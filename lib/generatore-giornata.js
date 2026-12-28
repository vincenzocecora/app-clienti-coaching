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

// Limiti superabili SOLO quando serve (regola approvata
// 2026-12-27): la prima prova usa sempre i limiti normali qui
// sopra. Solo se resta uno scarto rilevante parte una seconda
// prova in cui gli alimenti base possono superare il limite
// normale fino a un tetto di sicurezza finito. Tutte le altre
// categorie (sale, proteine/integratori, zuccheri/miele/
// marmellata, frutta secca, creme, formaggi, salumi,
// salse/condimenti, dolci/barrette, tonno, bevande/alcol e
// olio, che resta massimo 60 g) non sono mai superabili: per
// loro il tetto di sicurezza coincide col limite normale.
const TETTI_SICUREZZA = {
  carboBase: 440,
  proteinaNobile: 700,
  pane: 350,
  legumi: 700,
  albumi: 700,
  yogurtGreco: 700,
  patate: 900,
  frutta: 600,
  verdure: 800,
};
export function tettoSicurezzaAlimento(a) {
  const limiti = limitiAlimento(a);
  const tetto = TETTI_SICUREZZA[limiti.categoria];
  // Mai sotto il limite normale (es. porridge di avena, già 400 g
  // di limite normale, può salire fino a 440 g; pasta di legumi
  // da 180 g fino a 440 g come gli altri carbo base).
  return tetto ? Math.max(limiti.max, tetto) : limiti.max;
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

export function generaGiornata(perPasto, target) {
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
  const voci = Object.entries(perPasto).flatMap(([pasto, alimenti]) => (alimenti || []).map((a) => ({ ...a, pasto, limiti: limitiAlimento(a), fissato: a.fissato ? grammiEsatti(a) : null })));
  if (!voci.length) return [];
  const pastiPresenti = [...new Set(voci.map((v) => v.pasto))];
  const quotaPasto = quotaPastoGeneratore;
  const sommaQuote = pastiPresenti.reduce((t, pasto) => t + quotaPasto(pasto), 0) || 1;

  const obiettivo = (grammi, allargata = false) => {
    const totali = { kcal: 0, c: 0, p: 0, g: 0 };
    const kcalPasto = {};
    voci.forEach((v, i) => {
      totali.kcal += v.kcal * grammi[i] / 100;
      totali.c += v.c * grammi[i] / 100;
      totali.p += v.p * grammi[i] / 100;
      totali.g += v.g * grammi[i] / 100;
      kcalPasto[v.pasto] = (kcalPasto[v.pasto] || 0) + v.kcal * grammi[i] / 100;
    });
    let errore = ((totali.c - target.c) / 2) ** 2
      + ((totali.p - target.p) / 2) ** 2
      + ((totali.g - target.g) / 1.5) ** 2
      + ((totali.kcal - target.kcal) / 20) ** 2;
    pastiPresenti.forEach((pasto) => {
      const quota = quotaPasto(pasto) / sommaQuote;
      errore += 0.12 * ((kcalPasto[pasto] - target.kcal * quota) / 150) ** 2;
    });
    voci.forEach((v, i) => {
      if (v.fissato !== null) return;
      // Porzione equilibrata: fuori dall'intervallo ideale costa,
      // ma i macro restano prima e possono rompere la regola.
      // Leve principali: carbo complessi, proteine nobili e olio si
      // muovono di più; frutta/verdura restano nelle quote indicate,
      // formaggi/saturi/zuccheri non salgono mai troppo.
      const leve = ['carboBase', 'patate', 'pane', 'legumi', 'proteinaNobile', 'olio'];
      const protette = ['frutta', 'verdure', 'formaggi', 'salumi', 'dolcificanti', 'creme', 'cioccolato', 'fruttaSecca', 'uova'];
      const fattoreSopra = leve.includes(v.limiti.categoria) ? 1.2 : protette.includes(v.limiti.categoria) ? 10 : 5;
      if (grammi[i] < v.limiti.idealeMin) errore += (v.limiti.categoria === 'proteinaNobile' ? 6 : 3) * ((v.limiti.idealeMin - grammi[i]) / 30) ** 2;
      if (grammi[i] > v.limiti.idealeMax) errore += fattoreSopra * ((grammi[i] - v.limiti.idealeMax) / 30) ** 2;
      // Seconda prova allargata: ogni grammo oltre il limite
      // normale costa in modo crescente (quadratico), così il
      // tetto si supera solo quanto basta per avvicinare i macro.
      if (allargata && grammi[i] > v.limiti.max) errore += 0.5 * ((grammi[i] - v.limiti.max) / 30) ** 2;
    });
    // Stessa categoria in pasti diversi (olio, carbo, proteine,
    // verdure...): porzioni il più possibile eque tra i pasti.
    const categorieEque = ['olio', 'carboBase', 'proteina', 'proteinaNobile', 'verdure', 'frutta', 'patate', 'pane'];
    categorieEque.forEach((categoria) => {
      const indici = voci.map((v, i) => (v.limiti.categoria === categoria && v.fissato === null ? i : -1)).filter((i) => i >= 0);
      for (let x = 0; x < indici.length; x++) {
        for (let y = x + 1; y < indici.length; y++) {
          if (voci[indici[x]].pasto !== voci[indici[y]].pasto) {
            errore += 4 * ((grammi[indici[x]] - grammi[indici[y]]) / 25) ** 2;
          }
        }
      }
    });
    return errore;
  };

  const massimo = (v, allargata) => (allargata ? tettoSicurezzaAlimento(v) : v.limiti.max);

  const ottimizza = (inizio, passoIniziale, passoMinimo, allargata = false) => {
    let x = inizio.map((g, i) => voci[i].fissato ?? Math.max(voci[i].limiti.min, Math.min(massimo(voci[i], allargata), g)));
    let erroreX = obiettivo(x, allargata);
    let passo = passoIniziale;
    while (passo >= passoMinimo) {
      let migliorato = false;
      for (let i = 0; i < voci.length; i++) {
        if (voci[i].fissato !== null) continue;
        for (const d of [passo, -passo]) {
          const prova = [...x];
          prova[i] = Math.max(voci[i].limiti.min, Math.min(massimo(voci[i], allargata), prova[i] + d));
          const erroreProva = obiettivo(prova, allargata);
          if (erroreProva < erroreX - 1e-9) { x = prova; erroreX = erroreProva; migliorato = true; }
        }
      }
      if (!migliorato) {
        // Mosse accoppiate tra due alimenti non fissati (uno sale,
        // l'altro scende): senza, un alimento appena sbloccato può
        // restare fermo in un minimo locale perché da solo ogni
        // suo movimento peggiora i macro o l'equilibrio tra pasti,
        // mentre muovendosi insieme a un altro non fissato il
        // ricalcolo torna sul target. I fissati non si muovono mai.
        coppie: for (let i = 0; i < voci.length; i++) {
          if (voci[i].fissato !== null) continue;
          for (let j = i + 1; j < voci.length; j++) {
            if (voci[j].fissato !== null) continue;
            for (const d of [passo, -passo]) {
              const prova = [...x];
              prova[i] = Math.max(voci[i].limiti.min, Math.min(massimo(voci[i], allargata), prova[i] + d));
              prova[j] = Math.max(voci[j].limiti.min, Math.min(massimo(voci[j], allargata), prova[j] - d));
              if (prova[i] === x[i] || prova[j] === x[j]) continue;
              const erroreProva = obiettivo(prova, allargata);
              if (erroreProva < erroreX - 1e-9) { x = prova; erroreX = erroreProva; migliorato = true; break coppie; }
            }
          }
        }
      }
      if (!migliorato) passo /= 2;
    }
    return x;
  };

  // Partenza dalla vecchia distribuzione per pasto, più altre partenze:
  // vince sempre quella con scarto minore dai macro.
  const partenzaPasti = voci.map((v) => {
    const quota = quotaPasto(v.pasto) / sommaQuote;
    const generati = genera(perPasto[v.pasto], { c: target.c * quota, p: target.p * quota, g: target.g * quota });
    const trovato = generati.find((g) => g.nome === v.nome);
    return v.fissato ?? (trovato ? trovato.grammi : v.limiti.preferito);
  });
  const partenze = [
    partenzaPasti,
    voci.map(() => 100),
    voci.map((v) => v.limiti.preferito * 2),
    voci.map((v) => v.limiti.min),
  ];
  // Una sola regola di risoluzione, due prove: prima sempre con
  // i limiti normali; la prova allargata esiste solo come
  // seconda prova quando la prima lascia uno scarto rilevante.
  const risolvi = (allargata, partenzeProva) => {
    let migliore = null;
    partenzeProva.forEach((partenza) => {
      const x = ottimizza(partenza, 80, 1, allargata);
      if (!migliore || obiettivo(x, allargata) < obiettivo(migliore, allargata)) migliore = x;
    });
    // Precisione chirurgica senza virgola: grammature libere a
    // grammi interi uno a uno, mai arrotondate a 5g. I fissati
    // restano esattamente come inseriti.
    const alGrammo = (g, i) => Math.max(
      voci[i].limiti.min,
      Math.min(massimo(voci[i], allargata), Math.round(g)),
    );
    let grammi = migliore.map((g, i) => voci[i].fissato ?? alGrammo(g, i));
    grammi = ottimizza(grammi, 5, 1, allargata).map((g, i) => voci[i].fissato ?? alGrammo(g, i));
    return grammi;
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
  // Scarto macro ponderato con gli stessi pesi dell'obiettivo:
  // è il metro unico per decidere se la prova allargata serve
  // e se migliora davvero.
  const scartoPonderato = (grammi) => {
    const t = totaliDi(grammi);
    return ((t.c - target.c) / 2) ** 2
      + ((t.p - target.p) / 2) ** 2
      + ((t.g - target.g) / 1.5) ** 2
      + ((t.kcal - target.kcal) / 20) ** 2;
  };

  let grammi = risolvi(false, partenze);
  const scartoNormale = totaliDi(grammi);
  const serveAllargata = Math.abs(scartoNormale.c - target.c) > 10
    || Math.abs(scartoNormale.p - target.p) > 10
    || Math.abs(scartoNormale.g - target.g) > 5
    || Math.abs(scartoNormale.kcal - target.kcal) > 100;
  if (serveAllargata) {
    const allargati = risolvi(true, [grammi, ...partenze]);
    // Accettata solo se riduce lo scarto ponderato di almeno il
    // 25%: altrimenti restano le grammature della prova normale.
    if (scartoPonderato(allargati) <= scartoPonderato(grammi) * 0.75) {
      grammi = allargati;
    }
  }
  return voci.map((v, i) => {
    const { limiti, fissato, grammiFissati, ...alimento } = v;
    // grammiFissati resta nel risultato: ai ricalcoli successivi
    // (sblocco di un altro alimento, aggiunta, modifica) i fissati
    // restano esatti al grammo inserito, gli sbloccati liberi.
    return { ...alimento, grammi: grammi[i], fissato: fissato !== null, grammiFissati: fissato !== null ? grammi[i] : null };
  });
}
