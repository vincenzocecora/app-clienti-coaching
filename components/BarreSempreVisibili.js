'use client';
import { useEffect } from 'react';

// Apertura tastiera: barre superiori e ricerca cliente restano
// sempre visibili. iOS sposta la viewport visiva (offsetTop)
// senza spostare gli sticky: la stessa misura viene applicata
// come traslazione alle sole barre marcate data-barra-tastiera e alla ricerca cliente,
// pagina e scorrimento restano come sono. Tastiera chiusa:
// spostamento zero, nessun effetto.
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
