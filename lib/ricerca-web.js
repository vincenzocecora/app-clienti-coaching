// Ordinamento e completamento dei risultati "Cerca sul web".
//
// Regola Vincenzo (2026-12-17): prima gli alimenti semplici, naturali e
// generici con nome vicino alla ricerca; dopo i prodotti di marca e più
// elaborati. I valori arrivati dal web non si modificano: si possono
// aggiungere manualmente soltanto gli elementi mancanti.
// In più (2026-12-17): alimenti semplici/più usati nelle diete prima
// di varianti rare/di marca; cercando "olio" l'Olio EVO è sempre
// primo, anche davanti a un generico "Olio" o ad altri oli di marca.

import { eRicercaGenericaConPreferiti, normalizzaPriorita, prioritaAlimento } from './priorita-alimenti.js';
import { derivaAlimentoBase, nomeAlimentoMarca, pulisciNomeBase, validaAlimento } from './regole-alimenti.js';
import { extraDaOpenFoodFacts } from './nutrienti.js';
import { numeroWeb } from './numeri-non-negativi.js';

const PAROLE_VUOTE = new Set([
  'a', 'al', 'alla', 'con', 'da', 'del', 'della', 'di', 'e', 'il', 'in',
  'la', 'le', 'lo', 'of', 'the', 'un', 'una',
]);

// Termini che indicano un prodotto elaborato. Se l'utente li cerca
// esplicitamente (es. "succo di mandarino") non vengono penalizzati.
const TERMINI_ELABORATI = new Set([
  'aromatizzato', 'aromatizzata', 'barretta', 'bevanda', 'bibita', 'biscotti',
  'brioche', 'budino', 'capsule', 'caramelle', 'cereali', 'cheesecake',
  'chips', 'cioccolato', 'concentrato', 'condimento', 'confettura',
  'cornetto', 'crema', 'crostata', 'dessert', 'dolce', 'dressing', 'energy',
  'estratto', 'gelato', 'glassa', 'granola', 'gusto', 'istantaneo',
  'istantanea', 'marmellata', 'mix', 'muesli', 'muffin', 'nettare',
  'polvere', 'preparato', 'proteica', 'proteiche', 'proteici', 'proteico',
  'pudding', 'purea', 'ripieno', 'salsa', 'sciroppo', 'snack', 'soda',
  'sorbetto', 'succo', 'tiramisu', 'topping', 'torta', 'yogurt',
]);

const TERMINI_SEMPLICI = new Set([
  'bio', 'biologica', 'biologico', 'cruda', 'crudo', 'fresca', 'fresche',
  'freschi', 'fresco', 'frutta', 'frutto', 'intera', 'intero', 'naturale',
  'naturali', 'ortaggio', 'verdura',
]);

const CATEGORIE_SEMPLICI = [
  'en:fresh-foods', 'en:fruits', 'en:vegetables', 'en:legumes', 'en:nuts',
  'en:seeds', 'en:meats', 'en:fishes', 'en:eggs', 'en:milks',
];

const CATEGORIE_ELABORATE = [
  'en:beverages', 'en:juices', 'en:fruit-juices', 'en:sodas', 'en:snacks',
  'en:desserts', 'en:spreads', 'en:biscuits', 'en:cakes', 'en:ice-creams',
  'en:confectioneries', 'en:sweeteners', 'en:sauces', 'en:prepared-meals',
  'en:breakfast-cereals', 'en:dietary-supplements',
];

// Sinonimi vicini: la voce esatta resta prima, il sinonimo semplice viene
// comunque prima di succhi/bevande/prodotti elaborati di marca.
const SINONIMI = {
  mandarin: 'agrumi-mandarino',
  clementin: 'agrumi-mandarino',
  tangerin: 'agrumi-mandarino',
  mandaranci: 'agrumi-mandarino',
};

export const normalizzaTestoWeb = normalizzaPriorita;

function radice(parola) {
  let p = parola;
  if (p.length <= 3) return p;
  if (p.endsWith('che')) p = `${p.slice(0, -3)}c`;
  else if (p.endsWith('ghe')) p = `${p.slice(0, -3)}g`;
  else if (/(ia|ie|io|ii)$/.test(p)) p = `${p.slice(0, -2)}i`;
  if (p.length > 4 && /[aeiou]$/.test(p)) p = p.slice(0, -1);
  return p;
}

function parole(testo, conRadici = true) {
  return normalizzaTestoWeb(testo)
    .split(' ')
    .filter((p) => p && !PAROLE_VUOTE.has(p))
    .map((p) => (conRadici ? radice(p) : p));
}

function chiaveSinonimo(parola) {
  return SINONIMI[parola] || parola;
}

function sequenzaUguale(a, b, sinonimi = false) {
  if (a.length !== b.length) return false;
  return a.every((p, i) => (sinonimi ? chiaveSinonimo(p) === chiaveSinonimo(b[i]) : p === b[i]));
}

function contieneSequenza(paroleNome, paroleRicerca, sinonimi = false) {
  if (!paroleRicerca.length || paroleRicerca.length > paroleNome.length) return -1;
  for (let i = 0; i <= paroleNome.length - paroleRicerca.length; i += 1) {
    if (sequenzaUguale(paroleNome.slice(i, i + paroleRicerca.length), paroleRicerca, sinonimi)) return i;
  }
  return -1;
}

function punteggioNome(nome, ricerca) {
  const nomeParole = parole(nome);
  const ricercaParole = parole(ricerca);
  if (!nomeParole.length || !ricercaParole.length) return 0;
  const extra = Math.max(0, nomeParole.length - ricercaParole.length);

  if (sequenzaUguale(nomeParole, ricercaParole)) return 1000;
  if (contieneSequenza(nomeParole, ricercaParole) === 0) return 930 - extra * 18;
  if (sequenzaUguale(nomeParole, ricercaParole, true)) return 900;
  const posizione = contieneSequenza(nomeParole, ricercaParole);
  if (posizione > 0) return 790 - posizione * 25 - extra * 18;
  const posizioneSinonimo = contieneSequenza(nomeParole, ricercaParole, true);
  if (posizioneSinonimo === 0) return 850 - extra * 18;
  if (posizioneSinonimo > 0) return 710 - posizioneSinonimo * 25 - extra * 18;

  const tuttePresenti = ricercaParole.every((p) => nomeParole.includes(p));
  if (tuttePresenti) return 720 - extra * 20;
  const sinonimiPresenti = ricercaParole.every(
    (p) => nomeParole.some((n) => chiaveSinonimo(n) === chiaveSinonimo(p)),
  );
  if (sinonimiPresenti) return 650 - extra * 20;
  const prefisso = ricercaParole.every(
    (p) => nomeParole.some((n) => n.startsWith(p) || p.startsWith(n)),
  );
  if (prefisso) return 540 - extra * 15;
  if (normalizzaTestoWeb(nome).includes(normalizzaTestoWeb(ricerca))) return 430;
  return 0;
}

export function punteggioRisultatoWeb(risultato, ricerca, indice = 0) {
  const nomeBase = risultato.nomeBase || risultato.nome || '';
  const nomeGenerico = risultato.nomeGenerico || '';
  const marca = risultato.marca || '';
  const categorie = risultato.categorie || [];
  const ricercaNormale = normalizzaTestoWeb(ricerca);
  const paroleRicerca = new Set(parole(ricerca, false));
  const paroleNome = parole(`${nomeBase} ${nomeGenerico}`, false);

  let punteggio = Math.max(
    punteggioNome(nomeBase, ricerca),
    nomeGenerico ? punteggioNome(nomeGenerico, ricerca) - 25 : 0,
  );

  const elaborati = [...new Set(paroleNome.filter(
    (p) => TERMINI_ELABORATI.has(p) && !paroleRicerca.has(p),
  ))];
  punteggio -= Math.min(520, elaborati.length * 270);
  if (categorie.some((c) => CATEGORIE_ELABORATE.includes(c))) punteggio -= 300;
  else if (categorie.some((c) => CATEGORIE_SEMPLICI.includes(c))) punteggio += 75;

  if (paroleNome.some((p) => TERMINI_SEMPLICI.has(p))) punteggio += 35;

  const marcaCercata = marca && ricercaNormale.includes(normalizzaTestoWeb(marca));
  if (!marca) punteggio += 185;
  else if (!marcaCercata) punteggio -= 175;

  // Priorità semplici/più usati nelle diete. Il nome generico aiuta a
  // riconoscere la voce (es. "Olio extravergine di oliva") anche se il
  // nome commerciale è diverso.
  const priorita = prioritaAlimento(`${nomeBase} ${nomeGenerico}`, ricerca);
  if (priorita.preferito !== Infinity) punteggio += 1600 - priorita.preferito * 260;
  if (priorita.comune !== Infinity) punteggio += Math.max(30, 190 - priorita.comune * 3);
  punteggio -= Math.min(240, priorita.penalita * 85);

  // Ricerca specifica: la voce esatta non viene scavalcata dalla
  // priorità generale. Per le ricerche generiche con preferiti
  // (es. "olio") vale invece l'ordine dei preferiti.
  if (normalizzaTestoWeb(nomeBase) === ricercaNormale
    && !eRicercaGenericaConPreferiti(ricerca)) punteggio += 520;

  // A parità di semplicità, un risultato più completo è più utile; la
  // completezza non deve però far passare un prodotto elaborato davanti
  // all'alimento semplice/generico.
  ['c', 'p', 'g'].forEach((k) => {
    if (risultato[k] === null || risultato[k] === undefined) punteggio -= 12;
  });
  if (risultato.kcal === null || risultato.kcal === undefined) punteggio -= 5;

  // Stabilità: a parità resta l'ordine di rilevanza Open Food Facts.
  return punteggio - indice / 1000;
}

export function ordinaRisultatiWeb(risultati, ricerca) {
  return [...(risultati || [])]
    .map((risultato, indice) => ({
      risultato,
      punteggio: punteggioRisultatoWeb(risultato, ricerca, indice),
      indice,
    }))
    .sort((a, b) => b.punteggio - a.punteggio || a.indice - b.indice)
    .map(({ risultato }) => risultato);
}

export const CAMPI_WEB = [
  { chiave: 'kcal', etichetta: 'Kcal', unita: 'kcal' },
  { chiave: 'c', etichetta: 'Carboidrati', unita: 'g', obbligatorio: true },
  { chiave: 'zuccheri', etichetta: 'di cui zuccheri', unita: 'g' },
  { chiave: 'p', etichetta: 'Proteine', unita: 'g', obbligatorio: true },
  { chiave: 'g', etichetta: 'Grassi', unita: 'g', obbligatorio: true },
  { chiave: 'grassiSaturi', etichetta: 'di cui saturi', unita: 'g' },
  { chiave: 'fibre', etichetta: 'Fibre', unita: 'g' },
  { chiave: 'polioli', etichetta: 'Polioli', unita: 'g' },
  { chiave: 'alcol', etichetta: 'Alcol', unita: 'g' },
  { chiave: 'sodioMg', etichetta: 'Sodio', unita: 'mg' },
  { chiave: 'potassioMg', etichetta: 'Potassio', unita: 'mg' },
];

function numeroAggiunto(valore) {
  if (valore === undefined || valore === null || String(valore).trim() === '') return null;
  const n = parseFloat(String(valore).replace(',', '.'));
  return Number.isFinite(n) && n >= 0 ? n : NaN;
}

// Costruzione unica alimento da Open Food Facts (ricerca web e
// codice a barre): nome "Alimento/tipo · Marca", base derivata,
// fonte e URL prodotto conservati, valori esatti mai arrotondati.
export function alimentoDaOpenFoodFacts(prodotto, { codice, origine = 'web', basi = [] } = {}) {
  const nomeBase = String(prodotto?.product_name_it || prodotto?.product_name || '').trim();
  const nomeGenerico = String(prodotto?.generic_name_it || prodotto?.generic_name || '').trim();
  const marca = String(prodotto?.brands || '').split(',')[0].trim();
  const categorie = prodotto?.categories_tags || [];
  const nutrimenti = prodotto?.nutriments || {};
  const codiceProdotto = String(codice || prodotto?.code || '').trim();
  const alimentoBase = derivaAlimentoBase({ nome: nomeBase, nomeGenerico, categorie }, basi);
  const nome = marca
    ? nomeAlimentoMarca({ nome: nomeBase, marca, alimentoBase: alimentoBase || pulisciNomeBase(nomeBase) })
    : pulisciNomeBase(nomeBase);
  return {
    nome,
    nomeBase,
    nomeGenerico,
    marca,
    categorie,
    alimentoBase,
    tipo: marca ? 'marca' : 'base',
    fonte: 'Open Food Facts',
    fonteUrl: codiceProdotto ? `https://it.openfoodfacts.org/product/${codiceProdotto}` : '',
    origineEsterna: origine,
    kcal: numeroWeb(nutrimenti['energy-kcal_100g']),
    c: numeroWeb(nutrimenti.carbohydrates_100g),
    p: numeroWeb(nutrimenti.proteins_100g),
    g: numeroWeb(nutrimenti.fat_100g),
    ...extraDaOpenFoodFacts(nutrimenti),
  };
}

// Completa un alimento web senza mai sovrascrivere un valore
// presente: `aggiunte` viene letto solo per le chiavi assenti.
// Precisione conservata; validazione unica plausibilità/formula/
// tipo/base/fonte/URL: valori implausibili bloccati anche dal web.
export function completaAlimentoWeb(scelto, aggiunte = {}, { origine, basi = [] } = {}) {
  const alimento = { ...scelto };
  const errori = [];

  CAMPI_WEB.forEach(({ chiave, etichetta }) => {
    const presente = scelto[chiave] !== undefined && scelto[chiave] !== null && scelto[chiave] !== '';
    if (presente) {
      alimento[chiave] = parseFloat(String(scelto[chiave]).replace(',', '.'));
      return;
    }
    const aggiunto = numeroAggiunto(aggiunte[chiave]);
    if (Number.isNaN(aggiunto)) {
      errori.push(`${etichetta}: inserisci un numero valido.`);
      delete alimento[chiave];
    } else if (aggiunto === null) {
      delete alimento[chiave];
    } else {
      alimento[chiave] = aggiunto;
    }
  });
  if (errori.length) return { alimento: null, errori };
  return validaAlimento(alimento, {
    origine: origine || (scelto.origineEsterna === 'barcode' ? 'barcode' : 'web'),
    basi,
  });
}
