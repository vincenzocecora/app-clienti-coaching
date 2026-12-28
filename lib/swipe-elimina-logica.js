// Logica pura swipe alimento (Vincenzo 2026-12-28): decisioni
// testabili senza DOM. Il componente SwipeElimina la usa per
// fine gesto e click sul primo piano, cosi' il tap su Elimina
// dopo lo swipe parziale non viene ingoiato dalla chiusura riga.
export const LARGHEZZA_ELIMINA_SWIPE = 84;
export const SOPPRESSIONE_CLICK_SWIPE_MS = 350;

// Esito al rilascio del gesto orizzontale, calcolato dallo
// scostamento finale reale dell'evento (mai stato potenzialmente
// stale): 'elimina' swipe completo, 'destra' FIX, 'aperto'
// parziale con pillola Elimina rivelata, 'chiuso' rientro.
export function decisioneFineSwipe({ finale, larghezza, conDestra = false }) {
  const sogliaEliminazione = Math.min(Math.max(120, larghezza * 0.55), larghezza * 0.8);
  if (finale <= -sogliaEliminazione) return 'elimina';
  const sogliaDestra = Math.min(Math.max(90, larghezza * 0.35), larghezza * 0.6);
  if (conDestra && finale >= sogliaDestra) return 'destra';
  if (finale < -LARGHEZZA_ELIMINA_SWIPE / 2) return 'aperto';
  return 'chiuso';
}

// Click sul primo piano: il click sintetico subito dopo lo swipe
// si sopprime SENZA richiudere (prima richiudeva la riga appena
// aperta e il tap su Elimina sembrava non funzionare); solo un
// tap vero successivo sulla riga aperta la richiude.
export function decisioneClickPrimoPiano({ aperto, msDaFineSwipe }) {
  if (msDaFineSwipe < SOPPRESSIONE_CLICK_SWIPE_MS) return 'sopprimi-senza-chiudere';
  if (aperto) return 'chiudi';
  return 'passa';
}
