'use client';
import { useEffect, useRef, useSyncExternalStore } from 'react';
import {
  alternaTimer,
  caricaTimer,
  formattaTimer,
  fotoTimer,
  impostaMinutiPausaTimer,
  impostaPosizionePopupTimer,
  impostaTimer,
  iscriviTimer,
  minutiSecondiTimer,
  posizionePopupDaSwipe,
  resettaTimer,
  SECONDI_TIMER,
  segnaNormaleVisibile,
  valoriSecondiRotellaTimer,
} from '../lib/timer-allenamento';
import { GRADIENTE_BORDEAUX } from '../lib/gradiente-bordeaux';
import { avviaSincronizzazioneNotificaTimer } from '../lib/notifica-timer-allenamento-client';

function useTimer() {
  useEffect(() => {
    caricaTimer();
    // Push fine recupero separata: programma/annulla pre-scadenza e
    // ack suonato solo primo piano, anche fuori programmazione.
    avviaSincronizzazioneNotificaTimer();
  }, []);
  return useSyncExternalStore(iscriviTimer, fotoTimer, fotoTimer);
}

function RotellaTimer({ valore, valori, onChange, etichetta, bloccata = false }) {
  const ref = useRef(null);
  const allineamento = useRef(null);
  // Valore mostrato in grande: quello esatto, sempre tra le
  // fermate (in pausa la rotella secondi include il secondo
  // rimasto preciso, niente snap al quarto vicino).
  const evidenziato = valori.includes(valore) ? valore : valori[0];
  // Allinea la rotella solo se il valore è cambiato da fuori
  // (ripristino salvato, inizio/fine countdown, pausa): mentre
  // l'utente scorre, posizione e valore coincidono già e non si
  // combatte col dito. L'allineamento da codice non deve far
  // scattare onChange, altrimenti la pausa si azzererebbe.
  useEffect(() => {
    if (!ref.current) return;
    const idx = Math.round(ref.current.scrollTop / 24);
    if (valori[idx] !== evidenziato) {
      const destinazione = valori.indexOf(evidenziato) * 24;
      if (ref.current.scrollTop !== destinazione) {
        allineamento.current = destinazione;
        ref.current.scrollTop = destinazione;
      }
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [valore, valori.length]);
  return (
    <span data-rotella-timer="1" ref={ref} aria-label={etichetta}
      onScroll={(e) => {
        // Allineamento da codice in corso: ignora ogni evento
        // intermedio finché la rotella non è a destinazione,
        // altrimenti uno scroll a metà strada farebbe scattare
        // onChange e reimposterebbe il tempo (pausa a 58 -> 45).
        if (allineamento.current != null) {
          if (e.currentTarget.scrollTop === allineamento.current) allineamento.current = null;
          return;
        }
        if (bloccata) return;
        const idx = Math.max(0, Math.min(valori.length - 1, Math.round(e.currentTarget.scrollTop / 24)));
        const v = valori[idx];
        if (v !== valore) onChange(v);
      }}
      style={{ display: 'inline-block', width: 42, height: 34, overflowY: bloccata ? 'hidden' : 'auto', scrollSnapType: 'y mandatory', overscrollBehavior: 'contain', touchAction: bloccata ? 'none' : 'pan-y', background: '#F2F2F2', borderRadius: 6, scrollbarWidth: 'none', verticalAlign: 'middle' }}>
      <span style={{ display: 'block', height: 5 }} />
      {valori.map((n) => (
        <span key={n} style={{ display: 'block', height: 24, lineHeight: '24px', textAlign: 'center', scrollSnapAlign: 'center', fontSize: n === evidenziato ? 18 : 9.5, fontWeight: 800, color: n === evidenziato ? '#4d0000' : '#c9c9c9' }}>{String(n).padStart(2, '0')}</span>
      ))}
      <span style={{ display: 'block', height: 5 }} />
    </span>
  );
}

const btn = { background: '#fff', color: '#4d0000', border: 'none', borderRadius: 'var(--radius-tasto)', width: 30, height: 28, fontWeight: 800, cursor: 'pointer', padding: 0, flexShrink: 0 };
// In barra Allenamento play/reset sono bordeaux con contorno e
// simboli bianchi (anteprima approvata); nel pop-up restano bianchi.
const btnBarra = { ...btn, background: GRADIENTE_BORDEAUX, color: '#fff', border: '1.5px solid #fff', boxSizing: 'border-box' };

// Unico tasto switch play/pausa, uguale in barra e pop-up: play
// parte e compare pausa (due lineette); pausa ferma ai secondi
// rimasti e compare play. Niente tasto stop. Icone SVG con lo
// stesso rilievo: pausa in rilievo esattamente come play.
const rilievoIcona = 'drop-shadow(1px 1.5px 1px rgba(0,0,0,.45)) drop-shadow(-.5px -.5px 0 rgba(255,255,255,.55))';
function TastoPlayPausa({ stato, altezza = 28, dimensioneIcona = 15, stile, coloreIcona = '#4d0000' }) {
  const inPausa = stato === 'in-corso' || stato === 'finito';
  return (
    <button type="button" data-bounce="0" onClick={alternaTimer} style={{ ...btn, ...stile, height: altezza, display: 'inline-flex', alignItems: 'center', justifyContent: 'center' }} aria-label={inPausa ? 'Pausa timer' : 'Start timer'}>
      <svg aria-hidden="true" width={dimensioneIcona} height={dimensioneIcona} viewBox="0 0 24 24" fill={coloreIcona} style={{ display: 'block', filter: rilievoIcona }}>
        {inPausa
          ? <><rect x="5" y="4" width="5" height="16" rx="1" /><rect x="14" y="4" width="5" height="16" rx="1" /></>
          : <path d="M7 4.5v15l13-7.5z" />}
      </svg>
    </button>
  );
}

// Visualizzazione normale sulla programmazione (barra Allenamento).
// Solo le rotelle minuti/secondi: si regolano da fermo/in pausa e
// partendo diventano il countdown, senza numero separato. In corso
// e finito sono bloccate al dito così seguono solo il conteggio.
// Riquadri e tasti alti 34px, centrati nella barra (42px: icona
// refresh 22 + padding 10+10); numeri selezionati grandi (18,
// righe rotella 24) quasi a riempire il riquadro, valori vicini
// appena accennati, simboli grandi (due punti 16, play/pausa 20,
// reset 20); margine verticale -10 compensa il padding della
// barra senza allungarla. Spazio secondi-play uguale a quello
// minuti-secondi (gap 4 + due punti larghi 8 + gap 4 = 16:
// marginLeft 12 sul play oltre al gap 4), play/reset vicini
// (gap 4) bordeaux con contorno e simboli bianchi.
// Pop-up fuori programmazione invariato.
export default function TimerAllenamento() {
  const timer = useTimer();
  useEffect(() => {
    segnaNormaleVisibile(true);
    return () => segnaNormaleVisibile(false);
  }, []);
  const finito = timer.stato === 'finito';
  const { minuti, secondi } = minutiSecondiTimer(timer);
  const bloccate = timer.stato === 'in-corso' || finito;
  return (
    <span className={finito ? 'timer-allenamento-finito' : undefined} style={{ display: 'inline-flex', alignItems: 'center', gap: 4, height: 42, margin: '-10px 0', borderRadius: 6, padding: '0 2px', background: finito ? undefined : 'transparent' }}>
      <RotellaTimer valore={minuti} valori={[0, 1, 2, 3, 4, 5, 6, 7, 8, 9, 10]} etichetta="Minuti timer" bloccata={bloccate} onChange={(v) => (timer.stato === 'pausa' ? impostaMinutiPausaTimer(v, secondi) : impostaTimer(v, secondi))} />
      <span style={{ color: '#fff', fontWeight: 800, fontSize: 16, lineHeight: 1, width: 8, textAlign: 'center' }}>:</span>
      {/* Secondi selezionabili solo 00-15-30-45; in corso/finito
          la rotella è bloccata e mostra il countdown secondo per
          secondo (tutti e 60). In pausa mostra il secondo esatto
          rimasto tra i quarti e lo conserva: reimposta solo se
          l'utente scorre fino a un quarto. */}
      <RotellaTimer valore={secondi} valori={valoriSecondiRotellaTimer(timer.stato, secondi)} etichetta="Secondi timer" bloccata={bloccate} onChange={(v) => { if (SECONDI_TIMER.includes(v)) impostaTimer(minuti, v); }} />
      <TastoPlayPausa stato={timer.stato} altezza={34} dimensioneIcona={20} stile={{ ...btnBarra, marginLeft: 12 }} coloreIcona="#fff" />
      <button type="button" data-bounce="0" onClick={resettaTimer} style={{ ...btnBarra, height: 34, fontSize: 20 }} aria-label="Reset timer">↺</button>
    </span>
  );
}

// Fuori dalla programmazione: piccolo pop-up sopra ogni cosa,
// finché il timer è attivo/finito. Parte dal bordo inferiore
// dell'app, senza riferimento ad alcuna barra: swipe col dito
// sul pop-up verso l'alto lo sposta sotto il bordo superiore,
// swipe verso il basso lo riporta sul bordo inferiore. Dito sul
// pop-up: niente pull-to-refresh (data-no-pull-refresh); fuori
// dal pop-up il refresh tirando giù resta quello di sempre. In pausa il pop-up
// resta; col reset (stato fermo) scompare. Sulla programmazione
// non compare (lì c'è quello normale).
export function TimerAllenamentoPopup() {
  const timer = useTimer();
  const gesto = useRef(null);
  const attivo = timer.stato === 'in-corso' || timer.stato === 'pausa' || timer.stato === 'finito';
  const mostra = attivo && !timer.normaleVisibile;
  if (!mostra) return null;
  const finito = timer.stato === 'finito';
  const basso = timer.posizionePopup === 'basso';

  const inizioGesto = (e) => {
    gesto.current = { id: e.pointerId, x: e.clientX, y: e.clientY, swipe: false };
  };
  const muoviGesto = (e) => {
    const g = gesto.current;
    if (!g || g.id !== e.pointerId || g.swipe) return;
    const dy = e.clientY - g.y;
    const dx = e.clientX - g.x;
    // Solo swipe verticale: quello orizzontale resta alle pagine.
    if (Math.abs(dy) <= Math.abs(dx)) return;
    const posizione = posizionePopupDaSwipe(dy);
    if (!posizione) return;
    g.swipe = true;
    impostaPosizionePopupTimer(posizione);
  };
  const fineGesto = (e) => {
    const g = gesto.current;
    if (!g || g.id !== e.pointerId) return;
    // Lo swipe non deve premere play/pausa o reset al rilascio.
    if (g.swipe && e.type !== 'pointercancel') gesto.current = { ...g, bloccaClick: true };
    else gesto.current = null;
  };
  const bloccaClickDopoSwipe = (e) => {
    if (!gesto.current?.bloccaClick) return;
    gesto.current = null;
    e.preventDefault();
    e.stopPropagation();
  };

  return (
    <div
      role="timer"
      aria-label={`Timer allenamento ${formattaTimer(timer.rimasti)}`}
      data-no-pull-refresh="1"
      className={`no-stampa timer-allenamento-popup${basso ? ' timer-allenamento-popup-basso' : ''}${finito ? ' timer-allenamento-finito' : ''}`}
      onPointerDown={inizioGesto}
      onPointerMove={muoviGesto}
      onPointerUp={fineGesto}
      onPointerCancel={fineGesto}
      onClickCapture={bloccaClickDopoSwipe}
      style={{
        position: 'fixed',
        left: '50%',
        transform: 'translateX(-50%)',
        zIndex: 1000,
        display: 'inline-flex',
        alignItems: 'center',
        gap: 6,
        height: 40,
        boxSizing: 'border-box',
        background: finito ? undefined : GRADIENTE_BORDEAUX,
        color: '#fff',
        borderRadius: 10,
        padding: '6px 8px',
        boxShadow: '0 6px 18px rgba(0,0,0,.35)',
        whiteSpace: 'nowrap',
        touchAction: 'none',
        overscrollBehavior: 'none',
        userSelect: 'none',
        WebkitUserSelect: 'none',
      }}
    >
      <span style={{ fontWeight: 800, fontSize: 15, minWidth: 44, textAlign: 'center' }}>{formattaTimer(timer.rimasti)}</span>
      <TastoPlayPausa stato={timer.stato} />
      <button type="button" data-bounce="0" onClick={resettaTimer} style={btn} aria-label="Reset timer">↺</button>
    </div>
  );
}
