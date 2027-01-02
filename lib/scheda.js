// Modello dati della scheda + calcoli + contenuti precompilati.
// Fonte: Specifica Fase 0 (9 dicembre 2026) e foglio per sviluppatori.
// La scheda è congelata in v1: non aggiungere sezioni.
import { dataCivileRomaIso, dataDaIso, dataItalianaInIso, dataValidaOvuota, oraValidaOvuota, partiDataIso } from './date-orari.js';
// Punto 21: formattaData vive solo nel formattatore unico
// lib/date-orari.js (gg-mm-aaaa); qui resta solo il re-export.
export { formattaData } from './date-orari.js';
import { storicoTargetMacroNormalizzato } from './diario-condiviso.js';
import { numeroConVirgola, numeroNonNegativo } from './numeri-non-negativi.js';

// Ordine/nomi approvati 2026-12-24; chiavi dati invariate, così i
// valori già salvati restano sulla loro plica.
export const PLICHE = ['tricipite', 'sottoscapolare', 'petto', 'ascella', 'sovrailiaca', 'addome', 'coscia'];
export const PLICHE_LABEL = {
  tricipite: 'Tricipitale',
  sottoscapolare: 'Sottoscapolare',
  petto: 'Pettorale',
  ascella: 'Ascellare',
  sovrailiaca: 'Sovrailiaca',
  addome: 'Addominale',
  coscia: 'Mediana coscia',
};

export const CIRCONFERENZE = [
  'spalle', 'torace', 'addome', 'fianchi',
  'braccioRilassato', 'braccioContratto', 'avambraccio', 'coscia', 'polpaccio',
];
export const CIRCONFERENZE_LABEL = {
  spalle: 'Spalle',
  torace: 'Torace',
  addome: 'Addome',
  fianchi: 'Fianchi',
  braccioRilassato: 'Braccio rilassato',
  braccioContratto: 'Braccio contratto',
  avambraccio: 'Avambraccio',
  coscia: 'Coscia',
  polpaccio: 'Polpaccio',
};

// BIA 2026-12-24: dati manuali della bilancia esterna, mai collegati
// alle pliche. fm resta la percentuale manuale; lbm è calcolata da
// peso e fm (il vecchio valore manuale non viene più letto/mostrato);
// densitaOssea conserva la chiave dati ma si chiama Massa ossea kg.
export const BIA_CAMPI = [
  'fm', 'lbm', 'acqua', 'densitaOssea', 'bmr', 'etaMetabolica', 'grassoViscerale',
];
// Solo visualizzazione cliente: BMR ultimo perché occupa l'intera
// riga; editor e pop-up D conservano BIA_CAMPI.
export const BIA_CAMPI_CLIENTE = [
  'fm', 'lbm', 'acqua', 'densitaOssea', 'etaMetabolica', 'grassoViscerale', 'bmr',
];
export const BIA_LABEL = {
  fm: 'Massa grassa',
  lbm: 'Massa magra',
  acqua: 'Acqua totale',
  densitaOssea: 'Massa ossea',
  bmr: 'Metabolismo basale (BMR)',
  etaMetabolica: 'Età metabolica',
  grassoViscerale: 'Grasso viscerale',
};
export const BIA_UNITA = {
  fm: '%', lbm: 'kg', acqua: '%', densitaOssea: 'kg',
  bmr: 'kcal', etaMetabolica: 'anni', grassoViscerale: '',
};

export const ATTREZZI_CARDIO = ['Tapis roulant', 'Ellittica', 'Climbmill', 'Step', 'Cyclette'];
// Minuti cardio, soli numeri: 5..30, poi 45 e 60 (niente 35).
export const TEMPI_CARDIO = ['', '5', '10', '15', '20', '25', '30', '45', '60']; // '' = '-'
export const PEN_RES = ['', ...Array.from({ length: 15 }, (_, i) => String(i + 1))];
export const VELOCITA = ['', ...Array.from({ length: 25 }, (_, i) => String(i + 1))];

// Attivazione/Defaticamento: una sola regola intestazioni per cliente,
// editor e PDF. Cardio CARDIO/MIN/INC/RES/VEL, esercizi
// Esercizio/Set/Rep/Rec; l'ordine delle righe non cambia e
// l'intestazione si ripete a ogni cambio tipo.
export function colonneAttivazioneDefaticamento(tipo) {
  return tipo === 'cardio' ? ['CARDIO', 'MIN', 'INC/RES', 'VEL'] : ['Esercizio', 'Set', 'Rep', 'Rec'];
}
// INC/RES e lunga per la sua colonna (larghezze invariate): carattere
// grassetto 10px come le altre intestazioni, spostata a sinistra di
// circa 6px, una riga sola. Stessa regola cliente, editor e PDF
// (SchedaView in stampa).
export const STILE_INTESTAZIONE_INC_RES = {
  display: 'inline-block', fontSize: 10, fontWeight: 700,
  whiteSpace: 'nowrap', transform: 'translateX(-6px)',
};
// Dati salvati compatibili: vecchi valori P5/V6 e minuti con
// apostrofo (30') si leggono e si mostrano come soli numeri 5/6/30;
// i nuovi salvataggi sono numerici.
export function valoreCardioSenzaPrefisso(valore, prefisso) {
  return String(valore ?? '').trim().replace(new RegExp(`^${prefisso}(?=[0-9])`, 'i'), '');
}
export function minutiCardio(valore) {
  return String(valore ?? '').trim().replace(/'$/, '');
}

// 16 tecniche di intensità, Slow-Negative incluso (decisione 10 dicembre 2026).
export const TECNICHE = [
  'Rep-Range', 'RM', 'Series-Add', 'Baseline', 'FERMO', 'Back-Off',
  'Drop-Set', 'Cluster-Set', 'Rest-Pause', 'Iso-Rest', 'Iso-Hold',
  'Time-Contrast', 'Slow-Negative', 'Super-Set', 'Tri-Set', 'Giant-Set',
];

// Compatibilità dati salvati: la vecchia etichetta errata viene
// sempre letta/mostrata/salvata con il nome corretto, una sola regola.
export function nomeTecnica(tecnica) {
  const chiave = String(tecnica || '').trim().toLowerCase();
  if (chiave === 'time-constrast') return 'Time-Contrast';
  if (chiave === 'pause-rep') return 'FERMO';
  return tecnica || '';
}

// Spiegazioni esatte dalla scheda di Vincenzo (foto "TECNICHE D'INTENSITÀ | PROGRESSIONI").
export const TECNICHE_SPIEGAZIONE = {
  'Rep-Range': 'Parti dal numero minimo di rep indicate nel range rep. Di settimana in settimana cerca di aumentare il numero delle rep. Se completi con buona tecnica tutte le rep indicate nel range aumenta il carico e riparti dal minimo di rep.',
  'Series-Add': 'Aggiungi una serie bonus ogni 2 settimane.',
  'RM': 'Indica il numero massimo di ripetizioni da toccare a cedimento nel primo set. Gli altri set devi essere costretto a chiuderli con lo stesso carico ma con rep minori rispetto alla serie precedente. Quindi seleziona un carico che ti porti a chiudere a stento il primo set.',
  'Baseline': 'Parti dal numero minimo di rep indicate arrivando al cedimento con il carico assegnato. Se scendi sotto il numero di rep indicato (anche in una sola serie), diminuisci il carico del 5/10% e chiudi sempre al di sopra della baseline di rep.',
  'FERMO': 'Fermi di un tot di secondi in una determinata fase di ogni rep. Esegui come indicato nella programmazione.',
  'Drop-Set': 'Parti con un carico che ti porti al cedimento tecnico (o molto vicino) sulle prime rep indicate, scala circa il 20% del carico selezionato e finisci la serie eseguendo l’altro numero di rep indicate.',
  'Cluster-Set': 'Unica serie composta dal numero di ripetizioni indicate. Seleziona un carico che ti porti a cedimento entro le rep indicate dall’RM. Dopo essere andato a cedimento nel primo gruppetto di rep, recupera il tempo indicato e cumula le ripetizioni che riesci a chiudere fino a raggiungere il totale.',
  'Back-Off': 'Serie di rifinitura/scarico. Diminuisci il carico del 20-30% ed esegui una serie bonus composta dalle rep indicate nella programmazione.',
  'Rest-Pause': 'Ogni serie è composta da 2 o più gruppetti di rep. Seleziona un carico che ti porti vicino al cedimento nel primo numero di rep indicate, dopodiché recupera i secondi indicati e riparti con l’altro/i gruppetto/i di rep.',
  'Iso-Rest': 'Ogni serie è composta da 2 gruppetti di rep. Al termine del primo gruppetto di rep resta in isometria i secondi indicati dopodiché esegui le altre rep indicate.',
  'Iso-Hold': 'Ogni ripetizione viene tenuta in concentrica massima per le rep ed il tempo indicato nella programmazione.',
  'Time-Contrast': 'Ogni serie viene eseguita con un mix di ripetizioni lente (4s eccentriche e concentriche) e veloci (1s eccentriche e concentriche) come indicato nella programmazione.',
  'Slow-Negative': 'Serie da eseguire con un rallentamento sulla fase eccentrica con una concentrica più veloce ed esplosiva.',
  'Super-Set': 'Serie composte da due esercizi eseguiti in successione.',
  'Tri-Set': 'Serie composte da tre esercizi eseguiti in successione.',
  'Giant-Set': 'Serie composte da quattro o più esercizi eseguiti in successione.',
};

export const INTEGRATORI = [
  { nome: 'Multivitaminico', dose: '1 compressa al giorno' },
  { nome: 'Creatina', dose: '5g al giorno' },
  { nome: 'Aminoacidi essenziali', dose: '1g x 10kg di peso corporeo' },
  { nome: 'Aminoacidi ramificati', dose: '1g x 10kg di peso corporeo' },
  { nome: 'Proteine in polvere', dose: "all'occorrenza per raggiungere la quota proteica stabilita" },
  { nome: 'Omega-3', dose: '2 soft gel al giorno (1 insieme alla colazione, 1 insieme alla cena)' },
  { nome: 'Altro', dose: '' },
];

// ---- Calcoli ----

export function calcolaEta(dataNascita, dataRiferimento) {
  // Solo date esistenti: 29-02 non bisestile / 31-02 -> nessuna età.
  // Riferimento opzionale: nel pop-up D l'età è alla data della
  // programmazione precedente, non a oggi.
  const n = dataDaIso(dataNascita);
  if (!n) return '';
  const oggi = dataDaIso(String(dataRiferimento || '').slice(0, 10)) || new Date();
  let eta = oggi.getFullYear() - n.getFullYear();
  const m = oggi.getMonth() - n.getMonth();
  if (m < 0 || (m === 0 && oggi.getDate() < n.getDate())) eta -= 1;
  return eta >= 0 ? eta : '';
}

// Ordine delle schede ovunque vengano elencate: data di inizio
// programmazione (dati.dataScheda), più recenti in alto e più vecchie
// in basso. La data di creazione/modifica non decide la posizione: una
// scheda creata successivamente ma datata più vecchia scende sotto le
// programmazioni più nuove. Solo a parità di data programmazione (o se
// la data manca/non è valida, schede in fondo) si usa la creazione come
// spareggio, dalla più recente alla più vecchia.
export function ordinaSchedePerDataProgrammazione(schede) {
  const tempoProgrammazione = (scheda) => {
    const valore = String(scheda?.dati?.dataScheda || '').trim();
    // Solo date esistenti: niente rollover 31-02 -> marzo.
    const data = dataDaIso(valore.slice(0, 10)) || dataDaIso(dataItalianaInIso(valore));
    return data ? data.getTime() : null;
  };
  const tempoCreazione = (scheda) => {
    const tempo = new Date(scheda?.created_at || 0).getTime();
    return Number.isNaN(tempo) ? 0 : tempo;
  };
  return [...(schede || [])].sort((a, b) => {
    const dataA = tempoProgrammazione(a);
    const dataB = tempoProgrammazione(b);
    if (dataA !== null && dataB !== null && dataA !== dataB) return dataB - dataA;
    if (dataA !== null && dataB === null) return -1;
    if (dataA === null && dataB !== null) return 1;
    // Spareggio finale id, come nelle funzioni SQL: stessa ultima
    // scheda ovunque (calendario, promemoria, coach 20, editor).
    return tempoCreazione(b) - tempoCreazione(a)
      || String(b?.id || '').localeCompare(String(a?.id || ''));
  });
}

// ---- Settimane Allenamento: regola unica (audit21 Blocco B) ----
// Date solo civili (giorni di calendario Europe/Rome): niente
// millisecondi locali, quindi i cambi ora primavera/autunno e il
// fuso del telefono non spostano mai la settimana. Settimane
// sempre lunedì-domenica: la Settimana 1 parte il primo lunedì
// strettamente successivo alla data scheda (anche se la scheda è
// di lunedì, parte il lunedì dopo). Prima di quel lunedì l'app è
// già posizionata su Settimana 1.
//
// Con data prossimo check: numeroSettimane dal lunedì di inizio
// al check (check prima dell'inizio o nella prima settimana = 1
// settimana, mai il vecchio ripiego a 6), settimana corrente
// ferma all'ultima. Senza prossimo check: selettore sempre 1-6
// del ciclo corrente, ma internamente i cicli restano separati
// con chiavi assolute in settimane{} (ciclo 1 = 1-6, ciclo 2 =
// 7-12, ciclo 3 = 13-18...): i dati esistenti settimane[1..6]
// sono il primo ciclo, niente viene sovrascritto o perso, e la
// nuova Settimana 1 (assoluta 7, 13...) suggerisce in grigio
// l'ultimo Kg/Rep del ciclo precedente. Nessuna scritta di ciclo
// in app finché Vincenzo non la sceglie (anteprima a parte).
export const SETTIMANE_PER_CICLO = 6;

// Numero di giorno civile (giorni dall'epoca, calendario
// gregoriano): aritmetica esatta senza fusi né DST.
function giornoCivile(parti) {
  const d = new Date(Date.UTC(2000, parti.mese - 1, parti.giorno));
  d.setUTCFullYear(parti.anno);
  return Math.round(d.getTime() / 86400000);
}
function isoDaGiornoCivile(giorno) {
  const d = new Date(giorno * 86400000);
  const due = (n) => String(n).padStart(2, '0');
  return `${String(d.getUTCFullYear()).padStart(4, '0')}-${due(d.getUTCMonth() + 1)}-${due(d.getUTCDate())}`;
}

export function calcoloSettimane(dataScheda, dataProssimoCheck, oggi = new Date()) {
  const inizio = partiDataIso(String(dataScheda || '').slice(0, 10));
  const fine = partiDataIso(String(dataProssimoCheck || '').slice(0, 10));
  const senzaProssimoCheck = !fine;
  if (!inizio) {
    return {
      numeroSettimane: SETTIMANE_PER_CICLO, settimanaCorrente: 1,
      settimanaAssolutaCorrente: 1, cicloCorrente: 1,
      senzaProssimoCheck, inizioSettimana1: null,
    };
  }
  const giornoScheda = giornoCivile(inizio);
  // 1970-01-01 era giovedì: giorno della settimana lunedì=0.
  const giornoSettimana = (((giornoScheda + 3) % 7) + 7) % 7;
  const inizioSettimana1Giorno = giornoScheda + (7 - giornoSettimana);
  const inizioSettimana1 = isoDaGiornoCivile(inizioSettimana1Giorno);
  const numeroSettimane = fine
    ? Math.max(1, Math.ceil((giornoCivile(fine) - inizioSettimana1Giorno) / 7))
    : SETTIMANE_PER_CICLO;
  const oggiCivile = partiDataIso(dataCivileRomaIso(oggi));
  const trascorse = oggiCivile
    ? Math.max(0, Math.floor((giornoCivile(oggiCivile) - inizioSettimana1Giorno) / 7))
    : 0;
  if (fine) {
    const settimanaCorrente = Math.min(numeroSettimane, trascorse + 1);
    return {
      numeroSettimane, settimanaCorrente,
      settimanaAssolutaCorrente: settimanaCorrente, cicloCorrente: 1,
      senzaProssimoCheck, inizioSettimana1,
    };
  }
  return {
    numeroSettimane,
    settimanaCorrente: (trascorse % SETTIMANE_PER_CICLO) + 1,
    settimanaAssolutaCorrente: trascorse + 1,
    cicloCorrente: Math.floor(trascorse / SETTIMANE_PER_CICLO) + 1,
    senzaProssimoCheck, inizioSettimana1,
  };
}

// Settimana mostrata nel selettore (1-6 senza check, 1..numero
// con check) -> chiave assoluta nei dati. Senza check la
// selezione è sempre dentro il ciclo corrente: le settimane dei
// cicli passati restano salvate ma non si riaprono dal selettore.
export function settimanaAssolutaDaSelezionata(settimanaSelezionata, calcolo) {
  const w = Math.max(1, Math.floor(Number(settimanaSelezionata) || 1));
  if (!calcolo?.senzaProssimoCheck) return w;
  return ((Math.max(1, calcolo.cicloCorrente || 1) - 1) * SETTIMANE_PER_CICLO) + w;
}

// Settimana assoluta salvata -> settimana mostrata: senza check
// sempre 1-6 (7 si mostra 1), con check quella vera anche
// oltre la 6. Valore non valido: invariato (etichette vecchie).
export function settimanaVistaDaAssoluta(settimanaAssoluta, senzaProssimoCheck) {
  const w = Math.floor(Number(settimanaAssoluta));
  if (!Number.isFinite(w) || w < 1) return settimanaAssoluta;
  return senzaProssimoCheck ? ((w - 1) % SETTIMANE_PER_CICLO) + 1 : w;
}

// Selezione settimana legata alla lettera del programma (non
// alla posizione): eliminando o invertendo programmi, ogni
// lettera conserva la sua settimana. La selezione è sempre
// limitata alle settimane esistenti: se il numero si restringe
// (check spostato prima) una vecchia selezione fuori intervallo
// rientra nell'ultima settimana, mai scrivibile fuori.
export function chiaveSelezioneProgramma(programma, indice) {
  return String(programma?.nome || '').trim() || `#${indice}`;
}
export function settimanaProgrammaSelezionata(selezioni, programma, indice, numeroSettimane, settimanaCorrente) {
  const massimo = Math.max(1, Math.floor(Number(numeroSettimane) || 1));
  const scelta = Number(selezioni?.[chiaveSelezioneProgramma(programma, indice)]);
  const base = Number.isFinite(scelta) && scelta >= 1 ? Math.floor(scelta) : (Number(settimanaCorrente) || 1);
  return Math.min(massimo, Math.max(1, base));
}
export function selezioniConSettimanaProgramma(selezioni, programma, indice, settimana, numeroSettimane) {
  const massimo = Math.max(1, Math.floor(Number(numeroSettimane) || 1));
  const valore = Math.min(massimo, Math.max(1, Math.floor(Number(settimana) || 1)));
  return { ...(selezioni || {}), [chiaveSelezioneProgramma(programma, indice)]: valore };
}

// Valore Kg/Rep di una settimana assoluta. Il vecchio valore
// singolo (e.kg / e.repChiuse) vale come Settimana 1 solo se
// settimane[1] non ha quel campo (mai nelle settimane dopo).
export function valoreCaricoSettimana(esercizio, campo, settimanaAssoluta) {
  const w = Math.floor(Number(settimanaAssoluta));
  if (!esercizio || !campo || !Number.isFinite(w) || w < 1) return '';
  const valore = esercizio.settimane?.[w]?.[campo];
  if (valore !== undefined && valore !== null) return valore;
  return w === 1 ? (esercizio[campo] ?? '') : '';
}

// Esercizio aggiornato con Kg/Rep della settimana assoluta:
// tutte le altre settimane (cicli passati inclusi) restano
// intatte; il campo singolo legacy si aggiorna solo in
// Settimana 1 assoluta, come prima.
export function esercizioConCaricoSettimana(esercizio, campo, valore, settimanaAssoluta) {
  const w = Math.max(1, Math.floor(Number(settimanaAssoluta) || 1));
  return {
    ...esercizio,
    ...(w === 1 ? { [campo]: valore } : {}),
    settimane: {
      ...(esercizio?.settimane || {}),
      [w]: { ...(esercizio?.settimane?.[w] || {}), [campo]: valore },
    },
  };
}

// Suggerimento in grigio (placeholder) per Kg / Rep chiuse:
// l'ultimo valore inserito nelle settimane assolute precedenti,
// anche con settimane intermedie vuote; Kg e Rep indipendenti.
// Nella prima Settimana 1 assoluta nessun suggerimento (il
// cliente vede la programmazione precedente col tasto P); nella
// Settimana 1 di un nuovo ciclo senza check (assoluta 7, 13...)
// il suggerimento è l'ultimo valore del ciclo precedente, a
// partire dalla sua settimana 6.
export function suggerimentoCaricoSettimana(esercizio, campo, settimanaAssoluta) {
  const pieno = (v) => v != null && String(v).trim() !== '';
  const w = Math.floor(Number(settimanaAssoluta));
  if (!esercizio || !campo || !Number.isFinite(w) || w <= 1) return '';
  for (let p = w - 1; p >= 1; p -= 1) {
    const v = valoreCaricoSettimana(esercizio, campo, p);
    if (pieno(v)) return v;
  }
  return '';
}

// Copia programmazione: solo lo scheletro. Restano lettera del
// programma ed esercizi con Set/Rep/Rec/Tecnica; non vengono mai
// copiati carichi Kg, Rep chiuse segnate (in nessuna settimana)
// né le Note generali.
export function programmiSenzaCarichi(programmi) {
  return (programmi || []).map((programma) => ({
    nome: programma.nome,
    esercizi: (programma.esercizi || []).map((esercizio) => ({
      nome: esercizio.nome || '',
      set: esercizio.set || '',
      rep: esercizio.rep || '',
      rec: esercizio.rec || '',
      kg: '',
      repChiuse: '',
      tecnica: nomeTecnica(esercizio.tecnica),
    })),
  }));
}

// Programma precedente da mostrare in editor: ultima settimana in
// cui è stato segnato almeno un Kg o una Rep chiusa. Se in quella
// settimana una casella è vuota, si inserisce l'ultimo valore fatto
// nelle settimane precedenti (marcato come precedente, in grigio).
export function programmaPrecedenteUltimaSettimana(programma) {
  if (!programma) return null;
  const pieno = (v) => v != null && String(v).trim() !== '';
  const valoreSettimana = (e, campo, settimana) => {
    const v = e.settimane?.[settimana]?.[campo];
    if (pieno(v)) return v;
    if (settimana === 1 && e.settimane?.[1]?.[campo] === undefined && pieno(e[campo])) return e[campo];
    return '';
  };
  let ultima = 0;
  (programma.esercizi || []).forEach((e) => {
    Object.keys(e.settimane || {}).forEach((chiave) => {
      const w = Number(chiave);
      if (Number.isFinite(w) && w > ultima && (pieno(e.settimane[chiave]?.kg) || pieno(e.settimane[chiave]?.repChiuse))) ultima = w;
    });
    if (ultima < 1 && (pieno(e.kg) || pieno(e.repChiuse))) ultima = 1;
  });
  const settimana = ultima || 1;
  const ultimoValore = (e, campo) => {
    const attuale = valoreSettimana(e, campo, settimana);
    if (pieno(attuale)) return { valore: attuale, precedente: false };
    for (let w = settimana - 1; w >= 1; w -= 1) {
      const v = valoreSettimana(e, campo, w);
      if (pieno(v)) return { valore: v, precedente: true };
    }
    return { valore: '', precedente: false };
  };
  return {
    nome: programma.nome,
    settimana,
    noteGenerali: programma.noteGenerali || [],
    esercizi: (programma.esercizi || []).map((e) => ({
      nome: e.nome || '', set: e.set || '', rep: e.rep || '', rec: e.rec || '', tecnica: nomeTecnica(e.tecnica),
      kg: ultimoValore(e, 'kg'), repChiuse: ultimoValore(e, 'repChiuse'),
    })),
  };
}

// Jackson & Pollock 7 pliche + Siri. Restituisce null se incompleto
// o senza sesso valido: mai formula Uomo assunta (audit21).
export function jacksonPollock(pliche, sesso, eta, peso) {
  if (sesso !== 'Uomo' && sesso !== 'Donna') return null;
  const valori = PLICHE.map((k) => numeroConVirgola(pliche[k]));
  if (valori.some((v) => Number.isNaN(v)) || eta === '' || eta == null) return null;
  const somma = valori.reduce((a, b) => a + b, 0);
  const e = Number(eta);
  let densita;
  if (sesso === 'Donna') {
    densita = 1.097 - 0.00046971 * somma + 0.00000056 * somma * somma - 0.00012828 * e;
  } else {
    densita = 1.112 - 0.00043499 * somma + 0.00000055 * somma * somma - 0.00028826 * e;
  }
  const perc = 495 / densita - 450;
  const p = numeroConVirgola(peso);
  const fm = !Number.isNaN(p) ? (p * perc) / 100 : null;
  const ffm = fm != null ? p - fm : null;
  return { somma, densita, perc, fm, ffm };
}

// B.M.I. automatico da peso kg e altezza cm; null se manca un dato.
export function calcolaBMI(peso, altezzaCm) {
  const p = numeroConVirgola(peso);
  const a = numeroConVirgola(altezzaCm);
  if (!Number.isFinite(p) || !Number.isFinite(a) || p <= 0 || a <= 0) return null;
  const metri = a / 100;
  return p / (metri * metri);
}

// Massa magra BIA automatica: peso x (100 - Massa grassa % manuale
// della bilancia esterna) / 100. Nessun collegamento con le pliche.
export function massaMagraBIA(peso, massaGrassaPercentuale) {
  const p = numeroConVirgola(peso);
  const fm = numeroConVirgola(massaGrassaPercentuale);
  if (!Number.isFinite(p) || !Number.isFinite(fm) || p <= 0 || fm < 0 || fm > 100) return null;
  return (p * (100 - fm)) / 100;
}

export function kcalDaMacro(p, c, g) {
  // Virgola decimale accettata; macro negativi respinti (valgono 0).
  const pp = numeroNonNegativo(p);
  const cc = numeroNonNegativo(c);
  const gg = numeroNonNegativo(g);
  return pp * 4 + cc * 4 + gg * 9;
}

// ---- Scheda vuota / precompilata ----

// Sesso della nuova scheda: dalla programmazione precedente se c'è,
// altrimenti dal sesso scelto in registrazione (profilo), così la prima
// scheda di una donna nasce Donna e quella di un uomo nasce Uomo.
// Senza sesso noto resta vuoto: nessun pallino preselezionato e
// calcoli fermi finché il coach sceglie M/F (scelta Vincenzo audit21).
export function sessoNuovaScheda(sessoProfilo, sessoPrecedente) {
  if (sessoPrecedente === 'Uomo' || sessoPrecedente === 'Donna') return sessoPrecedente;
  if (sessoProfilo === 'Uomo' || sessoProfilo === 'Donna') return sessoProfilo;
  return '';
}

export function nuovaSchedaVuota() {
  return {
    clienteNome: '',
    dataScheda: dataCivileRomaIso(),
    sesso: '',
    anagrafica: { dataNascita: '', altezza: '', peso: '' },
    pliche: { petto: '', ascella: '', tricipite: '', sottoscapolare: '', addome: '', sovrailiaca: '', coscia: '' },
    circonferenze: { spalle: '', torace: '', addome: '', fianchi: '', braccioRilassato: '', braccioContratto: '', avambraccio: '', coscia: '', polpaccio: '' },
    bia: { fm: '', lbm: '', acqua: '', grassoViscerale: '', densitaOssea: '', etaMetabolica: '', bmr: '' },
    kcal: [{ nome: '', target: '', proteine: '', carboidrati: '', grassi: '' }],
    integrazione: INTEGRATORI.map((i) => ({ nome: i.nome, selezionato: false, note: '' })),
    attivazione: attivazionePrecompilata(),
    defaticamento: defaticamentoPrecompilato(),
    programmi: [
      { nome: 'A', esercizi: [] },
      { nome: 'B', esercizi: [] },
      { nome: 'C', esercizi: [] },
    ],
    prossimoCheck: { data: '', ora: '' },
  };
}

function rigaEsercizio(nome, set, rep, rec, nota) {
  return { tipo: 'esercizio', nome, set, rep, rec, nota: nota || '', notaAperta: false };
}
function rigaCardio(attrezzo, tempo, penRes, velocita, nota) {
  return { tipo: 'cardio', attrezzo, tempo, penRes, velocita, nota: nota || '', notaAperta: false };
}

export function attivazionePrecompilata() {
  return [
    rigaCardio('Tapis roulant', '5', '3', '5', ''),
    rigaEsercizio('Dislocazioni con asta / band elastica', '2', '10', '30"', ''),
    rigaEsercizio('Aperture posteriori band elastica in piedi', '2', '10', '30"', ''),
    rigaEsercizio('Squat', '2', '10', '30"', 'Carico corporeo.'),
    rigaEsercizio('Frog squat isometrico in buca', '2', '30"', '30"', ''),
    rigaEsercizio('Serie di avvicinamento', '2-3', '10-12', '40"-1\'', 'Effettuare almeno 2-3 serie di ramping, di avvicinamento.'),
  ];
}

export function defaticamentoPrecompilato() {
  return [
    rigaEsercizio('Core training', '4', 'Ced', "1'", 'Inserisci un esercizio a scelta a fine sessione per gli addominali. (es. Crunch, Reverse Crunch, Plank, Side Plank, ecc.)'),
    rigaCardio('Tapis roulant', '15', '8', '4', 'Mantenere un BPM compreso tra 110-140.'),
    rigaEsercizio('Stretching', '', '', '', ''),
  ];
}

// Tecniche selezionate negli esercizi, una sola volta, in ordine di apparizione.
export function tecnicheSelezionate(dati) {
  const viste = new Set();
  const out = [];
  (dati.programmi || []).forEach((pr) => {
    (pr.esercizi || []).forEach((es) => {
      const tecnica = nomeTecnica(es.tecnica);
      if (tecnica && !viste.has(tecnica)) {
        viste.add(tecnica);
        out.push(tecnica);
      }
    });
  });
  return out;
}

// Prima lettera maiuscola del nome di un esercizio (es. "squat" -> "Squat"):
// si applica alla prima lettera, anche se prima ci sono spazi o numeri.
export function maiuscolaIniziale(s) {
  if (!s) return s;
  const i = [...s].findIndex((c) => /[a-zA-Zà-öø-ÿÀ-ÖØ-ß]/i.test(c));
  if (i === -1) return s;
  return s.slice(0, i) + s[i].toUpperCase() + s.slice(i + 1);
}

// Righe vuote non si salvano (regola Fase 0, punto 6).
export function pulisciScheda(dati) {
  const d = JSON.parse(JSON.stringify(dati));
  // Date/orari inesistenti mai salvati: data scheda, nascita e
  // prossimo check restano solo se esistono (29-02 solo
  // bisestile), orario check solo 00:00-23:59.
  d.dataScheda = dataValidaOvuota(d.dataScheda);
  if (d.anagrafica) d.anagrafica.dataNascita = dataValidaOvuota(d.anagrafica.dataNascita);
  d.prossimoCheck = {
    data: dataValidaOvuota(d.prossimoCheck?.data),
    ora: oraValidaOvuota(d.prossimoCheck?.ora),
  };
  // Kcal target calcolate automaticamente dai macro (proteine x4 + carboidrati x4 + grassi x9):
  // la colonna "Controllo" è stata tolta, il target non si inserisce a mano.
  d.kcal = (d.kcal || []).map((r) => {
    const calc = kcalDaMacro(r.proteine, r.carboidrati, r.grassi);
    return { ...r, target: calc ? String(calc) : '' };
  }).filter((r) => r.nome || r.target || r.proteine || r.carboidrati || r.grassi);
  if (!d.kcal.length) d.kcal = [{ nome: '', target: '', proteine: '', carboidrati: '', grassi: '' }];
  // Storico target macro (cambi durante la programmazione): solo
  // voci valide e solo se c'è davvero un cambio da ricordare; una
  // sola voce è il target attuale e non si conserva come doppione.
  const storicoTarget = storicoTargetMacroNormalizzato(d.storicoTargetMacro);
  if (storicoTarget.length > 1) d.storicoTargetMacro = storicoTarget;
  else delete d.storicoTargetMacro;
  d.attivazione = (d.attivazione || []).filter(
    (r) => (r.tipo === 'cardio' ? r.attrezzo || r.tempo : r.nome || r.set || r.rep || r.rec) || r.nota,
  );
  d.defaticamento = (d.defaticamento || []).filter(
    (r) => (r.tipo === 'cardio' ? r.attrezzo || r.tempo : r.nome || r.set || r.rep || r.rec) || r.nota,
  );
  (d.programmi || []).forEach((pr) => {
    // Esercizi aggiunti vuoti restano salvati vuoti: li elimina
    // solo il coach con la ×, mai il salvataggio.
    pr.esercizi = (pr.esercizi || [])
      .map((e) => ({ ...e, nome: maiuscolaIniziale(e.nome || ''), tecnica: nomeTecnica(e.tecnica) }));
  });
  return d;
}
