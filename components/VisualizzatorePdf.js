'use client';
import { useEffect, useRef, useState } from 'react';
import Contatti from './Contatti';
import TastoIndietro from './TastoIndietro';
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
  const toccoInCorso = useRef(null);
  const ultimoTocco = useRef(null);
  const centraInAttesa = useRef(false);
  // Fondo+filigrana slide ricolorati sul gradiente viewer,
  // ancorati alla y reale della slide: cache per pagina,
  // processa solo pagina mostrata e adiacenti. Al resize la
  // geometria cambia: cache svuotata e slide riprocessate.
  const [slideAdattate, setSlideAdattate] = useState({});
  const [versioneGeometria, setVersioneGeometria] = useState(0);
  // Slide originali non caricate: fallback testuale al posto
  // dell'icona immagine rotta, stessa cella di scorrimento.
  const [slideInErrore, setSlideInErrore] = useState({});
  // Frecce di navigazione solo desktop (mouse/trackpad): su
  // telefono restano swipe e doppio tocco, invariati.
  const [desktop, setDesktop] = useState(false);
  useEffect(() => {
    const media = window.matchMedia('(hover: hover) and (pointer: fine)');
    const aggiorna = () => setDesktop(media.matches);
    aggiorna();
    media.addEventListener('change', aggiorna);
    return () => media.removeEventListener('change', aggiorna);
  }, []);
  const inLavorazione = useRef(new Set());
  const srcPagina = (n) => `/info-immagini/${cartella}/pagina-${n}.svg`;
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
  // Doppio tocco unico (Chi sono e Panoramica APP): conta solo
  // il tocco fermo rilasciato in fretta, mai swipe, trascinamento
  // o pinch. Il secondo tocco deve essere vicino al primo e
  // nello stesso contesto (slide o zoom): niente click, che su
  // iOS arrivava anche dopo scorrimento e trascinamento.
  function iniziaTocco(e) {
    if (dita.current.size > 1) { toccoInCorso.current = null; ultimoTocco.current = null; return; }
    toccoInCorso.current = { id: e.pointerId, x: e.clientX, y: e.clientY, ora: Date.now(), spostato: false };
  }
  function aggiornaTocco(e) {
    const t = toccoInCorso.current;
    if (t && t.id === e.pointerId && Math.hypot(e.clientX - t.x, e.clientY - t.y) > 12) t.spostato = true;
  }
  function annullaTocco() { toccoInCorso.current = null; }
  function fineTocco(e, contesto, azione) {
    const t = toccoInCorso.current;
    toccoInCorso.current = null;
    if (!t || t.id !== e.pointerId || t.spostato || dita.current.size > 1 || Date.now() - t.ora > 350) return;
    const ora = Date.now();
    const prima = ultimoTocco.current;
    if (prima && prima.contesto === contesto && ora - prima.ora <= 400 && Math.hypot(e.clientX - prima.x, e.clientY - prima.y) <= 56) {
      ultimoTocco.current = null;
      azione();
    } else {
      ultimoTocco.current = { ora, x: e.clientX, y: e.clientY, contesto };
    }
  }
  function puntoSuSlide(e) {
    const img = e.currentTarget.querySelector('img');
    const r = (img || e.currentTarget).getBoundingClientRect();
    if (!r.width || !r.height) return;
    puntoZoom.current = {
      x: Math.min(1, Math.max(0, (e.clientX - r.left) / r.width)),
      y: Math.min(1, Math.max(0, (e.clientY - r.top) / r.height)),
    };
  }
  function centraZoom() {
    const el = zoomRef.current;
    if (!el || !centraInAttesa.current) return;
    el.scrollLeft = Math.max(0, puntoZoom.current.x * el.scrollWidth - el.clientWidth / 2);
    el.scrollTop = Math.max(0, puntoZoom.current.y * el.scrollHeight - el.clientHeight / 2);
  }
  useEffect(() => {
    if (!zoom || !centraInAttesa.current) return undefined;
    const id = requestAnimationFrame(centraZoom);
    return () => cancelAnimationFrame(id);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [zoom]);
  function scorri() {
    const el = ref.current;
    if (!el) return;
    setPagina(Math.min(pagine, Math.max(1, Math.round(el.scrollLeft / el.clientWidth) + 1)));
  }
  // Frecce desktop (tasti laterali e tastiera): stessa area di
  // scorrimento dello swipe, snap invariato, zoom non toccato.
  function vaiAPagina(n) {
    const el = ref.current;
    const destinazione = Math.min(pagine, Math.max(1, n));
    if (el) el.scrollTo({ left: (destinazione - 1) * el.clientWidth, behavior: 'smooth' });
    setPagina(destinazione);
  }
  useEffect(() => {
    if (!desktop || zoom) return undefined;
    const daTastiera = (e) => {
      if (e.key === 'ArrowLeft') vaiAPagina(pagina - 1);
      else if (e.key === 'ArrowRight') vaiAPagina(pagina + 1);
    };
    window.addEventListener('keydown', daTastiera);
    return () => window.removeEventListener('keydown', daTastiera);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [desktop, zoom, pagina, pagine]);
  // Errore immagine: se era la slide adattata (blob) si torna
  // all'originale; se fallisce anche l'originale, fallback
  // testuale. Nessun riprocesso automatico: niente loop.
  function erroreSlide(n) {
    const src = srcPagina(n);
    if (slideAdattate[src]) {
      URL.revokeObjectURL(slideAdattate[src]);
      setSlideAdattate((prima) => {
        const { [src]: _rimossa, ...resto } = prima;
        return resto;
      });
    } else {
      setSlideInErrore((prima) => (prima[src] ? prima : { ...prima, [src]: true }));
    }
  }
  return (
    <div data-no-pull-refresh="1" data-slide-info="1" style={{ position: 'fixed', inset: 0, top: 0, backgroundImage: 'var(--gradiente-bordeaux-verticale)', zIndex: 200, display: 'flex', flexDirection: 'column' }}>
      <div style={{ height: 56, flex: '0 0 56px', display: 'flex', alignItems: 'center', justifyContent: 'center', color: '#fff', fontWeight: 800, position: 'relative' }}>
        <TastoIndietro variante="slide" href="/info" />
        {titolo}
      </div>
      <div ref={ref} onScroll={scorri} className="slide-info-scorrimento" style={{ flex: 1, display: 'flex', overflowX: 'auto', overflowY: 'hidden', scrollSnapType: 'x mandatory', WebkitOverflowScrolling: 'touch', overscrollBehaviorX: 'contain', touchAction: 'pan-x pan-y' }}>
        {Array.from({ length: pagine }, (_, i) => (
          <div key={i}
            onPointerDown={(e) => { dita.current.set(e.pointerId, { x: e.clientX, y: e.clientY }); iniziaTocco(e); if (dita.current.size === 2) { const v = [...dita.current.values()]; pinch.current = { d: Math.hypot(v[0].x - v[1].x, v[0].y - v[1].y), scala: 1, mx: (v[0].x + v[1].x) / 2, my: (v[0].y + v[1].y) / 2, left: 0, top: 0, sw: window.innerWidth, sh: window.innerHeight }; puntoZoom.current = { x: pinch.current.mx / window.innerWidth, y: pinch.current.my / window.innerHeight }; setScala(1.01); setZoom(i + 1); } }}
            onPointerMove={(e) => { if (dita.current.has(e.pointerId)) dita.current.set(e.pointerId, { x: e.clientX, y: e.clientY }); aggiornaTocco(e); }}
            onPointerUp={(e) => { puntoSuSlide(e); fineTocco(e, `slide-${i + 1}`, () => { centraInAttesa.current = true; setScala(1.5); setZoom(i + 1); }); dita.current.delete(e.pointerId); }}
            onPointerCancel={(e) => { annullaTocco(); dita.current.delete(e.pointerId); }}
            style={{ flex: '0 0 100%', scrollSnapAlign: 'start', display: 'flex', alignItems: 'center', justifyContent: 'center', padding: '0 8px', boxSizing: 'border-box' }}>
            {slideInErrore[srcPagina(i + 1)] ? (
              <div role="img" aria-label={`${titolo} pagina ${i + 1} non disponibile`} style={{ color: '#fff', fontWeight: 800, textAlign: 'center', padding: '0 24px' }}>
                Pagina {i + 1} non disponibile
              </div>
            ) : (
              <img draggable={false} loading={Math.abs(i + 1 - pagina) <= 1 ? 'eager' : 'lazy'} decoding="async" onError={() => erroreSlide(i + 1)} src={srcMostrata(i + 1)} alt={`${titolo} pagina ${i + 1}`} style={{ maxWidth: '100%', maxHeight: '100%', objectFit: 'contain', display: 'block', touchAction: 'pan-x', userSelect: 'none', WebkitUserSelect: 'none', WebkitTouchCallout: 'none' }} />
            )}
          </div>
        ))}
      </div>
      <div style={{ flex: '0 0 auto', color: '#fff', textAlign: 'center', fontWeight: 800, padding: '6px 0 2px' }}>← scorri laterale · doppio tocco zoom →&nbsp;&nbsp;{pagina} / {pagine}</div>
      <div style={{ flex: '0 0 auto', padding: '2px 0 0' }}><Contatti chiaro centro /></div>
      {desktop && !zoom && pagine > 1 && [[-1, '‹', 'Pagina precedente', pagina <= 1], [1, '›', 'Pagina successiva', pagina >= pagine]].map(([delta, simbolo, etichetta, disabilitata]) => (
        <button
          key={etichetta}
          type="button"
          aria-label={etichetta}
          disabled={disabilitata}
          onClick={() => vaiAPagina(pagina + delta)}
          style={{
            position: 'absolute', top: '50%', transform: 'translateY(-50%)',
            [delta < 0 ? 'left' : 'right']: 10, zIndex: 5,
            width: 40, height: 40, borderRadius: 'var(--radius-tasto)',
            border: '1px solid rgba(255,255,255,0.5)',
            background: 'rgba(255,255,255,0.18)', color: '#fff',
            fontSize: 24, fontWeight: 800, lineHeight: 1,
            cursor: disabilitata ? 'default' : 'pointer',
            opacity: disabilitata ? 0.35 : 1, padding: 0,
          }}
        >
          {simbolo}
        </button>
      ))}
      {zoom && (
        <div ref={zoomRef} onPointerDown={(e) => { dita.current.set(e.pointerId,{x:e.clientX,y:e.clientY}); iniziaTocco(e); if(dita.current.size===2){const v=[...dita.current.values()]; const mx=(v[0].x+v[1].x)/2,my=(v[0].y+v[1].y)/2; pinch.current={d:Math.hypot(v[0].x-v[1].x,v[0].y-v[1].y),scala,mx,my,left:e.currentTarget.scrollLeft,top:e.currentTarget.scrollTop,sw:e.currentTarget.scrollWidth,sh:e.currentTarget.scrollHeight}; trascina.current=null; return;} trascina.current = { x: e.clientX, y: e.clientY, left: e.currentTarget.scrollLeft, top: e.currentTarget.scrollTop }; e.currentTarget.setPointerCapture(e.pointerId); }} onPointerMove={(e) => { dita.current.set(e.pointerId,{x:e.clientX,y:e.clientY}); aggiornaTocco(e); if(dita.current.size===2&&pinch.current){e.preventDefault(); const v=[...dita.current.values()]; const d=Math.hypot(v[0].x-v[1].x,v[0].y-v[1].y); const ns=Math.min(4,Math.max(1,pinch.current.scala*d/pinch.current.d)); if(ns<=1.01&&d<pinch.current.d){setZoom(null); pinch.current=null; dita.current.clear(); annullaTocco(); ultimoTocco.current=null; centraInAttesa.current=false; return;} const mx=(v[0].x+v[1].x)/2,my=(v[0].y+v[1].y)/2; const fx=(pinch.current.left+pinch.current.mx)/pinch.current.sw, fy=(pinch.current.top+pinch.current.my)/pinch.current.sh; setScala(ns); requestAnimationFrame(()=>{const el=zoomRef.current; if(el){el.scrollLeft=fx*el.scrollWidth-mx; el.scrollTop=fy*el.scrollHeight-my;}}); return;} if (!trascina.current) return; e.preventDefault(); e.currentTarget.scrollLeft = trascina.current.left - (e.clientX - trascina.current.x); e.currentTarget.scrollTop = trascina.current.top - (e.clientY - trascina.current.y); }} onPointerUp={(e) => { fineTocco(e, 'zoom', () => { centraInAttesa.current = false; setZoom(null); }); dita.current.delete(e.pointerId); pinch.current=null; trascina.current = null; }} onPointerCancel={(e) => { annullaTocco(); dita.current.delete(e.pointerId); pinch.current=null; trascina.current = null; }} data-no-pull-refresh="1" className="slide-info-zoom" style={{ position: 'fixed', inset: 0, backgroundImage: 'var(--gradiente-bordeaux-verticale)', zIndex: 200, overflow: 'auto', WebkitOverflowScrolling: 'touch', touchAction: 'none', overscrollBehavior: 'none' }}>
          {slideInErrore[srcPagina(zoom)] ? (
            <div role="img" aria-label={`${titolo} pagina ${zoom} non disponibile`} style={{ color: '#fff', fontWeight: 800, textAlign: 'center', padding: '48px 24px' }}>
              Pagina {zoom} non disponibile
            </div>
          ) : (
            <img draggable={false} decoding="async" onError={() => erroreSlide(zoom)} onLoad={() => { centraZoom(); centraInAttesa.current = false; }} src={srcMostrata(zoom)} alt={`${titolo} pagina ${zoom} ingrandita`} style={{ width: `${scala * 100}%`, maxWidth: 'none', display: 'block', userSelect: 'none', WebkitUserSelect: 'none', WebkitTouchCallout: 'none' }} />
          )}
          <div style={{ position: 'fixed', bottom: 14, left: 0, right: 0, textAlign: 'center', color: '#fff', fontWeight: 800, textShadow: '0 1px 4px #000' }}>Trascina · due dita zoom · doppio tocco chiudi</div>
        </div>
      )}
    </div>
  );
}
