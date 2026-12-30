'use client';

import { useEffect, useLayoutEffect, useRef } from 'react';

// Ruota settimane del programma (scheda cliente, ANTEPRIMA CLIENTE
// ed editor, stessa grafica): SELEZIONA SETTIMANA centrata in alto,
// pillola bordeaux SEMPRE FERMA al centro e numeri che le scorrono
// dentro col dito (anche oltre la 6, due cifre comprese). Fuori
// dalla pillola solo numero nudo, piu piccolo e sbiadito ai lati.
// Al rilascio il numero piu vicino si aggancia al centro e la
// selezione cambia solo a scorrimento fermo; tocco diretto su un
// numero lo fa scorrere dentro la pillola. In stampa/PDF resta
// statico: selezionata in pillola bordeaux, altre solo numero.
const PASSO = 42;
const useEffettoLayout = typeof window !== 'undefined' ? useLayoutEffect : useEffect;

export default function SelezioneSettimana({ numeroSettimane, valore, onChange, nomeProgramma }) {
  const barraRef = useRef(null);
  const tracciaBiancaRef = useRef(null);
  const numeriScuriRef = useRef([]);
  const numeriBianchiRef = useRef([]);
  const timerFermoRef = useRef(null);
  const rafRef = useRef(null);
  const primaVoltaRef = useRef(true);
  const programmaticoRef = useRef(false);
  const toccoInAttesaRef = useRef(null);
  const toccoXRef = useRef(null);
  const ditoRef = useRef(false);
  const valoreRef = useRef(valore);
  const onChangeRef = useRef(onChange);
  valoreRef.current = valore;
  onChangeRef.current = onChange;

  const settimane = Array.from({ length: numeroSettimane }, (_, n) => n + 1);
  const valoreLimitato = Math.min(Math.max(valore, 1), Math.max(numeroSettimane, 1));

  // Numeri bianchi sincronizzati con lo scorrimento e ritagliati
  // dentro la pillola ferma; scala/opacita secondo la distanza dal
  // centro (centro grande, lati piccoli e sbiaditi, linea dritta).
  const aggiorna = () => {
    const barra = barraRef.current;
    if (!barra) return;
    const scorrimento = barra.scrollLeft;
    if (tracciaBiancaRef.current) {
      tracciaBiancaRef.current.style.transform = `translate3d(${6 - scorrimento}px, 0, 0)`;
    }
    settimane.forEach((settimana, indice) => {
      const distanza = Math.abs(indice - scorrimento / PASSO);
      const scala = Math.max(0.42, 1 - 0.2 * distanza);
      const scuro = numeriScuriRef.current[indice];
      if (scuro) {
        scuro.style.transform = `scale(${scala})`;
        scuro.style.opacity = String(1 - 0.22 * Math.min(distanza, 3));
      }
      const bianco = numeriBianchiRef.current[indice];
      if (bianco) bianco.style.transform = `scale(${scala})`;
    });
  };

  const settimanaAlCentro = () => {
    const barra = barraRef.current;
    if (!barra) return valoreRef.current;
    return Math.min(Math.max(Math.round(barra.scrollLeft / PASSO) + 1, 1), Math.max(numeroSettimane, 1));
  };

  // Selezione solo a scorrimento fermo: mai durante il passaggio.
  const fermo = () => {
    const barra = barraRef.current;
    if (!barra || ditoRef.current) return;
    aggiorna();
    const alCentro = settimanaAlCentro();
    const centrata = Math.abs(barra.scrollLeft - (alCentro - 1) * PASSO) < 2;
    if (programmaticoRef.current) {
      if (!centrata) {
        // Aggancio non ancora finito: ricontrolla tra poco.
        timerFermoRef.current = setTimeout(fermo, 180);
        return;
      }
      programmaticoRef.current = false;
      const attesa = toccoInAttesaRef.current;
      toccoInAttesaRef.current = null;
      if (attesa != null && attesa !== valoreRef.current) onChangeRef.current(attesa);
      return;
    }
    if (alCentro !== valoreRef.current) onChangeRef.current(alCentro);
  };

  const programmaFermo = () => {
    clearTimeout(timerFermoRef.current);
    timerFermoRef.current = setTimeout(fermo, 180);
  };

  const scorriA = (settimana, comportamento) => {
    const barra = barraRef.current;
    if (!barra) return;
    const destinazione = (settimana - 1) * PASSO;
    if (Math.abs(barra.scrollLeft - destinazione) < 1) {
      aggiorna();
      programmaFermo();
      return;
    }
    programmaticoRef.current = true;
    barra.scrollTo({ left: destinazione, behavior: comportamento });
    programmaFermo();
  };

  // Apertura e cambi esterni: settimana scelta al centro nella
  // pillola. Se il cambio viene dalla ruota e gia centrata, ferma.
  useEffettoLayout(() => {
    const barra = barraRef.current;
    if (!barra) return;
    const destinazione = (valoreLimitato - 1) * PASSO;
    if (!ditoRef.current && Math.abs(barra.scrollLeft - destinazione) >= 1) {
      programmaticoRef.current = true;
      barra.scrollTo({ left: destinazione, behavior: primaVoltaRef.current ? 'auto' : 'smooth' });
      programmaFermo();
    }
    primaVoltaRef.current = false;
    aggiorna();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [valoreLimitato, numeroSettimane]);

  useEffect(() => {
    const barra = barraRef.current;
    if (!barra) return undefined;
    const alFermo = () => {
      clearTimeout(timerFermoRef.current);
      fermo();
    };
    barra.addEventListener('scrollend', alFermo);
    window.addEventListener('resize', aggiorna);
    return () => {
      barra.removeEventListener('scrollend', alFermo);
      window.removeEventListener('resize', aggiorna);
      clearTimeout(timerFermoRef.current);
      cancelAnimationFrame(rafRef.current);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [numeroSettimane]);

  const alloScorrimento = () => {
    if (rafRef.current) return;
    rafRef.current = requestAnimationFrame(() => {
      rafRef.current = null;
      aggiorna();
    });
    programmaFermo();
  };

  const toccaNumero = (evento, settimana) => {
    // Trascinamento col dito: il click finale non deve selezionare.
    if (toccoXRef.current != null && Math.abs(evento.clientX - toccoXRef.current) > 8) return;
    if (settimana === valoreRef.current && Math.abs((barraRef.current?.scrollLeft || 0) - (settimana - 1) * PASSO) < 1) return;
    toccoInAttesaRef.current = settimana;
    scorriA(settimana, 'smooth');
  };

  return (
    <div className="selezione-settimana" role="group" aria-label={`Selezione settimana Programma ${nomeProgramma}`}>
      <div className="selezione-settimana-titolo">SELEZIONA SETTIMANA</div>
      <div className="selezione-settimana-ruota">
        <div
          className="selezione-settimana-barra"
          ref={barraRef}
          data-no-pull-refresh
          onScroll={alloScorrimento}
          onPointerDown={(evento) => {
            ditoRef.current = true;
            toccoXRef.current = evento.clientX;
            // Il dito prende la ruota: niente selezione programmata.
            programmaticoRef.current = false;
            toccoInAttesaRef.current = null;
          }}
          onPointerUp={() => { ditoRef.current = false; programmaFermo(); }}
          onPointerCancel={() => { ditoRef.current = false; programmaFermo(); }}
        >
          <div className="selezione-settimana-spaziatore" aria-hidden="true" />
          {settimane.map((settimana, indice) => (
            <button
              key={settimana}
              type="button"
              className={settimana === valoreLimitato ? 'selezione-settimana-numero attiva' : 'selezione-settimana-numero'}
              aria-label={`Settimana ${settimana}`}
              aria-pressed={settimana === valoreLimitato}
              onClick={(evento) => toccaNumero(evento, settimana)}
            >
              <span ref={(elemento) => { numeriScuriRef.current[indice] = elemento; }}>{settimana}</span>
            </button>
          ))}
          <div className="selezione-settimana-spaziatore" aria-hidden="true" />
        </div>
        <div className="selezione-settimana-pillola-ferma" aria-hidden="true" />
        <div className="selezione-settimana-numeri-pillola" aria-hidden="true">
          <div className="selezione-settimana-traccia" ref={tracciaBiancaRef}>
            {settimane.map((settimana, indice) => (
              <span key={settimana} ref={(elemento) => { numeriBianchiRef.current[indice] = elemento; }}>{settimana}</span>
            ))}
          </div>
        </div>
      </div>
    </div>
  );
}
