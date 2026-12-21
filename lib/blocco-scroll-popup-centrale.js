'use client';

import { useEffect } from 'react';

// Regola unica pop-up (Vincenzo 2026-12-21):
// - pop-up CENTRALE (vecchio o futuro): scroll pagina bloccato
//   finché è aperto, posizione ripristinata alla chiusura. Usare
//   ConfermaCentrale, oppure nei pop-up complessi questo hook +
//   data-popup-centrale="1" sullo sfondo: nessuna regola propria.
// - pop-up A COMPARSA sul posto (vecchio o futuro): mai blocco,
//   position absolute attaccato a nome/tasto che lo apre, così
//   scorre sempre insieme alla pagina (data-popup-sul-posto).
let aperti = 0;
let salvato = null;

function blocca() {
  if (aperti === 0) {
    const { documentElement: html, body } = document;
    salvato = {
      x: window.scrollX,
      y: window.scrollY,
      htmlOverflow: html.style.overflow,
      bodyOverflow: body.style.overflow,
      bodyPosition: body.style.position,
      bodyTop: body.style.top,
      bodyLeft: body.style.left,
      bodyRight: body.style.right,
      bodyWidth: body.style.width,
    };
    html.style.overflow = 'hidden';
    body.style.overflow = 'hidden';
    body.style.position = 'fixed';
    body.style.top = `-${salvato.y}px`;
    body.style.left = `-${salvato.x}px`;
    body.style.right = '0';
    body.style.width = '100%';
    // Anche i contenitori interni a tutto schermo (sezioni scheda,
    // HOME, Database/Report) restano fermi: scorre solo l'interno
    // del pop-up centrale, mai la pagina dietro.
    const ferma = (e) => {
      if (!e.target.closest?.('[data-popup-centrale="1"]')) e.preventDefault();
    };
    const fermaTasti = (e) => {
      if (e.target.closest?.('[data-popup-centrale="1"], input, textarea, select, [contenteditable="true"]')) return;
      if (['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'PageUp', 'PageDown', 'Home', 'End', ' '].includes(e.key)) e.preventDefault();
    };
    salvato.ferma = ferma;
    salvato.fermaTasti = fermaTasti;
    document.addEventListener('touchmove', ferma, { passive: false, capture: true });
    document.addEventListener('wheel', ferma, { passive: false, capture: true });
    document.addEventListener('keydown', fermaTasti, { capture: true });
  }
  aperti += 1;
}

function sblocca() {
  aperti = Math.max(0, aperti - 1);
  if (aperti > 0 || !salvato) return;
  const { documentElement: html, body } = document;
  document.removeEventListener('touchmove', salvato.ferma, { capture: true });
  document.removeEventListener('wheel', salvato.ferma, { capture: true });
  document.removeEventListener('keydown', salvato.fermaTasti, { capture: true });
  html.style.overflow = salvato.htmlOverflow;
  body.style.overflow = salvato.bodyOverflow;
  body.style.position = salvato.bodyPosition;
  body.style.top = salvato.bodyTop;
  body.style.left = salvato.bodyLeft;
  body.style.right = salvato.bodyRight;
  body.style.width = salvato.bodyWidth;
  const { x, y } = salvato;
  salvato = null;
  window.scrollTo(x, y);
}

export function useBloccoScrollPopupCentrale(attivo = true) {
  useEffect(() => {
    if (!attivo) return undefined;
    blocca();
    return sblocca;
  }, [attivo]);
}
