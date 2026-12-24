'use client';

import TestoScorrevole from './TestoScorrevole';

// Didascalia HOME rifatta da capo (2026-12-24): unico componente per
// Programmazioni, Alimentazione, Andamento peso e Chat, unico rigo
// scorrevole con le stesse impostazioni degli altri testi
// scorrevoli. Carattere piccolo come prima (12px) impostato
// direttamente sull'elemento, come le didascalie originali, senza
// classi CSS: sul telefono la regola in foglio di stile non
// arrivava e i testi restavano grandi. Colore bianco sulle card
// bordeaux, #555 sulle card argento (Andamento peso e Chat), come
// le didascalie che sostituisce.
export default function DidascaliaHome({ children, colore = '#fff' }) {
  return (
    <TestoScorrevole
      style={{
        marginTop: 2,
        marginRight: 48,
        color: colore,
        fontSize: 12,
        fontWeight: 400,
        lineHeight: 1.35,
        letterSpacing: 0,
        WebkitTextSizeAdjust: 'none',
        textSizeAdjust: 'none',
      }}
    >
      {children}
    </TestoScorrevole>
  );
}
