'use client';

// Conferma centrale nello stile fisso "Salvare nel diario":
// nessun bordo esterno, Annulla bianco/bordo sottile bordeaux,
// Conferma bordeaux sfumato più scuro ai lati.
export default function ConfermaCentrale({ titolo, sottotitolo, onAnnulla, onConferma }) {
  return (
    <div role="dialog" aria-modal="true" aria-label={titolo} style={{ position: 'fixed', inset: 0, zIndex: 300, background: 'rgba(0,0,0,.45)', display: 'flex', alignItems: 'center', justifyContent: 'center', padding: 20, boxSizing: 'border-box' }}>
      <div style={{ background: '#fff', borderRadius: 16, padding: 20, maxWidth: 360, width: '100%', textAlign: 'center', boxSizing: 'border-box' }}>
        <div style={{ fontWeight: 800, color: '#4d0000', fontSize: 18 }}>{titolo}</div>
        {sottotitolo && <div style={{ fontSize: 12, color: '#888', marginTop: 8 }}>{sottotitolo}</div>}
        <div style={{ display: 'flex', gap: 8, marginTop: 16 }}>
          <button type="button" onClick={onAnnulla} style={{ flex: 1, background: '#fff', color: '#000', border: '1px solid #4d0000', borderRadius: 9, padding: '11px 8px', fontSize: 15, fontWeight: 800, cursor: 'pointer' }}>Annulla</button>
          <button type="button" onClick={onConferma} style={{ flex: 1, background: 'linear-gradient(90deg,#3a0000,#4d0000 50%,#3a0000)', color: '#fff', border: 'none', borderRadius: 9, padding: '11px 8px', fontSize: 15, fontWeight: 800, cursor: 'pointer' }}>Conferma</button>
        </div>
      </div>
    </div>
  );
}
