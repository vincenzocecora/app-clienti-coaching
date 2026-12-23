'use client';
import { useEffect, useRef } from 'react';
import { usePathname, useRouter } from 'next/navigation';

// Unico gestore bounce dell'app: stessa classe .tasto-bounce e stessa
// durata per ogni tasto, senza ritardare azione o cambio pagina.
// Entrano nel bounce
// i tasti con data-bounce="1" e quelli con le diciture approvate qui
// sotto; data-bounce="0" esclude un tasto che ha già il suo bounce
// locale, così l'effetto non si ripete.
// Il blocco è per singolo tasto (niente lucchetto globale): un secondo
// tasto toccato durante il bounce del primo non viene ingoiato.
// I link interni navigano con il router Next (niente ricaricamento
// completo della pagina); link esterni, nuova scheda, download,
// tasti modificatori e ancore restano nativi, col solo bounce visivo.
// Solo diciture di tasti senza data-bounce="1": Apri, Dati/Macro &
// Integrazione/Allenamento e GENERATORE MACRO/CALCOLATRICE
// MACRO/DIARIO/CONSIGLI E DATABASE entrano già dal data-bounce.
const TESTI = ['torna ad home','andamento peso','invia peso','genera giornata','chi sono','panoramica app','esci','info','report generale','database alimenti','torna ad oggi'];

export default function TransizionePagina() {
  const pathname = usePathname();
  const router = useRouter();
  const routerRef = useRef(router);
  routerRef.current = router;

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
      if (el.dataset.bounce === '0') return;
      const testo = (el.textContent || '').trim().toLowerCase().replace(/\s+/g, ' ');
      const aria = (el.getAttribute('aria-label') || '').toLowerCase();
      const titolo = (el.getAttribute('title') || '').toLowerCase();
      const match = el.dataset.bounce === '1' || TESTI.some((t) => testo === t || testo.startsWith(t)) || aria.includes('invia feedback') || titolo.includes('ricarica');
      if (!match) return;
      el.classList.remove('tasto-bounce'); void el.offsetWidth; el.classList.add('tasto-bounce');
      const link = el.closest('a[href]');
      const href = link ? link.getAttribute('href') : null;
      const nativo = e.metaKey || e.ctrlKey || e.shiftKey || e.altKey || e.button !== 0
        || (link && (link.target === '_blank' || link.hasAttribute('download')))
        || (href && (/^(https?:)?\/\//.test(href) || href.startsWith('#') || href.startsWith('mailto:') || href.startsWith('tel:')));
      if (nativo) {
        const t = setTimeout(() => { el.classList.remove('tasto-bounce'); timer.delete(t); }, 350);
        timer.add(t);
        return;
      }
      e.preventDefault(); e.stopPropagation();
      // Cambio istantaneo: il bounce parte al tocco, ma non trattiene
      // la pagina precedente sullo schermo né ritarda l'azione.
      if (href && href.startsWith('/')) routerRef.current.push(href);
      else {
        inRigloco.add(el);
        el.click();
        inRigloco.delete(el);
        const t = setTimeout(() => { el.classList.remove('tasto-bounce'); timer.delete(t); }, 350);
        timer.add(t);
      }
    };
    document.addEventListener('click', gestisci, true);
    return () => {
      document.removeEventListener('click', gestisci, true);
      timer.forEach(clearTimeout);
    };
  }, []);
  return null;
}
