// Logica pura del Generatore alimentare: ottimizzazione della
// giornata sui macro target con equilibri di porzione.
// Alimenti fissati: grammatura esatta, mai mossa dal ricalcolo.
// Alimenti non fissati (compreso quello appena sbloccato con
// swipe a destra): grammatura libera, varia nel ricalcolo insieme
// agli altri non fissati per tornare sui macro target.

export const PASTI = ['Colazione', 'Spuntino', 'Pranzo', 'Cena'];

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
  const nome = a.nome.toLowerCase();
  const regola = (categoria, min, idealeMin, idealeMax, max) => ({ categoria, min, idealeMin, idealeMax, max, preferito: (idealeMin + idealeMax) / 2 });
  if (/yogurt greco|skyr|yogurt proteico|milk pro|high protein/.test(nome)) return regola('yogurtGreco', 80, 150, 300, 400);
  if (/yogurt/.test(nome)) return regola('yogurt', 60, 120, 150, 250);
  if (/proteine in polvere|proteine isolate|whey|caseine/.test(nome)) return regola('proteinePolvere', 15, 25, 40, 60);
  if (/uova|uovo/.test(nome)) return regola('uova', 40, 50, 105, 180); // limite 105g, oltre solo eccezionale
  if (/albume/.test(nome)) return regola('albumi', 80, 150, 300, 400);
  if (/noci|mandorle|nocciole|anacardi|arachidi|pistacchi|frutta secca|semi di/.test(nome)) return regola('fruttaSecca', 5, 10, 25, 40);
  if (/burro di|crema di arachidi|tahina|nutella|crema proteica|crema spalmabile/.test(nome)) return regola('creme', 5, 10, 30, 50);
  if (/olio/.test(nome)) return regola('olio', 3, 5, 15, 60);
  if (/avocado/.test(nome)) return regola('avocado', 30, 50, 100, 150);
  if (/miele|marmellata|sciroppo|zucchero/.test(nome)) return regola('dolcificanti', 5, 10, 30, 50);
  if (/budino|gelato proteico|barretta|biscotti proteici|pancake proteici/.test(nome)) return regola('dolciProteici', 50, 100, 200, 300);
  if (/fiocchi di latte|ricotta|cottage/.test(nome)) return regola('fiocchiRicotta', 60, 100, 200, 300);
  if (/formagg|mozzarella|parmigiano|grana|pecorino|gorgonzola|taleggio|fontina|burrata|stracciatella|scamorza|provola|caciocavallo|fior di latte|spalmabile/.test(nome)) return regola('formaggi', 20, 30, 60, 100);
  if (/latte/.test(nome)) return regola('latte', 100, 200, 300, 500);
  if (/tonno|sardine|sgombro/.test(nome)) return regola('tonno', 50, 80, 160, 250);
  if (/prosciutto|bresaola|fesa|speck|salame|mortadella|pancetta|salsiccia|wurstel/.test(nome)) return regola('salumi', 30, 50, 100, 180);
  if (/legumi|ceci|fagioli|lenticchie|piselli|soia|tofu|tempeh/.test(nome)) return regola('legumi', 80, 150, 250, 400);
  if (/patate|gnocchi/.test(nome)) return regola('patate', 100, 200, 400, 600);
  if (/pane|piadina|tortilla|focaccia|grissini|cracker|wasa|fette biscottate|gallette/.test(nome)) return regola('pane', 30, 60, 120, 200);
  if (/riso|pasta|spaghetti|avena|cous|quinoa|farro|orzo|polenta|cereali|muesli|crema di riso|farina/.test(nome)) return regola('carboBase', 25, 40, 120, 220);
  if (/pollo|tacchino|manzo magro|manzo|vitello|coniglio|cavallo|merluzzo|orata|pesce azzurro|sardine|sgombro|carne bianca magra|carne magra/.test(nome)) return regola('proteinaNobile', 70, 120, 260, 400);
  if (/maiale|agnello|salmone|gamberi|polpo|calamari|cozze|pesce|hamburger|cotoletta|nuggets|carne/.test(nome)) return regola('proteina', 70, 120, 200, 320);
  if (/verdure|broccoli|spinaci|insalata|lattuga|pomodor|carote|cavolfiore|zucchine|melanzane|peperoni|cetriolo|cipolla|funghi|asparagi|rucola|zucca|barbabietola|sugo/.test(nome)) return regola('verdure', 60, 200, 250, 450);
  if (/banana|mela|pera|arancia|ananas|fragole|mirtilli|kiwi|pesca|uva|fichi|frutta|datteri|mais/.test(nome)) return regola('frutta', 60, 150, 200, 350);
  if (/cioccolato/.test(nome)) return regola('cioccolato', 5, 10, 25, 45);
  if (/maionese|pesto|salsa|ketchup|senape|burro|olive/.test(nome)) return regola('condimenti', 5, 10, 30, 80);
  // Alimenti creati dal cliente: categoria dedotta dai macro.
  if (a.p >= 18 && a.c <= 6) return regola('proteina', 70, 120, 220, 350);
  if (a.c >= 40 && a.kcal >= 250) return regola('carboBase', 25, 40, 120, 220);
  if (a.g >= 35) return regola('fruttaSecca', 5, 10, 25, 40);
  if (a.kcal <= 70) return regola('verdure', 60, 150, 250, 450);
  return regola('altro', 20, 50, 150, 500);
}

// Eliminazione da una giornata già generata: l'alimento esce e
// le grammature degli altri vengono subito ricalcolate per
// riequilibrare la giornata sui macro target. Gli alimenti fissati
// rimasti conservano la grammatura esatta; se non resta nessun
// alimento, il risultato torna nullo.
export function eliminaAlimentoGenerato(generati, pasto, nome, target) {
  const rimasti = (generati || []).filter((a) => !(a.pasto === pasto && a.nome === nome));
  if (!rimasti.length) return null;
  const perPasto = {};
  rimasti.forEach((a) => { (perPasto[a.pasto] ||= []).push(a); });
  const ricalcolati = generaGiornata(perPasto, target);
  const totali = ricalcolati.reduce((t, a) => ({
    kcal: t.kcal + a.kcal * a.grammi / 100,
    c: t.c + a.c * a.grammi / 100,
    p: t.p + a.p * a.grammi / 100,
    g: t.g + a.g * a.grammi / 100,
  }), { kcal: 0, c: 0, p: 0, g: 0 });
  return { generati: ricalcolati, totali };
}

// Ottimizza tutta la giornata insieme: prima i macro target, poi
// l'equilibrio tra pasti. Tutti gli alimenti scelti restano presenti.
export function generaGiornata(perPasto, target) {
  const quote = { Colazione: 0.25, Spuntino: 0.10, Pranzo: 0.325, Cena: 0.325 };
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
  const quotaPasto = (pasto) => quote[pasto] ?? quote[pasto?.charAt(0).toUpperCase() + pasto?.slice(1).toLowerCase()] ?? 0.05;
  const sommaQuote = pastiPresenti.reduce((t, pasto) => t + quotaPasto(pasto), 0) || 1;

  const obiettivo = (grammi) => {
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

  const ottimizza = (inizio, passoIniziale, passoMinimo) => {
    let x = inizio.map((g, i) => voci[i].fissato ?? Math.max(voci[i].limiti.min, Math.min(voci[i].limiti.max, g)));
    let erroreX = obiettivo(x);
    let passo = passoIniziale;
    while (passo >= passoMinimo) {
      let migliorato = false;
      for (let i = 0; i < voci.length; i++) {
        if (voci[i].fissato !== null) continue;
        for (const d of [passo, -passo]) {
          const prova = [...x];
          prova[i] = Math.max(voci[i].limiti.min, Math.min(voci[i].limiti.max, prova[i] + d));
          const erroreProva = obiettivo(prova);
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
              prova[i] = Math.max(voci[i].limiti.min, Math.min(voci[i].limiti.max, prova[i] + d));
              prova[j] = Math.max(voci[j].limiti.min, Math.min(voci[j].limiti.max, prova[j] - d));
              if (prova[i] === x[i] || prova[j] === x[j]) continue;
              const erroreProva = obiettivo(prova);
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
  let migliore = null;
  partenze.forEach((partenza) => {
    const x = ottimizza(partenza, 80, 1);
    if (!migliore || obiettivo(x) < obiettivo(migliore)) migliore = x;
  });

  // Precisione chirurgica senza virgola: grammature libere a
  // grammi interi uno a uno, mai arrotondate a 5g. I fissati
  // restano esattamente come inseriti.
  const alGrammo = (g, i) => Math.max(
    voci[i].limiti.min,
    Math.min(voci[i].limiti.max, Math.round(g)),
  );
  let grammi = migliore.map((g, i) => voci[i].fissato ?? alGrammo(g, i));
  grammi = ottimizza(grammi, 5, 1).map((g, i) => voci[i].fissato ?? alGrammo(g, i));
  return voci.map((v, i) => {
    const { limiti, fissato, grammiFissati, ...alimento } = v;
    // grammiFissati resta nel risultato: ai ricalcoli successivi
    // (sblocco di un altro alimento, aggiunta, modifica) i fissati
    // restano esatti al grammo inserito, gli sbloccati liberi.
    return { ...alimento, grammi: grammi[i], fissato: fissato !== null, grammiFissati: fissato !== null ? grammi[i] : null };
  });
}
