'use client';

import { useEffect, useMemo, useRef, useState } from 'react';
import { formattaValoreOMancante, numeroNonNegativo, primoValorePresente, pulisciNumeroNonNegativo, testoValoriAlimento } from '../lib/numeri-non-negativi';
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
import MenuSelezione from './MenuSelezione';
import { stileTastoAggiungiPiu } from './TastoAggiungi';
import CampoRicerca from './CampoRicerca';
import StatoVuoto from './StatoVuoto';
import { erroreNomeAlimentoCreato } from '../lib/alimenti-personalizzati';
import CodiceABarre, { IconaCodiceABarre } from './CodiceABarre';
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
import {
  BORDEAUX,
  BtnAzione,
  CampoAlimentazione,
  CampoGrammi,
  GRIGIO_MEDIO,
  GRIGIO_SCURO,
  IntestazionePasto,
  RigaAlimento,
  RigaMacro,
  SezioneAlimentazione,
  BoxTotali,
  SuggerimentoAlimento,
  ValoriKCPG,
  stileContornoPasto,
} from './alimentazione-ui';
import TastoX from './TastoX';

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
  const nomiCreati = new Set(extra.map((a) => a.nome.toLowerCase()));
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


  if (!righe.length) return <StatoVuoto>Nessuna riga macro nella scheda: chiedi al coach di inserirla.</StatoVuoto>;

  return (
    <div>
      <SezioneAlimentazione titolo="GENERATORE ALIMENTARE">
          <div style={{ fontWeight: 700, fontSize: 13, marginBottom: 6 }}>MACRO DA GENERARE</div>
          <div style={{ display: 'flex', flexDirection: 'column', gap: 5 }}>
            {righe.map((r, i) => (
              <RigaMacro
                key={i}
                nome={righe.length === 1 && (!r.nome || r.nome.trim().toLowerCase() === 'riga') ? '•' : (r.nome || 'Riga')}
                valori={{
                  kcal: formattaValoreOMancante(primoValorePresente(kcalDaMacro(r.proteine, r.carboidrati, r.grassi) || null, r.target, [r.carboidrati, r.proteine, r.grassi].some((v) => v !== null && v !== undefined && String(v).trim() !== '') ? 0 : null)),
                  c: formattaValoreOMancante(r.carboidrati),
                  p: formattaValoreOMancante(r.proteine),
                  g: formattaValoreOMancante(r.grassi),
                }}
                selezionata={i === rigaIdxValido}
                onClick={() => cambiaRiga(i)}
              />
            ))}
          </div>
          <div aria-hidden="true" style={{ borderTop: `2px solid ${BORDEAUX}`, margin: '14px -8px 0' }} />
          <div style={{ fontWeight: 700, fontSize: 13, margin: '14px 0 6px' }}>SELEZIONE ALIMENTI</div>
          {PASTI.map((pasto) => (
            <div key={pasto} style={stileContornoPasto}>
              <IntestazionePasto titolo={pasto} />
              <div style={{ display: 'flex', flexWrap: 'wrap', gap: 5, margin: '4px 0' }}>
                {scelti[pasto].map((nome) => {
                  const a = tutti.find((x) => x.nome === nome);
                  return (
                    <RigaAlimento
                      key={nome}
                      variante="chip"
                      nome={nome}
                      creato={nomiCreati.has(nome.toLowerCase())}
                      valori={testoValoriAlimento(a)}
                      onElimina={() => rimuovi(pasto, nome)}
                      azione={<TastoX onClick={() => rimuovi(pasto, nome)} aria-label={`Elimina ${nome}`} />}
                    />
                  );
                })}
              </div>
              <div style={{ display: 'flex', gap: 5 }}>
                <MenuSelezione valore="" testoTasto="+" opzioni={[...tutti].sort((a, b) => a.nome.localeCompare(b.nome, 'it')).map((a) => ({ valore: a.nome, etichetta: `${a.nome} — ${testoValoriAlimento(a)}` }))} onScegli={(v) => aggiungi(pasto, v)} ariaLabel={`Aggiungi alimento ${pasto}`} larghezzaMenu={300} stile={stileTastoAggiungiPiu} />
                <CampoRicerca conCodiceABarre placeholder="Cerca alimento…" valore={ricerca[pasto] || ''} onCambia={(testo) => setRicerca({ ...ricerca, [pasto]: testo })} ariaLabel={`Cerca alimento ${pasto}`}>
                  <IconaCodiceABarre label={`Codice a barre ${pasto}`} ariaExpanded={!!codiceAperto[pasto]} onClick={() => setCodiceAperto(codiceAperto[pasto] ? {} : { [pasto]: true })} />
                </CampoRicerca>
              </div>
              <CodiceABarre aperto={!!codiceAperto[pasto]} setAperto={(v) => setCodiceAperto({ ...codiceAperto, [pasto]: v })} onUsa={(alimento, salva) => usaAlimentoEsterno(pasto, alimento, salva)} />
              {(ricerca[pasto] || '').trim() && (
                <div style={{ display: 'flex', flexDirection: 'column', gap: 4, marginTop: 5 }}>
                  {cercaAlimenti(ricerca[pasto], tutti, 8).map(({ alimento: a, motivo }) => (
                    <SuggerimentoAlimento
                      key={a.nome}
                      nome={a.nome}
                      motivo={motivo}
                      valori={testoValoriAlimento(a)}
                      onClick={() => { aggiungi(pasto, a.nome); setRicerca({ ...ricerca, [pasto]: '' }); }}
                    />
                  ))}
                  <CercaSulWeb ricerca={ricerca[pasto]} onUsa={(alimento, salva) => {
                    usaAlimentoEsterno(pasto, alimento, salva);
                    setRicerca({ ...ricerca, [pasto]: '' });
                  }} />
                </div>
              )}
            </div>
          ))}
          <div style={{ fontSize: 12, color: GRIGIO_SCURO, marginTop: 8 }}>Alimento non in lista? Aggiungilo con i valori per 100g:</div>
          <div style={{ display: 'flex', gap: 5, marginTop: 5 }}>
            <CampoAlimentazione placeholder="Nome" value={personalizzato.nome} onChange={(e) => { setPersonalizzato({ ...personalizzato, nome: e.target.value }); setErrorePersonalizzato(''); }} style={{ flex: 1, minWidth: 0 }} />
            {['c', 'p', 'g'].map((k) => (
              <CampoAlimentazione key={k} placeholder={k.toUpperCase()} inputMode="decimal" value={personalizzato[k]} onChange={(e) => setPersonalizzato({ ...personalizzato, [k]: pulisciNumeroNonNegativo(e.target.value) })} style={{ padding: '2px 4px', width: 44 }} />
            ))}
            <BtnAzione aria-label="Aggiungi alimento" style={{ height: 31, padding: '2px 12px', fontSize: 13, fontWeight: 800 }} onClick={() => {
              const errore = erroreNomeAlimentoCreato(personalizzato.nome, extra);
              if (errore) { setErrorePersonalizzato(errore); return; }
              if (onAlimentiPersonalizzati) onAlimentiPersonalizzati(aggiornaElencoAlimenti(extra, creaAlimentoPersonalizzato(personalizzato)));
              setPersonalizzato({ nome: '', c: '', p: '', g: '' });
              setErrorePersonalizzato('');
            }}>✓</BtnAzione>
          </div>
          {errorePersonalizzato && <div role="alert" style={{ color: BORDEAUX, fontSize: 12, fontWeight: 700, marginTop: 5 }}>{errorePersonalizzato}</div>}
          <BtnAzione className="btn" onClick={calcola} style={{ marginTop: 14, width: '100%' }}>Genera giornata</BtnAzione>
      </SezioneAlimentazione>
      {risultato && (
        <div style={{ fontSize: 11, color: GRIGIO_SCURO, textAlign: 'center', margin: '0 0 8px' }}>Scorri a sinistra: elimina - Scorri a destra: annulla fix.</div>
      )}
      {risultato && (
        <div ref={risultatoRef}>
        <SezioneAlimentazione titolo={`GIORNATA GENERATA — ${righe.length === 1 && (!riga.nome || riga.nome.trim().toLowerCase() === 'riga') ? '•' : (riga.nome || 'Riga macro')}`}>
            {PASTI.map((pasto) => {
              const items = risultato.generati.filter((a) => a.pasto === pasto);
              if (!items.length) return null;
              return (
                <div key={pasto} style={stileContornoPasto}>
                  <IntestazionePasto titolo={pasto} />
                  {items.map((a) => (
                    <RigaAlimento
                      key={`${a.nome}-${a.grammi}-${a.fissato ? 'fissato' : 'libero'}`}
                      nome={a.nome}
                      creato={nomiCreati.has(a.nome.toLowerCase())}
                      sottoNome={a.fissato ? <span style={{ display: 'block', fontSize: 10.5, fontWeight: 700, color: BORDEAUX }}>modificato · fissato</span> : null}
                      fissato={!!a.fissato}
                      onElimina={() => rimuoviGenerato(pasto, a.nome)}
                      onDestra={a.fissato ? () => annullaFissaggio(pasto, a.nome) : undefined}
                      grammi={(
                        <span style={{ display: 'inline-flex', alignItems: 'center', gap: 2, flexShrink: 0 }}>
                          <CampoGrammi
                            type="text"
                            inputMode="decimal"
                            fissato={!!a.fissato}
                            defaultValue={formattaGrammiEsatti(a.grammi)}
                            aria-label={`Grammi ${a.nome}`}
                            onFocus={selezionaGrammatura}
                            onClick={selezionaGrammatura}
                            onBlur={(e) => modificaGrammiGenerati(pasto, a.nome, pulisciNumeroNonNegativo(e.target.value))}
                            onKeyDown={(e) => { if (e.key === 'Enter') e.currentTarget.blur(); }}
                          />
                          <span style={{ fontSize: 11 }}>g</span>
                        </span>
                      )}
                    />
                  ))}
                </div>
              );
            })}
            <BoxTotali style={{ marginTop: 10, fontSize: 13 }}>
              <span style={{ color: '#000' }}><strong>Totali:</strong> <ValoriKCPG valori={risultato.totali} formatta={formattaInteroPreciso} /></span><br />
              <span style={{ color: BORDEAUX }}><strong>Target:</strong> <ValoriKCPG valori={target} formatta={(v) => v} /></span><br />
              <span style={{ color: GRIGIO_MEDIO, fontWeight: 400 }}>Scarto: K{formattaScartoPreciso(risultato.totali.kcal - target.kcal)}{'  '}C{formattaScartoPreciso(risultato.totali.c - target.c)}{'  '}P{formattaScartoPreciso(risultato.totali.p - target.p)}{'  '}G{formattaScartoPreciso(risultato.totali.g - target.g)}</span>
              {Math.abs(risultato.totali.kcal - target.kcal) > 80 && <div style={{ marginTop: 6 }}>Con questi alimenti i macro non tornano del tutto: prova ad aggiungere una fonte di {risultato.totali.c < target.c ? 'carboidrati' : risultato.totali.p < target.p ? 'proteine' : 'grassi'} o a cambiare qualche alimento, poi rigenera.</div>}
            </BoxTotali>
            <div style={{ display: 'flex', gap: 6, marginTop: 12 }}>
              {onSalvaGiornata && <BtnAzione data-bounce="1" className="btn" style={{ flex: 1 }} onClick={() => onSalvaGiornata(giornataGenerata())}>SALVA IN<br />GIORNATE</BtnAzione>}
              {onSalvaDiario && <BtnAzione variante="secondario" data-bounce="1" className="btn secondario" style={{ flex: 1 }} onClick={() => setModoDiarioCorrente('OGGI')}>SALVA DIARIO<br />SU OGGI</BtnAzione>}
              {onSalvaDiario && <BtnAzione variante="secondario" data-bounce="1" className="btn secondario" style={{ flex: 1 }} onClick={() => setModoDiarioCorrente('DATA')}>SALVA DIARIO<br />SU DATA</BtnAzione>}
            </div>
        </SezioneAlimentazione>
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
