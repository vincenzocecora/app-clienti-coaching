// Scala movimenti unica (Punto 15 audit 2026-12-23, approvata da
// Vincenzo): quattro durate sole. Le variabili CSS gemelle stanno
// in app/globals.css (--movimento-tocco/-tendina/-mese/-ritorno,
// piu le eccezioni funzionali flash timer e rotella refresh);
// qui stanno i millisecondi per i timer JS legati alla stessa
// animazione, cosi CSS e JS non si separano mai. Vecchie durate
// .18/.22/.23/.28 eliminate, nessuna regola doppia.
export const MOVIMENTO_TOCCO_MS = 350;
export const MOVIMENTO_TENDINA_MS = 450;
export const MOVIMENTO_MESE_MS = 260;
export const MOVIMENTO_RITORNO_MS = 250;
