// Pannello coach leggero: all'apertura si caricano solo riepiloghi
// (conteggi, anteprime non lette, prossimo check, feedback macro da
// contare). Chat, pesi, feedback completi e programmazioni intere
// di un cliente si caricano solo aprendo la sua tendina.

export const SELECT_SCHEDE_RIEPILOGO = [
  'id', 'cliente_id', 'created_at', 'updated_at',
  'clienteNome:dati->>clienteNome',
  'dataScheda:dati->>dataScheda',
  'cestinata:dati->cestinata',
  'sesso:dati->>sesso',
  'dataNascita:dati->anagrafica->>dataNascita',
  'prossimoCheck:dati->prossimoCheck',
  'feedbackMacro:dati->feedbackMacro',
].join(', ');

export function schedaRiepilogoDaRiga(riga) {
  if (!riga) return riga;
  const dati = riga.dati && typeof riga.dati === 'object' ? riga.dati : riga;
  return {
    id: riga.id,
    cliente_id: riga.cliente_id ?? null,
    created_at: riga.created_at || null,
    updated_at: riga.updated_at || null,
    __riepilogo: true,
    dati: {
      clienteNome: dati.clienteNome || '',
      dataScheda: dati.dataScheda || '',
      ...(dati.cestinata ? { cestinata: true } : {}),
      ...(dati.sesso ? { sesso: dati.sesso } : {}),
      anagrafica: { dataNascita: dati.anagrafica?.dataNascita || dati.dataNascita || '' },
      prossimoCheck: dati.prossimoCheck || { data: '', ora: '' },
      feedbackMacro: Array.isArray(dati.feedbackMacro) ? dati.feedbackMacro : [],
    },
  };
}

// Al refresh del riepilogo, le schede complete restano in memoria
// solo per il cliente con tendina aperta; gli altri tornano al
// riepilogo leggero e ricaricano il dettaglio alla prossima apertura.
export function unisciSchedeRiepilogoDettaglio(riepilogo, correnti, clienteDettaglioId) {
  const dettaglio = clienteDettaglioId
    ? (correnti || []).filter((s) => s.cliente_id === clienteDettaglioId && !s.__riepilogo)
    : [];
  if (dettaglio.length === 0) return riepilogo || [];
  const idsDettaglio = new Set(dettaglio.map((s) => s.id));
  return [
    ...(riepilogo || []).filter((s) => !idsDettaglio.has(s.id)),
    ...dettaglio,
  ];
}

// Checks/messaggi: riepilogo = sole righe non lette (conteggi e
// anteprime). Il dettaglio completo resta solo per il cliente
// aperto; una riga non letta del riepilogo vince sulla copia
// dettaglio eventualmente vecchia, così conteggi/numerino non
// regrediscono durante il refresh.
export function unisciRigheRiepilogoDettaglio(riepilogo, correnti, clienteDettaglioId) {
  const dettaglio = clienteDettaglioId
    ? (correnti || []).filter((r) => r.cliente_id === clienteDettaglioId)
    : [];
  if (dettaglio.length === 0) return riepilogo || [];
  const idsRiepilogo = new Set((riepilogo || []).map((r) => r.id));
  return [
    ...(riepilogo || []),
    ...dettaglio.filter((r) => !idsRiepilogo.has(r.id)),
  ];
}

// Singola tendina cliente: da uno stato salvato (anche vecchio, con
// più tendine aperte) resta aperta solo la prima.
export function sezioniAperteSingole(sezioni) {
  const aperta = Object.keys(sezioni || {}).find((id) => sezioni[id]);
  return aperta ? { [aperta]: true } : {};
}

export function clienteApertoId(sezioni) {
  return Object.keys(sezioni || {}).find((id) => sezioni[id]) || null;
}
