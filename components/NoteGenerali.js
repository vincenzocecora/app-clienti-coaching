'use client';
import { useState } from 'react';
export default function NoteGenerali({ note, settimana, onInvia, onElimina }) {
  const [aperto, setAperto] = useState(false);
  const [testo, setTesto] = useState('');
  const invia = () => { const t = testo.trim(); if (!t || !onInvia) return; onInvia(t, settimana); setTesto(''); };
  return (
    <div style={{ marginTop: 10 }}>
      <button type="button" onClick={() => setAperto((v) => !v)} style={{ width: '100%', textAlign: 'left', background: 'linear-gradient(90deg, #3a0000 0%, #4d0000 32%, #4d0000 68%, #3a0000 100%)', color: '#fff', border: 'none', borderRadius: 6, padding: '5px 10px', fontSize: 14, fontWeight: 700, cursor: 'pointer' }}>
        {aperto ? '▾' : '▸'} Note generali
      </button>
      {aperto && (
        <div style={{ border: '1px solid #e3d5d5', borderTop: 'none', borderRadius: '0 0 6px 6px', padding: 7, background: '#fff' }}>
          {(note || []).map((n, i) => (
            <div key={i} style={{ display: 'flex', gap: 10, marginBottom: 6 }}>
              <strong style={{ color: '#4d0000', whiteSpace: 'nowrap' }}>sett{n.settimana}</strong>
              <span style={{ color: '#000', whiteSpace: 'pre-wrap', flex: 1 }}>{n.testo}</span>
              {onElimina && <button type="button" aria-label="Elimina nota" onClick={() => onElimina(i)} style={{ background: 'none', border: 'none', color: '#888', fontSize: 13, lineHeight: 1, padding: 0, width: 16, height: 16, cursor: 'pointer', flex: '0 0 auto' }}>×</button>}
            </div>
          ))}
          {onInvia && (
            <div style={{ display: 'flex', gap: 8, marginTop: 8 }}>
              <textarea value={testo} onChange={(e) => setTesto(e.target.value)} placeholder="Scrivi una nota…" rows={1} style={{ flex: 1, fontSize: 16, padding: '5px 8px', border: '1px solid #ccc', borderRadius: 6, resize: 'none' }} />
              <button type="button" className="btn" aria-label="Invia nota" onClick={invia}>✓</button>
            </div>
          )}
        </div>
      )}
    </div>
  );
}
