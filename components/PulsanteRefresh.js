'use client';

import { useRef } from 'react';
import { ricaricaPaginaDopoSalvataggi } from '../lib/refresh-pagina';
import IconaRefresh from './IconaRefresh';

// Punto 8 (audit 2026-12-23) — refresh unico: questo componente
// possiede icona, misura e varianti; nessuna schermata scrive più
// stili o dimensioni proprie per il tasto aggiorna.
// - Icona sempre 22 (eliminate la 32 dell'editor e la 18 HOME).
// - Contenitore secondo la barra: riquadro allineato ai tasti
//   vicini in pannello COACH ed editor (34) e HOME (alto 26);
//   icona libera nelle barre «‹ Indietro» (bianca sul bordeaux) e
//   nel MENÙ (bordeaux sul chiaro, eliminata la pillola bordeaux).
// - Schermate pubbliche (Login, INFO, Registrati, Privacy):
//   nessun tasto, solo pull-to-refresh — eccezione dichiarata.
// Comportamento unico con il pull-to-refresh: prima salva le
// modifiche in attesa, poi ricarica; doppio tocco bloccato e
// niente refresh sotto un pop-up centrale aperto. Il titolo
// "Ricarica pagina" lo fa entrare nel bounce globale di
// TransizionePagina, come prima.
const VARIANTI = {
  pannello: {
    className: 'btn secondario',
    style: { width: 34, height: 34, minWidth: 34, minHeight: 34, padding: 0, display: 'flex', alignItems: 'center', justifyContent: 'center' },
  },
  editor: {
    className: 'btn secondario',
    style: { width: 34, height: 34, minWidth: 34, minHeight: 34, padding: 0, display: 'flex', alignItems: 'center', justifyContent: 'center' },
  },
  home: {
    style: { border: '1px solid rgba(255,255,255,.5)', color: '#fff', borderRadius: 'var(--radius-tasto)', height: 26, padding: '0 8px', cursor: 'pointer', display: 'inline-flex', alignItems: 'center', justifyContent: 'center', boxSizing: 'border-box' },
  },
  barra: {
    style: { background: 'none', border: 'none', color: '#fff', cursor: 'pointer', padding: 0, display: 'inline-flex', alignItems: 'center' },
  },
  menu: {
    style: { background: 'none', border: 'none', color: '#4d0000', cursor: 'pointer', padding: 0, display: 'inline-flex', alignItems: 'center' },
  },
};

export default function PulsanteRefresh({ variante = 'barra' }) {
  const ricaricaInCorsoRef = useRef(false);
  const ricarica = () => {
    if (ricaricaInCorsoRef.current) return;
    if (document.querySelector('[data-popup-centrale="1"], .popup-centrale')) return;
    ricaricaInCorsoRef.current = true;
    ricaricaPaginaDopoSalvataggi();
  };
  const { className, style } = VARIANTI[variante] || VARIANTI.barra;
  return (
    <button type="button" className={className} onClick={ricarica} title="Ricarica pagina" aria-label="Ricarica pagina" style={style}><IconaRefresh dimensione={22} /></button>
  );
}
