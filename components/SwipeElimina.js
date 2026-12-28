'use client';

import { useEffect, useId, useRef, useState } from 'react';
import { MOVIMENTO_RITORNO_MS } from '../lib/movimenti';
import { LARGHEZZA_ELIMINA_SWIPE, decisioneClickPrimoPiano, decisioneFineSwipe } from '../lib/swipe-elimina-logica';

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
//
// Correzione tap Elimina (Vincenzo 2026-12-28): stato aperto
// esplicito impostato a fine gesto (non derivato dallo
// scostamento durante la transizione), scostamento finale
// calcolato dall'evento di rilascio, pillola SOPRA il primo
// piano solo nella striscia scoperta con area di tocco piena
// (84px x tutta la riga), attivazione su pointerup + click con
// guardia anti-doppio, click sintetico post-swipe soppresso
// senza richiudere la riga.
const LARGHEZZA_ELIMINA = LARGHEZZA_ELIMINA_SWIPE;
const LARGHEZZA_DESTRA = 132;

export default function SwipeElimina({ onElimina, onDestra, etichettaDestra = 'Annulla fissaggio', etichetta, raggio = 6, stileContenitore, stilePrimoPiano, children }) {
  const id = useId();
  const [scostamento, setScostamento] = useState(0);
  const [aperto, setAperto] = useState(false);
  const [trascinando, setTrascinando] = useState(false);
  const [eliminando, setEliminando] = useState(false);
  const gesto = useRef(null);
  const apertoRef = useRef(false);
  const scostamentoRef = useRef(0);
  const eliminandoRef = useRef(false);
  const larghezzaRef = useRef(0);
  const fineSwipeRef = useRef(0);
  const timer = useRef(null);

  const impostaScostamento = (valore) => {
    scostamentoRef.current = valore;
    setScostamento(valore);
  };
  const impostaAperto = (valore) => {
    apertoRef.current = valore;
    setAperto(valore);
  };
  const chiudi = () => {
    impostaAperto(false);
    impostaScostamento(0);
  };

  // Nuovo alimento nella stessa posizione (es. dopo un'eliminazione):
  // si riparte chiuso.
  useEffect(() => {
    impostaAperto(false);
    impostaScostamento(0);
    eliminandoRef.current = false;
    setEliminando(false);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [etichetta]);

  // Una sola barra Elimina aperta alla volta.
  useEffect(() => {
    const chiudiAltri = (e) => { if (e.detail !== id && scostamentoRef.current < 0) chiudi(); };
    window.addEventListener('swipe-elimina-aperto', chiudiAltri);
    return () => window.removeEventListener('swipe-elimina-aperto', chiudiAltri);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [id]);

  useEffect(() => () => { if (timer.current) window.clearTimeout(timer.current); }, []);

  const elimina = (larghezza) => {
    if (eliminandoRef.current) return;
    eliminandoRef.current = true;
    setEliminando(true);
    setTrascinando(false);
    impostaScostamento(-(larghezza || larghezzaRef.current || 400) - 24);
    timer.current = window.setTimeout(() => { if (onElimina) onElimina(); }, MOVIMENTO_RITORNO_MS);
  };

  const inizio = (e) => {
    if (eliminandoRef.current) return;
    // Campi e pulsanti interni (grammi, ×) restano toccabili normalmente.
    if (e.target.closest && e.target.closest('input, textarea, select, button, a')) return;
    gesto.current = {
      id: e.pointerId,
      x: e.clientX,
      y: e.clientY,
      base: apertoRef.current ? -LARGHEZZA_ELIMINA : scostamentoRef.current,
      larghezza: e.currentTarget.getBoundingClientRect().width,
      asse: null,
    };
    larghezzaRef.current = gesto.current.larghezza;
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
    impostaScostamento(Math.max(-g.larghezza, Math.min(onDestra ? g.larghezza : 0, g.base + dx)));
  };

  const fine = (e) => {
    const g = gesto.current;
    gesto.current = null;
    if (!g || g.asse !== 'x') return;
    setTrascinando(false);
    fineSwipeRef.current = Date.now();
    try { e.currentTarget.releasePointerCapture(e.pointerId); } catch { /* cattura già rilasciata */ }
    // Scostamento finale dall'evento di rilascio, mai dallo stato.
    const finale = Math.max(-g.larghezza, Math.min(onDestra ? g.larghezza : 0, g.base + (e.clientX - g.x)));
    const decisione = decisioneFineSwipe({ finale, larghezza: g.larghezza, conDestra: !!onDestra });
    if (decisione === 'elimina') { elimina(g.larghezza); return; }
    if (decisione === 'destra') {
      chiudi();
      timer.current = window.setTimeout(() => { onDestra(); }, MOVIMENTO_RITORNO_MS);
      return;
    }
    if (decisione === 'aperto') {
      impostaAperto(true);
      impostaScostamento(-LARGHEZZA_ELIMINA);
      window.dispatchEvent(new CustomEvent('swipe-elimina-aperto', { detail: id }));
    } else {
      chiudi();
    }
  };

  const clickPrimoPiano = (e) => {
    const decisione = decisioneClickPrimoPiano({
      aperto: apertoRef.current,
      msDaFineSwipe: Date.now() - fineSwipeRef.current,
    });
    if (decisione === 'passa') return;
    e.preventDefault();
    e.stopPropagation();
    if (decisione === 'chiudi') chiudi();
  };

  const larghezzaPulsante = Math.min(
    larghezzaRef.current || LARGHEZZA_ELIMINA,
    Math.max(0, -scostamento),
  );
  const pillolaAttiva = aperto && !eliminando;

  return (
    <div
      data-no-pull-refresh
      style={{ position: 'relative', overflow: 'hidden', borderRadius: raggio, ...stileContenitore }}
    >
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
      <button
        type="button"
        aria-label={`Elimina ${etichetta || 'alimento'}`}
        aria-hidden={!pillolaAttiva}
        tabIndex={pillolaAttiva ? 0 : -1}
        onPointerDown={(e) => { e.stopPropagation(); }}
        onPointerUp={(e) => {
          e.stopPropagation();
          if (apertoRef.current && !eliminandoRef.current) elimina(larghezzaRef.current);
        }}
        onClick={(e) => {
          e.stopPropagation();
          if (apertoRef.current && !eliminandoRef.current) elimina(larghezzaRef.current);
        }}
        style={{
          // Sopra il primo piano solo nella striscia scoperta,
          // area di tocco piena: 84px x tutta l'altezza riga.
          position: 'absolute', right: 0, top: 0, zIndex: 2,
          pointerEvents: pillolaAttiva ? 'auto' : 'none',
          width: larghezzaPulsante, height: '100%',
          margin: 0, boxSizing: 'border-box',
          background: 'transparent', border: 'none',
          cursor: 'pointer', padding: 3,
          opacity: Math.min(1, Math.max(0, -scostamento / 40)),
          transition: trascinando ? 'none' : 'width var(--movimento-ritorno) ease, opacity var(--movimento-ritorno) ease',
        }}
      >
        <span
          style={{
            display: 'flex', alignItems: 'center', justifyContent: 'center',
            width: '100%', height: '100%', boxSizing: 'border-box',
            background: 'var(--gradiente-bordeaux)', color: '#fff',
            borderRadius: 'var(--radius-tasto)',
            fontSize: 13, fontWeight: 800, whiteSpace: 'nowrap', overflow: 'hidden',
          }}
        >
          Elimina
        </span>
      </button>
    </div>
  );
}
