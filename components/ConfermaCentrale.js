'use client';

// Unico pop-up centrale di conferma dell'app, stile fisso approvato
// "Salvare nel diario" (regola Vincenzo 2026-12-21): riquadro bianco
// senza bordo esterno, Annulla bianco con bordo bordeaux sottile e
// testo nero, Conferma/Elimina bordeaux sfumato più scuro ai lati
// con testo bianco e rigo bianco sottile. Lo stile vive nelle classi
// .popup-centrale* di app/globals.css: niente stili inline e niente
// regole globali su div[role="dialog"], così i pop-up complessi
// (calendario coach, Invia programmazione, richiesta notifiche)
// restano fuori da questo stile e tengono il loro.
//
// children facoltativo tra sottotitolo e tasti (es. campo rinomina);
// titoloNero per i titoli neri approvati (es. giornate salvate).
// onSfondo facoltativo: chiamato solo toccando fuori dal riquadro.
export default function ConfermaCentrale({
  titolo,
  sottotitolo,
  testoAnnulla = 'Annulla',
  testoConferma = 'Conferma',
  onAnnulla,
  onConferma,
  onSfondo,
  className,
  disabilitato = false,
  titoloNero = false,
  children,
}) {
  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label={titolo}
      className={className ? `popup-centrale ${className}` : 'popup-centrale'}
      onClick={onSfondo ? (e) => { if (e.target === e.currentTarget) onSfondo(); } : undefined}
    >
      <div className="popup-centrale-riquadro">
        <div className={titoloNero ? 'popup-centrale-titolo popup-centrale-titolo-nero' : 'popup-centrale-titolo'}>{titolo}</div>
        {sottotitolo && <div className="popup-centrale-sottotitolo">{sottotitolo}</div>}
        {children}
        <div className="popup-centrale-azioni">
          <button type="button" className="popup-centrale-annulla" onClick={onAnnulla} disabled={disabilitato}>{testoAnnulla}</button>
          <button type="button" className="popup-centrale-conferma" onClick={onConferma} disabled={disabilitato}>{testoConferma}</button>
        </div>
      </div>
    </div>
  );
}
