'use client';

import { useBloccoScrollPopupCentrale } from '../lib/blocco-scroll-popup-centrale';
import { testoTastoInAzione } from './Caricamento';

// Unico pop-up centrale di conferma dell'app, stile ufficiale
// audit grafico 2026-12-22: scocca argento orizzontale (gradiente
// pasti/totali, sostituisce il bianco "Salvare nel diario"),
// titolo sempre nero e in grassetto, didascalia/sottotitolo
// sempre grigio, Annulla bianco con bordo bordeaux sottile e
// testo nero, Conferma/Elimina gradiente bordeaux con testo
// bianco, tasti pillola carattere 15. Stessa
// regola per ogni nuovo pop-up centrale: usare questo componente,
// oppure nei pop-up complessi le sole classi
// .popup-centrale-titolo/.popup-centrale-sottotitolo. Lo stile vive
// nelle classi .popup-centrale* di app/globals.css: niente stili
// inline, niente regole globali su div[role="dialog"] e nessun
// bounce sui tasti Annulla/Conferma/Elimina.
//
// Punto 14: tasto in azione sempre con scritta …
// (testoConfermaInAzione) e disattivato con opacita unica 0,55.
// children facoltativo tra sottotitolo e tasti (es. campo rinomina).
// onSfondo facoltativo: chiamato solo toccando fuori dal riquadro.
export default function ConfermaCentrale({
  titolo,
  sottotitolo,
  testoAnnulla = 'Annulla',
  testoConferma = 'Conferma',
  testoConfermaInAzione,
  onAnnulla,
  onConferma,
  onSfondo,
  className,
  disabilitato = false,
  disabilitatoConferma = false,
  children,
}) {
  useBloccoScrollPopupCentrale();
  return (
    <div
      role="dialog"
      aria-modal="true"
      data-popup-centrale="1"
      aria-label={titolo}
      className={className ? `popup-centrale ${className}` : 'popup-centrale'}
      onClick={onSfondo ? (e) => { if (e.target === e.currentTarget) onSfondo(); } : undefined}
    >
      <div className="popup-centrale-riquadro">
        <div className="popup-centrale-titolo">{titolo}</div>
        {sottotitolo && <div className="popup-centrale-sottotitolo">{sottotitolo}</div>}
        {children}
        <div className="popup-centrale-azioni">
          <button type="button" className="popup-centrale-annulla" onClick={onAnnulla} disabled={disabilitato}>{testoAnnulla}</button>
          <button type="button" className="popup-centrale-conferma" onClick={onConferma} disabled={disabilitato || disabilitatoConferma}>{testoTastoInAzione(disabilitato, testoConfermaInAzione || testoConferma, testoConferma)}</button>
        </div>
      </div>
    </div>
  );
}
