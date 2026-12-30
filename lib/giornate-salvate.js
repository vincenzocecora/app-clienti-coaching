import { rinominaSpuntiniExtra, stessoValore } from './diario-condiviso.js';
import { formattaIntero, formattaNumeroEsatto, formattaScarto } from './numeri-non-negativi.js';
import { copiaCanonicaCondivisa, nuovaMetaCondivisa, revisioneCondivisa } from './revisioni-condivise.js';
// Schema unico della giornata salvata, condiviso Generatore unico. Una giornata salvata è uno snapshot completo:
//   { versione: 1, titolo, riga, target: {kcal,c,p,g}|null,
//     pasti: [{ pasto: 'COLAZIONE', alimenti: [snapshot] }],
//     totali: {kcal,c,p,g}, copiaId? }
// `copiaId` esiste solo sulle copie volute di una giornata già
// salvata (pop-up duplicato, Salva copia): distingue la copia
// dall'originale così la deduplica dell'elenco non la scarta.
// `titolo` e `riga` sono campi separati: il titolo è il nome
// mostrato e rinominabile con la matita, `riga` è il nome della
// riga macro collegata (ON/OFF ecc.) e la rinomina non la tocca
// mai. Così CARICA (Generatore unico) e salvataggio nel
// diario ritrovano sempre la riga macro giusta anche dopo la
// rinomina. Le giornate vecchie hanno solo `riga`: il titolo
// nasce uguale alla riga.
// dove ogni snapshot alimento porta nome, grammi esatti (decimali
// conservati) e TUTTI i valori nutrizionali per 100g presenti al
// momento del salvataggio (kcal/c/p/g ed extra), più un id stabile
// derivato da nome+valori. Così CARICA e salvataggio nel diario non
// dipendono dai valori correnti del database: la giornata resta
// quella salvata anche se il database cambia.
//
// Le giornate vecchie del Generatore avevano solo {nome, grammi}:
// il normalizzatore le completa con `risolviAlimento(nome)` (il
// database corrente) quando lo snapshot manca; se l'alimento non è
// risolvibile i valori restano assenti (mai inventati) e i totali
// salvati vengono conservati.
//
// Duplicati: stesso alimento nello stesso pasto con identico
// snapshot nutrizionale = una sola voce con i grammi sommati.
// Stesso nome ma valori diversi = voci separate con id diversi,
// perché unire perderebbe uno dei due snapshot.

export const PASTI_GIORNATA = ['COLAZIONE', 'PRANZO', 'CENA', 'SPUNTINO'];

const CAMPI_TRANSITORI = ['pasto', 'nomePrecedente', 'origineEsterna'];
const CAMPI_MACRO = ['kcal', 'c', 'p', 'g'];

// Numero esatto da input italiano: "12,5" -> 12.5, decimali intatti.
// Ritorna null per valori assenti/non numerici (mai uno zero inventato).
export function numeroEsatto(valore) {
  if (valore === null || valore === undefined || valore === '') return null;
  const numero = Number(String(valore).trim().replace(',', '.'));
  return Number.isFinite(numero) ? numero : null;
}

// Chiave nome alimento unica per tutta l'app (giornate salvate,
// alimenti creati, Database): senza maiuscole e con spazi ripuliti.
// Sta qui, modulo leggero, e lib/alimenti-personalizzati la
// importa e la ri-esporta per i suoi consumatori.
export function chiaveNomeAlimento(nome) {
  return String(nome || '').trim().toLowerCase().replace(/\s+/g, ' ');
}

// Nome pasto canonico nello schema: maiuscolo, spazi normalizzati.
// "spuntino extra" -> "SPUNTINO EXTRA", "Colazione" -> "COLAZIONE".
export function nomePastoCanonico(nome) {
  return String(nome || '').trim().toUpperCase().replace(/\s+/g, ' ') || 'SPUNTINO';
}

// Nome pasto da mostrare: Titlecase parola per parola.
export function nomePastoMostrato(nome) {
  return nomePastoCanonico(nome)
    .toLowerCase()
    .replace(/(^|\s)\S/g, (lettera) => lettera.toUpperCase());
}

// Firma nutrizionale dello snapshot: due voci con la stessa firma
// sono lo stesso alimento e si possono unire sommando i grammi.
function firmaSnapshot(alimento) {
  const parti = [];
  Object.keys(alimento || {}).sort().forEach((chiave) => {
    if (chiave === 'id' || chiave === 'grammi' || chiave === 'nome' || chiave === 'fissato' || chiave === 'grammiFissati' || CAMPI_TRANSITORI.includes(chiave)) return;
    const valore = alimento[chiave];
    if (valore === undefined || valore === null) return;
    parti.push(`${chiave}=${Array.isArray(valore) ? valore.join(',') : valore}`);
  });
  return parti.join('|');
}

// Id stabile e deterministico: stesso nome+valori = stesso id in
// ogni salvataggio/dispositivo, valori diversi = id diverso.
export function idStabileAlimento(alimento) {
  const base = `${chiaveNomeAlimento(alimento?.nome)}|${firmaSnapshot(alimento)}`;
  let hash = 5381;
  for (let i = 0; i < base.length; i += 1) hash = ((hash << 5) + hash + base.charCodeAt(i)) >>> 0;
  return `a-${hash.toString(36)}`;
}

// Azione su un alimento per identità stabile (nome pasto + id
// stabile), mai per indice: lo swipe conferma dopo il ritardo del
// movimento e nel frattempo la lista può essere cambiata (altro
// alimento eliminato/aggiunto, righe spostate). Si trasforma solo
// la prima voce con quell'identità in quel pasto; trasforma che
// ritorna null elimina la voce, trasforma che ritorna la stessa
// voce (o identità non più presente) = nessuna modifica, mai
// l'alimento vicino per posizione. Ritorna i nuovi pasti oppure
// null se non è cambiato nulla.
export function applicaAdAlimento(pasti, nomePasto, idAlimento, trasforma) {
  const pastoCanonico = nomePastoCanonico(nomePasto);
  let cambiato = false;
  const nuoviPasti = (pasti || []).map((pasto) => {
    if (cambiato || nomePastoCanonico(pasto?.nome ?? pasto?.pasto) !== pastoCanonico) return pasto;
    const alimenti = pasto.alimenti || [];
    const indice = alimenti.findIndex(
      (alimento) => (alimento?.id || idStabileAlimento(alimento)) === idAlimento,
    );
    if (indice === -1) return pasto;
    const trasformato = trasforma(alimenti[indice]);
    if (trasformato === alimenti[indice]) return pasto;
    cambiato = true;
    return {
      ...pasto,
      alimenti: trasformato === null
        ? alimenti.filter((_, j) => j !== indice)
        : alimenti.map((alimento, j) => (j === indice ? trasformato : alimento)),
    };
  });
  return cambiato ? nuoviPasti : null;
}

function snapshotCompleto(alimento) {
  return CAMPI_MACRO.every((campo) => numeroEsatto(alimento?.[campo]) !== null);
}

// Snapshot normalizzato di un alimento con grammi esatti. Se lo
// snapshot nutrizionale manca (vecchie giornate Generatore con
// solo nome+grammi) viene completato dal risolutore; i campi già
// presenti nello snapshot vincono sempre sul database corrente.
export function normalizzaAlimentoGiornata(alimento, risolviAlimento) {
  if (!alimento?.nome) return null;
  let base = { ...alimento };
  if (!snapshotCompleto(base) && risolviAlimento) {
    const risolto = risolviAlimento(base.nome);
    if (risolto) base = { ...risolto, ...base };
  }
  const snapshot = {};
  Object.entries(base).forEach(([chiave, valore]) => {
    if (CAMPI_TRANSITORI.includes(chiave) || chiave === 'id' || valore === undefined) return;
    snapshot[chiave] = valore;
  });
  snapshot.nome = String(base.nome).trim();
  CAMPI_MACRO.forEach((campo) => {
    const numero = numeroEsatto(snapshot[campo]);
    if (numero === null) delete snapshot[campo];
    else snapshot[campo] = Math.max(0, numero);
  });
  // Grammi esatti: numero quando parsabile, altrimenti il valore
  // così com'è stato scritto (campo in compilazione nel diario).
  const grammi = numeroEsatto(base.grammi);
  snapshot.grammi = grammi === null ? (String(base.grammi ?? '').trim().startsWith('-') ? 0 : (base.grammi ?? 0)) : Math.max(0, grammi);
  // FIX del Generatore unico: fa parte della giornata, visibile e
  // attivo in MANUALE e AUTOMATICO, resta in entrambe le direzioni sullo stesso
  // alimento). grammiFissati segue sempre i grammi correnti.
  if (base.fissato) {
    snapshot.fissato = true;
    snapshot.grammiFissati = snapshot.grammi;
  } else {
    delete snapshot.fissato;
    delete snapshot.grammiFissati;
  }
  snapshot.id = idStabileAlimento(snapshot);
  return snapshot;
}

// Unisce i duplicati (stesso nome + stessa firma) sommando i
// grammi esatti; voci con valori diversi restano separate.
// `chiaveGruppo` distingue i pasti quando la lista è piatta
// (es. generati del Generatore con campo pasto).
export function unisciAlimentiDuplicati(alimenti, chiaveGruppo) {
  const perChiave = new Map();
  const risultato = [];
  (alimenti || []).forEach((alimento) => {
    if (!alimento?.nome) return;
    const gruppo = chiaveGruppo ? chiaveGruppo(alimento) : '';
    const chiave = `${gruppo}|${chiaveNomeAlimento(alimento.nome)}|${firmaSnapshot(alimento)}`;
    const esistente = perChiave.get(chiave);
    const grammi = numeroEsatto(alimento.grammi);
    if (esistente && grammi !== null && numeroEsatto(esistente.grammi) !== null) {
      esistente.grammi = numeroEsatto(esistente.grammi) + grammi;
      if (esistente.fissato && alimento.fissato) {
        esistente.grammiFissati = esistente.grammi;
      } else {
        esistente.fissato = false;
        esistente.grammiFissati = null;
      }
      return;
    }
    const copia = { ...alimento };
    perChiave.set(chiave, copia);
    risultato.push(copia);
  });
  return risultato;
}

// Totali esatti da snapshot+grammi (nessun arrotondamento qui:
// l'arrotondamento è solo di visualizzazione).
export function calcolaTotaliAlimenti(alimenti) {
  return (alimenti || []).reduce((totale, alimento) => {
    const grammi = Math.max(0, numeroEsatto(alimento?.grammi) || 0);
    const fattore = grammi / 100;
    return {
      kcal: totale.kcal + Math.max(0, numeroEsatto(alimento?.kcal) || 0) * fattore,
      c: totale.c + Math.max(0, numeroEsatto(alimento?.c) || 0) * fattore,
      p: totale.p + Math.max(0, numeroEsatto(alimento?.p) || 0) * fattore,
      g: totale.g + Math.max(0, numeroEsatto(alimento?.g) || 0) * fattore,
    };
  }, { kcal: 0, c: 0, p: 0, g: 0 });
}

// Pasti normalizzati: nomi canonici, duplicati uniti solo dentro
// lo stesso pasto, ordine canonico COLAZIONE/PRANZO/CENA/SPUNTINO
// e poi gli extra nell'ordine in cui compaiono. I 4 pasti base
// sono unici e le loro eventuali copie si fondono; ogni pasto
// extra è invece un'occorrenza separata (più spuntini extra
// nella stessa giornata, ciascuno con alimenti, totali ed
// eliminazione propri), rinominata in sequenza SPUNTINO EXTRA +,
// ++, +++ sui pasti rimasti: eliminando un extra o salvando una
// giornata con extra vuoti nascosti, i nomi scalano senza
// doppioni né buchi. Con `mantieniVuoti` restano anche i pasti
// senza alimenti (diario del Generatore unico), extra vuoti compresi.
export function normalizzaPastiGiornata(pasti, risolviAlimento, { mantieniVuoti = false, unisciDuplicati = true } = {}) {
  const base = new Map();
  const extra = [];
  (pasti || []).forEach((pasto) => {
    const nome = nomePastoCanonico(pasto?.pasto ?? pasto?.nome);
    const alimenti = [];
    (pasto?.alimenti || []).forEach((alimento) => {
      const snapshot = normalizzaAlimentoGiornata(alimento, risolviAlimento);
      if (snapshot) alimenti.push(snapshot);
    });
    if (PASTI_GIORNATA.includes(nome)) {
      if (!base.has(nome)) base.set(nome, []);
      base.get(nome).push(...alimenti);
    } else {
      extra.push({ pasto: nome, alimenti });
    }
  });
  return rinominaSpuntiniExtra([
    ...PASTI_GIORNATA
      .filter((nome) => base.has(nome))
      .map((nome) => ({ pasto: nome, alimenti: base.get(nome) })),
    ...extra,
  ]
    .map((pasto) => ({
      pasto: pasto.pasto,
      alimenti: unisciDuplicati ? unisciAlimentiDuplicati(pasto.alimenti) : pasto.alimenti,
    }))
    .filter((pasto) => mantieniVuoti || pasto.alimenti.length > 0), 'pasto');
}

function normalizzaTarget(target) {
  if (!target || typeof target !== 'object') return null;
  const normalizzato = {};
  CAMPI_MACRO.forEach((campo) => { normalizzato[campo] = Math.max(0, numeroEsatto(target[campo]) || 0); });
  return CAMPI_MACRO.some((campo) => normalizzato[campo] > 0) ? normalizzato : null;
}

// Normalizzatore unico: usato da entrambi i salvataggi in
// giornate, dalla visualizzazione, da CARICA e dal salvataggio nel
// diario. Accetta sia lo schema nuovo sia le forme vecchie
// (pasti con `nome` invece di `pasto`, alimenti senza snapshot).
export function normalizzaGiornataSalvata(giornata, risolviAlimento) {
  const pasti = normalizzaPastiGiornata(giornata?.pasti, risolviAlimento);
  const alimenti = pasti.flatMap((pasto) => pasto.alimenti);
  const snapshotTutti = alimenti.length > 0 && alimenti.every(snapshotCompleto);
  const totaliSalvati = giornata?.totali && CAMPI_MACRO.some((campo) => numeroEsatto(giornata.totali[campo]) !== null)
    ? Object.fromEntries(CAMPI_MACRO.map((campo) => [campo, Math.max(0, numeroEsatto(giornata.totali[campo]) || 0)]))
    : null;
  const riga = String(giornata?.riga ?? giornata?.rigaNome ?? '');
  const copiaId = String(giornata?.copiaId || '').trim();
  return {
    versione: 1,
    ...(copiaId ? { copiaId } : {}),
    // Titolo separato dalla riga macro: senza titolo (giornate
    // vecchie o appena salvate) il nome mostrato è la riga stessa.
    titolo: String(giornata?.titolo ?? riga),
    riga,
    target: normalizzaTarget(giornata?.target),
    pasti,
    // Totali ricalcolati dallo snapshot quando è completo; per le
    // vecchie giornate non risolvibili si conservano quelli salvati.
    totali: snapshotTutti || !totaliSalvati ? calcolaTotaliAlimenti(alimenti) : totaliSalvati,
  };
}

// Rinomina giornata salvata: cambia solo il titolo mostrato, la
// riga macro collegata resta quella di sempre (anche per le
// giornate vecchie con la sola `riga`).
export function giornataRinominata(giornata, titolo) {
  return {
    ...(giornata || {}),
    titolo: String(titolo ?? '').trim(),
    riga: String(giornata?.riga ?? giornata?.rigaNome ?? ''),
  };
}

// Giornata salvata -> giornata di diario del Generatore unico: i 4 pasti
// base sempre presenti (anche vuoti) più gli extra, snapshot e
// grammi esatti intatti. Nel diario va la riga macro collegata,
// mai il titolo rinominato.
export function giornataPerDiario(giornata, risolviAlimento) {
  const normalizzata = normalizzaGiornataSalvata(giornata, risolviAlimento);
  const perNome = new Map(normalizzata.pasti.map((pasto) => [pasto.pasto, pasto.alimenti]));
  const extra = normalizzata.pasti.filter((pasto) => !PASTI_GIORNATA.includes(pasto.pasto));
  return {
    rigaNome: normalizzata.riga,
    pasti: [
      ...PASTI_GIORNATA.map((nome) => ({ nome, alimenti: perNome.get(nome) || [] })),
      ...extra.map((pasto) => ({ nome: pasto.pasto, alimenti: pasto.alimenti })),
    ],
  };
}

// Pasti del diario del Generatore unico normalizzati per il salvataggio:
// nomi canonici, snapshot con id stabile, duplicati uniti (salvo
// durante la digitazione dei grammi, dove le righe non devono
// fondersi sotto le dita).
export function normalizzaPastiDiario(pasti, risolviAlimento, { unisciDuplicati = true } = {}) {
  return normalizzaPastiGiornata(pasti, risolviAlimento, { mantieniVuoti: true, unisciDuplicati })
    .map((pasto) => ({ nome: pasto.pasto, alimenti: pasto.alimenti }));
}

// Formattazioni condivise: totali interi senza virgola, grammi
// esatti con virgola decimale solo se inseriti con decimali.
export function formattaInteroPreciso(valore) {
  return formattaIntero(valore);
}

export function formattaScartoPreciso(valore) {
  return formattaScarto(valore);
}

export function formattaGrammiEsatti(grammi) {
  const numero = numeroEsatto(grammi);
  return numero === null ? String(grammi ?? '') : formattaNumeroEsatto(numero);
}


// Giornate salvate uniche per cliente, condivise da tutte le
// programmazioni precedenti e successive, Generatore unico. Copia in ogni scheda con revisione: vince la più
// alta; senza revisione migrazione con unione senza perdere
// giornate salvate in una sola programmazione. CARICA resta
// manuale: caricando la giornata si adatta ai nuovi macro,
// nessuno scarto automatico dei valori salvati.
const oggettoGiornate = (v) => (v && typeof v === 'object' && !Array.isArray(v) ? v : {});
export function revisioneGiornateSalvate(dati) {
  return revisioneCondivisa(oggettoGiornate(dati).giornateAlimentariMeta);
}
export function nuovaMetaGiornateSalvate(metaPrecedente) {
  return nuovaMetaCondivisa(metaPrecedente);
}
// Contenuto confrontabile di una giornata salvata: tutto tranne
// copiaId, così una copia voluta resta "la stessa giornata" per
// il controllo duplicato ma sopravvive alla deduplica elenco.
export function chiaveContenutoGiornataSalvata(giornata, risolviAlimento) {
  const { copiaId, ...contenuto } = normalizzaGiornataSalvata(giornata, risolviAlimento);
  return JSON.stringify(contenuto);
}
export function giornataGiaSalvata(elenco, giornata, risolviAlimento) {
  const chiave = chiaveContenutoGiornataSalvata(giornata, risolviAlimento);
  return (Array.isArray(elenco) ? elenco : []).some(
    (salvata) => chiaveContenutoGiornataSalvata(salvata, risolviAlimento) === chiave,
  );
}
// Copia voluta dal pop-up duplicato: stesso contenuto, copiaId
// unico nuovo a ogni conferma (anche copia di copia).
export function copiaGiornataSalvata(giornata) {
  const copiaId = globalThis.crypto?.randomUUID
    ? globalThis.crypto.randomUUID()
    : `copia-${Date.now()}-${Math.random().toString(36).slice(2)}`;
  return { ...(giornata || {}), copiaId };
}
export function normalizzaGiornateSalvate(elenco, risolviAlimento) {
  const viste = new Set();
  const pulite = [];
  (Array.isArray(elenco) ? elenco : []).forEach((giornata) => {
    const normalizzata = normalizzaGiornataSalvata(giornata, risolviAlimento);
    const chiave = JSON.stringify(normalizzata);
    if (viste.has(chiave)) return;
    viste.add(chiave);
    pulite.push(normalizzata);
  });
  return pulite;
}
export function giornateSalvateCanoniche(schede, risolviAlimento) {
  // Regola unica revisioni: massima vince, a pari la prima copia in
  // priorità, mai unione (eliminazioni non resuscitano).
  const { elenco, revisioneMax, schedaScelta } = copiaCanonicaCondivisa(
    schede, (s) => revisioneGiornateSalvate(s.dati),
  );
  let giornate;
  let meta;
  if (revisioneMax > 0) {
    giornate = normalizzaGiornateSalvate(schedaScelta.dati?.giornateAlimentari, risolviAlimento);
    const metaCandidata = oggettoGiornate(schedaScelta.dati?.giornateAlimentariMeta);
    const normalizzataDiversa = !stessoValore(
      schedaScelta.dati?.giornateAlimentari || [], giornate,
    );
    meta = normalizzataDiversa ? nuovaMetaGiornateSalvate(metaCandidata)
      : { versione: 1, revisione: revisioneMax, aggiornatoIl: metaCandidata.aggiornatoIl || new Date(revisioneMax).toISOString() };
  } else {
    giornate = normalizzaGiornateSalvate(
      [...elenco].reverse().flatMap((s) => s.dati?.giornateAlimentari || []),
      risolviAlimento,
    );
    meta = nuovaMetaGiornateSalvate(null);
  }
  const daPropagare = elenco.some((s) => revisioneGiornateSalvate(s.dati) < meta.revisione);
  return { giornate, meta, daPropagare };
}
