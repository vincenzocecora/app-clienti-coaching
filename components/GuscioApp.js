'use client';

import { useEffect } from 'react';

// Regola unica (Vincenzo, 2026-12-23): barre ferme fuori,
// contenuto scorrevole dentro. La pagina non scorre piu': il
// guscio (main.container e le schermate a tutto schermo
// .schermata-intera) e' fermo e alto quanto la parte visibile
// dello schermo; dentro scorre solo il contenuto, con le barre
// sticky attaccate in alto al guscio. Quando la tastiera sale,
// il guscio si accorcia alla zona visibile sopra la tastiera e
// il campo attivo viene portato in vista dentro il suo
// contenitore: le barre non inseguono piu' la pagina, quindi
// niente flash. Sostituisce integralmente il vecchio sistema
// che spostava le barre con transform (eliminato).
export default function GuscioApp() {
  useEffect(() => {
    const viewport = window.visualViewport;
    const radice = document.documentElement;
    let fotogramma = 0;
    let attivo = false;

    const campoAttivo = () => {
      const el = document.activeElement;
      return el && (el.isContentEditable
        || ['INPUT', 'TEXTAREA', 'SELECT'].includes(el.tagName)) ? el : null;
    };
    const tastieraAperta = () => viewport
      && window.innerHeight - viewport.height > 80;

    // Porta il campo attivo in vista dentro il contenitore che
    // scorre, sotto le barre ferme e sopra la tastiera. Solo il
    // minimo necessario: se e' gia' visibile non si muove nulla.
    const mostraCampo = () => {
      const campo = campoAttivo();
      if (!campo || !tastieraAperta()) return;
      let contenitore = campo.parentElement;
      while (contenitore && contenitore !== document.body) {
        const stile = window.getComputedStyle(contenitore);
        if ((stile.overflowY === 'auto' || stile.overflowY === 'scroll')
          && contenitore.scrollHeight > contenitore.clientHeight) break;
        contenitore = contenitore.parentElement;
      }
      if (!contenitore || contenitore === document.body) return;
      const rCampo = campo.getBoundingClientRect();
      const rContenitore = contenitore.getBoundingClientRect();
      // Fondo delle barre ferme attaccate in alto al contenitore
      // (barra Indietro, TOTALE GIORNATA quando e' fissato).
      let limiteAlto = rContenitore.top;
      contenitore.querySelectorAll('[data-barra-superiore="1"], [data-elemento-fisso="1"], .barra-fissa, .ricerca-cliente-fissa')
        .forEach((barra) => {
          const r = barra.getBoundingClientRect();
          if (r.height > 0 && r.top <= rContenitore.top + 80 && r.bottom > limiteAlto) {
            limiteAlto = r.bottom;
          }
        });
      const margine = 12;
      if (rCampo.bottom > rContenitore.bottom - margine) {
        contenitore.scrollTop += rCampo.bottom - (rContenitore.bottom - margine);
      } else if (rCampo.top < limiteAlto + 8) {
        contenitore.scrollTop -= (limiteAlto + 8) - rCampo.top;
      }
    };

    const applica = () => {
      if (viewport) {
        radice.style.setProperty('--vv-top', `${Math.max(0, viewport.offsetTop || 0)}px`);
        radice.style.setProperty('--vv-altezza', `${viewport.height}px`);
      }
      // La pagina fuori dal guscio non deve mai scorrere: se iOS
      // prova a spostarla per la tastiera, si rimette a zero.
      if (window.scrollX !== 0 || window.scrollY !== 0) window.scrollTo(0, 0);
    };

    // Mentre un campo e' attivo o la tastiera si muove, controllo
    // a ogni fotogramma prima della pittura: il guscio segue la
    // zona visibile senza lasciare mai le barre fuori schermo.
    const passo = () => {
      applica();
      mostraCampo();
      if (campoAttivo() || tastieraAperta()
        || (viewport && viewport.offsetTop > 0)) {
        fotogramma = requestAnimationFrame(passo);
      } else {
        attivo = false;
        applica();
      }
    };
    const avvia = () => {
      applica();
      if (!attivo) {
        attivo = true;
        fotogramma = requestAnimationFrame(passo);
      }
    };

    applica();
    if (viewport) {
      viewport.addEventListener('resize', avvia);
      viewport.addEventListener('scroll', avvia);
    }
    window.addEventListener('resize', avvia);
    window.addEventListener('orientationchange', avvia);
    document.addEventListener('focusin', avvia, true);
    document.addEventListener('focusout', avvia, true);
    return () => {
      cancelAnimationFrame(fotogramma);
      if (viewport) {
        viewport.removeEventListener('resize', avvia);
        viewport.removeEventListener('scroll', avvia);
      }
      window.removeEventListener('resize', avvia);
      window.removeEventListener('orientationchange', avvia);
      document.removeEventListener('focusin', avvia, true);
      document.removeEventListener('focusout', avvia, true);
    };
  }, []);

  return null;
}
