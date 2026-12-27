'use client';

import { useEffect, useId, useRef, useState } from 'react';
import { MOVIMENTO_RITORNO_MS } from '../lib/movimenti';

// Eliminazione veloce con swipe verso sinistra sull'alimento:
// scorrendo compare a destra la pillola bordeaux #4d0000 "Elimina"
// con testo bianco, cliccabile; scorrendo ancora oltre la soglia
// l'alimento si elimina da solo.
// Con onDestra (Generatore unico) lo swipe verso destra commuta
// il FIX: compare a sinistra l'etichettaDestra ("Fissa FIX" se
// libero, "Annulla fissaggio" se fissato) e, rilasciando oltre la
// soglia, la riga cambia stato senza eliminarsi.
// touchAction 'pan-y': lo scorrimento verticale della pagina (e il
// pull-to-refresh) resta al browser, solo il gesto orizzontale viene
// intercettato; data-no-pull-refresh evita conflitti col refresh.
const LARGHEZZA_ELIMINA = 84;
const LARGHEZZA_DESTRA = 132;

export default function SwipeElimina({ onElimina, onDestra, etichettaDestra = 'Annulla fissaggio', etichetta, raggio = 6, stileContenitore, stilePrimoPiano, children }) {
  const id = useId();
  const [scostamento, setScostamento] = useState(0);
  const [trascinando, setTrascinando] = useState(false);
  const [eliminando, setEliminando] = useState(false);
  const gesto = useRef(null);
  const sopprimiClick = useRef(0);
  const timer = useRef(null);

  const aperto = scostamento <= -LARGHEZZA_ELIMINA + 1 && !eliminando;

  // Nuovo alimento nella stessa posizione (es. dopo un'eliminazione):
  // si riparte chiuso.
  useEffect(() => { setScostamento(0); setEliminando(false); }, [etichetta]);

  // Una sola barra Elimina aperta alla volta.
  useEffect(() => {
    const chiudiAltri = (e) => { if (e.detail !== id) setScostamento((s) => (s < 0 ? 0 : s)); };
    window.addEventListener('swipe-elimina-aperto', chiudiAltri);
    return () => window.removeEventListener('swipe-elimina-aperto', chiudiAltri);
  }, [id]);

  useEffect(() => () => { if (timer.current) window.clearTimeout(timer.current); }, []);

  const elimina = (larghezza) => {
    if (eliminando) return;
    setEliminando(true);
    setTrascinando(false);
    setScostamento(-(larghezza || 400) - 24);
    timer.current = window.setTimeout(() => { if (onElimina) onElimina(); }, MOVIMENTO_RITORNO_MS);
  };

  const inizio = (e) => {
    if (eliminando) return;
    // Campi e pulsanti interni (grammi, ×) restano toccabili normalmente.
    if (e.target.closest && e.target.closest('input, textarea, select, button, a')) return;
    gesto.current = {
      id: e.pointerId,
      x: e.clientX,
      y: e.clientY,
      base: scostamento,
      larghezza: e.currentTarget.getBoundingClientRect().width,
      asse: null,
    };
  };

  const muovi = (e) => {
    const g = gesto.current;
    if (!g || e.pointerId !== g.id) return;
    const dx = e.clientX - g.x;
    const dy = e.clientY - g.y;
    if (!g.asse) {
      if (Math.abs(dx) < 8 && Math.abs(dy) < 8) return;
      // Gesto verticale: è scorrimento pagina/pull, non swipe.
      if (Math.abs(dy) >= Math.abs(dx)) { gesto.current = null; return; }
      g.asse = 'x';
      setTrascinando(true);
      try { e.currentTarget.setPointerCapture(e.pointerId); } catch { /* cattura non disponibile */ }
    }
    setScostamento(Math.max(-g.larghezza, Math.min(onDestra ? g.larghezza : 0, g.base + dx)));
  };

  const fine = (e) => {
    const g = gesto.current;
    gesto.current = null;
    if (!g || g.asse !== 'x') return;
    setTrascinando(false);
    sopprimiClick.current = Date.now();
    const sogliaEliminazione = Math.min(Math.max(120, g.larghezza * 0.55), g.larghezza * 0.8);
    if (scostamento <= -sogliaEliminazione) { elimina(g.larghezza); return; }
    // Swipe a destra oltre la soglia: commuta il FIX (fissa ai
    // grammi correnti oppure sblocca), la riga rientra.
    const sogliaDestra = Math.min(Math.max(90, g.larghezza * 0.35), g.larghezza * 0.6);
    if (onDestra && scostamento >= sogliaDestra) {
      setScostamento(0);
      timer.current = window.setTimeout(() => { onDestra(); }, MOVIMENTO_RITORNO_MS);
      return;
    }
    if (scostamento < -LARGHEZZA_ELIMINA / 2) {
      setScostamento(-LARGHEZZA_ELIMINA);
      window.dispatchEvent(new CustomEvent('swipe-elimina-aperto', { detail: id }));
    } else {
      setScostamento(0);
    }
  };

  const clickPrimoPiano = (e) => {
    // Tocco sulla riga aperta: si richiude senza attivare altro.
    if (aperto || Date.now() - sopprimiClick.current < 350) {
      e.preventDefault();
      e.stopPropagation();
      if (aperto) setScostamento(0);
    }
  };

  const larghezzaPulsante = Math.min(
    gesto.current?.larghezza || LARGHEZZA_ELIMINA,
    Math.max(LARGHEZZA_ELIMINA, -scostamento),
  );

  return (
    <div
      data-no-pull-refresh
      style={{ position: 'relative', overflow: 'hidden', borderRadius: raggio, ...stileContenitore }}
    >
      <div
        aria-hidden={!aperto}
        style={{
          position: 'absolute', inset: 0, background: 'transparent', borderRadius: raggio,
          display: 'flex', justifyContent: 'flex-end', alignItems: 'center',
          opacity: Math.min(1, Math.max(0, -scostamento / 40)),
          transition: trascinando ? 'none' : 'opacity var(--movimento-ritorno) ease',
        }}
      >
        <button
          type="button"
          aria-label={`Elimina ${etichetta || 'alimento'}`}
          tabIndex={aperto ? 0 : -1}
          onClick={() => { if (aperto) elimina(gesto.current?.larghezza); }}
          style={{
            // Cliccabile solo da aperta: a swipe parziale la parte
            // scoperta della striscia non deve eliminare.
            pointerEvents: aperto ? 'auto' : 'none',
            width: Math.max(0, larghezzaPulsante - 6), height: 'calc(100% - 6px)',
            marginRight: 3, boxSizing: 'border-box',
            background: 'var(--gradiente-bordeaux)', color: '#fff', border: 'none',
            borderRadius: 'var(--radius-tasto)',
            fontSize: 13, fontWeight: 800, cursor: 'pointer', padding: 0,
            transition: trascinando ? 'none' : 'width var(--movimento-ritorno) ease',
          }}
        >
          Elimina
        </button>
      </div>
      {onDestra && (
        <div
          aria-hidden="true"
          style={{
            position: 'absolute', inset: 0, background: 'transparent', borderRadius: raggio,
            display: 'flex', justifyContent: 'flex-start', alignItems: 'center',
            opacity: Math.min(1, Math.max(0, scostamento / 40)),
            transition: trascinando ? 'none' : 'opacity var(--movimento-ritorno) ease',
          }}
        >
          <span style={{ width: LARGHEZZA_DESTRA, color: '#4d0000', fontSize: 13, fontWeight: 800, textAlign: 'center' }}>
            {etichettaDestra}
          </span>
        </div>
      )}
      <div
        onPointerDown={inizio}
        onPointerMove={muovi}
        onPointerUp={fine}
        onPointerCancel={fine}
        onClickCapture={clickPrimoPiano}
        style={{
          position: 'relative', zIndex: 1, touchAction: 'pan-y',
          userSelect: 'none', WebkitUserSelect: 'none',
          transform: `translateX(${scostamento}px)`,
          opacity: eliminando ? 0.35 : 1,
          transition: trascinando ? 'none' : 'transform var(--movimento-ritorno) ease, opacity var(--movimento-ritorno) ease',
          ...stilePrimoPiano,
        }}
      >
        {children}
      </div>
    </div>
  );
}
