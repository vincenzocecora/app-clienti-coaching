// Diario Calcolatrice unico per cliente, condiviso da tutte le sue
// programmazioni. Il diario resta salvato in dati.diarioAlimentare di
// ogni scheda (stessa copia ovunque) con dati.diarioAlimentareMeta:
// la revisione più alta è la copia canonica, così una scheda rimasta
// indietro (o ripristinata dal Cestino) non fa ricomparire alimenti
// già eliminati. Senza meta (dati vecchi) si fa la migrazione: unione
// di tutti i diari esistenti, senza perdere nessuna giornata.
// Gli alimenti sono condivisi, ma l'obiettivo macro di ogni giornata
// appartiene al periodo selezionato: una data di settembre mostra i
// macro della programmazione attiva a settembre anche se il diario
// viene aperto dalla programmazione di dicembre. Per questo ogni
// giornata salvata conserva uno snapshot targetMacro delle righe di
// quel periodo; le giornate vecchie senza snapshot lo ricavano dalla
// programmazione attiva in quella data.

import { dataItalianaInIso, dataIsoValida } from './date-orari.js';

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


const numeroMacro = (v) => {
  const n = parseFloat(String(v ?? '').replace(',', '.'));
  return Number.isFinite(n) ? n : 0;
};

// Data programmazione in ISO (accetta anche DD-MM-YYYY / DD/MM/YYYY).
export function dataProgrammazioneIso(scheda) {
  const valore = String(scheda?.dati?.dataScheda || scheda?.dataScheda || '').trim();
  // Solo date esistenti (29-02 solo bisestile): le altre escluse.
  if (dataIsoValida(valore.slice(0, 10))) return valore.slice(0, 10);
  return dataItalianaInIso(valore);
}

// Righe macro ripulite per lo snapshot: nome, target kcal e C/P/G.
// Il target si ricalcola dai macro quando presenti (P×4 + C×4 + G×9),
// come nel resto dell'app.
export function righeMacroSnapshot(righe) {
  return (Array.isArray(righe) ? righe : [])
    .map((riga) => {
      const r = oggetto(riga);
      const proteine = numeroMacro(r.proteine);
      const carboidrati = numeroMacro(r.carboidrati);
      const grassi = numeroMacro(r.grassi);
      const calcolato = proteine * 4 + carboidrati * 4 + grassi * 9;
      return {
        nome: String(r.nome || '').trim(),
        target: calcolato || numeroMacro(r.target) || '',
        proteine: r.proteine ?? '',
        carboidrati: r.carboidrati ?? '',
        grassi: r.grassi ?? '',
      };
    })
    .filter((r) => r.nome || numeroMacro(r.target) || numeroMacro(r.proteine) || numeroMacro(r.carboidrati) || numeroMacro(r.grassi));
}

// Periodi macro del cliente, dal più vecchio al più recente: ogni
// programmazione vale dalla sua dataScheda fino al giorno prima
// della programmazione successiva. A parità di data vince la scheda
// creata più tardi (ultima in ordine cronologico di creazione).
export function periodiMacroDaSchede(schede) {
  const periodi = (schede || [])
    .filter((s) => s && typeof s === 'object' && !s.dati?.cestinata)
    .map((scheda) => ({
      schedaId: scheda.id ?? null,
      dataProgrammazione: dataProgrammazioneIso(scheda),
      righe: righeMacroSnapshot(scheda.dati?.kcal),
      creatoIl: new Date(scheda.created_at || 0).getTime() || 0,
    }))
    .filter((periodo) => periodo.dataProgrammazione && periodo.righe.length)
    .sort((a, b) => a.dataProgrammazione.localeCompare(b.dataProgrammazione) || a.creatoIl - b.creatoIl);
  // Stessa data di inizio: resta solo l'ultima creata.
  return periodi.filter((periodo, i) => i === periodi.length - 1 || periodi[i + 1].dataProgrammazione !== periodo.dataProgrammazione);
}

// Programmazione attiva in una data: l'ultima iniziata entro quel
// giorno. Prima della prima programmazione si usa la prima (il
// diario può contenere giornate appena precedenti alla scheda).
export function periodoMacroPerData(schede, dataIso) {
  const periodi = periodiMacroDaSchede(schede);
  if (!periodi.length || !dataIsoValida(dataIso)) return null;
  let attivo = periodi[0];
  periodi.forEach((periodo) => {
    if (periodo.dataProgrammazione <= dataIso) attivo = periodo;
  });
  return attivo;
}

function nomeRigaSelezionata(righe, rigaNome) {
  const cercata = String(rigaNome || '').trim();
  if (cercata && righe.some((r) => r.nome === cercata)) return cercata;
  return righe[0]?.nome || '';
}

// Snapshot obiettivo di una giornata: righe macro del periodo attivo
// in quella data, con la riga selezionata (ON/OFF ecc.) conservata.
export function snapshotTargetMacro(schede, dataIso, rigaNome = '') {
  const periodo = periodoMacroPerData(schede, dataIso);
  if (!periodo) return null;
  const righe = copia(periodo.righe);
  return {
    versione: 1,
    schedaId: periodo.schedaId,
    dataProgrammazione: periodo.dataProgrammazione,
    rigaNome: nomeRigaSelezionata(righe, rigaNome),
    righe,
  };
}

// Uno snapshot già salvato è valido solo se appartiene al periodo
// attivo in quella data: uno snapshot di dicembre su una giornata di
// settembre (copia condivisa prima di questa correzione) viene
// sostituito da quello di settembre. Se invece il coach modifica in
// seguito i macro della scheda di settembre, lo snapshot storico
// della giornata resta quello di allora.
export function snapshotTargetValido(snapshot, schede, dataIso) {
  const s = oggetto(snapshot);
  const righe = righeMacroSnapshot(s.righe);
  if (!righe.length || !s.dataProgrammazione) return null;
  const periodo = periodoMacroPerData(schede, dataIso);
  if (periodo && s.dataProgrammazione !== periodo.dataProgrammazione) return null;
  return {
    versione: 1,
    schedaId: s.schedaId ?? periodo?.schedaId ?? null,
    dataProgrammazione: s.dataProgrammazione,
    rigaNome: nomeRigaSelezionata(righe, s.rigaNome),
    righe,
  };
}

// Righe macro da mostrare per una giornata: snapshot storico valido,
// altrimenti righe della programmazione attiva in quella data.
export function righeTargetGiorno(giorno, schede, dataIso) {
  const valido = snapshotTargetValido(oggetto(giorno).targetMacro, schede, dataIso);
  if (valido) return valido.righe;
  return snapshotTargetMacro(schede, dataIso, oggetto(giorno).rigaNome)?.righe || [];
}

// Aggiunge/corregge lo snapshot targetMacro di ogni giornata del
// diario secondo il periodo della sua data, senza toccare alimenti
// e riga selezionata.
export function arricchisciDiarioConTarget(diario, schede) {
  const arricchito = {};
  Object.entries(oggetto(diario)).forEach(([data, giorno]) => {
    // Giornate con data inesistente (31-02, 29-02 non bisestile) escluse.
    if (!dataIsoValida(data) || !giorno || typeof giorno !== 'object' || Array.isArray(giorno)) return;
    const valido = snapshotTargetValido(giorno.targetMacro, schede, data);
    const snapshot = valido
      ? { ...valido, rigaNome: nomeRigaSelezionata(valido.righe, giorno.rigaNome || valido.rigaNome) }
      : snapshotTargetMacro(schede, data, giorno.rigaNome);
    arricchito[data] = snapshot ? { ...copia(giorno), targetMacro: snapshot } : copia(giorno);
  });
  return arricchito;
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
// riga macro vince la programmazione più recente; lo snapshot
// targetMacro viene normalizzato prima sul periodo della data (vedi
// diarioCanonico), così settembre non prende mai il target di
// dicembre solo perché quella copia è più recente.
function unisciGiorno(varianti) {
  const giorno = {};
  [...varianti].reverse().forEach((v) => {
    Object.entries(oggetto(v)).forEach(([k, valore]) => {
      if (k !== 'pasti' && k !== 'rigaNome') giorno[k] = copia(valore);
    });
  });
  const rigaNome = varianti.map((v) => oggetto(v).rigaNome).find((n) => typeof n === 'string' && n.trim());
  giorno.rigaNome = rigaNome || '';
  const snapshot = varianti.map((v) => oggetto(oggetto(v).targetMacro)).find((t) => righeMacroSnapshot(t.righe).length);
  if (snapshot) {
    const righe = righeMacroSnapshot(snapshot.righe);
    giorno.targetMacro = { ...copia(snapshot), righe, rigaNome: nomeRigaSelezionata(righe, giorno.rigaNome || snapshot.rigaNome) };
  } else {
    delete giorno.targetMacro;
  }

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
      if (!dataIsoValida(data) || !giorno || typeof giorno !== 'object' || Array.isArray(giorno)) return;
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

  // Normalizza lo snapshot obiettivo di ogni copia sul periodo della
  // sua data prima dell'unione. Se una copia ha già uno snapshot
  // storico valido e un'altra no, vince quello storico (non le righe
  // attuali della scheda, che il coach potrebbe aver modificato).
  const normalizzaCopie = (candidate) => {
    const copie = candidate.map((s) => ({
      scheda: s,
      diarioOriginale: oggetto(s.dati?.diarioAlimentare),
      diario: arricchisciDiarioConTarget(s.dati?.diarioAlimentare, elenco),
    }));
    const date = new Set(copie.flatMap((c) => Object.keys(c.diario)));
    date.forEach((data) => {
      const periodo = periodoMacroPerData(elenco, data);
      const storici = copie
        .map((c) => ({
          scheda: c.scheda,
          snapshot: snapshotTargetValido(c.diarioOriginale[data]?.targetMacro, elenco, data),
        }))
        .filter((x) => x.snapshot);
      const scelto = storici.find((x) => periodo && String(x.scheda.id) === String(periodo.schedaId))?.snapshot
        || storici[0]?.snapshot
        || snapshotTargetMacro(elenco, data, copie.map((c) => c.diario[data]?.rigaNome).find(Boolean));
      if (!scelto) return;
      copie.forEach((c) => {
        if (c.diario[data]) {
          c.diario[data] = {
            ...c.diario[data],
            targetMacro: {
              ...copia(scelto),
              rigaNome: nomeRigaSelezionata(scelto.righe, c.diario[data].rigaNome || scelto.rigaNome),
            },
          };
        }
      });
    });
    return copie;
  };

  let diario;
  let meta;
  if (revisioneMax > 0) {
    const candidate = elenco.filter((s) => revisioneDiario(s.dati) === revisioneMax);
    const copie = normalizzaCopie(candidate);
    diario = unisciDiari(copie.map((c) => c.diario));
    const metaCandidata = candidate
      .map((s) => oggetto(s.dati?.diarioAlimentareMeta))
      .find((m) => Number(m.revisione) === revisioneMax) || {};
    const unioneDiversa = candidate.some((s) => !stessoValore(oggetto(s.dati?.diarioAlimentare), diario));
    meta = unioneDiversa
      ? nuovaMetaDiario(metaCandidata)
      : { versione: 1, revisione: revisioneMax, aggiornatoIl: metaCandidata.aggiornatoIl || new Date(revisioneMax).toISOString() };
  } else {
    const copie = normalizzaCopie(elenco);
    diario = unisciDiari(copie.map((c) => c.diario));
    meta = nuovaMetaDiario(null);
  }
  const daPropagare = elenco.some((s) => (
    !stessoValore(oggetto(s.dati?.diarioAlimentare), diario)
    || revisioneDiario(s.dati) !== meta.revisione
  ));
  return { diario, meta, daPropagare };
}
