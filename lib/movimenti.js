// Scala movimenti unica (Punto 15 audit 2026-12-23, approvata da
// Vincenzo): tocco, cambio mese e ritorni hanno durate fisse.
// Tendine (approvato Vincenzo 2026-12-26): durata dinamica
// proporzionale all'altezza reale del contenuto, cosi la
// velocita percepita e uniforme (Programmazioni una riga non
// sembra piu immediata di Alimentazione/Chat) e si adatta da
// sola se le righe aumentano. Minimo 240 ms, massimo 450 ms:
// 50 px -> 240 ms, 200 px -> circa 340 ms, oltre circa 365 px
// resta al tetto 450 ms. La variabile CSS gemella
// --durata-tendina sta in app/globals.css e viene impostata da
// components/Tendina.js a ogni apertura/chiusura; altezza e
// morph pillola-riquadro usano la stessa durata. Vecchia durata
// fissa tendina .45s eliminata, nessuna regola doppia.
export const MOVIMENTO_TOCCO_MS = 350;
export const MOVIMENTO_MESE_MS = 260;
export const MOVIMENTO_RITORNO_MS = 250;
export const DURATA_TENDINA_MIN_MS = 240;
export const DURATA_TENDINA_MAX_MS = 450;

export function durataTendinaMs(altezzaPx) {
  const altezza = Number.isFinite(altezzaPx) ? Math.max(0, altezzaPx) : 0;
  const proporzionale = DURATA_TENDINA_MIN_MS + Math.max(0, altezza - 50) * (100 / 150);
  return Math.round(Math.min(DURATA_TENDINA_MAX_MS, Math.max(DURATA_TENDINA_MIN_MS, proporzionale)));
}
