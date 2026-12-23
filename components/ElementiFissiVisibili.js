'use client';

import { useEffect } from 'react';

// Regola unica (Vincenzo, 2026-12-23): tastiera e scorrimento
// della pagina restano come sono; cambia solo che gli elementi
// fissati in alto restano sempre visibili in alto. Quando la
// tastiera fa salire la pagina, iOS sposta la viewport visiva
// (visualViewport.offsetTop) e le barre sticky ancorate al
// contenitore uscirebbero sopra lo schermo. Qui si pubblica
// solo quello spostamento: ogni barra fissa lo somma al proprio
// top esistente (barra Indietro, TOTALE GIORNATA, pannello
// COACH, editor, ricerca cliente, overlay, striscia superiore).
// Nessun ridimensionamento di schermate, nessuno scroll
// forzato, nessun margine sui campi: la pagina scorre sotto
// come prima, le barre si vedono sempre. A tastiera chiusa lo
// spostamento è 0 e tutto è identico a prima.
export default function ElementiFissiVisibili() {
  useEffect(() => {
    const viewport = window.visualViewport;
    if (!viewport) return undefined;
    const aggiorna = () => {
      document.documentElement.style.setProperty(
        '--spostamento-viewport-visivo',
        `${Math.max(0, viewport.offsetTop || 0)}px`,
      );
    };
    aggiorna();
    viewport.addEventListener('resize', aggiorna);
    viewport.addEventListener('scroll', aggiorna);
    return () => {
      viewport.removeEventListener('resize', aggiorna);
      viewport.removeEventListener('scroll', aggiorna);
      document.documentElement.style.removeProperty('--spostamento-viewport-visivo');
    };
  }, []);
  return null;
}
