'use client';
import { useEffect, useRef, useState } from 'react';
import { usePathname, useRouter } from 'next/navigation';
import { MOVIMENTO_TOCCO_MS } from '../lib/movimenti';
import { avanzamentoRotellaIndietro, bordoSwipePagina, daBloccareSwipeBordo, daFermareTouchStartBordo, decisioneRotellaIndietro, diametroRotellaIndietro, progressoRotellaIndietro, deveTornareIndietroAlRilascio } from '../lib/swipe-bordo-pagina';

// Unico gestore bounce dell'app: stessa classe .tasto-bounce e stessa
// durata per ogni tasto, senza ritardare azione o cambio pagina.
// Entrano nel bounce
// i tasti con data-bounce="1" e quelli con le diciture approvate qui
// sotto; data-bounce="0" esclude un tasto che ha già il suo bounce
// locale, così l'effetto non si ripete.
// Il blocco è per singolo tasto (niente lucchetto globale): un secondo
// tasto toccato durante il bounce del primo non viene ingoiato.
// I link interni navigano con il router Next (niente ricaricamento
// completo della pagina) sempre in sostituzione (replace): l'app
// tiene una sola pagina nella cronologia, così il gesto nativo
// iOS dal bordo non ha nessuna schermata precedente da trascinare
// sopra quella corrente. Indietro resta solo rotella/tasti.
// Link esterni, nuova scheda, download, tasti modificatori e
// ancore restano nativi, col solo bounce visivo.
// Solo diciture di tasti senza data-bounce="1": Apri, Dati/Macro &
// Integrazione/Allenamento e GENERATORE MACRO/CALCOLATRICE
// MACRO/DIARIO/CONSIGLI E DATABASE entrano già dal data-bounce.
const TESTI = ['torna ad home','andamento peso','invia peso','genera giornata','chi sono','panoramica app','esci','info','report generale','database alimenti','torna ad oggi'];

export default function TransizionePagina() {
  const pathname = usePathname();
  const router = useRouter();
  const routerRef = useRef(router);
  routerRef.current = router;
  // Rotella indietro: null quando è nascosta, altrimenti
  // progresso/avanzamento del tiro e altezza del dito.
  const [rotella, setRotella] = useState(null);
  const timerRotella = useRef(null);
  useEffect(() => { setRotella(null); }, [pathname]);

  // Posizione di scroll legata alla route corrente: a ogni cambio di
  // pagina (anche navigazione interna Next, senza ricaricare) si
  // ripristina la posizione salvata per quella route e si salva solo
  // sotto la sua chiave, mai sotto quella della pagina precedente.
  useEffect(() => {
    // Scorre solo l'interno del guscio (main.container), la
    // pagina fuori e' bloccata: posizione salvata/ripristinata li'.
    const guscio = () => document.querySelector('main.container');
    const chiave = 'posizione-scroll:' + window.location.pathname + window.location.search;
    let frameRipristino = 0;
    try {
      const salvata = sessionStorage.getItem(chiave);
      const y = salvata ? Number(salvata) : 0;
      if (y > 0) {
        // Un solo ripristino immediato: niente salti fantasma ritardati
        // mentre la nuova pagina è già visibile e utilizzabile.
        frameRipristino = requestAnimationFrame(() => { const g = guscio(); if (g) g.scrollTop = y; });
      }
    } catch (e) {}
    const fermaRipristino = () => {
      if (frameRipristino) cancelAnimationFrame(frameRipristino);
      frameRipristino = 0;
    };
    let frameSalvataggio = 0;
    const salvaScroll = () => {
      if (frameSalvataggio) return;
      frameSalvataggio = requestAnimationFrame(() => {
        frameSalvataggio = 0;
        try { const g = guscio(); sessionStorage.setItem(chiave, String(g ? g.scrollTop : 0)); } catch (e) {}
      });
    };
    const salvaSubito = () => { try { const g = guscio(); sessionStorage.setItem(chiave, String(g ? g.scrollTop : 0)); } catch (e) {} };
    window.addEventListener('scroll', salvaScroll, { passive: true, capture: true });
    window.addEventListener('touchmove', fermaRipristino, { passive: true });
    window.addEventListener('wheel', fermaRipristino, { passive: true });
    window.addEventListener('beforeunload', salvaSubito);
    return () => {
      fermaRipristino();
      if (frameSalvataggio) cancelAnimationFrame(frameSalvataggio);
      window.removeEventListener('scroll', salvaScroll, { capture: true });
      window.removeEventListener('touchmove', fermaRipristino);
      window.removeEventListener('wheel', fermaRipristino);
      window.removeEventListener('beforeunload', salvaSubito);
    };
  }, [pathname]);

  // Rotella indietro dal bordo sinistro: tirando verso destra
  // compare la rotella bianca stile refresh e cresce con
  // resistenza maggiore del refresh. Come la rotella refresh,
  // finché il dito resta sul telefono non torna indietro, anche
  // oltre soglia: solo rilasciando il dito oltre soglia esegue
  // semplicemente il tasto Indietro già presente nella
  // schermata (marcato data-indietro="1", il più in alto se un
  // overlay ne copre un altro). Rientrando sotto soglia prima
  // del rilascio il comando si annulla, la rotella rientra e la
  // pagina resta ferma: nessuna sovrapposizione, nessuna pila.
  // Senza tasto Indietro (HOME, login, pannello coach) e dal
  // bordo destro resta solo il blocco del gesto nativo del
  // telefono, catturato al primo movimento orizzontale dal
  // bordo prima che trascini la schermata precedente. Restano
  // liberi tap, verticale, pull-refresh e ogni swipe interno
  // che può davvero scorrere in quel verso; mai rotella da
  // campi, rotelle peso/timer, zone data-no-pull-refresh
  // (swipe alimenti compreso), pop-up sul posto o centrali, e
  // mai navigazione sotto un pop-up centrale.
  useEffect(() => {
    let inizio = null;
    const contenitoreOrizzontale = (el) => {
      let nodo = el;
      while (nodo && nodo !== document.body) {
        if (nodo.scrollWidth > nodo.clientWidth + 1) {
          const stile = window.getComputedStyle(nodo);
          if (stile.overflowX === 'auto' || stile.overflowX === 'scroll') return nodo;
        }
        nodo = nodo.parentElement;
      }
      return null;
    };
    const internoPossibile = (dx) => {
      const c = inizio && inizio.contenitore;
      return !!c && (dx > 0 ? c.scrollLeft > 0 : c.scrollLeft < c.scrollWidth - c.clientWidth - 1);
    };
    const popupCentraleAperto = () => !!document.querySelector('[data-popup-centrale="1"], .popup-centrale');
    const tastoIndietro = () => {
      if (popupCentraleAperto()) return null;
      const candidati = [...document.querySelectorAll('[data-indietro="1"]')]
        .filter((el) => !el.disabled && el.getClientRects().length > 0 && window.getComputedStyle(el).visibility !== 'hidden');
      return candidati[candidati.length - 1] || null;
    };
    const nascondiRotella = (ritardo) => {
      if (timerRotella.current) clearTimeout(timerRotella.current);
      timerRotella.current = setTimeout(() => setRotella(null), ritardo);
    };
    const rientraRotella = () => {
      setRotella((r) => (r ? { ...r, progresso: 0, avanzamento: 0, rilascio: true } : r));
      nascondiRotella(280);
    };
    const partenza = (e) => {
      if (e.touches.length !== 1) { inizio = null; rientraRotella(); return; }
      const t = e.touches[0];
      const bordo = bordoSwipePagina(t.clientX, window.innerWidth);
      if (!bordo) { inizio = null; return; }
      // Sulla striscia bordo il bersaglio vero è sotto di lei:
      // tap e scroll verticale devono arrivare a lui come prima.
      const suStriscia = !!(e.target.dataset && e.target.dataset.bordoSwipe);
      let reale = e.target;
      if (suStriscia) {
        e.target.style.pointerEvents = 'none';
        reale = document.elementFromPoint(t.clientX, t.clientY) || e.target;
        e.target.style.pointerEvents = '';
      }
      const escluso = reale.closest && reale.closest('input, textarea, [data-rotella-peso], [data-rotella-timer], [data-no-pull-refresh], [data-popup-sul-posto], [data-popup-centrale="1"], .popup-centrale');
      const campo = reale.closest && reale.closest('input, textarea');
      // Slide INFO a tutto schermo: swipe laterale approvato,
      // libero anche partendo dall'estremo bordo. Niente blocco
      // touchstart né rotella qui dentro (cronologia singola:
      // nessuna schermata precedente da trascinare); Indietro
      // resta il tasto < del visualizzatore.
      const slideInfo = !!(reale.closest && reale.closest('[data-slide-info="1"]'));
      // Errore eliminato: touchstart passivo + blocco solo al
      // touchmove = iOS aveva già preso lo swipe pagina (foto
      // MENÙ sopra HOME). Nella zona del gesto nativo il
      // touchstart si ferma subito, listener non passivo,
      // anche fuori dalla striscia (15-20px). Campi liberi.
      const bloccoNativo = !campo && !slideInfo && daFermareTouchStartBordo(t.clientX, window.innerWidth);
      if (bloccoNativo) e.preventDefault();
      let verticale = document.scrollingElement || document.documentElement;
      for (let nodo = reale; nodo && nodo !== document.body; nodo = nodo.parentElement) {
        if (nodo.scrollHeight > nodo.clientHeight + 1 && ['auto', 'scroll'].includes(window.getComputedStyle(nodo).overflowY)) { verticale = nodo; break; }
      }
      inizio = {
        x: t.clientX, y: t.clientY, bordo, suStriscia, bloccoNativo, slideInfo, reale, verticale,
        ultimoY: t.clientY, tempo: Date.now(),
        contenitore: contenitoreOrizzontale(reale),
        bersaglio: bordo === 'sinistro' && !escluso ? tastoIndietro() : null,
        deciso: null,
        dx: 0,
        dy: 0,
      };
    };
    const muovi = (e) => {
      if (!inizio || e.touches.length !== 1 || inizio.slideInfo) return;
      const t = e.touches[0];
      const dx = t.clientX - inizio.x;
      const dy = t.clientY - inizio.y;
      // Scroll verticale partito sulla striscia bordo: lo
      // inoltriamo al contenitore sotto, pagina come prima.
      if (inizio.suStriscia && inizio.deciso !== 'rotella' && Math.abs(dy) > Math.abs(dx) && Math.abs(dy) > 2) {
        inizio.deciso = 'libero';
        e.preventDefault();
        inizio.verticale.scrollTop -= t.clientY - inizio.ultimoY;
        inizio.ultimoY = t.clientY;
        return;
      }
      inizio.ultimoY = t.clientY;
      if (!inizio.bloccoNativo && inizio.deciso !== 'rotella' && internoPossibile(dx)) return;
      if (inizio.bordo === 'sinistro' && inizio.bersaglio) {
        if (!inizio.deciso) {
          // Aggancio immediato al primo movimento orizzontale
          // oltre 2px: il blocco in cattura deve precedere il
          // gesto nativo del telefono, altrimenti lo swipe
          // pagina trascina la schermata precedente prima che
          // la rotella compaia. Solo la rotella torna indietro.
          inizio.deciso = decisioneRotellaIndietro(dx, dy);
          if (inizio.deciso === 'libero') return;
        }
        if (inizio.deciso === 'rotella') {
          e.preventDefault();
          e.stopPropagation();
          if (popupCentraleAperto()) { inizio = null; rientraRotella(); return; }
          inizio.dx = dx;
          inizio.dy = dy;
          const progresso = progressoRotellaIndietro(dx, dy);
          setRotella({ progresso, avanzamento: avanzamentoRotellaIndietro(dx), y: inizio.y, rilascio: false });
          // Nessuna attivazione durante il tiro: come il refresh,
          // il comando parte solo quando il dito viene rilasciato.
          return;
        }
      }
      if (daBloccareSwipeBordo({ inizioX: inizio.x, inizioY: inizio.y, x: t.clientX, y: t.clientY, larghezza: window.innerWidth, scorrimentoInternoPossibile: internoPossibile(dx) })) {
        e.preventDefault();
        e.stopPropagation();
      }
    };
    const fine = (e) => {
      if (inizio && inizio.deciso === 'rotella') {
        const t = e.changedTouches && e.changedTouches[0];
        const dx = t ? t.clientX - inizio.x : inizio.dx;
        const dy = t ? t.clientY - inizio.y : inizio.dy;
        const bersaglio = inizio.bersaglio;
        inizio = null;
        if (deveTornareIndietroAlRilascio(dx, dy, true) && !popupCentraleAperto()) {
          nascondiRotella(200);
          bersaglio.click();
        } else {
          rientraRotella();
        }
        return;
      }
      // Tap sulla striscia/zona bordo: click/focus al tasto
      // sotto (il touchstart fermato ha impedito il click nativo).
      if (inizio && (inizio.suStriscia || inizio.bloccoNativo) && inizio.deciso !== 'rotella') {
        const t = e.changedTouches && e.changedTouches[0];
        if (t && Math.hypot(t.clientX - inizio.x, t.clientY - inizio.y) < 10 && Date.now() - inizio.tempo < 500) {
          const sotto = inizio.reale.closest && inizio.reale.closest('button, a[href], input, textarea, [role="button"]');
          if (sotto) { if (sotto.matches('input, textarea')) sotto.focus(); else sotto.click(); }
        }
      }
      inizio = null;
    };
    const annulla = () => {
      if (inizio && inizio.deciso === 'rotella') rientraRotella();
      inizio = null;
    };
    document.addEventListener('touchstart', partenza, { passive: false, capture: true });
    document.addEventListener('touchmove', muovi, { passive: false, capture: true });
    document.addEventListener('touchend', fine, { passive: true, capture: true });
    document.addEventListener('touchcancel', annulla, { passive: true, capture: true });
    return () => {
      document.removeEventListener('touchstart', partenza, true);
      document.removeEventListener('touchmove', muovi, true);
      document.removeEventListener('touchend', fine, true);
      document.removeEventListener('touchcancel', annulla, true);
      if (timerRotella.current) clearTimeout(timerRotella.current);
    };
  }, []);

  useEffect(() => {
    // Tasti il cui click stiamo rigiocando subito dopo l'avvio del
    // bounce: il secondo
    // passaggio deve arrivare al gestore vero senza rimbalzare ancora.
    const inRigloco = new WeakSet();
    const timer = new Set();
    const gestisci = (e) => {
      if (e.defaultPrevented) return;
      const el = e.target.closest && e.target.closest('button, a[href]');
      if (!el || el.disabled || el.getAttribute('aria-disabled') === 'true') return;
      if (inRigloco.has(el)) return;
      const linkIniziale = el.closest('a[href]');
      const hrefIniziale = linkIniziale ? linkIniziale.getAttribute('href') : null;
      const interno = hrefIniziale && hrefIniziale.startsWith('/') && !hrefIniziale.startsWith('//')
        && e.button === 0 && !e.metaKey && !e.ctrlKey && !e.shiftKey && !e.altKey
        && linkIniziale.target !== '_blank' && !linkIniziale.hasAttribute('download');
      if (el.dataset.bounce === '0' && !interno) return;
      const testo = (el.textContent || '').trim().toLowerCase().replace(/\s+/g, ' ');
      const aria = (el.getAttribute('aria-label') || '').toLowerCase();
      const titolo = (el.getAttribute('title') || '').toLowerCase();
      const match = el.dataset.bounce === '1' || TESTI.some((t) => testo === t || testo.startsWith(t)) || aria.includes('invia feedback') || titolo.includes('ricarica');
      if (!match && !interno) return;
      if (match && el.dataset.bounce !== '0') { el.classList.remove('tasto-bounce'); void el.offsetWidth; el.classList.add('tasto-bounce'); }
      const link = el.closest('a[href]');
      const href = link ? link.getAttribute('href') : null;
      const nativo = e.metaKey || e.ctrlKey || e.shiftKey || e.altKey || e.button !== 0
        || (link && (link.target === '_blank' || link.hasAttribute('download')))
        || (href && (/^(https?:)?\/\//.test(href) || href.startsWith('#') || href.startsWith('mailto:') || href.startsWith('tel:')));
      if (nativo) {
        const t = setTimeout(() => { el.classList.remove('tasto-bounce'); timer.delete(t); }, MOVIMENTO_TOCCO_MS);
        timer.add(t);
        return;
      }
      e.preventDefault(); e.stopPropagation();
      // Cambio istantaneo: il bounce parte al tocco, ma non trattiene
      // la pagina precedente sullo schermo né ritarda l'azione.
      if (href && href.startsWith('/')) routerRef.current.replace(href);
      else {
        inRigloco.add(el);
        el.click();
        inRigloco.delete(el);
        const t = setTimeout(() => { el.classList.remove('tasto-bounce'); timer.delete(t); }, MOVIMENTO_TOCCO_MS);
        timer.add(t);
      }
    };
    document.addEventListener('click', gestisci, true);
    return () => {
      document.removeEventListener('click', gestisci, true);
      timer.forEach(clearTimeout);
    };
  }, []);
  const diametro = rotella ? diametroRotellaIndietro(rotella.progresso) : 0;
  const scattata = !!rotella && rotella.progresso >= 1;
  // Strisce bordo invisibili touch-action:none: il dito
  // all'estremo bordo tocca l'app, non il gesto nativo iOS che
  // trascina la pagina precedente; gli eventi arrivano al
  // gestore unico qui sopra e solo la rotella torna indietro.
  const striscia = (lato) => ({ position: 'fixed', [lato]: 0, top: 0, bottom: 0, width: 14, zIndex: 199, touchAction: 'none', background: 'transparent' });
  return (<>
    <div aria-hidden="true" data-bordo-swipe="sinistro" style={striscia('left')} />
    <div aria-hidden="true" data-bordo-swipe="destro" style={striscia('right')} />
    {rotella && <div aria-hidden="true" style={{ position: 'fixed', left: 0, top: rotella.y, zIndex: 210, pointerEvents: 'none', transform: `translate(${rotella.avanzamento - diametro / 2}px, -50%)`, transition: rotella.rilascio ? 'transform var(--movimento-ritorno) ease' : undefined }}>
      <div style={{ width: diametro, height: diametro, borderRadius: '50%', background: '#fff', border: scattata ? '2px solid #4d0000' : '1px solid #D8D8D8', boxShadow: '0 2px 8px rgba(0,0,0,.25)', display: 'flex', alignItems: 'center', justifyContent: 'center', color: '#4d0000', boxSizing: 'border-box', transition: rotella.rilascio ? 'width var(--movimento-ritorno) ease, height var(--movimento-ritorno) ease' : undefined }}>
        <svg width={diametro * 0.55} height={diametro * 0.55} viewBox="0 0 36 36" fill="none" aria-hidden="true">
          <path d="M21 7 L10 18 L21 29" stroke="#4d0000" strokeWidth="4" strokeLinecap="round" strokeLinejoin="round" />
          <path d="M11 18 H29" stroke="#4d0000" strokeWidth="4" strokeLinecap="round" />
        </svg>
      </div>
    </div>}
  </>);
}
