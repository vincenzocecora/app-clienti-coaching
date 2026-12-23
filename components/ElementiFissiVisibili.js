'use client';

import { useEffect } from 'react';

// Regola unica (Vincenzo, 2026-12-23): tastiera e scorrimento
// della pagina restano come sono; cambia solo che gli elementi
// fissati in alto restano sempre visibili in alto. Quando la
// tastiera fa salire la pagina, iOS sposta la viewport visiva
// (visualViewport.offsetTop): qui quello spostamento viene
// applicato SOLO agli elementi fissi.
//
// Niente flash: l'applicazione è sincrona dentro l'evento della
// viewport, senza rinvio al frame successivo (il rinvio faceva
// inseguire la barra un fotogramma indietro rispetto alla
// pagina: salto visibile a ogni apertura/chiusura tastiera).
// Il livello grafico è pre-creato (will-change + translate3d
// sempre presenti, anche a spostamento 0): crearlo al momento
// dell'apertura tastiera faceva ridipingere la barra, il flash
// visto in Allenamento. Vecchie regole eliminate, nessuna
// sovrapposta: top di base invariati ovunque.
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
    let elementi = [];
    let ultimo = null;
    const prepara = () => {
      elementi = [...document.querySelectorAll(SELETTORE_ELEMENTI_FISSI)];
      elementi.forEach((elemento) => {
        if (elemento.style.willChange !== 'transform') elemento.style.willChange = 'transform';
      });
      ultimo = null;
    };
    const applica = () => {
      const spostamento = Math.max(0, viewport.offsetTop || 0);
      if (ultimo !== null && Math.abs(spostamento - ultimo) < 0.5) return;
      ultimo = spostamento;
      const trasformazione = `translate3d(0, ${spostamento}px, 0)`;
      elementi.forEach((elemento) => {
        if (elemento.style.transform !== trasformazione) elemento.style.transform = trasformazione;
      });
    };
    // Focus: elementi fissi montati dopo (sezioni, overlay)
    // vengono preparati subito, prima che la tastiera salga.
    const alFocus = () => { prepara(); applica(); };
    prepara();
    applica();
    viewport.addEventListener('resize', applica);
    viewport.addEventListener('scroll', applica);
    window.addEventListener('focusin', alFocus);
    return () => {
      viewport.removeEventListener('resize', applica);
      viewport.removeEventListener('scroll', applica);
      window.removeEventListener('focusin', alFocus);
      elementi.forEach((elemento) => {
        elemento.style.transform = '';
        elemento.style.willChange = '';
      });
    };
  }, []);
  return null;
}
