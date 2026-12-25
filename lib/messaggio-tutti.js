// Stato invio "messaggio a tutti" (punto 15 audit21), percorso
// separato dal singolo invio chat: testo, chiavi idempotenza per
// cliente, destinatari originali e riusciti restano conservati
// finché l'esito non è completo. La riprova manda solo ai mancanti
// ancora attivi, con le stesse chiavi: chi ha già ricevuto non
// riceve un secondo messaggio né un secondo banner. Un mancante
// diventato non attivo è escluso, segnalato non raggiunto e non
// tiene aperto l'esito (scelta Vincenzo audit21). Cambiare il
// testo è un nuovo invio: stato nuovo.
// Solo logica pura: l'invio vero resta /api/coach/messaggio.

export function statoMessaggioTuttiVuoto() {
  return { testo: '', chiavi: {}, destinatari: [], riusciti: [] };
}

// Prepara lo stato per questo testo/destinatari: se è la riprova
// dello stesso testo con esito incompleto, conserva chiavi,
// destinatari originali e riusciti; altrimenti parte da zero.
export function preparaStatoMessaggioTutti(stato, testo, destinatari) {
  if (stato?.testo === testo && stato.destinatari?.length) return stato;
  return {
    testo,
    chiavi: {},
    destinatari: destinatari.map((c) => c.id),
    riusciti: [],
  };
}

export function chiaveMessaggioTutti(stato, clienteId, generaChiave) {
  if (!stato.chiavi[clienteId]) stato.chiavi[clienteId] = generaChiave();
  return stato.chiavi[clienteId];
}

// Solo i mancanti: destinatari originali non ancora riusciti e
// ancora presenti tra gli attuali (approvati adesso).
export function mancantiMessaggioTutti(stato, destinatariAttuali) {
  const riusciti = new Set(stato.riusciti || []);
  const attuali = new Map(destinatariAttuali.map((c) => [c.id, c]));
  return (stato.destinatari || [])
    .filter((id) => !riusciti.has(id) && attuali.has(id))
    .map((id) => attuali.get(id));
}

// Registra gli esiti di una corsa e dice se l'esito è completo:
// completo quando ogni destinatario originale è riuscito oppure
// è diventato non attivo (escluso e segnalato non raggiunto).
// Un fallimento di un destinatario ancora attivo tiene l'esito
// aperto e riprovabile con le stesse chiavi anti-duplicato.
export function registraEsitiMessaggioTutti(stato, esiti, destinatariAttuali = null) {
  const riusciti = new Set(stato.riusciti || []);
  for (const { id, ok } of esiti) if (ok) riusciti.add(id);
  stato.riusciti = [...riusciti];
  const originali = stato.destinatari || [];
  const totale = originali.length;
  const attuali = destinatariAttuali == null
    ? null
    : new Set(destinatariAttuali.map((c) => (typeof c === 'object' ? c.id : c)));
  const mancanti = originali.filter((id) => !riusciti.has(id));
  const esclusi = attuali ? mancanti.filter((id) => !attuali.has(id)) : [];
  const falliti = attuali ? mancanti.filter((id) => attuali.has(id)) : mancanti;
  return {
    completo: falliti.length === 0,
    riusciti: totale - mancanti.length,
    totale,
    falliti,
    esclusi,
    nonRaggiunti: [...falliti, ...esclusi],
  };
}
