// Punto 18 audit anomalie 2026-12-23 (approvato da Vincenzo):
// colori di sistema soltanto. I tre segnali di stato restano
// eccezioni funzionali dichiarate, con questa sola definizione:
// mai valori sparsi nelle schermate.
// - OK: cliente online (pannello COACH), promemoria inviato
//   (calendario COACH).
// - ATTESA: promemoria in attesa di invio.
// - SCADUTO: promemoria scaduto senza invio.
// Altre eccezioni dichiarate, fuori da qui: verde/rosso degli
// avvisi fissi (Punto 1, decisi da Vincenzo, in globals.css) e
// pixel originali delle slide INFO (contrasto filigrana,
// lib/info-slide-fondo.js). La scansione completa
// della palette sta in scripts/test-punto18-colori-ufficiali.mjs.
export const COLORE_STATO_OK = '#22c55e';
export const COLORE_STATO_ATTESA = '#eab308';
export const COLORE_STATO_SCADUTO = '#dc2626';
