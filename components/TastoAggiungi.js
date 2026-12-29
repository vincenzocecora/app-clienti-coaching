'use client';

// Punto 11 — aggiunte: UNA sola regola in tutta l'app, vecchie
// definizioni separate eliminate (pannello coach, editor e
// Alimentazione). Tasto con scritta: fondo trasparente, tratteggio
// 2px, angoli 8, altezza 30 e font 12 unici, testo grassetto.
// Variante bordeaux di sistema #4d0000 (+ Nuova, editor e tasto
// "+" alimento); variante grigia di sistema, testo #555 e
// tratteggio #888, solo per "+ Aggiungi pasto" e "+ Crea alimento"
// come confermato da Vincenzo. Il tasto "+" alimento resta alto
// 31 come il campo ricerca a fianco.
export const stileTastoAggiungi = {
  height: 30,
  minHeight: 30,
  boxSizing: 'border-box',
  background: 'transparent',
  color: '#4d0000',
  border: '2px dashed #4d0000',
  borderRadius: 'var(--radius-tasto)',
  padding: '4px 8px',
  fontSize: 12,
  lineHeight: 1.2,
  fontWeight: 700,
  cursor: 'pointer',
};

export const stileTastoAggiungiGrigio = {
  ...stileTastoAggiungi,
  color: '#fff',
  border: '2px dashed #D8D8D8',
};

export const stileTastoAggiungiPiu = {
  ...stileTastoAggiungi,
  height: 31,
  minHeight: 31,
  width: 36,
  flex: '0 0 36px',
  padding: '2px 4px',
  fontSize: 13,
  fontWeight: 800,
  textAlign: 'center',
  justifyContent: 'center',
};

export default function TastoAggiungi({ variante = 'bordeaux', style, children, ...props }) {
  return (
    <button
      type="button"
      {...props}
      style={{ ...(variante === 'grigio' ? stileTastoAggiungiGrigio : stileTastoAggiungi), ...style }}
    >
      {children}
    </button>
  );
}
