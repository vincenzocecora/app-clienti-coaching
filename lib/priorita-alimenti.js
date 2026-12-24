// Priorità di ricerca alimenti (regola Vincenzo, 2026-12-17):
// per una ricerca generica vengono prima gli alimenti semplici e più
// usati nelle diete; varianti rare, di marca o sofisticate restano
// visibili dopo. In particolare, cercando "olio", l'Olio EVO è sempre
// il primo risultato. Una ricerca specifica ("olio di cocco",
// "yogurt alla frutta"...) continua invece a far vincere la voce
// esatta cercata.

export function normalizzaPriorita(testo) {
  return String(testo || '')
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/[^a-z0-9]+/g, ' ')
    .trim()
    .replace(/\s+/g, ' ');
}

const EVO = ['olio evo', 'olio extravergine', 'olio extra vergine', 'extra virgin olive oil'];

// Ogni voce è un gruppo di nomi/alias equivalenti, in ordine di
// priorità per quella ricerca generica.
const PREFERITI_PER_RICERCA = {
  olio: [EVO, ['olio di semi di lino'], ['olio di girasole'], ['olio di arachidi'], ['olio di cocco']],
  'olio di oliva': [EVO],
  'olio extravergine': [EVO],
  evo: [EVO],
  pollo: [['petto di pollo'], ['straccetti di pollo'], ['fesa di pollo'], ['hamburger di pollo'], ['coscia di pollo']],
  tacchino: [['petto di tacchino'], ['fesa di tacchino'], ['hamburger di tacchino']],
  manzo: [['manzo magro'], ['macinato magro'], ['filetto di manzo'], ['hamburger di manzo']],
  carne: [['petto di pollo'], ['petto di tacchino'], ['manzo magro'], ['vitello magro'], ['bresaola']],
  pesce: [['merluzzo'], ['tonno al naturale'], ['salmone'], ['orata'], ['branzino'], ['nasello']],
  tonno: [['tonno al naturale'], ['tonno a filetti'], ['tonno sott olio']],
  salmone: [['salmone'], ['salmone al naturale'], ['salmone a filetti'], ['salmone affumicato']],
  yogurt: [['yogurt greco 0'], ['yogurt bianco'], ['yogurt magro'], ['skyr'], ['yogurt greco 2'], ['yogurt proteico'], ['yogurt alla frutta'], ['skyr alla frutta'], ['skyr drink']],
  'yogurt greco': [['yogurt greco 0'], ['yogurt greco 2'], ['yogurt greco 5'], ['yogurt greco intero']],
  latte: [['latte parzialmente scremato'], ['latte scremato'], ['latte intero'], ['latte proteico'], ['latte di soia'], ['latte di mandorla'], ['latte di avena']],
  pasta: [['pasta cruda', 'pasta'], ['spaghetti crudi', 'spaghetti'], ['pasta integrale'], ['pasta di legumi']],
  riso: [['riso crudo', 'riso'], ['riso basmati'], ['riso integrale'], ['riso venere'], ['gallette di riso']],
  pane: [['pane integrale'], ['pane bianco'], ['pane ai cereali'], ['pane di segale'], ['pane proteico']],
  avena: [['avena', 'fiocchi di avena'], ['farina di avena'], ['porridge di avena'], ['latte di avena']],
  patate: [['patate'], ['patate dolci'], ['gnocchi di patate'], ['patatine fritte']],
  patata: [['patate'], ['patate dolci'], ['gnocchi di patate'], ['patatine fritte']],
  uova: [['uova intere', 'uova'], ['albume'], ['uova sode']],
  uovo: [['uova intere', 'uova'], ['albume'], ['uova sode']],
  formaggio: [['fiocchi di latte'], ['mozzarella'], ['fior di latte'], ['ricotta'], ['formaggi freschi'], ['formaggi molli'], ['parmigiano'], ['fiocchi di latte light'], ['mozzarella di bufala'], ['mozzarella light'], ['ricotta magra']],
  mozzarella: [['mozzarella'], ['fior di latte'], ['mozzarella di bufala'], ['mozzarella light']],
  prosciutto: [['prosciutto cotto'], ['prosciutto crudo magro'], ['prosciutto crudo']],
  frutta: [['banana'], ['mela'], ['arancia'], ['pera'], ['kiwi'], ['fragole'], ['ananas'], ['pesca']],
  verdura: [['verdure miste'], ['insalata'], ['zucchine'], ['broccoli'], ['pomodoro'], ['spinaci'], ['carote'], ['zucchine grigliate'], ['sugo di pomodoro']],
  verdure: [['verdure miste'], ['insalata'], ['zucchine'], ['broccoli'], ['pomodoro'], ['spinaci'], ['carote'], ['zucchine grigliate'], ['sugo di pomodoro']],
  legumi: [['legumi cotti'], ['lenticchie cotte'], ['ceci cotti'], ['fagioli cotti'], ['fave cotte'], ['piselli'], ['tofu'], ['tempeh'], ['edamame']],
  soia: [['latte di soia'], ['tofu'], ['tempeh'], ['edamame'], ['salsa di soia']],
  burro: [['burro'], ['burro chiarificato'], ['burro di arachidi'], ['burro di mandorle']],
  cioccolato: [['cioccolato fondente'], ['cioccolato al latte'], ['cioccolato bianco']],
  gallette: [['gallette di riso'], ['gallette di mais'], ['gallette proteiche']],
  'frutta secca': [['frutta secca mista'], ['noci'], ['mandorle'], ['nocciole'], ['pistacchi'], ['anacardi']],
  proteine: [['proteine in polvere'], ['proteine isolate'], ['caseina in polvere'], ['albume'], ['yogurt greco 0'], ['petto di pollo'], ['gainer']],
};

// Alimenti semplici/più usati nelle diete: piccolo vantaggio generale
// quando sono pertinenti alla ricerca, senza nascondere le altre voci.
const ALIMENTI_COMUNI = [
  EVO, ['petto di pollo'], ['albume'], ['uova intere'], ['yogurt greco 0'],
  ['fiocchi di latte'], ['tonno al naturale'], ['merluzzo'], ['salmone'],
  ['petto di tacchino'], ['manzo magro'], ['bresaola'], ['prosciutto cotto'],
  ['fesa di tacchino'], ['avena'], ['riso crudo', 'riso'], ['riso basmati'],
  ['pasta cruda', 'pasta'], ['spaghetti'], ['patate'], ['pane integrale'],
  ['gallette di riso'], ['banana'], ['mela'], ['arancia'], ['verdure miste'],
  ['insalata'], ['zucchine'], ['broccoli'], ['pomodoro'], ['spinaci'],
  ['legumi cotti'], ['lenticchie cotte'], ['ceci cotti'], ['mandorle'],
  ['noci'], ['cioccolato fondente'], ['mozzarella'], ['fior di latte'],
  ['ricotta'], ['parmigiano'], ['latte parzialmente scremato'],
  ['latte scremato'], ['skyr'], ['proteine in polvere'], ['burro di arachidi'],
  ['miele'], ['marmellata'], ['sale'],
];

// Varianti più sofisticate/di marca: scendono in elenco, salvo quando
// l'utente cerca proprio quel termine.
const TERMINI_SOFISTICATI = new Set([
  'affumicato', 'affumicata', 'barretta', 'biscotti', 'brioche', 'budino',
  'cheesecake', 'chips', 'cornetto', 'crema', 'crostata', 'digestive',
  'drink', 'energy', 'gainer', 'gelato', 'granola', 'grigliate', 'grigliati',
  'kinder', 'light', 'mix', 'muesli', 'nuggets', 'oreo', 'pancake',
  'panna', 'pizza', 'popcorn', 'proteica', 'proteiche', 'proteici',
  'proteico', 'pudding', 'salsa', 'smoothie', 'snack', 'sorbetto',
  'spalmabile', 'surgelati', 'tiramisu', 'torta', 'wurstel',
]);

const MARCHE_NOTE = ['milk pro', 'nutella', 'coca cola', 'oreo', 'kinder', 'pan di stelle', 'wasa', 'fage', 'danone', 'hipro', 'ehrmann', 'lindahls', 'arla', 'philadelphia', 'galbani', 'barilla', 'de cecco', 'rummo', 'scotti', 'gallo', 'mulino bianco', 'misura', 'kellogg', 'weetabix', 'quaker', 'fiorentini', 'rigoni', 'rio mare', 'nostromo', 'findus', 'aia', 'amadori', 'negroni', 'beretta', 'rovagnati', 'heinz', 'calve', 'rana', 'buitoni', 'mccain', 'red bull', 'monster', 'estathe', 'yomo', 'activia', 'zymil', 'mila', 'pepsi', 'powerade', 'gatorade', 'kinder bueno', 'kitkat', 'snickers', 'mars', 'twix', 'bounty', 'ponti', 'coop'];

function contieneFrase(nome, frase) {
  return nome === frase || nome.startsWith(`${frase} `) || nome.includes(` ${frase} `) || nome.endsWith(` ${frase}`);
}

// Strutture normalizzate una sola volta a caricamento modulo e
// cache per nome alimento: con 2000 voci la ricerca non deve
// rinormalizzare gruppi, alias e marche a ogni carattere digitato.
// Semantica identica alla regola precedente, una sola definizione.
const preparaGruppi = (gruppi) => gruppi.map((gruppo) => gruppo.map((alias) => {
  const norm = normalizzaPriorita(alias);
  return { norm, parole: norm.split(' ').filter(Boolean) };
}));
const PREFERITI_NORM = Object.fromEntries(
  Object.entries(PREFERITI_PER_RICERCA).map(([query, gruppi]) => [query, preparaGruppi(gruppi)]),
);
const COMUNI_NORM = preparaGruppi(ALIMENTI_COMUNI);

function qualitaGruppo(nome, paroleNome, gruppo) {
  let migliore = 0;
  gruppo.forEach(({ norm: a, parole: paroleAlias }) => {
    let qualita = 0;
    if (nome === a) qualita = 100;
    else if (nome.startsWith(`${a} `)) qualita = 82 - (paroleNome.length - paroleAlias.length) * 2;
    else if (paroleAlias.length > 1 && contieneFrase(nome, a)) qualita = 70;
    // Il verso inverso serve per nomi web abbreviati ("Yogurt greco"
    // per "Yogurt greco 0"), ma non per una parola generica sola e
    // non se manca la testa del nome: un generico "Olio" non deve
    // risultare Olio EVO e "Semi di lino" non è "Olio di semi di lino".
    else if (paroleNome.length >= 2 && paroleNome[0] === paroleAlias[0]
      && contieneFrase(a, nome)) qualita = 60;
    if (qualita > migliore) migliore = qualita;
  });
  return migliore;
}

// Gruppo più specifico: "Salmone al naturale" appartiene al suo
// gruppo, non a quello generico "Salmone" solo perché lo contiene.
function indiceGruppo(nome, paroleNome, gruppi) {
  let indice = Infinity;
  let qualitaMigliore = 0;
  gruppi.forEach((gruppo, i) => {
    const qualita = qualitaGruppo(nome, paroleNome, gruppo);
    if (qualita > qualitaMigliore) {
      qualitaMigliore = qualita;
      indice = i;
    }
  });
  return indice;
}

const cacheNome = new Map();
function infoNome(nomeAlimento) {
  let info = cacheNome.get(nomeAlimento);
  if (info) return info;
  const nome = normalizzaPriorita(nomeAlimento);
  const paroleNome = nome.split(' ').filter(Boolean);
  const indiceComune = indiceGruppo(nome, paroleNome, COMUNI_NORM);
  info = {
    nome,
    paroleNome,
    indiceComune,
    paroleComuni: indiceComune === Infinity
      ? null
      : new Set(COMUNI_NORM[indiceComune].flatMap((alias) => alias.parole)),
    eEvo: indiceComune !== Infinity && ALIMENTI_COMUNI[indiceComune] === EVO,
    sofisticate: paroleNome.filter((parola) => TERMINI_SOFISTICATI.has(parola)),
    marcheNote: MARCHE_NOTE.filter((marca) => contieneFrase(nome, marca)),
    preferiti: new Map(),
  };
  if (cacheNome.size > 4000) cacheNome.clear();
  cacheNome.set(nomeAlimento, info);
  return info;
}

export function prioritaAlimento(nomeAlimento, ricerca) {
  const query = normalizzaPriorita(ricerca);
  const info = infoNome(nomeAlimento);
  if (!info.nome || !query) return { preferito: Infinity, comune: Infinity, penalita: 0 };
  const paroleQuery = new Set(query.split(' ').filter(Boolean));

  // Preferiti solo per la ricerca generica prevista, oppure quando la
  // voce preferita contiene tutti i termini cercati (ricerca specifica
  // coerente, es. "yogurt greco"). Così "olio di cocco" non viene
  // scavalcato dall'EVO e "yogurt alla frutta" resta la voce esatta.
  let preferito = info.preferiti.get(query);
  if (preferito === undefined) {
    const gruppi = PREFERITI_NORM[query];
    preferito = gruppi ? indiceGruppo(info.nome, info.paroleNome, gruppi) : Infinity;
    if (info.preferiti.size > 64) info.preferiti.clear();
    info.preferiti.set(query, preferito);
  }

  let comune = Infinity;
  if (info.indiceComune !== Infinity) {
    const pertinente = [...info.paroleComuni].some((p) => paroleQuery.has(p))
      || (query === 'olio' && info.eEvo);
    if (pertinente) comune = info.indiceComune;
  }

  let penalita = 0;
  const formaCercata = ['barretta', 'budino', 'gelato'].some((f) => paroleQuery.has(f));
  info.sofisticate.forEach((parola) => {
    if (!paroleQuery.has(parola)
      && !(formaCercata && ['proteica', 'proteico', 'proteiche', 'proteici'].includes(parola))) penalita += 1;
  });
  info.marcheNote.forEach((marca) => {
    if (!query.includes(marca)) penalita += 1;
  });

  return { preferito, comune, penalita };
}

export function eRicercaGenericaConPreferiti(ricerca) {
  return Boolean(PREFERITI_PER_RICERCA[normalizzaPriorita(ricerca)]);
}
