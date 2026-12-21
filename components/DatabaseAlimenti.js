'use client';

import { useEffect, useState } from 'react';
import { ALIMENTI, cercaAlimenti } from './GeneratoreAlimentare';
import { arricchisciAlimento } from '../lib/nutrienti';
import { formattaData } from '../lib/scheda';

const GRADIENTE = 'linear-gradient(90deg,#3a0000 0%,#4d0000 22%,#4d0000 78%,#3a0000 100%)';

function fmtValore(v, decimali = 1) {
  const n = parseFloat(v) || 0;
  return n.toLocaleString('it-IT', { minimumFractionDigits: 0, maximumFractionDigits: decimali });
}

function ValoriDatabase({ alimento }) {
  const a = arricchisciAlimento(alimento);
  const kcalMacro = (parseFloat(a.c) || 0) * 4 + (parseFloat(a.p) || 0) * 4 + (parseFloat(a.g) || 0) * 9;
  const righe = [
    ['Calorie', `${fmtValore(a.kcal, 0)} kcal`],
    ['Carboidrati', `${fmtValore(a.c)} g`],
    ['di cui zuccheri', `${fmtValore(a.zuccheri)} g`, true],
    ['Proteine', `${fmtValore(a.p)} g`],
    ['di cui nobili', `${fmtValore(a.proteineNobili)} g`, true],
    ['Grassi', `${fmtValore(a.g)} g`],
    ['di cui saturi', `${fmtValore(a.grassiSaturi)} g`, true],
    ['Fibre', `${fmtValore(a.fibre)} g`],
    ['Sodio', `${fmtValore(a.sodioMg, 0)} mg`],
    ['Potassio', `${fmtValore(a.potassioMg, 0)} mg`],
    ['Rapporto carboidrati / grassi', (parseFloat(a.g) || 0) > 0 ? fmtValore((parseFloat(a.c) || 0) / (parseFloat(a.g) || 0)) : '—'],
    ['Ripartizione macro', kcalMacro > 0
      ? `C ${fmtValore(((parseFloat(a.c) || 0) * 4 / kcalMacro) * 100, 0)}% · P ${fmtValore(((parseFloat(a.p) || 0) * 4 / kcalMacro) * 100, 0)}% · G ${fmtValore(((parseFloat(a.g) || 0) * 9 / kcalMacro) * 100, 0)}%`
      : '—'],
  ];
  return (
    <div style={{ border: '1px solid #ccc', borderRadius: 8, background: 'rgba(255,255,255,.55)', padding: '8px 10px', marginBottom: 8, contentVisibility: 'auto' }}>
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'baseline', gap: 8 }}>
        <strong style={{ color: '#4d0000', fontSize: 15 }}>{a.nome}</strong>
        <span style={{ color: '#666', fontSize: 11, whiteSpace: 'nowrap' }}>per 100g{a.fonte === 'CREA' ? ' · CREA' : ''}{a.extraStimati ? ' · valori extra stimati' : ''}</span>
      </div>
      <div style={{ marginTop: 4 }}>
        {righe.map(([etichetta, valore, sottovoce]) => (
          <div key={etichetta} style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 10, padding: '3px 2px', borderBottom: '1px solid #e2e2e2', fontSize: sottovoce ? 12 : 13 }}>
            {sottovoce
              ? <span style={{ color: '#000', fontWeight: 400, marginLeft: 18 }}>{etichetta}</span>
              : <strong style={{ color: '#000' }}>{etichetta}</strong>}
            <span style={{ color: '#4d0000', whiteSpace: 'nowrap', fontWeight: sottovoce ? 400 : undefined }}>{valore}</span>
          </div>
        ))}
      </div>
    </div>
  );
}

// Unico Database alimenti dell'app: tasto in alto a Consigli Elenchi
// e stessa pagina a tutto schermo che prima stava in Calcolatrice.
// Refresh dentro il Database: si resta qui con la stessa ricerca.
export default function DatabaseAlimenti({ dati, chiaveCondivisa }) {
  const [aperto, setAperto] = useState(false);
  const [ricerca, setRicerca] = useState('');
  const [statoCaricato, setStatoCaricato] = useState(false);
  const chiaveStato = chiaveCondivisa ? `cliente:${chiaveCondivisa}` : (typeof window !== 'undefined' ? window.location.pathname : 'scheda');
  const tuttiAlimenti = [...new Map([
    ...ALIMENTI,
    ...(dati.alimentiPersonalizzati || []).map(arricchisciAlimento),
  ].map((a) => [a.nome.toLowerCase(), a])).values()];

  useEffect(() => {
    try {
      const salvato = JSON.parse(window.sessionStorage.getItem(`calcolatrice-database:${chiaveStato}`) || window.sessionStorage.getItem(`calcolatrice-database:${window.location.pathname}`) || 'null');
      if (salvato && typeof salvato === 'object') {
        if (salvato.aperto === true) setAperto(true);
        if (typeof salvato.ricerca === 'string') setRicerca(salvato.ricerca);
      }
    } catch { /* stato Database illeggibile: resta chiuso */ }
    setStatoCaricato(true);
  }, [chiaveStato]);
  useEffect(() => {
    if (!statoCaricato) return;
    try {
      window.sessionStorage.setItem(
        `calcolatrice-database:${chiaveStato}`,
        JSON.stringify({ aperto, ricerca }),
      );
    } catch { /* sessione non disponibile: Database resta in pagina */ }
  }, [statoCaricato, chiaveStato, aperto, ricerca]);

  const elenco = ricerca.trim()
    ? cercaAlimenti(ricerca, tuttiAlimenti, tuttiAlimenti.length).map(({ alimento }) => alimento)
    : [...tuttiAlimenti].sort((a, b) => a.nome.localeCompare(b.nome, 'it'));

  return (
    <>
      <button
        type="button"
        onClick={(e) => {
          e.currentTarget.classList.remove('tasto-bounce');
          void e.currentTarget.offsetWidth;
          e.currentTarget.classList.add('tasto-bounce');
          setTimeout(() => setAperto(true), 180);
        }}
        style={{ width: '100%', background: 'transparent', color: '#4d0000', border: '1px solid #4d0000', borderRadius: 8, padding: '10px 4px', fontWeight: 700, fontSize: 12, cursor: 'pointer', marginBottom: 12 }}
      >
        DATABASE ALIMENTI
      </button>
      {aperto && (
        <div style={{ position: 'fixed', inset: 0, zIndex: 120, overflowY: 'auto', background: 'linear-gradient(90deg,#bebebe 0%,#fff 22%,#fff 78%,#bebebe 100%)' }}>
          <div style={{ background: GRADIENTE, padding: '10px 12px', display: 'flex', justifyContent: 'space-between', alignItems: 'center', position: 'sticky', top: 0, zIndex: 5 }}>
            <button type="button" onClick={() => setAperto(false)} style={{ background: 'none', border: 'none', color: '#fff', fontWeight: 700, fontSize: 14, cursor: 'pointer', padding: 0 }}>‹ Indietro</button>
            <button type="button" onClick={() => window.location.reload()} title="Ricarica pagina" style={{ background: 'none', border: 'none', color: '#fff', fontWeight: 700, fontSize: 16, cursor: 'pointer', padding: 0 }}><svg width="22" height="22" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true" style={{ display: 'block' }}><path d="M12 4V1L8 5l4 4V6c3.31 0 6 2.69 6 6 0 1.01-.25 1.97-.7 2.8l1.46 1.46C19.54 15.03 20 13.57 20 12c0-4.42-3.58-8-8-8zm0 14c-3.31 0-6-2.69-6-6 0-1.01.25-1.97.7-2.8L5.24 7.74C4.46 8.97 4 10.43 4 12c0 4.42 3.58 8 8 8v3l4-4-4-4v3z" /></svg></button>
          </div>
          <div style={{ maxWidth: 960, margin: '0 auto', padding: '12px 12px 24px' }}>
            {dati.clienteNome && <div style={{ fontSize: 19, fontWeight: 800, color: '#4d0000' }}>{dati.clienteNome}</div>}
            {dati.dataScheda && <div style={{ fontSize: 12.5, color: '#666', margin: '1px 0 12px' }}>Programmazione del {formattaData(dati.dataScheda)}</div>}
            <input
              placeholder="Cerca alimento..."
              value={ricerca}
              onChange={(e) => setRicerca(e.target.value)}
              onFocus={(e) => e.currentTarget.select()}
              onClick={(e) => e.currentTarget.select()}
              style={{ fontSize: 13, padding: '2px 8px', background: '#fff', color: '#000', boxSizing: 'border-box', width: '100%', marginBottom: 10, fontWeight: 700, height: 31 }}
              aria-label="Cerca alimento nel database"
            />
            <div style={{ fontSize: 12, color: '#666', marginBottom: 8 }}>
              {elenco.length} {elenco.length === 1 ? 'alimento' : 'alimenti'} · valori per 100g
            </div>
            {elenco.length
              ? elenco.map((a) => <ValoriDatabase key={a.nome} alimento={a} />)
              : <div style={{ fontSize: 13, color: '#666' }}>Nessun alimento trovato.</div>}
          </div>
        </div>
      )}
    </>
  );
}
