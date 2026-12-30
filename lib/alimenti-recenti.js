// Alimenti recenti per pasto (Vincenzo 2026-12-30): ogni pasto
// ha i suoi recenti, ricavati dal diario gia salvato (data +
// pasto + alimento + grammi), nessuna tabella nuova. Ordine:
// data piu recente in alto; dentro lo stesso giorno conta la
// posizione nel pasto (ultimo in lista = usato per ultimo,
// gli alimenti si aggiungono in fondo). Stesso alimento una
// sola volta, con la grammatura dell'ultimo uso in quel pasto.
// L'identita e il nome normalizzato, come la ricerca: i valori
// correnti del database vincono sullo snapshot del diario.

import { chiaveNomeAlimento, nomePastoCanonico, numeroEsatto } from './giornate-salvate.js';

export const MAX_RECENTI_PASTO = 8;

// Snapshot diario ripulito per il reinserimento: via grammi,
// FIX e id del vecchio uso (in AUTOMATICO il recente entra
// libero e ricalcola, mai FIX automatico).
function alimentoDaSnapshot(snapshot) {
  const { grammi, fissato, grammiFissati, id, pasto, ...alimento } = snapshot || {};
  return alimento;
}

// Tutti i recenti del pasto (senza limite), dedup per nome,
// ultimo uso in alto. `escludi` = nomi gia presenti nel pasto
// aperto: non compaiono nella lista recenti.
export function alimentiRecentiPasto(diario, nomePasto, { escludi = [], limite = Infinity } = {}) {
  const pastoCercato = nomePastoCanonico(nomePasto);
  const esclusi = new Set([...escludi].map(chiaveNomeAlimento));
  const date = Object.keys(diario || {})
    .filter((data) => /^\d{4}-\d{2}-\d{2}$/.test(data))
    .sort()
    .reverse();
  const visti = new Set();
  const recenti = [];
  for (const data of date) {
    const pasti = diario[data]?.pasti || [];
    // Piu occorrenze dello stesso nome pasto nella giornata
    // (extra rinominati): si leggono dall'ultima alla prima.
    for (let i = pasti.length - 1; i >= 0; i -= 1) {
      const pasto = pasti[i];
      if (nomePastoCanonico(pasto?.nome ?? pasto?.pasto) !== pastoCercato) continue;
      const alimenti = pasto.alimenti || [];
      for (let j = alimenti.length - 1; j >= 0; j -= 1) {
        const voce = alimenti[j];
        if (!voce?.nome) continue;
        const chiave = chiaveNomeAlimento(voce.nome);
        if (visti.has(chiave)) continue;
        const grammi = numeroEsatto(voce.grammi);
        if (grammi === null || grammi <= 0) continue;
        visti.add(chiave);
        if (esclusi.has(chiave)) continue;
        recenti.push({ nome: String(voce.nome).trim(), grammi, data, alimento: alimentoDaSnapshot(voce) });
        if (recenti.length >= limite) return recenti;
      }
    }
  }
  return recenti;
}

// Mappa nome normalizzato -> ultima grammatura nel pasto, per
// badge e inserimento dalla ricerca normale (anche oltre gli
// 8 recenti mostrati a barra vuota).
export function grammiRecentiPasto(diario, nomePasto) {
  return new Map(
    alimentiRecentiPasto(diario, nomePasto).map((recente) => [chiaveNomeAlimento(recente.nome), recente.grammi]),
  );
}

// Grammatura d'ingresso unica: integratori DOSE_FIX sempre a
// dose etichetta (invariata), altrimenti ultima grammatura
// usata in quel pasto, altrimenti 100 g.
export function grammiInserimentoAlimento(alimento, grammiRecenti) {
  if (alimento?.classeDose === 'DOSE_FIX' && Number(alimento.doseGrammi) > 0) {
    return Number(alimento.doseGrammi);
  }
  const recenti = numeroEsatto(grammiRecenti);
  return recenti !== null && recenti > 0 ? recenti : 100;
}
