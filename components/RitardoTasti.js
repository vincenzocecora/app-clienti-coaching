'use client';
import { useEffect } from 'react';
export default function RitardoTasti() {
  useEffect(() => {
    const gestisci = (e) => {
      const link = e.target.closest && e.target.closest('a[href]');
      if (!link) return;
      const href = link.getAttribute('href');
      if (!href || href.startsWith('#') || href.startsWith('http') || href.startsWith('mailto:') || href.startsWith('tel:')) return;
      e.preventDefault();
      link.classList.add('tasto-premuto');
      setTimeout(() => { window.location.href = href; }, 700);
    };
    document.addEventListener('click', gestisci, true);
    return () => document.removeEventListener('click', gestisci, true);
  }, []);
  return null;
}
