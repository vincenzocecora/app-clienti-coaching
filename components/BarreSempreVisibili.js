'use client';
import { useEffect } from 'react';

// Apertura tastiera: tutte le barre superiori sono ancorate
// alla barra di stato (regola unica [data-barra-superiore] in
// globals.css, calendario/promemoria sotto la barra COACH).
// iOS sposta la viewport visiva (offsetTop) senza spostare lo
// sticky: la stessa misura entra nel top delle barre tramite
// questa variabile, così restano visibili anche con la
// tastiera aperta. Tastiera chiusa: spostamento zero.
//
// Solo correzione flash: iOS consegna offsetTop a scatti
// durante l'animazione della tastiera; applicarlo di colpo al
// top sticky faceva saltare la barra lasciando un vuoto
// bordeaux sopra. Qui il valore mostrato insegue quello vero
// in modo continuo, fotogramma per fotogramma (costante di
// tempo 70 ms, assestamento circa 250 ms come la scala
// movimenti), così la barra segue l'animazione della tastiera
// senza salti in nessuna sezione. Ancoraggio, grafica e
// posizione finale invariati.
export default function BarreSempreVisibili() {
  useEffect(() => {
    const viewport = window.visualViewport;
    if (!viewport) return undefined;
    let obiettivo = Math.max(0, viewport.offsetTop || 0);
    let mostrato = obiettivo;
    let ultimoValore = null;
    let fotogramma = 0;
    let ultimoIstante = 0;
    const applica = () => {
      const valore = `${Math.round(mostrato * 100) / 100}px`;
      if (valore === ultimoValore) return;
      ultimoValore = valore;
      document.documentElement.style.setProperty('--spostamento-barre-tastiera', valore);
    };
    const passo = (istante) => {
      fotogramma = 0;
      const dt = Math.min(50, Math.max(0, istante - ultimoIstante));
      ultimoIstante = istante;
      const distanza = obiettivo - mostrato;
      if (Math.abs(distanza) < 0.5) {
        mostrato = obiettivo;
        applica();
        return;
      }
      mostrato += distanza * (1 - Math.exp(-dt / 70));
      applica();
      fotogramma = requestAnimationFrame(passo);
    };
    const aggiorna = () => {
      obiettivo = Math.max(0, viewport.offsetTop || 0);
      if (!fotogramma) {
        ultimoIstante = performance.now();
        fotogramma = requestAnimationFrame(passo);
      }
    };
    const opzioni = { passive: true };
    applica();
    viewport.addEventListener('resize', aggiorna, opzioni);
    viewport.addEventListener('scroll', aggiorna, opzioni);
    window.addEventListener('focusin', aggiorna, opzioni);
    window.addEventListener('focusout', aggiorna, opzioni);
    return () => {
      if (fotogramma) cancelAnimationFrame(fotogramma);
      viewport.removeEventListener('resize', aggiorna, opzioni);
      viewport.removeEventListener('scroll', aggiorna, opzioni);
      window.removeEventListener('focusin', aggiorna, opzioni);
      window.removeEventListener('focusout', aggiorna, opzioni);
      document.documentElement.style.removeProperty('--spostamento-barre-tastiera');
    };
  }, []);
  return null;
}
