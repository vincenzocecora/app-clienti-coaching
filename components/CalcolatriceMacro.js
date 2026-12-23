'use client';

import { useEffect, useMemo, useRef, useState } from 'react';
import { formattaData, kcalDaMacro } from '../lib/scheda';
import Tendina from './Tendina';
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
import { numeroNonNegativo, pulisciNumeroNonNegativo } from '../lib/numeri-non-negativi';
import { dataIsoValida, giorniNelMese as giorniRealiNelMese } from '../lib/date-orari';
import CodiceABarre, { IconaCodiceABarre } from './CodiceABarre';
import { arricchisciAlimento, calcolaReport, formattaValoreNutriente as fmtValore } from '../lib/nutrienti';
import ReportGenerale from './ReportGenerale';
import { eSpuntinoExtra, nomeSpuntinoExtra, righeMacroSnapshot, snapshotTargetMacro, snapshotTargetValido } from '../lib/diario-condiviso';
import GiornateSalvate, { PopupSalvaDiario } from './GiornateSalvate';
import ConfermaCentrale from './ConfermaCentrale';
import { useBloccoScrollPopupCentrale } from '../lib/blocco-scroll-popup-centrale';
import {
  calcolaTotaliAlimenti,
  convertiPastiCalcolatrice,
  convertiPastiGeneratore,
  normalizzaGiornataSalvata,
  normalizzaPastiDiario,
} from '../lib/giornate-salvate';
import {
  BORDO,
  BORDO_PASTO,
  BORDEAUX,
  BadgeCreato,
  BoxTotali,
  BtnAzione,
  CalendarioCliente,
  CampoAlimentazione,
  CampoGrammi,
  FrecciaNavigazione,
  GRADIENTE_BORDEAUX as GRADIENTE,
  GRIGIO_FONDO,
  GRIGIO_MEDIO,
  GRIGIO_SCURO,
  IntestazionePasto,
  OverlayPagina,
  RigaAlimento,
  RigaMacro,
  SezioneAlimentazione,
  SuggerimentoAlimento,
  TastoX,
  ValoriKCPG,
  stileBtnAggiungi,
  stileCampo,
  stileContornoPasto,
} from './alimentazione-ui';

const PASTI_BASE = ['COLAZIONE', 'PRANZO', 'CENA', 'SPUNTINO'];
const GIORNI = ['LUN', 'MAR', 'MER', 'GIO', 'VEN', 'SAB', 'DOM'];

function isoData(data) {
  const anno = data.getFullYear();
  const mese = String(data.getMonth() + 1).padStart(2, '0');
  const giorno = String(data.getDate()).padStart(2, '0');
  return `${anno}-${mese}-${giorno}`;
}

function dataDaIso(iso) {
  const [anno, mese, giorno] = iso.split('-').map(Number);
  return new Date(anno, mese - 1, giorno);
}

function aggiungiGiorni(data, giorni) {
  const nuova = new Date(data);
  nuova.setDate(nuova.getDate() + giorni);
  return nuova;
}

function pastiVuoti() {
  return PASTI_BASE.map((nome) => ({ nome, alimenti: [] }));
}

function testoValori(valori) {
  return `K${Math.round(valori.kcal)}  C${Math.round(valori.c)}  P${Math.round(valori.p)}  G${Math.round(valori.g)}`;
}

// Barra di avanzamento verso il target: etichetta intera a sinistra,
// fondo e contorno grigio scuro, riempimento bianco in proporzione
// al target. Colonne fisse così tutte le barre iniziano e finiscono
// alla stessa altezza/larghezza, simmetriche e uniformi sul telefono.
// Oltre il target il riempimento si ferma comunque al limite massimo
// della barra, senza uscire fuori, e sfuma in modo accentuato da
// bianco a bordeaux; i valori diventano bordeaux.
function BarraTarget({ etichetta, valore, target }) {
  const percentuale = target > 0 ? Math.min(100, Math.max(0, (valore / target) * 100)) : 0;
  const eccesso = target > 0 ? valore - target : 0;
  return (
    <div style={{ display: 'grid', gridTemplateColumns: '82px minmax(0, 1fr) 86px', alignItems: 'center', gap: 6 }}>
      <strong style={{ fontSize: 10.5, color: '#000', whiteSpace: 'nowrap' }}>{etichetta}</strong>
      <div
        role="progressbar"
        aria-label={`${etichetta} ${Math.round(valore)} su target ${target > 0 ? Math.round(target) : 'non impostato'}`}
        aria-valuemin={0}
        aria-valuemax={target > 0 ? Math.round(target) : undefined}
        aria-valuenow={Math.round(valore)}
        style={{ position: 'relative', height: 9, borderRadius: 999, background: '#555', border: '1.5px solid #555', boxSizing: 'border-box', overflow: 'hidden' }}
      >
        <div style={{ position: 'absolute', left: 0, top: 0, width: `${percentuale}%`, height: '100%', borderRadius: 999, background: eccesso > 0.5 ? 'linear-gradient(90deg, #fff 0%, #fff 42%, #d8a7a7 66%, #8a1f1f 85%, #4d0000 100%)' : '#fff' }} />
      </div>
      <span style={{ textAlign: 'right', fontSize: 10.5, fontWeight: 400, color: eccesso > 0.5 ? '#4d0000' : '#000', whiteSpace: 'nowrap' }}>
        {Math.round(valore)}<strong style={{ fontWeight: 700 }}>/{target > 0 ? Math.round(target) : '—'}</strong>
      </span>
    </div>
  );
}

export default function CalcolatriceMacro({ dati, schedeCliente, chiaveCondivisa, onChange, onAlimentiPersonalizzati, onSalvaGiornata, onEliminaGiornata, onSalvaDiario, onRinominaGiornata }) {
  const oggi = isoData(new Date());
  const [dataSelezionata, setDataSelezionata] = useState(oggi);
  // Tendine pasti aperte/chiuse per giornata: restano come lasciate
  // anche dopo refresh (salvate in locale, vedi stato sotto). Senza
  // stato salvato per quella giornata, il primo pasto parte aperto.
  const [apertiPerGiorno, setApertiPerGiorno] = useState(() => {
    try {
      const chiave = chiaveCondivisa ? `cliente:${chiaveCondivisa}` : window.location.pathname;
      const salvato = JSON.parse(window.localStorage.getItem(`calcolatrice-stato:${chiave}`) || window.localStorage.getItem(`calcolatrice-stato:${window.location.pathname}`) || 'null');
      return (salvato && typeof salvato.apertiPerGiorno === 'object' && salvato.apertiPerGiorno) || {};
    } catch { return {}; }
  });
  const aperti = apertiPerGiorno[dataSelezionata] || {};
  const setAperti = (nuovi) => setApertiPerGiorno((prec) => ({ ...prec, [dataSelezionata]: nuovi }));
  const [ricerca, setRicerca] = useState({});
  const [codiceAperto, setCodiceAperto] = useState({});
  const [grammi, setGrammi] = useState({});
  const [calendarioAperto, setCalendarioAperto] = useState(false);
  const [meseCalendario, setMeseCalendario] = useState(oggi);
  const [dataCalendario, setDataCalendario] = useState(oggi);
  const [ricercaData, setRicercaData] = useState('');
  const [erroreData, setErroreData] = useState('');
  const [scostamentoCalendario, setScostamentoCalendario] = useState(0);
  const [animazioneCalendario, setAnimazioneCalendario] = useState(false);
  const [slideMeseCalendario, setSlideMeseCalendario] = useState(0); // direzione effetto slide cambio mese (tasti e swipe)
  useBloccoScrollPopupCentrale(calendarioAperto);
  const [creaAperto, setCreaAperto] = useState(false);
  const [reportAperto, setReportAperto] = useState(false);
  const [modoDiarioCorrente, setModoDiarioCorrente] = useState(null);
  const [confermaTrasferimento, setConfermaTrasferimento] = useState(false);
  const [messaggioTrasferimento, setMessaggioTrasferimento] = useState(null);
  const [confermaEliminaCreati, setConfermaEliminaCreati] = useState(false);
  const [temporanei, setTemporanei] = useState([]);
  const [scostamentoGiorni, setScostamentoGiorni] = useState(0);
  const [animazioneGiorni, setAnimazioneGiorni] = useState(false);
  const [nuovoAlimento, setNuovoAlimento] = useState({ nome: '', c: '', p: '', g: '' });
  const [erroreCreazione, setErroreCreazione] = useState('');

  // I dati della Calcolatrice restano sempre: il diario è unico per
  // cliente e condiviso tra tutte le programmazioni; giornata
  // selezionata e alimenti temporanei (web/barcode usati senza
  // salvare) restano in locale sul dispositivo con chiave del
  // cliente, così cambiando programmazione si ritrova la stessa
  // giornata e né refresh né Indietro li cancellano. Gli alimenti
  // sono condivisi, ma il target macro è quello del periodo della
  // data selezionata: settembre mostra i macro di settembre anche
  // aprendo il diario dalla programmazione di dicembre.
  const chiaveStato = chiaveCondivisa ? `cliente:${chiaveCondivisa}` : (typeof window !== 'undefined' ? window.location.pathname : 'scheda');
  const [statoCaricato, setStatoCaricato] = useState(false);
  useEffect(() => {
    try {
      const chiaveVecchia = `calcolatrice-stato:${window.location.pathname}`;
      const grezzo = window.localStorage.getItem(`calcolatrice-stato:${chiaveStato}`)
        || window.localStorage.getItem(chiaveVecchia);
      const salvato = JSON.parse(grezzo || 'null');
      if (chiaveCondivisa && grezzo && !window.localStorage.getItem(`calcolatrice-stato:${chiaveStato}`)) {
        window.localStorage.removeItem(chiaveVecchia);
      }
      if (salvato && typeof salvato === 'object') {
        if (dataIsoValida(salvato.dataSelezionata)) setDataSelezionata(salvato.dataSelezionata);
        if (Array.isArray(salvato.temporanei)) setTemporanei(salvato.temporanei.filter((a) => a && a.nome));
        if (salvato.apertiPerGiorno && typeof salvato.apertiPerGiorno === 'object') {
          const puliti = {};
          for (const [data, valori] of Object.entries(salvato.apertiPerGiorno)) {
            if (!dataIsoValida(data) || !valori || typeof valori !== 'object') continue;
            puliti[data] = Object.fromEntries(
              Object.entries(valori).filter(([i, v]) => /^\d+$/.test(i) && typeof v === 'boolean'),
            );
          }
          setApertiPerGiorno(puliti);
        }
      }
    } catch { /* stato locale illeggibile: si riparte da oggi */ }
    setStatoCaricato(true);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [chiaveStato]);
  useEffect(() => {
    if (!statoCaricato) return;
    try {
      window.localStorage.setItem(
        `calcolatrice-stato:${chiaveStato}`,
        JSON.stringify({ dataSelezionata, temporanei, apertiPerGiorno }),
      );
    } catch { /* spazio locale pieno o non disponibile: i dati restano in pagina */ }
  }, [statoCaricato, chiaveStato, dataSelezionata, temporanei, apertiPerGiorno]);

  const diario = dati.diarioAlimentare || {};
  const alimentiPersonalizzati = dati.alimentiPersonalizzati || [];
  const nomiCreati = new Set(alimentiPersonalizzati.map((a) => a.nome.toLowerCase()));
  const tuttiAlimenti = useMemo(
    () => unisciDatabaseAlimenti(dati.alimentiPersonalizzati || [], temporanei),
    [dati.alimentiPersonalizzati, temporanei],
  );
  const risolviAlimento = useMemo(() => risolutoreAlimenti(tuttiAlimenti), [tuttiAlimenti]);
  const giorno = diario[dataSelezionata] || {};
  const pasti = giorno.pasti?.length ? giorno.pasti : pastiVuoti();
  // Snapshot obiettivo storico della giornata; se manca o appartiene
  // a un altro periodo, righe della programmazione attiva nella data
  // selezionata. Senza elenco schede (fallback) si usano le righe
  // della scheda aperta, come prima.
  const snapshotGiorno = useMemo(() => {
    const valido = snapshotTargetValido(giorno.targetMacro, schedeCliente, dataSelezionata);
    if (valido) return valido;
    const periodo = snapshotTargetMacro(schedeCliente, dataSelezionata, giorno.rigaNome);
    if (periodo) return periodo;
    const righeAperta = righeMacroSnapshot(dati.kcal);
    return righeAperta.length
      ? { versione: 1, schedaId: null, dataProgrammazione: dati.dataScheda || '', rigaNome: giorno.rigaNome || righeAperta[0].nome || '', righe: righeAperta }
      : null;
  }, [giorno.targetMacro, giorno.rigaNome, schedeCliente, dataSelezionata, dati.kcal, dati.dataScheda]);
  const righe = snapshotGiorno?.righe || [];
  const nomeRigaGiorno = giorno.rigaNome || snapshotGiorno?.rigaNome || '';
  const rigaIdx = Math.max(0, righe.findIndex((r) => r.nome && r.nome === nomeRigaGiorno));
  const riga = righe[rigaIdx] || {};
  const target = {
    c: numeroNonNegativo(riga.carboidrati),
    p: numeroNonNegativo(riga.proteine),
    g: numeroNonNegativo(riga.grassi),
  };
  target.kcal = kcalDaMacro(target.p, target.c, target.g) || numeroNonNegativo(riga.target);

  // Stesso calcolo del Report generale: KCPG dallo snapshot del diario,
  // sodio/potassio dagli extra salvati o dal database aggiornato.
  const totaleGiornata = calcolaReport(
    pasti.flatMap((pasto) => pasto.alimenti || []),
    (nome) => tuttiAlimenti.find((a) => a.nome.toLowerCase() === String(nome || '').toLowerCase()),
  );

  // Giornata corrente unica per SALVA IN GIORNATE e SALVA DIARIO
  // SU DATA: stesso schema del Generatore, nessuna costruzione doppia.
  const giornataCorrente = () => normalizzaGiornataSalvata({
    titolo: nomeRigaGiorno,
    riga: nomeRigaGiorno,
    target,
    pasti: pasti.map((pasto) => ({ pasto: pasto.nome, alimenti: pasto.alimenti || [] })),
  }, risolviAlimento);

  useEffect(() => {
    // Le tendine non si resettano cambiando giornata: ogni giornata
    // ritrova le sue aperte/chiuse come lasciate.
    setRicerca({});
    setGrammi({});
  }, [dataSelezionata]);

  const salvaGiorno = (nuoviPasti, rigaNome = riga.nome || '', opzioni) => {
    // Ogni salvataggio fissa nella giornata lo snapshot obiettivo del
    // suo periodo, così resta storico anche se in futuro cambia la
    // programmazione aperta o il coach modifica quella scheda.
    const targetMacro = snapshotGiorno
      ? { ...snapshotGiorno, rigaNome }
      : undefined;
    onChange({
      ...diario,
      // Schema unico anche nel diario: snapshot completi, id
      // stabili, duplicati stesso alimento+pasto uniti nei grammi.
      [dataSelezionata]: { rigaNome, ...(targetMacro ? { targetMacro } : {}), pasti: normalizzaPastiDiario(nuoviPasti, risolviAlimento, opzioni) },
    });
  };

  const selezionaRiga = (indice) => {
    salvaGiorno(pasti, righe[indice]?.nome || '');
  };

  const aggiungiPasto = () => {
    // Identità distinta alla radice: ogni nuovo extra nasce già
    // col suo nome progressivo (+, ++, +++), mai duplicato.
    const quantiExtra = pasti.filter((pasto) => eSpuntinoExtra(pasto.nome)).length;
    const nuoviPasti = [...pasti, { nome: nomeSpuntinoExtra(quantiExtra), alimenti: [] }];
    setAperti({ ...aperti, [nuoviPasti.length - 1]: true });
    salvaGiorno(nuoviPasti);
  };

  const eliminaPasto = (indice) => {
    // Riallinea tendine e campi per-pasto agli indici dopo la
    // rimozione: con più SPUNTINO EXTRA ciascuno conserva ricerca,
    // grammi e codice a barre propri, senza ereditarli dal vicino.
    const riallinea = (stato, valore) => {
      const riallineati = {};
      pasti.forEach((_, i) => {
        if (i === indice || stato[i] === undefined) return;
        riallineati[i > indice ? i - 1 : i] = valore ? !!stato[i] : stato[i];
      });
      return riallineati;
    };
    setAperti(riallinea(aperti, true));
    setRicerca(riallinea(ricerca));
    setGrammi(riallinea(grammi));
    setCodiceAperto(riallinea(codiceAperto));
    salvaGiorno(pasti.filter((_, i) => i !== indice));
  };

  // Clic sull'alimento (ricerca, elenco +, web o barcode): entra
  // subito nella selezione del pasto, senza tasto di conferma.
  // Grammatura: quella scritta nel campo g, altrimenti 100g
  // (modificabile poi nella riga dell'alimento inserito).
  const aggiungiAlimento = (indicePasto, alimentoDiretto) => {
    const alimento = alimentoDiretto
      || tuttiAlimenti.find((a) => a.nome.toLowerCase() === (ricerca[indicePasto] || '').trim().toLowerCase());
    const quantita = Math.max(0, parseFloat(String(grammi[indicePasto] || '100').replace(',', '.')) || 0);
    if (!alimento || quantita <= 0) return;
    const nuoviPasti = pasti.map((pasto, i) => i === indicePasto
      ? { ...pasto, alimenti: [...(pasto.alimenti || []), { ...alimento, grammi: quantita }] }
      : pasto);
    salvaGiorno(nuoviPasti);
    setRicerca({ ...ricerca, [indicePasto]: '' });
    setGrammi({ ...grammi, [indicePasto]: '' });
  };

  const scegliAlimento = (indicePasto, nome) => {
    if (!nome) return;
    const alimento = tuttiAlimenti.find((a) => a.nome.toLowerCase() === nome.toLowerCase());
    if (alimento) aggiungiAlimento(indicePasto, alimento);
  };

  const eliminaAlimento = (indicePasto, indiceAlimento) => {
    const nuoviPasti = pasti.map((pasto, i) => i === indicePasto
      ? { ...pasto, alimenti: (pasto.alimenti || []).filter((_, j) => j !== indiceAlimento) }
      : pasto);
    salvaGiorno(nuoviPasti);
  };

  const aggiornaGrammi = (indicePasto, indiceAlimento, valore) => {
    const nuoviPasti = pasti.map((pasto, i) => i === indicePasto
      ? {
          ...pasto,
          alimenti: (pasto.alimenti || []).map((alimento, j) => j === indiceAlimento
            ? { ...alimento, grammi: valore }
            : alimento),
        }
      : pasto);
    salvaGiorno(nuoviPasti, riga.nome || '', { unisciDuplicati: false });
  };

  const numero = (v) => Math.max(0, parseFloat(String(v).replace(',', '.')) || 0);
  const kcalNuovoAlimento = Math.round(numero(nuovoAlimento.c) * 4 + numero(nuovoAlimento.p) * 4 + numero(nuovoAlimento.g) * 9);

  // Unico percorso per alimento da web o codice a barre: salvato
  // nei personalizzati oppure temporaneo, poi aggiunto al pasto.
  const usaAlimentoEsterno = (indicePasto, alimento, salva) => {
    if (salva) {
      const errore = erroreNomeAlimentoCreato(alimento.nome, alimentiPersonalizzati);
      if (errore) return errore;
      if (onAlimentiPersonalizzati) onAlimentiPersonalizzati(aggiornaElencoAlimenti(alimentiPersonalizzati, alimento));
    } else setTemporanei(aggiornaElencoAlimenti(temporanei, alimento));
    aggiungiAlimento(indicePasto, alimento);
    return '';
  };

  const salvaAlimentoCreato = () => {
    const erroreNome = erroreNomeAlimentoCreato(nuovoAlimento.nome, alimentiPersonalizzati);
    if (erroreNome) { setErroreCreazione(erroreNome); return; }
    if (onAlimentiPersonalizzati) onAlimentiPersonalizzati(aggiornaElencoAlimenti(alimentiPersonalizzati, creaAlimentoPersonalizzato(nuovoAlimento)));
    setNuovoAlimento({ nome: '', c: '', p: '', g: '' });
    setErroreCreazione('');
  };

  const eliminaAlimentoCreato = (nome) => {
    if (onAlimentiPersonalizzati) onAlimentiPersonalizzati(alimentiPersonalizzati.filter((a) => a.nome !== nome));
  };

  const eliminaTuttiAlimentiCreati = () => setConfermaEliminaCreati(true);

  // TRASFERISCI GENERATORE: selezione alimenti e giornata con le
  // grammature della Calcolatrice diventano lo stato del Generatore
  // (chiave per cliente, stessa del Generatore), sovrascrivendo il
  // precedente. Snapshot e grammature esatti, alimenti fissati.
  // Esito sempre mostrato: successo o errore, mai in silenzio.
  const trasferisciAlGeneratore = () => {
    const { scelti, generati } = convertiPastiGeneratore(
      { riga: nomeRigaGiorno, target, pasti: pasti.map((pasto) => ({ pasto: pasto.nome, alimenti: pasto.alimenti || [] })) },
      risolviAlimento,
    );
    if (!generati.length) {
      setMessaggioTrasferimento({ tipo: 'errore', testo: 'Nessun alimento da trasferire: la giornata è vuota.' });
      return;
    }
    const noti = new Set([...ALIMENTI, ...alimentiPersonalizzati].map((a) => a.nome.toLowerCase()));
    const temporaneiGeneratore = [];
    generati.forEach((alimento) => {
      if (noti.has(alimento.nome.toLowerCase())) return;
      if (temporaneiGeneratore.some((t) => t.nome.toLowerCase() === alimento.nome.toLowerCase())) return;
      const { grammi: _grammi, id: _id, pasto: _pasto, fissato: _fissato, grammiFissati: _grammiFissati, ...snapshot } = alimento;
      temporaneiGeneratore.push(snapshot);
    });
    const generatiArricchiti = generati.map((a) => arricchisciAlimento(a));
    const righeGeneratore = (dati.kcal || []).filter((r) => r.nome || r.proteine || r.carboidrati || r.grassi);
    const indiceRiga = righeGeneratore.findIndex((r) => r.nome && r.nome === nomeRigaGiorno);
    const chiaveGeneratore = chiaveCondivisa
      ? `generatore-stato:cliente:${chiaveCondivisa}`
      : `generatore-stato:${window.location.pathname}`;
    const chiaveVecchia = `generatore-stato:${window.location.pathname}`;
    let personalizzato = { nome: '', c: '', p: '', g: '' };
    try {
      const precedente = JSON.parse(
        window.localStorage.getItem(chiaveGeneratore)
        || window.localStorage.getItem(chiaveVecchia)
        || 'null',
      );
      if (precedente?.personalizzato) personalizzato = { ...personalizzato, ...precedente.personalizzato };
      window.localStorage.setItem(
        chiaveGeneratore,
        JSON.stringify({
          rigaIdx: indiceRiga >= 0 ? indiceRiga : 0,
          scelti,
          risultato: { generati: generatiArricchiti, totali: calcolaTotaliAlimenti(generatiArricchiti) },
          temporanei: temporaneiGeneratore,
          personalizzato,
        }),
      );
      if (chiaveVecchia !== chiaveGeneratore) window.localStorage.removeItem(chiaveVecchia);
      // Verifica di rilettura: il successo si annuncia solo se lo
      // stato è davvero salvato sul dispositivo.
      const riletto = JSON.parse(window.localStorage.getItem(chiaveGeneratore) || 'null');
      if (!riletto?.risultato?.generati?.length) throw new Error('stato non salvato');
      setMessaggioTrasferimento({ tipo: 'successo', testo: 'Giornata trasferita nel Generatore: apri il Generatore alimentare per modificarla.' });
    } catch {
      setMessaggioTrasferimento({ tipo: 'errore', testo: 'Trasferimento non riuscito: spazio locale non disponibile. Riprova.' });
    }
  };

  // MOD su una giornata salvata: la carica in modifica nella
  // Calcolatrice, sovrascrivendo la giornata selezionata nel
  // diario. Snapshot esatti della giornata salvata (mai sostituiti
  // dai valori correnti del database), extra conservati col loro
  // nome.
  const apriInModifica = (giornata) => {
    const nuoviPasti = convertiPastiCalcolatrice(giornata, risolviAlimento)
      .map((pasto) => ({ nome: pasto.nome, alimenti: pasto.alimenti.map((a) => arricchisciAlimento(a)) }));
    // Riga macro collegata (non il titolo rinominato).
    const rigaSalvata = righe.some((r) => r.nome && r.nome === giornata.riga) ? giornata.riga : (riga.nome || '');
    salvaGiorno(nuoviPasti, rigaSalvata);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const dataCorrente = dataDaIso(dataSelezionata);
  // Striscia giorni a scalare: bordeaux fisso al centro sopra i quadratini
  // bianchi, i giorni scorrono sotto ingrandendosi verso il centro.
  const settimana = Array.from({ length: 9 }, (_, i) => aggiungiGiorni(dataCorrente, i - 4));
  const scorrimentoGiorni = useRef({ x: null, larghezza: 0, mosso: false });
  const vaiAGiorno = (giorni) => {
    if (!giorni) { setAnimazioneGiorni(true); setScostamentoGiorni(0); return; }
    setAnimazioneGiorni(true);
    setScostamentoGiorni(giorni);
    window.setTimeout(() => {
      setAnimazioneGiorni(false);
      setScostamentoGiorni(0);
      setDataSelezionata(isoData(aggiungiGiorni(dataCorrente, giorni)));
    }, 230);
  };
  const iniziaScorrimentoGiorni = (e) => {
    scorrimentoGiorni.current = { x: e.clientX, larghezza: e.currentTarget.getBoundingClientRect().width, mosso: false };
    setAnimazioneGiorni(false);
  };
  const muoviScorrimentoGiorni = (e) => {
    const { x, larghezza } = scorrimentoGiorni.current;
    if (x == null || !larghezza) return;
    const delta = e.clientX - x;
    if (Math.abs(delta) > 6) scorrimentoGiorni.current.mosso = true;
    setScostamentoGiorni(-delta / (larghezza / 7));
  };
  const fineScorrimentoGiorni = () => {
    if (scorrimentoGiorni.current.x == null) return;
    scorrimentoGiorni.current.x = null;
    vaiAGiorno(Math.round(scostamentoGiorni));
  };
  const meseAnno = dataCorrente.toLocaleDateString('it-IT', { month: 'long', year: 'numeric' });
  // Ordinata una volta sola: le option delle select esistono nel
  // DOM solo a tendina pasto aperta (Tendina leggera).
  const alimentiOrdinati = useMemo(
    () => [...tuttiAlimenti].sort((a, b) => a.nome.localeCompare(b.nome, 'it')),
    [tuttiAlimenti],
  );

  const apriCalendario = () => {
    setMeseCalendario(dataSelezionata);
    setDataCalendario(dataSelezionata);
    setRicercaData('');
    setErroreData('');
    setCalendarioAperto(true);
  };

  const cercaData = () => {
    const testo = ricercaData.trim();
    // Solo date esistenti (31-02 e 29-02 non bisestile escluse,
    // mai slittamento a marzo): fonte unica lib/date-orari.js.
    let iso = '';
    let m = testo.match(/^(\d{1,2})[-\/.](\d{1,2})[-\/.](\d{4})$/);
    if (m) iso = `${m[3]}-${m[2].padStart(2, '0')}-${m[1].padStart(2, '0')}`;
    else {
      m = testo.match(/^(\d{4})-(\d{1,2})-(\d{1,2})$/);
      if (m) iso = `${m[1]}-${m[2].padStart(2, '0')}-${m[3].padStart(2, '0')}`;
    }
    if (!dataIsoValida(iso)) {
      setErroreData('Data non valida: usa GG-MM-AAAA.');
      return;
    }
    setErroreData('');
    setDataCalendario(iso);
    setMeseCalendario(iso);
  };

  const cambiaMeseCalendario = (delta) => {
    setSlideMeseCalendario(delta);
    const base = dataDaIso(meseCalendario);
    setMeseCalendario(isoData(new Date(base.getFullYear(), base.getMonth() + delta, 1)));
  };

  // Calendario grande: slide col dito per passare da un mese
  // all'altro (sinistra = mese successivo, destra = precedente).
  // Lo scorrimento verticale resta libero (touchAction pan-y) e
  // dopo uno slide il click sulla data sotto il dito viene
  // ignorato, così non si apre una giornata per sbaglio.
  const gestoCalendario = useRef({ x: null, y: null, mosso: false, verticale: false });
  const bloccaClickCalendario = useRef(0);
  const iniziaSlideCalendario = (e) => {
    gestoCalendario.current = { x: e.clientX, y: e.clientY, mosso: false, verticale: false };
    setAnimazioneCalendario(false);
  };
  const muoviSlideCalendario = (e) => {
    const gesto = gestoCalendario.current;
    if (gesto.x == null || gesto.verticale) return;
    const dx = e.clientX - gesto.x;
    const dy = e.clientY - gesto.y;
    if (!gesto.mosso && Math.abs(dy) > 12 && Math.abs(dy) > Math.abs(dx)) {
      gesto.verticale = true;
      setScostamentoCalendario(0);
      return;
    }
    if (Math.abs(dx) > 8) gesto.mosso = true;
    if (gesto.mosso) setScostamentoCalendario(Math.max(-120, Math.min(120, dx * 0.55)));
  };
  const fineSlideCalendario = (e) => {
    const gesto = gestoCalendario.current;
    if (gesto.x == null) return;
    const dx = e.clientX - gesto.x;
    const eraSlide = gesto.mosso && !gesto.verticale;
    gestoCalendario.current = { x: null, y: null, mosso: false, verticale: false };
    setAnimazioneCalendario(true);
    setScostamentoCalendario(0);
    if (!eraSlide) return;
    bloccaClickCalendario.current = Date.now() + 400;
    if (dx <= -55) cambiaMeseCalendario(1);
    else if (dx >= 55) cambiaMeseCalendario(-1);
  };
  const annullaSlideCalendario = () => {
    gestoCalendario.current = { x: null, y: null, mosso: false, verticale: false };
    setAnimazioneCalendario(true);
    setScostamentoCalendario(0);
  };
  // Click su una data: apre subito quella giornata, senza tasto
  // intermedio "Apri giornata".
  const apriDataCalendario = (iso) => {
    if (Date.now() < bloccaClickCalendario.current) return;
    setDataCalendario(iso);
    setDataSelezionata(iso);
    setCalendarioAperto(false);
  };

  const meseCalendarioData = dataDaIso(meseCalendario);
  const primoDelMese = new Date(meseCalendarioData.getFullYear(), meseCalendarioData.getMonth(), 1);
  const offsetCalendario = (primoDelMese.getDay() + 6) % 7;
  // Giorni reali del mese: 29 febbraio solo anni bisestili.
  const giorniNelMese = giorniRealiNelMese(meseCalendarioData.getFullYear(), meseCalendarioData.getMonth() + 1);
  const celleCalendario = Array.from(
    { length: Math.ceil((offsetCalendario + giorniNelMese) / 7) * 7 },
    (_, i) => aggiungiGiorni(primoDelMese, i - offsetCalendario),
  );
  const totaleDataCalendario = calcolaTotaliAlimenti((diario[dataCalendario]?.pasti || []).flatMap((pasto) => pasto.alimenti || []));
  const meseCalendarioTesto = meseCalendarioData.toLocaleDateString('it-IT', { month: 'long', year: 'numeric' });


  return (
    <div>
      <SezioneAlimentazione titolo="CALCOLATRICE MACRO">
          <div style={{ display: 'flex', alignItems: 'center', gap: 6, marginBottom: 6 }}>
            <FrecciaNavigazione direzione="precedente" ariaLabel="Settimana precedente" onClick={() => setDataSelezionata(isoData(aggiungiGiorni(dataCorrente, -7)))} />
            <button type="button" onClick={apriCalendario} aria-expanded={calendarioAperto} aria-label="Apri calendario completo" style={{ flex: 1, textAlign: 'center', fontWeight: 700, fontSize: 12.5, color: BORDEAUX, textTransform: 'capitalize', background: 'none', border: 'none', cursor: 'pointer', padding: 2 }}>{meseAnno} ▾</button>
            <FrecciaNavigazione direzione="successivo" ariaLabel="Settimana successiva" onClick={() => setDataSelezionata(isoData(aggiungiGiorni(dataCorrente, 7)))} />
          </div>
          <div
            onPointerDown={iniziaScorrimentoGiorni}
            onPointerMove={muoviScorrimentoGiorni}
            onPointerUp={fineScorrimentoGiorni}
            onPointerCancel={fineScorrimentoGiorni}
            style={{ position: 'relative', height: 54, overflow: 'hidden', touchAction: 'pan-y', userSelect: 'none' }}
          >
            {settimana.map((data, i) => {
              const iso = isoData(data);
              const posizione = i - 4 - scostamentoGiorni;
              const distanza = Math.min(1, Math.abs(posizione));
              const scala = 1.18 - 0.28 * distanza;
              const sinistra = `calc(50% + ${posizione * (100 / 7)}%)`;
              const transizione = animazioneGiorni ? 'left .23s ease, transform .23s ease, color .23s ease' : 'none';
              return (
                <div key={`bianco-${iso}`} style={{ position: 'absolute', top: '50%', left: sinistra, width: '13%', height: 46, transform: `translate(-50%, -50%) scale(${1.08 - 0.14 * distanza})`, transition: transizione, background: '#fff', border: iso === oggi ? `2px solid ${BORDEAUX}` : `1px solid ${BORDO}`, borderRadius: 7, zIndex: 1 }} />
              );
            })}
            <div style={{ position: 'absolute', top: '50%', left: '50%', width: '14.5%', height: 52, transform: 'translate(-50%, -50%)', background: GRADIENTE, borderRadius: 8, zIndex: 2, pointerEvents: 'none' }} />
            {settimana.map((data, i) => {
              const iso = isoData(data);
              const posizione = i - 4 - scostamentoGiorni;
              const distanza = Math.min(1, Math.abs(posizione));
              const scala = 1.18 - 0.28 * distanza;
              const sinistra = `calc(50% + ${posizione * (100 / 7)}%)`;
              const transizione = animazioneGiorni ? 'left .23s ease, transform .23s ease, color .23s ease' : 'none';
              return (
                <button
                  key={iso}
                  type="button"
                  onClick={() => { if (!scorrimentoGiorni.current.mosso) vaiAGiorno(i - 4); }}
                  style={{ position: 'absolute', top: '50%', left: sinistra, width: '13%', height: 46, transform: `translate(-50%, -50%) scale(${scala})`, transition: transizione, background: 'transparent', border: 'none', color: Math.abs(posizione) < 0.55 ? '#fff' : '#000', cursor: 'pointer', zIndex: 3, padding: 0, fontWeight: Math.abs(posizione) < 0.5 ? 800 : 400 }}
                >
                  <span style={{ display: 'block', fontSize: 9.5 }}>{GIORNI[(data.getDay() + 6) % 7]}</span>
                  <span style={{ display: 'block', fontSize: 13, fontWeight: 700 }}>{data.getDate()}</span>
                </button>
              );
            })}
          </div>

          <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 8, margin: '13px 0 6px' }}>
            <div style={{ fontWeight: 700, fontSize: 13 }}>MACRO DA SEGUIRE</div>
            <button
              type="button"
              disabled={dataSelezionata === oggi}
              onClick={() => { setDataSelezionata(oggi); setMeseCalendario(oggi); setDataCalendario(oggi); }}
              style={{
                background: dataSelezionata === oggi ? '#fff' : GRADIENTE,
                border: dataSelezionata === oggi ? `1px solid ${GRIGIO_MEDIO}` : '1px solid transparent',
                borderRadius: 6,
                color: dataSelezionata === oggi ? GRIGIO_MEDIO : '#fff',
                WebkitTextFillColor: dataSelezionata === oggi ? GRIGIO_MEDIO : '#fff',
                opacity: 1,
                fontWeight: 700,
                fontSize: 10.5,
                lineHeight: 1,
                padding: '5px 8px',
                cursor: dataSelezionata === oggi ? 'default' : 'pointer',
                whiteSpace: 'nowrap',
              }}
            >
              Torna ad oggi
            </button>
          </div>
          {righe.length ? (
            <div style={{ display: 'flex', flexDirection: 'column', gap: 5 }}>
              {righe.map((r, i) => (
                <RigaMacro
                  key={i}
                  nome={righe.length === 1 && (!r.nome || r.nome.trim().toLowerCase() === 'riga') ? '•' : (r.nome || 'Riga')}
                  valori={{
                    kcal: kcalDaMacro(r.proteine, r.carboidrati, r.grassi) || r.target || '—',
                    c: r.carboidrati || '—',
                    p: r.proteine || '—',
                    g: r.grassi || '—',
                  }}
                  selezionata={i === rigaIdx}
                  onClick={() => selezionaRiga(i)}
                />
              ))}
            </div>
          ) : (
            <div style={{ fontSize: 12.5, color: GRIGIO_SCURO }}>Nessuna riga macro nella scheda: chiedi al coach di inserirla.</div>
          )}
      </SezioneAlimentazione>

      <BoxTotali
        style={{
          position: 'sticky',
          top: 50,
          zIndex: 4,
          marginBottom: 8,
        }}
      >
        <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
          <strong style={{ color: BORDEAUX, fontSize: 12.5, whiteSpace: 'nowrap' }}>TOTALE GIORNATA</strong>
          <button type="button" onClick={() => setReportAperto(true)} aria-expanded={reportAperto} style={{ flex: '0 0 auto', width: 'auto', background: 'transparent', color: BORDEAUX, border: `1px solid ${BORDEAUX}`, borderRadius: 6, padding: '2px 8px', fontWeight: 700, fontSize: 10.5, lineHeight: 1, cursor: 'pointer' }}>REPORT</button>
          <span style={{ marginLeft: 'auto', color: '#000', fontSize: 10.5, fontWeight: 400, whiteSpace: 'nowrap' }}>
            <strong>Na</strong>: {fmtValore(totaleGiornata.sodioMg, 0)}mg - <strong>K</strong>: {fmtValore(totaleGiornata.potassioMg, 0)}mg
          </span>
        </div>
        {righe.length > 0 && (
          <>
            <div style={{ display: 'grid', gap: 4, marginTop: 6 }}>
              <BarraTarget etichetta="KCAL" valore={totaleGiornata.kcal} target={target.kcal} />
              <BarraTarget etichetta="CARBOIDRATI" valore={totaleGiornata.c} target={target.c} />
              <BarraTarget etichetta="PROTEINE" valore={totaleGiornata.p} target={target.p} />
              <BarraTarget etichetta="GRASSI" valore={totaleGiornata.g} target={target.g} />
            </div>
          </>
        )}
      </BoxTotali>

      {pasti.map((pasto, indicePasto) => {
        const aperto = !!aperti[indicePasto];
        const totalePasto = calcolaTotaliAlimenti(pasto.alimenti || []);
        const testoRicerca = (ricerca[indicePasto] || '').trim();
        const suggerimenti = testoRicerca
          ? cercaAlimenti(testoRicerca, tuttiAlimenti, 8)
          : [];
        return (
          <div key={`${pasto.nome}-${indicePasto}`} style={{ ...stileContornoPasto, marginBottom: 8 }}>
            <IntestazionePasto
              titolo={pasto.nome}
              aperto={aperto}
              onToggle={() => setAperti({ ...aperti, [indicePasto]: !aperto })}
              style={{ marginBottom: aperto ? 4 : 0 }}
              totale={!aperto ? <span style={{ color: '#000', fontSize: 10.5, whiteSpace: 'nowrap' }}><ValoriKCPG valori={totalePasto} /></span> : null}
              azioneExtra={eSpuntinoExtra(pasto.nome) ? (
                <TastoX aria-label={`Elimina ${pasto.nome.toLowerCase()}`} onClick={() => eliminaPasto(indicePasto)} />
              ) : null}
            />
            <Tendina aperto={aperto}>
              <div style={{ padding: '2px 2px 0' }}>
                {(pasto.alimenti || []).map((alimento, indiceAlimento) => (
                  <RigaAlimento
                    key={alimento.id || indiceAlimento}
                    nome={alimento.nome}
                    creato={nomiCreati.has(alimento.nome.toLowerCase())}
                    valori={testoValori(calcolaTotaliAlimenti([alimento]))}
                    onElimina={() => eliminaAlimento(indicePasto, indiceAlimento)}
                    grammi={(
                      <span style={{ display: 'inline-flex', alignItems: 'center', gap: 2, flexShrink: 0 }}>
                        <CampoGrammi
                          value={alimento.grammi}
                          onFocus={selezionaGrammatura}
                          onClick={selezionaGrammatura}
                          onChange={(e) => aggiornaGrammi(indicePasto, indiceAlimento, pulisciNumeroNonNegativo(e.target.value))}
                          inputMode="decimal"
                          aria-label={`Grammi ${alimento.nome}`}
                          style={{ flex: '0 0 44px' }}
                        />
                        <span style={{ fontSize: 11 }}>g</span>
                      </span>
                    )}
                  />
                ))}

                <div style={{ display: 'flex', gap: 5, marginTop: (pasto.alimenti || []).length ? 7 : 0 }}>
                  <select
                    value=""
                    onChange={(e) => scegliAlimento(indicePasto, e.target.value)}
                    style={{ ...stileCampo, padding: '2px 4px', width: 36, flex: '0 0 36px', fontWeight: 800, textAlign: 'center' }}
                    aria-label={`Aggiungi alimento ${pasto.nome}`}
                  >
                    <option value="">+</option>
                    {alimentiOrdinati.map((a) => (
                      <option key={a.nome} value={a.nome}>{a.nome} — K{a.kcal} C{a.c} P{a.p} G{a.g}</option>
                    ))}
                  </select>
                  <div style={{ position: 'relative', flex: 1, minWidth: 0 }}>
                    <CampoAlimentazione
                      placeholder="Cerca alimento…"
                      value={ricerca[indicePasto] || ''}
                      onFocus={selezionaGrammatura}
                      onClick={selezionaGrammatura}
                      onChange={(e) => setRicerca({ ...ricerca, [indicePasto]: e.target.value })}
                      style={{ width: '100%', minWidth: 0, paddingRight: 42, fontWeight: 700 }}
                      aria-label={`Cerca alimento ${pasto.nome}`}
                    />
                    <IconaCodiceABarre label={`Codice a barre ${pasto.nome}`} ariaExpanded={!!codiceAperto[indicePasto]} onClick={() => setCodiceAperto(codiceAperto[indicePasto] ? {} : { [indicePasto]: true })} />
                  </div>
                  <CampoAlimentazione
                    placeholder="g"
                    inputMode="decimal"
                    value={grammi[indicePasto] || ''}
                    onFocus={selezionaGrammatura}
                    onClick={selezionaGrammatura}
                    onChange={(e) => setGrammi({ ...grammi, [indicePasto]: pulisciNumeroNonNegativo(e.target.value) })}
                    style={{ fontSize: 11, height: 20, alignSelf: 'center', lineHeight: 1, padding: '0 2px', width: 40, flex: '0 0 40px', textAlign: 'center', fontWeight: 700 }}
                    aria-label={`Grammi ${pasto.nome}`}
                  />
                </div>

                <CodiceABarre aperto={!!codiceAperto[indicePasto]} setAperto={(v) => setCodiceAperto({ ...codiceAperto, [indicePasto]: v })} onUsa={(alimento, salva) => usaAlimentoEsterno(indicePasto, alimento, salva)} />
                {testoRicerca && (
                  <div style={{ display: 'flex', flexDirection: 'column', gap: 4, marginTop: 5 }}>
                    {suggerimenti.map(({ alimento: a, motivo }) => (
                      <SuggerimentoAlimento
                        key={a.nome}
                        nome={a.nome}
                        motivo={motivo}
                        valori={`K${a.kcal} C${a.c} P${a.p} G${a.g}`}
                        onClick={() => scegliAlimento(indicePasto, a.nome)}
                      />
                    ))}
                    <CercaSulWeb ricerca={testoRicerca} onUsa={(alimento, salva) => usaAlimentoEsterno(indicePasto, alimento, salva)} />
                  </div>
                )}

                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 8, borderTop: `1px solid ${BORDO}`, marginTop: 8, paddingTop: 6 }}>
                  <strong style={{ color: BORDEAUX, fontSize: 12.5 }}>Totale pasto</strong>
                  <span style={{ color: '#000', fontSize: 13, whiteSpace: 'nowrap' }}><ValoriKCPG valori={totalePasto} /></span>
                </div>
              </div>
            </Tendina>
          </div>
        );
      })}

      <div style={{ display: 'flex', gap: 8 }}>
        <button type="button" onClick={aggiungiPasto} style={stileBtnAggiungi}>
          + Aggiungi pasto
        </button>
        <button
          type="button"
          onClick={() => { setErroreCreazione(''); setCreaAperto(true); }}
          aria-expanded={creaAperto}
          style={stileBtnAggiungi}
        >
          + Crea alimento
        </button>
      </div>

      <div style={{ display: 'flex', gap: 8, marginTop: 8 }}>
        {onSalvaGiornata && <BtnAzione data-bounce="1" onClick={() => onSalvaGiornata(giornataCorrente())} style={{ flex: 1, minWidth: 0 }}>SALVA IN GIORNATE</BtnAzione>}
        {onSalvaDiario && <BtnAzione variante="secondario" data-bounce="1" className="btn secondario" style={{ flex: 1 }} onClick={() => setModoDiarioCorrente('DATA')}>SALVA DIARIO<br />SU DATA</BtnAzione>}
        <BtnAzione variante="trasparente" data-bounce="1" onClick={() => setConfermaTrasferimento(true)} style={{ flex: 1, minWidth: 0 }}>TRASFERISCI<br />GENERATORE</BtnAzione>
      </div>
      {messaggioTrasferimento && (
        <div
          role={messaggioTrasferimento.tipo === 'errore' ? 'alert' : 'status'}
          style={{ marginTop: 8, fontSize: 12.5, fontWeight: 700, textAlign: 'center', color: messaggioTrasferimento.tipo === 'errore' ? BORDEAUX : GRIGIO_SCURO }}
        >
          {messaggioTrasferimento.testo}
        </div>
      )}
      <GiornateSalvate
        giornate={dati.giornateAlimentari || []}
        risolviAlimento={risolviAlimento}
        onModifica={apriInModifica}
        onElimina={onEliminaGiornata}
        onRinomina={onRinominaGiornata}
        onSalvaDiario={onSalvaDiario}
        style={{ marginTop: 8 }}
      />
      {modoDiarioCorrente && (
        <PopupSalvaDiario
          giornata={giornataCorrente()}
          modoIniziale={modoDiarioCorrente}
          onChiudi={() => setModoDiarioCorrente(null)}
          onSalvaDiario={onSalvaDiario}
        />
      )}

      {confermaTrasferimento && (
        <ConfermaCentrale
          titolo="Trasferire nel Generatore?"
          sottotitolo="Le selezioni presenti nel generatore verranno sovrascritte."
          onAnnulla={() => setConfermaTrasferimento(false)}
          onConferma={() => { setConfermaTrasferimento(false); trasferisciAlGeneratore(); }}
        />
      )}
      {confermaEliminaCreati && (
        <ConfermaCentrale
          titolo="Eliminare tutti gli alimenti creati?"
          sottotitolo="Gli alimenti creati verranno rimossi dalla scheda."
          onAnnulla={() => setConfermaEliminaCreati(false)}
          onConferma={() => { setConfermaEliminaCreati(false); if (onAlimentiPersonalizzati) onAlimentiPersonalizzati([]); }}
        />
      )}

      {calendarioAperto && (
        <CalendarioCliente
          ariaLabel="Calendario"
          titolo="CALENDARIO"
          meseTesto={meseCalendarioTesto}
          larghezzaMax={520}
          onMesePrecedente={() => cambiaMeseCalendario(-1)}
          onMeseSuccessivo={() => cambiaMeseCalendario(1)}
          onChiudiX={() => setCalendarioAperto(false)}
          onSfondoClick={(e) => { if (e.target === e.currentTarget) setCalendarioAperto(false); }}
          gestoriSwipe={{
            'data-no-pull-refresh': true,
            onPointerDown: iniziaSlideCalendario,
            onPointerMove: muoviSlideCalendario,
            onPointerUp: fineSlideCalendario,
            onPointerCancel: annullaSlideCalendario,
          }}
          stileSlide={{ transform: `translateX(${scostamentoCalendario}px)`, transition: animazioneCalendario ? 'transform .22s ease' : 'none' }}
          classeSlide={slideMeseCalendario > 0 ? 'slide-mese-avanti' : slideMeseCalendario < 0 ? 'slide-mese-indietro' : undefined}
          chiaveMese={meseCalendario}
          celle={celleCalendario.map((data) => {
            const iso = isoData(data);
            return {
              chiave: iso,
              giorno: data.getDate(),
              selezionata: iso === dataCalendario,
              oggi: iso === oggi,
              altroMese: data.getMonth() !== meseCalendarioData.getMonth(),
              compilata: (diario[iso]?.pasti || []).some((pasto) => (pasto.alimenti || []).length > 0),
              onClick: () => apriDataCalendario(iso),
            };
          })}
          testoChiusura="Chiudi"
          onChiusura={() => setCalendarioAperto(false)}
          childrenPrima={(
            <div style={{ textAlign: 'left' }}>
              <div style={{ display: 'flex', gap: 5 }}>
                <CampoAlimentazione
                  placeholder="Cerca data: GG-MM-AAAA"
                  value={ricercaData}
                  onChange={(e) => setRicercaData(e.target.value)}
                  onKeyDown={(e) => { if (e.key === 'Enter') cercaData(); }}
                  inputMode="numeric"
                  style={{ flex: 1, minWidth: 0, fontSize: 16 }}
                  aria-label="Cerca data"
                />
                <BtnAzione onClick={cercaData} style={{ height: 31, padding: '2px 18px', fontWeight: 800 }}>Vai</BtnAzione>
              </div>
              {erroreData && <div style={{ color: BORDEAUX, fontSize: 12, marginTop: 5 }}>{erroreData}</div>}
            </div>
          )}
          childrenDopo={(
            <div style={{ textAlign: 'left' }}>
              <div style={{ display: 'flex', alignItems: 'center', gap: 6, color: GRIGIO_SCURO, fontSize: 12, marginTop: 10 }}>
                <span style={{ width: 7, height: 7, borderRadius: '50%', background: GRADIENTE, display: 'inline-block' }} />
                Giornata compilata
              </div>
              <BoxTotali style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 8, padding: '3px 9px', minHeight: 31, boxSizing: 'border-box', marginTop: 10 }}>
                <strong style={{ color: BORDEAUX, fontSize: 13 }}>{formattaData(dataCalendario)}</strong>
                <span style={{ color: '#000', fontSize: 13, whiteSpace: 'nowrap' }}><ValoriKCPG valori={totaleDataCalendario} /></span>
              </BoxTotali>
            </div>
          )}
        />
      )}

      {reportAperto && (
        <OverlayPagina
          ariaLabel="Report generale"
          onIndietro={() => setReportAperto(false)}
          clienteNome={dati.clienteNome}
          dataScheda={dati.dataScheda}
        >
          <ReportGenerale dati={dati} dataIso={dataSelezionata} />
        </OverlayPagina>
      )}

      {creaAperto && (
        <OverlayPagina
          ariaLabel="Crea alimento"
          onIndietro={() => setCreaAperto(false)}
          clienteNome={dati.clienteNome}
          dataScheda={dati.dataScheda}
        >
          <SezioneAlimentazione titolo="CREA ALIMENTO">
                <div style={{ fontWeight: 700, fontSize: 13, color: BORDEAUX, marginBottom: 5 }}>Nome alimento</div>
                <CampoAlimentazione placeholder="Es. Skyr bianco" value={nuovoAlimento.nome} onChange={(e) => { setNuovoAlimento({ ...nuovoAlimento, nome: e.target.value }); setErroreCreazione(''); }} style={{ width: '100%' }} aria-label="Nome alimento" />
                <div style={{ fontWeight: 700, fontSize: 13, color: BORDEAUX, margin: '14px 0 5px' }}>Valori da aggiungere</div>
                <div style={{ display: 'flex', gap: 5 }}>
                  <div style={{ flex: '0 0 72px', display: 'flex', alignItems: 'center', justifyContent: 'center', textAlign: 'center', background: GRIGIO_FONDO, border: `2px solid ${BORDO_PASTO}`, borderRadius: 6, padding: '2px 4px', fontWeight: 800, color: '#000', fontSize: 13, lineHeight: 1, height: 31, boxSizing: 'border-box' }}>100g</div>
                  {['c', 'p', 'g'].map((k) => (
                    <CampoAlimentazione key={k} placeholder={k.toUpperCase()} inputMode="decimal" value={nuovoAlimento[k]} onChange={(e) => setNuovoAlimento({ ...nuovoAlimento, [k]: pulisciNumeroNonNegativo(e.target.value) })} style={{ flex: 1, minWidth: 0, textAlign: 'center' }} aria-label={k.toUpperCase()} />
                  ))}
                </div>
                <div style={{ fontSize: 12, color: GRIGIO_SCURO, marginTop: 5 }}>Carboidrati, proteine e grassi per 100g</div>
                <BoxTotali style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 8, padding: '3px 9px', minHeight: 31, boxSizing: 'border-box', marginTop: 10 }}>
                  <span style={{ fontSize: 12.5, color: '#000' }}>Kcal calcolate in automatico</span>
                  <strong style={{ color: '#000', fontSize: 13 }}>K{kcalNuovoAlimento || '—'}</strong>
                </BoxTotali>
                {erroreCreazione && <div style={{ color: BORDEAUX, fontSize: 12, marginTop: 6 }}>{erroreCreazione}</div>}
                <BtnAzione onClick={salvaAlimentoCreato} style={{ width: '100%', marginTop: 12 }}>Salva alimento</BtnAzione>
                <div style={{ textAlign: 'center', fontSize: 12, color: GRIGIO_SCURO, marginTop: 8 }}>Resta salvato in tutte le programmazioni</div>
                <div style={{ fontWeight: 700, fontSize: 13, margin: '16px 0 6px' }}>ALIMENTI CREATI</div>
                {alimentiPersonalizzati.length ? (
                  <>
                    <div style={{ display: 'flex', flexDirection: 'column', gap: 5 }}>
                      {[...alimentiPersonalizzati].sort((a, b) => a.nome.localeCompare(b.nome, 'it')).map((a) => (
                        <div key={a.nome} style={{ display: 'flex', alignItems: 'center', gap: 6, background: GRADIENTE, border: `1px solid ${BORDO}`, borderRadius: 6, padding: '6px 9px', fontSize: 13 }}>
                          <span style={{ flex: 1, minWidth: 0, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap', color: '#fff' }}>{a.nome}</span>
                          <BadgeCreato />
                          <span style={{ fontSize: 9, color: '#e8d6d6', whiteSpace: 'nowrap' }}>K{a.kcal} C{a.c} P{a.p} G{a.g}</span>
                          <TastoX suBordeaux aria-label={`Elimina ${a.nome}`} onClick={() => eliminaAlimentoCreato(a.nome)} />
                        </div>
                      ))}
                    </div>
                    <BtnAzione variante="secondario" onClick={eliminaTuttiAlimentiCreati} style={{ width: '100%', border: `2px solid ${BORDEAUX}`, marginTop: 8 }}>Elimina tutti gli alimenti creati</BtnAzione>
                  </>
                ) : (
                  <div style={{ fontSize: 12.5, color: GRIGIO_SCURO }}>Nessun alimento creato.</div>
                )}
          </SezioneAlimentazione>
        </OverlayPagina>
      )}
    </div>
  );
}
