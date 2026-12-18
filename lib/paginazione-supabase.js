// Lettura completa di una tabella Supabase a pagine.
// PostgREST restituisce al massimo 1000 righe per richiesta: con
// decine di clienti, messaggi/check/schede oltre quella soglia
// sparivano in silenzio da pannello coach e home cliente (anteprime
// notifiche comprese). creaQuery deve costruire una query nuova a
// ogni chiamata (i builder Supabase non sono riusabili dopo range())
// con un ordinamento stabile: colonna principale + id come spareggio,
// altrimenti le pagine possono saltare o ripetere righe.
export async function caricaTutteLeRighe(creaQuery, dimensionePagina = 1000) {
  const righe = [];
  for (let inizio = 0; ; inizio += dimensionePagina) {
    const { data, error } = await creaQuery().range(inizio, inizio + dimensionePagina - 1);
    if (error) return { data: null, error };
    const pagina = data || [];
    righe.push(...pagina);
    if (pagina.length < dimensionePagina) break;
  }
  return { data: righe, error: null };
}
