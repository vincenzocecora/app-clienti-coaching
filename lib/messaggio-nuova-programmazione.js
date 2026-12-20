// Messaggio esatto inviato dal tasto Invia nell'editor coach.
// Nel database e nella push resta testo semplice; solo il rendering
// chat evidenzia "Nuova programmazione" e "APP" in grassetto bordeaux.
export const TESTO_NUOVA_PROGRAMMAZIONE = 'Nuova programmazione pronta in APP! 💪🏻📲';

export function isMessaggioNuovaProgrammazione(testo) {
  return String(testo || '') === TESTO_NUOVA_PROGRAMMAZIONE;
}
