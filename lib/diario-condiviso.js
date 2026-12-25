// Diario Generatore unico unico per cliente, condiviso da tutte le sue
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
// programmazione attiva in quella data. Se il coach cambia i macro
// durante la programmazione (es. inizio 1 dicembre, macro alzati il
// 15), la scheda conserva dati.storicoTargetMacro: [{da, righe}]
// con il target iniziale dalla data programmazione e ogni cambio
// dalla sua data. Così 1-14 dicembre restano sui macro vecchi e
// dal 15 in poi valgono i nuovi, senza sballare le barre già
// compilate. Finestra di una settimana (regola Vincenzo
// 2026-12-22): i cambi nei primi 7 giorni dalla data
// programmazione (1-7 dicembre nell'esempio) sono semplici
// correzioni/prove e non creano storico; il checkpoint parte dal
// giorno 8 in poi (dall'8 dicembre).

import { dataItalianaInIso, dataIsoValida, partiDataIso } from './date-orari.js';
import { copiaCanonicaCondivisa, nuovaMetaCondivisa, revisioneCondivisa } from './revisioni-condivise.js';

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
  return revisioneCondivisa(oggetto(dati).diarioAlimentareMeta);
}

export function nuovaMetaDiario(metaPrecedente) {
  return nuovaMetaCondivisa(metaPrecedente);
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

// Storico target di una scheda normalizzato: voci {da, righe} con
// data esistente, ordinate, stessa data = ultima voce, voci
// consecutive con le stesse righe fuse. Una voce con righe vuote
// resta: significa target tolto da quella data e blocca il target
// precedente invece di farlo ricomparire.
export function storicoTargetMacroNormalizzato(storico) {
  const perData = new Map();
  (Array.isArray(storico) ? storico : []).forEach((voce) => {
    const v = oggetto(voce);
    const da = String(v.da || '').slice(0, 10);
    if (!dataIsoValida(da)) return;
    perData.set(da, { da, righe: righeMacroSnapshot(v.righe) });
  });
  const voci = [...perData.values()].sort((a, b) => a.da.localeCompare(b.da));
  return voci.filter((voce, i) => i === 0 || !stessoValore(voce.righe, voci[i - 1].righe));
}

// Giorni tra due date ISO esistenti (b - a), senza effetti DST.
function giorniTra(a, b) {
  const pa = partiDataIso(a);
  const pb = partiDataIso(b);
  if (!pa || !pb) return null;
  const ms = Date.UTC(pb.anno, pb.mese - 1, pb.giorno) - Date.UTC(pa.anno, pa.mese - 1, pa.giorno);
  return Math.round(ms / 86400000);
}

// Finestra correzioni: primi 7 giorni dalla data programmazione
// (giorno di inizio incluso). Dentro la finestra il coach sta
// ancora provando/aggiustando i macro del cliente: nessuna
// giornata di diario va protetta con un checkpoint.
const FINESTRA_CORREZIONI_GIORNI = 7;

// Nuovo storico quando il coach salva righe macro diverse da quelle
// già salvate. Il cambio vale dalla data del salvataggio: prima
// resta il target di allora. Ritorna null quando lo storico non
// serve più (mai cambiato, cambio prima dell'inizio programmazione,
// cambio dentro la finestra di una settimana o ritorno ai macro
// iniziali), così il campo sparisce dalla scheda invece di restare
// come doppione.
// - cambio il giorno di inizio o prima: è l'impostazione iniziale,
//   nessun intervallo precedente da proteggere;
// - cambio nei primi 7 giorni dall'inizio (finestra correzioni):
//   semplice aggiustamento, i nuovi macro valgono da inizio
//   programmazione e nessun checkpoint viene creato; eventuali
//   checkpoint già registrati dentro la finestra si assorbono,
//   quelli dopo la finestra restano;
// - cambio dal giorno 8 in poi: checkpoint, prima restano i
//   macro di allora;
// - cambio dopo l'inizio della programmazione successiva: è una
//   correzione retroattiva della vecchia scheda e non deve
//   scavalcare il target della programmazione attuale;
// - più cambi lo stesso giorno: resta solo l'ultimo valore del
//   giorno, la base iniziale non si tocca.
export function aggiornaStoricoTargetMacro({
  storico,
  righePrima,
  righeDopo,
  dataProgrammazione,
  dataCambio,
  dataProgrammazioneSuccessiva = '',
} = {}) {
  const esistente = storicoTargetMacroNormalizzato(storico);
  const prima = righeMacroSnapshot(righePrima);
  const dopo = righeMacroSnapshot(righeDopo);
  const inizio = String(dataProgrammazione || '').slice(0, 10);
  const cambio = String(dataCambio || '').slice(0, 10);
  const successiva = String(dataProgrammazioneSuccessiva || '').slice(0, 10);
  if (stessoValore(prima, dopo)) return esistente.length > 1 ? esistente : null;
  if (!dataIsoValida(inizio) || !dataIsoValida(cambio)) return esistente.length > 1 ? esistente : null;
  if (cambio <= inizio) {
    const future = esistente.filter((v) => v.da > inizio);
    if (!future.length) return null;
    return storicoTargetMacroNormalizzato([{ da: inizio, righe: dopo }, ...future]);
  }
  if (dataIsoValida(successiva) && cambio >= successiva) {
    return esistente.length > 1 ? esistente : null;
  }
  if (giorniTra(inizio, cambio) < FINESTRA_CORREZIONI_GIORNI) {
    // Dentro la finestra: i nuovi macro sono la base da inizio
    // programmazione. Solo i checkpoint dopo la finestra (già
    // registrati) restano intervalli veri.
    const dopoFinestra = esistente.filter((v) => giorniTra(inizio, v.da) >= FINESTRA_CORREZIONI_GIORNI);
    if (!dopoFinestra.length) return null;
    const normalizzato = storicoTargetMacroNormalizzato([{ da: inizio, righe: dopo }, ...dopoFinestra]);
    return normalizzato.length > 1 ? normalizzato : null;
  }
  const base = esistente.length ? esistente : [{ da: inizio, righe: prima }];
  const precedenti = base.filter((v) => v.da < cambio);
  const voci = stessoValore(precedenti[precedenti.length - 1]?.righe || null, dopo)
    ? precedenti
    : [...precedenti, { da: cambio, righe: dopo }];
  const normalizzato = storicoTargetMacroNormalizzato(voci);
  // Ritorno ai soli macro iniziali: storico inutile, si elimina.
  return normalizzato.length > 1 ? normalizzato : null;
}

// Periodi macro del cliente, dal più vecchio al più recente: ogni
// programmazione vale dalla sua dataScheda fino al giorno prima
// della programmazione successiva. A parità di data vince la scheda
// creata più tardi (ultima in ordine cronologico di creazione).
export function periodiMacroDaSchede(schede) {
  const periodi = [];
  (schede || [])
    .filter((s) => s && typeof s === 'object' && !s.dati?.cestinata)
    .forEach((scheda) => {
      const dataProgrammazione = dataProgrammazioneIso(scheda);
      if (!dataProgrammazione) return;
      const creatoIl = new Date(scheda.created_at || 0).getTime() || 0;
      const righeAttuali = righeMacroSnapshot(scheda.dati?.kcal);
      const storico = storicoTargetMacroNormalizzato(scheda.dati?.storicoTargetMacro);
      if (!storico.length) {
        // Anche senza macro la nuova programmazione è un periodo:
        // blocca il target/ON-OFF precedente e, quando i macro
        // arrivano, si riparte dalla prima riga (audit21).
        periodi.push({
          schedaId: scheda.id ?? null,
          dataProgrammazione,
          dataInizioTarget: dataProgrammazione,
          righe: righeAttuali,
          creatoIl,
          conStorico: false,
        });
        return;
      }
      // Ogni voce dello storico è un intervallo della stessa
      // programmazione: dataProgrammazione resta l'inizio scheda,
      // dataInizioTarget è il giorno da cui valgono quelle righe.
      // Voci prima dell'inizio (data scheda spostata) si agganciano
      // all'inizio e a parità di inizio vince l'ultima.
      const voci = storico.map((voce, i) => ({
        schedaId: scheda.id ?? null,
        dataProgrammazione,
        dataInizioTarget: voce.da < dataProgrammazione ? dataProgrammazione : voce.da,
        // Invariante: l'ultima voce è il target attuale. Se le righe
        // correnti differiscono (correzione retroattiva di una
        // vecchia scheda) valgono quelle correnti nell'ultimo
        // intervallo, senza scavalcare la programmazione successiva.
        righe: i === storico.length - 1 && righeAttuali.length && !stessoValore(voce.righe, righeAttuali)
          ? righeAttuali
          : voce.righe,
        creatoIl,
        conStorico: true,
      }));
      voci.filter((voce, i) => i === voci.length - 1 || voci[i + 1].dataInizioTarget !== voce.dataInizioTarget)
        .forEach((voce) => periodi.push(voce));
    });
  periodi.sort((a, b) => a.dataInizioTarget.localeCompare(b.dataInizioTarget)
    || a.dataProgrammazione.localeCompare(b.dataProgrammazione)
    || a.creatoIl - b.creatoIl);
  // Stesso inizio target: resta solo l'ultima creata.
  return periodi.filter((periodo, i) => i === periodi.length - 1 || periodi[i + 1].dataInizioTarget !== periodo.dataInizioTarget);
}

// Programmazione attiva in una data: l'ultima iniziata entro quel
// giorno. Prima della prima programmazione si usa la prima (il
// diario può contenere giornate appena precedenti alla scheda).
export function periodoMacroPerData(schede, dataIso) {
  const periodi = periodiMacroDaSchede(schede);
  if (!periodi.length || !dataIsoValida(dataIso)) return null;
  // Prima della prima programmazione: prima con macro (come prima);
  // da una programmazione senza macro in poi vale quel periodo vuoto.
  let attivo = periodi.find((p) => p.righe.length) || periodi[0];
  periodi.forEach((periodo) => {
    if ((periodo.dataInizioTarget || periodo.dataProgrammazione) <= dataIso) attivo = periodo;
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
    dataInizioTarget: periodo.dataInizioTarget || periodo.dataProgrammazione,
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
  if (!s.dataProgrammazione) return null;
  const periodo = periodoMacroPerData(schede, dataIso);
  // Snapshot vuoto valido solo nel suo periodo senza macro: uno
  // snapshot precedente con macro non sopravvive alla nuova scheda.
  if (!righe.length) {
    return periodo && !periodo.righe.length && s.dataProgrammazione === periodo.dataProgrammazione
      ? {
        versione: 1,
        schedaId: s.schedaId ?? periodo.schedaId ?? null,
        dataProgrammazione: s.dataProgrammazione,
        dataInizioTarget: periodo.dataInizioTarget || periodo.dataProgrammazione,
        rigaNome: '',
        righe: [],
      }
      : null;
  }
  if (periodo && s.dataProgrammazione !== periodo.dataProgrammazione) return null;
  const inizioTarget = periodo?.dataInizioTarget || periodo?.dataProgrammazione || s.dataInizioTarget || s.dataProgrammazione;
  if (periodo && s.dataInizioTarget && s.dataInizioTarget !== inizioTarget) return null;
  // Su una scheda con storico le righe dell'intervallo di quella
  // data sono la fonte vera (1-14 dicembre macro vecchi, dal 15
  // nuovi): uno snapshot diverso è una copia sbagliata o precedente
  // a una correzione della base e viene sostituito. Senza storico
  // resta la regola di prima: lo snapshot salvato è storico e non
  // si tocca anche se poi il coach modifica la scheda, tranne
  // dentro la finestra correzioni di una settimana: lì il cambio
  // è un aggiustamento e vale da inizio programmazione anche per
  // le giornate già compilate in quei 7 giorni.
  if (periodo?.conStorico && !stessoValore(righe, periodo.righe)) return null;
  const giorniDaInizio = periodo ? giorniTra(periodo.dataProgrammazione, dataIso) : null;
  if (periodo && !periodo.conStorico
    && giorniDaInizio !== null && giorniDaInizio >= 0 && giorniDaInizio < FINESTRA_CORREZIONI_GIORNI
    && !stessoValore(righe, periodo.righe)) return null;
  return {
    versione: 1,
    schedaId: s.schedaId ?? periodo?.schedaId ?? null,
    dataProgrammazione: s.dataProgrammazione,
    dataInizioTarget: inizioTarget,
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
// e riga selezionata. Rinumerà anche gli spuntini extra già
// salvati (+, ++, +++ in sequenza), così al rientro/refresh ogni
// extra resta distinto con alimenti e totali propri.
export function arricchisciDiarioConTarget(diario, schede) {
  const arricchito = {};
  Object.entries(oggetto(diario)).forEach(([data, giorno]) => {
    // Giornate con data inesistente (31-02, 29-02 non bisestile) escluse.
    if (!dataIsoValida(data) || !giorno || typeof giorno !== 'object' || Array.isArray(giorno)) return;
    const valido = snapshotTargetValido(giorno.targetMacro, schede, data);
    // Nuova programmazione: se lo snapshot salvato appartiene alla
    // programmazione precedente, la riga selezionata (ON/OFF) non
    // si eredita: si riparte dalla prima riga della nuova. Dentro
    // la stessa programmazione (anche con storico) resta scelta.
    const periodo = periodoMacroPerData(schede, data);
    const cambioProgrammazione = Boolean(
      giorno.targetMacro?.dataProgrammazione && periodo
      && giorno.targetMacro.dataProgrammazione !== periodo.dataProgrammazione,
    );
    const snapshot = valido
      ? { ...valido, rigaNome: nomeRigaSelezionata(valido.righe, giorno.rigaNome || valido.rigaNome) }
      : snapshotTargetMacro(schede, data, cambioProgrammazione ? '' : giorno.rigaNome);
    const copiaGiorno = copia(giorno);
    // Cambio programmazione o riga vuota (nuova scheda prima senza
    // macro): la giornata prende la prima riga dello snapshot.
    if (snapshot && (cambioProgrammazione || !copiaGiorno.rigaNome)) copiaGiorno.rigaNome = snapshot.rigaNome;
    if (Array.isArray(copiaGiorno.pasti)) {
      copiaGiorno.pasti = rinominaSpuntiniExtra(copiaGiorno.pasti);
    }
    arricchito[data] = snapshot ? { ...copiaGiorno, targetMacro: snapshot } : copiaGiorno;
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

// Spuntini extra progressivi (regola Vincenzo): primo
// "SPUNTINO EXTRA +", secondo "++", terzo "+++", ecc. Il nome
// canonico salvato porta i +; i vecchi "SPUNTINO EXTRA" senza +
// sono la stessa famiglia. La rinomina è sempre sequenziale
// nell'ordine dei pasti: eliminando un extra gli altri scalano
// senza doppioni né buchi (+, ++, +++).
export function eSpuntinoExtra(nome) {
  return /^SPUNTINO EXTRA(?:\s*\+*)?$/.test(
    String(nome || '').trim().toUpperCase().replace(/\s+/g, ' '),
  );
}
export function nomeSpuntinoExtra(indice) {
  return `SPUNTINO EXTRA ${'+'.repeat(Math.max(0, indice) + 1)}`;
}
export function rinominaSpuntiniExtra(pasti, campo = 'nome') {
  let indice = 0;
  return (pasti || []).map((pasto) => {
    if (!eSpuntinoExtra(pasto?.[campo])) return pasto;
    const rinominato = { ...pasto, [campo]: nomeSpuntinoExtra(indice) };
    indice += 1;
    return rinominato;
  });
}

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
function unisciGiorno(varianti, dataIso = '') {
  const giorno = {};
  [...varianti].reverse().forEach((v) => {
    Object.entries(oggetto(v)).forEach(([k, valore]) => {
      if (k !== 'pasti' && k !== 'rigaNome') giorno[k] = copia(valore);
    });
  });
  const rigaNome = varianti.map((v) => oggetto(v).rigaNome).find((n) => typeof n === 'string' && n.trim());
  giorno.rigaNome = rigaNome || '';
  // Tra copie con snapshot diversi vince quello dell'intervallo
  // più recente già iniziato in quella data (mai un target che
  // comincia dopo la giornata).
  const snapshot = varianti
    .map((v) => oggetto(oggetto(v).targetMacro))
    .filter((t) => t.dataProgrammazione && Array.isArray(t.righe))
    .sort((a, b) => String(b.dataInizioTarget || b.dataProgrammazione || '').localeCompare(String(a.dataInizioTarget || a.dataProgrammazione || '')))
    .find((t) => !dataIsoValida(dataIso) || String(t.dataInizioTarget || t.dataProgrammazione || '') <= dataIso);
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
      if (eSpuntinoExtra(nome)) {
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

  giorno.pasti = rinominaSpuntiniExtra(ordine.map((chiave) => {
    const { pasto, alimenti } = slot.get(chiave);
    const voci = [];
    alimenti.forEach(({ alimento, max }) => {
      for (let i = 0; i < max; i += 1) voci.push(copia(alimento));
    });
    return { ...pasto, alimenti: voci };
  }));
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
    unito[data] = unisciGiorno(variantiPerData.get(data), data);
  });
  return unito;
}

// Copia canonica del diario del cliente dalle sue schede (già in
// ordine di priorità: programmazione più recente prima).
// Regola unica revisioni (lib/revisioni-condivise.js): vince la
// revisione più alta; a pari revisione vince la prima copia in
// priorità, mai l'unione (le eliminazioni non resuscitano).
// - Senza revisione è la migrazione dai vecchi diari per scheda:
//   unione di tutti, poi la stessa copia va propagata ovunque.
export function diarioCanonico(schede) {
  const { elenco, revisioneMax, schedaScelta } = copiaCanonicaCondivisa(
    schede, (s) => revisioneDiario(s.dati),
  );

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
      const scelto = storici.find((x) => periodo && String(x.scheda.id) === String(periodo.schedaId) && x.snapshot.dataInizioTarget === (periodo.dataInizioTarget || periodo.dataProgrammazione))?.snapshot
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
    const copie = normalizzaCopie([schedaScelta]);
    diario = copie[0].diario;
    const metaCandidata = oggetto(schedaScelta.dati?.diarioAlimentareMeta);
    // Solo l'arricchimento snapshot target può cambiare la copia
    // scelta: in quel caso nuova revisione, così la propagazione
    // unica la scrive anche nelle schede a pari revisione diversa.
    const arricchitaDiversa = !stessoValore(oggetto(schedaScelta.dati?.diarioAlimentare), diario);
    meta = arricchitaDiversa
      ? nuovaMetaDiario(metaCandidata)
      : { versione: 1, revisione: revisioneMax, aggiornatoIl: metaCandidata.aggiornatoIl || new Date(revisioneMax).toISOString() };
  } else {
    const copie = normalizzaCopie(elenco);
    diario = unisciDiari(copie.map((c) => c.diario));
    meta = nuovaMetaDiario(null);
  }
  // Da propagare solo verso schede indietro di revisione: una copia
  // diversa a pari revisione non si sovrascrive (regola unica) e non
  // deve far ripartire la propagazione a ogni apertura.
  const daPropagare = elenco.some((s) => revisioneDiario(s.dati) < meta.revisione);
  return { diario, meta, daPropagare };
}
