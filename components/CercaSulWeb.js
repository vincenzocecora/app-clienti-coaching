'use client';

import { useState } from 'react';
import { alimentoDaOpenFoodFacts, ordinaRisultatiWeb } from '../lib/ricerca-web';
import { NOMI_ALIMENTI_BASE } from '../lib/alimenti';
import ConfermaAlimentoWeb from './ConfermaAlimentoWeb';
import { CaricamentoRicerca } from './Caricamento';
import { formattaNumeroEsatto } from '../lib/numeri-non-negativi';
import { BORDO, GRIGIO_FONDO, GRIGIO_SCURO, PannelloEsterno, SuggerimentoAlimento } from './alimentazione-ui';

const mostra = (v) => formattaNumeroEsatto(v);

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
      const url = `https://world.openfoodfacts.org/cgi/search.pl?search_terms=${encodeURIComponent(query)}&search_simple=1&action=process&json=1&page_size=50&fields=code,product_name,product_name_it,generic_name,generic_name_it,brands,categories_tags,nutriments`;
      const risposta = await fetch(url);
      if (!risposta.ok) throw new Error('ricerca non riuscita');
      const dati = await risposta.json();
      const candidati = (dati.products || []).map((prodotto) => {
        const alimento = alimentoDaOpenFoodFacts(prodotto, { origine: 'web', basi: NOMI_ALIMENTI_BASE });
        if (!alimento.nomeBase || !alimento.fonteUrl
          || (alimento.kcal === null && alimento.c === null && alimento.p === null && alimento.g === null)) return null;
        return alimento;
      }).filter(Boolean);

      const visti = new Set();
      const trovati = ordinaRisultatiWeb(candidati, query).filter((a) => {
        const chiave = `${a.nome.toLowerCase()}|${(a.marca || '').toLowerCase()}`;
        if (visti.has(chiave)) return false;
        visti.add(chiave);
        return true;
      }).slice(0, 6);
      setRisultati(trovati);
      if (!trovati.length) setErrore('Alimento non trovato sul web. Crealo manualmente con i valori per 100g.');
    } catch (e) {
      setRisultati([]);
      setErrore('Ricerca sul web non riuscita. Riprova oppure crealo manualmente.');
    } finally {
      setCaricamento(false);
    }
  };

  return (
    <div style={{ marginTop: 5 }}>
      <button
        type="button"
        onClick={cerca}
        disabled={caricamento}
        aria-expanded={aperto}
        style={{ width: '100%', textAlign: 'left', background: GRIGIO_FONDO, border: `1px solid ${BORDO}`, borderRadius: 'var(--radius-tasto)', padding: '8px 10px', cursor: caricamento ? 'default' : 'pointer', color: '#000' }}
      >
        <strong style={{ color: '#000', fontSize: 14 }}>Cerca sul web</strong>
        <span style={{ display: 'block', fontSize: 11, color: GRIGIO_SCURO }}>“{query}”</span>
      </button>
      {aperto && (
        <PannelloEsterno>
          <div style={{ fontWeight: 700, fontSize: 12, color: '#000', marginBottom: 6 }}>RISULTATI DAL WEB · per 100g</div>
          {caricamento && <CaricamentoRicerca />}
          {!caricamento && errore && <div style={{ fontSize: 12.5, color: GRIGIO_SCURO }}>{errore}</div>}
          {!caricamento && !scelto && risultati.map((a) => (
            <div key={`${a.nome}-${a.marca}`} style={{ marginBottom: 5 }}>
              <SuggerimentoAlimento
                nome={a.nome}
                motivo={a.marca || undefined}
                valori={`K${mostra(a.kcal)} C${mostra(a.c)} P${mostra(a.p)} G${mostra(a.g)}`}
                nota={(a.c === null || a.p === null || a.g === null) ? 'Valori mancanti da aggiungere manualmente' : undefined}
                onClick={() => setScelto(a)}
              />
            </div>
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
        </PannelloEsterno>
      )}
    </div>
  );
}
