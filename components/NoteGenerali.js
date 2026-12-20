'use client';
import { useEffect, useRef, useState } from 'react';
import Tendina from './Tendina';
function RotellaFame({ valore, onChange }) {
  const ref = useRef(null);
  useEffect(() => { if (ref.current) ref.current.scrollTop = (valore - 1) * 24; }, []);
  return (
    <span data-rotella-timer="1" ref={ref} aria-label="Sensazione di fame"
      onScroll={(e) => { const v = Math.max(1, Math.min(10, Math.round(e.currentTarget.scrollTop / 24) + 1)); if (v !== valore) onChange(v); }}
      style={{ display: 'inline-block', width: 42, height: 48, overflowY: 'auto', scrollSnapType: 'y mandatory', overscrollBehavior: 'contain', touchAction: 'pan-y', background: '#fff', border: '1px solid #ddd', borderRadius: 6, scrollbarWidth: 'none', verticalAlign: 'middle' }}>
      <span style={{ display: 'block', height: 12 }} />
      {[1,2,3,4,5,6,7,8,9,10].map((n) => (
        <span key={n} style={{ display: 'block', height: 24, lineHeight: '24px', textAlign: 'center', scrollSnapAlign: 'center', fontSize: 14, fontWeight: 800, color: n === valore ? '#4d0000' : '#bbb' }}>{n}</span>
      ))}
      <span style={{ display: 'block', height: 12 }} />
    </span>
  );
}
export default function NoteGenerali({ note, settimana, onInvia, onElimina, titolo, conFame, compatta, coachInAlto, recentiInAlto }) {
  const [aperto, setAperto] = useState(false);
  const [testo, setTesto] = useState('');
  const [fame, setFame] = useState(5);
  const [notaDaEliminare, setNotaDaEliminare] = useState(null);
  // Note generali del programma: quelle inserite dal coach dall'editor
  // (autore: 'coach') restano fissate in alto con etichetta "Coach";
  // sotto, in ordine, quelle del cliente con sett1, sett2, ecc.
  // L'indice originale resta quello usato per l'eliminazione.
  const elenco = (note || []).map((n, i) => ({ n, i }));
  const ordinate = coachInAlto
    ? [...elenco.filter(({ n }) => n?.autore === 'coach'), ...elenco.filter(({ n }) => n?.autore !== 'coach')]
    : recentiInAlto
      ? [...elenco].reverse()
      : elenco;
  const noteCoach = coachInAlto ? ordinate.filter(({ n }) => n?.autore === 'coach') : [];
  const noteTendina = coachInAlto ? ordinate.filter(({ n }) => n?.autore !== 'coach') : ordinate;
  const rigaNota = ({ n, i }) => (
    <div key={i} style={{ display: 'flex', gap: 10, marginBottom: 6 }}>
      <strong style={{ color: '#4d0000', whiteSpace: 'nowrap' }}>{coachInAlto && n?.autore === 'coach' ? 'Coach' : `sett${n.settimana}`}</strong>
      <span style={{ color: '#000', whiteSpace: 'pre-wrap', flex: 1 }}>{n.testo}</span>
      {onElimina && <button type="button" className={compatta ? 'x x-riga-editor' : undefined} aria-label="Elimina nota" onClick={() => setNotaDaEliminare(i)} style={compatta ? { color: '#888', cursor: 'pointer', flex: '0 0 auto' } : { background: 'none', border: 'none', color: '#888', fontSize: 13, lineHeight: 1, padding: 0, width: 16, height: 16, cursor: 'pointer', flex: '0 0 auto' }}>×</button>}
    </div>
  );
  const invia = () => { const t = testo.trim(); if (!onInvia) return; if (!conFame && !t) return; onInvia(conFame ? `Fame ${fame}/10${t ? ` — ${t}` : ''}` : t, settimana); setTesto(''); };
  return (
    <>
    <div style={{ marginTop: 14, marginBottom: 16, border: conFame ? '2px solid #4d0000' : 'none', borderRadius: 8, overflow: 'hidden' }}>
      <button type="button" onClick={() => setAperto((v) => !v)} style={{ width: '100%', textAlign: 'left', background: coachInAlto ? 'transparent' : 'linear-gradient(90deg,#3a0000 0%,#4d0000 22%,#4d0000 78%,#3a0000 100%)', color: coachInAlto ? '#4d0000' : '#fff', border: coachInAlto ? '2px solid #4d0000' : 'none', borderRadius: 6, padding: coachInAlto ? '3px 10px' : '5px 10px', fontSize: coachInAlto ? 13 : 14, fontWeight: 700, cursor: 'pointer' }}>
        {aperto ? '▾' : '▸'} {titolo || 'Note generali'}
      </button>
      {noteCoach.length > 0 && (
        <div style={{ border: '1px solid #e3d5d5', borderTop: 'none', borderRadius: aperto ? '0' : '0 0 6px 6px', padding: '7px 7px 1px', background: 'transparent' }}>
          {noteCoach.map(rigaNota)}
        </div>
      )}
      <Tendina aperto={aperto}>
        <div style={{ border: conFame ? 'none' : '1px solid #e3d5d5', borderTop: 'none', borderRadius: '0 0 6px 6px', padding: 7, background: 'transparent' }}>
          {noteTendina.map(rigaNota)}
          {onInvia && conFame && (
            <div style={{ display: 'flex', alignItems: 'center', gap: 8, marginTop: 8 }}>
              <span style={{ fontSize: 13, lineHeight: 1.25 }}>Sensazione<br />di fame</span>
              <RotellaFame valore={fame} onChange={setFame} />
              <span style={{ fontSize: 12, color: '#888', lineHeight: 1.5 }}>1 Pienezza estrema<br />10 Fame estrema</span>
            </div>
          )}
          {onInvia && (
            <div style={{ display: 'flex', gap: 8, marginTop: 8 }}>
              <textarea value={testo} onChange={(e) => setTesto(e.target.value)} placeholder="Scrivi una nota…" rows={1} style={compatta ? { flex: 1, minWidth: 0, fontSize: 12.5, lineHeight: 1.35, minHeight: 30, padding: '3px 6px', border: '1px solid #ccc', borderRadius: 6, resize: 'none' } : { flex: 1, fontSize: 13, minHeight: 31, padding: '3px 8px', border: '1px solid #ccc', borderRadius: 6, resize: 'none' }} />
              <button type="button" className="btn" aria-label="Invia nota" onClick={invia} style={compatta ? { minHeight: 30, padding: '3px 10px', fontSize: 12.5 } : undefined}>✓</button>
            </div>
          )}
        </div>
      </Tendina>
    </div>
    {notaDaEliminare !== null && (
      <div role="dialog" aria-modal="true" className={compatta ? 'conferma-nota-editor' : undefined} aria-label={conFame ? 'Conferma eliminazione feedback' : 'Conferma eliminazione nota'} style={{ position: 'fixed', inset: 0, zIndex: 300, background: 'rgba(0,0,0,.45)', display: 'flex', alignItems: 'center', justifyContent: 'center', padding: 20, boxSizing: 'border-box' }}>
        <div style={{ width: '100%', maxWidth: 420, background: '#fff', border: '2px solid #4d0000', borderRadius: 14, padding: 20, boxSizing: 'border-box', textAlign: 'center' }}>
          <div style={{ fontSize: 18, fontWeight: 800, color: '#000', marginBottom: 18 }}>{conFame ? 'Eliminare il feedback?' : 'Eliminare la nota?'}</div>
          <div style={{ display: 'flex', gap: 10 }}>
            <button type="button" className={compatta ? 'btn-conferma-annulla' : undefined} onClick={() => setNotaDaEliminare(null)} style={{ flex: 1, background: '#fff', color: '#4d0000', border: '2px solid #4d0000', borderRadius: 9, padding: '11px 8px', fontSize: 15, fontWeight: 800, cursor: 'pointer' }}>Annulla</button>
            <button type="button" className={compatta ? 'btn-conferma-elimina' : undefined} onClick={() => { const indice = notaDaEliminare; setNotaDaEliminare(null); if (onElimina) onElimina(indice); }} style={{ flex: 1, background: '#4d0000', color: '#fff', border: '2px solid #4d0000', borderRadius: 9, padding: '11px 8px', fontSize: 15, fontWeight: 800, cursor: 'pointer' }}>Elimina</button>
          </div>
        </div>
      </div>
    )}
    </>
  );
}
