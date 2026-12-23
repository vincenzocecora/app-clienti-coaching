import { formattaData } from '../lib/scheda';

// Nome cliente e data inizio programmazione sulla stessa riga:
// nome a sinistra, sola data a destra (Dati, Generatore,
// Allenamento, Macro & Integrazione).
export default function NomeDataProgrammazione({ dati }) {
  return (
    <div style={{ marginBottom: 12, display: 'flex', justifyContent: 'space-between', alignItems: 'baseline', gap: 8 }}>
      {dati.clienteNome && <div style={{ minWidth: 0, fontSize: 19, fontWeight: 800, color: '#4d0000', whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>{dati.clienteNome}</div>}
      {dati.dataScheda && <div style={{ flexShrink: 0, marginLeft: 'auto', fontSize: 12.5, color: '#555' }}>{formattaData(dati.dataScheda)}</div>}
    </div>
  );
}
