'use client';

import { useLayoutEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { Z_POPUP_SUL_POSTO, calcolaPosizionePopupSulPosto } from '../lib/popup-sul-posto';

// Unico contenitore per i pop-up a comparsa sul posto (regola
// fissa in lib/popup-sul-posto.js): portal su document.body,
// fixed ancorato al tasto (elemento o ref), segue lo scroll della
// pagina restando attaccato al tasto, si ribalta sopra se sotto
// non c'è spazio e non esce mai dai lati. Lo stile passato dal
// chiamante è la grafica di sempre (sfondo, bordi, ombra, misure);
// posizione e z-index li impone solo questa regola.
// children può essere una funzione ({ sopra }) per la freccina.
export default function PopupSulPosto({
  ancora, allineamento = 'sinistra', scarto = 7, stile, className, children, ...resto
}) {
  const ref = useRef(null);
  const [posizione, setPosizione] = useState(null);

  useLayoutEffect(() => {
    let frame = 0;
    const aggiorna = () => {
      cancelAnimationFrame(frame);
      frame = requestAnimationFrame(() => {
        const elementoAncora = ancora?.current || ancora;
        const elemento = ref.current;
        if (!elementoAncora?.getBoundingClientRect || !elemento) return;
        const r = elementoAncora.getBoundingClientRect();
        const nuova = calcolaPosizionePopupSulPosto({
          ancora: r,
          larghezza: elemento.offsetWidth,
          altezza: elemento.offsetHeight,
          larghezzaSchermo: window.innerWidth,
          altezzaSchermo: window.innerHeight,
          allineamento,
          scarto,
        });
        setPosizione((vecchia) => (
          vecchia && vecchia.left === nuova.left && vecchia.top === nuova.top && vecchia.sopra === nuova.sopra
            ? vecchia
            : nuova
        ));
      });
    };
    aggiorna();
    window.addEventListener('scroll', aggiorna, true);
    window.addEventListener('resize', aggiorna);
    return () => {
      cancelAnimationFrame(frame);
      window.removeEventListener('scroll', aggiorna, true);
      window.removeEventListener('resize', aggiorna);
    };
  }, [ancora, allineamento, scarto]);

  if (typeof document === 'undefined') return null;
  return createPortal(
    <div
      ref={ref}
      data-popup-sul-posto
      className={className}
      {...resto}
      style={{
        ...stile,
        position: 'fixed',
        left: posizione ? posizione.left : 0,
        top: posizione ? posizione.top : 0,
        right: 'auto',
        bottom: 'auto',
        zIndex: Z_POPUP_SUL_POSTO,
        visibility: posizione ? 'visible' : 'hidden',
      }}
    >
      {typeof children === 'function' ? children({ sopra: Boolean(posizione?.sopra) }) : children}
    </div>,
    document.body,
  );
}
