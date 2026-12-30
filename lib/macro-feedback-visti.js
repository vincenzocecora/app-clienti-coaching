// Registro "visti" del solo feedback macro nel pannello coach.
// Percorso isolato: non decide consegne push e non tocca campanella,
// chat, pesi, anteprime di altri tipi o numerino server.
//
// Regole:
// - chiave stabile per feedback: id se presente; per i vecchi/editor
//   senza id, impronta di settimana/dataOra/testo + occorrenza tra
//   identici nella stessa scheda. Mai l'indice nell'array: eliminare
//   un feedback precedente spostava gli indici e faceva ricomparire
//   come nuovi feedback già visualizzati (o nascondeva i nuovi).
// - registro monotono: segnare visto UNISCE le chiavi a quelle già
//   presenti, non sostituisce mai l'elenco del cliente né l'intero
//   registro. Una chiusura/apertura con stato React non ancora
//   riallineato non può cancellare i visti di un altro cliente.
// - compatibilità: vecchio valore numerico = primi N in ordine
//   cronologico; alla prima marcatura diventa elenco di chiavi.

const impronta = (feedback) => [
  feedback?.settimana ?? '',
  feedback?.dataOra || '',
  feedback?.testo || '',
].map((v) => encodeURIComponent(String(v))).join('|');

export function vociFeedbackMacro(schede) {
  return (schede || []).flatMap((scheda) => {
    const occorrenze = new Map();
    return (scheda?.dati?.feedbackMacro || []).map((feedback, idx) => {
      let chiave;
      if (feedback?.id) {
        chiave = `${scheda.id}:${feedback.id}`;
      } else {
        const base = impronta(feedback);
        const occorrenza = occorrenze.get(base) || 0;
        occorrenze.set(base, occorrenza + 1);
        chiave = `${scheda.id}:senza-id:${base}#${occorrenza}`;
      }
      return { ...feedback, scheda, idx, chiave };
    });
  });
}

export function macroNonVisti(voci, visto) {
  if (Array.isArray(visto)) {
    const visti = new Set(visto);
    // Compatibilità transizione: chiavi vecchie scheda:indice già
    // salvate restano valide, così il primo caricamento della nuova
    // chiave stabile non fa ricomparire feedback già visualizzati.
    return (voci || []).filter((f) => !visti.has(f.chiave)
      && !visti.has(`${f.scheda?.id}:${f.idx}`));
  }
  const conteggio = Number(visto || 0);
  return Number.isFinite(conteggio) && conteggio > 0
    ? (voci || []).slice(conteggio)
    : (voci || []);
}

// Chiavi già viste secondo il registro attuale, convertendo il
// vecchio conteggio numerico nelle chiavi dei primi N cronologici.
export function chiaviMacroGiaViste(vociCronologiche, visto) {
  if (Array.isArray(visto)) return visto.filter((k) => typeof k === 'string');
  const conteggio = Number(visto || 0);
  if (!Number.isFinite(conteggio) || conteggio <= 0) return [];
  return (vociCronologiche || []).slice(0, conteggio).map((f) => f.chiave);
}

// Nuovo registro = unione monotona. `attuali` può essere lo stato
// React o l'oggetto riletto da localStorage: in entrambi i casi
// nessun cliente e nessuna chiave già vista viene persa.
export function unisciMacroVisti(attuali, clienteId, chiavi, vociCronologiche = []) {
  const registro = attuali && typeof attuali === 'object' && !Array.isArray(attuali)
    ? attuali
    : {};
  const unite = [...new Set([
    ...chiaviMacroGiaViste(vociCronologiche, registro[clienteId]),
    ...(chiavi || []).filter((k) => typeof k === 'string'),
  ])];
  return { ...registro, [clienteId]: unite };
}
