'use client';

import { useEffect, useMemo, useRef, useState } from 'react';
import { numeroNonNegativo, pulisciNumeroNonNegativo } from '../lib/numeri-non-negativi';
import { kcalDaMacro } from '../lib/scheda';
import { arricchisciAlimento } from '../lib/nutrienti';
import {
  ALIMENTI,
  aggiornaElencoAlimenti,
  cercaAlimenti,
  creaAlimentoPersonalizzato,
  risolutoreAlimenti,
  selezionaGrammatura,
  unisciDatabaseAlimenti,
} from '../lib/alimenti';
import CercaSulWeb from './CercaSulWeb';
import { erroreNomeAlimentoCreato } from '../lib/alimenti-personalizzati';
import CodiceABarre, { IconaCodiceABarre } from './CodiceABarre';
import SwipeElimina from './SwipeElimina';
import GiornateSalvate, { PopupSalvaDiario } from './GiornateSalvate';
import { PASTI, limitiAlimento, generaGiornata, eliminaAlimentoGenerato } from '../lib/generatore-giornata';
import {
  calcolaTotaliAlimenti,
  convertiPastiGeneratore,
  formattaGrammiEsatti,
  formattaInteroPreciso,
  formattaScartoPreciso,
  normalizzaGiornataSalvata,
  unisciAlimentiDuplicati,
} from '../lib/giornate-salvate';
import { GRADIENTE_BORDEAUX } from '../lib/gradiente-bordeaux';

// Compatibilità: ReportGenerale importa ancora da qui; il database
// vive in lib/alimenti.js.
export { ALIMENTI, cercaAlimenti };

export default function GeneratoreAlimentare({ dati, chiaveCondivisa, onSalvaGiornata, onSalvaDiario, onEliminaGiornata, onRinominaGiornata, onAlimentiPersonalizzati }) {
  const [modoDiarioCorrente, setModoDiarioCorrente] = useState(null);
  const risultatoRef = useRef(null);
  const righe = useMemo(() => (dati.kcal || []).filter((r) => r.nome || r.proteine || r.carboidrati || r.grassi), [dati]);
  const [rigaIdx, setRigaIdx] = useState(0);
  const [scelti, setScelti] = useState({ Colazione: [], Spuntino: [], Pranzo: [], Cena: [] });
  const [risultato, setRisultato] = useState(null);
  const [personalizzato, setPersonalizzato] = useState({ nome: '', c: '', p: '', g: '' });
  const [errorePersonalizzato, setErrorePersonalizzato] = useState('');
  const extra = dati.alimentiPersonalizzati || [];
  const [ricerca, setRicerca] = useState({});
  const [codiceAperto, setCodiceAperto] = useState({});
  const [temporanei, setTemporanei] = useState([]);

  // I dati inseriti nel Generatore restano sempre: né il refresh
  // (pull-to-refresh compreso) né il tasto Indietro li cancellano.
  // Lo stato in corso (giornata ON/OFF/Unico, alimenti scelti, grammi
  // fissati nel risultato, alimenti temporanei) è salvato in locale
  // sul dispositivo, separato per cliente, e ricaricato all'apertura.
  const chiaveStato = chiaveCondivisa ? `cliente:${chiaveCondivisa}` : (typeof window !== 'undefined' ? window.location.pathname : 'scheda');
  const [statoCaricato, setStatoCaricato] = useState(false);
  useEffect(() => {
    try {
      const chiaveVecchia = `generatore-stato:${window.location.pathname}`;
      const grezzo = window.localStorage.getItem(`generatore-stato:${chiaveStato}`)
        || window.localStorage.getItem(chiaveVecchia);
      const salvato = JSON.parse(grezzo || 'null');
      // Migrazione chiave: da per-scheda a per-cliente, come la
      // Calcolatrice; la vecchia copia viene rimossa.
      if (chiaveCondivisa && grezzo && !window.localStorage.getItem(`generatore-stato:${chiaveStato}`)) {
        window.localStorage.removeItem(chiaveVecchia);
      }
      if (salvato && typeof salvato === 'object') {
        if (Number.isInteger(salvato.rigaIdx) && salvato.rigaIdx >= 0) setRigaIdx(salvato.rigaIdx);
        if (salvato.scelti && PASTI.every((pasto) => Array.isArray(salvato.scelti[pasto]))) {
          setScelti(Object.fromEntries(PASTI.map((pasto) => [pasto, [...new Set(salvato.scelti[pasto].filter((n) => typeof n === 'string'))]])));
        }
        if (salvato.risultato && Array.isArray(salvato.risultato.generati) && salvato.risultato.totali) {
          // Duplicati vecchi stesso alimento+pasto: uniti sommando i grammi.
          const generati = unisciAlimentiDuplicati(salvato.risultato.generati, (a) => a.pasto);
          setRisultato({ generati, totali: calcolaTotaliAlimenti(generati) });
        }
        if (Array.isArray(salvato.temporanei)) {
          setTemporanei([...new Map(salvato.temporanei.filter((a) => a && a.nome).map((a) => [a.nome.toLowerCase(), a])).values()]);
        }
        if (salvato.personalizzato && typeof salvato.personalizzato === 'object') setPersonalizzato({ nome: '', c: '', p: '', g: '', ...salvato.personalizzato });
      }
    } catch { /* stato locale illeggibile: si riparte dai valori iniziali */ }
    setStatoCaricato(true);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [chiaveStato]);
  useEffect(() => {
    if (!statoCaricato) return;
    try {
      window.localStorage.setItem(
        `generatore-stato:${chiaveStato}`,
        JSON.stringify({ rigaIdx, scelti, risultato, temporanei, personalizzato }),
      );
    } catch { /* spazio locale pieno o non disponibile: i dati restano in pagina */ }
  }, [statoCaricato, chiaveStato, rigaIdx, scelti, risultato, temporanei, personalizzato]);

  // Indice riga sempre in range: se le righe macro diminuiscono
  // (coach le riduce o stato salvato vecchio), l'indice si riallinea
  // all'ultima riga esistente invece di puntare fuori.
  const rigaIdxValido = Math.min(rigaIdx, Math.max(0, righe.length - 1));
  useEffect(() => {
    if (statoCaricato && righe.length && rigaIdx !== rigaIdxValido) setRigaIdx(rigaIdxValido);
  }, [statoCaricato, righe.length, rigaIdx, rigaIdxValido]);
  const targetDaRiga = (r) => {
    const t = {
      c: numeroNonNegativo(r?.carboidrati),
      p: numeroNonNegativo(r?.proteine),
      g: numeroNonNegativo(r?.grassi),
    };
    t.kcal = kcalDaMacro(t.p, t.c, t.g) || numeroNonNegativo(r?.target);
    return t;
  };
  const riga = righe[rigaIdxValido] || {};
  const target = targetDaRiga(riga);

  const tutti = useMemo(
    () => unisciDatabaseAlimenti(dati.alimentiPersonalizzati || [], temporanei),
    [dati.alimentiPersonalizzati, temporanei],
  );
  const risolviAlimento = useMemo(() => risolutoreAlimenti(tutti), [tutti]);
  // Giornata da salvare: schema unico con snapshot nutrizionale
  // completo e grammi esatti (prima solo nome+grammi).
  const giornataGenerata = () => normalizzaGiornataSalvata({
    // Titolo e riga macro separati: nascono uguali, la rinomina
    // cambia solo il titolo e la riga resta collegata.
    titolo: righe[rigaIdxValido]?.nome || '',
    riga: righe[rigaIdxValido]?.nome || '',
    target,
    pasti: PASTI.map((pasto) => ({
      pasto,
      alimenti: (risultato?.generati || []).filter((a) => a.pasto === pasto),
    })),
  });
  // Tasto Reset in alto a destra (accanto a nome/data): cancella i dati
  // presenti nella pagina del Generatore, tranne le giornate salvate
  // (dati.giornateAlimentari) e gli alimenti personalizzati nella scheda.
  useEffect(() => {
    const resetta = () => {
      setRigaIdx(0);
      setScelti({ Colazione: [], Spuntino: [], Pranzo: [], Cena: [] });
      setRisultato(null);
      setRicerca({});
      setCodiceAperto({});
      setTemporanei([]);
      setPersonalizzato({ nome: '', c: '', p: '', g: '' });
      setModoDiarioCorrente(null);
      try {
        window.localStorage.removeItem(`generatore-stato:${chiaveStato}`);
        window.localStorage.removeItem(`generatore-stato:${window.location.pathname}`);
      } catch { /* lo stato azzerato viene comunque risalvato dall'effetto sopra */ }
    };
    window.addEventListener('generatore-reset', resetta);
    return () => window.removeEventListener('generatore-reset', resetta);
  }, [chiaveStato]);

  // Aggiunta alimento dalla selezione sopra: se sotto c'è già la
  // giornata generata, il nuovo alimento entra subito nel contesto
  // di quel pasto e gli altri si riaggiustano sui macro target;
  // gli alimenti fissati restano fissati con le loro grammature.
  const aggiungi = (pasto, nome, alimentoNuovo) => {
    if (!nome) return;
    if (!scelti[pasto].includes(nome)) {
      setScelti({ ...scelti, [pasto]: [...scelti[pasto], nome] });
    }
    if (!risultato || risultato.generati.some((a) => a.pasto === pasto && a.nome === nome)) return;
    const alimento = alimentoNuovo ? arricchisciAlimento(alimentoNuovo) : tutti.find((a) => a.nome === nome);
    if (!alimento) return;
    const aggiornati = [...risultato.generati, { ...alimento, pasto, grammi: limitiAlimento(alimento).preferito, fissato: false }];
    const perPasto = {};
    PASTI.forEach((p) => { perPasto[p] = aggiornati.filter((a) => a.pasto === p); });
    const generati = generaGiornata(perPasto, target);
    setRisultato({ generati, totali: calcolaTotaliAlimenti(generati) });
  };
  // Eliminazione alimento: scompare dalla selezione in alto e, se
  // la giornata è già generata, anche dalla lista generata; le
  // grammature degli alimenti rimasti vengono subito ricalcolate
  // per riequilibrare la giornata sui macro target (fissati esatti).
  const rimuovi = (pasto, nome) => {
    setScelti({ ...scelti, [pasto]: scelti[pasto].filter((n) => n !== nome) });
    if (!risultato || !risultato.generati.some((a) => a.pasto === pasto && a.nome === nome)) return;
    setRisultato(eliminaAlimentoGenerato(risultato.generati, pasto, nome, target));
  };

  // Swipe-elimina su un alimento della giornata generata: stesso
  // percorso, così selezione e risultato restano sempre allineati.
  const rimuoviGenerato = (pasto, nome) => rimuovi(pasto, nome);

  // Unico percorso per alimento da web o codice a barre: salvato
  // nei personalizzati oppure temporaneo, poi aggiunto al pasto.
  const usaAlimentoEsterno = (pasto, alimento, salva) => {
    if (salva) {
      const errore = erroreNomeAlimentoCreato(alimento.nome, extra);
      if (errore) return errore;
      if (onAlimentiPersonalizzati) onAlimentiPersonalizzati(aggiornaElencoAlimenti(extra, alimento));
    } else setTemporanei(aggiornaElencoAlimenti(temporanei, alimento));
    aggiungi(pasto, alimento.nome, alimento);
    return '';
  };

  // Cambio riga ON/OFF: ricalcolo immediato sulla nuova riga con
  // tutti gli alimenti liberi, nessuno fissato.
  const cambiaRiga = (indice) => {
    const nuovoIndice = Math.min(Math.max(0, indice), Math.max(0, righe.length - 1));
    setRigaIdx(nuovoIndice);
    if (!risultato?.generati?.length || nuovoIndice === rigaIdxValido) return;
    const perPasto = {};
    PASTI.forEach((pasto) => { perPasto[pasto] = risultato.generati.filter((a) => a.pasto === pasto).map(({ fissato, grammiFissati, ...alimento }) => ({ ...alimento, fissato: false, grammiFissati: null })); });
    const generati = generaGiornata(perPasto, targetDaRiga(righe[nuovoIndice]));
    setRisultato({ generati, totali: calcolaTotaliAlimenti(generati) });
  };

  const calcola = () => {
    const perPasto = {};
    PASTI.forEach((pasto) => {
      const alimenti = scelti[pasto].map((nome) => tutti.find((a) => a.nome === nome)).filter(Boolean);
      perPasto[pasto] = alimenti;
    });
    // Priorità ai macro indicati su tutta la giornata; equilibrio tra
    // pasti secondario. Tutti gli alimenti scelti restano nel risultato.
    const generati = generaGiornata(perPasto, target);
    const totali = calcolaTotaliAlimenti(generati);
    setRisultato({ generati, totali });
    setTimeout(() => { if (risultatoRef.current) risultatoRef.current.scrollIntoView({ behavior: 'smooth', block: 'start' }); }, 80);
  };

  // Modifica grammi nel risultato: l'alimento diventa fissato e il
  // generatore riaggiusta solo gli altri non fissati sui macro target.
  // Anche 0g è fissabile a mano (resta 0g a ogni rigenerazione);
  // campo vuoto o non valido non fissa nulla.
  const modificaGrammiGenerati = (pasto, nome, valore) => {
    if (!risultato) return;
    const grammi = parseFloat(String(valore).replace(',', '.'));
    if (!Number.isFinite(grammi) || grammi < 0) return;
    const aggiornati = risultato.generati.map((a) => (a.pasto === pasto && a.nome === nome ? { ...a, grammi, fissato: true, grammiFissati: grammi } : a));
    const perPasto = {};
    PASTI.forEach((p) => { perPasto[p] = aggiornati.filter((a) => a.pasto === p); });
    const generati = generaGiornata(perPasto, target);
    const totali = calcolaTotaliAlimenti(generati);
    setRisultato({ generati, totali });
  };

  // Swipe a destra sulla riga fissata: annulla il fissaggio di quel
  // solo alimento (via grigio e dicitura) e lo rimette nel ricalcolo
  // con gli altri non fissati; gli altri fissati restano fissati.
  const annullaFissaggio = (pasto, nome) => {
    if (!risultato) return;
    // Sbloccato: via fissaggio e vecchia grammatura come ancora,
    // così nel ricalcolo varia insieme agli altri non fissati;
    // gli altri fissati restano esatti (grammiFissati conservati).
    const aggiornati = risultato.generati.map((a) => (a.pasto === pasto && a.nome === nome ? { ...a, fissato: false, grammiFissati: null, grammi: limitiAlimento(a).preferito } : a));
    const perPasto = {};
    PASTI.forEach((p) => { perPasto[p] = aggiornati.filter((a) => a.pasto === p); });
    const generati = generaGiornata(perPasto, target);
    const totali = calcolaTotaliAlimenti(generati);
    setRisultato({ generati, totali });
  };

  // MOD su una giornata salvata: la carica in modifica nel
  // Generatore, sovrascrivendo selezione e giornata generata.
  // Snapshot e grammature esatti dalla giornata salvata, alimenti
  // fissati, nessun ricalcolo finché l'utente non modifica o
  // rigenera. I temporanei vengono SOSTITUITI con quelli che
  // servono a questa giornata (alimenti fuori da database e
  // personalizzati), non accumulati ai precedenti.
  const apriInModifica = (giornata) => {
    const { scelti: nuoviScelti, generati } = convertiPastiGeneratore(giornata, risolviAlimento);
    const noti = new Set([...ALIMENTI, ...extra].map((a) => a.nome.toLowerCase()));
    const nuoviTemporanei = [];
    generati.forEach((alimento) => {
      if (noti.has(alimento.nome.toLowerCase())) return;
      if (nuoviTemporanei.some((t) => t.nome.toLowerCase() === alimento.nome.toLowerCase())) return;
      const { grammi: _grammi, id: _id, pasto: _pasto, fissato: _fissato, grammiFissati: _grammiFissati, ...snapshot } = alimento;
      nuoviTemporanei.push(snapshot);
    });
    // Riga macro collegata (non il titolo rinominato).
    const indiceRiga = righe.findIndex((r) => r.nome && r.nome === giornata.riga);
    if (indiceRiga >= 0) setRigaIdx(indiceRiga);
    setTemporanei(nuoviTemporanei);
    setScelti(nuoviScelti);
    const generatiArricchiti = generati.map((a) => arricchisciAlimento(a));
    setRisultato(generatiArricchiti.length
      ? { generati: generatiArricchiti, totali: calcolaTotaliAlimenti(generatiArricchiti) }
      : null);
    setTimeout(() => { if (risultatoRef.current) risultatoRef.current.scrollIntoView({ behavior: 'smooth', block: 'start' }); }, 80);
  };

  const titolo = { margin: 0, background: GRADIENTE_BORDEAUX, color: '#fff', fontWeight: 700, fontSize: 12, padding: '5px 9px' };
  const riquadro = { border: '2px solid #4d0000', borderRadius: 8, marginBottom: 8, overflow: 'hidden', background: 'rgba(255,255,255,.55)' };
  const corpo = { padding: 8 };
  // Intestazione pasto grigio-bianco unica: selezione alimenti e giornata generata.
  const contornoPasto = { marginBottom: 10, border: '1px solid #b4b4b4', borderRadius: 10, padding: 6 };
  const intestazionePasto = { fontWeight: 800, fontSize: 14, textTransform: 'uppercase', color: '#4d0000', background: 'linear-gradient(90deg,#bebebe 0%,#fff 22%,#fff 78%,#bebebe 100%) padding-box, linear-gradient(90deg,#bebebe 0%,#fff 22%,#fff 78%,#bebebe 100%) border-box', border: '1px solid transparent', borderRadius: 6, padding: '4px 8px', marginBottom: 4 };

  if (!righe.length) return <p className="etichetta">Nessuna riga macro nella scheda: chiedi al coach di inserirla.</p>;

  return (
    <div>
      <div style={riquadro}>
        <h2 style={titolo}>GENERATORE ALIMENTARE</h2>
        <div style={corpo}>
          <div style={{ fontWeight: 700, fontSize: 13, marginBottom: 6 }}>MACRO DA GENERARE</div>
          <div style={{ display: 'flex', flexDirection: 'column', gap: 5 }}>
            {righe.map((r, i) => (
              <button key={i} type="button" onClick={() => cambiaRiga(i)} style={{ textAlign: 'left', background: '#fff', border: i === rigaIdxValido ? '6px solid #4d0000' : '1px solid #ccc', borderRadius: 6, padding: '6px 9px', fontSize: 13, cursor: 'pointer', color: '#000' }}>
                <strong style={{ color: '#4d0000' }}>{righe.length === 1 && (!r.nome || r.nome.trim().toLowerCase() === 'riga') ? '•' : (r.nome || 'Riga')}</strong>{'  '}<strong>K</strong>{kcalDaMacro(r.proteine, r.carboidrati, r.grassi) || r.target || '—'}{'  '}<strong>C</strong>{r.carboidrati || '—'}{'  '}<strong>P</strong>{r.proteine || '—'}{'  '}<strong>G</strong>{r.grassi || '—'}
              </button>
            ))}
          </div>
          <div aria-hidden="true" style={{ borderTop: '2px solid #4d0000', margin: '14px -8px 0' }} />
          <div style={{ fontWeight: 700, fontSize: 13, margin: '14px 0 6px' }}>SELEZIONE ALIMENTI</div>
          {PASTI.map((pasto) => (
            <div key={pasto} style={contornoPasto}>
              <div style={intestazionePasto}>{pasto}</div>
              <div style={{ display: 'flex', flexWrap: 'wrap', gap: 5, margin: '4px 0' }}>
                {scelti[pasto].map((nome) => (
                  <SwipeElimina
                    key={nome}
                    etichetta={nome}
                    raggio={12}
                    onElimina={() => rimuovi(pasto, nome)}
                    stilePrimoPiano={{ background: 'transparent', border: '1px solid #b4b4b4', borderRadius: 12, padding: '2px 8px', fontSize: 12, lineHeight: 1.15, color: '#000', fontWeight: 600, boxSizing: 'border-box' }}
                  >
                    {nome} {(() => { const a = tutti.find((x) => x.nome === nome); return a ? <span style={{ fontSize: 9, color: '#333', fontWeight: 400 }}>K{a.kcal} C{a.c} P{a.p} G{a.g}</span> : null; })()} <button type="button" onClick={() => rimuovi(pasto, nome)} aria-label={`Rimuovi ${nome}`} style={{ background: 'none', border: 'none', cursor: 'pointer', color: '#000', fontWeight: 800, padding: 0 }}>×</button>
                  </SwipeElimina>
                ))}
              </div>
              <div style={{ display: 'flex', gap: 5 }}>
                <select value="" onChange={(e) => aggiungi(pasto, e.target.value)} style={{ fontSize: 14, padding: '2px 4px', width: 36, flex: '0 0 36px', height: 31, fontWeight: 800, textAlign: 'center', background: '#fff', color: '#000' }} aria-label={`Aggiungi alimento ${pasto}`}>
                  <option value="">+</option>
                  {[...tutti].sort((a, b) => a.nome.localeCompare(b.nome, 'it')).map((a) => <option key={a.nome} value={a.nome}>{a.nome} — K{a.kcal} C{a.c} P{a.p} G{a.g}</option>)}
                </select>
                <div style={{ position: 'relative', flex: 1, minWidth: 0 }}>
                  <input placeholder="Cerca alimento…" value={ricerca[pasto] || ''} onFocus={selezionaGrammatura} onClick={selezionaGrammatura} onChange={(e) => setRicerca({ ...ricerca, [pasto]: e.target.value })} style={{ fontSize: 13, padding: '2px 42px 2px 8px', width: '100%', minWidth: 0, height: 31, boxSizing: 'border-box', background: '#fff', color: '#000', fontWeight: 700 }} aria-label={`Cerca alimento ${pasto}`} />
                  <IconaCodiceABarre label={`Codice a barre ${pasto}`} onClick={() => setCodiceAperto(codiceAperto[pasto] ? {} : { [pasto]: true })} />
                </div>
              </div>
              <CodiceABarre aperto={!!codiceAperto[pasto]} setAperto={(v) => setCodiceAperto({ ...codiceAperto, [pasto]: v })} onUsa={(alimento, salva) => usaAlimentoEsterno(pasto, alimento, salva)} />
              {(ricerca[pasto] || '').trim() && (
                <div style={{ display: 'flex', flexDirection: 'column', gap: 4, marginTop: 5 }}>
                  {cercaAlimenti(ricerca[pasto], tutti, 8).map(({ alimento: a, motivo }) => (
                    <button key={a.nome} type="button" onClick={() => { aggiungi(pasto, a.nome); setRicerca({ ...ricerca, [pasto]: '' }); }} style={{ textAlign: 'left', background: '#fff', border: '1px solid #ddd', borderRadius: 6, padding: '7px 9px', fontSize: 13, cursor: 'pointer', color: '#000' }}><strong>{a.nome}</strong>{motivo && <span style={{ display: 'block', fontSize: 10, color: '#333' }}>{motivo}</span>} <span style={{ fontSize: 9, color: '#333' }}>K{a.kcal} C{a.c} P{a.p} G{a.g}</span></button>
                  ))}
                  <CercaSulWeb ricerca={ricerca[pasto]} onUsa={(alimento, salva) => {
                    usaAlimentoEsterno(pasto, alimento, salva);
                    setRicerca({ ...ricerca, [pasto]: '' });
                  }} />
                </div>
              )}
            </div>
          ))}
          <div style={{ fontSize: 12, color: '#666', marginTop: 8 }}>Alimento non in lista? Aggiungilo con i valori per 100g:</div>
          <div style={{ display: 'flex', gap: 5, marginTop: 5 }}>
            <input placeholder="Nome" value={personalizzato.nome} onChange={(e) => { setPersonalizzato({ ...personalizzato, nome: e.target.value }); setErrorePersonalizzato(''); }} style={{ fontSize: 13, padding: '2px 6px', flex: 1, minWidth: 0, height: 31, boxSizing: 'border-box', background: '#fff', color: '#000' }} />
            {['c', 'p', 'g'].map((k) => (
              <input key={k} placeholder={k.toUpperCase()} inputMode="decimal" value={personalizzato[k]} onChange={(e) => setPersonalizzato({ ...personalizzato, [k]: pulisciNumeroNonNegativo(e.target.value) })} style={{ fontSize: 13, padding: '2px 4px', width: 44, height: 31, boxSizing: 'border-box', background: '#fff', color: '#000' }} />
            ))}
            <button type="button" aria-label="Aggiungi alimento" style={{ background: GRADIENTE_BORDEAUX, color: '#fff', border: 'none', borderRadius: 6, padding: '2px 12px', height: 31, fontSize: 13, fontWeight: 800, cursor: 'pointer' }} onClick={() => {
              const errore = erroreNomeAlimentoCreato(personalizzato.nome, extra);
              if (errore) { setErrorePersonalizzato(errore); return; }
              if (onAlimentiPersonalizzati) onAlimentiPersonalizzati(aggiornaElencoAlimenti(extra, creaAlimentoPersonalizzato(personalizzato)));
              setPersonalizzato({ nome: '', c: '', p: '', g: '' });
              setErrorePersonalizzato('');
            }}>✓</button>
          </div>
          {errorePersonalizzato && <div role="alert" style={{ color: '#4d0000', fontSize: 12, fontWeight: 700, marginTop: 5 }}>{errorePersonalizzato}</div>}
          <button type="button" className="btn" onClick={calcola} style={{ marginTop: 14, width: '100%' }}>Genera giornata</button>
        </div>
      </div>
      {risultato && (
        <div style={{ fontSize: 11, color: '#666', textAlign: 'center', margin: '0 0 8px' }}>Scorri a sinistra: elimina - Scorri a destra: annulla fix.</div>
      )}
      {risultato && (
        <div ref={risultatoRef} style={riquadro}>
          <h2 style={titolo}>GIORNATA GENERATA — {righe.length === 1 && (!riga.nome || riga.nome.trim().toLowerCase() === 'riga') ? '•' : (riga.nome || 'Riga macro')}</h2>
          <div style={corpo}>
            {PASTI.map((pasto) => {
              const items = risultato.generati.filter((a) => a.pasto === pasto);
              if (!items.length) return null;
              return (
                <div key={pasto} style={contornoPasto}>
                  <div style={intestazionePasto}>{pasto}</div>
                  {items.map((a, i) => (
                    <SwipeElimina
                      key={`${a.nome}-${a.grammi}-${a.fissato ? 'fissato' : 'libero'}`}
                      etichetta={a.nome}
                      onElimina={() => rimuoviGenerato(pasto, a.nome)}
                      onDestra={a.fissato ? () => annullaFissaggio(pasto, a.nome) : undefined}
                      stileContenitore={{ marginBottom: 3 }}
                      stilePrimoPiano={{ fontSize: 13, lineHeight: 1.15, display: 'flex', alignItems: 'center', gap: 6, padding: '1px 4px', background: a.fissato ? '#e6e6e6' : 'transparent', color: '#000', borderRadius: 6 }}
                    >
                      <span style={{ flex: 1, minWidth: 0 }}>{a.nome}{a.fissato && <span style={{ display: 'block', fontSize: 10.5, fontWeight: 700, color: '#666' }}>modificato · fissato</span>}</span>
                      <input
                        type="text"
                        inputMode="decimal"
                        defaultValue={formattaGrammiEsatti(a.grammi)}
                        aria-label={`Grammi ${a.nome}`}
                        onFocus={selezionaGrammatura}
                        onClick={selezionaGrammatura}
                        onBlur={(e) => modificaGrammiGenerati(pasto, a.nome, pulisciNumeroNonNegativo(e.target.value))}
                        onKeyDown={(e) => { if (e.key === 'Enter') e.currentTarget.blur(); }}
                        style={{ width: 44, height: 16, lineHeight: 1, fontSize: 11, padding: '0 3px', textAlign: 'right', background: 'transparent', color: '#000', border: a.fissato ? '2px solid #b4b4b4' : '1px solid #aaa', borderRadius: 3, boxSizing: 'border-box', fontWeight: 800 }}
                      />
                      <span style={{ fontSize: 11 }}>g</span>
                    </SwipeElimina>
                  ))}
                </div>
              );
            })}
            <div style={{ background: 'linear-gradient(90deg,#bebebe 0%,#fff 22%,#fff 78%,#bebebe 100%)', border: '1px solid #b4b4b4', borderRadius: 6, padding: 9, marginTop: 10, fontSize: 13, color: '#000' }}>
              <span style={{ color: '#000' }}><strong>Totali:</strong> <strong>K</strong>{formattaInteroPreciso(risultato.totali.kcal)}{'  '}<strong>C</strong>{formattaInteroPreciso(risultato.totali.c)}{'  '}<strong>P</strong>{formattaInteroPreciso(risultato.totali.p)}{'  '}<strong>G</strong>{formattaInteroPreciso(risultato.totali.g)}</span><br />
              <span style={{ color: '#4d0000' }}><strong>Target:</strong> <strong>K</strong>{target.kcal}{'  '}<strong>C</strong>{target.c}{'  '}<strong>P</strong>{target.p}{'  '}<strong>G</strong>{target.g}</span><br />
              <span style={{ color: '#888', fontWeight: 400 }}>Scarto: K{formattaScartoPreciso(risultato.totali.kcal - target.kcal)}{'  '}C{formattaScartoPreciso(risultato.totali.c - target.c)}{'  '}P{formattaScartoPreciso(risultato.totali.p - target.p)}{'  '}G{formattaScartoPreciso(risultato.totali.g - target.g)}</span>
              {Math.abs(risultato.totali.kcal - target.kcal) > 80 && <div style={{ marginTop: 6 }}>Con questi alimenti i macro non tornano del tutto: prova ad aggiungere una fonte di {risultato.totali.c < target.c ? 'carboidrati' : risultato.totali.p < target.p ? 'proteine' : 'grassi'} o a cambiare qualche alimento, poi rigenera.</div>}
            </div>
            <div style={{ display: 'flex', gap: 6, marginTop: 12 }}>
              {onSalvaGiornata && <button type="button" data-bounce="1" className="btn" style={{ flex: 1, fontSize: 12, padding: '10px 4px' }} onClick={() => onSalvaGiornata(giornataGenerata())}>SALVA IN<br />GIORNATE</button>}
              {onSalvaDiario && <button type="button" data-bounce="1" className="btn secondario" style={{ flex: 1, fontSize: 12, padding: '10px 4px' }} onClick={() => setModoDiarioCorrente('OGGI')}>SALVA DIARIO<br />SU OGGI</button>}
              {onSalvaDiario && <button type="button" data-bounce="1" className="btn secondario" style={{ flex: 1, fontSize: 12, padding: '10px 4px' }} onClick={() => setModoDiarioCorrente('DATA')}>SALVA DIARIO<br />SU DATA</button>}
            </div>
          </div>
        </div>
      )}
      <GiornateSalvate
        giornate={dati.giornateAlimentari || []}
        risolviAlimento={risolviAlimento}
        onModifica={apriInModifica}
        onElimina={onEliminaGiornata}
        onRinomina={onRinominaGiornata}
        onSalvaDiario={onSalvaDiario}
      />
      {modoDiarioCorrente && (
        <PopupSalvaDiario
          giornata={giornataGenerata()}
          modoIniziale={modoDiarioCorrente}
          onChiudi={() => setModoDiarioCorrente(null)}
          onSalvaDiario={onSalvaDiario}
        />
      )}
    </div>
  );
}
