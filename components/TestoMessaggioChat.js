import { analizzaTestoPromemoriaCheck } from '../lib/promemoria-check-testo';

// Rendering chat condiviso cliente/coach. Solo il promemoria check
// esatto evidenzia nome, data e ora in grassetto bordeaux (#4d0000);
// su fondo bordeaux del pannello coach si usa un rosa chiarissimo
// per restare leggibile. Data/ora sono span di testo, mai link.
export default function TestoMessaggioChat({ testo, coloreEvidenziazione = '#4d0000' }) {
  const promemoria = analizzaTestoPromemoriaCheck(testo);
  if (!promemoria) return <>{testo}</>;
  const evidenziato = {
    color: coloreEvidenziazione,
    fontWeight: 800,
    textDecoration: 'none',
  };
  return (
    <>
      {'Ciao '}
      <strong style={evidenziato}>{promemoria.nome}</strong>
      {"! Ti ricordo l'appuntamento per il check di domani "}
      <strong style={evidenziato}>{promemoria.data}</strong>
      {' | '}
      <strong style={evidenziato}>{promemoria.ora}</strong>
      {'. Conferma il tuo appuntamento quì in chat. 💪🏻'}
    </>
  );
}
