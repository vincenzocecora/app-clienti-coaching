'use client';

import { useEffect } from 'react';

// Regola unica (Vincenzo, 2026-12-23): tastiera e scorrimento
// della pagina restano come sono; cambia solo che le barre in
// alto e gli elementi fissati in alto restano sempre visibili,
// senza flash. Quando la tastiera fa salire la pagina, iOS
// sposta la viewport visiva (visualViewport.offsetTop): quello
// spostamento viene applicato SOLO agli elementi fissi.
//
// Niente flash: gli eventi della viewport visiva arrivano
// DOPO che iOS ha gia disegnato la pagina spostata, quindi la
// barra spariva per qualche fotogramma a ogni apertura e
// chiusura tastiera (flash Allenamento, video 2026-12-23).
// Qui lo spostamento viene letto e applicato a ogni
// fotogramma, prima della pittura, finche un campo e attivo o
// la tastiera si sta chiudendo: la barra non lascia mai lo
// schermo. Il livello grafico resta pre-creato (will-change +
// translate3d sempre presenti, anche a spostamento 0).
// Vecchie regole eliminate, nessuna sovrapposta: top di base
// invariati ovunque.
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
    let fotogramma = 0;
    let ultimoMovimento = 0;

    const applica = () => {
      const spostamento = Math.max(0, viewport.offsetTop || 0);
      if (ultimo !== null && Math.abs(spostamento - ultimo) < 0.5) return spostamento;
      ultimo = spostamento;
      ultimoMovimento = performance.now();
      const trasformazione = `translate3d(0, ${spostamento}px, 0)`;
      elementi.forEach((elemento) => {
        if (elemento.style.transform !== trasformazione) elemento.style.transform = trasformazione;
      });
      return spostamento;
    };

    const prepara = () => {
      elementi = [...document.querySelectorAll(SELETTORE_ELEMENTI_FISSI)];
      elementi.forEach((elemento) => {
        if (elemento.style.willChange !== 'transform') elemento.style.willChange = 'transform';
      });
      ultimo = null;
    };

    const campoAttivo = () => {
      const attivo = document.activeElement;
      return Boolean(attivo && (attivo.isContentEditable
        || ['INPUT', 'TEXTAREA', 'SELECT'].includes(attivo.tagName)));
    };

    // Controllo a ogni fotogramma, prima della pittura: copre
    // apertura, chiusura e cambio campo senza aspettare gli
    // eventi della viewport, che su iOS arrivano in ritardo.
    const controlla = () => {
      fotogramma = 0;
      prepara();
      const spostamento = applica();
      if (campoAttivo() || spostamento > 0
        || performance.now() - ultimoMovimento < 700) {
        fotogramma = requestAnimationFrame(controlla);
      }
    };
    const avvia = () => {
      ultimoMovimento = performance.now();
      if (!fotogramma) fotogramma = requestAnimationFrame(controlla);
    };

    prepara();
    applica();
    window.addEventListener('focusin', avvia);
    window.addEventListener('focusout', avvia);
    return () => {
      window.removeEventListener('focusin', avvia);
      window.removeEventListener('focusout', avvia);
      if (fotogramma) cancelAnimationFrame(fotogramma);
      elementi.forEach((elemento) => {
        elemento.style.transform = '';
        elemento.style.willChange = '';
      });
    };
  }, []);
  return null;
}
