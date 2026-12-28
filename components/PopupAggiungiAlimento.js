'use client';

import { useEffect, useMemo, useRef, useState } from 'react';
import CampoRicerca from './CampoRicerca';
import TastoX from './TastoX';
import {
  BORDO,
  BORDEAUX,
  CampoGrammi,
  GRADIENTE_BORDEAUX,
  GRADIENTE_ARGENTO,
  SuggerimentoAlimento,
  stileFondoAlimento,
} from './alimentazione-ui';
import { cercaAlimenti, selezionaGrammatura } from '../lib/alimenti';
import { useBloccoScrollPopupCentrale } from '../lib/blocco-scroll-popup-centrale';
import { calcolaTotaliAlimenti } from '../lib/giornate-salvate';
import { formattaIntero, pulisciNumeroNonNegativo, testoCampoNumero, testoValoriAlimento } from '../lib/numeri-non-negativi';

function nomePastoTitolo(nome) {
  const testo = String(nome || '').toLowerCase();
  return testo ? testo.charAt(0).toUpperCase() + testo.slice(1) : '';
}

function testoValori(valori) {
  return `K${formattaIntero(valori.kcal)}  C${formattaIntero(valori.c)}  P${formattaIntero(valori.p)}  G${formattaIntero(valori.g)}`;
}

// Pop-up unico del tasto + (Vincenzo 2026-12-28), entrambe le
// modalità: ricerca con suggerimenti mentre si scrive e lista
// degli alimenti già nel pasto, entrambe a scorrimento interno
// indipendente; pop-up fermo, ricerca e Fatto sempre visibili
// anche con tastiera aperta. MANUALE: alimento scelto ->
// grammatura selezionata + OK -> entra in lista e il pop-up
// resta aperto pronto per il prossimo. AUTOMATICO: alimento
// scelto entra subito e la grammatura la decide il Generatore,
// pop-up resta aperto. La barra di ricerca nel pasto resta
// com'era (inserimento diretto), questo sostituisce solo il
// vecchio elenco lungo del +.
export default function PopupAggiungiAlimento({
  nomePasto,
  modalita,
  tuttiAlimenti,
  alimentiPasto,
  onAggiungi,
  onChiudi,
}) {
  useBloccoScrollPopupCentrale(true);
  const [ricerca, setRicerca] = useState('');
  const [selezionato, setSelezionato] = useState(null);
  const [grammi, setGrammi] = useState('100');
  const ricercaRef = useRef(null);
  const aggiuntiRef = useRef(null);
  const manuale = modalita === 'manuale';
  const titoloPasto = nomePastoTitolo(nomePasto);

  const suggerimenti = useMemo(
    () => (ricerca.trim() ? cercaAlimenti(ricerca.trim(), tuttiAlimenti, 30) : []),
    [ricerca, tuttiAlimenti],
  );
  const numeroGrammi = parseFloat(String(grammi).replace(',', '.'));
  const grammiValidi = Number.isFinite(numeroGrammi) && numeroGrammi > 0;
  const valoriSelezionato = selezionato && grammiValidi
    ? testoValori(calcolaTotaliAlimenti([{ ...selezionato, grammi: numeroGrammi }]))
    : '';

  const focalizzaRicerca = () => {
    requestAnimationFrame(() => ricercaRef.current?.querySelector('input')?.focus());
  };

  useEffect(() => { focalizzaRicerca(); }, []);
  useEffect(() => {
    if (!selezionato) return;
    const campo = document.querySelector('[data-grammi-popup-piu="1"]');
    if (!campo) return;
    campo.focus();
    campo.select();
    try { campo.setSelectionRange(0, campo.value.length); } catch { /* selezione non disponibile */ }
  }, [selezionato]);
  useEffect(() => {
    const lista = aggiuntiRef.current;
    if (lista) lista.scrollTop = lista.scrollHeight;
  }, [alimentiPasto.length]);

  const scegli = (alimento) => {
    if (!manuale) {
      onAggiungi(alimento, 100);
      setRicerca('');
      focalizzaRicerca();
      return;
    }
    setSelezionato(alimento);
    setGrammi('100');
  };

  const confermaManuale = () => {
    if (!selezionato || !grammiValidi) return;
    onAggiungi(selezionato, numeroGrammi);
    setSelezionato(null);
    setGrammi('100');
    setRicerca('');
    focalizzaRicerca();
  };

  return (
    <div
      role="dialog"
      aria-modal="true"
      data-popup-centrale="1"
      aria-label={`Aggiungi a ${titoloPasto}`}
      onKeyDown={(e) => { if (e.key === 'Escape') onChiudi(); }}
      style={{
        position: 'fixed',
        inset: 0,
        zIndex: 300,
        background: 'rgba(0,0,0,.45)',
        display: 'flex',
        alignItems: 'flex-start',
        justifyContent: 'center',
        padding: 'calc(env(safe-area-inset-top) + 12px) 14px 12px',
        boxSizing: 'border-box',
        overscrollBehavior: 'none',
      }}
    >
      <div
        style={{
          background: GRADIENTE_ARGENTO,
          backgroundColor: '#fff',
          borderRadius: 16,
          padding: '14px 14px 12px',
          maxWidth: 390,
          width: '100%',
          height: 'min(680px, calc(100dvh - env(safe-area-inset-top) - 24px))',
          maxHeight: 'calc(100dvh - env(safe-area-inset-top) - 24px)',
          boxSizing: 'border-box',
          boxShadow: '0 12px 32px rgba(0,0,0,.32)',
          display: 'flex',
          flexDirection: 'column',
          overflow: 'hidden',
        }}
      >
        <div style={{ position: 'relative', textAlign: 'center', marginBottom: 10, flexShrink: 0 }}>
          <div className="popup-centrale-titolo" style={{ fontSize: 16 }}>Aggiungi a {titoloPasto}</div>
          <div style={{ fontSize: 10.5, fontWeight: 800, color: BORDEAUX, marginTop: 2 }}>
            {manuale ? 'MANUALE' : 'AUTOMATICO'}
          </div>
          <TastoX
            variante="chiusura"
            aria-label="Chiudi aggiungi alimento"
            onClick={onChiudi}
            style={{ position: 'absolute', right: 0, top: 0, padding: 2 }}
          />
        </div>

        <div ref={ricercaRef} style={{ display: 'flex', flexShrink: 0 }}>
          <CampoRicerca
            placeholder="Cerca alimento…"
            valore={ricerca}
            onCambia={(testo) => { setRicerca(testo); setSelezionato(null); }}
            ariaLabel={`Cerca alimento da aggiungere a ${titoloPasto}`}
          />
        </div>

        {selezionato ? (
          <div style={{ flexShrink: 0, marginTop: 8, background: '#fff', border: `1px solid ${BORDO}`, borderRadius: 8, padding: '8px 9px', boxSizing: 'border-box' }}>
            <strong style={{ display: 'block', fontSize: 13, color: '#000', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
              {selezionato.nome}
            </strong>
            <div style={{ display: 'flex', alignItems: 'center', gap: 8, marginTop: 7 }}>
              <span style={{ display: 'inline-flex', alignItems: 'center', gap: 3 }}>
                <CampoGrammi
                  data-grammi-popup-piu="1"
                  altezza={31}
                  value={grammi}
                  onFocus={selezionaGrammatura}
                  onClick={selezionaGrammatura}
                  onChange={(e) => setGrammi(pulisciNumeroNonNegativo(e.target.value))}
                  onKeyDown={(e) => { if (e.key === 'Enter') { e.preventDefault(); confermaManuale(); } }}
                  inputMode="decimal"
                  aria-label={`Grammi ${selezionato.nome}`}
                  style={{ width: 58, flex: '0 0 58px', fontSize: 13 }}
                />
                <span style={{ fontSize: 11, color: '#000' }}>g</span>
              </span>
              <span style={{ flex: 1, minWidth: 0, fontSize: 10.5, color: '#000', whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>
                {valoriSelezionato}
              </span>
              <button
                type="button"
                onClick={confermaManuale}
                disabled={!grammiValidi}
                style={{
                  height: 31,
                  minWidth: 58,
                  borderRadius: 'var(--radius-tasto)',
                  border: '1px solid #fff',
                  background: GRADIENTE_BORDEAUX,
                  color: '#fff',
                  fontSize: 13,
                  fontWeight: 800,
                  cursor: grammiValidi ? 'pointer' : 'default',
                  opacity: grammiValidi ? 1 : 0.45,
                  padding: '2px 12px',
                  boxSizing: 'border-box',
                }}
              >
                OK
              </button>
            </div>
          </div>
        ) : (
          <div
            data-lista-suggerimenti-popup="1"
            style={{
              flex: '1 1 auto',
              minHeight: 64,
              overflowY: 'auto',
              overscrollBehavior: 'contain',
              WebkitOverflowScrolling: 'touch',
              display: 'flex',
              flexDirection: 'column',
              gap: 4,
              marginTop: 8,
              paddingRight: 2,
              boxSizing: 'border-box',
            }}
          >
            {ricerca.trim() ? suggerimenti.map(({ alimento: a, motivo }) => (
              <SuggerimentoAlimento
                key={a.nome}
                nome={a.nome}
                motivo={motivo}
                valori={testoValoriAlimento(a)}
                onClick={() => scegli(a)}
              />
            )) : (
              <div style={{ fontSize: 12, color: '#555', textAlign: 'center', padding: '14px 8px' }}>
                Scrivi il nome dell’alimento: i suggerimenti compaiono mentre scrivi.
              </div>
            )}
            {ricerca.trim() && !suggerimenti.length && (
              <div style={{ fontSize: 12, color: '#555', textAlign: 'center', padding: '14px 8px' }}>
                Nessun alimento trovato.
              </div>
            )}
          </div>
        )}

        <div style={{ flexShrink: 0, marginTop: 10 }}>
          <strong style={{ display: 'block', fontSize: 12.5, color: BORDEAUX, marginBottom: 5 }}>
            Aggiunti a {titoloPasto}
          </strong>
          <div
            ref={aggiuntiRef}
            data-lista-aggiunti-popup="1"
            style={{
              maxHeight: 132,
              overflowY: 'auto',
              overscrollBehavior: 'contain',
              WebkitOverflowScrolling: 'touch',
              display: 'flex',
              flexDirection: 'column',
              gap: 3,
              paddingRight: 2,
              boxSizing: 'border-box',
            }}
          >
            {alimentiPasto.length ? alimentiPasto.map((alimento, i) => (
              <div
                key={alimento.id || `${alimento.nome}-${i}`}
                style={{
                  display: 'flex',
                  alignItems: 'center',
                  gap: 6,
                  fontSize: 13,
                  lineHeight: 1.15,
                  padding: '4px 6px',
                  ...stileFondoAlimento,
                  color: '#000',
                  border: `1px solid ${alimento.fissato ? BORDEAUX : 'transparent'}`,
                  borderRadius: 6,
                  boxSizing: 'border-box',
                  flexShrink: 0,
                }}
              >
                <span style={{ flex: 1, minWidth: 0, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap', fontWeight: 700 }}>
                  {alimento.nome}
                </span>
                <span style={{ fontSize: 9, color: alimento.fissato ? BORDEAUX : '#000', whiteSpace: 'nowrap', flexShrink: 0 }}>
                  {testoValori(calcolaTotaliAlimenti([alimento]))}
                </span>
                <span style={{ fontSize: 11, fontWeight: 800, whiteSpace: 'nowrap', flexShrink: 0 }}>
                  {testoCampoNumero(alimento.grammi)} g
                </span>
              </div>
            )) : (
              <div style={{ fontSize: 12, color: '#555', padding: '6px 2px' }}>Nessun alimento in questo pasto.</div>
            )}
          </div>
        </div>

        <button
          type="button"
          className="popup-centrale-annulla"
          onClick={onChiudi}
          style={{ width: '100%', marginTop: 12, flexShrink: 0 }}
        >
          Fatto · Chiudi
        </button>
      </div>
    </div>
  );
}
