'use client';

import { useEffect, useMemo, useRef, useState } from 'react';
import {
  GIORNI_PROMEMORIA_PESO,
  ORARI_PROMEMORIA_PESO,
  formattaOraPromemoriaPeso,
  giornoPromemoriaPesoValido,
  nomeGiornoPromemoriaPeso,
  oraPromemoriaPesoValida,
} from '../lib/promemoria-peso-testo';
import { useChiusuraClickFuori } from '../lib/chiusura-click-fuori';
import { GRADIENTE_BORDEAUX } from '../lib/gradiente-bordeaux';

const CHIAVE_VISTA_PROMEMORIA_PESO = 'promemoria-peso-vista';
// Selezione in memoria di modulo: a tendina chiusa il contenuto si
// smonta (Tendina leggera), ma giorno, ora e cliente selezionato
// restano quelli di prima alla riapertura, come quando il
// componente restava montato.
let selezionePromemoriaInMemoria = null;
const nomeCliente = (c) => c?.nome || c?.email || 'Cliente';

// Giorno e ora iniziali: oggi Europe/Rome e primo orario utile
// della giornata (dopo le 20 resta 20:00, elenco di oggi).
function selezioneIniziale() {
  try {
    const parti = new Intl.DateTimeFormat('en-GB', {
      timeZone: 'Europe/Rome',
      weekday: 'short',
      hour: '2-digit',
      hourCycle: 'h23',
    }).formatToParts(new Date());
    const valori = Object.fromEntries(parti.map((p) => [p.type, p.value]));
    const giorni = { Mon: 1, Tue: 2, Wed: 3, Thu: 4, Fri: 5, Sat: 6, Sun: 7 };
    const ora = Number(valori.hour);
    return {
      giorno: giorni[valori.weekday] || 1,
      ora: ora < 6 ? '06:00' : ora < 14 ? '14:00' : '20:00',
    };
  } catch (e) {
    return { giorno: 1, ora: '14:00' };
  }
}

// Tendina Promemoria peso sotto la barra COACH, modulo separato:
// giorni della settimana in elenco, vicino a ogni giorno la
// rotella con i tre orari 6:00 · 14:00 · 20:00 (click sull'orario,
// frecce laterali o swipe orizzontale sulla rotella). La
// combinazione selezionata è evidenziata in bordeaux e sotto
// compaiono solo la barra di selezione del cliente attivo (nessuna
// dicitura sopra) con tasto + e l'elenco delle persone impostate
// per quel giorno e quell'orario. La x di rimozione apre un
// piccolo pop-up sul posto ancorato alla x, come per rimuovere un
// appuntamento dal calendario: posizione fissa oltre il riquadro,
// verso l'alto se sotto non c'è spazio, nessun rigo sotto e
// layout fermo. Il messaggio automatico parte dal cron separato
// nel giorno e all'ora selezionati: qui non compare nessun blocco
// "messaggio inviato al cliente". Selezione salvata in
// sessionStorage: aggiornamento pagina/pull-refresh non la fanno
// andare via finché la tendina resta aperta.
export default function PromemoriaPesoCoach({
  clienti, assegnazioni = [], onAggiungi, onRimuovi,
}) {
  const iniziale = useMemo(selezioneIniziale, []);
  const [giornoSel, setGiornoSel] = useState(() => selezionePromemoriaInMemoria?.giorno ?? iniziale.giorno);
  const [oraSel, setOraSel] = useState(() => selezionePromemoriaInMemoria?.ora ?? iniziale.ora);
  const [clienteSel, setClienteSel] = useState(() => selezionePromemoriaInMemoria?.clienteSel || '');
  const [confermaRimuoviId, setConfermaRimuoviId] = useState(null);
  const [posizioneConferma, setPosizioneConferma] = useState(null);
  const [errore, setErrore] = useState('');
  const [salvataggio, setSalvataggio] = useState(false);
  useChiusuraClickFuori(() => { setConfermaRimuoviId(null); setPosizioneConferma(null); });
  useEffect(() => {
    selezionePromemoriaInMemoria = { giorno: giornoSel, ora: oraSel, clienteSel };
  }, [giornoSel, oraSel, clienteSel]);
  const vistaRipristinataRef = useRef(false);
  const toccoRotellaRef = useRef(null);

  useEffect(() => {
    try {
      const vista = JSON.parse(window.sessionStorage.getItem(CHIAVE_VISTA_PROMEMORIA_PESO) || 'null');
      if (giornoPromemoriaPesoValido(vista?.giorno) && oraPromemoriaPesoValida(vista?.ora)) {
        setGiornoSel(Number(vista.giorno));
        setOraSel(vista.ora);
      }
    } catch (e) {}
    vistaRipristinataRef.current = true;
  }, []);
  useEffect(() => {
    if (!vistaRipristinataRef.current) return;
    try {
      window.sessionStorage.setItem(CHIAVE_VISTA_PROMEMORIA_PESO, JSON.stringify({
        giorno: giornoSel,
        ora: oraSel,
      }));
    } catch (e) {}
  }, [giornoSel, oraSel]);

  // Pop-up rimozione in posizione fissa: se la pagina scorre o la
  // finestra cambia dimensione, si chiude invece di restare
  // staccato dalla x a cui era ancorato.
  useEffect(() => {
    if (!confermaRimuoviId) return undefined;
    const chiudi = () => { setConfermaRimuoviId(null); setPosizioneConferma(null); };
    window.addEventListener('resize', chiudi);
    return () => {
      window.removeEventListener('resize', chiudi);
    };
  }, [confermaRimuoviId]);

  const clientiAttivi = useMemo(
    () => (clienti || [])
      .filter((c) => c.ruolo === 'cliente' && c.stato === 'approved')
      .sort((a, b) => nomeCliente(a).localeCompare(nomeCliente(b), 'it')),
    [clienti],
  );
  const clientiPerId = useMemo(
    () => new Map(clientiAttivi.map((c) => [c.id, c])),
    [clientiAttivi],
  );
  const impostati = useMemo(
    () => (assegnazioni || [])
      .filter((a) => Number(a.giorno) === giornoSel && a.ora === oraSel && clientiPerId.has(a.cliente_id))
      .sort((a, b) => nomeCliente(clientiPerId.get(a.cliente_id))
        .localeCompare(nomeCliente(clientiPerId.get(b.cliente_id)), 'it')),
    [assegnazioni, giornoSel, oraSel, clientiPerId],
  );
  const giaImpostati = useMemo(
    () => new Set(impostati.map((a) => a.cliente_id)),
    [impostati],
  );
  const selezionabili = clientiAttivi.filter((c) => !giaImpostati.has(c.id));

  const scegli = (giorno, ora) => {
    setGiornoSel(giorno);
    setOraSel(ora);
    setClienteSel('');
    setConfermaRimuoviId(null);
    setPosizioneConferma(null);
    setErrore('');
  };
  const ruota = (giorno, delta) => {
    const attuale = giorno === giornoSel ? ORARI_PROMEMORIA_PESO.indexOf(oraSel) : 0;
    const indice = (attuale + delta + ORARI_PROMEMORIA_PESO.length) % ORARI_PROMEMORIA_PESO.length;
    scegli(giorno, ORARI_PROMEMORIA_PESO[indice]);
  };

  const aggiungi = async (id = clienteSel) => {
    if (!id) { setErrore('Seleziona un cliente attivo.'); return; }
    setErrore(''); setSalvataggio(true);
    const ok = await onAggiungi(id, giornoSel, oraSel);
    setSalvataggio(false);
    if (ok) setClienteSel('');
    else setErrore('Promemoria non salvato. Controlla la connessione e riprova.');
  };
  const rimuovi = async (assegnazione) => {
    setErrore(''); setSalvataggio(true);
    const ok = await onRimuovi(assegnazione);
    setSalvataggio(false);
    if (ok) { setConfermaRimuoviId(null); setPosizioneConferma(null); }
    else setErrore('Promemoria non rimosso. Controlla la connessione e riprova.');
  };

  return (
    <div className="card promemoria-peso-coach">
      <div style={{ display: 'flex', alignItems: 'baseline', justifyContent: 'space-between', gap: 8, borderBottom: '1px solid #d8d8d8', paddingBottom: 7 }}>
        <strong style={{ color: '#4d0000', fontSize: 16 }}>Promemoria peso</strong>
        <span style={{ color: '#666', fontSize: 12 }}>settimanale</span>
      </div>

      <div style={{ marginTop: 8 }}>
        {GIORNI_PROMEMORIA_PESO.map(({ valore: giorno, nome }) => {
          const selezionato = giorno === giornoSel;
          return (
            <div
              key={giorno}
              style={{
                display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 8,
                padding: '5px 6px 5px 10px', borderRadius: 8, marginBottom: 3,
                background: selezionato ? '#f7f7f7' : 'transparent',
                border: selezionato ? '1px solid #e0e0e0' : '1px solid transparent',
              }}
            >
              <span style={{ fontSize: 15, fontWeight: selezionato ? 800 : 500, color: '#000', minWidth: 86 }}>{nome}</span>
              <div
                role="group"
                aria-label={`Orario promemoria ${nome}`}
                onTouchStart={(e) => { toccoRotellaRef.current = e.touches?.[0]?.clientX ?? null; }}
                onTouchEnd={(e) => {
                  const inizio = toccoRotellaRef.current;
                  toccoRotellaRef.current = null;
                  const fine = e.changedTouches?.[0]?.clientX;
                  if (inizio === null || fine === undefined) return;
                  const dx = fine - inizio;
                  if (Math.abs(dx) >= 35) ruota(giorno, dx < 0 ? 1 : -1);
                }}
                style={{
                  display: 'flex', alignItems: 'center', gap: 2, background: '#e6e6e6',
                  border: '1px solid #b4b4b4', borderRadius: 999, padding: 2,
                  touchAction: 'pan-y', userSelect: 'none', WebkitUserSelect: 'none',
                }}
              >
                <button
                  type="button"
                  aria-label={`Orario precedente ${nome}`}
                  disabled={salvataggio}
                  onClick={() => ruota(giorno, -1)}
                  style={{ width: 22, minWidth: 22, height: 22, background: 'transparent', border: 'none', cursor: 'pointer', color: '#666', fontSize: 15, fontWeight: 800, padding: 0, lineHeight: 1 }}
                >‹</button>
                {ORARI_PROMEMORIA_PESO.map((ora) => {
                  const attiva = selezionato && ora === oraSel;
                  return (
                    <button
                      key={ora}
                      type="button"
                      aria-label={`${nome} ${formattaOraPromemoriaPeso(ora)}`}
                      aria-pressed={attiva}
                      disabled={salvataggio}
                      onClick={() => scegli(giorno, ora)}
                      style={{
                        minWidth: 52, height: 22, borderRadius: 999, cursor: 'pointer', padding: '2px 7px',
                        border: attiva ? '1px solid #4d0000' : '1px solid transparent',
                        background: attiva ? GRADIENTE_BORDEAUX : 'transparent',
                        color: attiva ? '#fff' : '#666',
                        fontSize: 12, fontWeight: attiva ? 800 : 500, lineHeight: 1,
                      }}
                    >{formattaOraPromemoriaPeso(ora)}</button>
                  );
                })}
                <button
                  type="button"
                  aria-label={`Orario successivo ${nome}`}
                  disabled={salvataggio}
                  onClick={() => ruota(giorno, 1)}
                  style={{ width: 22, minWidth: 22, height: 22, background: 'transparent', border: 'none', cursor: 'pointer', color: '#666', fontSize: 15, fontWeight: 800, padding: 0, lineHeight: 1 }}
                >›</button>
              </div>
            </div>
          );
        })}
      </div>

      <div style={{ borderTop: '1px solid #d8d8d8', marginTop: 8, paddingTop: 10 }}>
        <div style={{ display: 'flex', gap: 6, alignItems: 'center', width: '100%' }}>
          <select
            aria-label="Seleziona cliente attivo"
            value={clienteSel}
            disabled={salvataggio}
            onChange={(e) => { setClienteSel(e.target.value); setErrore(''); if (e.target.value) aggiungi(e.target.value); }}
            style={{
              flex: '1 1 auto', minWidth: 0, height: 40, minHeight: 40, boxSizing: 'border-box',
              background: '#fff', color: '#000', border: '1px solid #4d0000', borderRadius: 8,
              fontSize: 13, height: 31, padding: '2px 8px',
            }}
          >
            <option value="">Seleziona cliente attivo</option>
            {selezionabili.map((cliente) => (
              <option key={cliente.id} value={cliente.id}>{nomeCliente(cliente)}</option>
            ))}
          </select>
        </div>

        <div style={{ fontSize: 15, fontWeight: 800, color: '#000', margin: '12px 0 6px' }}>
          {nomeGiornoPromemoriaPeso(giornoSel)} · {formattaOraPromemoriaPeso(oraSel)} ({impostati.length})
        </div>
        {impostati.length === 0 && <p className="etichetta" style={{ margin: 0 }}>Nessuno.</p>}
        {impostati.map((assegnazione) => {
          const cliente = clientiPerId.get(assegnazione.cliente_id);
          return (
            <div
              key={assegnazione.id}
              style={{
                display: 'flex', alignItems: 'center', gap: 6, background: '#e6e6e6',
                border: '1px solid #b4b4b4', borderRadius: 8, padding: '2px 6px 2px 10px', marginBottom: 5, height: 31, boxSizing: 'border-box',
              }}
            >
              <span style={{ flex: '1 1 auto', minWidth: 0, fontSize: 13, fontWeight: 700, color: '#000', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
                {nomeCliente(cliente)}
              </span>
              <div data-popup-sul-posto style={{ position: 'relative', flex: '0 0 auto', display: 'flex' }}>
                <button
                  type="button"
                  aria-label={`Rimuovi ${nomeCliente(cliente)} dal promemoria peso`}
                  aria-haspopup="dialog"
                  aria-expanded={confermaRimuoviId === assegnazione.id}
                  disabled={salvataggio}
                  onClick={(e) => {
                    if (confermaRimuoviId === assegnazione.id) {
                      setConfermaRimuoviId(null); setPosizioneConferma(null);
                    } else {
                      const r = e.currentTarget.getBoundingClientRect();
                      const larghezza = Math.min(260, window.innerWidth - 24);
                      const left = Math.max(12, Math.min(r.right - larghezza, window.innerWidth - larghezza - 12));
                      const sopra = r.bottom + 7 + 140 > window.innerHeight - 12 && r.top > 140;
                      setPosizioneConferma(sopra
                        ? { left, bottom: window.innerHeight - r.top + 7, sopra: true }
                        : { left, top: r.bottom + 7, sopra: false });
                      setConfermaRimuoviId(assegnazione.id);
                    }
                    setErrore('');
                  }}
                  style={{ width: 32, minWidth: 32, height: 22, background: 'transparent', border: 'none', cursor: 'pointer', color: '#4d0000', fontSize: 18, fontWeight: 800, padding: 0, lineHeight: 1 }}
                >×</button>
                {confermaRimuoviId === assegnazione.id && (
                  <div
                    role="alertdialog"
                    aria-label={`Rimuovere ${nomeCliente(cliente)} dal promemoria`}
                    data-no-pull-refresh data-popup-sul-posto
                    style={{ position: 'absolute', right: 0, top: 'calc(100% + 7px)', zIndex: 1000, width: 260, maxWidth: 'calc(100vw - 24px)', boxSizing: 'border-box', background: '#fff', border: '1px solid #4d0000', borderRadius: 10, boxShadow: '0 8px 24px rgba(0,0,0,.28)', padding: 10, color: '#000' }}
                  >
                    <span aria-hidden="true" style={{ position: 'absolute', ...(posizioneConferma?.sopra ? { bottom: -6, borderBottom: '1px solid #4d0000', borderRight: '1px solid #4d0000' } : { top: -6, borderTop: '1px solid #4d0000', borderLeft: '1px solid #4d0000' }), right: 12, width: 10, height: 10, background: '#fff', transform: 'rotate(45deg)' }} />
                    <div style={{ fontSize: 13, fontWeight: 800, color: '#4d0000' }}>Rimuovere dal promemoria?</div>
                    <div style={{ fontSize: 12, marginTop: 3, overflowWrap: 'anywhere' }}>
                      {nomeCliente(cliente)} · {nomeGiornoPromemoriaPeso(giornoSel)} {formattaOraPromemoriaPeso(oraSel)}
                    </div>
                    <div style={{ display: 'flex', gap: 6, justifyContent: 'flex-end', marginTop: 9 }}>
                      <button type="button" className="btn secondario" disabled={salvataggio} onClick={() => { setConfermaRimuoviId(null); setPosizioneConferma(null); }}>Annulla</button>
                      <button type="button" className="btn pericolo" disabled={salvataggio} onClick={() => rimuovi(assegnazione)}>{salvataggio ? 'Rimozione…' : 'Rimuovi'}</button>
                    </div>
                  </div>
                )}
              </div>
            </div>
          );
        })}
        {errore && <div role="alert" style={{ color: '#8a1f1f', fontSize: 12, fontWeight: 700, marginTop: 8 }}>{errore}</div>}
      </div>
      <div aria-hidden="true" style={{ height: 4, background: GRADIENTE_BORDEAUX, borderRadius: 999, marginTop: 12 }} />
    </div>
  );
}
