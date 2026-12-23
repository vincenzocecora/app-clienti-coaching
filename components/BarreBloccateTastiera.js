'use client';

import { useEffect } from 'react';

// Regola unica barre bloccate con tastiera (Vincenzo 2026-12-23):
// ovunque ci sia un campo di compilazione, le barre che restano
// bloccate (barra superiore sezioni, pannello COACH, editor,
// ricerca cliente, riga alta HOME, TOTALE GIORNATA Generatore)
// devono restare sempre visibili e non scorrere su quando si
// apre tastierino/tastiera.
//
// Causa: su iPhone la tastiera non ridimensiona il layout, sposta
// la viewport visiva (visualViewport.offsetTop > 0): gli elementi
// fixed restano ancorati al layout e finiscono sopra lo schermo
// visibile. Qui si misura quello spostamento e lo si pubblica
// nelle variabili CSS uniche --spostamento-viewport-visivo /
// --altezza-viewport-visivo / --altezza-tastiera (globals.css):
// solo i fixed sommano lo spostamento al proprio top e restano
// agganciati al bordo visibile, senza transform. Le barre
// sticky invece si agganciano da sole al bordo visibile del
// proprio contenitore: sommare lo spostamento anche a loro
// lasciava un vuoto sopra la barra (campo ricerca, Vincenzo
// 2026-12-23). L'altezza tastiera crea in fondo alle pagine
// normali lo spazio per far salire anche gli ultimi riquadri
// sopra la tastiera, senza muovere le barre bloccate. A
// tastiera chiusa spostamento e altezza tornano 0 e tutto è
// identico a prima.
export default function BarreBloccateTastiera() {
  useEffect(() => {
    const radice = document.documentElement;
    let frame = 0;
    const aggiorna = () => {
      cancelAnimationFrame(frame);
      frame = requestAnimationFrame(() => {
        const vv = window.visualViewport;
        const spostamento = vv ? Math.max(0, Math.round(vv.offsetTop)) : 0;
        const altezza = vv ? Math.round(vv.height) : window.innerHeight;
        const attivo = document.activeElement;
        const compilazione = attivo && (['INPUT', 'TEXTAREA', 'SELECT'].includes(attivo.tagName) || attivo.isContentEditable);
        const altezzaTastiera = compilazione && vv ? Math.max(0, Math.round(window.innerHeight - vv.height)) : 0;
        radice.style.setProperty('--spostamento-viewport-visivo', `${spostamento}px`);
        radice.style.setProperty('--altezza-viewport-visivo', `${altezza}px`);
        radice.style.setProperty('--altezza-tastiera', `${altezzaTastiera}px`);
      });
    };
    aggiorna();
    const vv = window.visualViewport;
    vv?.addEventListener('resize', aggiorna);
    vv?.addEventListener('scroll', aggiorna);
    window.addEventListener('resize', aggiorna);
    window.addEventListener('orientationchange', aggiorna);
    document.addEventListener('focusin', aggiorna);
    document.addEventListener('focusout', aggiorna);
    return () => {
      cancelAnimationFrame(frame);
      vv?.removeEventListener('resize', aggiorna);
      vv?.removeEventListener('scroll', aggiorna);
      window.removeEventListener('resize', aggiorna);
      window.removeEventListener('orientationchange', aggiorna);
      document.removeEventListener('focusin', aggiorna);
      document.removeEventListener('focusout', aggiorna);
      radice.style.removeProperty('--spostamento-viewport-visivo');
      radice.style.removeProperty('--altezza-viewport-visivo');
      radice.style.removeProperty('--altezza-tastiera');
    };
  }, []);
  return null;
}
