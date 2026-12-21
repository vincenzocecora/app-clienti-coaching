'use client';

import { useEffect, useRef } from 'react';

// Chiusura dei pop-up sul posto cliccando/toccando fuori: unico hook
// per pannello coach, editor, calendario coach e promemoria peso.
// Stessa meccanica di prima in ogni pagina: mousedown + touchstart
// sul documento, il tocco dentro un elemento [data-popup-sul-posto]
// (tasto che apre o pop-up stesso) non chiude, fuori chiude.
export function useChiusuraClickFuori(chiudi) {
  const chiudiRef = useRef(chiudi);
  chiudiRef.current = chiudi;
  useEffect(() => {
    const gestisci = (e) => {
      if (!e.target.closest?.('[data-popup-sul-posto]')) chiudiRef.current();
    };
    document.addEventListener('mousedown', gestisci);
    document.addEventListener('touchstart', gestisci);
    return () => {
      document.removeEventListener('mousedown', gestisci);
      document.removeEventListener('touchstart', gestisci);
    };
  }, []);
}
