'use client';
import { useEffect } from 'react';
export default function RitardoTasti() {
  useEffect(() => {
    const gestisci = (e) => {
      const tasto = e.target.closest && e.target.closest('button, a.btn, a[href]');
      if (tasto) {
        tasto.classList.remove('tasto-animato');
        void tasto.offsetWidth;
        tasto.classList.add('tasto-animato');
        setTimeout(() => tasto.classList.remove('tasto-animato'), 850);
      }
      const link = e.target.closest && e.target.closest('a[href]');
      if (!link) return;
      const href = link.getAttribute('href');
      if (!href || href.startsWith('#') || href.startsWith('http') || href.startsWith('mailto:') || href.startsWith('tel:')) return;
      e.preventDefault();
      setTimeout(() => { window.location.href = href; }, 700);
    };
    document.addEventListener('click', gestisci, true);
    return () => document.removeEventListener('click', gestisci, true);
  }, []);
  return null;
}
