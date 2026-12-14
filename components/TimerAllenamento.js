'use client';
import { useEffect, useRef, useState } from 'react';
function RotellaTimer({ valore, max, onChange, etichetta }) {
  const ref = useRef(null);
  useEffect(() => { if (ref.current) ref.current.scrollTop = valore * 24; }, []);
  return (
    <span data-rotella-timer="1" ref={ref} aria-label={etichetta}
      onScroll={(e) => { const v = Math.max(0, Math.min(max, Math.round(e.currentTarget.scrollTop / 24))); if (v !== valore) onChange(v); }}
      style={{ display: 'inline-block', width: 42, height: 48, overflowY: 'auto', scrollSnapType: 'y mandatory', overscrollBehavior: 'contain', touchAction: 'pan-y', background: '#fff', borderRadius: 6, scrollbarWidth: 'none', verticalAlign: 'middle' }}>
      <span style={{ display: 'block', height: 12 }} />
      {Array.from({ length: max + 1 }, (_, n) => (
        <span key={n} style={{ display: 'block', height: 24, lineHeight: '24px', textAlign: 'center', scrollSnapAlign: 'center', fontSize: 14, fontWeight: 800, color: n === valore ? '#4d0000' : '#bbb' }}>{String(n).padStart(2, '0')}</span>
      ))}
      <span style={{ display: 'block', height: 12 }} />
    </span>
  );
}
export default function TimerAllenamento() {
  const [minuti, setMinuti] = useState(1);
  const [secondi, setSecondi] = useState(30);
  const [rimasti, setRimasti] = useState(null);
  const intervallo = useRef(null);
  const totale = minuti * 60 + secondi;
  const mostra = rimasti == null ? totale : rimasti;
  const ferma = () => { if (intervallo.current) clearInterval(intervallo.current); intervallo.current = null; };
  useEffect(() => () => ferma(), []);
  const start = () => {
    ferma();
    let r = rimasti == null || rimasti === 0 ? totale : rimasti;
    setRimasti(r);
    intervallo.current = setInterval(() => {
      r -= 1;
      setRimasti(Math.max(0, r));
      if (r <= 0) { ferma(); if (navigator.vibrate) navigator.vibrate(20000); }
    }, 1000);
  };
  const stop = () => { ferma(); if (navigator.vibrate) navigator.vibrate(0); };
  const reset = () => { stop(); setRimasti(null); };
  const btn = { background: '#fff', color: '#4d0000', border: 'none', borderRadius: 5, width: 30, height: 28, fontWeight: 800, cursor: 'pointer', padding: 0 };
  return (
    <span style={{ display: 'inline-flex', alignItems: 'center', gap: 4 }}>
      <RotellaTimer valore={minuti} max={30} etichetta="Minuti timer" onChange={(v) => { setMinuti(v); setRimasti(null); }} />
      <span style={{ color: '#fff', fontWeight: 800 }}>:</span>
      <RotellaTimer valore={secondi} max={59} etichetta="Secondi timer" onChange={(v) => { setSecondi(v); setRimasti(null); }} />
      <span style={{ color: '#fff', fontWeight: 800, fontSize: 13, minWidth: 42, textAlign: 'center' }}>{String(Math.floor(mostra / 60)).padStart(2, '0')}:{String(mostra % 60).padStart(2, '0')}</span>
      <button type="button" onClick={start} style={btn} aria-label="Start timer">▶</button>
      <button type="button" onClick={stop} style={btn} aria-label="Stop timer">■</button>
      <button type="button" onClick={reset} style={btn} aria-label="Reset timer">↺</button>
    </span>
  );
}
