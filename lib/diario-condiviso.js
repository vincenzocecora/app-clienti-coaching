// Diario Calcolatrice unico per cliente, condiviso da tutte le sue
// programmazioni. Il diario resta salvato in dati.diarioAlimentare di
// ogni scheda (stessa copia ovunque) con dati.diarioAlimentareMeta:
// la revisione più alta è la copia canonica, così una scheda rimasta
// indietro (o ripristinata dal Cestino) non fa ricomparire alimenti
// già eliminati. Senza meta (dati vecchi) si fa la migrazione: unione
// di tutti i diari esistenti, senza perdere nessuna giornata.

const oggetto = (v) => (v && typeof v === 'object' && !Array.isArray(v) ? v : {});
const copia = (v) => JSON.parse(JSON.stringify(v ?? null));

// JSON con chiavi ordinate: confronto stabile tra copie del diario.
export function chiaveStabile(v) {
  if (Array.isArray(v)) return `[${v.map(chiaveStabile).join(',')}]`;
  if (v && typeof v === 'object') {
    return `{${Object.keys(v).sort().map((k) => `${JSON.stringify(k)}:${chiaveStabile(v[k])}`).join(',')}}`;
  }
  return JSON.stringify(v ?? null);
}

export const stessoValore = (a, b) => chiaveStabile(a ?? null) === chiaveStabile(b ?? null);

export function revisioneDiario(dati) {
  const r = Number(oggetto(dati).diarioAlimentareMeta?.revisione);
  return Number.isFinite(r) && r > 0 ? r : 0;
}

export function nuovaMetaDiario(metaPrecedente) {
  const precedente = Number(oggetto(metaPrecedente).revisione) || 0;
  const revisione = Math.max(Date.now(), precedente + 1);
  return { versione: 1, revisione, aggiornatoIl: new Date(revisione).toISOString() };
}

// Identità di una voce del diario per l'unione: stessi valori e stessa
// grammatura (100 e "100" sono la stessa voce copiata tra schede).
function chiaveAlimento(alimento) {
  const a = oggetto(alimento);
  const grammi = parseFloat(String(a.grammi ?? '').replace(',', '.'));
  return chiaveStabile({ ...a, grammi: Number.isFinite(grammi) ? grammi : a.grammi ?? null });
}

const PASTI_EXTRA = new Set(['SPUNTINO EXTRA']);

// Unisce le varianti dello stesso giorno (in ordine di priorità: prima
// la programmazione più recente). Nessuna voce si perde: per ogni
// pasto si tiene il numero massimo di occorrenze di ogni alimento
// presente in una variante, così le copie identiche tra schede non si
// duplicano ma due voci uguali inserite davvero restano due. Gli
// SPUNTINO EXTRA diversi restano pasti separati. In conflitto sulla
// riga macro vince la programmazione più recente; il target mostrato
// resta comunque quello della programmazione aperta.
function unisciGiorno(varianti) {
  const giorno = {};
  [...varianti].reverse().forEach((v) => {
    Object.entries(oggetto(v)).forEach(([k, valore]) => {
      if (k !== 'pasti' && k !== 'rigaNome') giorno[k] = copia(valore);
    });
  });
  const rigaNome = varianti.map((v) => oggetto(v).rigaNome).find((n) => typeof n === 'string' && n.trim());
  giorno.rigaNome = rigaNome || '';

  const slot = new Map(); // chiave pasto -> { pasto, alimenti: Map chiave -> { alimento, max } }
  const ordine = [];
  varianti.forEach((variante) => {
    const pasti = Array.isArray(oggetto(variante).pasti) ? variante.pasti : [];
    const occorrenzeExtra = new Map();
    pasti.forEach((pastoGrezzo) => {
      const pasto = oggetto(pastoGrezzo);
      const nome = String(pasto.nome || '').trim() || 'PASTO';
      let chiave;
      if (PASTI_EXTRA.has(nome.toUpperCase())) {
        const contenuto = chiaveStabile((pasto.alimenti || []).map(chiaveAlimento).sort());
        const occorrenza = occorrenzeExtra.get(contenuto) || 0;
        occorrenzeExtra.set(contenuto, occorrenza + 1);
        chiave = `extra:${contenuto}:${occorrenza}`;
      } else {
        chiave = `pasto:${nome.toUpperCase()}`;
      }
      if (!slot.has(chiave)) {
        slot.set(chiave, { pasto: { ...copia(pasto), nome, alimenti: [] }, alimenti: new Map() });
        ordine.push(chiave);
      }
      const destinazione = slot.get(chiave);
      const conteggi = new Map();
      (Array.isArray(pasto.alimenti) ? pasto.alimenti : []).forEach((alimento) => {
        const k = chiaveAlimento(alimento);
        conteggi.set(k, (conteggi.get(k) || 0) + 1);
        if (!destinazione.alimenti.has(k)) {
          destinazione.alimenti.set(k, { alimento: copia(alimento), max: 0 });
        }
      });
      conteggi.forEach((n, k) => {
        const voce = destinazione.alimenti.get(k);
        voce.max = Math.max(voce.max, n);
      });
    });
  });

  giorno.pasti = ordine.map((chiave) => {
    const { pasto, alimenti } = slot.get(chiave);
    const voci = [];
    alimenti.forEach(({ alimento, max }) => {
      for (let i = 0; i < max; i += 1) voci.push(copia(alimento));
    });
    return { ...pasto, alimenti: voci };
  });
  return giorno;
}

// Unione di più diari (priorità dalla prima all'ultima): tutte le
// giornate di tutte le programmazioni, conflitti sullo stesso giorno
// risolti con unisciGiorno senza perdere alimenti.
export function unisciDiari(diari) {
  const variantiPerData = new Map();
  (diari || []).forEach((diario) => {
    Object.entries(oggetto(diario)).forEach(([data, giorno]) => {
      if (!giorno || typeof giorno !== 'object' || Array.isArray(giorno)) return;
      if (!variantiPerData.has(data)) variantiPerData.set(data, []);
      variantiPerData.get(data).push(giorno);
    });
  });
  const unito = {};
  [...variantiPerData.keys()].sort().forEach((data) => {
    unito[data] = unisciGiorno(variantiPerData.get(data));
  });
  return unito;
}

// Copia canonica del diario del cliente dalle sue schede (già in
// ordine di priorità: programmazione più recente prima).
// - Se esiste una revisione, vince la più alta; a parità di revisione
//   con copie diverse (sincronizzazione interrotta) si uniscono.
// - Senza revisione è la migrazione dai vecchi diari per scheda:
//   unione di tutti, poi la stessa copia va propagata ovunque.
export function diarioCanonico(schede) {
  const elenco = (schede || []).filter((s) => s && typeof s === 'object');
  const revisioneMax = Math.max(0, ...elenco.map((s) => revisioneDiario(s.dati)));
  let diario;
  let meta;
  if (revisioneMax > 0) {
    const candidate = elenco.filter((s) => revisioneDiario(s.dati) === revisioneMax);
    diario = unisciDiari(candidate.map((s) => s.dati?.diarioAlimentare));
    const metaCandidata = candidate
      .map((s) => oggetto(s.dati?.diarioAlimentareMeta))
      .find((m) => Number(m.revisione) === revisioneMax) || {};
    const unioneDiversa = candidate.some((s) => !stessoValore(oggetto(s.dati?.diarioAlimentare), diario));
    meta = unioneDiversa
      ? nuovaMetaDiario(metaCandidata)
      : { versione: 1, revisione: revisioneMax, aggiornatoIl: metaCandidata.aggiornatoIl || new Date(revisioneMax).toISOString() };
  } else {
    diario = unisciDiari(elenco.map((s) => s.dati?.diarioAlimentare));
    meta = nuovaMetaDiario(null);
  }
  const daPropagare = elenco.some((s) => (
    !stessoValore(oggetto(s.dati?.diarioAlimentare), diario)
    || revisioneDiario(s.dati) !== meta.revisione
  ));
  return { diario, meta, daPropagare };
}
