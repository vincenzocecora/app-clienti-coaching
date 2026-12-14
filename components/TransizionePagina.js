'use client';
import { useEffect } from 'react';
export default function TransizionePagina() {
  useEffect(() => {
    const gestisci = (e) => {
      const el = e.target.closest && e.target.closest('button, a.btn, a[href]');
      if (!el) return;
      const stile = window.getComputedStyle(el);
      const sfondo = `${stile.backgroundColor} ${stile.backgroundImage}`;
      const bordeaux = sfondo.includes('77, 0, 0') || sfondo.includes('58, 0, 0') || sfondo.includes('#4d0000');
      if (bordeaux) {
        el.classList.add('tasto-invertito');
        setTimeout(() => el.classList.remove('tasto-invertito'), 900);
      }
      const link = el.closest('a[href]');
      if (link && bordeaux) {
        const href = link.getAttribute('href');
        if (!href || href.startsWith('#') || href.startsWith('http') || href.startsWith('mailto:') || href.startsWith('tel:')) return;
        e.preventDefault();
        setTimeout(() => { window.location.href = href; }, 650);
      }
    };
    document.addEventListener('click', gestisci, true);
    return () => document.removeEventListener('click', gestisci, true);
  }, []);
  return null;
}
