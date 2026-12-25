import { analizzaTestoCorrezionePromemoriaCheck, analizzaTestoPromemoriaCheck } from '../lib/promemoria-check-testo';
import { analizzaTestoPromemoriaPeso } from '../lib/promemoria-peso-testo';
import { isMessaggioNuovaProgrammazione } from '../lib/messaggio-nuova-programmazione';

// Rendering chat condiviso cliente/coach. Solo i messaggi automatici
// esatti evidenziano in grassetto bordeaux (#4d0000): check nome, data
// e ora; peso PESO e ANDAMENTO PESO maiuscoli; nuova programmazione
// e APP. Su fondo bordeaux del pannello coach si usa il bianco
// grassetto di sistema per restare leggibile. Sono span, mai link.
export default function TestoMessaggioChat({ testo, coloreEvidenziazione = '#4d0000' }) {
  const evidenziato = {
    color: coloreEvidenziazione,
    fontWeight: 800,
    textDecoration: 'none',
  };
  if (isMessaggioNuovaProgrammazione(testo)) {
    return (
      <>
        <strong style={evidenziato}>Nuova programmazione</strong>
        {' pronta in '}
        <strong style={evidenziato}>APP</strong>
        {'! 💪🏻📲'}
      </>
    );
  }
  if (analizzaTestoPromemoriaPeso(testo)) {
    return (
      <>
        {'Ricordati di inviarmi il '}
        <strong style={evidenziato}>PESO</strong>
        {' nella sezione '}
        <strong style={evidenziato}>ANDAMENTO PESO</strong>
        {' ⚖️'}
      </>
    );
  }
  const correzione = analizzaTestoCorrezionePromemoriaCheck(testo);
  if (correzione) {
    return (
      <>
        {'Ciao '}
        <strong style={evidenziato}>{correzione.nome}</strong>
        {"! ⚠️ Correzione orario: l'appuntamento per il check di domani "}
        <strong style={evidenziato}>{correzione.data}</strong>
        {' è alle '}
        <strong style={evidenziato}>{correzione.ora}</strong>
        {'. Conferma il tuo appuntamento quì in chat. 💪🏻'}
      </>
    );
  }
  const promemoria = analizzaTestoPromemoriaCheck(testo);
  if (!promemoria) return <>{testo}</>;
  return (
    <>
      {'Ciao '}
      <strong style={evidenziato}>{promemoria.nome}</strong>
      {"! Ti ricordo l'appuntamento per il check di domani "}
      <strong style={evidenziato}>{promemoria.data}</strong>
      {' | '}
      <strong style={evidenziato}>{promemoria.ora}</strong>
      {'. Conferma il tuo appuntamento quì in chat. 💪🏻'}
      {promemoria.aggiunta.split('*').map((parte, i) => i % 2 ? <strong key={i} style={evidenziato}>{parte}</strong> : parte)}
    </>
  );
}
