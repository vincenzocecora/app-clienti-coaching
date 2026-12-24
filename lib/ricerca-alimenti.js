// Ricerca nel database alimenti condiviso Generatore unico.
// Ordinamento: voce esatta per ricerche specifiche; per ricerche
// generiche prima gli alimenti base semplici/più usati nelle diete
// (lib/priorita-alimenti.js), poi le marche dello stesso alimento,
// es. "olio" -> Olio EVO sempre primo. Cercando una marca precisa
// ("Barilla", "Rio Mare"...) la marca cercata non viene penalizzata.

import { prioritaAlimento } from './priorita-alimenti.js';

const ALIAS_ALIMENTI = {
  'Formaggi molli': ['galbanino', 'bel paese', 'formaggio molle', 'formaggio cremoso'],
  'Fior di latte': ['formaggio molle', 'mozzarella fior di latte'],
  'Mozzarella': ['mozzarella vaccina', 'formaggio filante'],
  'Formaggio spalmabile light': ['formaggio spalmabile', 'crema di formaggio'],
  'Robiola': ['robiola osella'],
  'Stracchino': ['formaggio molle', 'crescenza stracchino'],
  'Budino proteico': ['milk pro', 'protein pudding', 'high protein pudding'],
  'Milk Pro budino proteico': ['milk pro', 'muller', 'müller', 'protein pudding'],
  'Milk Pro drink proteico': ['milk pro', 'muller', 'müller', 'protein drink'],
  'High Protein Pudding': ['milk pro', 'protein pudding', 'budino proteico'],
  'High Protein Drink': ['milk pro', 'protein drink', 'bevanda proteica'],
  'Yogurt proteico': ['yogurt high protein', 'skyr proteico'],
  'Skyr': ['yogurt islandese', 'skyr bianco'],
  'Proteine in polvere': ['whey', 'proteine whey', 'siero del latte', 'protein powder'],
  'Proteine isolate': ['whey isolate', 'isolate', 'proteine isolate whey'],
  'Barretta proteica': ['protein bar', 'barretta protein', 'quest bar', 'grenade'],
  'Nutella': ['crema di nocciole', 'ferrero nutella'],
  'Crema di nocciole': ['nutella', 'crema spalmabile al cioccolato'],
  'Biscotti dell\'infanzia': ['plasmon', 'biscotti plasmon', 'biscotti per bambini'],
  'Cereali per colazione': ['cheerios', 'fiocchi di cereali'],
  'Corn flakes': ['fiocchi di mais', 'cereali'],
  'Coca-Cola': ['coca cola', 'coke', 'cola'],
  'Energy drink': ['bevanda energetica'],
  'Tè freddo': ['the freddo', 'ice tea'],
  'Petto di pollo': ['pollo', 'petto pollo', 'pollo alla griglia'],
  'Petto di tacchino': ['tacchino', 'fesa di tacchino'],
  'Fesa di tacchino (affettato)': ['tacchino affettato', 'affettato di tacchino', 'fesa tacchino'],
  'Tonno al naturale': ['tonno in scatola', 'tonno scatoletta', 'tonno'],
  'Salmone affumicato': ['salmone norvegese', 'salmone affumicato norvegese'],
  'Hamburger di manzo': ['burger di manzo', 'hamburger', 'burger'],
  'Pasta (cruda)': ['pasta secca', 'penne', 'fusilli', 'rigatoni', 'mezze maniche'],
  'Spaghetti (crudi)': ['spaghetti', 'pasta lunga'],
  'Riso (crudo)': ['riso bianco', 'riso arborio', 'riso carnaroli'],
  'Riso basmati (crudo)': ['basmati', 'riso basmati'],
  'Avena': ['fiocchi di avena', 'porridge', 'oatmeal'],
  'Pane integrale': ['pane nero', 'pane ai cereali integrale'],
  'Tortilla / piadina': ['piadina', 'wrap', 'tortilla', 'piadina romagnola'],
  'Wasa / cracker': ['wasa', 'cracker', 'crackers'],
  'Gallette di riso': ['gallette', 'gallette riso'],
  'Olio EVO': ['olio extravergine', 'olio di oliva', 'olio'],
  'Albume': ['albumi', 'albume d\'uovo', 'chiara d\'uovo'],
  'Uova intere': ['uova', 'uovo', 'uova fresche'],
  'Yogurt greco 0%': ['yogurt greco magro', 'greco 0'],
  'Fiocchi di latte': ['cottage cheese', 'fiocchi latte'],
  'Prosciutto cotto': ['cotto', 'prosciutto cotto magro'],
  'Prosciutto crudo magro': ['crudo magro', 'prosciutto crudo sgrassato'],
  'Bresaola': ['bresaola della valtellina'],
  'Patate dolci': ['patata americana', 'batata'],
  'Legumi cotti': ['legumi', 'fagioli ceci lenticchie'],
  'Verdure miste': ['verdure', 'ortaggi', 'contorno di verdure'],
  'Insalata': ['insalata verde', 'lattuga insalata'],
  'Frutta secca mista': ['frutta secca', 'mix di frutta secca', 'noci mandorle'],
  'Burro di arachidi': ['peanut butter', 'crema di arachidi'],
  'Cioccolato fondente': ['fondente', 'cioccolato nero'],
  'Pizza margherita': ['pizza', 'margherita'],
  'Patatine fritte': ['patatine', 'french fries', 'patate fritte'],
  'Sugo di pomodoro': ['salsa di pomodoro', 'passata', 'pomodoro pelato'],
  'Pesto': ['pesto alla genovese', 'pesto di basilico'],
  'Maionese light': ['maionese leggera'],
  'Latte proteico': ['milk pro drink', 'latte high protein', 'bevanda proteica al latte'],
  'Gelato proteico': ['protein ice cream', 'gelato high protein'],
};

function normalizzaTesto(testo) {
  return String(testo || '')
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/[^a-z0-9]+/g, ' ')
    .trim();
}

const STOPWORD = new Set(['di', 'de', 'al', 'alla', 'in', 'con', 'e', 'a', 'da']);

// Parole generiche dell'alimento: "riso" in "Riso Scotti" non è
// la marca cercata, la fascia base resta prima.
const PAROLE_GENERALICHE = new Set(['riso', 'latte', 'yogurt', 'tonno', 'pasta', 'pane', 'pollo', 'tacchino', 'formaggio', 'biscotti', 'cereali', 'energy', 'drink', 'cola', 'zero', 'protein', 'proteico', 'proteica']);

// Match a confini di parola: "cola" non trova cioccolato/rucola,
// "crema" non trova scremato, "chia" non trova chiarificato.
function contieneParole(testo, frase) {
  return testo === frase || testo.startsWith(`${frase} `)
    || testo.includes(` ${frase} `) || testo.endsWith(` ${frase}`);
}
function parolaInizia(testo, parola) {
  return testo.split(' ').some((p) => p.startsWith(parola));
}

// Cache per oggetto alimento (identità stabile nel database) e per
// elenco+ricerca: con 2000 voci, nome/alias/marca normalizzati non
// si ricalcolano a ogni carattere né a ogni render del Generatore.
const cacheInfoAlimento = new WeakMap();
function infoAlimento(alimento) {
  let info = cacheInfoAlimento.get(alimento);
  if (info) return info;
  const nome = normalizzaTesto(alimento.nome);
  info = {
    nome,
    alias: (ALIAS_ALIMENTI[alimento.nome] || []).map((a) => ({ testo: a, norm: normalizzaTesto(a) })),
    marca: normalizzaTesto(alimento.marca),
    aliasMarca: (alimento.marcaAlias || []).map(normalizzaTesto),
    paroleNome: nome.split(' ').filter(Boolean).length,
  };
  cacheInfoAlimento.set(alimento, info);
  return info;
}
const cacheRisultati = new WeakMap();

export function cercaAlimenti(ricerca, alimenti, limite = 8) {
  const query = normalizzaTesto(ricerca);
  if (!query) return [];
  const elenco = alimenti || [];
  let cacheElenco = cacheRisultati.get(elenco);
  const chiaveCache = `${query}|${limite}`;
  if (cacheElenco?.has(chiaveCache)) return cacheElenco.get(chiaveCache);
  const parole = query.split(' ').filter((p) => p && !STOPWORD.has(p));
  const risultati = elenco
    .map((alimento) => {
      const { nome, alias } = infoAlimento(alimento);
      let punteggio = 0;
      let motivo = '';
      if (nome === query) punteggio = 100;
      else if (nome.startsWith(`${query} `) || nome.startsWith(query)) punteggio = 94;
      else if (contieneParole(nome, query)) punteggio = 86;
      alias.forEach((a) => {
        let punti = 0;
        if (a.norm === query) punti = 92;
        else if (a.norm.startsWith(`${query} `) || contieneParole(query, a.norm)) punti = 84;
        else if (contieneParole(a.norm, query)) punti = 80;
        if (punti > punteggio) {
          punteggio = punti;
          motivo = contieneParole(nome, query) ? '' : `come ${a.testo.charAt(0).toUpperCase()}${a.testo.slice(1)}`;
        }
      });
      if (!punteggio && parole.length > 1) {
        const testi = [nome, ...alias.map((a) => a.norm)];
        const trovate = parole.filter((parola) => testi.some((t) => parolaInizia(t, parola))).length;
        if (trovate === parole.length) punteggio = 72;
        else if (parole.length >= 3 && trovate >= 2) punteggio = 45 + trovate * 8;
      }
      if (!punteggio && query.length >= 5 && !query.includes(' ')) {
        const testi = [nome, ...alias.map((a) => a.norm)];
        if (testi.some((t) => t.split(' ').some((parola) => parola.startsWith(query.slice(0, 4))))) punteggio = 40;
      }
      const { marca, aliasMarca, paroleNome } = infoAlimento(alimento);
      const eMarca = alimento.tipo === 'marca' || Boolean(marca);
      const marcaCercata = eMarca && (query === marca || contieneParole(query, marca)
        || aliasMarca.includes(query)
        || (marca && query.split(' ').some((parola) => parola.length >= 4
          && !PAROLE_GENERALICHE.has(parola) && marca.split(' ').includes(parola))));
      const priorita = prioritaAlimento(alimento.nome, ricerca);
      // Le voci preferite per una ricerca generica entrano anche se il
      // nome non contiene la parola cercata (es. "frutta" -> Banana):
      // priorità, mai esclusione delle altre voci.
      if (!punteggio && priorita.preferito !== Infinity) punteggio = 70;
      const esatto = nome === query;
      const semplicita = paroleNome <= 2 ? 3 : paroleNome >= 5 ? -3 : 0;
      const vantaggioComune = priorita.comune === Infinity
        ? 0
        : Math.max(2, 8 - Math.floor(priorita.comune / 8));
      const punteggioOrdinamento = punteggio + vantaggioComune + semplicita
        - priorita.penalita * 7;
      return { alimento, punteggio, punteggioOrdinamento, motivo, priorita, esatto, fasciaMarca: eMarca && !marcaCercata ? 1 : 0 };
    })
    .filter((r) => r.punteggio > 0)
    .sort((a, b) => {
      // Ricerca specifica: la voce esatta resta prima; poi tutti gli
      // alimenti base e solo dopo le marche dello stesso alimento
      // (la marca cercata per nome non è penalizzata). Eccezione
      // "olio": l'EVO deve stare sopra anche a un eventuale "Olio".
      const esattoA = a.esatto && query !== 'olio' ? 0 : 1;
      const esattoB = b.esatto && query !== 'olio' ? 0 : 1;
      return esattoA - esattoB
        || a.fasciaMarca - b.fasciaMarca
        || a.priorita.preferito - b.priorita.preferito
        || b.punteggioOrdinamento - a.punteggioOrdinamento
        || a.priorita.comune - b.priorita.comune
        || a.alimento.nome.localeCompare(b.alimento.nome, 'it');
    })
    .slice(0, limite);
  if (!cacheElenco) { cacheElenco = new Map(); cacheRisultati.set(elenco, cacheElenco); }
  if (cacheElenco.size > 64) cacheElenco.clear();
  cacheElenco.set(chiaveCache, risultati);
  return risultati;
}
