'use client';

import { useEffect, useRef } from 'react';

// Barra settimane del programma (scheda cliente ed editor, stessa
// grafica): SELEZIONA SETTIMANA centrata in alto alla barra, numeri
// scorrevoli col dito anche oltre la 6, separatori tra i numeri e
// nessun bordo esterno. La settimana scelta resta sempre visibile.
export default function SelezioneSettimana({ numeroSettimane, valore, onChange, nomeProgramma }) {
  const barraRef = useRef(null);

  useEffect(() => {
    const barra = barraRef.current;
    const attivo = barra?.querySelector('[aria-pressed="true"]');
    if (!barra || !attivo) return;
    const inizio = attivo.offsetLeft;
    const fine = inizio + attivo.offsetWidth;
    if (inizio < barra.scrollLeft || fine > barra.scrollLeft + barra.clientWidth) {
      barra.scrollLeft = Math.max(0, inizio - (barra.clientWidth - attivo.offsetWidth) / 2);
    }
  }, [valore, numeroSettimane]);

  return (
    <div className="selezione-settimana" role="group" aria-label={`Selezione settimana Programma ${nomeProgramma}`}>
      <div className="selezione-settimana-titolo">SELEZIONA SETTIMANA</div>
      <div className="selezione-settimana-barra" ref={barraRef} data-no-pull-refresh>
        {Array.from({ length: numeroSettimane }, (_, n) => n + 1).map((settimana) => (
          <button
            key={settimana}
            type="button"
            className={settimana === valore ? 'selezione-settimana-numero attiva' : 'selezione-settimana-numero'}
            aria-label={`Settimana ${settimana}`}
            aria-pressed={settimana === valore}
            onClick={() => onChange(settimana)}
          >
            {settimana}
          </button>
        ))}
      </div>
    </div>
  );
}
