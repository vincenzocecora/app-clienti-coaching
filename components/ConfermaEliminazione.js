'use client';

import ConfermaCentrale from './ConfermaCentrale';
import { testoTastoInAzione } from './Caricamento';

// Punto 3 audit anomalie — eliminazioni a due livelli, una sola
// regola per tutta l'app (vecchi cinque meccanismi eliminati):
//
// A · Importante/irreversibile (programmazione, cliente, giornata
// salvata, alimento creato, nota, svuota Cestino): sempre pop-up
// centrale argento ConfermaCentrale, Annulla bianco / Elimina
// bordeaux. La conseguenza (Cestino, definitiva, tutte le
// programmazioni) sta nel sottotitolo; il tasto dice sempre solo
// "Elimina".
//
// B · Riga piccola (peso, macro feedback, messaggio, appuntamento,
// storico, promemoria, esercizio/riga editor, spuntino extra):
// sempre conferma sul posto sulla stessa riga, "Elimina"
// sottolineato bordeaux e "Annulla" grigio affiancati, stesso
// schema di Pesi inviati. Su fondo bordeaux (bolla coach) gli
// stessi testi diventano bianco / #D8D8D8 per restare leggibili.
//
// Swipe alimenti: gesto approvato invariato in SwipeElimina,
// stessa scritta Elimina e stesso bordeaux. Testi unici ovunque:
// Elimina / Annulla. Solo colori di sistema.
export function ConfermaEliminaCentrale({ testoConfermaInAzione = 'Eliminazione…', ...props }) {
  return <ConfermaCentrale {...props} testoAnnulla="Annulla" testoConferma="Elimina" testoConfermaInAzione={testoConfermaInAzione} />;
}

export function ConfermaEliminaRiga({
  onElimina,
  onAnnulla,
  disabilitato = false,
  suBordeaux = false,
  dimensione = 11,
  style,
}) {
  const base = {
    background: 'none',
    border: 'none',
    padding: 0,
    cursor: disabilitato ? 'default' : 'pointer',
    fontSize: dimensione,
    lineHeight: 1.2,
    whiteSpace: 'nowrap',
  };
  return (
    <span
      data-popup-sul-posto
      style={{ display: 'inline-flex', alignItems: 'center', gap: 6, ...style }}
    >
      <button
        type="button"
        disabled={disabilitato}
        onClick={onElimina}
        style={{ ...base, fontWeight: 700, textDecoration: 'underline', color: suBordeaux ? '#fff' : '#4d0000' }}
      >
        {testoTastoInAzione(disabilitato, 'Eliminazione…', 'Elimina')}
      </button>
      <button
        type="button"
        disabled={disabilitato}
        onClick={onAnnulla}
        style={{ ...base, color: suBordeaux ? '#D8D8D8' : '#555' }}
      >
        Annulla
      </button>
    </span>
  );
}
