'use client';

import { useEffect, useRef, useState } from 'react';

// Testo su una riga: se esce dal riquadro (overflow reale) scorre da
// solo, pausa 500ms a fine testo, torna all'inizio, pausa 500ms e
// riparte. Si può anche afferrare col dito/mouse: finché resta
// premuto, anche fermo, lo scorrimento automatico non riprende; al
// rilascio pausa 500ms, poi riprende dalla posizione in cui si trova
// la scritta (se è a fine testo: torna all'inizio, pausa 500ms e
// riparte). Regola Vincenzo 2026-12-21: dito premuto = automatico
// totalmente annullato, fermo/direzione/limiti inclusi; solo il
// rilascio (pointerup) fa ripartire dopo 500ms. pointercancel e
// perdita cattura NON sono rilascio. Il requestAnimationFrame gira solo in fase di
// scorrimento, con attivo e overflow: le pause sono timer e senza
// overflow (o con attivo=false) non gira nulla.
const PAUSA_MS = 500;
const VELOCITA_PX_MS = 0.035;

export default function TestoScorrevole({ children, attivo = true, style, className }) {
  const contenitoreRef = useRef(null);
  const testoRef = useRef(null);
  const [scorrevole, setScorrevole] = useState(false);
  const statoRef = useRef({
    posizione: 0,
    massimo: 0,
    fase: 'fermo', // fermo | pausa-inizio | scorrimento | pausa-fine | ripresa | trascinamento
    frame: 0,
    timer: 0,
    ultimoFrame: 0,
    pointerId: null,
    ultimoX: 0,
    inizioX: 0,
    clicDaSopprimereFino: 0,
  });

  const applica = () => {
    if (testoRef.current) {
      testoRef.current.style.transform = `translateX(${-statoRef.current.posizione}px)`;
    }
  };

  const fermaAnimazione = () => {
    const stato = statoRef.current;
    if (stato.frame) cancelAnimationFrame(stato.frame);
    if (stato.timer) clearTimeout(stato.timer);
    stato.frame = 0;
    stato.timer = 0;
  };

  const puoScorrere = () => attivo && statoRef.current.massimo > 0;

  const vaiPausaInizio = () => {
    const stato = statoRef.current;
    fermaAnimazione();
    if (!puoScorrere()) {
      stato.fase = 'fermo';
      return;
    }
    stato.fase = 'pausa-inizio';
    stato.timer = setTimeout(() => {
      stato.timer = 0;
      avviaScorrimento();
    }, PAUSA_MS);
  };

  const vaiPausaFine = () => {
    const stato = statoRef.current;
    fermaAnimazione();
    if (!puoScorrere()) {
      stato.fase = 'fermo';
      return;
    }
    stato.fase = 'pausa-fine';
    stato.timer = setTimeout(() => {
      stato.timer = 0;
      stato.posizione = 0;
      applica();
      vaiPausaInizio();
    }, PAUSA_MS);
  };

  const passo = (ora) => {
    const stato = statoRef.current;
    stato.frame = 0;
    if (stato.fase !== 'scorrimento' || !puoScorrere()) return;
    const dt = Math.min(64, Math.max(0, ora - stato.ultimoFrame));
    stato.ultimoFrame = ora;
    stato.posizione = Math.min(stato.massimo, stato.posizione + dt * VELOCITA_PX_MS);
    applica();
    if (stato.posizione >= stato.massimo) vaiPausaFine();
    else stato.frame = requestAnimationFrame(passo);
  };

  const avviaScorrimento = () => {
    const stato = statoRef.current;
    fermaAnimazione();
    if (!puoScorrere()) {
      stato.fase = 'fermo';
      return;
    }
    if (stato.posizione >= stato.massimo) {
      vaiPausaFine();
      return;
    }
    stato.fase = 'scorrimento';
    stato.ultimoFrame = performance.now();
    stato.frame = requestAnimationFrame(passo);
  };

  // Dopo il rilascio del drag: pausa 500ms, poi riparte dalla
  // posizione raggiunta; se è a fine testo torna all'inizio e
  // attende altri 500ms prima di ripartire.
  const vaiRipresa = () => {
    const stato = statoRef.current;
    fermaAnimazione();
    if (!puoScorrere()) {
      stato.fase = 'fermo';
      return;
    }
    stato.fase = 'ripresa';
    stato.timer = setTimeout(() => {
      stato.timer = 0;
      if (stato.posizione >= stato.massimo) {
        stato.posizione = 0;
        applica();
        vaiPausaInizio();
      } else {
        avviaScorrimento();
      }
    }, PAUSA_MS);
  };

  // Misura l'overflow reale e reagisce solo alle transizioni:
  // overflow sparito -> tutto fermo e posizione azzerata; overflow
  // comparso da fermo -> pausa iniziale e scorrimento. Durante il
  // drag o le pause non tocca timer/frame in corso.
  const misura = () => {
    const contenitore = contenitoreRef.current;
    const testo = testoRef.current;
    if (!contenitore || !testo) return;
    const stato = statoRef.current;
    const eccedenza = testo.scrollWidth - contenitore.clientWidth;
    stato.massimo = attivo && eccedenza > 1 ? eccedenza : 0;
    setScorrevole((prima) => (prima === stato.massimo > 0 ? prima : stato.massimo > 0));
    testo.style.willChange = stato.massimo > 0 ? 'transform' : 'auto';
    contenitore.style.cursor = stato.massimo > 0 ? 'grab' : '';
    if (stato.posizione > stato.massimo) {
      stato.posizione = stato.massimo;
      applica();
    }
    if (stato.massimo === 0) {
      if (stato.fase !== 'trascinamento') {
        fermaAnimazione();
        stato.fase = 'fermo';
        stato.posizione = 0;
        applica();
      }
    } else if (stato.fase === 'fermo') {
      vaiPausaInizio();
    }
  };

  // Cambio children (o attivo): posizione azzerata e ciclo riavviato
  // da capo, con la pausa iniziale di 500ms se c'è overflow.
  useEffect(() => {
    const contenitore = contenitoreRef.current;
    const testo = testoRef.current;
    if (!contenitore || !testo) return undefined;
    const stato = statoRef.current;
    fermaAnimazione();
    stato.pointerId = null;
    stato.posizione = 0;
    stato.fase = 'fermo';
    applica();
    misura();
    const osservatore = typeof ResizeObserver !== 'undefined' ? new ResizeObserver(misura) : null;
    osservatore?.observe(contenitore);
    osservatore?.observe(testo);
    return () => {
      fermaAnimazione();
      osservatore?.disconnect();
    };
    // misura/fermaAnimazione/applica leggono solo ref e la prop attivo.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [attivo, children]);

  // Rilascio anche se la cattura si perde: solo pointerup chiude
  // il controllo manuale. touchmove non passivo: mentre il dito e'
  // sul testo la pagina non prende il gesto (niente pointercancel
  // da scroll/direzione) e il testo segue il dito.
  useEffect(() => {
    const contenitore = contenitoreRef.current;
    if (!contenitore) return undefined;
    const rilascia = (e) => {
      const stato = statoRef.current;
      if (stato.fase !== 'trascinamento' || e.pointerId !== stato.pointerId) return;
      stato.pointerId = null;
      if (Math.abs(e.clientX - stato.inizioX) > 4) stato.clicDaSopprimereFino = Date.now() + 350;
      vaiRipresa();
    };
    const bloccaScroll = (e) => {
      if (statoRef.current.fase === 'trascinamento') e.preventDefault();
    };
    window.addEventListener('pointerup', rilascia);
    contenitore.addEventListener('touchmove', bloccaScroll, { passive: false });
    return () => {
      window.removeEventListener('pointerup', rilascia);
      contenitore.removeEventListener('touchmove', bloccaScroll);
    };
    // vaiRipresa legge ref e prop attivo.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [attivo]);

  const iniziaTrascinamento = (e) => {
    const stato = statoRef.current;
    if (!attivo || stato.massimo <= 0 || !e.isPrimary) return;
    if (e.pointerType === 'mouse' && e.button !== 0) return;
    // Sotto controllo manuale finché non viene rilasciato: niente
    // rAF né timer, quindi anche tenuto fermo non riprende da solo.
    e.preventDefault();
    fermaAnimazione();
    stato.fase = 'trascinamento';
    stato.pointerId = e.pointerId;
    stato.ultimoX = e.clientX;
    stato.inizioX = e.clientX;
    stato.clicDaSopprimereFino = 0;
    try {
      e.currentTarget.setPointerCapture?.(e.pointerId);
    } catch {
      // Puntatore già rilasciato: il drag resta comunque tracciato
      // finché arrivano move/up su questo elemento.
    }
  };

  const trascina = (e) => {
    const stato = statoRef.current;
    if (stato.fase !== 'trascinamento' || e.pointerId !== stato.pointerId) return;
    // Incrementale: ai limiti il testo resta fermo, ma appena il
    // dito inverte direzione lo segue subito, senza zona morta.
    const delta = stato.ultimoX - e.clientX;
    stato.ultimoX = e.clientX;
    stato.posizione = Math.min(stato.massimo, Math.max(0, stato.posizione + delta));
    applica();
  };

  const fineTrascinamento = (e) => {
    const stato = statoRef.current;
    if (stato.fase !== 'trascinamento' || e.pointerId !== stato.pointerId) return;
    stato.pointerId = null;
    if (Math.abs(e.clientX - stato.inizioX) > 4) stato.clicDaSopprimereFino = Date.now() + 350;
    vaiRipresa();
  };

  // Trascinamento vero (oltre 4px): il click che segue il rilascio
  // non deve attivare il tasto che contiene il testo (es. testata
  // Alimentazione in HOME). Tocco semplice senza trascinamento:
  // click invariato.
  const bloccaClicDopoTrascinamento = (e) => {
    if (Date.now() < statoRef.current.clicDaSopprimereFino) {
      statoRef.current.clicDaSopprimereFino = 0;
      e.preventDefault();
      e.stopPropagation();
    }
  };

  return (
    <span
      ref={contenitoreRef}
      className={className}
      title={typeof children === 'string' ? children : undefined}
      onPointerDown={iniziaTrascinamento}
      onPointerMove={trascina}
      onPointerUp={fineTrascinamento}
      onClickCapture={bloccaClicDopoTrascinamento}
      onContextMenu={(e) => e.preventDefault()}
      data-no-pull-refresh={scorrevole ? '1' : undefined}
      data-testo-scorrevole={scorrevole ? '1' : undefined}
      draggable={false}
      style={{
        display: 'block',
        maxWidth: '100%',
        minWidth: 0,
        overflow: 'hidden',
        whiteSpace: 'nowrap',
        touchAction: scorrevole ? 'none' : 'pan-y',
        userSelect: 'none',
        WebkitUserSelect: 'none',
        WebkitTouchCallout: 'none',
        ...style,
      }}
    >
      <span ref={testoRef} style={{ display: 'inline-block', whiteSpace: 'nowrap', fontSize: 'inherit', lineHeight: 'inherit', WebkitTextSizeAdjust: 'none', textSizeAdjust: 'none' }}>
        {children}
      </span>
    </span>
  );
}
