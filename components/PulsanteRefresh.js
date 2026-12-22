'use client';

import { useRef } from 'react';
import { ricaricaPaginaDopoSalvataggi } from '../lib/refresh-pagina';
import IconaRefresh from './IconaRefresh';

// Tasto ricarica pagina condiviso: stessa icona e stesso titolo
// ovunque (il titolo "Ricarica pagina" lo fa entrare nel bounce
// globale di TransizionePagina, come prima). Classe, stile e
// dimensione icona restano quelli di ciascuna pagina. Prima di
// ricaricare salva le modifiche in attesa (debounce diario/
// scheda), come il pull-to-refresh: niente perdita se si aggiorna
// entro 1-2 secondi da una modifica.
export default function PulsanteRefresh({ className, style, dimensioneIcona = 22 }) {
  const ricaricaInCorsoRef = useRef(false);
  const ricarica = () => {
    if (ricaricaInCorsoRef.current) return;
    ricaricaInCorsoRef.current = true;
    ricaricaPaginaDopoSalvataggi();
  };
  return (
    <button type="button" className={className} onClick={ricarica} title="Ricarica pagina" style={style}><IconaRefresh dimensione={dimensioneIcona} /></button>
  );
}
