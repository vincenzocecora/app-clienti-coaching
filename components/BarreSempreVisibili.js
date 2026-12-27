'use client';
import { useEffect } from 'react';

// Apertura tastiera: tutte le barre superiori sono ancorate
// alla barra di stato (regola unica [data-barra-superiore] in
// globals.css, calendario/promemoria sotto la barra COACH,
// TOTALE GIORNATA sotto la barra Alimentazione). iOS sposta la
// viewport visiva (offsetTop) senza spostare lo sticky: la
// stessa misura entra nel top delle barre tramite questa
// variabile, così restano visibili anche con la tastiera
// aperta. Tastiera chiusa: spostamento zero.
//
// Correzione delirio tastiera+scorrimento (video Vincenzo
// 2026-12-27, pannello COACH chat): offsetTop cambia anche
// mentre l'utente scorre con la tastiera aperta. Inseguirlo
// sempre con ritardo (vecchia regola) lasciava la barra
// indietro di centinaia di px: barra doppia/fantasma a metà
// schermo, contenuti sopra e sotto la barra, salti continui.
// Regola unica nuova: l'inseguimento morbido fotogramma per
// fotogramma vale SOLO mentre la tastiera si sta aprendo o
// chiudendo (altezza della viewport visiva in cambiamento, o
// subito dopo focusin/focusout), così niente flash/vuoto
// bordeaux durante l'animazione. A tastiera ferma, durante
// lo scorrimento, lo spostamento si aggancia subito al valore
// vero nello stesso evento: la barra resta incollata sotto la
// barra di stato, singola, senza ritardo né sovrapposizioni,
// in ogni superficie (pannello COACH, HOME, MENÙ, Generatore,
// Database, editor, chat cliente e coach).
export default function BarreSempreVisibili() {
  useEffect(() => {
    const viewport = window.visualViewport;
    if (!viewport) return undefined;
    let obiettivo = Math.max(0, viewport.offsetTop || 0);
    let mostrato = obiettivo;
    let altezzaViewport = viewport.height;
    // Finestra in cui la tastiera è in movimento: solo lì
    // l'inseguimento morbido è attivo.
    let tastieraInMovimentoFinoA = 0;
    let ultimoValore = null;
    let fotogramma = 0;
    let ultimoIstante = 0;
    const applica = () => {
      const valore = `${Math.round(mostrato * 100) / 100}px`;
      if (valore === ultimoValore) return;
      ultimoValore = valore;
      document.documentElement.style.setProperty('--spostamento-barre-tastiera', valore);
    };
    const fermaInseguimento = () => {
      if (fotogramma) cancelAnimationFrame(fotogramma);
      fotogramma = 0;
    };
    const passo = (istante) => {
      fotogramma = 0;
      // Tastiera ferma: aggancio immediato, niente ritardo.
      if (istante >= tastieraInMovimentoFinoA) {
        mostrato = obiettivo;
        applica();
        return;
      }
      const dt = Math.min(50, Math.max(0, istante - ultimoIstante));
      ultimoIstante = istante;
      const distanza = obiettivo - mostrato;
      if (Math.abs(distanza) < 0.5) {
        mostrato = obiettivo;
        applica();
        return;
      }
      mostrato += distanza * (1 - Math.exp(-dt / 70));
      // Mai indietro più di 80px: niente barra a metà schermo
      // nemmeno se l'utente scorre durante l'apertura.
      if (Math.abs(obiettivo - mostrato) > 80) {
        mostrato = obiettivo - Math.sign(obiettivo - mostrato) * 80;
      }
      applica();
      fotogramma = requestAnimationFrame(passo);
    };
    const aggiorna = () => {
      obiettivo = Math.max(0, viewport.offsetTop || 0);
      // Altezza in cambiamento = tastiera che si apre/chiude.
      if (Math.abs(viewport.height - altezzaViewport) > 0.5) {
        altezzaViewport = viewport.height;
        tastieraInMovimentoFinoA = performance.now() + 350;
      }
      if (performance.now() >= tastieraInMovimentoFinoA) {
        // Scorrimento a tastiera ferma (o tastiera chiusa):
        // aggancio sincrono nello stesso evento.
        fermaInseguimento();
        mostrato = obiettivo;
        applica();
        return;
      }
      if (!fotogramma) {
        ultimoIstante = performance.now();
        fotogramma = requestAnimationFrame(passo);
      }
    };
    const cambioFocus = () => {
      // Apertura/chiusura tastiera in arrivo: inseguimento
      // morbido per la durata dell'animazione iOS.
      tastieraInMovimentoFinoA = performance.now() + 400;
      aggiorna();
    };
    const opzioni = { passive: true };
    applica();
    viewport.addEventListener('resize', aggiorna, opzioni);
    viewport.addEventListener('scroll', aggiorna, opzioni);
    window.addEventListener('focusin', cambioFocus, opzioni);
    window.addEventListener('focusout', cambioFocus, opzioni);
    return () => {
      fermaInseguimento();
      viewport.removeEventListener('resize', aggiorna, opzioni);
      viewport.removeEventListener('scroll', aggiorna, opzioni);
      window.removeEventListener('focusin', cambioFocus, opzioni);
      window.removeEventListener('focusout', cambioFocus, opzioni);
      document.documentElement.style.removeProperty('--spostamento-barre-tastiera');
    };
  }, []);
  return null;
}
