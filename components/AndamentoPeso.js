'use client';

// Andamento peso unico (2026-12-24): stesso grafico, stesso peso
// attuale/variazione e stesso storico nella pagina cliente e nella
// tendina dell'editor coach. La vecchia copia nella pagina cliente
// è stata eliminata, non affiancata.
import { useState } from 'react';
import Tendina from './Tendina';
import StatoVuoto from './StatoVuoto';
import { GRADIENTE_ARGENTO, GRADIENTE_BORDEAUX } from '../lib/gradiente-bordeaux';
import { formattaData } from '../lib/date-orari';
import { formattaNumero } from '../lib/numeri-non-negativi';

export function GraficoPeso({ punti }) {
  const W = 320, H = 160, PL = 36, PR = 10, PT = 12, PB = 24;
  const valori = punti.map((p) => p.peso);
  let min = Math.min(...valori);
  let max = Math.max(...valori);
  if (min === max) { min -= 1; max += 1; }
  const pad = (max - min) * 0.15;
  min -= pad;
  max += pad;
  const x = (i) => PL + (i * (W - PL - PR)) / Math.max(punti.length - 1, 1);
  const y = (v) => PT + (1 - (v - min) / (max - min)) * (H - PT - PB);
  const linea = punti.map((p, i) => `${x(i).toFixed(1)},${y(p.peso).toFixed(1)}`).join(' ');
  const fmtNum = (v) => formattaNumero(v, 1);
  const mid = (min + max) / 2;
  return (
    <svg viewBox={`0 0 ${W} ${H}`} style={{ width: '100%' }} role="img" aria-label="Grafico andamento peso">
      {[max, mid, min].map((v) => (
        <g key={v}>
          <line x1={PL} y1={y(v)} x2={W - PR} y2={y(v)} stroke="#D8D8D8" strokeWidth="1" />
          <text x={4} y={y(v) + 3} fontSize="9" fill="#D8D8D8">{fmtNum(v)}</text>
        </g>
      ))}
      <polyline points={linea} fill="none" stroke="#fff" strokeWidth="2.5" strokeLinejoin="round" strokeLinecap="round" />
      {punti.map((p, i) => <circle key={i} cx={x(i)} cy={y(p.peso)} r="3.5" fill="#fff" />)}
      <text x={x(0)} y={H - 8} fontSize="9" fill="#D8D8D8" textAnchor="start">{formattaData(punti[0].data)}</text>
      {punti.length >= 5 && <text x={x(Math.floor((punti.length - 1) / 2))} y={H - 8} fontSize="9" fill="#D8D8D8" textAnchor="middle">{formattaData(punti[Math.floor((punti.length - 1) / 2)].data)}</text>}
      <text x={x(punti.length - 1)} y={H - 8} fontSize="9" fill="#D8D8D8" textAnchor="end">{formattaData(punti[punti.length - 1].data)}</text>
    </svg>
  );
}

export function ContenutoAndamentoPeso({ pesi, messaggioVuoto }) {
  const elenco = (pesi || []).filter((p) => p && Number.isFinite(Number(p.peso)))
    .map((p) => ({ data: p.data, peso: Number(p.peso) }))
    .sort((a, b) => new Date(a.data) - new Date(b.data));
  const attuale = elenco.length ? elenco[elenco.length - 1].peso : null;
  const variazione = elenco.length >= 2 ? attuale - elenco[elenco.length - 2].peso : null;
  const fmtVar = (v) => `${v > 0 ? '+' : ''}${formattaNumero(v, 1)}`;
  return (
    <>
      {elenco.length === 0 && <StatoVuoto>{messaggioVuoto || 'Nessun peso registrato ancora.'}</StatoVuoto>}
      {elenco.length >= 2 && (
        <>
          <GraficoPeso punti={elenco} />
          <div style={{ fontSize: 13 }}>Peso attuale: <strong>{formattaNumero(attuale, 1)} kg</strong> · Variazione ultimo peso: <strong>{fmtVar(variazione)} kg</strong></div>
        </>
      )}
      {elenco.length === 1 && <div style={{ fontSize: 13 }}>Peso attuale: <strong>{formattaNumero(attuale, 1)} kg</strong></div>}
      {elenco.length > 0 && (
        <div className="card" style={{ padding: 8, marginTop: 10, background: '#fff', color: '#1c1c1c' }}>
          <h2 style={{ fontSize: 12, margin: '0 0 4px' }}>Storico</h2>
          {elenco.slice().reverse().map((p, i) => (
            <div key={i} style={{ fontSize: 12, marginBottom: 3 }}>{formattaData(p.data)} — <strong>{formattaNumero(p.peso, 1)} kg</strong></div>
          ))}
        </div>
      )}
    </>
  );
}

// Tendina editor: stessa grafica bordeaux del feedback macro,
// chiusa all'apertura, sempre esclusa dall'esportazione PDF.
export function TendinaAndamentoPeso({ pesi }) {
  const [aperto, setAperto] = useState(false);
  return (
    <div className="no-stampa" style={{ marginTop: 14, marginBottom: 16, border: '2px solid #4d0000', borderRadius: 8, overflow: 'hidden' }}>
      <button type="button" aria-expanded={aperto} onClick={() => setAperto((v) => !v)} style={{ width: '100%', textAlign: 'left', background: GRADIENTE_ARGENTO, color: '#4d0000', border: 'none', borderRadius: aperto ? '6px 6px 0 0' : 6, padding: '5px 10px', fontSize: 14, fontWeight: 700, cursor: 'pointer' }}>
        {aperto ? '▾' : '▸'} Andamento peso
      </button>
      <Tendina aperto={aperto}>
        <div style={{ borderTop: 'none', borderRadius: '0 0 6px 6px', padding: 7, background: 'transparent', color: '#fff' }}>
          <ContenutoAndamentoPeso pesi={pesi} messaggioVuoto="Nessun peso registrato ancora." />
        </div>
      </Tendina>
    </div>
  );
}
