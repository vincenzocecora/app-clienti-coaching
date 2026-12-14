'use client';
import { useEffect } from 'react';
import { usePathname } from 'next/navigation';
export default function TransizionePagina() {
  const pathname = usePathname();
  useEffect(() => {
    const main = document.querySelector('main');
    if (!main || document.querySelector('.pagina-login')) return;
    let direzione = 'avanti';
    try { direzione = sessionStorage.getItem('direzione-pagina') || 'avanti'; sessionStorage.removeItem('direzione-pagina'); } catch (e) {}
    main.classList.remove('zoom-apri', 'zoom-chiudi');
    void main.offsetWidth;
    main.classList.add(direzione === 'indietro' ? 'zoom-chiudi' : 'zoom-apri');
    const t = setTimeout(() => main.classList.remove('zoom-apri', 'zoom-chiudi'), 750);
    return () => clearTimeout(t);
  }, [pathname]);
  useEffect(() => {
    const gestisci = (e) => {
      const el = e.target.closest && e.target.closest('a[href], button');
      if (!el) return;
      const testo = (el.textContent || '').trim().toLowerCase();
      const indietro = testo.includes('indietro') || testo.includes('torna');
      const link = el.closest('a[href]');
      if (indietro) {
        e.preventDefault(); e.stopPropagation();
        const main = document.querySelector('main');
        if (main) { main.classList.remove('zoom-apri'); void main.offsetWidth; main.classList.add('zoom-chiudi'); }
        try { sessionStorage.setItem('direzione-pagina', 'indietro'); } catch (err) {}
        const href = link ? link.getAttribute('href') : null;
        setTimeout(() => { if (href && !href.startsWith('#')) window.location.href = href; else window.history.back(); }, 700);
      } else if (link) {
        const href = link.getAttribute('href');
        if (!href || href.startsWith('#') || href.startsWith('http') || href.startsWith('mailto:') || href.startsWith('tel:')) return;
        try { sessionStorage.setItem('direzione-pagina', 'avanti'); } catch (err) {}
      }
    };
    document.addEventListener('click', gestisci, true);
    return () => document.removeEventListener('click', gestisci, true);
  }, []);
  return null;
}
