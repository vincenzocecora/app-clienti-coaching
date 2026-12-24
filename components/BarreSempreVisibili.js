'use client';
import { useEffect } from 'react';

// Apertura tastiera: tutte le barre superiori sono ancorate
// alla barra di stato (regola unica [data-barra-superiore] in
// globals.css, calendario/promemoria sotto la barra COACH).
// iOS sposta la viewport visiva (offsetTop) senza spostare lo
// sticky: la stessa misura entra nel top delle barre tramite
// questa variabile, così restano visibili anche con la
// tastiera aperta. Tastiera chiusa: spostamento zero.
//
// Aggiornamento immediato a ogni evento, senza
// requestAnimationFrame: durante l'animazione della tastiera
// gli eventi arrivano in sequenza e rimandare la misura al
// frame successivo (annullando quella precedente) lasciava la
// barra indietro rispetto alla viewport, con salto/flash in
// tutte le sezioni. Stesso valore: nessuna riscrittura.
export default function BarreSempreVisibili() {
  useEffect(() => {
    const viewport = window.visualViewport;
    if (!viewport) return undefined;
    let ultimoValore = null;
    const aggiorna = () => {
      const valore = `${Math.max(0, viewport.offsetTop || 0)}px`;
      if (valore === ultimoValore) return;
      ultimoValore = valore;
      document.documentElement.style.setProperty('--spostamento-barre-tastiera', valore);
    };
    const opzioni = { passive: true };
    aggiorna();
    viewport.addEventListener('resize', aggiorna, opzioni);
    viewport.addEventListener('scroll', aggiorna, opzioni);
    window.addEventListener('focusin', aggiorna, opzioni);
    window.addEventListener('focusout', aggiorna, opzioni);
    return () => {
      viewport.removeEventListener('resize', aggiorna, opzioni);
      viewport.removeEventListener('scroll', aggiorna, opzioni);
      window.removeEventListener('focusin', aggiorna, opzioni);
      window.removeEventListener('focusout', aggiorna, opzioni);
      document.documentElement.style.removeProperty('--spostamento-barre-tastiera');
    };
  }, []);
  return null;
}
