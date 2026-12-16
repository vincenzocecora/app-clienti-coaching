'use client';

import { useState } from 'react';
import { arricchisciAlimento, extraDaOpenFoodFacts } from '../lib/nutrienti';

const numero = (v) => {
  const n = parseFloat(String(v ?? '').replace(',', '.'));
  return Number.isFinite(n) ? Math.round(n * 10) / 10 : null;
};

export default function CercaSulWeb({ ricerca, onUsa }) {
  const [aperto, setAperto] = useState(false);
  const [caricamento, setCaricamento] = useState(false);
  const [risultati, setRisultati] = useState([]);
  const [errore, setErrore] = useState('');
  const [scelto, setScelto] = useState(null);
  const query = (ricerca || '').trim();
  if (query.length < 3) return null;

  const cerca = async () => {
    setAperto(true);
    setCaricamento(true);
    setErrore('');
    setScelto(null);
    try {
      const url = `https://world.openfoodfacts.org/cgi/search.pl?search_terms=${encodeURIComponent(query)}&search_simple=1&action=process&json=1&page_size=24&fields=product_name,product_name_it,brands,nutriments`;
      const risposta = await fetch(url);
      if (!risposta.ok) throw new Error('ricerca non riuscita');
      const dati = await risposta.json();
      const visti = new Set();
      const trovati = (dati.products || []).map((prodotto) => {
        const nomeBase = (prodotto.product_name_it || prodotto.product_name || '').trim();
        const marca = (prodotto.brands || '').split(',')[0].trim();
        const nutrimenti = prodotto.nutriments || {};
        const c = numero(nutrimenti.carbohydrates_100g);
        const p = numero(nutrimenti.proteins_100g);
        const g = numero(nutrimenti.fat_100g);
        if (!nomeBase || c === null || p === null || g === null) return null;
        const nome = marca && !nomeBase.toLowerCase().includes(marca.toLowerCase())
          ? `${nomeBase} (${marca})`
          : nomeBase;
        return {
          nome,
          marca,
          kcal: Math.round(numero(nutrimenti['energy-kcal_100g']) || c * 4 + p * 4 + g * 9),
          c,
          p,
          g,
          ...extraDaOpenFoodFacts(nutrimenti),
        };
      }).filter(Boolean).filter((a) => {
        const chiave = a.nome.toLowerCase();
        if (visti.has(chiave)) return false;
        visti.add(chiave);
        return true;
      }).slice(0, 6);
      setRisultati(trovati);
      if (!trovati.length) setErrore('Nessun risultato sul web: crealo manualmente con i valori per 100g.');
    } catch (e) {
      setRisultati([]);
      setErrore('Ricerca sul web non riuscita: riprova oppure crealo manualmente.');
    } finally {
      setCaricamento(false);
    }
  };

  const usa = (salva) => {
    if (!scelto) return;
    const c = numero(scelto.c) || 0;
    const p = numero(scelto.p) || 0;
    const g = numero(scelto.g) || 0;
    onUsa(arricchisciAlimento({ ...scelto, nome: scelto.nome.trim(), kcal: Math.round(c * 4 + p * 4 + g * 9), c, p, g }), salva);
    setAperto(false);
    setScelto(null);
  };

  return (
    <div style={{ marginTop: 5 }}>
      <button
        type="button"
        onClick={cerca}
        style={{ width: '100%', textAlign: 'left', background: '#e6e6e6', border: '2px solid #b4b4b4', borderRadius: 8, padding: '8px 10px', cursor: 'pointer', color: '#000' }}
      >
        <strong style={{ color: '#000', fontSize: 14 }}>Cerca sul web</strong>
        <span style={{ display: 'block', fontSize: 11, color: '#333' }}>“{query}”</span>
      </button>
      {aperto && (
        <div style={{ border: '1px solid #b4b4b4', borderRadius: 8, padding: 8, marginTop: 5, background: '#e6e6e6', color: '#000' }}>
          <div style={{ fontWeight: 700, fontSize: 12, color: '#000', marginBottom: 6 }}>RISULTATI DAL WEB · per 100g</div>
          {caricamento && <div style={{ fontSize: 12.5, color: '#333' }}>Ricerca in corso…</div>}
          {!caricamento && errore && <div style={{ fontSize: 12.5, color: '#333' }}>{errore}</div>}
          {!caricamento && !scelto && risultati.map((a) => (
            <button
              key={a.nome}
              type="button"
              onClick={() => setScelto({ ...a, c: String(a.c).replace('.', ','), p: String(a.p).replace('.', ','), g: String(a.g).replace('.', ',') })}
              style={{ display: 'block', width: '100%', textAlign: 'left', background: '#e6e6e6', border: '1px solid #b4b4b4', borderRadius: 7, padding: '7px 9px', marginBottom: 5, cursor: 'pointer', color: '#000', fontSize: 13 }}
            >
              <strong>{a.nome}</strong>
              {a.marca && <span style={{ display: 'block', fontSize: 10, color: '#333' }}>{a.marca}</span>}
              <span style={{ fontSize: 9, color: '#333' }}>K{a.kcal} C{a.c} P{a.p} G{a.g}</span>
            </button>
          ))}
          {scelto && (
            <div>
              <div style={{ fontSize: 13, marginBottom: 6 }}><strong>{scelto.nome}</strong></div>
              <div style={{ fontSize: 11, color: '#333', marginBottom: 6 }}>Controlla i valori per 100g, poi scegli. Sodio, potassio, fibre, saturi e zuccheri dal web, se disponibili, vanno nel Report generale; i mancanti saranno stimati e segnalati.</div>
              <div style={{ display: 'flex', gap: 5, marginBottom: 8 }}>
                {['c', 'p', 'g'].map((k) => (
                  <label key={k} style={{ flex: 1, fontSize: 11, color: '#333' }}>
                    {k.toUpperCase()}
                    <input
                      value={scelto[k]}
                      onChange={(e) => setScelto({ ...scelto, [k]: e.target.value })}
                      inputMode="decimal"
                      style={{ display: 'block', width: '100%', boxSizing: 'border-box', fontSize: 16, padding: '3px 6px', background: '#fff', color: '#000', border: '1px solid #ccc', borderRadius: 5 }}
                    />
                  </label>
                ))}
              </div>
              <div style={{ display: 'flex', gap: 6 }}>
                <button type="button" onClick={() => usa(true)} style={{ flex: 1, background: '#4d0000', color: '#fff', border: 'none', borderRadius: 7, padding: '8px 6px', fontWeight: 700, cursor: 'pointer', fontSize: 12.5 }}>Salva nella scheda</button>
                <button type="button" onClick={() => usa(false)} style={{ flex: 1, background: '#fff', color: '#4d0000', border: '2px solid #4d0000', borderRadius: 7, padding: '7px 6px', fontWeight: 700, cursor: 'pointer', fontSize: 12.5 }}>Usa senza salvare</button>
              </div>
              <div style={{ fontSize: 10.5, color: '#333', marginTop: 6 }}>Salvato solo nella scheda di questo cliente.</div>
            </div>
          )}
        </div>
      )}
    </div>
  );
}
