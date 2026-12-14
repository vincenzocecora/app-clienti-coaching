'use client';
import { useState } from 'react';
import Tendina from './Tendina';
export default function NoteGenerali({ note, settimana, onInvia, onElimina }) {
  const [aperto, setAperto] = useState(false);
  const [testo, setTesto] = useState('');
  const invia = () => { const t = testo.trim(); if (!t || !onInvia) return; onInvia(t, settimana); setTesto(''); };
  return (
    <div style={{ marginTop: 10 }}>
      <button type="button" onClick={() => setAperto((v) => !v)} style={{ width: '100%', textAlign: 'left', background: 'linear-gradient(90deg, #3a0000 0%, #4d0000 32%, #4d0000 68%, #3a0000 100%)', color: '#fff', border: 'none', borderRadius: 6, padding: '8px 12px', fontWeight: 700, cursor: 'pointer' }}>
        {aperto ? '▾' : '▸'} Note generali
      </button>
      <Tendina aperta={aperto}>
        <div style={{ border: '1px solid #e3d5d5', borderTop: 'none', borderRadius: '0 0 6px 6px', padding: 10, background: '#fff' }}>
          {(note || []).map((n, i) => (
            <div key={i} style={{ display: 'flex', gap: 10, marginBottom: 6 }}>
              <strong style={{ color: '#4d0000', whiteSpace: 'nowrap' }}>sett{n.settimana}</strong>
              <span style={{ color: '#000', whiteSpace: 'pre-wrap', flex: 1 }}>{n.testo}</span>
              {onElimina && <button type="button" className="x" aria-label="Elimina nota" onClick={() => onElimina(i)}>×</button>}
            </div>
          ))}
          {onInvia && (
            <div style={{ display: 'flex', gap: 8, marginTop: 8 }}>
              <textarea value={testo} onChange={(e) => setTesto(e.target.value)} placeholder="Scrivi una nota…" rows={1} style={{ flex: 1, fontSize: 16, padding: '8px 10px', border: '1px solid #ccc', borderRadius: 6, resize: 'none' }} />
              <button type="button" className="btn" onClick={invia}>Invio</button>
            </div>
          )}
        </div>
      </Tendina>
    </div>
  );
}
