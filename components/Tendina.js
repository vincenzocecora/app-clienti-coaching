'use client';

import { useEffect, useLayoutEffect, useRef, useState } from 'react';
import { MOVIMENTO_TENDINA_MS } from '../lib/movimenti';

const useEffettoLayout = typeof window !== 'undefined' ? useLayoutEffect : useEffect;

// Tendina leggera: il contenuto di una tendina chiusa non sta nel
// DOM (niente select alimenti da ~1320 option per pasto chiuso in
// Generatore unico, niente righe clienti/chat nascoste nel pannello) e
// non è focusabile. Si monta all'apertura e si smonta a chiusura
// finita, con la stessa animazione grid della scala movimenti
// unica (--movimento-tendina in globals.css): in
// apertura il contenuto nasce chiuso e la classe aperta entra
// subito dopo il primo layout, in chiusura resta montato finché
// l'animazione non è finita. Riaprire durante la chiusura tiene
// contenuto e stato; lo stato che vive fuori dalla tendina
// (ricerca/grammi Generatore unico, bozze chat, note) resta quello di
// sempre perché sta nei componenti genitori.
export default function Tendina({ aperto, children, style, className }) {
  const [montato, setMontato] = useState(aperto);
  const [classeAperta, setClasseAperta] = useState(aperto);
  const ref = useRef(null);

  // Montaggio sincrono all'apertura: contenuto e ref (es. thread
  // chat da scorrere in fondo) esistono nello stesso commit in cui
  // la tendina si apre, come quando era sempre montato.
  if (aperto && !montato) setMontato(true);

  useEffect(() => {
    if (aperto) return undefined;
    setClasseAperta(false);
    const timer = setTimeout(() => setMontato(false), MOVIMENTO_TENDINA_MS + 10);
    return () => clearTimeout(timer);
  }, [aperto]);

  // Apertura: contenuto appena montato a tendina chiusa (0fr), poi
  // classe aperta prima del paint, così la transizione parte da 0
  // come quando il contenuto era sempre montato.
  useEffettoLayout(() => {
    if (!aperto || !montato || classeAperta) return;
    if (ref.current) void ref.current.offsetHeight;
    setClasseAperta(true);
  }, [aperto, montato, classeAperta]);

  // Chiusa o in chiusura: niente focus/click dentro, anche da
  // tastiera, finché il contenuto è ancora nel DOM per animare.
  useEffect(() => {
    if (ref.current) ref.current.inert = !aperto;
  }, [aperto, montato]);

  return (
    <div ref={ref} className={`tendina-griglia${classeAperta ? ' aperta' : ''}${className ? ` ${className}` : ''}`} style={style} aria-hidden={!aperto}>
      <div className="tendina-interno">{montato ? children : null}</div>
    </div>
  );
}
