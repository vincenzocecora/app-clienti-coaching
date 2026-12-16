'use client';
import { useEffect, useRef, useState } from 'react';
function RotellaTimer({ valore, valori, onChange, etichetta }) {
  const ref = useRef(null);
  useEffect(() => { if (ref.current) ref.current.scrollTop = Math.max(0, valori.indexOf(valore)) * 24; }, []);
  return (
    <span data-rotella-timer="1" ref={ref} aria-label={etichetta}
      onScroll={(e) => { const idx = Math.max(0, Math.min(valori.length - 1, Math.round(e.currentTarget.scrollTop / 24))); const v = valori[idx]; if (v !== valore) onChange(v); }}
      style={{ display: 'inline-block', width: 42, height: 48, overflowY: 'auto', scrollSnapType: 'y mandatory', overscrollBehavior: 'contain', touchAction: 'pan-y', background: '#5c0505', borderRadius: 6, scrollbarWidth: 'none', verticalAlign: 'middle' }}>
      <span style={{ display: 'block', height: 12 }} />
      {valori.map((n) => (
        <span key={n} style={{ display: 'block', height: 24, lineHeight: '24px', textAlign: 'center', scrollSnapAlign: 'center', fontSize: 14, fontWeight: 800, color: n === valore ? '#4d0000' : '#bbb' }}>{String(n).padStart(2, '0')}</span>
      ))}
      <span style={{ display: 'block', height: 12 }} />
    </span>
  );
}
export default function TimerAllenamento() {
  const [minuti, setMinuti] = useState(1);
  const [secondi, setSecondi] = useState(0);
  const [rimasti, setRimasti] = useState(null);
  const intervallo = useRef(null);
  const audio = useRef(null);
  const [finito, setFinito] = useState(false);
  const totale = minuti * 60 + secondi;
  const mostra = rimasti == null ? totale : rimasti;
  const ferma = () => { if (intervallo.current) clearInterval(intervallo.current); intervallo.current = null; };
  useEffect(() => () => ferma(), []);
  const suona = () => {
    try {
      const Ctx = window.AudioContext || window.webkitAudioContext;
      if (!Ctx) return;
      if (!audio.current) audio.current = new Ctx();
      const ctx = audio.current;
      if (ctx.state === 'suspended') ctx.resume();
      for (let i = 0; i < 10; i += 1) {
        const o = ctx.createOscillator(); const g = ctx.createGain();
        o.type = 'sine'; o.frequency.value = 880;
        const t = ctx.currentTime + i * 0.6;
        g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(0.5, t + 0.03); g.gain.exponentialRampToValueAtTime(0.0001, t + 0.45);
        o.connect(g); g.connect(ctx.destination); o.start(t); o.stop(t + 0.5);
      }
    } catch (e) {}
  };
  const start = () => {
    ferma(); setFinito(false);
    try { const Ctx = window.AudioContext || window.webkitAudioContext; if (Ctx && !audio.current) audio.current = new Ctx(); if (audio.current && audio.current.state === 'suspended') audio.current.resume(); } catch (e) {}
    let r = rimasti == null || rimasti === 0 ? totale : rimasti;
    setRimasti(r);
    intervallo.current = setInterval(() => {
      r -= 1;
      setRimasti(Math.max(0, r));
      if (r <= 0) { ferma(); setFinito(true); if (navigator.vibrate) navigator.vibrate(20000); suona(); }
    }, 1000);
  };
  const stop = () => { ferma(); setFinito(false); if (navigator.vibrate) navigator.vibrate(0); };
  const reset = () => { stop(); setRimasti(null); };
  const btn = { background: '#5c0505', color: '#4d0000', border: 'none', borderRadius: 5, width: 30, height: 28, fontWeight: 800, cursor: 'pointer', padding: 0 };
  return (
    <span style={{ display: 'inline-flex', alignItems: 'center', gap: 4, borderRadius: 6, padding: 2, background: finito ? '#fff' : 'transparent', transition: 'background .3s' }}>
      <RotellaTimer valore={minuti} valori={[0,1,2,3,4,5,6,7,8,9,10]} etichetta="Minuti timer" onChange={(v) => { setMinuti(v); setRimasti(null); }} />
      <span style={{ color: '#fff', fontWeight: 800 }}>:</span>
      <RotellaTimer valore={secondi} valori={[0,15,30,45]} etichetta="Secondi timer" onChange={(v) => { setSecondi(v); setRimasti(null); }} />
      <span style={{ color: '#fff', fontWeight: 800, fontSize: 13, minWidth: 42, textAlign: 'center' }}>{String(Math.floor(mostra / 60)).padStart(2, '0')}:{String(mostra % 60).padStart(2, '0')}</span>
      <button type="button" onClick={start} style={btn} aria-label="Start timer">▶</button>
      <button type="button" onClick={stop} style={btn} aria-label="Stop timer">■</button>
      <button type="button" onClick={reset} style={btn} aria-label="Reset timer">↺</button>
    </span>
  );
}
