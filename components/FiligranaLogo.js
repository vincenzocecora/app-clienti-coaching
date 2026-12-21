'use client';

// Logo grande al centro in filigrana sullo sfondo, dietro al contenuto.
// Unico componente per le 4 pagine che lo mostrano (home cliente,
// scheda cliente, pannello coach, editor coach): stesso stile ovunque.
export default function FiligranaLogo() {
  return (
    <img src="/logo-black.png" alt="" aria-hidden="true" className="no-stampa" style={{ position: 'fixed', top: '50%', left: '50%', transform: 'translate(-50%, -50%)', width: 'min(72vw, 420px)', opacity: 0.09, pointerEvents: 'none', zIndex: 0 }} />
  );
}
