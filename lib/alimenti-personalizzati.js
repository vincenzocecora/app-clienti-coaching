// Alimenti creati dal cliente: unici per cliente e condivisi da
// tutte le sue programmazioni, precedenti e successive. La copia
// resta in dati.alimentiPersonalizzati di ogni scheda con
// dati.alimentiPersonalizzatiMeta: vince la revisione più alta,
// come il diario condiviso, così eliminazioni e modifiche non
// ricompaiono da una programmazione rimasta indietro o dal Cestino.
import { ALIMENTI, NOMI_ALIMENTI_BASE } from './alimenti.js';
import { validaAlimento } from './regole-alimenti.js';
import { arricchisciAlimento } from './nutrienti.js';
import { stessoValore } from './diario-condiviso.js';
import { chiaveNomeAlimento } from './giornate-salvate.js';
import { copiaCanonicaCondivisa, nuovaMetaCondivisa, revisioneCondivisa } from './revisioni-condivise.js';

export { chiaveNomeAlimento };

const oggetto = (v) => (v && typeof v === 'object' && !Array.isArray(v) ? v : {});
const copia = (v) => JSON.parse(JSON.stringify(v ?? null));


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
  return revisioneCondivisa(oggetto(dati).alimentiPersonalizzatiMeta);
}

export function nuovaMetaAlimentiPersonalizzati(metaPrecedente) {
  return nuovaMetaCondivisa(metaPrecedente);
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
// più recente prima, Cestino dopo).
export function alimentiPersonalizzatiCanonici(schede) {
  // Regola unica revisioni: massima vince, a pari la prima copia in
  // priorità, mai unione (eliminazioni non resuscitano). Senza
  // revisione migrazione con unione di tutte le programmazioni.
  const { elenco, revisioneMax, schedaScelta } = copiaCanonicaCondivisa(
    schede, (s) => revisioneAlimentiPersonalizzati(s.dati),
  );
  let alimenti;
  let meta;
  if (revisioneMax > 0) {
    alimenti = normalizzaAlimentiPersonalizzati(schedaScelta.dati?.alimentiPersonalizzati);
    const metaCandidata = oggetto(schedaScelta.dati?.alimentiPersonalizzatiMeta);
    const normalizzataDiversa = !stessoValore(
      schedaScelta.dati?.alimentiPersonalizzati || [], alimenti,
    );
    meta = normalizzataDiversa
      ? nuovaMetaAlimentiPersonalizzati(metaCandidata)
      : { versione: 1, revisione: revisioneMax, aggiornatoIl: metaCandidata.aggiornatoIl || new Date(revisioneMax).toISOString() };
  } else {
    alimenti = normalizzaAlimentiPersonalizzati(
      elenco.flatMap((s) => (Array.isArray(s.dati?.alimentiPersonalizzati) ? s.dati.alimentiPersonalizzati : [])),
    );
    meta = nuovaMetaAlimentiPersonalizzati(null);
  }
  const daPropagare = elenco.some((s) => revisioneAlimentiPersonalizzati(s.dati) < meta.revisione);
  return { alimenti, meta, daPropagare };
}

// Modifica nome/valori di un alimento creato: validazione unica
// (precisione conservata, plausibilità, formula fibre/polioli/
// alcol). Kcal vuote = calcolate dai macro senza arrotondare i
// macro. Extra già noti restano; tipo/base/fonte/URL esistenti
// restano, mai una fonte inventata.
export function modificaAlimentoPersonalizzato(originale, { nome, kcal, c, p, g }) {
  const candidato = {
    ...copia(originale || {}),
    nome: String(nome || '').trim().replace(/\s+/g, ' '),
    c, p, g,
  };
  if (kcal === '' || kcal === null || kcal === undefined) delete candidato.kcal;
  else candidato.kcal = kcal;
  // Extra già noti non superano i nuovi macro: riallineati al totale.
  const numero = (v) => parseFloat(String(v ?? '').replace(',', '.'));
  if (Number.isFinite(numero(candidato.zuccheri)) && Number.isFinite(numero(c))) {
    candidato.zuccheri = Math.min(numero(candidato.zuccheri), numero(c));
  }
  if (Number.isFinite(numero(candidato.polioli)) && Number.isFinite(numero(c))) {
    candidato.polioli = Math.min(numero(candidato.polioli), numero(c));
  }
  if (Number.isFinite(numero(candidato.grassiSaturi)) && Number.isFinite(numero(g))) {
    candidato.grassiSaturi = Math.min(numero(candidato.grassiSaturi), numero(g));
  }
  const { alimento, errori } = validaAlimento(candidato, {
    origine: 'modifica',
    basi: NOMI_ALIMENTI_BASE,
  });
  if (errori.length) return { errore: errori.join(' ') };
  // Derivati ricalcolati dall'arricchimento, mai valori vecchi.
  delete alimento.grassiInsaturi;
  delete alimento.carboidratiComplessi;
  delete alimento.proteineNobili;
  return { alimento: arricchisciAlimento(alimento) };
}
