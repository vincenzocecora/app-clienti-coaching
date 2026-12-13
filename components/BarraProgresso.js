'use client';

// Barra di progresso del percorso: settimane trascorse dalla data della
// programmazione al prossimo check. Senza le due date non mostra nulla.
export default function BarraProgresso({ inizio, fine, scuro = false }) {
  if (!inizio || !fine) return null;
  const dInizio = new Date(`${inizio}T00:00:00`);
  const dFine = new Date(`${fine}T00:00:00`);
  if (Number.isNaN(dInizio.getTime()) || Number.isNaN(dFine.getTime()) || dFine <= dInizio) return null;
  const totale = Math.max(1, Math.round((dFine - dInizio) / (7 * 24 * 60 * 60 * 1000)));
  const trascorse = Math.floor((Date.now() - dInizio.getTime()) / (7 * 24 * 60 * 60 * 1000));
  const settimana = Math.min(totale, Math.max(1, trascorse + 1));
  const percentuale = Math.min(100, Math.max(0, Math.round((settimana / totale) * 100)));
  const coloreTesto = scuro ? '#f0d9d9' : '#555';
  const coloreForte = scuro ? '#fff' : '#4d0000';
  return (
    <div style={{ margin: '10px 0' }}>
      <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: 12, color: coloreTesto, marginBottom: 4 }}>
        <span>Percorso</span>
        <span><b style={{ color: coloreForte }}>Settimana {settimana} di {totale}</b></span>
      </div>
      <div style={{ height: 10, background: scuro ? 'rgba(255,255,255,.25)' : '#e8dddd', borderRadius: 6, overflow: 'hidden' }}>
        <div style={{ width: `${percentuale}%`, height: '100%', background: scuro ? '#fff' : 'linear-gradient(90deg, #3a0000 0%, #4d0000 32%, #4d0000 68%, #3a0000 100%)', borderRadius: 6 }} />
      </div>
    </div>
  );
}
