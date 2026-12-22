'use client';

import { useEffect, useRef, useState } from 'react';
import { ricaricaPaginaDopoSalvataggi } from '../lib/refresh-pagina';
import IconaRefresh from './IconaRefresh';

// Refresh tirando giù la pagina (pull-to-refresh): dalla cima della
// pagina, trascinando verso il basso la pagina scende insieme al
// cerchietto con le due freccette e sopra resta bordeaux continuo
// colore barra (#4d0000), niente bianco; rilasciando oltre la
// soglia la pagina si ricarica, sotto la soglia torna su morbida.
// Vale per tutte le pagine, anche quelle che scorrono in un
// riquadro a tutto schermo (HOME cliente, login, INFO, sezioni,
// Alimentazione, andamento peso): lì si sposta il riquadro fisso,
// nelle pagine normali (MENÙ, pannello coach, editor, privacy,
// registrati) si sposta il contenuto del documento col margine
// superiore, così filigrana e pop-up fissi non saltano.
// Regola Vincenzo 2026-12-21: il refresh non parte mai con click/dito
// attivo su pop-up centrali (vecchi e futuri, marcati
// data-popup-centrale="1" o .popup-centrale), su pop-up a comparsa
// sul posto (tasto/pop-up marcati data-popup-sul-posto: scorrono con
// la pagina e si chiudono premendo fuori, mai refresh dal loro click
// attivo) ne' sulle zone marcate data-no-pull-refresh (testo
// scorrevole con overflow, tasti P/D/M, timer). Se un pop-up centrale
// si apre durante un gesto già iniziato, il gesto refresh si annulla
// e la pagina torna su. Fuori da queste zone resta invariato.
export default function PullRefresh() {
  const [distanza, setDistanza] = useState(0);
  const [ricarica, setRicarica] = useState(false);
  const [rilascio, setRilascio] = useState(false);
  const statoRef = useRef({ inizioY: 0, inizioX: 0, contenitore: null, attivo: false, dy: 0, pagina: null, spostata: false });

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

    // Elemento-pagina da abbassare col cerchietto: il riquadro fisso
    // a tutto schermo che contiene il dito, oppure il main del
    // documento per le pagine normali.
    const paginaDaSpostare = (el) => {
      let nodo = el;
      let fissa = null;
      while (nodo && nodo !== document.body) {
        if (window.getComputedStyle(nodo).position === 'fixed'
          && nodo.clientHeight >= window.innerHeight * 0.8
          && nodo.clientWidth >= window.innerWidth * 0.8) {
          // Il più esterno: le sottopagine fisse (storico/crea
          // alimento Calcolatrice, Database) stanno dentro la
          // pagina Alimentazione e si muovono con lei.
          fissa = nodo;
        }
        nodo = nodo.parentElement;
      }
      if (fissa) return { elemento: fissa, fissa: true };
      const main = document.querySelector('main.container');
      return main ? { elemento: main, fissa: false } : null;
    };

    const spostaPagina = (px, conTransizione = false) => {
      const s = statoRef.current;
      if (!s.pagina) return;
      const { elemento, fissa } = s.pagina;
      elemento.style.transition = conTransizione ? `${fissa ? 'transform' : 'margin-top'} .25s ease` : '';
      if (fissa) elemento.style.transform = px ? `translateY(${px}px)` : '';
      else elemento.style.marginTop = px ? `${px}px` : '';
      s.spostata = px > 0;
      if (conTransizione) {
        const pagina = s.pagina;
        setTimeout(() => {
          if (statoRef.current.pagina === pagina && !statoRef.current.attivo) {
            pagina.elemento.style.transition = '';
          }
        }, 280);
      }
    };

    // Ritorno morbido della pagina e del cerchietto; a transizione
    // finita il componente sparisce del tutto dal DOM.
    const tornaSu = () => {
      const s = statoRef.current;
      if (s.spostata) spostaPagina(0, true);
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
      if (bersaglio.closest && bersaglio.closest('input, textarea, select, [data-rotella-peso], [data-rotella-timer], [data-no-pull-refresh], [data-popup-sul-posto], [data-popup-centrale="1"], .popup-centrale')) { annulla(); return; }
      // Pull-to-refresh anche in Generatore e Calcolatrice: i dati inseriti
      // restano sempre (stato Generatore salvato in locale, diario
      // Calcolatrice salvato nella scheda), quindi ricaricare non li perde.
      const s = statoRef.current;
      s.inizioY = e.touches[0].clientY;
      s.inizioX = e.touches[0].clientX;
      s.contenitore = contenitoreScorrevole(bersaglio);
      s.pagina = paginaDaSpostare(bersaglio);
      s.spostata = false;
      if (s.pagina) s.pagina.elemento.style.transition = '';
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
        const px = Math.min(dy * 0.5, 90);
        setDistanza(px);
        spostaPagina(px);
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
        spostaPagina(56, true);
        // Prima di ricaricare, salva subito eventuali modifiche in
        // attesa (debounce diario/scheda), attese al massimo 2,5
        // secondi: il refresh non perde dati.
        ricaricaPaginaDopoSalvataggi({ ritardoMinimo: 250 });
      } else if (s.spostata) {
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
    <>
      {/* Bordeaux continuo sopra la pagina abbassata, colore barra:
          copre solo la striscia scoperta dal gesto, sotto le
          schermate a tutto schermo e sopra il fondo chiaro. */}
      <div aria-hidden="true" style={{ position: 'fixed', top: 0, left: 0, right: 0, height: distanza, backgroundColor: '#4d0000', zIndex: 90, pointerEvents: 'none', transition: rilascio ? 'height .25s ease' : undefined }} />
      <div style={{ position: 'fixed', top: 0, left: '50%', transform: `translate(-50%, ${distanza - 52}px)`, zIndex: 200, pointerEvents: 'none', transition: rilascio ? 'transform .25s ease' : undefined }}>
        <style>{'@keyframes gira-refresh { from { transform: rotate(0deg); } to { transform: rotate(360deg); } }'}</style>
        <div style={{ width: 40, height: 40, borderRadius: '50%', background: '#fff', border: '1px solid #ddd', boxShadow: '0 2px 8px rgba(0,0,0,.25)', display: 'flex', alignItems: 'center', justifyContent: 'center', color: '#4d0000' }}>
          <IconaRefresh dimensione={24} style={{ transform: ricarica ? undefined : `rotate(${distanza * 3}deg)`, animation: ricarica ? 'gira-refresh .7s linear infinite' : undefined }} />
        </div>
      </div>
    </>
  );
}
