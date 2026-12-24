'use client';
import { useEffect } from 'react';

// Apertura tastiera: barre ed elementi sempre visibili non si
// bloccano fuori posto. iOS sposta la viewport visiva
// (offsetTop) senza spostare gli sticky: la misura alza solo
// la soglia sticky degli elementi marcati. Così seguono lo
// scorrimento della pagina fino alla loro posizione originale
// e, superata quella, restano visibili in alto. Tastiera
// chiusa: spostamento zero, comportamento originale.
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
