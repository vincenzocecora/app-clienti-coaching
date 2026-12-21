'use client';

import { useEffect, useRef } from 'react';

// Testo su una riga: se esce dal riquadro scorre da solo, pausa
// 500ms a fine testo, torna all'inizio, pausa 500ms e riparte.
// Si può anche afferrare col dito/mouse: al rilascio pausa 500ms,
// poi riprende dalla posizione in cui si trova la scritta.
export default function TestoScorrevole({ children, attivo = true, style, className }) {
  const contenitoreRef = useRef(null);
  const testoRef = useRef(null);
  const statoRef = useRef({
    posizione: 0,
    massimo: 0,
    fase: 'pausa-inizio',
    faseDa: 0,
    ultimoFrame: 0,
    trascinando: false,
    xInizio: 0,
    posizioneInizio: 0,
    ripresaDa: 0,
  });

  useEffect(() => {
    const contenitore = contenitoreRef.current;
    const testo = testoRef.current;
    if (!contenitore || !testo) return undefined;
    const stato = statoRef.current;
    let frame = 0;

    const applica = () => {
      testo.style.transform = `translateX(${-stato.posizione}px)`;
    };
    const misura = () => {
      stato.massimo = attivo ? Math.max(0, testo.scrollWidth - contenitore.clientWidth) : 0;
      stato.posizione = Math.min(stato.posizione, stato.massimo);
      applica();
    };
    misura();
    stato.fase = 'pausa-inizio';
    stato.faseDa = performance.now();
    stato.ultimoFrame = stato.faseDa;

    const osservatore = typeof ResizeObserver !== 'undefined' ? new ResizeObserver(misura) : null;
    osservatore?.observe(contenitore);
    osservatore?.observe(testo);

    const avanza = (ora) => {
      const dt = Math.min(64, Math.max(0, ora - stato.ultimoFrame));
      stato.ultimoFrame = ora;
      if (!stato.trascinando && stato.massimo > 0) {
        if (stato.fase === 'ripresa') {
          if (ora - stato.ripresaDa >= 500) {
            if (stato.posizione >= stato.massimo) {
              stato.posizione = 0;
              stato.fase = 'pausa-inizio';
              stato.faseDa = ora;
            } else {
              stato.fase = 'scorrimento';
            }
            applica();
          }
        } else if (stato.fase === 'pausa-inizio') {
          if (ora - stato.faseDa >= 500) stato.fase = 'scorrimento';
        } else if (stato.fase === 'pausa-fine') {
          if (ora - stato.faseDa >= 500) {
            stato.posizione = 0;
            stato.fase = 'pausa-inizio';
            stato.faseDa = ora;
            applica();
          }
        } else {
          stato.posizione = Math.min(stato.massimo, stato.posizione + dt * 0.035);
          applica();
          if (stato.posizione >= stato.massimo) {
            stato.fase = 'pausa-fine';
            stato.faseDa = ora;
          }
        }
      }
      frame = requestAnimationFrame(avanza);
    };
    frame = requestAnimationFrame(avanza);
    return () => {
      cancelAnimationFrame(frame);
      osservatore?.disconnect();
    };
  }, [attivo, children]);

  const iniziaTrascinamento = (e) => {
    const stato = statoRef.current;
    if (!attivo || stato.massimo <= 0) return;
    stato.trascinando = true;
    stato.xInizio = e.clientX;
    stato.posizioneInizio = stato.posizione;
    e.currentTarget.setPointerCapture?.(e.pointerId);
  };
  const trascina = (e) => {
    const stato = statoRef.current;
    if (!stato.trascinando) return;
    stato.posizione = Math.min(
      stato.massimo,
      Math.max(0, stato.posizioneInizio + stato.xInizio - e.clientX),
    );
    if (testoRef.current) testoRef.current.style.transform = `translateX(${-stato.posizione}px)`;
  };
  const fineTrascinamento = () => {
    const stato = statoRef.current;
    if (!stato.trascinando) return;
    stato.trascinando = false;
    stato.fase = 'ripresa';
    stato.ripresaDa = performance.now();
  };

  return (
    <span
      ref={contenitoreRef}
      className={className}
      title={typeof children === 'string' ? children : undefined}
      onPointerDown={iniziaTrascinamento}
      onPointerMove={trascina}
      onPointerUp={fineTrascinamento}
      onPointerCancel={fineTrascinamento}
      style={{
        display: 'block',
        maxWidth: '100%',
        minWidth: 0,
        overflow: 'hidden',
        whiteSpace: 'nowrap',
        touchAction: 'pan-y',
        cursor: attivo ? 'grab' : undefined,
        userSelect: 'none',
        WebkitUserSelect: 'none',
        ...style,
      }}
    >
      <span ref={testoRef} style={{ display: 'inline-block', whiteSpace: 'nowrap', willChange: 'transform' }}>
        {children}
      </span>
    </span>
  );
}
