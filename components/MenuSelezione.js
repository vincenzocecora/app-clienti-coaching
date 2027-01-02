'use client';

import { useEffect, useRef, useState } from 'react';
import PopupSulPosto from './PopupSulPosto';
import { useChiusuraClickFuori } from '../lib/chiusura-click-fuori';
import { GRADIENTE_BORDEAUX } from '../lib/gradiente-bordeaux';
import { PAUSA_RICERCA_MENU_MS, indiceOpzionePerPrefisso } from '../lib/menu-selezione-tastiera';

// Punto 5 — selezioni: UNA sola regola secondo il tipo di scelta,
// vecchi meccanismi eliminati (niente tendina del telefono).
// Più di 2 opzioni: sempre questo menu sul posto unico, ancorato
// al campo/tasto, sopra tutto (PopupSulPosto), si chiude
// scegliendo o toccando fuori. Liste lunghe scorrono dentro il
// menu. Opzioni alte 32, angoli 10 scocca / opzione pillola, selezionata
// gradiente bordeaux con scritta bianca; solo colori di sistema.
// Solo 2 opzioni (M/F): SceltaDue, due tasti affiancati uguali
// in registrazione, entrambi bordeaux all'apertura e sfumatura
// grigio-bianco il selezionato; nel pannello coach il tasto sesso e' a pop-up
// trasparente, TastoSessoCoach in app/coach/page.js.
// Peso e timer restano a rotella: eccezione dichiarata, valori
// numerici a scorrimento, non scelte da elenco.
export const STILE_MENU_SELEZIONE = { background: '#fff', border: '1px solid #D8D8D8', borderRadius: 10, padding: 8, boxSizing: 'border-box', boxShadow: '0 8px 24px rgba(0,0,0,.25)' };
export const stileOpzioneMenuSelezione = (selezionata, evidenziata = false) => ({
  display: 'block', width: '100%', height: 32, minHeight: 32, padding: '0 8px',
  border: selezionata || evidenziata ? '1px solid #4d0000' : '1px solid #D8D8D8', borderRadius: 'var(--radius-tasto)',
  background: selezionata ? GRADIENTE_BORDEAUX : evidenziata ? 'var(--gradiente-argento)' : '#fff',
  color: selezionata ? '#fff' : evidenziata ? '#4d0000' : '#000',
  boxShadow: evidenziata ? 'inset 0 0 0 1px #4d0000' : 'none',
  fontSize: 12, fontWeight: 700, textAlign: 'left', cursor: 'pointer',
  overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap',
});

// Tastiera PC unica per ogni tendina con opzioni (anche i menu
// personalizzati che non usano MenuSelezione): a menu aperto,
// digitare evidenzia per prefisso cumulativo, frecce spostano,
// Invio sceglie e chiude, Esc chiude senza cambiare, Backspace
// corregge la sequenza, una pausa la azzera. Nessuna tastiera
// virtuale forzata: sul telefono resta tutto com'era.
export function useTastieraOpzioni({ aperto, opzioni, indiceIniziale = -1, onScegli, onChiudi, onEvidenzia }) {
  const [evidenziata, setEvidenziata] = useState(-1);
  const sequenzaRef = useRef('');
  const ultimoTastoRef = useRef(0);
  const opzioniRef = useRef(opzioni);
  const azioniRef = useRef({ onScegli, onChiudi, onEvidenzia });
  const elementiRef = useRef([]);
  opzioniRef.current = opzioni;
  azioniRef.current = { onScegli, onChiudi, onEvidenzia };

  useEffect(() => {
    if (!aperto) return;
    sequenzaRef.current = '';
    ultimoTastoRef.current = 0;
    setEvidenziata(indiceIniziale);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [aperto]);

  useEffect(() => {
    if (!aperto || evidenziata < 0) return;
    azioniRef.current.onEvidenzia?.(evidenziata);
    const el = elementiRef.current[evidenziata];
    if (el) requestAnimationFrame(() => el.scrollIntoView({ block: 'nearest' }));
  }, [aperto, evidenziata]);

  useEffect(() => {
    if (!aperto) return undefined;
    const gestisci = (e) => {
      if (e.ctrlKey || e.metaKey || e.altKey) return;
      const bersaglio = e.target;
      if (bersaglio && (bersaglio.isContentEditable || ['INPUT', 'TEXTAREA', 'SELECT'].includes(bersaglio.tagName))) return;
      const elenco = opzioniRef.current || [];
      const attiva = (i) => i >= 0 && i < elenco.length && !elenco[i]?.disabilitata;
      if (e.key === 'Escape') {
        e.preventDefault(); e.stopPropagation();
        azioniRef.current.onChiudi?.();
        return;
      }
      if (e.key === 'Enter') {
        if (!attiva(evidenziata)) return;
        e.preventDefault(); e.stopPropagation();
        azioniRef.current.onScegli?.(elenco[evidenziata], evidenziata);
        return;
      }
      if (e.key === 'ArrowDown' || e.key === 'ArrowUp') {
        e.preventDefault(); e.stopPropagation();
        const passo = e.key === 'ArrowDown' ? 1 : -1;
        let i = evidenziata;
        for (let n = 0; n < elenco.length; n += 1) {
          i = (i + passo + elenco.length) % elenco.length;
          if (attiva(i)) { setEvidenziata(i); break; }
        }
        return;
      }
      if (e.key === 'Backspace') {
        if (!sequenzaRef.current) return;
        e.preventDefault(); e.stopPropagation();
        sequenzaRef.current = sequenzaRef.current.slice(0, -1);
        ultimoTastoRef.current = Date.now();
        const i = indiceOpzionePerPrefisso(elenco, sequenzaRef.current);
        if (attiva(i)) setEvidenziata(i);
        return;
      }
      if (e.key.length !== 1) return;
      e.preventDefault(); e.stopPropagation();
      const adesso = Date.now();
      if (adesso - ultimoTastoRef.current > PAUSA_RICERCA_MENU_MS) sequenzaRef.current = '';
      ultimoTastoRef.current = adesso;
      sequenzaRef.current += e.key;
      const i = indiceOpzionePerPrefisso(elenco, sequenzaRef.current);
      if (attiva(i)) setEvidenziata(i);
    };
    document.addEventListener('keydown', gestisci, true);
    return () => document.removeEventListener('keydown', gestisci, true);
  }, [aperto, evidenziata]);

  return {
    evidenziata,
    setEvidenziata,
    registraOpzione: (indice) => (el) => { elementiRef.current[indice] = el; },
  };
}

// opzioni: [{ valore, etichetta }]. valore '' = nessuna scelta,
// etichettaVuota mostrata sul tasto (e come prima opzione se
// opzioneVuota). testoTasto: scritta fissa del tasto (es. '+')
// per le scelte che non restano selezionate (aggiungi alimento).
export default function MenuSelezione({
  valore = '', opzioni = [], onScegli, etichettaVuota = '—', opzioneVuota = false,
  testoTasto, ariaLabel, title, stile, larghezzaMenu = 220, allineamento = 'sinistra',
  contesto, disabilitato = false,
}) {
  const [aperto, setAperto] = useState(false);
  const [visibili, setVisibili] = useState(80);
  const ancoraRef = useRef(null);
  useChiusuraClickFuori(() => setAperto(false));
  const scelta = opzioni.find((o) => o.valore === valore);
  const testo = testoTasto ?? (scelta ? scelta.etichetta : etichettaVuota);
  const opzioniComplete = opzioneVuota ? [{ valore: '', etichetta: etichettaVuota }, ...opzioni] : opzioni;
  const indiceScelta = opzioniComplete.findIndex((o) => o.valore === valore);
  const { evidenziata, setEvidenziata, registraOpzione } = useTastieraOpzioni({
    aperto,
    opzioni: opzioniComplete,
    indiceIniziale: indiceScelta,
    onChiudi: () => setAperto(false),
    onScegli: (o) => { setAperto(false); onScegli(o.valore); },
    onEvidenzia: (i) => setVisibili((n) => Math.max(n, i + 1)),
  });
  return (
    <span data-popup-sul-posto style={{ position: 'relative', display: 'inline-flex', minWidth: 0, width: stile?.width === '100%' ? '100%' : undefined, flex: stile?.flex }}>
      <button
        ref={ancoraRef}
        type="button"
        aria-label={ariaLabel}
        title={title}
        aria-haspopup="listbox"
        aria-expanded={aperto}
        disabled={disabilitato}
        onClick={() => { setVisibili(80); setAperto(!aperto); }}
        style={{
          height: 31, minHeight: 31, boxSizing: 'border-box', background: '#fff', color: '#000',
          border: '1px solid #b4b4b4', borderRadius: 6, fontSize: 13, padding: '2px 8px',
          display: 'inline-flex', alignItems: 'center', justifyContent: 'space-between', gap: 6,
          cursor: disabilitato ? 'default' : 'pointer', opacity: disabilitato ? 0.55 : 1,
          ...(aperto ? { border: '1px solid #4d0000', boxShadow: 'inset 0 0 0 1px #4d0000' } : {}),
          ...stile,
        }}
      >
        <span style={{ overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>{testo}</span>
        {testoTasto == null && <span aria-hidden="true" style={{ color: '#888', fontSize: 10, flexShrink: 0 }}>▾</span>}
      </button>
      {aperto && (
        <PopupSulPosto contesto={contesto} ancora={ancoraRef} allineamento={allineamento} scarto={4} stile={{ ...STILE_MENU_SELEZIONE, width: larghezzaMenu, maxWidth: 'calc(100dvw - 16px)' }}>
          <div
            role="listbox"
            aria-label={ariaLabel}
            style={{ display: 'flex', flexDirection: 'column', gap: 4, maxHeight: 260, overflowY: 'auto' }}
            onScroll={(e) => {
              const el = e.currentTarget;
              if (el.scrollTop + el.clientHeight > el.scrollHeight - 240) setVisibili((n) => Math.min(opzioni.length, n + 120));
            }}
          >
            {opzioniComplete.slice(0, visibili).map((o, i) => (
              <button key={`${o.valore}-${i}`} ref={registraOpzione(i)} type="button" role="option" aria-selected={valore === o.valore} aria-pressed={valore === o.valore} data-evidenziata={evidenziata === i || undefined} style={stileOpzioneMenuSelezione(valore === o.valore, evidenziata === i)} onMouseEnter={() => setEvidenziata(i)} onClick={() => { setAperto(false); onScegli(o.valore); }}>{o.etichetta}</button>
            ))}
          </div>
        </PopupSulPosto>
      )}
    </span>
  );
}

// Solo 2 opzioni (M/F): due tasti affiancati uguali in
// registrazione. All'apertura entrambi bordeaux con lettera
// bianca; il selezionato diventa sfumatura grigio-bianco di
// sistema con lettera bordeaux,
// l'altro resta bordeaux. Solo colori di sistema. Pannello
// coach escluso: li' il tasto sesso e' il pop-up trasparente
// approvato 2026-12-24.
export function SceltaDue({ valore, opzioni, onScegli, ariaLabel, stile, stileTasto }) {
  return (
    <span role="group" aria-label={ariaLabel} style={{ display: 'inline-flex', gap: 6, ...stile }}>
      {opzioni.map((o) => {
        const selezionata = valore === o.valore;
        return (
          <button
            key={o.valore}
            type="button"
            className="tasto-scelta-due"
            aria-pressed={selezionata}
            onClick={() => onScegli(o.valore)}
            style={{
              height: 32, minHeight: 32, minWidth: 44, padding: '0 10px', borderRadius: 'var(--radius-tasto)',
              border: selezionata ? '1px solid #4d0000' : '1px solid #D8D8D8',
              background: selezionata ? 'var(--gradiente-argento)' : GRADIENTE_BORDEAUX,
              color: selezionata ? '#4d0000' : '#fff', fontSize: 13, fontWeight: 800, cursor: 'pointer',
              ...stileTasto,
            }}
          >{o.etichetta}</button>
        );
      })}
    </span>
  );
}
