'use client';

import { useMemo, useRef, useState } from 'react';
import {
  appuntamentiCalendario, celleMese, dataIsoValida, isoDaData,
  oraValida, schedeCalendario, spostaMese,
} from '../lib/calendario-coach';

const MESI = ['Gennaio', 'Febbraio', 'Marzo', 'Aprile', 'Maggio', 'Giugno', 'Luglio', 'Agosto', 'Settembre', 'Ottobre', 'Novembre', 'Dicembre'];
const GIORNI = ['LUN', 'MAR', 'MER', 'GIO', 'VEN', 'SAB', 'DOM'];
const nomeCliente = (c) => c?.nome || c?.email || 'Cliente';
const titoloGiorno = (iso) => {
  const [a, m, g] = iso.split('-').map(Number);
  const testo = new Date(a, m - 1, g).toLocaleDateString('it-IT', { weekday: 'long', day: 'numeric', month: 'long' });
  return testo.charAt(0).toUpperCase() + testo.slice(1);
};

// Calendario appuntamenti sotto la barra COACH: swipe dito mese-mese,
// click data -> elenco del giorno (orario a sinistra), click cliente ->
// menu sul posto Elimina/Modifica. Aggiunta e modifica (data + orario)
// ed eliminazione scrivono prossimoCheck sulla programmazione più
// recente del cliente: scheda ed editor si aggiornano da soli.
export default function CalendarioCoach({ clienti, schede, onSalvaCheck }) {
  const oggi = new Date();
  const [meseVista, setMeseVista] = useState({ anno: oggi.getFullYear(), mese: oggi.getMonth() });
  const [giornoSel, setGiornoSel] = useState(isoDaData(oggi));
  const [menuClienteId, setMenuClienteId] = useState(null);
  const [confermaEliminaId, setConfermaEliminaId] = useState(null);
  const [modifica, setModifica] = useState(null); // { clienteId, data, ora }
  const [aggiunta, setAggiunta] = useState({ clienteId: '', data: isoDaData(oggi), ora: '' });
  const [errore, setErrore] = useState('');
  const [salvataggio, setSalvataggio] = useState(false);
  const toccoRef = useRef(null);

  const appuntamenti = useMemo(() => appuntamentiCalendario(clienti, schede), [clienti, schede]);
  const perGiorno = useMemo(() => {
    const mappa = new Map();
    appuntamenti.forEach((a) => mappa.set(a.data, [...(mappa.get(a.data) || []), a]));
    return mappa;
  }, [appuntamenti]);
  const schedePerCliente = useMemo(() => schedeCalendario(clienti, schede), [clienti, schede]);
  const clientiAggiungibili = useMemo(
    () => [...schedePerCliente.values()]
      .filter(({ cliente }) => cliente.stato === 'approved' || cliente.stato === 'disabled')
      .sort((a, b) => nomeCliente(a.cliente).localeCompare(nomeCliente(b.cliente), 'it')),
    [schedePerCliente],
  );
  const delGiorno = perGiorno.get(giornoSel) || [];
  const celle = celleMese(meseVista.anno, meseVista.mese);
  const oggiIso = isoDaData(oggi);

  const cambiaMese = (delta) => {
    setMeseVista((v) => spostaMese(v.anno, v.mese, delta));
    setMenuClienteId(null); setConfermaEliminaId(null); setModifica(null);
  };

  // Swipe dito sul calendario: sinistra = mese successivo,
  // destra = precedente. Solo gesto orizzontale netto, così scroll
  // verticale e click sulle date restano quelli di sempre.
  const inizioTocco = (e) => {
    const t = e.touches?.[0];
    if (t) toccoRef.current = { x: t.clientX, y: t.clientY };
  };
  const fineTocco = (e) => {
    const inizio = toccoRef.current;
    toccoRef.current = null;
    const t = e.changedTouches?.[0];
    if (!inizio || !t) return;
    const dx = t.clientX - inizio.x;
    const dy = t.clientY - inizio.y;
    if (Math.abs(dx) >= 45 && Math.abs(dx) > Math.abs(dy) * 1.5) cambiaMese(dx < 0 ? 1 : -1);
  };

  const salva = async (clienteId, data, ora, dopo) => {
    const voce = schedePerCliente.get(clienteId);
    if (!voce) { setErrore('Cliente senza programmazione: crea prima una scheda.'); return; }
    if (!dataIsoValida(data)) { setErrore('Scegli una data valida.'); return; }
    if (!oraValida(ora)) { setErrore("Scegli anche l'orario."); return; }
    setErrore(''); setSalvataggio(true);
    const ok = await onSalvaCheck(voce.scheda, { data, ora });
    setSalvataggio(false);
    if (ok) {
      setGiornoSel(data);
      setMeseVista({ anno: Number(data.slice(0, 4)), mese: Number(data.slice(5, 7)) - 1 });
      if (dopo) dopo();
    }
  };

  const elimina = async (appuntamento) => {
    setErrore(''); setSalvataggio(true);
    const ok = await onSalvaCheck(appuntamento.scheda, { data: '', ora: '' });
    setSalvataggio(false);
    if (ok) { setConfermaEliminaId(null); setMenuClienteId(null); }
  };

  const stileInput = { fontSize: 16, color: '#000', padding: 6, minWidth: 0 };

  return (
    <div className="card calendario-coach" data-no-pull-refresh>
      <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 8 }}>
        <button type="button" className="btn secondario" aria-label="Mese precedente" onClick={() => cambiaMese(-1)} style={{ width: 34, height: 34, minWidth: 34, padding: 0 }}>‹</button>
        <strong style={{ color: '#4d0000', fontSize: 15 }}>{MESI[meseVista.mese]} {meseVista.anno}</strong>
        <button type="button" className="btn secondario" aria-label="Mese successivo" onClick={() => cambiaMese(1)} style={{ width: 34, height: 34, minWidth: 34, padding: 0 }}>›</button>
      </div>
      <div
        onTouchStart={inizioTocco}
        onTouchEnd={fineTocco}
        style={{ display: 'grid', gridTemplateColumns: 'repeat(7, 1fr)', gap: 3, marginTop: 8, touchAction: 'pan-y' }}
      >
        {GIORNI.map((g) => (
          <div key={g} style={{ textAlign: 'center', fontSize: 10, fontWeight: 700, color: '#666', padding: '2px 0' }}>{g}</div>
        ))}
        {celle.map((iso, i) => (iso === null ? <div key={`vuota-${i}`} /> : (
          <button
            key={iso}
            type="button"
            onClick={() => { setGiornoSel(iso); setMenuClienteId(null); setConfermaEliminaId(null); setModifica(null); }}
            aria-label={titoloGiorno(iso)}
            aria-pressed={iso === giornoSel}
            style={{
              minHeight: 40, padding: '3px 0 2px', borderRadius: 8, cursor: 'pointer',
              border: iso === giornoSel ? '2px solid #4d0000' : '1px solid #d8d8d8',
              background: iso === giornoSel ? '#4d0000' : iso === oggiIso ? '#e6e6e6' : '#fff',
              color: iso === giornoSel ? '#fff' : '#000',
              display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center', gap: 1,
            }}
          >
            <span style={{ fontSize: 13, fontWeight: iso === oggiIso || iso === giornoSel ? 800 : 500, lineHeight: 1 }}>{Number(iso.slice(8, 10))}</span>
            <span aria-hidden="true" style={{ display: 'flex', gap: 2, minHeight: 5 }}>
              {(perGiorno.get(iso) || []).slice(0, 3).map((a) => (
                <span key={a.cliente.id} style={{ width: 5, height: 5, borderRadius: '50%', background: iso === giornoSel ? '#fff' : '#4d0000' }} />
              ))}
            </span>
          </button>
        )))}
      </div>
      <p className="etichetta" style={{ margin: '6px 0 0' }}>Scorri sul calendario: mese precedente / successivo.</p>

      <h4 style={{ margin: '12px 0 6px', color: '#4d0000' }}>{titoloGiorno(giornoSel)}</h4>
      {delGiorno.length === 0 && <p className="etichetta">Nessun appuntamento.</p>}
      {delGiorno.map((a) => (
        <div key={a.cliente.id} style={{ marginBottom: 5 }}>
          <button
            type="button"
            onClick={() => { setMenuClienteId(menuClienteId === a.cliente.id ? null : a.cliente.id); setConfermaEliminaId(null); setModifica(null); }}
            aria-expanded={menuClienteId === a.cliente.id}
            style={{ width: '100%', display: 'flex', alignItems: 'center', gap: 10, textAlign: 'left', background: '#e6e6e6', border: '1px solid #b4b4b4', borderRadius: 8, padding: '7px 10px', cursor: 'pointer', color: '#000' }}
          >
            <strong style={{ color: '#4d0000', fontSize: 13, minWidth: 44 }}>{a.ora || '--:--'}</strong>
            <span style={{ fontSize: 13, fontWeight: 700 }}>{nomeCliente(a.cliente)}</span>
          </button>
          {menuClienteId === a.cliente.id && modifica?.clienteId !== a.cliente.id && (
            confermaEliminaId === a.cliente.id ? (
              <div style={{ display: 'flex', gap: 5, alignItems: 'center', flexWrap: 'wrap', marginTop: 5 }}>
                <span style={{ fontSize: 12, fontWeight: 700 }}>Rimuovere questo appuntamento?</span>
                <button type="button" className="btn secondario" disabled={salvataggio} onClick={() => setConfermaEliminaId(null)}>Annulla</button>
                <button type="button" className="btn pericolo" disabled={salvataggio} onClick={() => elimina(a)}>{salvataggio ? 'Eliminazione…' : 'Elimina'}</button>
              </div>
            ) : (
              <div style={{ display: 'flex', gap: 5, marginTop: 5 }}>
                <button type="button" className="btn secondario" onClick={() => { setModifica({ clienteId: a.cliente.id, data: a.data, ora: a.ora || '' }); setErrore(''); }}>Modifica</button>
                <button type="button" className="btn pericolo" onClick={() => setConfermaEliminaId(a.cliente.id)}>Elimina</button>
              </div>
            )
          )}
          {modifica?.clienteId === a.cliente.id && (
            <div style={{ display: 'flex', gap: 5, alignItems: 'center', flexWrap: 'wrap', marginTop: 5 }}>
              <input type="date" aria-label="Nuova data check" value={modifica.data} onChange={(e) => setModifica({ ...modifica, data: e.target.value })} className="no-zoom" style={stileInput} />
              <input type="time" aria-label="Nuovo orario check" value={modifica.ora} onChange={(e) => setModifica({ ...modifica, ora: e.target.value })} className="no-zoom" style={stileInput} />
              <button type="button" className="btn" disabled={salvataggio} onClick={() => salva(a.cliente.id, modifica.data, modifica.ora, () => { setModifica(null); setMenuClienteId(null); })}>{salvataggio ? 'Salvataggio…' : 'Salva'}</button>
              <button type="button" className="btn secondario" disabled={salvataggio} onClick={() => setModifica(null)}>Annulla</button>
            </div>
          )}
        </div>
      ))}

      <h4 style={{ margin: '14px 0 6px', color: '#4d0000' }}>Aggiungi appuntamento</h4>
      {clientiAggiungibili.length === 0 ? (
        <p className="etichetta">Nessun cliente con programmazione.</p>
      ) : (
        <div style={{ display: 'flex', gap: 5, alignItems: 'center', flexWrap: 'wrap' }}>
          <select aria-label="Cliente" value={aggiunta.clienteId} onChange={(e) => setAggiunta({ ...aggiunta, clienteId: e.target.value })} className="no-zoom" style={{ ...stileInput, flex: '1 1 160px' }}>
            <option value="">Scegli il cliente</option>
            {clientiAggiungibili.map(({ cliente, scheda }) => (
              <option key={cliente.id} value={cliente.id}>
                {nomeCliente(cliente)}{dataIsoValida(scheda.dati?.prossimoCheck?.data) ? ' (check già presente)' : ''}
              </option>
            ))}
          </select>
          <input type="date" aria-label="Data check" value={aggiunta.data} onChange={(e) => setAggiunta({ ...aggiunta, data: e.target.value })} className="no-zoom" style={stileInput} />
          <input type="time" aria-label="Orario check" value={aggiunta.ora} onChange={(e) => setAggiunta({ ...aggiunta, ora: e.target.value })} className="no-zoom" style={stileInput} />
          <button
            type="button"
            className="btn"
            disabled={salvataggio}
            onClick={() => {
              if (!aggiunta.clienteId) { setErrore('Scegli il cliente.'); return; }
              salva(aggiunta.clienteId, aggiunta.data, aggiunta.ora, () => setAggiunta({ clienteId: '', data: aggiunta.data, ora: '' }));
            }}
          >{salvataggio ? 'Salvataggio…' : 'Aggiungi'}</button>
        </div>
      )}
      {errore && <div role="alert" style={{ color: '#8a1f1f', fontSize: 12, fontWeight: 700, marginTop: 8 }}>{errore}</div>}
      <p className="etichetta" style={{ margin: '8px 0 0' }}>Si sincronizza con il Prossimo check nella scheda.</p>
    </div>
  );
}
