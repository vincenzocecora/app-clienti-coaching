'use client';

import { useRef, useState } from 'react';
import PopupSulPosto from './PopupSulPosto';
import { useChiusuraClickFuori } from '../lib/chiusura-click-fuori';
import { GRADIENTE_ARGENTO, GRADIENTE_BORDEAUX } from '../lib/gradiente-bordeaux';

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
export const stileOpzioneMenuSelezione = (selezionata) => ({
  display: 'block', width: '100%', height: 32, minHeight: 32, padding: '0 8px',
  border: selezionata ? '1px solid #4d0000' : '1px solid #D8D8D8', borderRadius: 'var(--radius-tasto)',
  background: selezionata ? GRADIENTE_ARGENTO : GRADIENTE_BORDEAUX, color: selezionata ? '#4d0000' : '#fff',
  fontSize: 12, fontWeight: 700, textAlign: 'left', cursor: 'pointer',
  overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap',
});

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
            {opzioneVuota && (
              <button type="button" role="option" aria-selected={valore === ''} aria-pressed={valore === ''} style={stileOpzioneMenuSelezione(valore === '')} onClick={() => { setAperto(false); onScegli(''); }}>{etichettaVuota}</button>
            )}
            {opzioni.slice(0, visibili).map((o) => (
              <button key={o.valore} type="button" role="option" aria-selected={valore === o.valore} aria-pressed={valore === o.valore} style={stileOpzioneMenuSelezione(valore === o.valore)} onClick={() => { setAperto(false); onScegli(o.valore); }}>{o.etichetta}</button>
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
