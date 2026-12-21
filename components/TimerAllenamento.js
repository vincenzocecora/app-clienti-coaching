'use client';
import { useEffect, useRef, useState, useSyncExternalStore } from 'react';
import {
  alternaTimer,
  caricaTimer,
  formattaTimer,
  fotoTimer,
  impostaTimer,
  iscriviTimer,
  resettaTimer,
  segnaNormaleVisibile,
} from '../lib/timer-allenamento';

function useTimer() {
  useEffect(() => { caricaTimer(); }, []);
  return useSyncExternalStore(iscriviTimer, fotoTimer, fotoTimer);
}

function RotellaTimer({ valore, valori, onChange, etichetta }) {
  const ref = useRef(null);
  // Allinea la rotella solo se il valore è cambiato da fuori
  // (ripristino salvato): mentre l'utente scorre, posizione e
  // valore coincidono già e non si combatte col dito.
  useEffect(() => {
    if (!ref.current) return;
    const idx = Math.round(ref.current.scrollTop / 24);
    if (valori[idx] !== valore) ref.current.scrollTop = Math.max(0, valori.indexOf(valore)) * 24;
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [valore]);
  return (
    <span data-rotella-timer="1" ref={ref} aria-label={etichetta}
      onScroll={(e) => { const idx = Math.max(0, Math.min(valori.length - 1, Math.round(e.currentTarget.scrollTop / 24))); const v = valori[idx]; if (v !== valore) onChange(v); }}
      style={{ display: 'inline-block', width: 42, height: 48, overflowY: 'auto', scrollSnapType: 'y mandatory', overscrollBehavior: 'contain', touchAction: 'pan-y', background: '#fff', borderRadius: 6, scrollbarWidth: 'none', verticalAlign: 'middle' }}>
      <span style={{ display: 'block', height: 12 }} />
      {valori.map((n) => (
        <span key={n} style={{ display: 'block', height: 24, lineHeight: '24px', textAlign: 'center', scrollSnapAlign: 'center', fontSize: 14, fontWeight: 800, color: n === valore ? '#4d0000' : '#bbb' }}>{String(n).padStart(2, '0')}</span>
      ))}
      <span style={{ display: 'block', height: 12 }} />
    </span>
  );
}

const btn = { background: '#fff', color: '#4d0000', border: 'none', borderRadius: 5, width: 30, height: 28, fontWeight: 800, cursor: 'pointer', padding: 0, flexShrink: 0 };

// Unico tasto switch ▶/⏸, uguale in barra e pop-up: play parte e
// compare pausa (due lineette); pausa ferma ai secondi rimasti e
// compare play. Niente tasto stop.
function TastoPlayPausa({ stato }) {
  const inPausa = stato === 'in-corso' || stato === 'finito';
  return (
    <button type="button" data-bounce="0" onClick={alternaTimer} style={btn} aria-label={inPausa ? 'Pausa timer' : 'Start timer'}>
      {inPausa ? '⏸' : '▶'}
    </button>
  );
}

// Visualizzazione normale sulla programmazione (barra Allenamento).
export default function TimerAllenamento() {
  const timer = useTimer();
  useEffect(() => {
    segnaNormaleVisibile(true);
    return () => segnaNormaleVisibile(false);
  }, []);
  const finito = timer.stato === 'finito';
  return (
    <span className={finito ? 'timer-allenamento-finito' : undefined} style={{ display: 'inline-flex', alignItems: 'center', gap: 4, borderRadius: 6, padding: 2, background: finito ? undefined : 'transparent' }}>
      <RotellaTimer valore={timer.minuti} valori={[0, 1, 2, 3, 4, 5, 6, 7, 8, 9, 10]} etichetta="Minuti timer" onChange={(v) => impostaTimer(v, timer.secondi)} />
      <span style={{ color: '#fff', fontWeight: 800 }}>:</span>
      <RotellaTimer valore={timer.secondi} valori={[0, 15, 30, 45]} etichetta="Secondi timer" onChange={(v) => impostaTimer(timer.minuti, v)} />
      <span style={{ color: '#fff', fontWeight: 800, fontSize: 13, minWidth: 42, textAlign: 'center' }}>{formattaTimer(timer.rimasti)}</span>
      <TastoPlayPausa stato={timer.stato} />
      <button type="button" data-bounce="0" onClick={resettaTimer} style={btn} aria-label="Reset timer">↺</button>
    </span>
  );
}

// Fuori dalla programmazione: piccolo pop-up appena sotto la barra
// superiore, sopra ogni cosa, finché il timer è attivo/finito.
// In pausa il pop-up resta; col reset (stato fermo) scompare.
// Sulla programmazione non compare (lì c'è quello normale).
export function TimerAllenamentoPopup() {
  const timer = useTimer();
  const [alto, setAlto] = useState(null);
  const attivo = timer.stato === 'in-corso' || timer.stato === 'pausa' || timer.stato === 'finito';
  const mostra = attivo && !timer.normaleVisibile;

  useEffect(() => {
    if (!mostra) return undefined;
    const misura = () => {
      const barraSezione = document.querySelector('[data-barra-sezione]');
      const barra = barraSezione || document.querySelector('header.header');
      const login = document.querySelector('.pagina-login');
      if (login && !barraSezione) { setAlto(6); return; }
      if (barra) setAlto(Math.round(barra.getBoundingClientRect().bottom) + 6);
    };
    misura();
    const id = setInterval(misura, 500);
    window.addEventListener('resize', misura);
    window.addEventListener('scroll', misura, { passive: true, capture: true });
    return () => {
      clearInterval(id);
      window.removeEventListener('resize', misura);
      window.removeEventListener('scroll', misura, { capture: true });
    };
  }, [mostra]);

  if (!mostra) return null;
  const finito = timer.stato === 'finito';
  return (
    <div
      role="timer"
      aria-label={`Timer allenamento ${formattaTimer(timer.rimasti)}`}
      className={`no-stampa${finito ? ' timer-allenamento-finito' : ''}`}
      style={{
        position: 'fixed',
        top: alto == null ? 'calc(109px + env(safe-area-inset-top))' : alto,
        left: '50%',
        transform: 'translateX(-50%)',
        zIndex: 1000,
        display: 'inline-flex',
        alignItems: 'center',
        gap: 6,
        background: finito ? undefined : 'linear-gradient(90deg,#3a0000 0%,#4d0000 22%,#4d0000 78%,#3a0000 100%)',
        color: '#fff',
        borderRadius: 10,
        padding: '6px 8px',
        boxShadow: '0 6px 18px rgba(0,0,0,.35)',
        whiteSpace: 'nowrap',
      }}
    >
      <span style={{ fontWeight: 800, fontSize: 15, minWidth: 44, textAlign: 'center' }}>{formattaTimer(timer.rimasti)}</span>
      <TastoPlayPausa stato={timer.stato} />
      <button type="button" data-bounce="0" onClick={resettaTimer} style={btn} aria-label="Reset timer">↺</button>
    </div>
  );
}
