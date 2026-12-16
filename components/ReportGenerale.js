'use client';

import { ALIMENTI } from './GeneratoreAlimentare';
import { calcolaReport } from '../lib/nutrienti';

const GRADIENTE = 'linear-gradient(90deg,#3a0000 0%,#4d0000 22%,#4d0000 78%,#3a0000 100%)';

function isoOggi() {
  const d = new Date();
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
}

const fmt = (v, decimali = 0) => (parseFloat(v) || 0).toLocaleString('it-IT', {
  minimumFractionDigits: decimali,
  maximumFractionDigits: decimali,
});

// Report della giornata corrente dal diario della Calcolatrice macro.
// I valori extra (sodio, potassio, fibre, saturi/insaturi,
// zuccheri/complessi, proteine nobili) sono calcolati qui: nella
// ricerca alimenti restano visibili solo K C P G come prima.
export default function ReportGenerale({ dati }) {
  const oggi = isoOggi();
  const giorno = (dati.diarioAlimentare || {})[oggi] || {};
  const alimenti = (giorno.pasti || []).flatMap((pasto) => pasto.alimenti || []);
  const personalizzati = dati.alimentiPersonalizzati || [];
  const database = [...ALIMENTI, ...personalizzati];
  const risolvi = (nome) => database.find((a) => a.nome.toLowerCase() === String(nome || '').toLowerCase());
  const r = calcolaReport(alimenti, risolvi);

  const righe = [
    ['Calorie consumate', `${fmt(r.kcal)} kcal`],
    ['Carboidrati', `${fmt(r.c)} g`],
    ['di cui complessi', `${fmt(r.carboidratiComplessi)} g`],
    ['di cui zuccheri', `${fmt(r.zuccheri)} g`],
    ['Proteine', `${fmt(r.p)} g`],
    ['Proteine nobili', `${fmt(r.proteineNobili)} g`],
    ['Grassi', `${fmt(r.g)} g`],
    ['di cui saturi', `${fmt(r.grassiSaturi, 1)} g`],
    ['di cui insaturi', `${fmt(r.grassiInsaturi, 1)} g`],
    ['Fibre', `${fmt(r.fibre, 1)} g`],
    ['Sodio', `${fmt(r.sodioMg)} mg`],
    ['Potassio', `${fmt(r.potassioMg)} mg`],
    ['Rapporto carboidrati / grassi', r.rapportoCarbGrassi === null ? '—' : fmt(r.rapportoCarbGrassi, 1)],
    ['Ripartizione macro', `C ${fmt(r.ripartizione.c)}% · P ${fmt(r.ripartizione.p)}% · G ${fmt(r.ripartizione.g)}%`],
  ];

  return (
    <div style={{ border: '2px solid #4d0000', borderRadius: 8, overflow: 'hidden', background: 'rgba(255,255,255,.55)' }}>
      <h2 style={{ margin: 0, background: GRADIENTE, color: '#fff', fontWeight: 700, fontSize: 12, padding: '5px 9px' }}>REPORT GENERALE · OGGI</h2>
      <div style={{ padding: 10 }}>
        {!r.alimenti && (
          <div style={{ fontSize: 13, color: '#666', marginBottom: 10 }}>
            Nessun alimento inserito oggi nella Calcolatrice macro: il report si aggiorna dai cibi della giornata corrente.
          </div>
        )}
        {righe.map(([etichetta, valore]) => (
          <div key={etichetta} style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 10, padding: '7px 2px', borderBottom: '1px solid #ddd', fontSize: 14 }}>
            <strong style={{ color: '#000' }}>{etichetta}</strong>
            <span style={{ color: '#4d0000', whiteSpace: 'nowrap' }}>{valore}</span>
          </div>
        ))}
        <div style={{ fontSize: 11.5, color: '#666', lineHeight: 1.5, marginTop: 10 }}>
          Proteine nobili: proteine da carne, pesce, uova, latticini, whey/caseina e soia.
          {r.conStime > 0 && (
            <> Valori extra di {r.conStime} {r.conStime === 1 ? 'alimento sono stimati' : 'alimenti sono stimati'} da categoria alimentare: non sono analisi di laboratorio.
            Per alimenti da web/codice a barre si usano i valori disponibili; quelli mancanti restano stimati.</>
          )}
        </div>
      </div>
    </div>
  );
}
