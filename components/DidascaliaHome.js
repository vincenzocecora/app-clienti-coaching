'use client';

// Didascalia HOME corta e ferma (2026-12-29): unico componente per
// Programmazioni, Alimentazione, Andamento peso e Chat. Una riga
// intera visibile, niente scorrimento: i testi corti approvati
// stanno tutti nella riga. Carattere 12px diretto sull'elemento,
// bianco sulle card bordeaux, spazio a destra per l'icona.
export default function DidascaliaHome({ children, colore = '#fff' }) {
  return (
    <div
      style={{
        marginTop: 2,
        marginRight: 48,
        color: colore,
        fontSize: 12,
        fontWeight: 400,
        lineHeight: 1.35,
        letterSpacing: 0,
        whiteSpace: 'nowrap',
        overflow: 'hidden',
        WebkitTextSizeAdjust: 'none',
        textSizeAdjust: 'none',
      }}
    >
      {children}
    </div>
  );
}
