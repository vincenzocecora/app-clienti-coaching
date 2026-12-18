'use client';

import { useEffect, useMemo, useRef, useState } from 'react';
import {
  appuntamentiCalendario, celleMese, clientiCalendario, dataIsoValida,
  isoDaData, oraValida, ORARI_MEZZORA, promemoriaGiaInviato,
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

// Rotella orari sul posto, intervalli di 30 minuti: si scorre con
// il dito e l'orario al centro (evidenziato bordeaux) viene scelto
// quando lo scroll si ferma; tocco su un orario = scelta immediata.
function RotellaOrario({ valore, onScegli, disabilitato }) {
  const listaRef = useRef(null);
  const timerRef = useRef(null);
  const iniziale = ORARI_MEZZORA.includes(valore) ? valore : '09:00';
  useEffect(() => {
    const el = listaRef.current;
    if (el) el.scrollTop = ORARI_MEZZORA.indexOf(iniziale) * 32;
    // Solo all'apertura: poi comanda lo scroll del dito.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);
  useEffect(() => () => clearTimeout(timerRef.current), []);
  const scegli = (ora) => { if (ora && ora !== valore) onScegli(ora); };
  const suScroll = () => {
    const el = listaRef.current;
    if (!el || disabilitato) return;
    clearTimeout(timerRef.current);
    timerRef.current = setTimeout(() => {
      const indice = Math.min(47, Math.max(0, Math.round(el.scrollTop / 32)));
      scegli(ORARI_MEZZORA[indice]);
    }, 300);
  };
  return (
    <div style={{ position: 'relative', marginTop: 5 }}>
      <div aria-hidden="true" style={{ position: 'absolute', left: 0, right: 0, top: 32, height: 32, borderTop: '2px solid #4d0000', borderBottom: '2px solid #4d0000', background: 'rgba(77,0,0,.06)', borderRadius: 6, pointerEvents: 'none' }} />
      <div
        ref={listaRef}
        onScroll={suScroll}
        role="listbox"
        aria-label="Orario a intervalli di 30 minuti"
        data-no-pull-refresh
        style={{ height: 96, overflowY: 'auto', scrollSnapType: 'y mandatory', WebkitOverflowScrolling: 'touch', border: '1px solid #b4b4b4', borderRadius: 8, background: '#fff', padding: '32px 0', boxSizing: 'border-box' }}
      >
        {ORARI_MEZZORA.map((ora) => (
          <button
            key={ora}
            type="button"
            role="option"
            aria-selected={ora === valore}
            disabled={disabilitato}
            onClick={() => scegli(ora)}
            style={{ display: 'block', width: '100%', height: 32, scrollSnapAlign: 'center', background: 'transparent', border: 'none', cursor: 'pointer', fontSize: 15, fontWeight: ora === valore ? 800 : 500, color: ora === valore ? '#4d0000' : '#000', padding: 0 }}
          >{ora}</button>
        ))}
      </div>
    </div>
  );
}

// Tasto orario nuovo appuntamento: lo scroll avviene direttamente
// sul tasto (dito o rotella mouse), senza tendina/rotella separata.
// Ogni scatto cambia l'orario di 30 minuti; preset 09:00.
function TastoOrarioScroll({ valore, onCambia, disabilitato }) {
  const tastoRef = useRef(null);
  const statoRef = useRef(null);
  const toccoYRef = useRef(null);
  const accumuloRuotaRef = useRef(0);
  statoRef.current = { valore, onCambia, disabilitato };

  useEffect(() => {
    const el = tastoRef.current;
    if (!el) return undefined;
    const cambia = (delta) => {
      const stato = statoRef.current;
      if (!stato || stato.disabilitato || !delta) return;
      const indice = ORARI_MEZZORA.indexOf(stato.valore);
      const attuale = indice >= 0 ? indice : ORARI_MEZZORA.indexOf('09:00');
      const nuovo = Math.min(ORARI_MEZZORA.length - 1, Math.max(0, attuale + delta));
      if (nuovo !== attuale) stato.onCambia(ORARI_MEZZORA[nuovo]);
    };
    const suRuota = (e) => {
      e.preventDefault();
      accumuloRuotaRef.current += e.deltaY;
      if (Math.abs(accumuloRuotaRef.current) >= 40) {
        cambia(accumuloRuotaRef.current > 0 ? 1 : -1);
        accumuloRuotaRef.current = 0;
      }
    };
    const suTocco = (e) => {
      const t = e.touches?.[0];
      if (!t || toccoYRef.current === null) return;
      e.preventDefault();
      const dy = toccoYRef.current - t.clientY; // dito in su = orario avanti
      if (Math.abs(dy) >= 18) {
        cambia(dy > 0 ? 1 : -1);
        toccoYRef.current = t.clientY;
      }
    };
    el.addEventListener('wheel', suRuota, { passive: false });
    el.addEventListener('touchmove', suTocco, { passive: false });
    return () => {
      el.removeEventListener('wheel', suRuota);
      el.removeEventListener('touchmove', suTocco);
    };
  }, []);

  const cambiaTastiera = (delta) => {
    if (disabilitato) return;
    const indice = ORARI_MEZZORA.indexOf(valore);
    const attuale = indice >= 0 ? indice : ORARI_MEZZORA.indexOf('09:00');
    const nuovo = Math.min(ORARI_MEZZORA.length - 1, Math.max(0, attuale + delta));
    if (nuovo !== attuale) onCambia(ORARI_MEZZORA[nuovo]);
  };

  return (
    <button
      ref={tastoRef}
      type="button"
      aria-label="Orario check, scorri sul tasto per cambiarlo a intervalli di 30 minuti"
      title="Scorri sul tasto per cambiare orario"
      data-no-pull-refresh
      disabled={disabilitato}
      onTouchStart={(e) => { toccoYRef.current = e.touches?.[0]?.clientY ?? null; }}
      onTouchEnd={() => { toccoYRef.current = null; }}
      onTouchCancel={() => { toccoYRef.current = null; }}
      onKeyDown={(e) => {
        if (e.key === 'ArrowUp' || e.key === 'ArrowRight') { e.preventDefault(); cambiaTastiera(1); }
        if (e.key === 'ArrowDown' || e.key === 'ArrowLeft') { e.preventDefault(); cambiaTastiera(-1); }
      }}
      style={{ height: 28, minHeight: 28, minWidth: 58, background: '#fff', border: '1px solid #b4b4b4', borderRadius: 6, cursor: 'ns-resize', color: '#4d0000', fontSize: 13, fontWeight: 800, padding: '2px 6px', lineHeight: 1, touchAction: 'none', userSelect: 'none', WebkitUserSelect: 'none' }}
    >{valore}</button>
  );
}

// Calendario appuntamenti sotto la barra COACH: swipe dito mese-mese,
// click data -> elenco del giorno (orario a sinistra). Sugli
// appuntamenti già segnati: tocco sull'orario = rotella scroll
// 30 minuti sul posto (modifica diretta); a destra tasto calendario
// con cerchietto = pop-up cambia data (con elenco appuntamenti del
// giorno scelto, orario a sinistra) e tasto X = elimina con
// conferma sul posto. Nuovo appuntamento: nessuna selezione
// giorno sotto, il cliente viene aggiunto nel giorno selezionato
// sopra; ricerca nome, orario preset 09:00 e tasto + stretto
// affiancati, carattere piccolo, scroll orari 30 minuti
// direttamente sul tasto orario. Con programmazione aggiunta,
// modifica ed eliminazione scrivono prossimoCheck sulla scheda più
// recente (sync scheda/editor/promemoria); senza programmazione
// l'appuntamento resta solo nel calendario, nessuna scheda viene
// creata. Se il promemoria di quel check è già stato inviato,
// compare l'avviso solo-coach: nessun messaggio automatico di
// correzione, avvisa lui il cliente in chat. Un nome inserito a
// mano si può associare manualmente a un cliente dell'elenco
// (tocco sul nome): con scheda si sincronizza sul Prossimo check,
// senza scheda resta solo nel calendario sotto quel cliente.
export default function CalendarioCoach({
  clienti, schede, appuntamentiSenzaScheda = [], promemoriaInviati = [], onSalvaCheck, onAssociaCheck,
}) {
  const oggi = new Date();
  const [meseVista, setMeseVista] = useState({ anno: oggi.getFullYear(), mese: oggi.getMonth() });
  const [giornoSel, setGiornoSel] = useState(isoDaData(oggi));
  const [menuClienteId, setMenuClienteId] = useState(null);
  const [confermaEliminaId, setConfermaEliminaId] = useState(null);
  const [oraApertaId, setOraApertaId] = useState(null); // rotella orario appuntamento segnato
  const [popupData, setPopupData] = useState(null); // { appuntamento, meseVista, dataSel }
  const [associa, setAssocia] = useState(null); // { id, testo, confermaId } nome manuale -> cliente elenco
  const [aggiunta, setAggiunta] = useState({ clienteId: '', nomeManuale: '', testo: '', ora: '09:00' });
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
    setMenuClienteId(null); setConfermaEliminaId(null); setOraApertaId(null); setAssocia(null);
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
    if (!voce) { setErrore('Scegli il cliente dai suggerimenti o inserisci nome e cognome solo nel calendario.'); return false; }
    if (!dataIsoValida(data)) { setErrore('Scegli una data valida.'); return false; }
    if (!oraValida(ora)) { setErrore("Scegli anche l'orario."); return false; }
    setErrore(''); setSalvataggio(true);
    const ok = await onSalvaCheck(voce, { data, ora });
    setSalvataggio(false);
    if (ok) {
      setGiornoSel(data);
      setMeseVista({ anno: Number(data.slice(0, 4)), mese: Number(data.slice(5, 7)) - 1 });
      if (dopo) dopo();
    }
    return ok;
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

  // Ricerca cliente nel calendario: carattere, padding e altezza
  // ridotti; orario e tasto + affiancati con la stessa altezza.
  const stileInput = { fontSize: 13, color: '#000', minWidth: 0 };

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
            onClick={() => { setGiornoSel(iso); setMenuClienteId(null); setConfermaEliminaId(null); setOraApertaId(null); setAssocia(null); }}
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
      {delGiorno.map((a) => {
        const interagendo = menuClienteId === a.cliente.id || oraApertaId === a.cliente.id
          || confermaEliminaId === a.cliente.id || popupData?.appuntamento?.cliente?.id === a.cliente.id;
        return (
        <div key={a.cliente.id} style={{ marginBottom: 5 }}>
          <div style={{ display: 'flex', alignItems: 'stretch', gap: 5 }}>
            <button
              type="button"
              aria-label={`Modifica orario ${nomeCliente(a.cliente)}`}
              aria-expanded={oraApertaId === a.cliente.id}
              disabled={salvataggio}
              onClick={() => { setOraApertaId(oraApertaId === a.cliente.id ? null : a.cliente.id); setConfermaEliminaId(null); setErrore(''); }}
              style={{ background: '#e6e6e6', border: '1px solid #b4b4b4', borderRadius: 8, padding: '7px 8px', cursor: 'pointer', color: '#4d0000', fontSize: 13, fontWeight: 800, minWidth: 52 }}
            >{a.ora || '--:--'}</button>
            <button
              type="button"
              onClick={() => { setMenuClienteId(menuClienteId === a.cliente.id ? null : a.cliente.id); setConfermaEliminaId(null); setAssocia(null); }}
              aria-expanded={menuClienteId === a.cliente.id}
              style={{ flex: '1 1 auto', minWidth: 0, display: 'flex', alignItems: 'center', textAlign: 'left', background: '#e6e6e6', border: '1px solid #b4b4b4', borderRadius: 8, padding: '7px 10px', cursor: 'pointer', color: '#000' }}
            >
              <span style={{ fontSize: 13, fontWeight: 700, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>{nomeCliente(a.cliente)}</span>
            </button>
            <button
              type="button"
              aria-label={`Cambia data ${nomeCliente(a.cliente)}`}
              disabled={salvataggio}
              onClick={() => { setPopupData({ appuntamento: a, meseVista: { anno: Number(a.data.slice(0, 4)), mese: Number(a.data.slice(5, 7)) - 1 }, dataSel: a.data }); setConfermaEliminaId(null); setOraApertaId(null); setErrore(''); }}
              style={{ position: 'relative', width: 36, minWidth: 36, background: '#fff', border: '1px solid #4d0000', borderRadius: 8, cursor: 'pointer', color: '#4d0000', display: 'flex', alignItems: 'center', justifyContent: 'center', padding: 0 }}
            >
              <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" aria-hidden="true"><rect x="3" y="5" width="18" height="16" rx="2" /><path d="M3 10h18M8 3v4M16 3v4" /></svg>
              <span aria-hidden="true" style={{ position: 'absolute', top: 3, right: 3, width: 7, height: 7, borderRadius: '50%', background: '#4d0000', border: '1px solid #fff' }} />
            </button>
            <button
              type="button"
              aria-label={`Elimina appuntamento ${nomeCliente(a.cliente)}`}
              disabled={salvataggio}
              onClick={() => { setConfermaEliminaId(confermaEliminaId === a.cliente.id ? null : a.cliente.id); setOraApertaId(null); setAssocia(null); }}
              style={{ width: 36, minWidth: 36, background: '#4d0000', border: 'none', borderRadius: 8, cursor: 'pointer', color: '#fff', fontSize: 15, fontWeight: 800, padding: 0 }}
            >×</button>
          </div>
          {interagendo && promemoriaGiaInviato(promemoriaInviati, a.cliente.id, a.data) && (
            <div role="note" style={{ background: '#e6e6e6', border: '1px solid #b4b4b4', color: '#000', borderRadius: 8, padding: '7px 10px', fontSize: 12, marginTop: 5 }}>
              <strong>Avviso solo coach: promemoria già inviato</strong> — Se modifichi o elimini questo check, avvisa tu il cliente in chat: nessun messaggio automatico.
            </div>
          )}
          {oraApertaId === a.cliente.id && (
            <RotellaOrario
              valore={a.ora || ''}
              disabilitato={salvataggio}
              onScegli={(ora) => salva(a, a.data, ora, () => setOraApertaId(null))}
            />
          )}
          {confermaEliminaId === a.cliente.id && (
            <div style={{ display: 'flex', gap: 5, alignItems: 'center', flexWrap: 'wrap', marginTop: 5 }}>
              <span style={{ fontSize: 12, fontWeight: 700 }}>Rimuovere questo appuntamento?</span>
              <button type="button" className="btn secondario" disabled={salvataggio} onClick={() => setConfermaEliminaId(null)}>Annulla</button>
              <button type="button" className="btn pericolo" disabled={salvataggio} onClick={() => elimina(a)}>{salvataggio ? 'Eliminazione…' : 'Elimina'}</button>
            </div>
          )}
          {menuClienteId === a.cliente.id && a.manuale && confermaEliminaId !== a.cliente.id && (
            <div style={{ display: 'flex', gap: 5, marginTop: 5, flexWrap: 'wrap' }}>
              <button type="button" className="btn secondario" aria-expanded={associa?.id === a.cliente.id} onClick={() => { setAssocia(associa?.id === a.cliente.id ? null : { id: a.cliente.id, testo: '', confermaId: '' }); setErrore(''); }}>Associa cliente</button>
            </div>
          )}
          {menuClienteId === a.cliente.id && a.manuale && associa?.id === a.cliente.id && confermaEliminaId !== a.cliente.id && (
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
                    style={{ ...stileInput, width: '100%', boxSizing: 'border-box', height: 28, minHeight: 28, padding: '2px 6px', lineHeight: 1 }}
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
        </div>
        );
      })}

      <h4 style={{ margin: '14px 0 6px', color: '#4d0000' }}>Aggiungi appuntamento</h4>
      {(
        <div>
          <div style={{ display: 'flex', gap: 5, alignItems: 'center', width: '100%' }}>
            <input
              type="text"
              aria-label="Cliente"
              value={aggiunta.testo}
              onChange={(e) => setAggiunta({ ...aggiunta, testo: e.target.value, clienteId: '', nomeManuale: '' })}
              placeholder="Scrivi nome e cognome"
              autoComplete="off"
              className="no-zoom"
              style={{ ...stileInput, flex: '1 1 auto', boxSizing: 'border-box', height: 28, minHeight: 28, padding: '2px 6px', lineHeight: 1 }}
            />
            <TastoOrarioScroll
              valore={aggiunta.ora}
              disabilitato={salvataggio}
              onCambia={(ora) => { setAggiunta((v) => ({ ...v, ora })); setErrore(''); }}
            />
            <button
              type="button"
              className="btn"
              aria-label="Aggiungi appuntamento"
              disabled={salvataggio}
              onClick={() => {
                const voce = aggiunta.nomeManuale
                  ? { cliente: { id: `calendario:${aggiunta.nomeManuale}`, nome: aggiunta.nomeManuale }, scheda: null, manuale: true, nomeManuale: aggiunta.nomeManuale }
                  : vocePerCliente.get(aggiunta.clienteId);
                if (!voce) { setErrore('Scegli il cliente dai suggerimenti o inserisci nome e cognome solo nel calendario.'); return; }
                // Nessuna selezione giorno sotto: aggiunto nel
                // giorno selezionato sopra nel calendario.
                salva(voce, giornoSel, aggiunta.ora, () => setAggiunta({ clienteId: '', nomeManuale: '', testo: '', ora: '09:00' }));
              }}
              style={{ width: 36, minWidth: 36, height: 28, minHeight: 28, padding: 0, fontSize: 16, lineHeight: 1 }}
            >+</button>
          </div>
          <p className="etichetta" style={{ margin: '5px 0 0' }}>Nel giorno selezionato sopra: {titoloGiorno(giornoSel).toLowerCase()} · scorri sul tasto orario per cambiarlo.</p>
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
        </div>
      )}
      {errore && <div role="alert" style={{ color: '#8a1f1f', fontSize: 12, fontWeight: 700, marginTop: 8 }}>{errore}</div>}
      <p className="etichetta" style={{ margin: '8px 0 0' }}>Con scheda si sincronizza con il Prossimo check; senza programmazione o non registrato resta solo nel calendario.</p>
      {popupData && (() => {
        const a = popupData.appuntamento;
        const cellePopup = celleMese(popupData.meseVista.anno, popupData.meseVista.mese);
        const elencoSel = perGiorno.get(popupData.dataSel) || [];
        const spostaPopup = (delta) => setPopupData((v) => ({ ...v, meseVista: spostaMese(v.meseVista.anno, v.meseVista.mese, delta) }));
        return (
          <div
            role="dialog"
            aria-modal="true"
            aria-label="Cambia data appuntamento"
            data-no-pull-refresh
            style={{ position: 'fixed', inset: 0, zIndex: 300, background: 'rgba(0,0,0,.55)', display: 'flex', alignItems: 'center', justifyContent: 'center', padding: 14, boxSizing: 'border-box' }}
            onClick={() => !salvataggio && setPopupData(null)}
          >
            <div
              style={{ background: '#fff', borderRadius: 12, padding: 14, width: '100%', maxWidth: 420, maxHeight: '90dvh', overflowY: 'auto', boxSizing: 'border-box' }}
              onClick={(e) => e.stopPropagation()}
            >
              <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 8 }}>
                <strong style={{ color: '#4d0000', fontSize: 16 }}>Cambia data</strong>
                <button type="button" aria-label="Chiudi" disabled={salvataggio} onClick={() => setPopupData(null)} style={{ width: 32, height: 32, background: '#4d0000', border: 'none', borderRadius: 8, color: '#fff', fontSize: 15, fontWeight: 800, cursor: 'pointer', padding: 0 }}>×</button>
              </div>
              <p style={{ margin: '6px 0 0', fontSize: 13 }}>
                <strong>{nomeCliente(a.cliente)}</strong> · {a.ora || '--:--'} · ora {titoloGiorno(a.data).toLowerCase()}
              </p>
              {promemoriaGiaInviato(promemoriaInviati, a.cliente.id, a.data) && (
                <div role="note" style={{ background: '#e6e6e6', border: '1px solid #b4b4b4', color: '#000', borderRadius: 8, padding: '7px 10px', fontSize: 12, marginTop: 8 }}>
                  <strong>Avviso solo coach: promemoria già inviato</strong> — Se modifichi o elimini questo check, avvisa tu il cliente in chat: nessun messaggio automatico.
                </div>
              )}
              <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 8, marginTop: 10 }}>
                <button type="button" className="btn secondario" aria-label="Mese precedente" onClick={() => spostaPopup(-1)} style={{ width: 34, height: 34, minWidth: 34, padding: 0 }}>‹</button>
                <strong style={{ color: '#4d0000', fontSize: 15 }}>{MESI[popupData.meseVista.mese]} {popupData.meseVista.anno}</strong>
                <button type="button" className="btn secondario" aria-label="Mese successivo" onClick={() => spostaPopup(1)} style={{ width: 34, height: 34, minWidth: 34, padding: 0 }}>›</button>
              </div>
              <div
                onTouchStart={inizioTocco}
                onTouchEnd={(e) => {
                  const inizio = toccoRef.current;
                  toccoRef.current = null;
                  const t = e.changedTouches?.[0];
                  if (!inizio || !t) return;
                  const dx = t.clientX - inizio.x;
                  const dy = t.clientY - inizio.y;
                  if (Math.abs(dx) >= 45 && Math.abs(dx) > Math.abs(dy) * 1.5) spostaPopup(dx < 0 ? 1 : -1);
                }}
                style={{ display: 'grid', gridTemplateColumns: 'repeat(7, 1fr)', gap: 3, marginTop: 8, touchAction: 'pan-y' }}
              >
                {GIORNI.map((g) => (
                  <div key={g} style={{ textAlign: 'center', fontSize: 10, fontWeight: 700, color: '#666', padding: '2px 0' }}>{g}</div>
                ))}
                {cellePopup.map((iso, i) => (iso === null ? <div key={`vuota-popup-${i}`} /> : (
                  <button
                    key={iso}
                    type="button"
                    onClick={() => setPopupData((v) => ({ ...v, dataSel: iso }))}
                    aria-label={titoloGiorno(iso)}
                    aria-pressed={iso === popupData.dataSel}
                    style={{
                      minHeight: 40, padding: '3px 0 2px', borderRadius: 8, cursor: 'pointer',
                      border: iso === popupData.dataSel ? '2px solid #4d0000' : '1px solid #d8d8d8',
                      background: iso === popupData.dataSel ? '#4d0000' : iso === oggiIso ? '#e6e6e6' : '#fff',
                      color: iso === popupData.dataSel ? '#fff' : '#000',
                      display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center', gap: 1,
                    }}
                  >
                    <span style={{ fontSize: 13, fontWeight: iso === oggiIso || iso === popupData.dataSel ? 800 : 500, lineHeight: 1 }}>{Number(iso.slice(8, 10))}</span>
                    <span aria-hidden="true" style={{ display: 'flex', gap: 2, minHeight: 5 }}>
                      {(perGiorno.get(iso) || []).slice(0, 3).map((altro) => (
                        <span key={altro.cliente.id} style={{ width: 5, height: 5, borderRadius: '50%', background: iso === popupData.dataSel ? '#fff' : '#4d0000' }} />
                      ))}
                    </span>
                  </button>
                )))}
              </div>
              <h4 style={{ margin: '12px 0 6px', color: '#4d0000' }}>Appuntamenti di {titoloGiorno(popupData.dataSel).toLowerCase()}</h4>
              {elencoSel.length === 0 && <p className="etichetta">Nessun appuntamento.</p>}
              {elencoSel.map((altro) => (
                <div key={altro.cliente.id} style={{ display: 'flex', alignItems: 'center', gap: 10, background: '#e6e6e6', border: '1px solid #b4b4b4', borderRadius: 8, padding: '7px 10px', marginBottom: 5 }}>
                  <strong style={{ color: '#4d0000', fontSize: 13, minWidth: 44 }}>{altro.ora || '--:--'}</strong>
                  <span style={{ fontSize: 13, fontWeight: 700 }}>{nomeCliente(altro.cliente)}{altro.cliente.id === a.cliente.id ? ' (questo appuntamento)' : ''}</span>
                </div>
              ))}
              {errore && <div role="alert" style={{ color: '#8a1f1f', fontSize: 12, fontWeight: 700, marginTop: 8 }}>{errore}</div>}
              <div style={{ display: 'flex', gap: 5, marginTop: 12 }}>
                <button type="button" className="btn secondario" disabled={salvataggio} onClick={() => setPopupData(null)} style={{ flex: 1 }}>Annulla</button>
                <button
                  type="button"
                  className="btn"
                  disabled={salvataggio}
                  onClick={() => salva(a, popupData.dataSel, a.ora || '', () => setPopupData(null))}
                  style={{ flex: 1 }}
                >{salvataggio ? 'Salvataggio…' : 'Conferma'}</button>
              </div>
            </div>
          </div>
        );
      })()}
    </div>
  );
}
