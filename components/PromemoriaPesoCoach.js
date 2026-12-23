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
import { ConfermaEliminaRiga } from './ConfermaEliminazione';
import MenuSelezione from './MenuSelezione';
import { GRADIENTE_BORDEAUX } from '../lib/gradiente-bordeaux';
import { mostraAvviso } from '../lib/avvisi';
import StatoVuoto from './StatoVuoto';
import TastoX from './TastoX';

const CHIAVE_VISTA_PROMEMORIA_PESO = 'promemoria-peso-vista';
// Selezione in memoria di modulo: a tendina chiusa il contenuto si
// smonta (Tendina leggera), ma giorno, ora e cliente selezionato
// restano quelli di prima alla riapertura, come quando il
// componente restava montato.
let selezionePromemoriaInMemoria = null;
const nomeCliente = (c) => c?.nome || c?.email || 'Cliente';
// Audit grafico coach (B1-B9): grigi ruolo, font e altezze
// promemoria; eliminazione riga piccola Elimina/Annulla sul posto
// (Punto 3). Chevron rotella
// unico 16 in box largo 32 (altezza vincolata dalla pill 28).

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
// per quel giorno e quell'orario. La x di eliminazione apre la
// conferma Elimina/Annulla sulla stessa riga (Punto 3), come per
// un appuntamento del calendario. Il messaggio automatico parte dal cron separato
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
  const setErrore = (testo) => mostraAvviso(testo, 'errore');
  const [salvataggio, setSalvataggio] = useState(false);
  useChiusuraClickFuori(() => { setConfermaRimuoviId(null); });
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
    setErrore('');
  };
  const ruota = (giorno, delta) => {
    const attuale = giorno === giornoSel ? ORARI_PROMEMORIA_PESO.indexOf(oraSel) : 0;
    const indice = (attuale + delta + ORARI_PROMEMORIA_PESO.length) % ORARI_PROMEMORIA_PESO.length;
    scegli(giorno, ORARI_PROMEMORIA_PESO[indice]);
  };

  const aggiungi = async (id = clienteSel) => {
    if (!id) { setErrore('Cliente non selezionato. Seleziona un cliente attivo.'); return; }
    setErrore(''); setSalvataggio(true);
    const ok = await onAggiungi(id, giornoSel, oraSel);
    setSalvataggio(false);
    if (ok) { setClienteSel(''); mostraAvviso('Promemoria peso salvato.', 'ok'); }
    else setErrore('Promemoria non salvato. Controlla la connessione e riprova.');
  };
  const rimuovi = async (assegnazione) => {
    setErrore(''); setSalvataggio(true);
    const ok = await onRimuovi(assegnazione);
    setSalvataggio(false);
    if (ok) { setConfermaRimuoviId(null); mostraAvviso('Promemoria peso rimosso.', 'ok'); }
    else setErrore('Promemoria non rimosso. Controlla la connessione e riprova.');
  };

  return (
    <div className="card promemoria-peso-coach">
      <div style={{ display: 'flex', alignItems: 'baseline', justifyContent: 'space-between', gap: 8, borderBottom: '1px solid #D8D8D8', paddingBottom: 7 }}>
        <strong style={{ color: '#4d0000', fontSize: 15 }}>Promemoria peso</strong>
        <span style={{ color: '#555', fontSize: 11 }}>settimanale</span>
      </div>

      <div style={{ marginTop: 8 }}>
        {GIORNI_PROMEMORIA_PESO.map(({ valore: giorno, nome }) => {
          const selezionato = giorno === giornoSel;
          return (
            <div
              key={giorno}
              style={{
                display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 8,
                padding: '3px 6px 3px 10px', borderRadius: 8, marginBottom: 3, height: 36, boxSizing: 'border-box',
                background: selezionato ? '#F2F2F2' : 'transparent',
                border: selezionato ? '1px solid #4d0000' : '1px solid transparent',
                boxShadow: selezionato ? 'inset 0 0 0 1px #4d0000' : 'none',
              }}
            >
              <span style={{ fontSize: 14, fontWeight: selezionato ? 800 : 500, color: '#000', minWidth: 86 }}>{nome}</span>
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
                  display: 'flex', alignItems: 'center', gap: 2, background: '#F2F2F2', height: 28, boxSizing: 'border-box',
                  border: '1px solid #D8D8D8', borderRadius: 999, padding: 2,
                  touchAction: 'pan-y', userSelect: 'none', WebkitUserSelect: 'none',
                }}
              >
                <button
                  type="button"
                  aria-label={`Orario precedente ${nome}`}
                  disabled={salvataggio}
                  onClick={() => ruota(giorno, -1)}
                  style={{ width: 32, minWidth: 32, height: 22, background: 'transparent', border: 'none', cursor: salvataggio ? 'default' : 'pointer', color: '#555', padding: 0, lineHeight: 1, display: 'flex', alignItems: 'center', justifyContent: 'center' }}
                ><svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true" style={{ display: 'block', margin: '0 auto' }}><path d="M15 5l-7 7 7 7" /></svg></button>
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
                        minWidth: 52, height: 22, borderRadius: 999, cursor: salvataggio ? 'default' : 'pointer', padding: '2px 7px',
                        border: attiva ? '1px solid #4d0000' : '1px solid transparent',
                        background: attiva ? GRADIENTE_BORDEAUX : 'transparent',
                        color: attiva ? '#fff' : '#555',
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
                  style={{ width: 32, minWidth: 32, height: 22, background: 'transparent', border: 'none', cursor: salvataggio ? 'default' : 'pointer', color: '#555', padding: 0, lineHeight: 1, display: 'flex', alignItems: 'center', justifyContent: 'center' }}
                ><svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true" style={{ display: 'block', margin: '0 auto' }}><path d="M9 5l7 7-7 7" /></svg></button>
              </div>
            </div>
          );
        })}
      </div>

      <div style={{ borderTop: '1px solid #D8D8D8', marginTop: 8, paddingTop: 10 }}>
        <div style={{ display: 'flex', gap: 6, alignItems: 'center', width: '100%' }}>
          <MenuSelezione
            contesto="coach"
            ariaLabel="Seleziona cliente attivo"
            valore={clienteSel}
            etichettaVuota="Seleziona cliente attivo"
            opzioni={selezionabili.map((cliente) => ({ valore: cliente.id, etichetta: nomeCliente(cliente) }))}
            disabilitato={salvataggio}
            onScegli={(v) => { setClienteSel(v); setErrore(''); if (v) aggiungi(v); }}
            larghezzaMenu={280}
            stile={{ flex: '1 1 auto', minWidth: 0, width: '100%', border: '1px solid #4d0000', fontSize: 13 }}
          />
        </div>

        <div style={{ fontSize: 15, fontWeight: 800, color: '#000', margin: '12px 0 6px' }}>
          {nomeGiornoPromemoriaPeso(giornoSel)} · {formattaOraPromemoriaPeso(oraSel)} ({impostati.length})
        </div>
        {impostati.length === 0 && <StatoVuoto>Nessun cliente impostato.</StatoVuoto>}
        {impostati.map((assegnazione) => {
          const cliente = clientiPerId.get(assegnazione.cliente_id);
          return (
            <div
              key={assegnazione.id}
              style={{
                display: 'flex', alignItems: 'center', gap: 6, background: '#F2F2F2',
                border: '1px solid #D8D8D8', borderRadius: 8, padding: '2px 6px 2px 10px', marginBottom: 5, height: 31, boxSizing: 'border-box',
              }}
            >
              <span style={{ flex: '1 1 auto', minWidth: 0, fontSize: 13, fontWeight: 700, color: '#000', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
                {nomeCliente(cliente)}
              </span>
              {confermaRimuoviId === assegnazione.id ? (
                <ConfermaEliminaRiga disabilitato={salvataggio} onElimina={() => rimuovi(assegnazione)} onAnnulla={() => setConfermaRimuoviId(null)} />
              ) : (
                <TastoX
                  aria-label={`Elimina ${nomeCliente(cliente)} dal promemoria peso`}
                  aria-expanded={false}
                  disabled={salvataggio}
                  onClick={() => { setConfermaRimuoviId(assegnazione.id); setErrore(''); }}
                  style={{ width: 32, minWidth: 32, height: 22, background: 'transparent', borderRadius: 6, cursor: salvataggio ? 'default' : 'pointer', padding: 0 }}
                />
              )}
            </div>
          );
        })}
      </div>
      <div aria-hidden="true" style={{ height: 4, background: GRADIENTE_BORDEAUX, borderRadius: 999, marginTop: 12 }} />
    </div>
  );
}
