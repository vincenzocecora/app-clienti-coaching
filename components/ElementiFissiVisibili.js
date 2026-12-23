'use client';

import { useEffect } from 'react';

// Regola unica (Vincenzo, 2026-12-23): tastiera e scorrimento
// della pagina restano come sono; cambia solo che le barre in
// alto e gli elementi fissati in alto restano sempre visibili,
// senza flash.
//
// Sistema completo anti-flash (sostituisce integralmente le
// regole precedenti, nessuna sovrapposta):
// 1. PREVISIONE: al tocco sul campo, prima che la tastiera
//    salga, si calcola dove iOS sposterà la viewport visiva
//    (altezza tastiera imparata dalle aperture precedenti,
//    distinta numerica/testo, posizione del campo) e le barre
//    iniziano a muoversi subito con la stessa durata e curva
//    dell'animazione tastiera: non inseguono più la pagina.
// 2. CORREZIONE: a ogni fotogramma, prima della pittura, si
//    legge lo spostamento vero e si applica il più avanzato
//    tra previsto e vero (in chiusura il più rientrato):
//    la barra non resta mai indietro rispetto alla pagina.
// 3. EVENTI immediati viewport/scroll come rete di sicurezza,
//    applicati in sincrono, mai rinviati.
// 4. RIEMPIMENTO: sopra ogni barra in alto un'ombra bordeaux
//    alta quanto lo schermo (globals.css) copre qualsiasi
//    vuoto residuo: sopra la barra non si vede mai la pagina
//    chiara che scorre, quindi niente lampo chiaro.
// 5. LIVELLO grafico pre-creato al tocco (will-change +
//    translate3d sempre presenti): nessuna ridipintura
//    all'apertura tastiera. Elementi in cache, aggiornati
//    solo quando la pagina cambia davvero (MutationObserver),
//    niente ricerche nel DOM a ogni fotogramma.
const SELETTORE_ELEMENTI_FISSI = [
  '[data-barra-superiore="1"]',
  '[data-elemento-fisso="1"]',
  '.barra-fissa',
  '.ricerca-cliente-fissa',
  '.striscia-superiore',
  '.home-trasparente>div>div:first-child',
].join(',');

const DURATA_APERTURA_MS = 320;
const DURATA_CHIUSURA_MS = 280;
// Curva vicina a quella dell'animazione tastiera iOS.
const curvaTastiera = (t) => 1 - Math.pow(1 - t, 3);

export default function ElementiFissiVisibili() {
  useEffect(() => {
    const viewport = window.visualViewport;
    if (!viewport) return undefined;

    let elementi = [];
    let mostrato = null;
    let fotogramma = 0;
    let ultimoMovimento = 0;
    let animazione = null; // { da, a, inizio, durata, chiusura }
    let chiusuraInAttesa = 0;
    // Altezza tastiera imparata, distinta per tipo di campo.
    const tastiera = { numerica: 0, testo: 0 };
    try {
      const salvata = JSON.parse(sessionStorage.getItem('altezza-tastiera') || '{}');
      if (salvata.numerica > 0) tastiera.numerica = salvata.numerica;
      if (salvata.testo > 0) tastiera.testo = salvata.testo;
    } catch { /* memoria non disponibile: si impara in sessione */ }

    const spostamentoVero = () => Math.max(0, viewport.offsetTop || 0);
    const tipoCampo = (campo) => {
      const modo = campo?.getAttribute?.('inputmode') || '';
      const tipo = campo?.getAttribute?.('type') || '';
      return ['numeric', 'decimal', 'tel'].includes(modo) || ['number', 'tel'].includes(tipo)
        ? 'numerica' : 'testo';
    };
    const campoAttivo = () => {
      const attivo = document.activeElement;
      return attivo && (attivo.isContentEditable
        || ['INPUT', 'TEXTAREA', 'SELECT'].includes(attivo.tagName)) ? attivo : null;
    };

    const prepara = () => {
      elementi = [...document.querySelectorAll(SELETTORE_ELEMENTI_FISSI)];
      elementi.forEach((elemento) => {
        if (elemento.style.willChange !== 'transform') elemento.style.willChange = 'transform';
        if (elemento.style.backfaceVisibility !== 'hidden') elemento.style.backfaceVisibility = 'hidden';
      });
    };

    const applica = (valore) => {
      if (mostrato !== null && Math.abs(valore - mostrato) < 0.1) return;
      mostrato = valore;
      ultimoMovimento = performance.now();
      const trasformazione = `translate3d(0, ${valore}px, 0)`;
      elementi.forEach((elemento) => {
        if (elemento.style.transform !== trasformazione) elemento.style.transform = trasformazione;
      });
    };

    const imparaTastiera = () => {
      const campo = campoAttivo();
      if (!campo) return;
      const altezza = window.innerHeight - viewport.height;
      if (altezza < 80) return;
      const tipo = tipoCampo(campo);
      if (Math.abs(altezza - tastiera[tipo]) > 2) {
        tastiera[tipo] = altezza;
        try { sessionStorage.setItem('altezza-tastiera', JSON.stringify(tastiera)); } catch { /* ok */ }
      }
    };

    // Dove iOS porterà la viewport visiva per mostrare il campo
    // sopra la tastiera: spostamento minimo necessario.
    const previsione = (campo) => {
      const attuale = spostamentoVero();
      const altezza = tastiera[tipoCampo(campo)]
        || tastiera.numerica || tastiera.testo || 0;
      if (!altezza) return attuale;
      const visibile = window.innerHeight - altezza;
      const fondoCampo = campo.getBoundingClientRect().bottom + attuale;
      if (fondoCampo <= visibile - 12) return attuale;
      return Math.min(altezza, fondoCampo - (visibile - 12));
    };

    const animaVerso = (a, durata, chiusura = false) => {
      const da = mostrato ?? spostamentoVero();
      if (Math.abs(a - da) < 0.5) { animazione = null; return; }
      animazione = { da, a, inizio: performance.now(), durata, chiusura };
    };

    const valorePrevisto = () => {
      if (!animazione) return null;
      const t = Math.min(1, (performance.now() - animazione.inizio) / animazione.durata);
      const valore = animazione.da + (animazione.a - animazione.da) * curvaTastiera(t);
      if (t >= 1) animazione = null;
      return valore;
    };

    const passo = () => {
      fotogramma = 0;
      const vero = spostamentoVero();
      const previsto = valorePrevisto();
      let valore = vero;
      if (previsto !== null && animazione) {
        // Sempre il più avanzato: la barra non resta mai
        // indietro né esce sopra lo schermo; l'eventuale
        // vuoto sopra è coperto dal riempimento bordeaux.
        valore = Math.max(previsto, vero);
      }
      applica(valore);
      imparaTastiera();
      if (campoAttivo() || vero > 0 || animazione
        || performance.now() - ultimoMovimento < 800) {
        fotogramma = requestAnimationFrame(passo);
      }
    };
    const avvia = () => {
      ultimoMovimento = performance.now();
      if (!fotogramma) fotogramma = requestAnimationFrame(passo);
    };
    // Rete di sicurezza sincrona: mai un fotogramma scoperto.
    const immediato = () => { applica(spostamentoVero()); avvia(); };

    const alTocco = (evento) => {
      const campo = evento.target?.closest?.('input, textarea, select, [contenteditable]');
      if (!campo) return;
      prepara();
      avvia();
    };
    const alFocus = (evento) => {
      prepara();
      if (chiusuraInAttesa) { clearTimeout(chiusuraInAttesa); chiusuraInAttesa = 0; }
      animaVerso(previsione(evento.target), DURATA_APERTURA_MS);
      avvia();
    };
    const alLascia = () => {
      // Se il focus passa subito a un altro campo non è chiusura.
      chiusuraInAttesa = setTimeout(() => {
        chiusuraInAttesa = 0;
        if (!campoAttivo()) { animaVerso(0, DURATA_CHIUSURA_MS, true); avvia(); }
      }, 60);
      avvia();
    };

    // Cache elementi: si aggiorna solo quando il DOM cambia.
    let aggiornamentoInAttesa = false;
    const osservatore = new MutationObserver(() => {
      if (aggiornamentoInAttesa) return;
      aggiornamentoInAttesa = true;
      requestAnimationFrame(() => {
        aggiornamentoInAttesa = false;
        prepara();
        if (mostrato !== null) {
          const trasformazione = `translate3d(0, ${mostrato}px, 0)`;
          elementi.forEach((elemento) => { elemento.style.transform = trasformazione; });
        }
      });
    });
    osservatore.observe(document.body, { childList: true, subtree: true });

    prepara();
    applica(spostamentoVero());
    document.addEventListener('pointerdown', alTocco, true);
    window.addEventListener('focusin', alFocus);
    window.addEventListener('focusout', alLascia);
    viewport.addEventListener('scroll', immediato);
    viewport.addEventListener('resize', immediato);
    window.addEventListener('scroll', immediato, { passive: true });
    window.addEventListener('orientationchange', immediato);
    return () => {
      document.removeEventListener('pointerdown', alTocco, true);
      window.removeEventListener('focusin', alFocus);
      window.removeEventListener('focusout', alLascia);
      viewport.removeEventListener('scroll', immediato);
      viewport.removeEventListener('resize', immediato);
      window.removeEventListener('scroll', immediato);
      window.removeEventListener('orientationchange', immediato);
      if (chiusuraInAttesa) clearTimeout(chiusuraInAttesa);
      if (fotogramma) cancelAnimationFrame(fotogramma);
      osservatore.disconnect();
      elementi.forEach((elemento) => {
        elemento.style.transform = '';
        elemento.style.willChange = '';
        elemento.style.backfaceVisibility = '';
      });
    };
  }, []);
  return null;
}
