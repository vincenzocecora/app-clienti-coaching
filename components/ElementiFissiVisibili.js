'use client';

import { useEffect } from 'react';

// Regola unica (Vincenzo, 2026-12-23): tastiera e scorrimento
// della pagina restano come sono; cambia solo che gli elementi
// fissati in alto restano sempre visibili in alto. Quando la
// tastiera fa salire la pagina, iOS sposta la viewport visiva
// (visualViewport.offsetTop): qui quello spostamento viene
// applicato SOLO agli elementi fissi, con transform, che il
// browser compone senza ridipingere il resto della pagina.
// La vecchia regola pubblicava una variabile CSS sulla radice
// a ogni evento della viewport: invalidava gli stili di tutta
// la pagina a ogni passo dell'animazione tastiera e in
// Allenamento (tabella con celle scorrevoli) iOS lasciava
// righe e barra duplicate sovrapposte, con flash. Variabile
// eliminata, nessuna regola sovrapposta: top di base invariati
// ovunque, si muovono solo le barre. A tastiera chiusa lo
// spostamento è 0, transform rimosso, tutto identico a prima.
const SELETTORE_ELEMENTI_FISSI = [
  '[data-barra-superiore="1"]',
  '[data-elemento-fisso="1"]',
  '.barra-fissa',
  '.ricerca-cliente-fissa',
  '.striscia-superiore',
  '.home-trasparente>div>div:first-child',
].join(',');

export default function ElementiFissiVisibili() {
  useEffect(() => {
    const viewport = window.visualViewport;
    if (!viewport) return undefined;
    let frame = 0;
    let ultimo = null;
    const applica = () => {
      frame = 0;
      const spostamento = Math.max(0, viewport.offsetTop || 0);
      if (ultimo !== null && Math.abs(spostamento - ultimo) < 0.5) return;
      ultimo = spostamento;
      document.querySelectorAll(SELETTORE_ELEMENTI_FISSI).forEach((elemento) => {
        if (spostamento > 0) {
          elemento.style.transform = `translateY(${spostamento}px)`;
          elemento.style.willChange = 'transform';
        } else {
          elemento.style.transform = '';
          elemento.style.willChange = '';
        }
      });
    };
    const programma = () => {
      if (!frame) frame = requestAnimationFrame(applica);
    };
    applica();
    viewport.addEventListener('resize', programma);
    viewport.addEventListener('scroll', programma);
    // Elementi fissi montati a tastiera già aperta (overlay,
    // sezioni): al primo focus ricevono lo spostamento corrente.
    const alFocus = () => { ultimo = null; programma(); };
    window.addEventListener('focusin', alFocus);
    return () => {
      cancelAnimationFrame(frame);
      viewport.removeEventListener('resize', programma);
      viewport.removeEventListener('scroll', programma);
      window.removeEventListener('focusin', alFocus);
      document.querySelectorAll(SELETTORE_ELEMENTI_FISSI).forEach((elemento) => {
        elemento.style.transform = '';
        elemento.style.willChange = '';
      });
    };
  }, []);
  return null;
}
