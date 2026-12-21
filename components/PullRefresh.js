'use client';

import { useEffect, useRef, useState } from 'react';

// Refresh tirando giù la pagina (pull-to-refresh): dalla cima della
// pagina, trascinando verso il basso compare l'icona con le due
// freccette; rilasciando oltre la soglia la pagina si ricarica.
// Vale per tutte le pagine, anche quelle che scorrono in un riquadro
// a tutto schermo (home cliente, sezioni, andamento peso).
// Regola Vincenzo 2026-12-21: il refresh non parte mai con click/dito
// attivo su pop-up centrali (vecchi e futuri, marcati
// data-popup-centrale="1" o .popup-centrale), su pop-up a comparsa
// sul posto (tasto/pop-up marcati data-popup-sul-posto: scorrono con
// la pagina e si chiudono premendo fuori, mai refresh dal loro click
// attivo) ne' sulle zone marcate data-no-pull-refresh (testo
// scorrevole con overflow, tasti P/D/M, timer). Se un pop-up centrale
// si apre durante un gesto già iniziato, il gesto refresh si annulla.
// Fuori da queste zone resta invariato.
export default function PullRefresh() {
  const [distanza, setDistanza] = useState(0);
  const [ricarica, setRicarica] = useState(false);
  const statoRef = useRef({ inizioY: 0, inizioX: 0, contenitore: null, attivo: false, dy: 0 });

  useEffect(() => {
    const contenitoreScorrevole = (el) => {
      let nodo = el;
      while (nodo && nodo !== document.body) {
        if (nodo.scrollHeight > nodo.clientHeight) {
          const stile = window.getComputedStyle(nodo);
          if ((stile.overflowY === 'auto' || stile.overflowY === 'scroll') && nodo.clientHeight >= window.innerHeight * 0.8) return nodo;
        }
        nodo = nodo.parentElement;
      }
      return document.scrollingElement || document.documentElement;
    };

    const annulla = () => {
      const s = statoRef.current;
      s.attivo = false;
      s.dy = 0;
      setDistanza(0);
    };

    const inizio = (e) => {
      if (e.touches.length !== 1) { annulla(); return; }
      const bersaglio = e.target;
      if (bersaglio.closest && bersaglio.closest('input, textarea, select, [data-rotella-peso], [data-rotella-timer], [data-no-pull-refresh], [data-popup-sul-posto], [data-popup-centrale="1"], .popup-centrale')) { annulla(); return; }
      // Pull-to-refresh anche in Generatore e Calcolatrice: i dati inseriti
      // restano sempre (stato Generatore salvato in locale, diario
      // Calcolatrice salvato nella scheda), quindi ricaricare non li perde.
      const s = statoRef.current;
      s.inizioY = e.touches[0].clientY;
      s.inizioX = e.touches[0].clientX;
      s.contenitore = contenitoreScorrevole(bersaglio);
      s.attivo = s.contenitore.scrollTop <= 0;
      s.dy = 0;
    };

    const muovi = (e) => {
      const s = statoRef.current;
      if (e.touches.length !== 1) { annulla(); return; }
      if (!s.attivo) return;
      // Pop-up centrale aperto durante il gesto: refresh annullato,
      // scroll pagina bloccato dalla regola centrale.
      if (document.querySelector('[data-popup-centrale="1"], .popup-centrale')) { annulla(); return; }
      const dy = e.touches[0].clientY - s.inizioY;
      const dx = e.touches[0].clientX - s.inizioX;
      if (dy > 0 && Math.abs(dy) > Math.abs(dx) && s.contenitore.scrollTop <= 0) {
        e.preventDefault();
        s.dy = dy;
        setDistanza(Math.min(dy * 0.5, 90));
      } else if (dy < 0) {
        s.attivo = false;
        setDistanza(0);
      }
    };

    const fine = () => {
      const s = statoRef.current;
      if (s.attivo && s.dy > 70) {
        setRicarica(true);
        setDistanza(56);
        // Prima di ricaricare, lascia salvare subito eventuali modifiche
        // in attesa (es. diario Calcolatrice con autosave a 2 secondi):
        // chi ascolta può mettere in dettaglio.promessa il salvataggio,
        // atteso al massimo 2,5 secondi. Così il refresh non perde dati.
        const dettaglio = {};
        window.dispatchEvent(new CustomEvent('prima-pull-refresh', { detail: dettaglio }));
        const attesa = dettaglio.promessa ? Promise.race([
          Promise.resolve(dettaglio.promessa).catch(() => {}),
          new Promise((risolvi) => setTimeout(risolvi, 2500)),
        ]) : new Promise((risolvi) => setTimeout(risolvi, 250));
        attesa.then(() => window.location.reload());
      } else {
        setDistanza(0);
      }
      s.attivo = false;
      s.dy = 0;
    };

    document.addEventListener('touchstart', inizio, { passive: true });
    document.addEventListener('touchmove', muovi, { passive: false });
    document.addEventListener('touchend', fine, { passive: true });
    document.addEventListener('touchcancel', fine, { passive: true });
    return () => {
      document.removeEventListener('touchstart', inizio);
      document.removeEventListener('touchmove', muovi);
      document.removeEventListener('touchend', fine);
      document.removeEventListener('touchcancel', fine);
    };
  }, []);

  if (distanza === 0 && !ricarica) return null;
  return (
    <div style={{ position: 'fixed', top: 0, left: '50%', transform: `translate(-50%, ${distanza - 52}px)`, zIndex: 200, pointerEvents: 'none' }}>
      <style>{'@keyframes gira-refresh { from { transform: rotate(0deg); } to { transform: rotate(360deg); } }'}</style>
      <div style={{ width: 40, height: 40, borderRadius: '50%', background: '#fff', border: '1px solid #ddd', boxShadow: '0 2px 8px rgba(0,0,0,.25)', display: 'flex', alignItems: 'center', justifyContent: 'center', color: '#4d0000' }}>
        <svg width="24" height="24" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true" style={{ display: 'block', transform: ricarica ? undefined : `rotate(${distanza * 3}deg)`, animation: ricarica ? 'gira-refresh .7s linear infinite' : undefined }}>
          <path d="M12 4V1L8 5l4 4V6c3.31 0 6 2.69 6 6 0 1.01-.25 1.97-.7 2.8l1.46 1.46C19.54 15.03 20 13.57 20 12c0-4.42-3.58-8-8-8zm0 14c-3.31 0-6-2.69-6-6 0-1.01.25-1.97.7-2.8L5.24 7.74C4.46 8.97 4 10.43 4 12c0 4.42 3.58 8 8 8v3l4-4-4-4v3z" />
        </svg>
      </div>
    </div>
  );
}
