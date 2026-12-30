'use client';
import { useEffect, useRef, useState } from 'react';
import { usePathname, useRouter } from 'next/navigation';
import { MOVIMENTO_TOCCO_MS } from '../lib/movimenti';
import { avanzamentoRotellaIndietro, bordoSwipePagina, daBloccareSwipeBordo, daFermareTouchStartBordo, decisioneRotellaIndietro, diametroRotellaIndietro, progressoRotellaIndietro, deveTornareIndietroAlRilascio } from '../lib/swipe-bordo-pagina';

// Unico gestore bounce dell'app: stessa classe .tasto-bounce e stessa
// durata per ogni tasto. Il bounce parte al tocco (pointerdown) e
// finisce per intero prima di azione o cambio pagina: solo a
// bounce finito parte il click/navigazione, così il tasto non viene
// smontato a metà effetto e l'apertura (GENERATORE MACRO compreso)
// non lampeggia tagliando il bounce. Il click resta solo fallback
// (tastiera) e non lo riavvia. Tasti senza bounce: immediati.
// Eccezione unica: se il tocco nasce su un testo scorrevole in
// overflow dentro il tasto (didascalie HOME), il bounce aspetta il
// rilascio: trascinando il testo scorre solo il testo, senza bounce
// né click; premendo il tasto senza trascinare, il bounce parte al
// rilascio e l'azione segue a bounce finito, come per gli altri.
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
// Integrazione/Allenamento, GENERATORE MACRO/CONSIGLI E
// DATABASE e Andamento peso HOME entrano già dal data-bounce.
const TESTI = ['torna ad home','invia peso','chi sono','panoramica app','esci','info','report generale','database alimenti','torna ad oggi'];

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
    const chiave = 'posizione-scroll:' + window.location.pathname + window.location.search;
    let frameRipristino = 0;
    try {
      const salvata = sessionStorage.getItem(chiave);
      const y = salvata ? Number(salvata) : 0;
      if (y > 0) {
        // Un solo ripristino immediato: niente salti fantasma ritardati
        // mentre la nuova pagina è già visibile e utilizzabile.
        frameRipristino = requestAnimationFrame(() => window.scrollTo(0, y));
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
        try { sessionStorage.setItem(chiave, String(window.scrollY)); } catch (e) {}
      });
    };
    const salvaSubito = () => { try { sessionStorage.setItem(chiave, String(window.scrollY)); } catch (e) {} };
    window.addEventListener('scroll', salvaScroll, { passive: true });
    window.addEventListener('touchmove', fermaRipristino, { passive: true });
    window.addEventListener('wheel', fermaRipristino, { passive: true });
    window.addEventListener('beforeunload', salvaSubito);
    return () => {
      fermaRipristino();
      if (frameSalvataggio) cancelAnimationFrame(frameSalvataggio);
      window.removeEventListener('scroll', salvaScroll);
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
        const sotto = inizio.reale.closest && inizio.reale.closest('button, a[href], input, textarea, [role="button"]');
        // Pillola Elimina swipe alimento sul bordo destro: tap
        // inoltrato anche se lento o con lieve rotolamento dito,
        // altrimenti il tocco si perdeva sulla striscia invisibile.
        const eliminaSwipe = !!(sotto && sotto.getAttribute && (sotto.getAttribute('aria-label') || '').startsWith('Elimina '));
        if (t && Math.hypot(t.clientX - inizio.x, t.clientY - inizio.y) < (eliminaSwipe ? 16 : 10)
          && (eliminaSwipe || Date.now() - inizio.tempo < 500)) {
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
    // bounce: il secondo passaggio deve arrivare al gestore vero
    // senza rimbalzare ancora.
    const inRigloco = new WeakSet();
    const inAttesaBounce = new WeakSet();
    const bounceAttivi = new WeakMap();
    const ultimoAvvio = new WeakMap();
    const clicDaSopprimereFino = new WeakMap();
    const timer = new Set();
    let pressione = null;
    const elementoTasto = (e) => {
      // Sulle strisce bordo invisibili il tasto vero è sotto di loro.
      let bersaglio = e.target;
      if (bersaglio.dataset && bersaglio.dataset.bordoSwipe) {
        bersaglio.style.pointerEvents = 'none';
        bersaglio = document.elementFromPoint(e.clientX, e.clientY) || bersaglio;
        e.target.style.pointerEvents = '';
      }
      const el = bersaglio.closest && bersaglio.closest('button, a[href]');
      if (!el || el.disabled || el.getAttribute('aria-disabled') === 'true') return null;
      return el;
    };
    const haBounce = (el) => {
      if (el.dataset.bounce === '0') return false;
      const testo = (el.textContent || '').trim().toLowerCase().replace(/\s+/g, ' ');
      const aria = (el.getAttribute('aria-label') || '').toLowerCase();
      const titolo = (el.getAttribute('title') || '').toLowerCase();
      return el.dataset.bounce === '1' || TESTI.some((t) => testo === t || testo.startsWith(t)) || aria.includes('invia feedback') || titolo.includes('ricarica');
    };
    const fermaBounce = (el) => {
      const t = bounceAttivi.get(el);
      if (t) { clearTimeout(t); timer.delete(t); bounceAttivi.delete(el); }
      el.classList.remove('tasto-bounce');
    };
    const avviaBounce = (el, daTocco) => {
      // Il click dopo il tocco non riavvia: il bounce è già partito
      // sotto il dito e deve completarsi una volta sola.
      if (!daTocco && Date.now() - (ultimoAvvio.get(el) || 0) < MOVIMENTO_TOCCO_MS * 2) return;
      fermaBounce(el);
      ultimoAvvio.set(el, Date.now());
      void el.offsetWidth;
      el.classList.add('tasto-bounce');
      const t = setTimeout(() => { el.classList.remove('tasto-bounce'); bounceAttivi.delete(el); timer.delete(t); }, MOVIMENTO_TOCCO_MS);
      bounceAttivi.set(el, t);
      timer.add(t);
    };
    const tocco = (e) => {
      if (!e.isPrimary || e.button !== 0) return;
      const el = elementoTasto(e);
      if (!el || !haBounce(el)) return;
      // Tocco nato sul testo scorrevole del tasto: niente bounce
      // subito, si decide al rilascio (vedi commento in testa).
      const testoScorrevole = e.target.closest && e.target.closest('[data-testo-scorrevole="1"]');
      const attesaTesto = !!testoScorrevole && testoScorrevole.closest('button, a[href]') === el;
      pressione = { id: e.pointerId, x: e.clientX, y: e.clientY, el, attesaTesto, trascinato: false };
      if (!attesaTesto) avviaBounce(el, true);
    };
    const muoviPressione = (e) => {
      if (!pressione || e.pointerId !== pressione.id) return;
      const distanza = Math.hypot(e.clientX - pressione.x, e.clientY - pressione.y);
      if (pressione.attesaTesto) {
        // Oltre 4px è trascinamento del testo (stessa soglia di
        // TestoScorrevole): scorre solo il testo, niente bounce.
        if (distanza > 4) pressione.trascinato = true;
        return;
      }
      // Scorrimento partito dal tasto: non è un tocco, niente bounce.
      if (distanza > 12) {
        fermaBounce(pressione.el);
        pressione = null;
      }
    };
    const finePressione = (e) => {
      if (!pressione || e.pointerId !== pressione.id) return;
      if (e.type === 'pointercancel') {
        if (!pressione.attesaTesto) fermaBounce(pressione.el);
      } else if (pressione.attesaTesto) {
        if (pressione.trascinato) {
          // Il click che segue il trascinamento non deve né
          // rimbalzare né attivare il tasto, anche se il dito è
          // tornato vicino al punto di partenza.
          clicDaSopprimereFino.set(pressione.el, Date.now() + 350);
        } else {
          // Semplice pressione del tasto: bounce ora, azione a
          // bounce finito tramite il click che segue.
          avviaBounce(pressione.el, true);
        }
      }
      pressione = null;
    };
    const gestisci = (e) => {
      if (e.defaultPrevented) return;
      const el = elementoTasto(e);
      if (!el || inRigloco.has(el)) return;
      if (Date.now() < (clicDaSopprimereFino.get(el) || 0)) {
        clicDaSopprimereFino.delete(el);
        e.preventDefault(); e.stopPropagation();
        return;
      }
      const linkIniziale = el.closest('a[href]');
      const hrefIniziale = linkIniziale ? linkIniziale.getAttribute('href') : null;
      const interno = hrefIniziale && hrefIniziale.startsWith('/') && !hrefIniziale.startsWith('//')
        && e.button === 0 && !e.metaKey && !e.ctrlKey && !e.shiftKey && !e.altKey
        && linkIniziale.target !== '_blank' && !linkIniziale.hasAttribute('download');
      if (el.dataset.bounce === '0' && !interno) return;
      const match = haBounce(el);
      if (!match && !interno) return;
      if (match) avviaBounce(el, false);
      const link = el.closest('a[href]');
      const href = link ? link.getAttribute('href') : null;
      const nativo = e.metaKey || e.ctrlKey || e.shiftKey || e.altKey || e.button !== 0
        || (link && (link.target === '_blank' || link.hasAttribute('download')))
        || (href && (/^(https?:)?\/\//.test(href) || href.startsWith('#') || href.startsWith('mailto:') || href.startsWith('tel:')));
      if (nativo) return;
      e.preventDefault(); e.stopPropagation();
      const esegui = () => {
        if (href && href.startsWith('/')) routerRef.current.replace(href);
        else {
          inRigloco.add(el);
          el.click();
          inRigloco.delete(el);
        }
      };
      if (!match) { esegui(); return; }
      // Bounce finito, poi pagina/azione: si aspetta solo il tempo
      // rimasto dal tocco (o l'intera durata dal click tastiera).
      // Doppio tocco durante l'attesa: una sola esecuzione.
      if (inAttesaBounce.has(el)) return;
      inAttesaBounce.add(el);
      const attesa = Math.max(0, MOVIMENTO_TOCCO_MS - (Date.now() - (ultimoAvvio.get(el) || Date.now())));
      const t = setTimeout(() => { timer.delete(t); inAttesaBounce.delete(el); esegui(); }, attesa);
      timer.add(t);
    };
    document.addEventListener('pointerdown', tocco, true);
    document.addEventListener('pointermove', muoviPressione, { passive: true, capture: true });
    document.addEventListener('pointerup', finePressione, true);
    document.addEventListener('pointercancel', finePressione, true);
    document.addEventListener('click', gestisci, true);
    return () => {
      document.removeEventListener('pointerdown', tocco, true);
      document.removeEventListener('pointermove', muoviPressione, true);
      document.removeEventListener('pointerup', finePressione, true);
      document.removeEventListener('pointercancel', finePressione, true);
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
