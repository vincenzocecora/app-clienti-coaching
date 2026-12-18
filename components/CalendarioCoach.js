'use client';

import { useMemo, useRef, useState } from 'react';
import {
  appuntamentiCalendario, celleMese, clientiCalendario, dataIsoValida,
  isoDaData, oraValida, promemoriaGiaInviato,
  nomeCalendarioValido, suggerimentiClientiCalendario, spostaMese,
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
// menu sul posto Elimina/Modifica. Con programmazione aggiunta,
// modifica (data + orario) ed eliminazione scrivono prossimoCheck
// sulla scheda più recente (sync scheda/editor/promemoria); senza
// programmazione l'appuntamento resta solo nel calendario, nessuna
// scheda viene creata. Se il promemoria di quel check è già stato
// inviato, nel menu compare l'avviso solo-coach: nessun messaggio
// automatico di correzione, avvisa lui il cliente in chat. Un nome
// inserito a mano si può associare manualmente a un cliente
// dell'elenco (ricerca libera con suggerimenti): con scheda
// l'appuntamento si sincronizza sul Prossimo check, senza scheda
// resta solo nel calendario sotto quel cliente.
export default function CalendarioCoach({
  clienti, schede, appuntamentiSenzaScheda = [], promemoriaInviati = [], onSalvaCheck, onAssociaCheck,
}) {
  const oggi = new Date();
  const [meseVista, setMeseVista] = useState({ anno: oggi.getFullYear(), mese: oggi.getMonth() });
  const [giornoSel, setGiornoSel] = useState(isoDaData(oggi));
  const [menuClienteId, setMenuClienteId] = useState(null);
  const [confermaEliminaId, setConfermaEliminaId] = useState(null);
  const [modifica, setModifica] = useState(null); // { clienteId, data, ora }
  const [associa, setAssocia] = useState(null); // { id, testo, confermaId } nome manuale -> cliente elenco
  const [aggiunta, setAggiunta] = useState({ clienteId: '', nomeManuale: '', testo: '', data: isoDaData(oggi), ora: '' });
  const [errore, setErrore] = useState('');
  const [salvataggio, setSalvataggio] = useState(false);
  const toccoRef = useRef(null);

  const appuntamenti = useMemo(
    () => appuntamentiCalendario(clienti, schede, appuntamentiSenzaScheda),
    [clienti, schede, appuntamentiSenzaScheda],
  );
  const perGiorno = useMemo(() => {
    const mappa = new Map();
    appuntamenti.forEach((a) => mappa.set(a.data, [...(mappa.get(a.data) || []), a]));
    return mappa;
  }, [appuntamenti]);
  const vociClienti = useMemo(
    () => clientiCalendario(clienti, schede, appuntamentiSenzaScheda),
    [clienti, schede, appuntamentiSenzaScheda],
  );
  const vocePerCliente = useMemo(
    () => new Map(vociClienti.map((voce) => [voce.cliente.id, voce])),
    [vociClienti],
  );
  // Suggerimenti man mano che scrive; dopo la scelta spariscono e
  // ricompaiono solo se modifica il testo (la scelta si azzera).
  const suggerimenti = useMemo(
    () => (aggiunta.clienteId || aggiunta.nomeManuale ? [] : suggerimentiClientiCalendario(vociClienti, aggiunta.testo)),
    [vociClienti, aggiunta.clienteId, aggiunta.nomeManuale, aggiunta.testo],
  );
  const nomeManuale = nomeCalendarioValido(aggiunta.testo);
  // Suggerimenti associazione: solo clienti registrati dell'elenco
  // (mai altre righe manuali), man mano che il coach scrive.
  const suggerimentiAssocia = useMemo(
    () => (associa && !associa.confermaId
      ? suggerimentiClientiCalendario(vociClienti.filter((voce) => !voce.manuale), associa.testo)
      : []),
    [vociClienti, associa],
  );
  const delGiorno = perGiorno.get(giornoSel) || [];
  const celle = celleMese(meseVista.anno, meseVista.mese);
  const oggiIso = isoDaData(oggi);

  const cambiaMese = (delta) => {
    setMeseVista((v) => spostaMese(v.anno, v.mese, delta));
    setMenuClienteId(null); setConfermaEliminaId(null); setModifica(null); setAssocia(null);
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

  const salva = async (voce, data, ora, dopo) => {
    if (!voce) { setErrore('Scegli il cliente dai suggerimenti o inserisci nome e cognome solo nel calendario.'); return; }
    if (!dataIsoValida(data)) { setErrore('Scegli una data valida.'); return; }
    if (!oraValida(ora)) { setErrore("Scegli anche l'orario."); return; }
    setErrore(''); setSalvataggio(true);
    const ok = await onSalvaCheck(voce, { data, ora });
    setSalvataggio(false);
    if (ok) {
      setGiornoSel(data);
      setMeseVista({ anno: Number(data.slice(0, 4)), mese: Number(data.slice(5, 7)) - 1 });
      if (dopo) dopo();
    }
  };

  const elimina = async (appuntamento) => {
    setErrore(''); setSalvataggio(true);
    const ok = await onSalvaCheck(appuntamento, { data: '', ora: '' });
    setSalvataggio(false);
    if (ok) { setConfermaEliminaId(null); setMenuClienteId(null); }
  };

  // Associazione manuale nome inserito -> cliente dell'elenco:
  // se quel cliente ha già un check diverso, prima conferma sul
  // posto (il suo check verrebbe sostituito da questo appuntamento).
  const associaCliente = async (appuntamento, voce) => {
    setErrore(''); setSalvataggio(true);
    const ok = await onAssociaCheck(appuntamento, voce);
    setSalvataggio(false);
    if (ok) { setAssocia(null); setMenuClienteId(null); }
  };
  const scegliAssociazione = (appuntamento, voce) => {
    const checkDiverso = dataIsoValida(voce.data)
      && (voce.data !== appuntamento.data || (voce.ora || '') !== (appuntamento.ora || ''));
    if (checkDiverso) setAssocia({ ...associa, confermaId: voce.cliente.id });
    else associaCliente(appuntamento, voce);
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
            onClick={() => { setGiornoSel(iso); setMenuClienteId(null); setConfermaEliminaId(null); setModifica(null); setAssocia(null); }}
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
            onClick={() => { setMenuClienteId(menuClienteId === a.cliente.id ? null : a.cliente.id); setConfermaEliminaId(null); setModifica(null); setAssocia(null); }}
            aria-expanded={menuClienteId === a.cliente.id}
            style={{ width: '100%', display: 'flex', alignItems: 'center', gap: 10, textAlign: 'left', background: '#e6e6e6', border: '1px solid #b4b4b4', borderRadius: 8, padding: '7px 10px', cursor: 'pointer', color: '#000' }}
          >
            <strong style={{ color: '#4d0000', fontSize: 13, minWidth: 44 }}>{a.ora || '--:--'}</strong>
            <span style={{ fontSize: 13, fontWeight: 700 }}>{nomeCliente(a.cliente)}</span>
          </button>
          {menuClienteId === a.cliente.id && promemoriaGiaInviato(promemoriaInviati, a.cliente.id, a.data) && (
            <div role="note" style={{ background: '#e6e6e6', border: '1px solid #b4b4b4', color: '#000', borderRadius: 8, padding: '7px 10px', fontSize: 12, marginTop: 5 }}>
              <strong>Avviso solo coach: promemoria già inviato</strong> — Se modifichi o elimini questo check, avvisa tu il cliente in chat: nessun messaggio automatico.
            </div>
          )}
          {menuClienteId === a.cliente.id && modifica?.clienteId !== a.cliente.id && (
            confermaEliminaId === a.cliente.id ? (
              <div style={{ display: 'flex', gap: 5, alignItems: 'center', flexWrap: 'wrap', marginTop: 5 }}>
                <span style={{ fontSize: 12, fontWeight: 700 }}>Rimuovere questo appuntamento?</span>
                <button type="button" className="btn secondario" disabled={salvataggio} onClick={() => setConfermaEliminaId(null)}>Annulla</button>
                <button type="button" className="btn pericolo" disabled={salvataggio} onClick={() => elimina(a)}>{salvataggio ? 'Eliminazione…' : 'Elimina'}</button>
              </div>
            ) : (
              <div style={{ display: 'flex', gap: 5, marginTop: 5, flexWrap: 'wrap' }}>
                <button type="button" className="btn secondario" onClick={() => { setModifica({ clienteId: a.cliente.id, data: a.data, ora: a.ora || '' }); setAssocia(null); setErrore(''); }}>Modifica</button>
                <button type="button" className="btn pericolo" onClick={() => { setConfermaEliminaId(a.cliente.id); setAssocia(null); }}>Elimina</button>
                {a.manuale && (
                  <button type="button" className="btn secondario" aria-expanded={associa?.id === a.cliente.id} onClick={() => { setAssocia(associa?.id === a.cliente.id ? null : { id: a.cliente.id, testo: '', confermaId: '' }); setErrore(''); }}>Associa cliente</button>
                )}
              </div>
            )
          )}
          {menuClienteId === a.cliente.id && a.manuale && associa?.id === a.cliente.id && modifica?.clienteId !== a.cliente.id && confermaEliminaId !== a.cliente.id && (
            <div style={{ marginTop: 5 }}>
              {associa.confermaId ? (() => {
                const voce = vocePerCliente.get(associa.confermaId);
                if (!voce) return null;
                const [anno, mese, giorno] = voce.data.split('-');
                return (
                  <div style={{ display: 'flex', gap: 5, alignItems: 'center', flexWrap: 'wrap' }}>
                    <span style={{ fontSize: 12, fontWeight: 700 }}>
                      {nomeCliente(voce.cliente)} ha già un check il {giorno}-{mese}-{anno}{voce.ora ? ` alle ${voce.ora}` : ''}. Sostituirlo con questo appuntamento?
                    </span>
                    <button type="button" className="btn secondario" disabled={salvataggio} onClick={() => setAssocia({ ...associa, confermaId: '' })}>Annulla</button>
                    <button type="button" className="btn" disabled={salvataggio} onClick={() => associaCliente(a, voce)}>{salvataggio ? 'Associazione…' : 'Associa'}</button>
                  </div>
                );
              })() : (
                <>
                  <input
                    type="text"
                    aria-label="Cerca cliente da associare"
                    value={associa.testo}
                    onChange={(e) => setAssocia({ ...associa, testo: e.target.value, confermaId: '' })}
                    placeholder="Cerca cliente da associare"
                    autoComplete="off"
                    className="no-zoom"
                    style={{ ...stileInput, width: '100%', boxSizing: 'border-box', height: 32, padding: '3px 8px', lineHeight: 1.1 }}
                  />
                  {suggerimentiAssocia.length > 0 && (
                    <div style={{ display: 'flex', flexDirection: 'column', gap: 4, marginTop: 5 }}>
                      {suggerimentiAssocia.map((voce) => (
                        <button
                          key={voce.cliente.id}
                          type="button"
                          disabled={salvataggio}
                          onClick={() => scegliAssociazione(a, voce)}
                          style={{ width: '100%', textAlign: 'left', background: '#fff', border: '1px solid #b4b4b4', borderRadius: 8, padding: '7px 10px', cursor: 'pointer', color: '#000' }}
                        >
                          <span style={{ display: 'block', fontSize: 13, fontWeight: 700 }}>{nomeCliente(voce.cliente)}</span>
                          <span style={{ display: 'block', fontSize: 11, color: '#666', marginTop: 1 }}>
                            {voce.scheda ? 'Scheda presente · sincronizza Prossimo check' : 'Senza programmazione · solo calendario'}
                            {dataIsoValida(voce.data) ? ' · check già presente' : ''}
                          </span>
                        </button>
                      ))}
                    </div>
                  )}
                  {associa.testo.trim() && suggerimentiAssocia.length === 0 && (
                    <p className="etichetta" style={{ margin: '5px 0 0' }}>Nessun cliente trovato.</p>
                  )}
                </>
              )}
            </div>
          )}
          {modifica?.clienteId === a.cliente.id && (
            <div style={{ marginTop: 5 }}>
              <div style={{ display: 'flex', gap: 5, alignItems: 'center', width: '100%' }}>
                <input type="date" aria-label="Nuova data check" value={modifica.data} onChange={(e) => setModifica({ ...modifica, data: e.target.value })} className="no-zoom" style={{ ...stileInput, flex: '1 1 auto' }} />
                <input type="time" aria-label="Nuovo orario check" value={modifica.ora} onChange={(e) => setModifica({ ...modifica, ora: e.target.value })} className="no-zoom" style={{ ...stileInput, marginLeft: 'auto' }} />
              </div>
              <div style={{ display: 'flex', gap: 5, marginTop: 5 }}>
                <button type="button" className="btn" disabled={salvataggio} onClick={() => salva(a, modifica.data, modifica.ora, () => { setModifica(null); setMenuClienteId(null); })}>{salvataggio ? 'Salvataggio…' : 'Salva'}</button>
                <button type="button" className="btn secondario" disabled={salvataggio} onClick={() => setModifica(null)}>Annulla</button>
              </div>
            </div>
          )}
        </div>
      ))}

      <h4 style={{ margin: '14px 0 6px', color: '#4d0000' }}>Aggiungi appuntamento</h4>
      {(
        <div>
          <input
            type="text"
            aria-label="Cliente"
            value={aggiunta.testo}
            onChange={(e) => setAggiunta({ ...aggiunta, testo: e.target.value, clienteId: '', nomeManuale: '' })}
            placeholder="Scrivi nome e cognome"
            autoComplete="off"
            className="no-zoom"
            style={{ ...stileInput, width: '100%', boxSizing: 'border-box', height: 32, padding: '3px 8px', lineHeight: 1.1 }}
          />
          {suggerimenti.length > 0 && (
            <div style={{ display: 'flex', flexDirection: 'column', gap: 4, marginTop: 5 }}>
              {suggerimenti.map((voce) => (
                <button
                  key={voce.cliente.id}
                  type="button"
                  onClick={() => { setAggiunta({ ...aggiunta, clienteId: voce.cliente.id, nomeManuale: '', testo: nomeCliente(voce.cliente) }); setErrore(''); }}
                  style={{ width: '100%', textAlign: 'left', background: '#fff', border: '1px solid #b4b4b4', borderRadius: 8, padding: '7px 10px', cursor: 'pointer', color: '#000' }}
                >
                  <span style={{ display: 'block', fontSize: 13, fontWeight: 700 }}>{nomeCliente(voce.cliente)}</span>
                  <span style={{ display: 'block', fontSize: 11, color: '#666', marginTop: 1 }}>
                    {voce.manuale ? 'Non registrato · solo calendario' : voce.scheda ? 'Scheda presente · sincronizza Prossimo check' : 'Senza programmazione · solo calendario'}
                    {dataIsoValida(voce.data) ? ' · check già presente' : ''}
                  </span>
                </button>
              ))}
            </div>
          )}
          {nomeManuale && !aggiunta.clienteId && !aggiunta.nomeManuale && (
            <button
              type="button"
              onClick={() => { setAggiunta({ ...aggiunta, clienteId: '', nomeManuale, testo: nomeManuale }); setErrore(''); }}
              style={{ width: '100%', textAlign: 'left', background: '#e6e6e6', border: '1px solid #b4b4b4', borderRadius: 8, padding: '7px 10px', cursor: 'pointer', color: '#000', marginTop: 5 }}
            >
              <span style={{ display: 'block', fontSize: 13, fontWeight: 700 }}>Inserisci “{nomeManuale}” solo nel calendario</span>
              <span style={{ display: 'block', fontSize: 11, color: '#666', marginTop: 1 }}>Persona non presente o omonimo non registrato · se si registra con lo stesso nome e cognome, l’appuntamento si associa al suo profilo</span>
            </button>
          )}
          {aggiunta.nomeManuale && (
            <p className="etichetta" style={{ margin: '5px 0 0' }}>Solo calendario, nessuna scheda creata.</p>
          )}
          {aggiunta.testo.trim() && !nomeManuale && !aggiunta.clienteId && suggerimenti.length === 0 && (
            <p className="etichetta" style={{ margin: '5px 0 0' }}>Scrivi nome e cognome.</p>
          )}
          <div style={{ display: 'flex', gap: 5, alignItems: 'center', width: '100%', marginTop: 6 }}>
            <input type="date" aria-label="Data check" value={aggiunta.data} onChange={(e) => setAggiunta({ ...aggiunta, data: e.target.value })} className="no-zoom" style={{ ...stileInput, flex: '1 1 auto' }} />
            <input type="time" aria-label="Orario check" value={aggiunta.ora} onChange={(e) => setAggiunta({ ...aggiunta, ora: e.target.value })} className="no-zoom" style={{ ...stileInput, marginLeft: 'auto' }} />
          </div>
          <div style={{ display: 'flex', justifyContent: 'flex-end', marginTop: 5 }}>
            <button
              type="button"
              className="btn"
              disabled={salvataggio}
              onClick={() => {
                const voce = aggiunta.nomeManuale
                  ? { cliente: { id: `calendario:${aggiunta.nomeManuale}`, nome: aggiunta.nomeManuale }, scheda: null, manuale: true, nomeManuale: aggiunta.nomeManuale }
                  : vocePerCliente.get(aggiunta.clienteId);
                if (!voce) { setErrore('Scegli il cliente dai suggerimenti o inserisci nome e cognome solo nel calendario.'); return; }
                salva(voce, aggiunta.data, aggiunta.ora, () => setAggiunta({ clienteId: '', nomeManuale: '', testo: '', data: aggiunta.data, ora: '' }));
              }}
            >{salvataggio ? 'Salvataggio…' : 'Aggiungi'}</button>
          </div>
        </div>
      )}
      {errore && <div role="alert" style={{ color: '#8a1f1f', fontSize: 12, fontWeight: 700, marginTop: 8 }}>{errore}</div>}
      <p className="etichetta" style={{ margin: '8px 0 0' }}>Con scheda si sincronizza con il Prossimo check; senza programmazione o non registrato resta solo nel calendario.</p>
    </div>
  );
}
