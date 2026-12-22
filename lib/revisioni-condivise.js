// Regola unica revisioni dati condivisi per cliente (diario,
// giornate salvate, alimenti creati) — ordine Vincenzo punto 13:
// - vince sempre la revisione più alta (adozione revisione massima);
// - a revisione pari NON si uniscono le copie: unire farebbe
//   ricomparire voci eliminate in una delle due. Vince una sola
//   copia, deterministica: nella scelta canonica la prima in ordine
//   di priorità (programmazione più recente prima, Cestino dopo);
//   nei salvataggi/propagazioni la copia già sul server;
// - senza revisione (dati vecchi pre-meta) resta la migrazione con
//   unione, gestita dai singoli moduli: lì non esistono eliminazioni
//   registrate da proteggere;
// - la propagazione è unica: la copia canonica viene scritta nelle
//   schede rimaste indietro (revisione minore) e adottata, mai
//   sovrascritta a pari revisione da una copia locale diversa.
// Offline coerente: la coda (lib/offline.js fondiScheda) applica la
// stessa regola, server vince a pari revisione.

export function revisioneCondivisa(meta) {
  const r = Number(meta && typeof meta === 'object' ? meta.revisione : NaN);
  return Number.isFinite(r) && r > 0 ? r : 0;
}

export function nuovaMetaCondivisa(metaPrecedente) {
  const precedente = revisioneCondivisa(metaPrecedente);
  const revisione = Math.max(Date.now(), precedente + 1);
  return { versione: 1, revisione, aggiornatoIl: new Date(revisione).toISOString() };
}

// Scelta canonica tra le copie nelle schede (già in ordine di
// priorità). Ritorna la scheda scelta e la revisione massima;
// schedaScelta null = nessuna copia con revisione (migrazione).
export function copiaCanonicaCondivisa(schede, revisioneDiScheda) {
  const elenco = (schede || []).filter((s) => s && typeof s === 'object');
  const revisioneMax = Math.max(0, ...elenco.map((s) => revisioneDiScheda(s)));
  if (!revisioneMax) return { elenco, revisioneMax: 0, schedaScelta: null };
  const schedaScelta = elenco.find((s) => revisioneDiScheda(s) === revisioneMax) || null;
  return { elenco, revisioneMax, schedaScelta };
}

// Nei salvataggi: la copia sul server si adotta (e non si
// sovrascrive) se ha revisione più alta, oppure pari revisione ma
// contenuto diverso (l'eliminazione già sul server non resuscita).
// A pari revisione e contenuto uguale non c'è nulla da fare.
export function adottaCopiaServer(revisioneServer, revisioneLocale, contenutiUguali) {
  if (revisioneServer > revisioneLocale) return true;
  return revisioneServer === revisioneLocale && revisioneServer > 0 && !contenutiUguali;
}

// Nella propagazione verso le altre schede si scrive solo dove la
// revisione sul server è indietro: a pari revisione la copia sul
// server resta quella canonica per quella scheda.
export function propagazioneNecessaria(revisioneServer, revisioneCanonica) {
  return revisioneServer < revisioneCanonica;
}
