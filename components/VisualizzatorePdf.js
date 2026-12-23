'use client';
import Link from 'next/link';
import { useEffect, useRef, useState } from 'react';
import Contatti from './Contatti';
import { adattaFondoSlideGradiente } from '../lib/info-slide-fondo';
export default function VisualizzatorePdf({ titolo, cartella, pagine }) {
  const [pagina, setPagina] = useState(1);
  const [zoom, setZoom] = useState(null);
  const [scala, setScala] = useState(1.5);
  const dita = useRef(new Map());
  const pinch = useRef(null);
  const zoomRef = useRef(null);
  const puntoZoom = useRef({ x: .5, y: .5 });
  const trascina = useRef(null);
  const ref = useRef(null);
  const ultimoTocco = useRef(0);
  // Fondo+filigrana slide ricolorati sul gradiente viewer,
  // ancorati alla y reale della slide: cache per pagina,
  // processa solo pagina mostrata e adiacenti. Al resize la
  // geometria cambia: cache svuotata e slide riprocessate.
  const [slideAdattate, setSlideAdattate] = useState({});
  const [versioneGeometria, setVersioneGeometria] = useState(0);
  const inLavorazione = useRef(new Set());
  const srcPagina = (n) => `/info-immagini/${cartella}/pagina-${n}.jpg`;
  const srcMostrata = (n) => slideAdattate[srcPagina(n)] || srcPagina(n);
  useEffect(() => {
    const alResize = () => {
      setSlideAdattate((prima) => {
        Object.values(prima).forEach((url) => URL.revokeObjectURL(url));
        return {};
      });
      setVersioneGeometria((v) => v + 1);
    };
    window.addEventListener('resize', alResize);
    window.addEventListener('orientationchange', alResize);
    return () => {
      window.removeEventListener('resize', alResize);
      window.removeEventListener('orientationchange', alResize);
    };
  }, []);
  useEffect(() => {
    let annullato = false;
    const daProcessare = [zoom || pagina, pagina, pagina - 1, pagina + 1]
      .filter((n) => n >= 1 && n <= pagine)
      .map(srcPagina)
      .filter((src) => !slideAdattate[src] && !inLavorazione.current.has(src));
    if (!daProcessare.length) return undefined;
    const processa = async (src) => {
      inLavorazione.current.add(src);
      try {
        const img = new Image();
        img.src = src;
        await img.decode();
        const canvas = document.createElement('canvas');
        canvas.width = img.naturalWidth;
        canvas.height = img.naturalHeight;
        const ctx = canvas.getContext('2d', { willReadFrequently: true });
        if (!ctx) return;
        ctx.drawImage(img, 0, 0);
        const imageData = ctx.getImageData(0, 0, canvas.width, canvas.height);
        // Geometria reale: slide centrata nell'area di scorrimento
        // (padding laterale 8px), gradiente su tutto il viewer.
        const area = ref.current;
        if (!area) return;
        const rettArea = area.getBoundingClientRect();
        const scalaSlide = Math.min(
          (area.clientWidth - 16) / img.naturalWidth,
          area.clientHeight / img.naturalHeight,
        );
        const altezzaSlide = img.naturalHeight * scalaSlide;
        const geometria = {
          altezzaViewer: window.innerHeight,
          topSlide: rettArea.top + (area.clientHeight - altezzaSlide) / 2,
          altezzaSlide,
        };
        if (!adattaFondoSlideGradiente(imageData, geometria)) return;
        ctx.putImageData(imageData, 0, 0);
        const blob = await new Promise((risolvi) => canvas.toBlob(risolvi, 'image/png'));
        if (!blob || annullato) return;
        const url = URL.createObjectURL(blob);
        setSlideAdattate((prima) => (prima[src] ? prima : { ...prima, [src]: url }));
      } catch {
        // Canvas/decode falliti: resta l'immagine originale.
      } finally {
        inLavorazione.current.delete(src);
      }
    };
    // Una alla volta, fuori dal percorso di swipe/zoom.
    (async () => { for (const src of daProcessare) { if (annullato) break; await processa(src); } })();
    return () => { annullato = true; };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [pagina, zoom, cartella, pagine, versioneGeometria]);
  function doppioTocco(e, azione) { const ora = Date.now(); const r = e.currentTarget.getBoundingClientRect(); puntoZoom.current = { x: (e.clientX - r.left) / r.width, y: (e.clientY - r.top) / r.height }; if (ora - ultimoTocco.current < 350) { ultimoTocco.current = 0; azione(); } else ultimoTocco.current = ora; }
  function centraZoom() { const el = zoomRef.current; if (!el) return; el.scrollLeft = Math.max(0, puntoZoom.current.x * el.scrollWidth - el.clientWidth / 2); el.scrollTop = Math.max(0, puntoZoom.current.y * el.scrollHeight - el.clientHeight / 2); }
  function scorri() {
    const el = ref.current;
    if (!el) return;
    setPagina(Math.min(pagine, Math.max(1, Math.round(el.scrollLeft / el.clientWidth) + 1)));
  }
  return (
    <div data-no-pull-refresh="1" data-slide-info="1" style={{ position: 'fixed', inset: 0, top: 0, background: 'linear-gradient(180deg, #4d0000 0%, #330000 100%)', zIndex: 200, display: 'flex', flexDirection: 'column' }}>
      <div style={{ height: 56, flex: '0 0 56px', display: 'flex', alignItems: 'center', justifyContent: 'center', color: '#fff', fontWeight: 800, position: 'relative' }}>
        <Link href="/info" data-indietro="1" style={{ position: 'absolute', left: 12, top: 9, height: 38, display: 'flex', alignItems: 'center', justifyContent: 'center', background: 'transparent', color: '#fff', border: '1px solid #fff', borderRadius: 8, width: 38, padding: 0, fontSize: 22, fontWeight: 800, textDecoration: 'none' }}><svg width="16" height="22" viewBox="0 0 16 22" fill="none" aria-hidden="true"><path d="M13 2 L3 11 L13 20" stroke="#fff" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round"/></svg></Link>
        {titolo}
      </div>
      <div ref={ref} onScroll={scorri} className="slide-info-scorrimento" style={{ flex: 1, display: 'flex', overflowX: 'auto', overflowY: 'hidden', scrollSnapType: 'x mandatory', WebkitOverflowScrolling: 'touch', overscrollBehaviorX: 'contain', touchAction: 'pan-x pan-y' }}>
        {Array.from({ length: pagine }, (_, i) => (
          <div key={i} style={{ flex: '0 0 100%', scrollSnapAlign: 'start', display: 'flex', alignItems: 'center', justifyContent: 'center', padding: '0 8px', boxSizing: 'border-box' }}>
            <img onPointerDown={(e)=>{dita.current.set(e.pointerId,{x:e.clientX,y:e.clientY}); if(dita.current.size===2){const v=[...dita.current.values()]; pinch.current={d:Math.hypot(v[0].x-v[1].x,v[0].y-v[1].y),scala:1,mx:(v[0].x+v[1].x)/2,my:(v[0].y+v[1].y)/2,left:0,top:0,sw:window.innerWidth,sh:window.innerHeight}; puntoZoom.current={x:pinch.current.mx/window.innerWidth,y:pinch.current.my/window.innerHeight}; setScala(1.01); setZoom(i+1);}}} onPointerMove={(e)=>{if(dita.current.has(e.pointerId))dita.current.set(e.pointerId,{x:e.clientX,y:e.clientY});}} onPointerUp={(e)=>dita.current.delete(e.pointerId)} onPointerCancel={(e)=>dita.current.delete(e.pointerId)} onClick={(e) => doppioTocco(e, () => { setScala(1.5); setZoom(i + 1); })} src={srcMostrata(i + 1)} alt={`${titolo} pagina ${i + 1}`} style={{ maxWidth: '100%', maxHeight: '100%', objectFit: 'contain', display: 'block', touchAction: 'pan-x' }} />
          </div>
        ))}
      </div>
      <div style={{ flex: '0 0 auto', color: '#fff', textAlign: 'center', fontWeight: 800, padding: '6px 0 2px' }}>← scorri laterale · doppio tocco zoom →&nbsp;&nbsp;{pagina} / {pagine}</div>
      <div style={{ flex: '0 0 auto', padding: '2px 0 8px' }}><Contatti chiaro centro /></div>
      {zoom && (
        <div ref={zoomRef} onPointerDown={(e) => { dita.current.set(e.pointerId,{x:e.clientX,y:e.clientY}); if(dita.current.size===2){const v=[...dita.current.values()]; const mx=(v[0].x+v[1].x)/2,my=(v[0].y+v[1].y)/2; pinch.current={d:Math.hypot(v[0].x-v[1].x,v[0].y-v[1].y),scala,mx,my,left:e.currentTarget.scrollLeft,top:e.currentTarget.scrollTop,sw:e.currentTarget.scrollWidth,sh:e.currentTarget.scrollHeight}; trascina.current=null; return;} trascina.current = { x: e.clientX, y: e.clientY, left: e.currentTarget.scrollLeft, top: e.currentTarget.scrollTop }; e.currentTarget.setPointerCapture(e.pointerId); }} onPointerMove={(e) => { dita.current.set(e.pointerId,{x:e.clientX,y:e.clientY}); if(dita.current.size===2&&pinch.current){e.preventDefault(); const v=[...dita.current.values()]; const d=Math.hypot(v[0].x-v[1].x,v[0].y-v[1].y); const ns=Math.min(4,Math.max(1,pinch.current.scala*d/pinch.current.d)); if(ns<=1.01&&d<pinch.current.d){setZoom(null); pinch.current=null; dita.current.clear(); return;} const mx=(v[0].x+v[1].x)/2,my=(v[0].y+v[1].y)/2; const fx=(pinch.current.left+pinch.current.mx)/pinch.current.sw, fy=(pinch.current.top+pinch.current.my)/pinch.current.sh; setScala(ns); requestAnimationFrame(()=>{const el=zoomRef.current; if(el){el.scrollLeft=fx*el.scrollWidth-mx; el.scrollTop=fy*el.scrollHeight-my;}}); return;} if (!trascina.current) return; e.preventDefault(); e.currentTarget.scrollLeft = trascina.current.left - (e.clientX - trascina.current.x); e.currentTarget.scrollTop = trascina.current.top - (e.clientY - trascina.current.y); }} onPointerUp={(e) => { dita.current.delete(e.pointerId); pinch.current=null; trascina.current = null; }} onPointerCancel={(e) => { dita.current.delete(e.pointerId); pinch.current=null; trascina.current = null; }} onClick={(e) => doppioTocco(e, () => setZoom(null))} data-no-pull-refresh="1" className="slide-info-zoom" style={{ position: 'fixed', inset: 0, background: 'linear-gradient(180deg, #4d0000 0%, #330000 100%)', zIndex: 200, overflow: 'auto', WebkitOverflowScrolling: 'touch', touchAction: 'none', overscrollBehavior: 'none' }}>
          <img onLoad={centraZoom} src={srcMostrata(zoom)} alt={`${titolo} pagina ${zoom} ingrandita`} style={{ width: `${scala * 100}%`, maxWidth: 'none', display: 'block' }} />
          <div style={{ position: 'fixed', bottom: 14, left: 0, right: 0, textAlign: 'center', color: '#fff', fontWeight: 800, textShadow: '0 1px 4px #000' }}>Trascina · due dita zoom · doppio tocco chiudi</div>
        </div>
      )}
    </div>
  );
}
