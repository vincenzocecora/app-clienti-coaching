'use client';

import { useEffect, useState } from 'react';
import { arricchisciAlimento } from '../lib/nutrienti';
import { CAMPI_WEB, completaAlimentoWeb } from '../lib/ricerca-web';
import { formattaNumeroEsatto, pulisciNumeroNonNegativo } from '../lib/numeri-non-negativi';
import { BORDO_PASTO, BORDEAUX, BtnAzione, GRIGIO_MEDIO, GRIGIO_SCURO, stileCampo } from './alimentazione-ui';

const formatta = (valore) => formattaNumeroEsatto(valore);

// Conferma di un alimento arrivato dal web (ricerca o codice a barre).
// I valori presenti sono in sola lettura; gli input compaiono soltanto
// per gli elementi mancanti.
export default function ConfermaAlimentoWeb({ scelto, onUsa, notaSalvataggio = 'Salvato per questo cliente in tutte le programmazioni.' }) {
  const [aggiunte, setAggiunte] = useState({});
  const [errore, setErrore] = useState('');

  useEffect(() => {
    setAggiunte({});
    setErrore('');
  }, [scelto]);

  if (!scelto) return null;

  const usa = (salva) => {
    const { alimento, errori } = completaAlimentoWeb(scelto, aggiunte);
    if (errori.length) {
      setErrore(errori[0]);
      return;
    }
    const esito = onUsa(arricchisciAlimento({ ...alimento, nome: alimento.nome.trim() }), salva);
    if (typeof esito === 'string' && esito) setErrore(esito);
  };

  return (
    <div>
      <div style={{ fontSize: 13, marginBottom: 6 }}><strong>{scelto.nome}</strong></div>
      <div style={{ fontSize: 11, color: GRIGIO_SCURO, marginBottom: 7 }}>
        Valori per 100g dal web non modificabili: quelli sono e quelli restano.
        Puoi aggiungere manualmente solo gli elementi mancanti. Se lasci vuoto
        un elemento non obbligatorio, sarà stimato e segnalato nel Report generale.
      </div>
      <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 5, marginBottom: 8 }}>
        {CAMPI_WEB.map(({ chiave, etichetta, unita, obbligatorio }) => {
          const presente = scelto[chiave] !== undefined && scelto[chiave] !== null && scelto[chiave] !== '';
          return (
            <label key={chiave} style={{ fontSize: 11, color: GRIGIO_SCURO, minWidth: 0 }}>
              {etichetta} ({unita})
              {presente ? (
                <span
                  aria-label={`${etichetta}: ${formatta(scelto[chiave])} ${unita}, valore dal web non modificabile`}
                  style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 4, boxSizing: 'border-box', minHeight: 31, fontSize: 14, fontWeight: 700, padding: '3px 6px', background: '#fff', color: '#000', border: `1px solid ${BORDO_PASTO}`, borderRadius: 6 }}
                >
                  <span>{formatta(scelto[chiave])}</span>
                  <span style={{ fontSize: 9, fontWeight: 400, color: GRIGIO_MEDIO, whiteSpace: 'nowrap' }}>dal web</span>
                </span>
              ) : (
                <input
                  value={aggiunte[chiave] || ''}
                  onChange={(e) => { setAggiunte({ ...aggiunte, [chiave]: pulisciNumeroNonNegativo(e.target.value) }); setErrore(''); }}
                  inputMode="decimal"
                  placeholder={chiave === 'kcal' ? 'Aggiungi o automatico' : obbligatorio ? 'Mancante: aggiungi' : 'Mancante: aggiungi'}
                  aria-label={`${etichetta} mancante dal web, aggiungi manualmente`}
                  style={{ ...stileCampo, display: 'block', width: '100%' }}
                />
              )}
            </label>
          );
        })}
        <label style={{ fontSize: 11, color: GRIGIO_SCURO, minWidth: 0 }}>
          di cui proteine nobili (g)
          <span style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 4, boxSizing: 'border-box', minHeight: 31, fontSize: 14, fontWeight: 700, padding: '3px 6px', background: '#fff', color: '#000', border: `1px solid ${BORDO_PASTO}`, borderRadius: 6 }}>
            <span>{(scelto.p === undefined || scelto.p === null) && !aggiunte.p ? '—' : formatta(arricchisciAlimento({ ...scelto, p: scelto.p ?? (parseFloat(String(aggiunte.p).replace(',', '.')) || 0) }).proteineNobili)}</span>
            <span style={{ fontSize: 9, fontWeight: 400, color: GRIGIO_MEDIO, whiteSpace: 'nowrap' }}>calcolate</span>
          </span>
        </label>
      </div>
      {errore && <div role="alert" style={{ fontSize: 11.5, color: BORDEAUX, fontWeight: 700, marginBottom: 7 }}>{errore}</div>}
      <div style={{ display: 'flex', gap: 6 }}>
        <BtnAzione onClick={() => usa(true)} style={{ flex: 1 }}>Salva nella scheda</BtnAzione>
        <BtnAzione variante="secondario" onClick={() => usa(false)} style={{ flex: 1, border: `2px solid ${BORDEAUX}` }}>Usa senza salvare</BtnAzione>
      </div>
      <div style={{ fontSize: 10.5, color: GRIGIO_SCURO, marginTop: 6 }}>{notaSalvataggio}</div>
    </div>
  );
}
