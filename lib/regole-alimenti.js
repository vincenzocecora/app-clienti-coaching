// Regole uniche alimenti (audit 21 punti, Blocco A): nomi base/marca,
// formula energetica, validazione creati/web/barcode, target completo.
// Una sola definizione: database, web, barcode, creazione manuale e
// modifica personalizzati passano tutti da qui, senza copie locali.

export function normalizzaNomeAlimento(testo) {
  return String(testo || '')
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/[^a-z0-9%]+/g, ' ')
    .trim()
    .replace(/\s+/g, ' ');
}

const PAROLE_CRUDO = new Set(['crudo', 'cruda', 'crudi', 'crude']);

// Tutto è a crudo: il marcatore sparisce dai nomi base e dalle
// classificazioni. Eccezione vera: Prosciutto crudo (prodotto).
export function pulisciNomeBase(nome) {
  const pulito = String(nome || '').trim().replace(/\s+/g, ' ');
  if (/^prosciutto crudo/i.test(pulito)) return pulito;
  return pulito
    .replace(/\s*\((?:crudo|cruda|crudi|crude)\)\s*$/i, '')
    .replace(/\s+(?:crudo|cruda|crudi|crude)\s*$/i, '')
    .trim();
}

function senzaMarca(testo, marca) {
  let risultato = ` ${String(testo || '').trim()} `;
  const marcaPulita = String(marca || '').trim();
  const varianti = [marcaPulita];
  // Marca composta ("Müller Milk Pro", "Danone HiPRO"): nel nome
  // storico può comparire solo la parte distintiva ("Milk Pro").
  const paroleMarca = marcaPulita.split(/\s+/).filter(Boolean);
  if (paroleMarca.length > 1) {
    varianti.push(paroleMarca.slice(1).join(' '));
    varianti.push(paroleMarca[0]);
  }
  varianti.filter(Boolean).sort((a, b) => b.length - a.length).forEach((variante) => {
    const escaped = variante.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
    risultato = risultato.replace(new RegExp(`\\s${escaped}(?=\\s|[-–—/]|$)`, 'gi'), ' ');
    risultato = risultato.replace(new RegExp(`^\\s${escaped}(?=\\s|[-–—/])`, 'i'), ' ');
  });
  return risultato.replace(/\s+/g, ' ').replace(/^[-–—/·,]+\s*/, '').replace(/\s*[-–—/·,]+$/, '').trim();
}

const SINONIMI_TIPO = {
  cornetto: ['croissant', 'cornetti'],
  'gelato cono': ['cono'],
  'olio di sesamo': ['sesame', 'oil', 'toasted'],
  'olio di cocco': ['kokosol', 'coconut'],
  'bevanda alla cola': ['cola'],
  'crema di nocciole': ['nocciolata'],
};

// Nome marca unico: "Alimento/tipo [variante] · Marca".
// La variante resta solo se distingue davvero il prodotto: parole già
// nel tipo, marca ripetuta, parentesi-classificazione e "crudo"
// spariscono; gusto/formato/linea restano per evitare collisioni.
export function nomeAlimentoMarca({ nome, marca, alimentoBase }) {
  const base = pulisciNomeBase(alimentoBase || '');
  const marcaPulita = String(marca || '').trim().replace(/\s+/g, ' ');
  let descrittore = String(nome || '').trim().replace(/\s+/g, ' ');
  // Vecchio formato web "Prodotto (Marca)".
  if (marcaPulita) {
    const escaped = marcaPulita.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
    descrittore = descrittore.replace(new RegExp(`\\s*\\(${escaped}\\)\\s*$`, 'i'), '');
  }
  // Parentesi finale = vecchia classificazione "(pasta cruda)",
  // "(yogurt greco)": non fa parte del nome prodotto.
  descrittore = descrittore.replace(/\s*\([^)]*\)\s*$/, '').trim();
  descrittore = senzaMarca(descrittore, marcaPulita);
  descrittore = descrittore
    .split(/\s+/)
    .filter((parola) => !PAROLE_CRUDO.has(normalizzaNomeAlimento(parola)))
    .join(' ')
    .replace(/\s+/g, ' ')
    .trim();

  if (!base) return marcaPulita ? `${descrittore} · ${marcaPulita}` : descrittore;
  if (!marcaPulita) return base;

  const baseNorm = normalizzaNomeAlimento(base);
  const paroleBase = new Set(baseNorm.split(' ').filter(Boolean));
  const sinonimi = new Set(SINONIMI_TIPO[baseNorm] || []);
  const descNorm = normalizzaNomeAlimento(descrittore);
  const paroleDesc = descNorm.split(' ').filter(Boolean);
  const extra = descrittore.split(/\s+/).filter((parola) => {
    const norm = normalizzaNomeAlimento(parola);
    return norm && !paroleBase.has(norm) && !sinonimi.has(norm)
      && !['di', 'de', 'al', 'alla', 'in', 'con', 'e', 'a', 'da', 'il', 'la', 'lo', 'le'].includes(norm);
  });

  let tipo;
  if (!descrittore || paroleDesc.every((p) => paroleBase.has(p) || sinonimi.has(p))) {
    tipo = base;
  } else if (descNorm === baseNorm || descNorm.startsWith(`${baseNorm} `)) {
    // Il descrittore contiene già tipo+variante ("Yogurt greco 0% Total").
    tipo = descrittore.charAt(0).toUpperCase() + descrittore.slice(1);
  } else if (extra.length) {
    tipo = `${base} ${extra.join(' ')}`;
  } else {
    tipo = base;
  }
  tipo = pulisciNomeBase(tipo.replace(/\s+/g, ' ').trim());
  return `${tipo} · ${marcaPulita}`;
}

// Firma per risolvere snapshot vecchi col nome precedente: insieme di
// parole senza "crudo", parentesi, punteggiatura e posizione marca.
export function firmaNomeAlimento(nome) {
  return [...new Set(normalizzaNomeAlimento(nome).split(' ')
    .filter((p) => p && !PAROLE_CRUDO.has(p)))].sort().join(' ');
}

const numero = (v) => {
  if (v === undefined || v === null || v === '') return null;
  const n = typeof v === 'number' ? v : parseFloat(String(v).replace(',', '.'));
  return Number.isFinite(n) ? n : null;
};

// Energia da macro: carboidrati disponibili 4, proteine 4, grassi 9,
// fibre 2, polioli 2,4 (sono dentro i carboidrati in etichetta),
// alcol 7. Nessun arrotondamento dei valori di partenza.
export function kcalDaValori({ c, p, g, fibre = 0, polioli = 0, alcol = 0 } = {}) {
  const carboidrati = numero(c) || 0;
  const polioliG = Math.min(carboidrati, numero(polioli) || 0);
  return 4 * (carboidrati - polioliG) + 2.4 * polioliG
    + 4 * (numero(p) || 0) + 9 * (numero(g) || 0)
    + 2 * (numero(fibre) || 0) + 7 * (numero(alcol) || 0);
}

export function targetMacroCompleto(target) {
  if (!target) return false;
  const c = numero(target.c);
  const p = numero(target.p);
  const g = numero(target.g);
  const kcal = numero(target.kcal) ?? kcalDaValori({ c, p, g });
  return c > 0 && p > 0 && g > 0 && kcal > 0;
}

const CAMPI_NUMERICI = [
  ['kcal', 'Kcal', 900], ['c', 'Carboidrati', 100], ['p', 'Proteine', 100],
  ['g', 'Grassi', 100], ['zuccheri', 'Zuccheri', 100],
  ['grassiSaturi', 'Grassi saturi', 100], ['fibre', 'Fibre', 80],
  ['polioli', 'Polioli', 100], ['alcol', 'Alcol', 100],
  ['sodioMg', 'Sodio', 40000], ['potassioMg', 'Potassio', 12000],
];

function decimaliDi(valore) {
  const testo = String(valore).trim().replace(',', '.');
  if (/e/i.test(testo)) return Infinity;
  const parti = testo.split('.');
  return parti.length > 1 ? parti[1].replace(/0+$/, '').length : 0;
}

// Deriva l'alimento base da nome/generico/categorie confrontando con
// le basi esistenti (passate dal chiamante: niente import circolare).
// Vince la base più lunga contenuta nel testo; sinonimi solo dove il
// nome commerciale non contiene la base ("olio extra vergine" -> EVO).
const SINONIMI_BASE = [
  [/olio extra ?vergine|extra virgin olive/, 'Olio EVO'],
  [/olio di sesamo|sesame oil/, 'Olio di sesamo'],
  [/olio di cocco|coconut oil/, 'Olio di cocco'],
  [/yogurt greco/, 'Yogurt greco 0%'],
  [/protein pudding|budino proteico/, 'Budino proteico'],
  [/protein drink|bevanda proteica/, 'Bevanda proteica'],
  [/crema di nocciole|hazelnut spread/, 'Crema di nocciole'],
  [/burro di arachidi|peanut butter/, 'Burro di arachidi'],
  [/tonno al naturale|tuna in water/, 'Tonno al naturale'],
  [/tonno sott ?olio|tuna in oil/, "Tonno sott'olio"],
  [/fiocchi di avena|oat flakes/, 'Avena'],
  [/panna fresca|fresh cream/, 'Panna fresca'],
  [/latte senza lattosio.*1%|lactose free milk 1/, 'Latte senza lattosio 1%'],
  [/latte senza lattosio.*(scremato|0[.,]1)|skimmed lactose free/, 'Latte senza lattosio scremato'],
];

export function derivaAlimentoBase({ nome, nomeGenerico, categorie } = {}, basi = []) {
  const testi = [nome, nomeGenerico, ...(categorie || [])]
    .map((t) => normalizzaNomeAlimento(String(t || '').replace(/^en:/, '').replace(/-/g, ' ')))
    .filter(Boolean);
  const testo = testi.join(' ');
  let migliore = '';
  (basi || []).forEach((base) => {
    const pulita = pulisciNomeBase(base);
    const norm = normalizzaNomeAlimento(pulita);
    if (norm && testi.some((t) => t === norm || t.startsWith(`${norm} `) || t.includes(` ${norm} `) || t.endsWith(` ${norm}`))) {
      if (pulita.length > migliore.length) migliore = pulita;
    }
  });
  if (migliore) return migliore;
  const sinonimo = SINONIMI_BASE.find(([regex, base]) => regex.test(testo)
    && (basi || []).some((b) => pulisciNomeBase(b) === base));
  return sinonimo ? sinonimo[1] : '';
}

// Validazione unica per alimenti creati a mano, da web, da codice a
// barre e modifiche dei personalizzati. Precisione conservata (mai
// arrotondata), plausibilità per 100g, formula con fibre/polioli/
// alcol, tipo/base/fonte/URL coerenti con l'origine.
// origine: 'manuale' | 'web' | 'barcode' | 'modifica'
export function validaAlimento(alimento, { origine = 'manuale', basi = [] } = {}) {
  const errori = [];
  const sorgente = alimento || {};
  const nome = String(sorgente.nome || '').trim().replace(/\s+/g, ' ');
  if (nome.length < 2) errori.push('Scrivi il nome dell’alimento.');
  if (nome.length > 90) errori.push('Nome troppo lungo: massimo 90 caratteri.');
  if (/\b(?:crudo|cruda|crudi|crude)\b/i.test(nome) && !/^prosciutto crudo/i.test(nome)) {
    errori.push('Togli “crudo” dal nome: i valori sono già a crudo.');
  }
  if (/\([^)]*\)\s*$/.test(nome) && origine !== 'modifica') {
    errori.push('Usa il formato “Alimento · Marca”, senza marca tra parentesi.');
  }

  const valori = {};
  CAMPI_NUMERICI.forEach(([chiave, etichetta, massimo]) => {
    const grezzo = sorgente[chiave];
    if (grezzo === undefined || grezzo === null || grezzo === '') return;
    if (decimaliDi(grezzo) > 4) {
      errori.push(`${etichetta}: troppi decimali, copia il valore esatto dell’etichetta.`);
      return;
    }
    const n = numero(grezzo);
    if (n === null || n < 0) {
      errori.push(`${etichetta}: inserisci un numero valido non negativo.`);
      return;
    }
    if (n > massimo) errori.push(`${etichetta}: valore non plausibile per 100g.`);
    valori[chiave] = n;
  });
  ['c', 'p', 'g'].forEach((chiave) => {
    if (valori[chiave] === undefined) {
      const etichetta = CAMPI_NUMERICI.find(([k]) => k === chiave)[1];
      errori.push(`${etichetta}: valore mancante, aggiungilo per continuare.`);
    }
  });
  if (errori.length) return { alimento: null, errori };

  const somma = valori.c + valori.p + valori.g + (valori.fibre || 0);
  if (somma > 101) errori.push('Carboidrati, proteine, grassi e fibre superano 100g: controlla i valori per 100g.');
  if (valori.zuccheri !== undefined && valori.zuccheri > valori.c + 0.11) {
    errori.push('Gli zuccheri non possono superare i carboidrati.');
  }
  if (valori.grassiSaturi !== undefined && valori.grassiSaturi > valori.g + 0.11) {
    errori.push('I grassi saturi non possono superare i grassi.');
  }
  if (valori.polioli !== undefined && valori.polioli > valori.c + 0.11) {
    errori.push('I polioli non possono superare i carboidrati.');
  }

  const kcalFormula = kcalDaValori(valori);
  if (valori.kcal === undefined) {
    valori.kcal = Math.round(kcalFormula * 1000) / 1000;
  } else {
    // Tolleranza etichetta: arrotondamenti, acidi organici e fibre
    // dichiarate con convenzioni diverse restano accettati; gli
    // errori grossolani (valore per porzione, cifra sbagliata) no.
    const tolleranza = Math.max(45, valori.kcal * 0.15);
    if (Math.abs(valori.kcal - kcalFormula) > tolleranza) {
      errori.push('Kcal non coerenti con carboidrati, proteine e grassi per 100g: controlla i valori.');
    }
  }
  if (errori.length) return { alimento: null, errori };

  const marca = String(sorgente.marca || '').trim().replace(/\s+/g, ' ');
  let alimentoBase = pulisciNomeBase(sorgente.alimentoBase || '');
  if (!alimentoBase) {
    alimentoBase = derivaAlimentoBase(
      { nome: sorgente.nomeBase || nome, nomeGenerico: sorgente.nomeGenerico, categorie: sorgente.categorie },
      basi,
    );
  }
  let tipo = sorgente.tipo || '';
  let fonte = sorgente.fonte || '';
  let fonteUrl = sorgente.fonteUrl || '';

  if (origine === 'web' || origine === 'barcode') {
    fonte = 'Open Food Facts';
    if (!/^https:\/\/(?:it\.|world\.)?openfoodfacts\.org\/product\/[0-9A-Za-z-]+\/?$/.test(fonteUrl)) {
      errori.push('Fonte Open Food Facts mancante o non valida: prodotto non utilizzabile.');
    }
    tipo = marca ? 'marca' : 'base';
    if (!alimentoBase) alimentoBase = pulisciNomeBase(sorgente.nomeBase || nome);
  } else if (origine === 'manuale') {
    tipo = 'personalizzato';
    fonte = 'Creato';
    fonteUrl = '';
    if (!alimentoBase) alimentoBase = pulisciNomeBase(nome);
  } else {
    // Modifica di un personalizzato esistente: tipo/fonte/URL già
    // salvati restano, non si inventa una fonte nuova.
    tipo = tipo || 'personalizzato';
    fonte = fonte || 'Creato';
    if (!alimentoBase) alimentoBase = pulisciNomeBase(nome);
  }
  if (tipo === 'marca' && !marca) errori.push('Marca mancante per un alimento di marca.');
  if (!alimentoBase) errori.push('Alimento base mancante.');
  if (errori.length) return { alimento: null, errori };

  const nomeFinale = tipo === 'marca'
    ? nomeAlimentoMarca({ nome: sorgente.nomeBase || nome, marca, alimentoBase })
    : pulisciNomeBase(nome);
  const pulito = {
    ...sorgente,
    nome: nomeFinale,
    ...valori,
    tipo,
    alimentoBase,
    fonte,
  };
  if (marca) pulito.marca = marca; else delete pulito.marca;
  if (fonteUrl) pulito.fonteUrl = fonteUrl; else delete pulito.fonteUrl;
  delete pulito.nomeBase;
  delete pulito.nomeGenerico;
  delete pulito.categorie;
  return { alimento: pulito, errori: [] };
}
