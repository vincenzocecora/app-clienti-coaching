'use client';
import { useEffect } from 'react';

// Apertura tastiera: tutte le barre superiori sono ancorate
// alla barra di stato (regola unica [data-barra-superiore] in
// globals.css, calendario/promemoria sotto la barra COACH).
// iOS sposta la viewport visiva (offsetTop) senza spostare lo
// sticky: la stessa misura entra nel top delle barre tramite
// questa variabile, così restano visibili anche con la
// tastiera aperta. Tastiera chiusa: spostamento zero.
export default function BarreSempreVisibili() {
  useEffect(() => {
    const viewport = window.visualViewport;
    if (!viewport) return undefined;
    let frame = 0;
    const aggiorna = () => {
      cancelAnimationFrame(frame);
      frame = requestAnimationFrame(() => {
        document.documentElement.style.setProperty('--spostamento-barre-tastiera', `${Math.max(0, viewport.offsetTop || 0)}px`);
      });
    };
    aggiorna();
    viewport.addEventListener('resize', aggiorna);
    viewport.addEventListener('scroll', aggiorna);
    window.addEventListener('focusin', aggiorna);
    window.addEventListener('focusout', aggiorna);
    return () => {
      cancelAnimationFrame(frame);
      viewport.removeEventListener('resize', aggiorna);
      viewport.removeEventListener('scroll', aggiorna);
      window.removeEventListener('focusin', aggiorna);
      window.removeEventListener('focusout', aggiorna);
      document.documentElement.style.removeProperty('--spostamento-barre-tastiera');
    };
  }, []);
  return null;
}
