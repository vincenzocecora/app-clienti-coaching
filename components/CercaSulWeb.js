'use client';

import { useState } from 'react';
import { extraDaOpenFoodFacts } from '../lib/nutrienti';
import { ordinaRisultatiWeb } from '../lib/ricerca-web';
import ConfermaAlimentoWeb from './ConfermaAlimentoWeb';

const numero = (v) => {
  const n = parseFloat(String(v ?? '').replace(',', '.'));
  return Number.isFinite(n) ? Math.round(n * 10) / 10 : null;
};

const mostra = (v) => (v === null || v === undefined ? '—' : String(v).replace('.', ','));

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
      // Più candidati del necessario: l'ordinamento locale porta davanti
      // alimenti semplici/naturali/generici e lascia dopo marca/elaborati.
      const url = `https://world.openfoodfacts.org/cgi/search.pl?search_terms=${encodeURIComponent(query)}&search_simple=1&action=process&json=1&page_size=50&fields=product_name,product_name_it,generic_name,generic_name_it,brands,categories_tags,nutriments`;
      const risposta = await fetch(url);
      if (!risposta.ok) throw new Error('ricerca non riuscita');
      const dati = await risposta.json();
      const candidati = (dati.products || []).map((prodotto) => {
        const nomeBase = (prodotto.product_name_it || prodotto.product_name || '').trim();
        const nomeGenerico = (prodotto.generic_name_it || prodotto.generic_name || '').trim();
        const marca = (prodotto.brands || '').split(',')[0].trim();
        const nutrimenti = prodotto.nutriments || {};
        const kcalWeb = numero(nutrimenti['energy-kcal_100g']);
        const c = numero(nutrimenti.carbohydrates_100g);
        const p = numero(nutrimenti.proteins_100g);
        const g = numero(nutrimenti.fat_100g);
        const extra = extraDaOpenFoodFacts(nutrimenti);
        if (!nomeBase || (kcalWeb === null && c === null && p === null && g === null && !Object.keys(extra).length)) return null;
        const nome = marca && !nomeBase.toLowerCase().includes(marca.toLowerCase())
          ? `${nomeBase} (${marca})`
          : nomeBase;
        return {
          nome,
          nomeBase,
          nomeGenerico,
          marca,
          categorie: prodotto.categories_tags || [],
          // Nessun valore web viene ricalcolato o reso modificabile. Gli
          // assenti restano null e potranno essere aggiunti a mano.
          kcal: kcalWeb === null ? null : Math.round(kcalWeb),
          c,
          p,
          g,
          ...extra,
        };
      }).filter(Boolean);

      const visti = new Set();
      const trovati = ordinaRisultatiWeb(candidati, query).filter((a) => {
        const chiave = `${a.nome.toLowerCase()}|${(a.marca || '').toLowerCase()}`;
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
              key={`${a.nome}-${a.marca}`}
              type="button"
              onClick={() => setScelto(a)}
              style={{ display: 'block', width: '100%', textAlign: 'left', background: '#e6e6e6', border: '1px solid #b4b4b4', borderRadius: 7, padding: '7px 9px', marginBottom: 5, cursor: 'pointer', color: '#000', fontSize: 13 }}
            >
              <strong>{a.nome}</strong>
              {a.marca && <span style={{ display: 'block', fontSize: 10, color: '#333' }}>{a.marca}</span>}
              <span style={{ fontSize: 9, color: '#333' }}>K{mostra(a.kcal)} C{mostra(a.c)} P{mostra(a.p)} G{mostra(a.g)}</span>
              {(a.c === null || a.p === null || a.g === null) && (
                <span style={{ display: 'block', fontSize: 10, color: '#4d0000' }}>Valori mancanti da aggiungere manualmente</span>
              )}
            </button>
          ))}
          {scelto && (
            <ConfermaAlimentoWeb
              scelto={scelto}
              onUsa={(alimento, salva) => {
                const esito = onUsa(alimento, salva);
                if (typeof esito === 'string' && esito) return esito;
                setAperto(false);
                setScelto(null);
                return '';
              }}
            />
          )}
        </div>
      )}
    </div>
  );
}
