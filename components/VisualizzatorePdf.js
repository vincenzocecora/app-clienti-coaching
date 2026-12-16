'use client';
import Link from 'next/link';
import { useRef, useState } from 'react';
import Contatti from './Contatti';
export default function VisualizzatorePdf({ titolo, cartella, pagine }) {
  const [pagina, setPagina] = useState(1);
  const ref = useRef(null);
  function scorri() {
    const el = ref.current;
    if (!el) return;
    setPagina(Math.min(pagine, Math.max(1, Math.round(el.scrollLeft / el.clientWidth) + 1)));
  }
  return (
    <div style={{ position: 'fixed', inset: 0, top: 103, background: '#4d0000', zIndex: 40, display: 'flex', flexDirection: 'column' }}>
      <div style={{ height: 56, flex: '0 0 56px', display: 'flex', alignItems: 'center', justifyContent: 'center', color: '#fff', fontWeight: 800, position: 'relative' }}>
        <Link href="/info" style={{ position: 'absolute', left: 12, top: 9, height: 38, display: 'flex', alignItems: 'center', justifyContent: 'center', background: 'transparent', color: '#fff', border: '2px solid #fff', borderRadius: 8, width: 38, padding: 0, fontSize: 15, fontWeight: 800, textDecoration: 'none' }}>&lt;</Link>
        {titolo}
      </div>
      <div ref={ref} onScroll={scorri} style={{ flex: 1, display: 'flex', overflowX: 'auto', overflowY: 'hidden', scrollSnapType: 'x mandatory', WebkitOverflowScrolling: 'touch' }}>
        {Array.from({ length: pagine }, (_, i) => (
          <div key={i} style={{ flex: '0 0 100%', scrollSnapAlign: 'start', display: 'flex', alignItems: 'center', justifyContent: 'center', padding: '0 8px', boxSizing: 'border-box' }}>
            <img src={`/info-immagini/${cartella}/pagina-${i + 1}.jpg`} alt={`${titolo} pagina ${i + 1}`} style={{ maxWidth: '100%', maxHeight: '100%', objectFit: 'contain', display: 'block' }} />
          </div>
        ))}
      </div>
      <div style={{ flex: '0 0 auto', color: '#fff', textAlign: 'center', fontWeight: 800, padding: '6px 0 2px' }}>← scorri laterale →&nbsp;&nbsp;{pagina} / {pagine}</div>
      <div style={{ flex: '0 0 auto', padding: '2px 0 8px' }}><Contatti chiaro centro /></div>
    </div>
  );
}
