// Ricerca nel database alimenti condiviso Generatore unico.
// Ordinamento: voce esatta per ricerche specifiche; per ricerche
// generiche prima gli alimenti semplici/più usati nelle diete
// (lib/priorita-alimenti.js), es. "olio" -> Olio EVO sempre primo.

import { prioritaAlimento } from './priorita-alimenti.js';

const ALIAS_ALIMENTI = {
  'Formaggi molli': ['galbanino', 'galbani', 'bel paese', 'formaggio molle', 'formaggio cremoso'],
  'Fior di latte': ['formaggio molle', 'mozzarella fior di latte'],
  'Mozzarella': ['mozzarella vaccina', 'formaggio filante'],
  'Formaggio spalmabile light': ['philadelphia', 'philadelphia light', 'formaggio spalmabile', 'crema di formaggio'],
  'Robiola': ['robiola osella'],
  'Stracchino': ['formaggio molle', 'crescenza stracchino'],
  'Budino proteico': ['milk pro', 'muller milk pro', 'müller milk pro', 'protein pudding', 'ehrmann', 'high protein pudding'],
  'Milk Pro budino proteico': ['milk pro', 'muller', 'müller', 'protein pudding'],
  'Milk Pro drink proteico': ['milk pro', 'muller', 'müller', 'protein drink'],
  'High Protein Pudding': ['milk pro', 'protein pudding', 'budino proteico'],
  'High Protein Drink': ['milk pro', 'protein drink', 'bevanda proteica'],
  'Yogurt proteico': ['lindahls', 'arla protein', 'danone protein', 'yogurt high protein', 'skyr proteico'],
  'Skyr': ['yogurt islandese', 'skyr bianco'],
  'Proteine in polvere': ['whey', 'proteine whey', 'siero del latte', 'protein powder'],
  'Proteine isolate': ['whey isolate', 'isolate', 'proteine isolate whey'],
  'Barretta proteica': ['protein bar', 'barretta protein', 'quest bar', 'grenade'],
  'Nutella': ['crema di nocciole', 'ferrero nutella'],
  'Crema di nocciole': ['nutella', 'crema spalmabile al cioccolato'],
  'Biscotti dell\'infanzia': ['plasmon', 'biscotti plasmon', 'biscotti per bambini'],
  'Cereali per colazione': ['kellogg', "kellogg's", 'special k', 'cheerios', 'weetabix', 'fiocchi di cereali'],
  'Corn flakes': ['kellogg', 'fiocchi di mais', 'cereali'],
  'Coca-Cola': ['coca cola', 'coke', 'cola'],
  'Energy drink': ['red bull', 'redbull', 'monster', 'bevanda energetica'],
  'Tè freddo': ['estathe', 'the freddo', 'ice tea'],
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
  'Yogurt greco 0%': ['yogurt greco magro', 'greco 0', 'fage 0'],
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

// Match a confini di parola: "cola" non trova cioccolato/rucola,
// "crema" non trova scremato, "chia" non trova chiarificato.
function contieneParole(testo, frase) {
  return testo === frase || testo.startsWith(`${frase} `)
    || testo.includes(` ${frase} `) || testo.endsWith(` ${frase}`);
}
function parolaInizia(testo, parola) {
  return testo.split(' ').some((p) => p.startsWith(parola));
}

export function cercaAlimenti(ricerca, alimenti, limite = 8) {
  const query = normalizzaTesto(ricerca);
  if (!query) return [];
  const parole = query.split(' ').filter((p) => p && !STOPWORD.has(p));
  return (alimenti || [])
    .map((alimento) => {
      const nome = normalizzaTesto(alimento.nome);
      const alias = (ALIAS_ALIMENTI[alimento.nome] || []).map((a) => ({ testo: a, norm: normalizzaTesto(a) }));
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
      const priorita = prioritaAlimento(alimento.nome, ricerca);
      // Le voci preferite per una ricerca generica entrano anche se il
      // nome non contiene la parola cercata (es. "frutta" -> Banana):
      // priorità, mai esclusione delle altre voci.
      if (!punteggio && priorita.preferito !== Infinity) punteggio = 70;
      const esatto = nome === query;
      const paroleNome = nome.split(' ').filter(Boolean).length;
      const semplicita = paroleNome <= 2 ? 3 : paroleNome >= 5 ? -3 : 0;
      const vantaggioComune = priorita.comune === Infinity
        ? 0
        : Math.max(2, 8 - Math.floor(priorita.comune / 8));
      const punteggioOrdinamento = punteggio + vantaggioComune + semplicita
        - priorita.penalita * 7;
      return { alimento, punteggio, punteggioOrdinamento, motivo, priorita, esatto };
    })
    .filter((r) => r.punteggio > 0)
    .sort((a, b) => {
      // Ricerca specifica: la voce esatta resta prima. Eccezione
      // "olio": l'EVO deve stare sopra anche a un eventuale "Olio".
      const esattoA = a.esatto && query !== 'olio' ? 0 : 1;
      const esattoB = b.esatto && query !== 'olio' ? 0 : 1;
      return esattoA - esattoB
        || a.priorita.preferito - b.priorita.preferito
        || b.punteggioOrdinamento - a.punteggioOrdinamento
        || a.priorita.comune - b.priorita.comune
        || a.alimento.nome.localeCompare(b.alimento.nome, 'it');
    })
    .slice(0, limite);
}
