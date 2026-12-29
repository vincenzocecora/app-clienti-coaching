// Alimentazione unica del cliente, fuori dalle programmazioni:
// Generatore unico AUTOMATICO/MANUALE vive una sola volta nella
// HOME, non più dentro ogni scheda. Diario, giornate salvate e
// alimenti creati restano le copie canoniche uniche per cliente
// (stessa copia propagata in ogni programmazione, Cestino incluso,
// con revisione anti-resurrezione). Il target macro invece non è
// unico: segue la programmazione attiva nella data selezionata,
// con gli snapshot per periodo.

import { diarioCanonico, periodoMacroPerData, righeMacroSnapshot } from './diario-condiviso.js';
import { alimentiPersonalizzatiCanonici } from './alimenti-personalizzati.js';
import { giornateSalvateCanoniche } from './giornate-salvate.js';
import { risolutoreAlimenti, unisciDatabaseAlimenti } from './alimenti.js';
import { ordinaSchedePerDataProgrammazione } from './scheda.js';
import { dataDaIso, dataIsoValida } from './date-orari.js';

// Parti condivise uniche per cliente, salvate in ogni scheda.
export const CHIAVI_CONDIVISE_ALIMENTAZIONE = [
  'diarioAlimentare',
  'diarioAlimentareMeta',
  'alimentiPersonalizzati',
  'alimentiPersonalizzatiMeta',
  'giornateAlimentari',
  'giornateAlimentariMeta',
];

export function condivisiDaDati(dati) {
  const condivisi = {};
  CHIAVI_CONDIVISE_ALIMENTAZIONE.forEach((k) => { condivisi[k] = dati?.[k]; });
  return condivisi;
}

// Priorità copie canoniche: programmazioni attive dalla più recente,
// poi quelle nel Cestino (stessa regola della pagina scheda).
export function schedeInPrioritaAlimentazione(schede) {
  const elenco = (schede || []).filter((s) => s && typeof s === 'object');
  return [
    ...ordinaSchedePerDataProgrammazione(elenco.filter((x) => !x.dati?.cestinata)),
    ...ordinaSchedePerDataProgrammazione(elenco.filter((x) => x.dati?.cestinata)),
  ];
}

// Programmazione più recente non cestinata (nome cliente, check).
export function schedaAttualeCliente(schede) {
  return ordinaSchedePerDataProgrammazione(
    (schede || []).filter((x) => x && typeof x === 'object' && !x.dati?.cestinata),
  )[0] || null;
}

// Senza programmazione (nessuna scheda non cestinata): il
// Generatore non è utilizzabile, nemmeno da URL diretto
// ?vista=generatore. Consigli e Database restano
// aperti: testi e database non dipendono da una programmazione.
export function senzaProgrammazioneCliente(schede) {
  return !schedaAttualeCliente(schede);
}

// Blocco rinnovo: stessa regola della scheda. Se la programmazione
// più recente è scaduta (prossimo check + 10 giorni), anche
// l'Alimentazione unica resta bloccata come prima dentro la scheda.
export function programmazioneScadutaCliente(schede, oggiIso) {
  const ultima = schedaAttualeCliente(schede);
  const dataCheck = dataDaIso(ultima?.dati?.prossimoCheck?.data);
  if (!dataCheck || !dataIsoValida(oggiIso)) return false;
  const scadenza = new Date(dataCheck.getFullYear(), dataCheck.getMonth(), dataCheck.getDate() + 10);
  const oggi = dataDaIso(oggiIso);
  return oggi > scadenza;
}

// Regola unica di blocco Alimentazione, stessa per card HOME,
// tasto MANGIA e URL diretto (?vista=generatore|consigli):
// - programmazione scaduta: Generatore e Consigli e Database
//   bloccati per il cliente; in gestione coach (casetta) il
//   coach entra comunque, la scadenza blocca solo il cliente.
// - senza programmazione: bloccato solo il Generatore (anche
//   per il coach: diario/giornate/alimenti vivono nelle schede);
//   Consigli e Database restano aperti.
// Ritorna 'scaduta', 'senza-programmazione' oppure null.
export function bloccoSezioneAlimentazione(sezione, schede, oggiIso, gestioneCoach = false) {
  if (!gestioneCoach && programmazioneScadutaCliente(schede, oggiIso)) return 'scaduta';
  if (sezione !== 'consigli' && senzaProgrammazioneCliente(schede)) return 'senza-programmazione';
  return null;
}

// Dati unici per Generatore unico in HOME:
// - kcal: righe macro della programmazione attiva oggi (target
//   secondo programmazione/data, mai quelle di una vecchia scheda
//   aperta per caso); senza periodo, righe della scheda attuale.
// - diario/giornate/alimenti: copie canoniche uniche per cliente.
// - daPropagare: true se una copia canonica va riscritta nelle
//   schede (migrazione/unione), come nella pagina scheda.
export function datiAlimentazioneUnica(schede, oggiIso) {
  const priorita = schedeInPrioritaAlimentazione(schede);
  const attuale = schedaAttualeCliente(schede);
  const canonico = diarioCanonico(priorita);
  const personalizzati = alimentiPersonalizzatiCanonici(priorita);
  const giornate = giornateSalvateCanoniche(
    priorita,
    risolutoreAlimenti(unisciDatabaseAlimenti(personalizzati.alimenti, [])),
  );
  const condivisi = {
    diarioAlimentare: canonico.diario,
    diarioAlimentareMeta: canonico.meta,
    alimentiPersonalizzati: personalizzati.alimenti,
    alimentiPersonalizzatiMeta: personalizzati.meta,
    giornateAlimentari: giornate.giornate,
    giornateAlimentariMeta: giornate.meta,
  };
  const periodo = dataIsoValida(oggiIso) ? periodoMacroPerData(priorita, oggiIso) : null;
  const righePeriodo = periodo?.righe?.length ? periodo.righe : righeMacroSnapshot(attuale?.dati?.kcal);
  const dati = {
    clienteNome: attuale?.dati?.clienteNome || '',
    dataScheda: periodo?.dataProgrammazione || attuale?.dati?.dataScheda || '',
    kcal: righePeriodo.map((r) => ({
      nome: r.nome,
      target: r.target,
      proteine: r.proteine,
      carboidrati: r.carboidrati,
      grassi: r.grassi,
    })),
    ...condivisi,
  };
  return {
    dati,
    condivisi,
    periodo,
    schedaAttuale: attuale,
    daPropagare: Boolean(canonico.daPropagare || personalizzati.daPropagare || giornate.daPropagare),
  };
}
