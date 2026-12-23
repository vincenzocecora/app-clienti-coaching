'use client';

// Punto 20 — simboli eliminazione: UN solo componente e UNA sola
// regola in tutta l'app, vecchie definizioni separate eliminate
// (chat, pesi, macro feedback, editor, Alimentazione, calendario
// COACH, promemoria peso, note). Simbolo unico × per ogni
// eliminazione; il vecchio ✕ della programmazione e' eliminato.
// Due sole misure dichiarate secondo la riga: compatta 11 (chat,
// righe editor, note compatte) e riga 15 (pesi, macro feedback,
// Alimentazione, calendario, promemoria, programmazione, note
// normali). La × si adatta alla riga senza cambiarne lo spessore
// (lineHeight 1, altezza 1em nella compatta, niente minimi).
// Colore secondo il fondo, non secondo la schermata: bordeaux di
// sistema #4d0000 su chiaro, bianco su bordeaux; grigio attenuato
// #888 solo per lo storico calendario. Ruoli separati dichiarati:
// svuota ricerca × 15 grigia perche' non elimina; chiusura
// calendario × 20 bordeaux perche' chiude, non elimina.
const MISURE = {
  compatta: 11,
  riga: 15,
  svuota: 15,
  chiusura: 20,
};

export default function TastoX({ variante = 'riga', suBordeaux = false, attenuata = false, style, ...props }) {
  const compatta = variante === 'compatta';
  const colore = suBordeaux
    ? '#fff'
    : attenuata || variante === 'svuota'
      ? '#888'
      : '#4d0000';
  return (
    <button
      type="button"
      data-tasto-x={variante}
      style={{
        background: 'none',
        border: 'none',
        color: colore,
        fontSize: MISURE[variante] ?? MISURE.riga,
        fontWeight: compatta ? 800 : 700,
        lineHeight: 1,
        cursor: 'pointer',
        padding: compatta ? '0 3px' : '0 2px',
        flexShrink: 0,
        ...(compatta
          ? {
              width: 'auto',
              minWidth: 0,
              height: '1em',
              minHeight: 0,
              display: 'inline-flex',
              alignItems: 'center',
              justifyContent: 'center',
              verticalAlign: 'middle',
            }
          : null),
        ...style,
      }}
      {...props}
    >
      ×
    </button>
  );
}
