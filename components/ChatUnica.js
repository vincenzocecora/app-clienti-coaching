import TestoMessaggioChat from './TestoMessaggioChat';
import ContatoreMessaggioChat from './ContatoreMessaggioChat';
import { messaggioChatTroppoLungo } from '../lib/limite-messaggio-chat';
import { GRADIENTE_BORDEAUX } from '../lib/gradiente-bordeaux';
import StatoVuoto from './StatoVuoto';
import { testoTastoInAzione } from './Caricamento';
import { formattaDataOra } from '../lib/date-orari';

// Punto 6 (audit 2026-12-23): chat cliente e coach speculari, un
// solo componente. Propri messaggi a destra bordeaux radiale/testo
// bianco, messaggi dell'altro a sinistra #D8D8D8/testo nero (anche
// anteprime), bolle 12, data 10, campo 13 alto 31, placeholder e
// stato vuoto unici, tasto Invia bordeaux in entrambe, Invio invia
// e Maiusc+Invio va a capo. Evidenziazioni: bordeaux su grigio,
// bianco su bordeaux. Unica differenza di ruolo: la × elimina solo
// per il coach, a destra della data (azioneElimina). Solo colori
// di sistema; vecchie regole separate eliminate.

export function BollaChat({ proprio, testo, data, azioneElimina = null }) {
  return (
    <div
      className={proprio ? 'bolla-chat bolla-chat-propria' : 'bolla-chat bolla-chat-altro'}
      style={{
        alignSelf: proprio ? 'flex-end' : 'flex-start',
        maxWidth: '85%',
        background: proprio ? GRADIENTE_BORDEAUX : '#D8D8D8',
        color: proprio ? '#fff' : '#000',
        borderRadius: 10,
        padding: '6px 9px',
        fontSize: 12,
        lineHeight: 1.25,
      }}
    >
      <div><TestoMessaggioChat testo={testo} coloreEvidenziazione={proprio ? '#fff' : '#4d0000'} /></div>
      <div style={{ display: 'flex', gap: 6, alignItems: 'center', justifyContent: 'flex-end', marginTop: 2, lineHeight: 1 }}>
        <span style={{ fontSize: 10, color: proprio ? '#D8D8D8' : '#555', order: 1 }}>
          {formattaDataOra(data)}
        </span>
        {azioneElimina}
      </div>
    </div>
  );
}

export function StatoVuotoChat() {
  return <StatoVuoto>Nessun messaggio.</StatoVuoto>;
}

export function CampoInvioChat({ valore, onChange, onInvia, invioInCorso = false, style }) {
  const troppoLungo = messaggioChatTroppoLungo(valore);
  return (
    <form
      onSubmit={(e) => { e.preventDefault(); onInvia(); }}
      style={{ display: 'flex', gap: 6, alignItems: 'flex-start', ...style }}
    >
      <div style={{ flex: 1, minWidth: 0 }}>
        <textarea
          rows={2}
          value={valore}
          onChange={(e) => onChange(e.target.value)}
          onKeyDown={(e) => { if (e.key === 'Enter' && !e.shiftKey) { e.preventDefault(); onInvia(); } }}
          placeholder="Scrivi un messaggio…"
          className="no-zoom"
          style={{ width: '100%', boxSizing: 'border-box', padding: '3px 6px', fontSize: 13, height: 31, minHeight: 31, color: '#000' }}
        />
        <ContatoreMessaggioChat testo={valore} />
      </div>
      <button
        type="submit"
        data-bounce="1"
        disabled={invioInCorso || troppoLungo}
        style={{
          height: 31,
          minHeight: 31,
          padding: '3px 10px',
          fontSize: 12,
          fontWeight: 700,
          background: GRADIENTE_BORDEAUX,
          color: '#fff',
          border: 'none',
          borderRadius: 'var(--radius-tasto)',
          cursor: invioInCorso || troppoLungo ? 'not-allowed' : 'pointer',
          flexShrink: 0,
        }}
      >
        {testoTastoInAzione(invioInCorso, 'Invio…', 'Invia')}
      </button>
    </form>
  );
}
