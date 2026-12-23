'use client';
import { useEffect, useRef } from 'react';

// Riquadro di testo dove si può andare a capo con Invio: si allunga da solo
// in base alle righe scritte, partendo dall'altezza di una riga.
export default function CampoMultiriga({ value, onChange, style, className, placeholder, ariaLabel, scorrevole }) {
  const ref = useRef(null);
  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    el.style.height = 'auto';
    el.style.height = `${el.scrollHeight}px`;
  }, [value]);
  return (
    <textarea
      ref={ref}
      rows={1}
      value={value}
      onChange={onChange}
      placeholder={placeholder}
      aria-label={ariaLabel}
      className={className}
      wrap={scorrevole ? 'off' : undefined}
      style={scorrevole
        ? { resize: 'none', overflowX: 'auto', overflowY: 'hidden', whiteSpace: 'pre', scrollbarWidth: 'none', touchAction: 'pan-x pan-y', ...style }
        : { resize: 'none', overflow: 'hidden', ...style }}
    />
  );
}
