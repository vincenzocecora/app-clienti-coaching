'use client';

import { useEffect, useRef } from 'react';

// REGOLA UNICA pop-up a comparsa (sul posto), vecchi e futuri
// (Vincenzo): premendo qualsiasi punto della pagina fuori dal
// pop-up, il pop-up scompare subito. Ogni pop-up a comparsa deve
// usare questo hook e marcare tasto che apre + pop-up stesso con
// [data-popup-sul-posto]: la pressione dentro un elemento marcato
// non chiude, fuori chiude. Nessun listener proprio nei componenti.
// Pressione = pointerdown/mousedown/touchstart sul documento
// (mouse, tocco, penna); la chiusura deve essere idempotente.
export function useChiusuraClickFuori(chiudi) {
  const chiudiRef = useRef(chiudi);
  chiudiRef.current = chiudi;
  useEffect(() => {
    const gestisci = (e) => {
      if (!e.target.closest?.('[data-popup-sul-posto]')) chiudiRef.current();
    };
    document.addEventListener('pointerdown', gestisci);
    document.addEventListener('mousedown', gestisci);
    document.addEventListener('touchstart', gestisci);
    return () => {
      document.removeEventListener('pointerdown', gestisci);
      document.removeEventListener('mousedown', gestisci);
      document.removeEventListener('touchstart', gestisci);
    };
  }, []);
}
