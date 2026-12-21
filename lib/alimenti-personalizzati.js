// Alimenti creati dal cliente: unici per cliente e condivisi da
// tutte le sue programmazioni, precedenti e successive. La copia
// resta in dati.alimentiPersonalizzati di ogni scheda con
// dati.alimentiPersonalizzatiMeta: vince la revisione più alta,
// come il diario condiviso, così eliminazioni e modifiche non
// ricompaiono da una programmazione rimasta indietro o dal Cestino.
import { ALIMENTI } from './alimenti.js';
import { arricchisciAlimento } from './nutrienti.js';
import { stessoValore } from './diario-condiviso.js';

const oggetto = (v) => (v && typeof v === 'object' && !Array.isArray(v) ? v : {});
const copia = (v) => JSON.parse(JSON.stringify(v ?? null));

export function chiaveNomeAlimento(nome) {
  return String(nome || '').trim().replace(/\s+/g, ' ').toLowerCase();
}

// Regola Vincenzo 2026-12-21: vietato salvare un alimento creato
// con un nome già esistente, nel database base o tra i creati dal
// cliente, senza distinzione tra maiuscole e minuscole. In modifica
// il nome attuale dell'alimento è escluso dal controllo.
export function erroreNomeAlimentoCreato(nome, personalizzati = [], { escludiNome = '' } = {}) {
  const chiave = chiaveNomeAlimento(nome);
  if (!chiave) return 'Scrivi il nome dell’alimento.';
  const esclusa = chiaveNomeAlimento(escludiNome);
  const base = ALIMENTI.find((a) => chiaveNomeAlimento(a.nome) === chiave);
  if (base && chiave !== esclusa) {
    return `Esiste già un alimento con questo nome nel database: “${base.nome}”. Cambia nome.`;
  }
  const creato = (personalizzati || []).find((a) => (
    chiaveNomeAlimento(a?.nome) === chiave && chiave !== esclusa
  ));
  if (creato) {
    return `Esiste già un alimento creato con questo nome: “${creato.nome}”. Cambia nome.`;
  }
  return '';
}

export function revisioneAlimentiPersonalizzati(dati) {
  const r = Number(oggetto(dati).alimentiPersonalizzatiMeta?.revisione);
  return Number.isFinite(r) && r > 0 ? r : 0;
}

export function nuovaMetaAlimentiPersonalizzati(metaPrecedente) {
  const precedente = Number(oggetto(metaPrecedente).revisione) || 0;
  const revisione = Math.max(Date.now(), precedente + 1);
  return { versione: 1, revisione, aggiornatoIl: new Date(revisione).toISOString() };
}

// Elenco pulito: solo alimenti con nome, niente doppioni per nome
// (vince la prima copia, cioè la programmazione con priorità più
// alta). I vecchi doppioni col database base restano visibili come
// alimenti creati, così il cliente può modificarli o eliminarli;
// i nuovi salvataggi con quel nome sono invece vietati.
export function normalizzaAlimentiPersonalizzati(elenco) {
  const visti = new Set();
  const puliti = [];
  (Array.isArray(elenco) ? elenco : []).forEach((alimento) => {
    const chiave = chiaveNomeAlimento(alimento?.nome);
    if (!chiave || visti.has(chiave)) return;
    visti.add(chiave);
    puliti.push({ ...copia(alimento), nome: String(alimento.nome).trim().replace(/\s+/g, ' ') });
  });
  return puliti;
}

// Copia canonica dalle schede del cliente (priorità: programmazione
// più recente prima, Cestino dopo). Con revisione vince la più alta;
// copie diverse a pari revisione si uniscono. Senza revisione è la
// migrazione: unione di tutte le programmazioni, senza perdere
// alimenti creati in una sola scheda.
export function alimentiPersonalizzatiCanonici(schede) {
  const elenco = (schede || []).filter((s) => s && typeof s === 'object');
  const revisioneMax = Math.max(0, ...elenco.map((s) => revisioneAlimentiPersonalizzati(s.dati)));
  let alimenti;
  let meta;
  if (revisioneMax > 0) {
    const candidate = elenco.filter((s) => revisioneAlimentiPersonalizzati(s.dati) === revisioneMax);
    alimenti = normalizzaAlimentiPersonalizzati(
      candidate.flatMap((s) => (Array.isArray(s.dati?.alimentiPersonalizzati) ? s.dati.alimentiPersonalizzati : [])),
    );
    const metaCandidata = candidate
      .map((s) => oggetto(s.dati?.alimentiPersonalizzatiMeta))
      .find((m) => Number(m.revisione) === revisioneMax) || {};
    const unioneDiversa = candidate.some((s) => !stessoValore(
      normalizzaAlimentiPersonalizzati(s.dati?.alimentiPersonalizzati),
      alimenti,
    ));
    meta = unioneDiversa
      ? nuovaMetaAlimentiPersonalizzati(metaCandidata)
      : { versione: 1, revisione: revisioneMax, aggiornatoIl: metaCandidata.aggiornatoIl || new Date(revisioneMax).toISOString() };
  } else {
    alimenti = normalizzaAlimentiPersonalizzati(
      elenco.flatMap((s) => (Array.isArray(s.dati?.alimentiPersonalizzati) ? s.dati.alimentiPersonalizzati : [])),
    );
    meta = nuovaMetaAlimentiPersonalizzati(null);
  }
  const daPropagare = elenco.some((s) => (
    !stessoValore(normalizzaAlimentiPersonalizzati(s.dati?.alimentiPersonalizzati), alimenti)
    || revisioneAlimentiPersonalizzati(s.dati) !== meta.revisione
  ));
  return { alimenti, meta, daPropagare };
}

const numeroValore = (v) => {
  const n = parseFloat(String(v ?? '').replace(',', '.'));
  return Number.isFinite(n) ? n : null;
};

// Modifica nome/valori di un alimento creato. Kcal vuote = calcolate
// dai macro; valori negativi o non numerici rifiutati. Gli extra già
// noti (zuccheri, saturi, fibre, sodio, potassio) restano, ma non
// possono superare i nuovi macro: l'arricchimento li riallinea.
export function modificaAlimentoPersonalizzato(originale, { nome, kcal, c, p, g }) {
  const carboidrati = numeroValore(c);
  const proteine = numeroValore(p);
  const grassi = numeroValore(g);
  const calorie = kcal === '' || kcal === null || kcal === undefined ? null : numeroValore(kcal);
  if ([carboidrati, proteine, grassi].some((v) => v === null || v < 0)
    || (calorie !== null && calorie < 0)) {
    return { errore: 'Inserisci valori numerici non negativi per kcal, carboidrati, proteine e grassi.' };
  }
  const modificato = {
    ...copia(originale || {}),
    nome: String(nome || '').trim().replace(/\s+/g, ' '),
    kcal: calorie === null ? Math.round(carboidrati * 4 + proteine * 4 + grassi * 9) : calorie,
    c: carboidrati,
    p: proteine,
    g: grassi,
  };
  // Derivati ricalcolati dall'arricchimento, mai valori vecchi.
  delete modificato.grassiInsaturi;
  delete modificato.carboidratiComplessi;
  delete modificato.proteineNobili;
  return { alimento: arricchisciAlimento(modificato) };
}
