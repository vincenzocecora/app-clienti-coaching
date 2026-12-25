// Striscia giorni Generatore (audit21 Blocco E): tocchi rapidi
// accumulati e tocchi annullati senza effetto.
//
// Prima ogni tocco programmava il proprio cambio giorno dopo
// l'animazione, partendo sempre dalla data visualizzata: due
// tocchi rapidi (+1, +1) producevano due arrivi sulla stessa data
// e il secondo tocco si perdeva. Ora gli spostamenti richiesti
// mentre l'animazione è in attesa si sommano sulla stessa data di
// partenza e l'arrivo è uno solo, alla fine dell'ultima attesa.
export function creaNavigatoreStrisciaGiorni({
  ritardoMs = 250,
  programma = (fn, ms) => setTimeout(fn, ms),
  annullaProgramma = (id) => clearTimeout(id),
  onScostamento = () => {},
  onArrivo = () => {},
} = {}) {
  let timer = null;
  let spostamento = 0;
  let dataBase = null;

  const vai = (giorni, base) => {
    if (!giorni) {
      onScostamento(0);
      return;
    }
    if (timer === null) {
      dataBase = base;
      spostamento = 0;
    }
    spostamento += giorni;
    onScostamento(spostamento);
    if (timer !== null) annullaProgramma(timer);
    timer = programma(() => {
      const arrivoSpostamento = spostamento;
      const arrivoBase = dataBase;
      timer = null;
      spostamento = 0;
      dataBase = null;
      onArrivo(arrivoBase, arrivoSpostamento);
    }, ritardoMs);
  };

  // Tocco annullato dal sistema (pointercancel): nessun cambio
  // giorno, la striscia torna al centro. Se un arrivo da tocco
  // precedente è già in attesa resta quello, senza aggiunte.
  const annulla = () => {
    if (timer === null) onScostamento(0);
  };

  return { vai, annulla, inAttesa: () => timer !== null };
}
