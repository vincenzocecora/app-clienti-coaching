'use client';

// Swipe mese-mese unico per ogni calendario dell'app (regola
// Vincenzo 2026-12-22), stesso gesto approvato nel calendario
// espanso Generatore unico: la griglia segue il dito (dx * 0.55,
// massimo 120px), rilascio oltre 55px = un solo mese (sinistra
// successivo, destra precedente), gesto verticale = scroll
// pagina/pull-refresh libero, click sulla data sotto il dito
// ignorato solo dopo uno swipe che cambia davvero mese: un tap
// con piccolo movimento del dito sotto soglia seleziona la data.
// Touchpad PC: rotella orizzontale,
// un gesto = un mese, come calendario COACH.
import { useRef, useState } from 'react';
import { giorniNelMese, partiDataIso } from './date-orari.js';

export const SOGLIA_SWIPE_MESE = 55;

// Direzione mese da uno spostamento: -1/0/+1. Solo gesto
// orizzontale netto oltre soglia, mai verticale.
export function direzioneSwipeMese(dx, dy) {
  if (!Number.isFinite(dx) || !Number.isFinite(dy)) return 0;
  if (dx <= -SOGLIA_SWIPE_MESE && Math.abs(dx) > Math.abs(dy)) return 1;
  if (dx >= SOGLIA_SWIPE_MESE && Math.abs(dx) > Math.abs(dy)) return -1;
  return 0;
}

// Il click va bloccato solo se il gesto ha cambiato mese.
// Prima bastava muovere il dito oltre 8px: nel pop-up Cambia
// data un tap normale con leggero scivolamento veniva ignorato,
// la data selezionata restava quella vecchia e Conferma non
// spostava il cliente.
export function clickBloccatoDopoSwipeMese(dx, dy) {
  return direzioneSwipeMese(dx, dy) !== 0;
}

// Data ISO spostata di delta mesi, giorno conservato e
// limitato ai giorni reali del mese arrivo (31 gen -> 28/29
// feb, mai rollover). Data inesistente/vuota -> ''.
export function spostaDataMesi(data, delta) {
  const parti = partiDataIso(data);
  if (!parti || !Number.isInteger(delta)) return '';
  const totale = parti.anno * 12 + (parti.mese - 1) + delta;
  const anno = Math.floor(totale / 12);
  const mese = ((totale % 12) + 12) % 12 + 1;
  const giorno = Math.min(parti.giorno, giorniNelMese(anno, mese));
  return `${String(anno).padStart(4, '0')}-${String(mese).padStart(2, '0')}-${String(giorno).padStart(2, '0')}`;
}

export function useSwipeMese(onCambiaMese) {
  const [scostamento, setScostamento] = useState(0);
  const [animazione, setAnimazione] = useState(false);
  const gestoRef = useRef({ x: null, y: null, mosso: false, verticale: false });
  const bloccaClickRef = useRef(0);
  const ruotaRef = useRef({ accumulo: 0, ultimo: 0 });
  const cambiaRef = useRef(onCambiaMese);
  cambiaRef.current = onCambiaMese;

  const onPointerDown = (e) => {
    gestoRef.current = { x: e.clientX, y: e.clientY, mosso: false, verticale: false };
    setAnimazione(false);
  };
  const onPointerMove = (e) => {
    const gesto = gestoRef.current;
    if (gesto.x == null || gesto.verticale) return;
    const dx = e.clientX - gesto.x;
    const dy = e.clientY - gesto.y;
    if (!gesto.mosso && Math.abs(dy) > 12 && Math.abs(dy) > Math.abs(dx)) {
      gesto.verticale = true;
      setScostamento(0);
      return;
    }
    // La griglia segue il dito solo oltre 24px: un tap naturale
    // con piccolo scivolamento non sposta il giorno sotto il dito
    // e il click/pointerup resta sul giorno toccato.
    if (Math.abs(dx) > 24) gesto.mosso = true;
    if (gesto.mosso) setScostamento(Math.max(-120, Math.min(120, dx * 0.55)));
  };
  const fine = (e, annullato) => {
    const gesto = gestoRef.current;
    if (gesto.x == null) return;
    const dx = e.clientX - gesto.x;
    const dy = e.clientY - gesto.y;
    const verticale = gesto.verticale;
    gestoRef.current = { x: null, y: null, mosso: false, verticale: false };
    setAnimazione(true);
    setScostamento(0);
    if (annullato || verticale || !clickBloccatoDopoSwipeMese(dx, dy)) return;
    bloccaClickRef.current = Date.now() + 400;
    cambiaRef.current(direzioneSwipeMese(dx, dy));
  };
  const onWheel = (e) => {
    if (Math.abs(e.deltaX) <= Math.abs(e.deltaY)) return;
    const adesso = Date.now();
    if (adesso - ruotaRef.current.ultimo > 250) ruotaRef.current.accumulo = 0;
    ruotaRef.current.ultimo = adesso;
    ruotaRef.current.accumulo += e.deltaX;
    if (Math.abs(ruotaRef.current.accumulo) >= 120) {
      cambiaRef.current(ruotaRef.current.accumulo > 0 ? 1 : -1);
      ruotaRef.current = { accumulo: 0, ultimo: adesso };
    }
  };

  return {
    scostamento,
    animazione,
    clickBloccato: () => Date.now() < bloccaClickRef.current,
    gestori: {
      onPointerDown,
      onPointerMove,
      onPointerUp: (e) => fine(e, false),
      onPointerCancel: (e) => fine(e, true),
      onWheel,
    },
    gestoriSenzaRuota: {
      onPointerDown,
      onPointerMove,
      onPointerUp: (e) => fine(e, false),
      onPointerCancel: (e) => fine(e, true),
    },
    stileSlide: {
      transform: `translateX(${scostamento}px)`,
      transition: animazione ? 'transform var(--movimento-mese) ease' : 'none',
    },
  };
}
