'use client';

import { useEffect, useLayoutEffect, useRef, useState } from 'react';
import { durataTendinaMs } from '../lib/movimenti';

const useEffettoLayout = typeof window !== 'undefined' ? useLayoutEffect : useEffect;

// Tendina leggera: il contenuto di una tendina chiusa non sta nel
// DOM (niente select alimenti da ~1320 option per pasto chiuso in
// Generatore unico, niente righe clienti/chat nascoste nel pannello) e
// non è focusabile. Si monta all'apertura e si smonta a chiusura
// finita. Velocita uniforme (approvato Vincenzo 2026-12-26): a
// ogni apertura e chiusura la durata viene calcolata
// dall'altezza reale del contenuto (240-450 ms, lib/movimenti.js)
// e impostata in --durata-tendina sul contenitore pillola-
// riquadro (o sulla griglia se non c'e), cosi altezza e morph
// pillola-riquadro si muovono insieme con la stessa durata e la
// velocita percepita e uguale per una riga o molte righe: se le
// righe aumentano, la durata aumenta da sola fino al tetto.
// In apertura il contenuto nasce chiuso e la classe aperta entra
// subito dopo il primo layout, in chiusura resta montato finché
// l'animazione non è finita. Riaprire durante la chiusura tiene
// contenuto e stato; lo stato che vive fuori dalla tendina
// (ricerca/grammi Generatore unico, bozze chat, note) resta quello di
// sempre perché sta nei componenti genitori.
export default function Tendina({ aperto, children, style, className, onChiusuraCompleta }) {
  const [montato, setMontato] = useState(aperto);
  const [classeAperta, setClasseAperta] = useState(aperto);
  const ref = useRef(null);
  const refInterno = useRef(null);
  const onChiusuraCompletaRef = useRef(onChiusuraCompleta);
  useEffect(() => { onChiusuraCompletaRef.current = onChiusuraCompleta; });

  // Montaggio sincrono all'apertura: contenuto e ref (es. thread
  // chat da scorrere in fondo) esistono nello stesso commit in cui
  // la tendina si apre, come quando era sempre montato.
  if (aperto && !montato) setMontato(true);

  // Misura l'altezza reale del contenuto e imposta la durata
  // proporzionale prima che la classe aperta cambi, cosi la
  // transizione parte gia con la durata giusta in apertura e
  // in chiusura. La variabile va sul contenitore pillola-
  // riquadro quando la tendina ne e figlia diretta (HOME,
  // Alimentazione, Chat, riga cliente coach, pasti, Giornate
  // salvate): morph, anello bordo, fondo argento e testata
  // pasto la ereditano e restano sincronizzati. Altrimenti va
  // sulla griglia stessa, senza toccare tendine sorelle o
  // contenitori condivisi (es. elenco clienti coach).
  const impostaDurata = () => {
    const griglia = ref.current;
    if (!griglia) return durataTendinaMs(0);
    const altezza = refInterno.current ? refInterno.current.scrollHeight : 0;
    const durata = durataTendinaMs(altezza);
    const genitore = griglia.parentElement;
    const bersaglio = genitore && genitore.classList.contains('tendina-pillola-riquadro') ? genitore : griglia;
    bersaglio.style.setProperty('--durata-tendina', `${durata}ms`);
    return durata;
  };

  useEffect(() => {
    if (aperto || !montato) return undefined;
    const durata = impostaDurata();
    if (ref.current) void ref.current.offsetHeight;
    setClasseAperta(false);
    const timer = setTimeout(() => { setMontato(false); onChiusuraCompletaRef.current?.(); }, durata + 10);
    return () => clearTimeout(timer);
    // impostaDurata legge solo ref: stessa misura a ogni chiusura.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [aperto]);

  // Apertura: contenuto appena montato a tendina chiusa (0fr),
  // durata misurata sul contenuto reale, poi classe aperta prima
  // del paint, così la transizione parte da 0 come quando il
  // contenuto era sempre montato.
  useEffettoLayout(() => {
    if (!aperto || !montato) return;
    impostaDurata();
    if (classeAperta) return;
    if (ref.current) void ref.current.offsetHeight;
    setClasseAperta(true);
    // impostaDurata legge solo ref: stessa misura a ogni apertura.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [aperto, montato, classeAperta]);

  // Chiusa o in chiusura: niente focus/click dentro, anche da
  // tastiera, finché il contenuto è ancora nel DOM per animare.
  useEffect(() => {
    if (ref.current) ref.current.inert = !aperto;
  }, [aperto, montato]);

  return (
    <div ref={ref} className={`tendina-griglia${classeAperta ? ' aperta' : ''}${className ? ` ${className}` : ''}`} style={style} aria-hidden={!aperto}>
      <div ref={refInterno} className="tendina-interno">{montato ? children : null}</div>
    </div>
  );
}
