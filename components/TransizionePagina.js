'use client';
import { useEffect } from 'react';
const TESTI = ['apri la scheda','torna al menù','torna al menu','torna ad home','consigli & elenchi','consigli&elenchi','dati','macro & integrazione','macro&integrazione','allenamento','andamento peso','invia peso','generatore alimentare','generatorealimentare','consiglielenchi','consigli elenchi','genera giornata','calcolatrice macro','calcolatricemacro','chi sono','panoramica app','esci','info','report generale','database alimenti','torna ai macro','torna ad oggi'];
export default function TransizionePagina() {
  useEffect(() => {
    const chiave = 'posizione-scroll:' + window.location.pathname + window.location.search;
    try {
      const salvata = sessionStorage.getItem(chiave);
      if (salvata) {
        const y = Number(salvata);
        [100, 400, 900, 1600].forEach((ms) => setTimeout(() => window.scrollTo(0, y), ms));
      }
    } catch (e) {}
    const salvaScroll = () => { try { sessionStorage.setItem(chiave, String(window.scrollY)); } catch (e) {} };
    window.addEventListener('scroll', salvaScroll, { passive: true });
    window.addEventListener('beforeunload', salvaScroll);
    return () => { window.removeEventListener('scroll', salvaScroll); window.removeEventListener('beforeunload', salvaScroll); };
  }, []);
  useEffect(() => {
    let inCorso = false;
    const gestisci = (e) => {
      if (inCorso) return;
      const el = e.target.closest && e.target.closest('button, a[href]');
      if (!el || el.disabled) return;
      const testo = (el.textContent || '').trim().toLowerCase().replace(/\s+/g, ' ');
      const aria = (el.getAttribute('aria-label') || '').toLowerCase();
      const titolo = (el.getAttribute('title') || '').toLowerCase();
      const match = el.dataset.bounce === '1' || TESTI.some((t) => testo === t || testo.startsWith(t)) || aria.includes('invia feedback') || titolo.includes('ricarica');
      if (!match) return;
      e.preventDefault(); e.stopPropagation();
      inCorso = true;
      el.classList.remove('tasto-bounce'); void el.offsetWidth; el.classList.add('tasto-bounce');
      const link = el.closest('a[href]');
      const href = link ? link.getAttribute('href') : null;
      setTimeout(() => {
        el.classList.remove('tasto-bounce');
        if (href && !href.startsWith('#') && !href.startsWith('http')) window.location.href = href;
        else el.click();
        inCorso = false;
      }, 320);
    };
    document.addEventListener('click', gestisci, true);
    return () => document.removeEventListener('click', gestisci, true);
  }, []);
  return null;
}
