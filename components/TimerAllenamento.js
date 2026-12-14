'use client';
import { useEffect, useRef, useState } from 'react';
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
  const sel = { fontSize: 13, fontWeight: 800, color: '#4d0000', background: '#fff', border: 'none', borderRadius: 5, padding: '2px 1px', width: 38, textAlign: 'center' };
  const btn = { background: '#fff', color: '#4d0000', border: 'none', borderRadius: 5, width: 30, height: 28, fontWeight: 800, cursor: 'pointer', padding: 0 };
  return (
    <span style={{ display: 'inline-flex', alignItems: 'center', gap: 4 }}>
      <select aria-label="Minuti timer" value={minuti} onChange={(e) => { setMinuti(Number(e.target.value)); setRimasti(null); }} style={sel}>
        {Array.from({ length: 31 }, (_, n) => <option key={n} value={n}>{String(n).padStart(2, '0')}</option>)}
      </select>
      <span style={{ color: '#fff', fontWeight: 800 }}>:</span>
      <select aria-label="Secondi timer" value={secondi} onChange={(e) => { setSecondi(Number(e.target.value)); setRimasti(null); }} style={sel}>
        {Array.from({ length: 60 }, (_, n) => <option key={n} value={n}>{String(n).padStart(2, '0')}</option>)}
      </select>
      <span style={{ color: '#fff', fontWeight: 800, fontSize: 13, minWidth: 42, textAlign: 'center' }}>{String(Math.floor(mostra / 60)).padStart(2, '0')}:{String(mostra % 60).padStart(2, '0')}</span>
      <button type="button" onClick={start} style={btn} aria-label="Start timer">▶</button>
      <button type="button" onClick={stop} style={btn} aria-label="Stop timer">■</button>
      <button type="button" onClick={reset} style={btn} aria-label="Reset timer">↺</button>
    </span>
  );
}
