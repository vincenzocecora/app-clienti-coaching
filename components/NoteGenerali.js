'use client';
import { useEffect, useRef, useState } from 'react';
import Tendina from './Tendina';
import TastoX from './TastoX';
import { ConfermaEliminaCentrale } from './ConfermaEliminazione';
import { GRADIENTE_BORDEAUX } from '../lib/gradiente-bordeaux';
import { formattaDataOra } from '../lib/date-orari';
import { settimanaVistaDaAssoluta } from '../lib/scheda';
function RotellaFame({ valore, onChange }) {
  const ref = useRef(null);
  useEffect(() => { if (ref.current) ref.current.scrollTop = (valore - 1) * 24; }, []);
  return (
    <span data-rotella-timer="1" ref={ref} aria-label="Sensazione di fame"
      onScroll={(e) => { const v = Math.max(1, Math.min(10, Math.round(e.currentTarget.scrollTop / 24) + 1)); if (v !== valore) onChange(v); }}
      style={{ display: 'inline-block', width: 42, height: 48, overflowY: 'auto', scrollSnapType: 'y mandatory', overscrollBehavior: 'contain', touchAction: 'pan-y', background: '#fff', border: '1px solid var(--bordo)', borderRadius: 6, scrollbarWidth: 'none', verticalAlign: 'middle' }}>
      <span style={{ display: 'block', height: 12 }} />
      {[1,2,3,4,5,6,7,8,9,10].map((n) => (
        <span key={n} style={{ display: 'block', height: 24, lineHeight: '24px', textAlign: 'center', scrollSnapAlign: 'center', fontSize: 14, fontWeight: 800, color: n === valore ? '#4d0000' : 'var(--grigio-attenuato)' }}>{n}</span>
      ))}
      <span style={{ display: 'block', height: 12 }} />
    </span>
  );
}
export default function NoteGenerali({ note, settimana, senzaProssimoCheck, onInvia, onElimina, titolo, conFame, compatta, coachInAlto, recentiInAlto }) {
  const [aperto, setAperto] = useState(false);
  const [testo, setTesto] = useState('');
  const [fame, setFame] = useState(5);
  const [notaDaEliminare, setNotaDaEliminare] = useState(null);
  // Note generali del programma: quelle inserite dal coach dall'editor
  // (autore: 'coach') restano fissate in alto con etichetta "Coach";
  // sotto, in ordine, quelle del cliente con sett1, sett2, ecc.
  // L'indice originale resta quello usato per l'eliminazione.
  const elenco = (note || []).map((n, i) => ({ n, i }));
  const ordinate = coachInAlto
    ? [...elenco.filter(({ n }) => n?.autore === 'coach'), ...elenco.filter(({ n }) => n?.autore !== 'coach')]
    : recentiInAlto
      ? [...elenco].reverse()
      : elenco;
  const noteCoach = coachInAlto ? ordinate.filter(({ n }) => n?.autore === 'coach') : [];
  const noteTendina = coachInAlto ? ordinate.filter(({ n }) => n?.autore !== 'coach') : ordinate;
  // Senza prossimo check la nota si salva con la settimana
  // assoluta (cicli separati: 7 = Settimana 1 del secondo ciclo)
  // ma l'etichetta resta sett1-sett6 come il selettore; con check
  // la settimana è quella vera anche oltre la 6.
  const etichettaSettimana = (valore) => `sett${settimanaVistaDaAssoluta(valore, senzaProssimoCheck)}`;
  const rigaNota = ({ n, i }) => (
    <div key={i} style={{ display: 'flex', gap: 10, marginBottom: 6 }}>
      <strong style={{ color: '#4d0000', whiteSpace: 'nowrap' }}>{coachInAlto && n?.autore === 'coach' ? 'Coach' : `${etichettaSettimana(n.settimana)}${conFame && formattaDataOra(n?.dataOra) ? ` · ${formattaDataOra(n.dataOra)}` : ''}`}</strong>
      <span style={{ color: '#000', whiteSpace: 'pre-wrap', flex: 1 }}>{n.testo}</span>
      {onElimina && <TastoX variante={compatta ? 'compatta' : 'riga'} aria-label="Elimina nota" onClick={() => setNotaDaEliminare(i)} style={compatta ? { flex: '0 0 auto' } : { padding: 0, width: 16, height: 16, flex: '0 0 auto' }} />}
    </div>
  );
  const invia = () => { const t = testo.trim(); if (!onInvia) return; if (!conFame && !t) return; onInvia(conFame ? `Fame ${fame}/10${t ? ` — ${t}` : ''}` : t, settimana); setTesto(''); };
  // Feedback macro cliente: stessa altezza e stesso font dei
  // titoli sezione (regola unica .titolo-feedback-macro in
  // globals.css, condivisa con .sezione > h2). Editor compatto
  // e Note generali invariati.
  const feedbackCliente = conFame && !compatta;
  return (
    <>
    <div style={{ marginTop: 14, marginBottom: 16, border: conFame ? '2px solid #4d0000' : 'none', borderRadius: 8, overflow: 'hidden' }}>
      <button type="button" className={feedbackCliente ? 'titolo-feedback-macro' : undefined} aria-expanded={aperto} onClick={() => setAperto((v) => !v)} style={{ width: '100%', textAlign: 'left', background: coachInAlto ? 'transparent' : feedbackCliente ? undefined : GRADIENTE_BORDEAUX, color: coachInAlto ? '#4d0000' : feedbackCliente ? undefined : '#fff', border: coachInAlto ? '2px solid #4d0000' : 'none', borderRadius: (aperto || noteCoach.length > 0) ? '6px 6px 0 0' : 6, minHeight: compatta || feedbackCliente ? undefined : 37, padding: coachInAlto ? '3px 10px' : feedbackCliente ? undefined : '5px 10px', fontSize: compatta && coachInAlto ? 13 : feedbackCliente ? undefined : 14, fontWeight: 700, cursor: 'pointer' }}>
        {aperto ? '▾' : '▸'} {titolo || 'Note generali'}
      </button>
      {noteCoach.length > 0 && (
        <div style={{ border: '1px solid var(--bordo)', borderTop: 'none', borderRadius: aperto ? '0' : '0 0 6px 6px', padding: '7px 7px 1px', background: 'transparent' }}>
          {noteCoach.map(rigaNota)}
        </div>
      )}
      <Tendina aperto={aperto}>
        <div style={{ border: conFame ? 'none' : '1px solid var(--bordo)', borderTop: 'none', borderRadius: '0 0 6px 6px', padding: 7, background: 'transparent' }}>
          {noteTendina.map(rigaNota)}
          {onInvia && conFame && (
            <div style={{ display: 'flex', alignItems: 'center', gap: 8, marginTop: 8 }}>
              <span style={{ fontSize: 13, lineHeight: 1.25 }}>Sensazione<br />di fame</span>
              <RotellaFame valore={fame} onChange={setFame} />
              <span style={{ fontSize: 12, color: 'var(--grigio-attenuato)', lineHeight: 1.5 }}>1 Pienezza estrema<br />10 Fame estrema</span>
            </div>
          )}
          {onInvia && (
            <div style={{ display: 'flex', gap: 8, marginTop: 8 }}>
              <textarea value={testo} onChange={(e) => setTesto(e.target.value)} placeholder="Scrivi una nota…" rows={1} style={compatta ? { flex: 1, minWidth: 0, fontSize: 12.5, lineHeight: 1.35, minHeight: 30, padding: '3px 6px', border: '1px solid var(--bordo)', borderRadius: 6, resize: 'none' } : { flex: 1, fontSize: 13, minHeight: 31, padding: '3px 8px', border: '1px solid var(--bordo)', borderRadius: 6, resize: 'none' }} />
              <button type="button" className="btn" aria-label="Invia nota" onClick={invia} style={{ minHeight: 31, height: 31, padding: '3px 10px', fontSize: 13 }}>✓</button>
            </div>
          )}
        </div>
      </Tendina>
    </div>
    {notaDaEliminare !== null && (
      <ConfermaEliminaCentrale
        titolo={conFame ? 'Eliminare il feedback?' : 'Eliminare la nota?'}
        sottotitolo="Sarà eliminato definitivamente."
        onAnnulla={() => setNotaDaEliminare(null)}
        onConferma={() => { const indice = notaDaEliminare; setNotaDaEliminare(null); if (onElimina) onElimina(indice); }}
      />
    )}
    </>
  );
}
