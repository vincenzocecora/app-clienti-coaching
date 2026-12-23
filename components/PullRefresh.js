'use client';

import { useEffect, useRef, useState } from 'react';
import { ricaricaPaginaDopoSalvataggi } from '../lib/refresh-pagina';
import IconaRefresh from './IconaRefresh';

// Refresh tirando giù dalla cima della pagina: scende solo il
// cerchietto con le due freccette sopra la pagina ferma, che non
// si sposta mai; rilasciando oltre la soglia la pagina si
// ricarica, sotto la soglia il cerchietto torna su morbido.
// Vale per tutte le pagine, anche quelle che scorrono in un
// riquadro a tutto schermo (HOME cliente, login, INFO, sezioni,
// Alimentazione, andamento peso) e nelle pagine normali (MENÙ,
// pannello coach, editor, privacy, registrati).
// Regola Vincenzo 2026-12-21: il refresh non parte mai con click/dito
// attivo su pop-up centrali (vecchi e futuri, marcati
// data-popup-centrale="1" o .popup-centrale), su pop-up a comparsa
// sul posto (tasto/pop-up marcati data-popup-sul-posto: scorrono con
// la pagina e si chiudono premendo fuori, mai refresh dal loro click
// attivo) ne' sulle zone marcate data-no-pull-refresh (testo
// scorrevole con overflow, tasti P/D/M, timer). Se un pop-up centrale
// si apre durante un gesto già iniziato, il gesto refresh si annulla
// e il cerchietto torna su. Fuori da queste zone resta invariato.
export default function PullRefresh() {
  const [distanza, setDistanza] = useState(0);
  const [ricarica, setRicarica] = useState(false);
  const [rilascio, setRilascio] = useState(false);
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

    // Ritorno morbido del solo cerchietto; a transizione finita il
    // componente sparisce del tutto dal DOM.
    const tornaSu = () => {
      setRilascio(true);
      setDistanza(0);
      setTimeout(() => { if (!statoRef.current.attivo) setRilascio(false); }, 300);
    };

    const annulla = () => {
      const s = statoRef.current;
      s.attivo = false;
      s.dy = 0;
      tornaSu();
    };

    const inizio = (e) => {
      if (e.touches.length !== 1) { annulla(); return; }
      const bersaglio = e.target;
      if (bersaglio.closest && bersaglio.closest('input, textarea, [data-rotella-peso], [data-rotella-timer], [data-no-pull-refresh], [data-popup-sul-posto], [data-popup-centrale="1"], .popup-centrale')) { annulla(); return; }
      // Pull-to-refresh anche in Generatore e Calcolatrice: i dati inseriti
      // restano sempre (stato Generatore salvato in locale, diario
      // Calcolatrice salvato nella scheda), quindi ricaricare non li perde.
      const s = statoRef.current;
      s.inizioY = e.touches[0].clientY;
      s.inizioX = e.touches[0].clientX;
      s.contenitore = contenitoreScorrevole(bersaglio);
      s.attivo = s.contenitore.scrollTop <= 0;
      s.dy = 0;
      setRilascio(false);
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
        s.dy = 0;
        tornaSu();
      }
    };

    const fine = () => {
      const s = statoRef.current;
      if (s.attivo && s.dy > 70) {
        setRicarica(true);
        setRilascio(true);
        setDistanza(56);
        // Prima di ricaricare, salva subito eventuali modifiche in
        // attesa (debounce diario/scheda), attese al massimo 2,5
        // secondi: il refresh non perde dati.
        ricaricaPaginaDopoSalvataggi({ ritardoMinimo: 250 });
      } else if (s.dy > 0) {
        tornaSu();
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

  if (distanza === 0 && !ricarica && !rilascio) return null;
  return (
    <div style={{ position: 'fixed', top: 0, left: '50%', transform: `translate(-50%, ${distanza - 52}px)`, zIndex: 200, pointerEvents: 'none', transition: rilascio ? 'transform var(--movimento-ritorno) ease' : undefined }}>
      <style>{'@keyframes gira-refresh { from { transform: rotate(0deg); } to { transform: rotate(360deg); } }'}</style>
      <div style={{ width: 40, height: 40, borderRadius: '50%', background: '#fff', border: '1px solid #D8D8D8', boxShadow: '0 2px 8px rgba(0,0,0,.25)', display: 'flex', alignItems: 'center', justifyContent: 'center', color: '#4d0000' }}>
        <IconaRefresh dimensione={24} style={{ transform: ricarica ? undefined : `rotate(${distanza * 3}deg)`, animation: ricarica ? 'gira-refresh var(--movimento-rotella-refresh) linear infinite' : undefined }} />
      </div>
    </div>
  );
}
