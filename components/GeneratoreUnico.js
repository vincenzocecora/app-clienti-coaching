'use client';

import { useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react';
import { flushSync } from 'react-dom';
import { formattaData, kcalDaMacro } from '../lib/scheda';
import { RITARDO_AUTOSAVE_MS } from '../lib/salvataggio-automatico';
import { generaGiornata, grammiInModifica } from '../lib/generatore-giornata';
import { MOVIMENTO_RITORNO_MS } from '../lib/movimenti';
import { creaNavigatoreStrisciaGiorni } from '../lib/striscia-giorni';
import Tendina from './Tendina';
import {
  aggiornaElencoAlimenti,
  cercaAlimenti,
  creaAlimentoPersonalizzato,
  NOMI_ALIMENTI_BASE,
  risolutoreAlimenti,
  selezionaGrammatura,
  unisciDatabaseAlimenti,
} from '../lib/alimenti';
import CercaSulWeb from './CercaSulWeb';
import PopupAggiungiAlimento from './PopupAggiungiAlimento';
import TastoAggiungi, { stileTastoAggiungiPiu } from './TastoAggiungi';
import CampoRicerca from './CampoRicerca';
import StatoVuoto from './StatoVuoto';
import { erroreNomeAlimentoCreato } from '../lib/alimenti-personalizzati';
import { targetMacroCompleto, validaAlimento } from '../lib/regole-alimenti';
import { formattaIntero, formattaValoreOMancante, numeroNonNegativo, primoValorePresente, pulisciNumeroNonNegativo, testoCampoNumero, testoValoriAlimento } from '../lib/numeri-non-negativi';
import { GIORNI_SETTIMANA_BREVI as GIORNI, dataIsoValida, formattaMeseAnno, giorniNelMese as giorniRealiNelMese } from '../lib/date-orari';
import CodiceABarre, { IconaCodiceABarre } from './CodiceABarre';
import { arricchisciAlimento, calcolaReport, formattaValoreNutriente as fmtValore } from '../lib/nutrienti';
import ReportGenerale from './ReportGenerale';
import { eSpuntinoExtra, nomeSpuntinoExtra, righeMacroSnapshot, snapshotTargetMacro, snapshotTargetValido } from '../lib/diario-condiviso';
import GiornateSalvate, { PopupSalvaDiario } from './GiornateSalvate';
import { ConfermaEliminaCentrale, ConfermaEliminaRiga } from './ConfermaEliminazione';
import { useBloccoScrollPopupCentrale } from '../lib/blocco-scroll-popup-centrale';
import {
  applicaAdAlimento,
  calcolaTotaliAlimenti,
  convertiPastiDiario,
  normalizzaGiornataSalvata,
  normalizzaPastiDiario,
  formattaScartoPreciso,
  idStabileAlimento,
} from '../lib/giornate-salvate';
import {
  BORDO,
  BORDO_PASTO,
  BORDEAUX,
  BoxTotali,
  BtnAzione,
  CalendarioCliente,
  CampoAlimentazione,
  CampoGrammi,
  FrecciaNavigazione,
  stileFondoAlimento,
  GRADIENTE_BORDEAUX as GRADIENTE,
  GRADIENTE_ARGENTO,
  GRIGIO_FONDO,
  GRIGIO_MEDIO,
  GRIGIO_SCURO,
  IntestazionePasto,
  OverlayPagina,
  RigaAlimento,
  RigaMacro,
  SezioneAlimentazione,
  SuggerimentoAlimento,
  ValoriKCPG,
} from './alimentazione-ui';
import { BadgeEtichetta } from './Badge';
import TastoX from './TastoX';
import NomeDataProgrammazione from './NomeDataProgrammazione';

const useEffettoLayout = typeof window !== 'undefined' ? useLayoutEffect : useEffect;
const PASTI_BASE = ['COLAZIONE', 'PRANZO', 'CENA', 'SPUNTINO'];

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
  return `K${formattaIntero(valori.kcal)}  C${formattaIntero(valori.c)}  P${formattaIntero(valori.p)}  G${formattaIntero(valori.g)}`;
}

// TOTALE GIORNATA variante 2 bordeaux: quattro colonne KCAL/C/P/G
// con valore grande e mini-barra sottile. KCAL resta la più grande;
// C, P e G sono leggermente più piccoli e separati da una barretta
// verticale grigio medio di sistema (#888). Oltre il limite: pillola
// bianca con l'eccesso a destra dell'etichetta (mai sotto), barra
// piena e numero scontornato spesso (2px) di grigio medio (#888).
// Righe a altezza fissa uguale per tutte le colonne (etichetta 18,
// valore 22, "su target" 13): numerini leggermente più in alto e
// le quattro barre di riempimento allineate sulla stessa linea.
function ColonnaTarget({ etichetta, valore, target, principale = false }) {
  const percentuale = target > 0 ? Math.min(100, Math.max(0, (valore / target) * 100)) : 0;
  const eccesso = target > 0 ? valore - target : 0;
  const oltre = eccesso > 0.5;
  return (
    <div style={{ position: 'relative', display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 0, minWidth: 0 }}>
      {!principale && <span aria-hidden="true" style={{ position: 'absolute', left: -4, top: 0, bottom: 0, width: 1, background: '#888' }} />}
      <span style={{ height: 18, display: 'flex', alignItems: 'center', justifyContent: 'center', gap: 4, maxWidth: '100%' }}>
        <strong style={{ fontSize: principale ? 11 : 15, lineHeight: 1.2, color: BORDEAUX, whiteSpace: 'nowrap', letterSpacing: 0.2 }}>{etichetta}</strong>
        {oltre && (
          <span style={{ background: GRADIENTE, color: '#fff', borderRadius: 999, padding: '1px 5px', fontSize: principale ? 9 : 8.5, fontWeight: 800, lineHeight: 1.2, whiteSpace: 'nowrap' }}>+{Math.round(eccesso)}</span>
        )}
      </span>
      <span
        style={{
          fontSize: principale ? 22 : 20,
          fontWeight: 800,
          lineHeight: 1,
          height: 22,
          display: 'flex',
          alignItems: 'center',
          color: BORDEAUX,
          textShadow: oltre ? '-2px 0 0 #888, 2px 0 0 #888, 0 -2px 0 #888, 0 2px 0 #888, -2px -2px 0 #888, 2px -2px 0 #888, -2px 2px 0 #888, 2px 2px 0 #888, -1px 0 0 #888, 1px 0 0 #888, 0 -1px 0 #888, 0 1px 0 #888, -1px -1px 0 #888, 1px -1px 0 #888, -1px 1px 0 #888, 1px 1px 0 #888, -2px -1px 0 #888, 2px -1px 0 #888, -2px 1px 0 #888, 2px 1px 0 #888, -1px -2px 0 #888, 1px -2px 0 #888, -1px 2px 0 #888, 1px 2px 0 #888' : 'none',
        }}
      >
        {Math.round(valore)}
      </span>
      <span style={{ fontSize: principale ? 10.5 : 9.5, lineHeight: 1.2, height: 13, display: 'flex', alignItems: 'center', color: '#555', whiteSpace: 'nowrap' }}>su {target > 0 ? Math.round(target) : '—'}</span>
      <div
        role="progressbar"
        aria-label={`${etichetta} ${Math.round(valore)} su target ${target > 0 ? Math.round(target) : 'non impostato'}`}
        aria-valuemin={0}
        aria-valuemax={target > 0 ? Math.round(target) : undefined}
        aria-valuenow={Math.round(valore)}
        style={{ width: '100%', height: 5, borderRadius: 999, padding: 1, background: oltre ? BORDEAUX : '#D8D8D8', boxSizing: 'border-box', marginTop: 2 }}
      >
        <div style={{ position: 'relative', height: '100%', borderRadius: 999, background: GRIGIO_SCURO, overflow: 'hidden' }}>
          <div style={{ position: 'absolute', left: 0, top: 0, width: `${percentuale}%`, height: '100%', borderRadius: 999, background: GRADIENTE }} />
        </div>
      </div>
    </div>
  );
}

export default function GeneratoreUnico({ dati, schedeCliente, chiaveCondivisa, onChange, onAlimentiPersonalizzati, onSalvaGiornata, onEliminaGiornata, onSalvaDiario, onRinominaGiornata, gestioneCoach = false }) {
  const oggi = isoData(new Date());
  const [dataSelezionata, setDataSelezionata] = useState(oggi);
  // Tendine pasti aperte/chiuse per giornata: restano come lasciate
  // anche dopo refresh (salvate in locale, vedi stato sotto). Senza
  // stato salvato per quella giornata, il primo pasto parte aperto.
  const [apertiPerGiorno, setApertiPerGiorno] = useState({});
  const aperti = apertiPerGiorno[dataSelezionata] || {};
  const setAperti = (nuovi) => setApertiPerGiorno((prec) => ({ ...prec, [dataSelezionata]: nuovi }));
  const [ricerca, setRicerca] = useState({});
  // Sessione pop-up +: bozza completa (pasti, personalizzati,
  // temporanei) dall'apertura. Niente onChange/autosave definitivo
  // finche' Vincenzo non preme Fatto - Chiudi; la X in alto annulla
  // tutta la sessione e ripristina lo stato all'apertura.
  const [sessionePopup, setSessionePopup] = useState(null);
  // Alimento selezionato nel pop-up con grammatura in corso di
  // modifica (prima di OK): entra solo nel TOTALE GIORNATA
  // live, mai nella bozza finche' Vincenzo non conferma.
  const [anteprimaPopup, setAnteprimaPopup] = useState(null);
  const [codiceAperto, setCodiceAperto] = useState({});
  const [calendarioAperto, setCalendarioAperto] = useState(false);
  const [meseCalendario, setMeseCalendario] = useState(oggi);
  const [dataCalendario, setDataCalendario] = useState(oggi);
  const [dataProntaCalendario, setDataProntaCalendario] = useState(null);
  const [scostamentoCalendario, setScostamentoCalendario] = useState(0);
  const [animazioneCalendario, setAnimazioneCalendario] = useState(false);
  const [slideMeseCalendario, setSlideMeseCalendario] = useState(0); // direzione effetto slide cambio mese (tasti e swipe)
  useBloccoScrollPopupCentrale(calendarioAperto);
  const [creaAperto, setCreaAperto] = useState(false);
  const [reportAperto, setReportAperto] = useState(false);
  const [diarioCorrenteAperto, setDiarioCorrenteAperto] = useState(false);
  // Apertura sempre MANUALE: l'automatico parte solo dal tasto.
  const [modalita, setModalita] = useState('manuale');
  // TOTALE GIORNATA, due sole posizioni esatte (Vincenzo
  // 2026-12-27): tastiera chiusa 8px sotto la barra Indietro
  // (fixed CSS safe-area + 54px, barra visibile e cliccabile);
  // solo tastiera aperta 8px sotto la barra di stato
  // (safe-area + 8px). Su iOS la tastiera sposta la viewport
  // visiva (offsetTop) rispetto a quella di layout a cui il
  // fixed e ancorato: solo questa pillola compensa
  // sincronicamente con un transform diretto e idempotente,
  // offsetTop meno 46px binari a tastiera aperta (stessi
  // valori = stesso transform, nessuna accumulazione, nessuna
  // lettura del rettangolo, nessun listener sullo scroll di
  // pagina o contenitore: niente feedback, jitter o ghost).
  // Stato tastiera binario assoluto, senza baseline al mount:
  // riduzione innerHeight - visualViewport.height oltre 120px
  // oppure viewport visiva sotto il 72% dello schermo su
  // dispositivo touch (copre refresh/remount a tastiera gia
  // aperta); chiusura solo sotto 40px e sopra l'80% dello
  // schermo, isteresi anti-sfarfallio, nessuna posizione
  // intermedia. Le altre barre restano immobili come da
  // PR725. Lo spazio in testa al contenuto e riservato dal
  // segnaposto misurato sulla pillola (altezza + 8px), cosi
  // nome/data, target, calendario e pasti non vengono
  // coperti e non saltano aprendo o chiudendo la tastiera.
  const [altezzaTotale, setAltezzaTotale] = useState(110);
  const totaleRef = useRef(null);
  useEffettoLayout(() => {
    const totale = totaleRef.current;
    if (!totale) return undefined;
    const misura = () => setAltezzaTotale(totale.offsetHeight + 8);
    const viewportVisiva = window.visualViewport;
    let tastieraAperta = false;
    let spostamentoApplicato = null;
    const compensaViewportVisiva = () => {
      if (viewportVisiva) {
        const riduzione = window.innerHeight - viewportVisiva.height;
        const altezzaSchermo = window.screen?.height || 0;
        const rapportoSchermo = altezzaSchermo > 0 ? viewportVisiva.height / altezzaSchermo : 1;
        const dispositivoTouch = window.matchMedia?.('(pointer: coarse)').matches;
        if (!tastieraAperta && dispositivoTouch && (riduzione > 120 || rapportoSchermo < 0.72)) tastieraAperta = true;
        else if (tastieraAperta && riduzione < 40 && rapportoSchermo > 0.8) tastieraAperta = false;
      }
      const spostamento = (viewportVisiva?.offsetTop || 0) - (tastieraAperta ? 46 : 0);
      if (spostamentoApplicato !== null && Math.abs(spostamento - spostamentoApplicato) <= 0.5) return;
      spostamentoApplicato = spostamento;
      totale.style.transform = spostamento !== 0
        ? `translate3d(0, ${spostamento}px, 0)`
        : '';
    };
    misura();
    compensaViewportVisiva();
    viewportVisiva?.addEventListener('scroll', compensaViewportVisiva, { passive: true });
    viewportVisiva?.addEventListener('resize', compensaViewportVisiva, { passive: true });
    window.addEventListener('pageshow', compensaViewportVisiva, { passive: true });
    window.addEventListener('orientationchange', compensaViewportVisiva, { passive: true });
    document.addEventListener('focusin', compensaViewportVisiva, { passive: true });
    document.addEventListener('focusout', compensaViewportVisiva, { passive: true });
    document.addEventListener('visibilitychange', compensaViewportVisiva, { passive: true });
    const osservatore = typeof ResizeObserver === 'undefined' ? null : new ResizeObserver(misura);
    osservatore?.observe(totale);
    return () => {
      viewportVisiva?.removeEventListener('scroll', compensaViewportVisiva);
      viewportVisiva?.removeEventListener('resize', compensaViewportVisiva);
      window.removeEventListener('pageshow', compensaViewportVisiva);
      window.removeEventListener('orientationchange', compensaViewportVisiva);
      document.removeEventListener('focusin', compensaViewportVisiva);
      document.removeEventListener('focusout', compensaViewportVisiva);
      document.removeEventListener('visibilitychange', compensaViewportVisiva);
      osservatore?.disconnect();
      totale.style.transform = '';
    };
  }, []);
  const [avvisoTarget, setAvvisoTarget] = useState('');
  const modalitaRef = useRef('manuale');
  const timerGenerazioneRef = useRef(null);
  // Unico reset MANUALE: selezione, riferimento sincrono,
  // annullamento di un'eventuale generazione automatica in attesa
  // e azzeramento dell'avviso target (cambio giorno compreso: il
  // nuovo giorno parte MANUALE senza avvisi del giorno prima).
  // Chi blocca AUTOMATICO per target incompleto imposta l'avviso
  // subito dopo questo reset, e resta visibile.
  const impostaManuale = () => {
    modalitaRef.current = 'manuale';
    setModalita('manuale');
    setAvvisoTarget('');
    if (timerGenerazioneRef.current) {
      clearTimeout(timerGenerazioneRef.current);
      timerGenerazioneRef.current = null;
    }
  };
  const [confermaEliminaCreati, setConfermaEliminaCreati] = useState(false);
  const [alimentoCreatoDaEliminare, setAlimentoCreatoDaEliminare] = useState(null);
  const [confermaEliminaPasto, setConfermaEliminaPasto] = useState(null);
  const [temporanei, setTemporanei] = useState([]);
  const [scostamentoGiorni, setScostamentoGiorni] = useState(0);
  const [animazioneGiorni, setAnimazioneGiorni] = useState(false);
  const [nuovoAlimento, setNuovoAlimento] = useState({ nome: '', c: '', p: '', g: '' });
  const [erroreCreazione, setErroreCreazione] = useState('');

  // I dati del Generatore unico restano sempre: il diario è unico per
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
  // Stato locale prima del paint: niente flash Colazione/giornata.
  useEffettoLayout(() => {
    // Apertura o cambio cliente/programmazione: la giornata
    // ripristinata parte sempre MANUALE, mai AUTOMATICO ereditato.
    impostaManuale();
    try {
      const chiaveVecchia = `calcolatrice-stato:${window.location.pathname}`;
      const grezzo = window.localStorage.getItem(`generatore-unico-stato:${chiaveStato}`)
        || window.localStorage.getItem(chiaveVecchia);
      const salvato = JSON.parse(grezzo || 'null');
      if (chiaveCondivisa && grezzo && !window.localStorage.getItem(`generatore-unico-stato:${chiaveStato}`)) {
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
      // Migrazione dal vecchio Generatore separato: se oggi è
      // vuoto, la giornata generata non ancora nel diario entra
      // nella giornata corrente (FIX compresi); mai sovrascrivere
      // un diario già compilato. Temporanei conservati.
      try {
        const vecchio = JSON.parse(window.localStorage.getItem(`generatore-stato:${chiaveStato}`)
          || window.localStorage.getItem(`generatore-stato:${window.location.pathname}`) || 'null');
        if (Array.isArray(vecchio?.temporanei) && vecchio.temporanei.length) {
          setTemporanei((prec) => [...new Map([...prec, ...vecchio.temporanei].filter((a) => a && a.nome).map((a) => [a.nome.toLowerCase(), a])).values()]);
        }
        const generatiVecchi = vecchio?.risultato?.generati;
        const oggiVuoto = !(diario[oggi]?.pasti || []).some((pasto) => (pasto.alimenti || []).length);
        if (oggiVuoto && Array.isArray(generatiVecchi) && generatiVecchi.length) {
          const nomiPasto = { Colazione: 'COLAZIONE', Spuntino: 'SPUNTINO', Pranzo: 'PRANZO', Cena: 'CENA' };
          const pastiMigrati = pastiVuoti().map((pasto) => ({
            ...pasto,
            alimenti: generatiVecchi.filter((a) => nomiPasto[a.pasto] === pasto.nome),
          }));
          onChange({ ...diario, [oggi]: { rigaNome: '', pasti: pastiMigrati } });
        }
        if (vecchio) {
          window.localStorage.removeItem(`generatore-stato:${chiaveStato}`);
          window.localStorage.removeItem(`generatore-stato:${window.location.pathname}`);
        }
      } catch { /* vecchio stato illeggibile: diario intatto */ }
    } catch { /* stato locale illeggibile: si riparte da oggi */ }
    setStatoCaricato(true);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [chiaveStato]);
  useEffect(() => {
    if (!statoCaricato) return;
    try {
      window.localStorage.setItem(
        `generatore-unico-stato:${chiaveStato}`,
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
  // AUTOMATICO richiede target completo C/P/G/kcal: con sole kcal
  // o un macro mancante resta MANUALE e le grammature non si muovono.
  const targetCompleto = targetMacroCompleto(target);
  const targetDaRiga = (r) => {
    const t = {
      c: numeroNonNegativo(r?.carboidrati),
      p: numeroNonNegativo(r?.proteine),
      g: numeroNonNegativo(r?.grassi),
    };
    t.kcal = kcalDaMacro(t.p, t.c, t.g) || numeroNonNegativo(r?.target);
    return t;
  };

  // Stesso calcolo del Report generale: KCPG dallo snapshot del diario,
  // sodio/potassio dagli extra salvati o dal database aggiornato.
  // A pop-up + aperto il TOTALE e' live sulla bozza (Vincenzo
  // 2026-12-28): modifiche/inserimenti/eliminazioni in sessione
  // e grammatura selezionata in corso prima di OK aggiornano
  // subito K/C/P/G, Na/K e scarto in background; X annulla e
  // il totale torna ai pasti veri, Fatto conferma la bozza.
  // Nessuna scrittura definitiva prima di Fatto.
  const risolviBozzaPopup = useMemo(() => (sessionePopup
    ? risolutoreAlimenti(unisciDatabaseAlimenti(
      sessionePopup.alimentiPersonalizzati || [], sessionePopup.temporanei || [],
    ))
    : null), [sessionePopup?.alimentiPersonalizzati, sessionePopup?.temporanei]);
  const totaleGiornata = calcolaReport(
    [
      ...(sessionePopup ? sessionePopup.pasti : pasti).flatMap((pasto) => pasto.alimenti || []),
      ...(sessionePopup && anteprimaPopup ? [anteprimaPopup] : []),
    ],
    risolviBozzaPopup || risolviAlimento,
  );

  // Giornata corrente unica per SALVA IN GIORNATE e SALVA IN DATA: stesso schema del Generatore, nessuna costruzione doppia.
  const giornataCorrente = () => normalizzaGiornataSalvata({
    titolo: nomeRigaGiorno,
    riga: nomeRigaGiorno,
    target,
    pasti: pasti.map((pasto) => ({ pasto: pasto.nome, alimenti: pasto.alimenti || [] })),
  }, risolviAlimento);

  useEffect(() => {
    // Le tendine non si resettano cambiando giornata: ogni giornata
    // ritrova le sue aperte/chiuse come lasciate. Cambio giorno con
    // pop-up aperto = sessione annullata, nessuna modifica salvata.
    setRicerca({});
    setSessionePopup(null);
    setAnteprimaPopup(null);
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

  const pastiRef = useRef(pasti);
  pastiRef.current = pasti;
  const targetRef = useRef(target);
  targetRef.current = target;
  const rigaNomeRef = useRef(riga.nome || '');
  rigaNomeRef.current = riga.nome || '';
  const salvaGiornoRef = useRef(salvaGiorno);
  salvaGiornoRef.current = salvaGiorno;
  // Riferimenti sempre aggiornati per le azioni swipe confermate
  // dopo il ritardo del movimento: diario, data, salvataggio e
  // risolutore correnti, mai quelli del render in cui è partito
  // il gesto.
  const diarioRef = useRef(diario);
  diarioRef.current = diario;
  const dataSelezionataRef = useRef(dataSelezionata);
  dataSelezionataRef.current = dataSelezionata;
  const onChangeRef = useRef(onChange);
  onChangeRef.current = onChange;
  const risolviAlimentoRef = useRef(risolviAlimento);
  risolviAlimentoRef.current = risolviAlimento;

  // AUTOMATICO: generazione dopo 500 ms dall'ultima modifica
  // (stesso ritardo dell'autosave). MANUALE è manuale al 100%:
  // nessuna generazione e grammature mantenute. I FIX restano
  // visibili e attivi in entrambe le modalità e in entrambe le
  // direzioni MANUALE <-> AUTOMATICO.
  // Generazione AUTOMATICO su una lista pasti data (giornata vera
  // o bozza pop-up): stessa regola unica, ritorna i nuovi pasti o
  // null se non c'e' nulla da ricalcolare.
  const generaPastiAutomatici = (pastiInput) => {
    if (!pastiInput.some((pasto) => (pasto.alimenti || []).length)) return null;
    if (grammiInModifica(pastiInput)) return null;
    const perPasto = {};
    pastiInput.forEach((pasto) => {
      perPasto[pasto.nome] = (pasto.alimenti || []).map((alimento) => ({
        ...arricchisciAlimento(alimento),
        grammi: Math.max(0, parseFloat(String(alimento.grammi).replace(',', '.')) || 0),
        fissato: !!alimento.fissato,
        grammiFissati: alimento.fissato ? Math.max(0, parseFloat(String(alimento.grammi).replace(',', '.')) || 0) : null,
      }));
    });
    const generati = generaGiornata(perPasto, targetRef.current);
    const contatori = {};
    return pastiInput.map((pasto) => ({
      ...pasto,
      alimenti: (pasto.alimenti || []).map((alimento) => {
        const indice = contatori[pasto.nome] || 0;
        contatori[pasto.nome] = indice + 1;
        const generato = generati.filter((a) => a.pasto === pasto.nome)[indice];
        return generato
          ? { ...alimento, grammi: generato.grammi, fissato: generato.fissato, grammiFissati: generato.grammiFissati }
          : alimento;
      }),
    }));
  };
  const programmaGenerazione = () => {
    if (modalitaRef.current !== 'automatico') return;
    if (!targetMacroCompleto(targetRef.current)) {
      impostaManuale();
      setAvvisoTarget('Target incompleto: AUTOMATICO bloccato, grammature MANUALE invariate. Servono carboidrati, proteine e grassi maggiori di zero.');
      return;
    }
    if (timerGenerazioneRef.current) clearTimeout(timerGenerazioneRef.current);
    timerGenerazioneRef.current = setTimeout(() => {
      timerGenerazioneRef.current = null;
      if (modalitaRef.current !== 'automatico') return;
      if (!targetMacroCompleto(targetRef.current)) { impostaManuale(); return; }
      const nuoviPasti = generaPastiAutomatici(pastiRef.current);
      if (nuoviPasti) salvaGiornoRef.current(nuoviPasti, rigaNomeRef.current);
    }, RITARDO_AUTOSAVE_MS);
  };
  useEffect(() => () => {
    if (timerGenerazioneRef.current) clearTimeout(timerGenerazioneRef.current);
  }, []);
  const cambiaModalita = (nuova) => {
    if (nuova === 'manuale') {
      impostaManuale();
      return;
    }
    if (!targetCompleto) {
      impostaManuale();
      setAvvisoTarget('Target incompleto: AUTOMATICO bloccato, grammature MANUALE invariate. Servono carboidrati, proteine e grassi maggiori di zero.');
      return;
    }
    setAvvisoTarget('');
    modalitaRef.current = nuova;
    setModalita(nuova);
    programmaGenerazione();
  };
  // Target diventato incompleto (cambio data/riga/snapshot) mentre
  // AUTOMATICO: torna MANUALE senza ricalcolare le grammature.
  useEffect(() => {
    if (modalita === 'automatico' && !targetCompleto) {
      impostaManuale();
      setAvvisoTarget('Target incompleto: AUTOMATICO bloccato, grammature MANUALE invariate. Servono carboidrati, proteine e grassi maggiori di zero.');
    }
  }, [modalita, targetCompleto]);
  // Regola unica cambio giorno: ogni data visualizzata diversa
  // parte MANUALE. Il reset avviene prima di cambiare data e
  // annulla anche una generazione automatica ancora in attesa,
  // così grammature e FIX della giornata appena aperta non
  // vengono mai ricalcolati finché AUTOMATICO non viene premuto
  // proprio su quel giorno.
  const cambiaGiorno = (nuovaData) => {
    impostaManuale();
    setDataSelezionata(nuovaData);
  };
  // Azioni swipe (Elimina, FIX) su identità stabile, mai su
  // indice: il gesto cattura data + nome pasto + id stabile
  // dell'alimento e la conferma arriva dopo il ritardo del
  // movimento, quando la lista può essere cambiata. L'azione si
  // applica ai pasti correnti di quella data (anche se nel
  // frattempo si è cambiato giorno, preservando riga e snapshot
  // target di quel giorno); se l'alimento non c'è più, nessuna
  // azione sul vicino di posizione. In AUTOMATICO il ricalcolo
  // parte solo se si è ancora sul giorno dell'azione.
  const applicaAzioneAlimento = (data, nomePasto, idAlimento, trasforma) => {
    const giornoPrima = diarioRef.current[data] || {};
    const pastiPrima = data === dataSelezionataRef.current
      ? pastiRef.current
      : (giornoPrima.pasti?.length ? giornoPrima.pasti : pastiVuoti());
    const nuoviPasti = applicaAdAlimento(pastiPrima, nomePasto, idAlimento, trasforma);
    if (!nuoviPasti) return;
    if (data === dataSelezionataRef.current) {
      salvaGiornoRef.current(nuoviPasti, rigaNomeRef.current);
      programmaGenerazione();
    } else {
      onChangeRef.current({
        ...diarioRef.current,
        [data]: { ...giornoPrima, pasti: normalizzaPastiDiario(nuoviPasti, risolviAlimentoRef.current) },
      });
    }
  };
  // Swipe verso destra sull'alimento: commuta il FIX ai grammi
  // correnti, in MANUALE e in AUTOMATICO. Libero -> FIX esatto;
  // FIX -> libero. In MANUALE nessun altro alimento si ricalcola;
  // in AUTOMATICO i liberi si ricalcolano dopo 500 ms. Grammi
  // svuotati/in modifica: non si fissa uno 0 mai digitato.
  const commutaFissaggio = (data, nomePasto, idAlimento) => {
    applicaAzioneAlimento(data, nomePasto, idAlimento, (alimento) => {
      if (alimento.fissato) return { ...alimento, fissato: false, grammiFissati: null };
      const grammiCorrenti = parseFloat(String(alimento.grammi ?? '').replace(',', '.'));
      if (!Number.isFinite(grammiCorrenti) || grammiCorrenti < 0) return alimento;
      return { ...alimento, fissato: true, grammiFissati: grammiCorrenti };
    });
  };

  const selezionaRiga = (indice) => {
    // MANUALE: cambia solo il target, mai le grammature.
    // AUTOMATICO con riga completa: rigenera; riga incompleta:
    // torna MANUALE, grammature invariate. Riga con target
    // completo: l'eventuale avviso precedente si azzera.
    if (targetMacroCompleto(targetDaRiga(righe[indice]))) {
      setAvvisoTarget('');
    } else if (modalitaRef.current === 'automatico') {
      impostaManuale();
      setAvvisoTarget('Target incompleto: AUTOMATICO bloccato, grammature MANUALE invariate. Servono carboidrati, proteine e grassi maggiori di zero.');
    }
    salvaGiorno(pasti, righe[indice]?.nome || '');
    programmaGenerazione();
  };

  const aggiungiPasto = () => {
    // Identità distinta alla radice: ogni nuovo extra nasce già
    // col suo nome progressivo (+, ++, +++), mai duplicato.
    const quantiExtra = pasti.filter((pasto) => eSpuntinoExtra(pasto.nome)).length;
    const nuoviPasti = [...pasti, { nome: nomeSpuntinoExtra(quantiExtra), alimenti: [] }];
    setAperti({ ...aperti, [nuoviPasti.length - 1]: true });
    salvaGiorno(nuoviPasti);
    programmaGenerazione();
  };

  const eliminaPasto = (indice) => {
    // Riallinea tendine e campi per-pasto agli indici dopo la
    // rimozione: con più SPUNTINO EXTRA ciascuno conserva ricerca,
    // codice a barre proprio, senza ereditarlo dal vicino.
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
    setCodiceAperto(riallinea(codiceAperto));
    salvaGiorno(pasti.filter((_, i) => i !== indice));
    programmaGenerazione();
  };

  // Inserimento unico (ricerca nel pasto, pop-up +, web,
  // barcode). Ricerca e AUTOMATICO entrano a 100 g e in
  // AUTOMATICO ricalcola tutto dopo 500 ms; MANUALE da ricerca
  // seleziona subito il riquadro grammi qui sotto, MANUALE da
  // pop-up + entra con la grammatura confermata con OK.
  const aggiungiAlimento = (indicePasto, alimentoDiretto, grammi = 100, opzioni = {}) => {
    const alimento = alimentoDiretto
      || tuttiAlimenti.find((a) => a.nome.toLowerCase() === (ricerca[indicePasto] || '').trim().toLowerCase());
    if (!alimento) return;
    const doseFix = alimento.classeDose === 'DOSE_FIX' && Number(alimento.doseGrammi) > 0;
    const grammiFinali = doseFix && grammi === 100 ? Number(alimento.doseGrammi) : grammi;
    const voce = doseFix
      ? { ...alimento, grammi: grammiFinali, fissato: true, grammiFissati: Number(grammiFinali) }
      : { ...alimento, grammi };
    const nuoviPasti = pasti.map((pasto, i) => i === indicePasto
      ? { ...pasto, alimenti: [...(pasto.alimenti || []), voce] }
      : pasto);
    salvaGiorno(nuoviPasti);
    programmaGenerazione();
    if (!opzioni.daPopupPiu) setRicerca({ ...ricerca, [indicePasto]: '' });
  };

  const scegliRisultatoRicerca = (indicePasto, nome) => {
    if (!nome) return;
    const alimento = tuttiAlimenti.find((a) => a.nome.toLowerCase() === nome.toLowerCase());
    if (!alimento) return;
    if (modalitaRef.current !== 'manuale') {
      aggiungiAlimento(indicePasto, alimento);
      return;
    }
    // MANUALE: inserimento diretto a 100 g e focus sincrono nel
    // gesto di tocco sul riquadro grammi della riga inserita (o
    // del duplicato unito), con valore selezionato e tastiera
    // numerica pronta. Digitando, aggiornaGrammi aggiorna subito
    // pasti e TOTALE GIORNATA live. Nessun pop-up.
    const idAlimento = idStabileAlimento(alimento);
    flushSync(() => aggiungiAlimento(indicePasto, alimento));
    const selezionaCampoInserito = () => {
      const campi = [...document.querySelectorAll(`[data-indice-pasto="${indicePasto}"] [data-campo-grammi="1"]`)];
      const campo = campi.find((c) => c.dataset.idAlimento === idAlimento)
        || campi.filter((c) => c.dataset.nomeAlimento === alimento.nome).at(-1);
      if (!campo) return false;
      campo.focus();
      campo.select();
      try { campo.setSelectionRange(0, campo.value.length); } catch { /* selezione non disponibile */ }
      return true;
    };
    selezionaCampoInserito();
  };

  const eliminaAlimento = (data, nomePasto, idAlimento) => {
    applicaAzioneAlimento(data, nomePasto, idAlimento, () => null);
  };

  const aggiornaGrammi = (indicePasto, indiceAlimento, valore) => {
    const nuoviPasti = pasti.map((pasto, i) => i === indicePasto
      ? {
          ...pasto,
          alimenti: (pasto.alimenti || []).map((alimento, j) => {
            if (j !== indiceAlimento) return alimento;
            const numeroGrammi = parseFloat(String(valore).replace(',', '.'));
            const valido = Number.isFinite(numeroGrammi) && numeroGrammi >= 0;
            if (!valido) return { ...alimento, grammi: valore };
            // AUTOMATICO: correggere i grammi fissa anche
            // l'alimento, gli altri si ricalcolano intorno al FIX.
            // MANUALE: il FIX si imposta solo con swipe a destra,
            // il cambio grammi non fissa un alimento libero e non
            // ricalcola nessun altro alimento. Un FIX già presente
            // (da swipe) resta e segue i nuovi grammi.
            if (modalitaRef.current === 'automatico') {
              return { ...alimento, grammi: valore, fissato: true, grammiFissati: numeroGrammi };
            }
            return alimento.fissato
              ? { ...alimento, grammi: valore, grammiFissati: numeroGrammi }
              : { ...alimento, grammi: valore };
          }),
        }
      : pasto);
    salvaGiorno(nuoviPasti, riga.nome || '', { unisciDuplicati: false });
    programmaGenerazione();
  };

  const numero = (v) => Math.max(0, parseFloat(String(v).replace(',', '.')) || 0);
  const kcalNuovoAlimento = Math.round(numero(nuovoAlimento.c) * 4 + numero(nuovoAlimento.p) * 4 + numero(nuovoAlimento.g) * 9);

  // Unico percorso per alimento da web o codice a barre: salvato
  // nei personalizzati oppure temporaneo, poi aggiunto al pasto.
  const usaAlimentoEsterno = (indicePasto, alimento, salva) => {
    // Validazione unica anche per uso temporaneo: precisione,
    // plausibilità, tipo/base/fonte/URL.
    const { alimento: valido, errori } = validaAlimento(alimento, {
      origine: alimento.origineEsterna === 'barcode' ? 'barcode' : 'web',
      basi: NOMI_ALIMENTI_BASE,
    });
    if (errori.length) return errori.join(' ');
    const pronto = arricchisciAlimento(valido);
    if (salva) {
      const errore = erroreNomeAlimentoCreato(pronto.nome, alimentiPersonalizzati);
      if (errore) return errore;
      if (onAlimentiPersonalizzati) onAlimentiPersonalizzati(aggiornaElencoAlimenti(alimentiPersonalizzati, pronto));
    } else setTemporanei(aggiornaElencoAlimenti(temporanei, pronto));
    aggiungiAlimento(indicePasto, pronto);
    return '';
  };

  // --- Sessione pop-up + (bozza, X annulla / Fatto conferma) ---
  const copiaProfonda = (valore) => JSON.parse(JSON.stringify(valore ?? null));
  const apriPopupPiu = (indicePasto) => {
    // Una generazione AUTOMATICO in attesa da prima dell'apertura
    // non deve salvare sotto la sessione: si ferma e, se la X
    // annulla, riparte sullo stato originale; con Fatto la bozza
    // e' gia' generata sincronicamente.
    const generazioneInAttesa = !!timerGenerazioneRef.current;
    if (timerGenerazioneRef.current) {
      clearTimeout(timerGenerazioneRef.current);
      timerGenerazioneRef.current = null;
    }
    setAnteprimaPopup(null);
    setSessionePopup({
      indicePasto,
      pasti: copiaProfonda(pasti),
      alimentiPersonalizzati: copiaProfonda(alimentiPersonalizzati),
      temporanei: copiaProfonda(temporanei),
      generazioneInAttesa,
    });
  };
  const normalizzaBozza = (sessione, nuoviPasti, opzioni) => {
    const risolviBozza = risolutoreAlimenti(
      unisciDatabaseAlimenti(sessione.alimentiPersonalizzati || [], sessione.temporanei || []),
    );
    let pastiBozza = normalizzaPastiDiario(nuoviPasti, risolviBozza, opzioni);
    if (modalitaRef.current === 'automatico' && targetMacroCompleto(targetRef.current)) {
      // Grammi svuotati/in modifica: generaPastiAutomatici
      // ritorna null e nessun altro alimento si ricalcola
      // (mai uno 0 non digitato, regola PR736).
      pastiBozza = generaPastiAutomatici(pastiBozza) || pastiBozza;
      pastiBozza = normalizzaPastiDiario(pastiBozza, risolviBozza, opzioni);
    }
    return pastiBozza;
  };
  const aggiornaSessionePasti = (trasforma, opzioni) => {
    setSessionePopup((sessione) => {
      if (!sessione) return sessione;
      const nuoviPasti = trasforma(sessione);
      if (!nuoviPasti) return sessione;
      return { ...sessione, pasti: normalizzaBozza(sessione, nuoviPasti, opzioni) };
    });
  };
  const aggiungiInSessione = (alimento, grammi = 100) => {
    // Anteprima azzerata nello stesso gesto dell'inserimento:
    // TOTALE conta l'alimento una volta sola, dalla bozza.
    setAnteprimaPopup(null);
    aggiornaSessionePasti((sessione) => sessione.pasti.map((pasto, i) => (
      i === sessione.indicePasto
        ? { ...pasto, alimenti: [...(pasto.alimenti || []), { ...alimento, grammi }] }
        : pasto
    )));
  };
  const eliminaInSessione = (idAlimento) => {
    aggiornaSessionePasti((sessione) => applicaAdAlimento(
      sessione.pasti, sessione.pasti[sessione.indicePasto]?.nome, idAlimento, () => null,
    ));
  };
  const commutaFixInSessione = (idAlimento) => {
    aggiornaSessionePasti((sessione) => applicaAdAlimento(
      sessione.pasti, sessione.pasti[sessione.indicePasto]?.nome, idAlimento, (alimento) => {
        if (alimento.fissato) return { ...alimento, fissato: false, grammiFissati: null };
        const grammiCorrenti = parseFloat(String(alimento.grammi ?? '').replace(',', '.'));
        if (!Number.isFinite(grammiCorrenti) || grammiCorrenti < 0) return alimento;
        return { ...alimento, fissato: true, grammiFissati: grammiCorrenti };
      },
    ));
  };
  // Grammature Aggiunti modificabili dentro il pop-up
  // (Vincenzo 2026-12-28), stessa regola della riga pasto
  // fuori: MANUALE cambia solo quei grammi (FIX gia presente
  // segue), AUTOMATICO modificare fissa l'alimento e gli
  // altri liberi ricalcolano sincroni sulla bozza con TOTALE
  // e scarto live. Campo svuotato/invalido: resta il testo
  // scritto e il ricalcolo si blocca, mai 0 non digitato.
  // Duplicati non uniti mentre si scrive, come fuori.
  const modificaGrammiInSessione = (idAlimento, valore) => {
    aggiornaSessionePasti((sessione) => applicaAdAlimento(
      sessione.pasti, sessione.pasti[sessione.indicePasto]?.nome, idAlimento, (alimento) => {
        const numeroGrammi = parseFloat(String(valore).replace(',', '.'));
        const valido = Number.isFinite(numeroGrammi) && numeroGrammi >= 0;
        if (!valido) return { ...alimento, grammi: valore };
        if (modalitaRef.current === 'automatico') {
          return { ...alimento, grammi: valore, fissato: true, grammiFissati: numeroGrammi };
        }
        return alimento.fissato
          ? { ...alimento, grammi: valore, grammiFissati: numeroGrammi }
          : { ...alimento, grammi: valore };
      },
    ), { unisciDuplicati: false });
  };
  // Web/barcode dentro il pop-up: stessa validazione della barra
  // normale, ma salvataggio personalizzato/temporaneo solo in
  // bozza. Ritorna l'alimento pronto (il pop-up decide grammatura
  // MANUALE o inserimento AUTOMATICO) oppure la stringa errore.
  const usaEsternoInSessione = (alimento, salva) => {
    const { alimento: valido, errori } = validaAlimento(alimento, {
      origine: alimento.origineEsterna === 'barcode' ? 'barcode' : 'web',
      basi: NOMI_ALIMENTI_BASE,
    });
    if (errori.length) return errori.join(' ');
    const pronto = arricchisciAlimento(valido);
    if (!sessionePopup) return 'Pop-up chiuso.';
    if (salva) {
      const errore = erroreNomeAlimentoCreato(pronto.nome, sessionePopup.alimentiPersonalizzati || []);
      if (errore) return errore;
      setSessionePopup((sessione) => (sessione
        ? { ...sessione, alimentiPersonalizzati: aggiornaElencoAlimenti(sessione.alimentiPersonalizzati || [], pronto) }
        : sessione));
    } else {
      setSessionePopup((sessione) => (sessione
        ? { ...sessione, temporanei: aggiornaElencoAlimenti(sessione.temporanei || [], pronto) }
        : sessione));
    }
    return pronto;
  };
  const annullaSessionePopup = () => {
    const generazioneInAttesa = sessionePopup?.generazioneInAttesa;
    setSessionePopup(null);
    setAnteprimaPopup(null);
    // Solo la generazione gia' in attesa prima dell'apertura
    // riparte sullo stato originale; la X non ricalcola altro.
    if (generazioneInAttesa) programmaGenerazione();
  };
  const confermaSessionePopup = () => {
    if (!sessionePopup) return;
    const sessione = sessionePopup;
    setSessionePopup(null);
    setAnteprimaPopup(null);
    const invariata = JSON.stringify(sessione.pasti) === JSON.stringify(pasti)
      && JSON.stringify(sessione.alimentiPersonalizzati) === JSON.stringify(alimentiPersonalizzati)
      && JSON.stringify(sessione.temporanei) === JSON.stringify(temporanei);
    if (invariata) {
      if (sessione.generazioneInAttesa) programmaGenerazione();
      return;
    }
    if (JSON.stringify(sessione.alimentiPersonalizzati) !== JSON.stringify(alimentiPersonalizzati)
      && onAlimentiPersonalizzati) {
      onAlimentiPersonalizzati(sessione.alimentiPersonalizzati);
    }
    if (JSON.stringify(sessione.temporanei) !== JSON.stringify(temporanei)) {
      setTemporanei(sessione.temporanei);
    }
    salvaGiorno(sessione.pasti);
    programmaGenerazione();
  };

  const salvaAlimentoCreato = () => {
    const erroreNome = erroreNomeAlimentoCreato(nuovoAlimento.nome, alimentiPersonalizzati);
    if (erroreNome) { setErroreCreazione(erroreNome); return; }
    const { alimento, errori } = creaAlimentoPersonalizzato(nuovoAlimento);
    if (errori.length) { setErroreCreazione(errori.join(' ')); return; }
    if (onAlimentiPersonalizzati) onAlimentiPersonalizzati(aggiornaElencoAlimenti(alimentiPersonalizzati, alimento));
    setNuovoAlimento({ nome: '', c: '', p: '', g: '' });
    setErroreCreazione('');
  };

  const eliminaAlimentoCreato = (nome) => {
    if (onAlimentiPersonalizzati) onAlimentiPersonalizzati(alimentiPersonalizzati.filter((a) => a.nome !== nome));
  };

  const eliminaTuttiAlimentiCreati = () => setConfermaEliminaCreati(true);

  // MOD su una giornata salvata: la carica in modifica nel
  // Generatore unico (MANUALE, grammature salvate intatte), sovrascrivendo la giornata selezionata nel
  // diario. Snapshot esatti della giornata salvata (mai sostituiti
  // dai valori correnti del database), extra conservati col loro
  // nome.
  const apriInModifica = (giornata) => {
    const nuoviPasti = convertiPastiDiario(giornata, risolviAlimento)
      .map((pasto) => ({ nome: pasto.nome, alimenti: pasto.alimenti.map((a) => arricchisciAlimento(a)) }));
    // Riga macro collegata (non il titolo rinominato).
    const rigaSalvata = righe.some((r) => r.nome && r.nome === giornata.riga) ? giornata.riga : (riga.nome || '');
    cambiaModalita('manuale');
    salvaGiorno(nuoviPasti, rigaSalvata);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const dataCorrente = dataDaIso(dataSelezionata);
  // Striscia giorni a scalare: bordeaux fisso al centro sopra i quadratini
  // bianchi, i giorni scorrono sotto ingrandendosi verso il centro.
  const settimana = Array.from({ length: 9 }, (_, i) => aggiungiGiorni(dataCorrente, i - 4));
  const scorrimentoGiorni = useRef({ x: null, larghezza: 0, mosso: false });
  // Tocchi rapidi accumulati sulla stessa data di partenza (un
  // solo arrivo, spostamenti sommati); tocco annullato dal sistema
  // senza cambio giorno. Regola in lib/striscia-giorni.js.
  const navigatoreGiorniRef = useRef(null);
  if (!navigatoreGiorniRef.current) {
    navigatoreGiorniRef.current = creaNavigatoreStrisciaGiorni({
      ritardoMs: MOVIMENTO_RITORNO_MS,
      onScostamento: setScostamentoGiorni,
      onArrivo: (base, giorni) => {
        setAnimazioneGiorni(false);
        setScostamentoGiorni(0);
        cambiaGiorno(isoData(aggiungiGiorni(base, giorni)));
      },
    });
  }
  const vaiAGiorno = (giorni) => {
    if (!giorni) { setAnimazioneGiorni(true); navigatoreGiorniRef.current.annulla(); return; }
    // Reset subito, prima dell'animazione: nessuna generazione
    // automatica in attesa può partire durante il cambio giorno.
    impostaManuale();
    setAnimazioneGiorni(true);
    navigatoreGiorniRef.current.vai(giorni, dataCorrente);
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
  // pointercancel: gesto annullato dal sistema, nessun cambio
  // giorno (prima confermava lo scorrimento come un rilascio).
  const annullaScorrimentoGiorni = () => {
    if (scorrimentoGiorni.current.x == null) return;
    scorrimentoGiorni.current.x = null;
    scorrimentoGiorni.current.mosso = true;
    setAnimazioneGiorni(true);
    navigatoreGiorniRef.current.annulla();
  };
  const meseAnno = formattaMeseAnno(dataCorrente);

  const apriCalendario = () => {
    setMeseCalendario(dataSelezionata);
    setDataCalendario(dataSelezionata);
    setDataProntaCalendario(null);
    setCalendarioAperto(true);
  };

  const chiudiCalendario = () => {
    setDataProntaCalendario(null);
    setCalendarioAperto(false);
  };


  const cambiaMeseCalendario = (delta) => {
    setDataProntaCalendario(null);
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
  // Calendario macro a due tocchi, una sola regola: il primo
  // tocco mostra soltanto i dati della giornata nel riepilogo e
  // lascia il calendario aperto; il secondo tocco sulla stessa
  // data seleziona davvero la giornata e chiude. Toccare un'altra
  // data ricomincia dal primo tocco su quella data.
  const toccaDataCalendario = (iso) => {
    if (Date.now() < bloccaClickCalendario.current) return;
    if (iso !== dataProntaCalendario) {
      setDataCalendario(iso);
      setDataProntaCalendario(iso);
      return;
    }
    cambiaGiorno(iso);
    chiudiCalendario();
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
  const meseCalendarioTesto = formattaMeseAnno(meseCalendarioData);


  return (
    <div>
      <div aria-hidden="true" className="segnaposto-totale-giornata" style={{ height: altezzaTotale }} />
      {/* A pop-up + aperto TOTALE resta sopra il velo, visibile
          nell'area sopra il riquadro centrato; REPORT non
          cliccabile finche la sessione pop-up e aperta. */}
      <div ref={totaleRef} className="totale-giornata-fisso" style={sessionePopup ? { zIndex: 301 } : undefined}>
      <BoxTotali
        style={{
          marginBottom: 0,
          background: GRADIENTE_ARGENTO,
          color: BORDEAUX,
          borderRadius: 'var(--radius-tasto)',
          padding: '9px 24px',
        }}
      >
        <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
          <strong style={{ color: BORDEAUX, fontSize: 12.5, whiteSpace: 'nowrap' }}>TOTALE GIORNATA</strong>
          <button type="button" data-bounce="1" onClick={() => setReportAperto(true)} aria-expanded={reportAperto} style={{ pointerEvents: sessionePopup ? 'none' : 'auto', flex: '0 0 auto', width: 'auto', background: 'transparent', color: BORDEAUX, border: `1px solid ${BORDEAUX}`, borderRadius: 'var(--radius-tasto)', padding: '2px 8px', fontWeight: 700, fontSize: 10.5, lineHeight: 1, cursor: 'pointer' }}>REPORT</button>
          <span style={{ marginLeft: 'auto', color: '#555', fontSize: 10.5, fontWeight: 400, whiteSpace: 'nowrap' }}>
            <strong>Na</strong>: {fmtValore(totaleGiornata.sodioMg, 0)}mg - <strong>K</strong>: {fmtValore(totaleGiornata.potassioMg, 0)}mg
          </span>
        </div>
        {righe.length > 0 && (
          <>
            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(4, minmax(0, 1fr))', gap: 8, marginTop: 3 }}>
              <ColonnaTarget etichetta="KCAL" valore={totaleGiornata.kcal} target={target.kcal} principale />
              <ColonnaTarget etichetta="C" valore={totaleGiornata.c} target={target.c} />
              <ColonnaTarget etichetta="P" valore={totaleGiornata.p} target={target.p} />
              <ColonnaTarget etichetta="G" valore={totaleGiornata.g} target={target.g} />
            </div>
            {modalita === 'automatico' && (
              <div style={{ color: '#555', fontSize: 11, marginTop: 6, textAlign: 'center' }}>
                Scarto: K{formattaScartoPreciso(totaleGiornata.kcal - target.kcal)}{'  '}C{formattaScartoPreciso(totaleGiornata.c - target.c)}{'  '}P{formattaScartoPreciso(totaleGiornata.p - target.p)}{'  '}G{formattaScartoPreciso(totaleGiornata.g - target.g)}
              </div>
            )}
          </>
        )}
      </BoxTotali>
      </div>

      <NomeDataProgrammazione dati={dati} />
      <SezioneAlimentazione titolo="GENERATORE MACRO">
          <div role="group" aria-label="Modalità Generatore" style={{ display: 'flex', gap: 6, marginBottom: 10 }}>
            {[['manuale', 'MANUALE'], ['automatico', 'AUTOMATICO']].map(([valore, etichetta]) => (
              <button
                key={valore}
                type="button"
                data-bounce="1"
                aria-pressed={modalita === valore}
                onClick={() => cambiaModalita(valore)}
                style={{
                  flex: 1,
                  minHeight: 34,
                  borderRadius: 'var(--radius-tasto)',
                  border: `2px solid ${BORDEAUX}`,
                  background: modalita === valore ? GRADIENTE_ARGENTO : GRADIENTE,
                  color: modalita === valore ? BORDEAUX : '#fff',
                  fontWeight: 800,
                  fontSize: 12,
                  cursor: 'pointer',
                }}
              >
                {etichetta}
              </button>
            ))}
          </div>
          {avvisoTarget && (
            <div role="alert" style={{ border: `1px solid ${BORDEAUX}`, background: GRIGIO_FONDO, color: BORDEAUX, borderRadius: 8, padding: '8px 10px', fontSize: 12, fontWeight: 700, marginBottom: 10 }}>{avvisoTarget}</div>
          )}
          <div style={{ fontWeight: 700, fontSize: 13, margin: '0 0 6px' }}>MACRO DA SEGUIRE</div>
          {righe.length ? (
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
                  selezionata={i === rigaIdx}
                  onClick={() => selezionaRiga(i)}
                />
              ))}
            </div>
          ) : (
            <StatoVuoto>{gestioneCoach ? 'Nessuna riga macro nella scheda.' : 'Nessuna riga macro nella scheda: chiedi al coach di inserirla.'}</StatoVuoto>
          )}

          <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 8, margin: '13px 0 6px' }}>
            <div style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
              <FrecciaNavigazione direzione="precedente" ariaLabel="Settimana precedente" onClick={() => cambiaGiorno(isoData(aggiungiGiorni(dataCorrente, -7)))} />
              <button type="button" onClick={apriCalendario} aria-expanded={calendarioAperto} aria-label="Apri calendario completo" style={{ textAlign: 'left', fontWeight: 700, fontSize: 12.5, color: BORDEAUX, textTransform: 'capitalize', background: 'none', border: 'none', cursor: 'pointer', padding: 2, whiteSpace: 'nowrap' }}>{meseAnno} ▾</button>
              <FrecciaNavigazione direzione="successivo" ariaLabel="Settimana successiva" onClick={() => cambiaGiorno(isoData(aggiungiGiorni(dataCorrente, 7)))} />
            </div>
            <button
              type="button"
              disabled={dataSelezionata === oggi}
              onClick={() => { cambiaGiorno(oggi); setMeseCalendario(oggi); setDataCalendario(oggi); setDataProntaCalendario(null); }}
              style={{
                background: dataSelezionata === oggi ? '#fff' : GRADIENTE_ARGENTO,
                border: dataSelezionata === oggi ? `1px solid ${GRIGIO_MEDIO}` : '1px solid transparent',
                borderRadius: 'var(--radius-tasto)',
                color: dataSelezionata === oggi ? GRIGIO_MEDIO : BORDEAUX,
                WebkitTextFillColor: dataSelezionata === oggi ? GRIGIO_MEDIO : BORDEAUX,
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
          <div
            onPointerDown={iniziaScorrimentoGiorni}
            onPointerMove={muoviScorrimentoGiorni}
            onPointerUp={fineScorrimentoGiorni}
            onPointerCancel={annullaScorrimentoGiorni}
            style={{ position: 'relative', height: 54, overflow: 'hidden', touchAction: 'pan-y', userSelect: 'none' }}
          >
            {settimana.map((data, i) => {
              const iso = isoData(data);
              const posizione = i - 4 - scostamentoGiorni;
              const distanza = Math.min(1, Math.abs(posizione));
              const scala = 1.18 - 0.28 * distanza;
              const sinistra = `calc(50% + ${posizione * (100 / 7)}%)`;
              const transizione = animazioneGiorni ? 'left var(--movimento-ritorno) ease, transform var(--movimento-ritorno) ease, color var(--movimento-ritorno) ease' : 'none';
              return (
                <div key={`bianco-${iso}`} style={{ position: 'absolute', top: '50%', left: sinistra, width: '13%', height: 46, transform: `translate(-50%, -50%) scale(${1.08 - 0.14 * distanza})`, transition: transizione, background: '#fff', border: iso === oggi ? `2px solid ${BORDEAUX}` : `1px solid ${BORDO}`, borderRadius: 8, zIndex: 1 }} />
              );
            })}
            <div style={{ position: 'absolute', top: '50%', left: '50%', width: '14.5%', height: 52, transform: 'translate(-50%, -50%)', background: GRADIENTE, borderRadius: 8, zIndex: 2, pointerEvents: 'none' }} />
            {settimana.map((data, i) => {
              const iso = isoData(data);
              const posizione = i - 4 - scostamentoGiorni;
              const distanza = Math.min(1, Math.abs(posizione));
              const scala = 1.18 - 0.28 * distanza;
              const sinistra = `calc(50% + ${posizione * (100 / 7)}%)`;
              const transizione = animazioneGiorni ? 'left var(--movimento-ritorno) ease, transform var(--movimento-ritorno) ease, color var(--movimento-ritorno) ease' : 'none';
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

      </SezioneAlimentazione>

      {pasti.map((pasto, indicePasto) => {
        const aperto = !!aperti[indicePasto];
        const totalePasto = calcolaTotaliAlimenti(pasto.alimenti || []);
        const testoRicerca = (ricerca[indicePasto] || '').trim();
        const suggerimenti = testoRicerca
          ? cercaAlimenti(testoRicerca, tuttiAlimenti, 8)
          : [];
        return (
          <div key={`${pasto.nome}-${indicePasto}`} data-indice-pasto={indicePasto} className="pasto-generatore tendina-pillola-riquadro">
            <IntestazionePasto
              titolo={pasto.nome}
              aperto={aperto}
              onToggle={() => setAperti({ ...aperti, [indicePasto]: !aperto })}
              totale={!aperto ? <span style={{ color: '#000', fontSize: 10.5, whiteSpace: 'nowrap' }}><ValoriKCPG valori={totalePasto} /></span> : null}
              azioneExtra={eSpuntinoExtra(pasto.nome) ? (confermaEliminaPasto === indicePasto ? (
                <ConfermaEliminaRiga onElimina={() => { setConfermaEliminaPasto(null); eliminaPasto(indicePasto); }} onAnnulla={() => setConfermaEliminaPasto(null)} />
              ) : (
                <TastoX aria-label={`Elimina ${pasto.nome.toLowerCase()}`} onClick={() => setConfermaEliminaPasto(indicePasto)} />
              )) : null}
            />
            <Tendina aperto={aperto}>
              <div className="contenuto-pasto">
                {(pasto.alimenti || []).map((alimento, indiceAlimento) => (
                  <RigaAlimento
                    key={alimento.id || indiceAlimento}
                    nome={alimento.nome}
                    creato={nomiCreati.has(alimento.nome.toLowerCase())}
                    fissato={!!alimento.fissato}
                    sottoNome={alimento.fissato ? <span style={{ display: 'block', fontSize: 10.5, fontWeight: 700, color: BORDEAUX }}>FIX · fissato a mano</span> : null}
                    valori={testoValori(calcolaTotaliAlimenti([alimento]))}
                    onElimina={() => eliminaAlimento(dataSelezionata, pasto.nome, alimento.id || idStabileAlimento(alimento))}
                    onDestra={() => commutaFissaggio(dataSelezionata, pasto.nome, alimento.id || idStabileAlimento(alimento))}
                    etichettaDestra={alimento.fissato ? 'Annulla fissaggio' : 'Fissa FIX'}
                    grammi={(
                      <span style={{ display: 'inline-flex', alignItems: 'center', gap: 2, flexShrink: 0 }}>
                        <CampoGrammi
                          data-campo-grammi="1"
                          data-id-alimento={alimento.id || ''}
                          data-nome-alimento={alimento.nome}
                          fissato={!!alimento.fissato}
                          value={testoCampoNumero(alimento.grammi)}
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
                  <TastoAggiungi onClick={() => apriPopupPiu(indicePasto)} aria-label={`Aggiungi alimento ${pasto.nome}`} aria-haspopup="dialog" aria-expanded={sessionePopup?.indicePasto === indicePasto} style={stileTastoAggiungiPiu}>+</TastoAggiungi>
                  <CampoRicerca
                    conCodiceABarre
                    placeholder="Cerca alimento…"
                    valore={ricerca[indicePasto] || ''}
                    onCambia={(testo) => setRicerca({ ...ricerca, [indicePasto]: testo })}
                    ariaLabel={`Cerca alimento ${pasto.nome}`}
                  >
                    <IconaCodiceABarre label={`Codice a barre ${pasto.nome}`} ariaExpanded={!!codiceAperto[indicePasto]} onClick={() => setCodiceAperto(codiceAperto[indicePasto] ? {} : { [indicePasto]: true })} />
                  </CampoRicerca>
                </div>

                <CodiceABarre aperto={!!codiceAperto[indicePasto]} setAperto={(v) => setCodiceAperto({ ...codiceAperto, [indicePasto]: v })} onUsa={(alimento, salva) => usaAlimentoEsterno(indicePasto, alimento, salva)} />
                {testoRicerca && (
                  <div style={{ display: 'flex', flexDirection: 'column', gap: 4, marginTop: 5 }}>
                    {suggerimenti.map(({ alimento: a, motivo }) => (
                      <SuggerimentoAlimento
                        key={a.nome}
                        nome={a.nome}
                        motivo={motivo}
                        valori={testoValoriAlimento(a)}
                        onClick={() => scegliRisultatoRicerca(indicePasto, a.nome)}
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
        <TastoAggiungi variante="grigio" onClick={aggiungiPasto} style={{ flex: 1, minWidth: 0 }}>
          + Aggiungi pasto
        </TastoAggiungi>
        <TastoAggiungi
          variante="grigio"
          onClick={() => { setErroreCreazione(''); setCreaAperto(true); }}
          aria-expanded={creaAperto}
          style={{ flex: 1, minWidth: 0 }}
        >
          + Crea alimento
        </TastoAggiungi>
      </div>

      <div style={{ display: 'flex', gap: 8, marginTop: 8 }}>
        {onSalvaGiornata && <BtnAzione data-bounce="1" onClick={() => onSalvaGiornata(giornataCorrente())} style={{ flex: 1, minWidth: 0 }}>SALVA IN GIORNATE</BtnAzione>}
        {onSalvaDiario && <BtnAzione variante="secondario" data-bounce="1" style={{ flex: 1, minWidth: 0 }} onClick={() => setDiarioCorrenteAperto(true)}>SALVA IN DATA</BtnAzione>}
      </div>
      <GiornateSalvate
        giornate={dati.giornateAlimentari || []}
        risolviAlimento={risolviAlimento}
        onModifica={apriInModifica}
        onElimina={onEliminaGiornata}
        onRinomina={onRinominaGiornata}
        onSalvaDiario={onSalvaDiario}
        dataIniziale={dataSelezionata}
        style={{ marginTop: 8 }}
      />
      {diarioCorrenteAperto && (
        <PopupSalvaDiario
          giornata={giornataCorrente()}
          dataIniziale={dataSelezionata}
          onChiudi={() => setDiarioCorrenteAperto(false)}
          onSalvaDiario={(giornata, data) => {
            // Stessa data del diario aperto: resta MANUALE,
            // grammature/FIX intatti, nessuna rigenerazione.
            if (data === dataSelezionata) impostaManuale();
            onSalvaDiario(giornata, data);
          }}
        />
      )}

      {sessionePopup && sessionePopup.pasti[sessionePopup.indicePasto] && (
        <PopupAggiungiAlimento
          nomePasto={sessionePopup.pasti[sessionePopup.indicePasto].nome}
          modalita={modalita}
          tuttiAlimenti={unisciDatabaseAlimenti(sessionePopup.alimentiPersonalizzati || [], sessionePopup.temporanei || [])}
          alimentiPasto={sessionePopup.pasti[sessionePopup.indicePasto].alimenti || []}
          onAggiungi={aggiungiInSessione}
          onElimina={eliminaInSessione}
          onCommutaFix={commutaFixInSessione}
          onModificaGrammi={modificaGrammiInSessione}
          onAnteprima={setAnteprimaPopup}
          onUsaEsterno={usaEsternoInSessione}
          onAnnulla={annullaSessionePopup}
          onConferma={confermaSessionePopup}
        />
      )}

      {confermaEliminaCreati && (
        <ConfermaEliminaCentrale
          titolo="Eliminare tutti gli alimenti creati?"
          sottotitolo="Saranno eliminati definitivamente da tutte le programmazioni."
          onAnnulla={() => setConfermaEliminaCreati(false)}
          onConferma={() => { setConfermaEliminaCreati(false); if (onAlimentiPersonalizzati) onAlimentiPersonalizzati([]); }}
        />
      )}

      {alimentoCreatoDaEliminare && (
        <ConfermaEliminaCentrale
          titolo="Eliminare l’alimento?"
          sottotitolo={`“${alimentoCreatoDaEliminare}” sarà eliminato definitivamente da tutte le programmazioni.`}
          onAnnulla={() => setAlimentoCreatoDaEliminare(null)}
          onConferma={() => { const nome = alimentoCreatoDaEliminare; setAlimentoCreatoDaEliminare(null); eliminaAlimentoCreato(nome); }}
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
          onChiudiX={chiudiCalendario}
          onSfondoClick={(e) => { if (e.target === e.currentTarget) chiudiCalendario(); }}
          gestoriSwipe={{
            'data-no-pull-refresh': true,
            onPointerDown: iniziaSlideCalendario,
            onPointerMove: muoviSlideCalendario,
            onPointerUp: fineSlideCalendario,
            onPointerCancel: annullaSlideCalendario,
          }}
          stileSlide={{ transform: `translateX(${scostamentoCalendario}px)`, transition: animazioneCalendario ? 'transform var(--movimento-mese) ease' : 'none' }}
          classeSlide={slideMeseCalendario > 0 ? 'slide-mese-avanti' : slideMeseCalendario < 0 ? 'slide-mese-indietro' : undefined}
          chiaveMese={meseCalendario}
          celle={celleCalendario.map((data) => {
            const iso = isoData(data);
            return {
              chiave: iso,
              giorno: data.getDate(),
              selezionata: iso === dataSelezionata,
              pronta: iso === dataProntaCalendario,
              ariaLabel: `${formattaData(iso)}${iso === dataProntaCalendario ? ', tocca di nuovo per selezionare la giornata' : ', tocca per vedere i dati della giornata'}`,
              oggi: iso === oggi,
              altroMese: data.getMonth() !== meseCalendarioData.getMonth(),
              compilata: (diario[iso]?.pasti || []).some((pasto) => (pasto.alimenti || []).length > 0),
              onClick: () => toccaDataCalendario(iso),
            };
          })}
          testoChiusura="Chiudi"
          onChiusura={chiudiCalendario}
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
                  <strong style={{ color: '#000', fontSize: 13 }}>K{formattaValoreOMancante(primoValorePresente([nuovoAlimento.c, nuovoAlimento.p, nuovoAlimento.g].some((v) => String(v ?? '').trim() !== '') ? kcalNuovoAlimento : null))}</strong>
                </BoxTotali>
                {erroreCreazione && <div style={{ color: BORDEAUX, fontSize: 12, marginTop: 6 }}>{erroreCreazione}</div>}
                <BtnAzione onClick={salvaAlimentoCreato} style={{ width: '100%', marginTop: 12 }}>Salva alimento</BtnAzione>
                <div style={{ fontWeight: 700, fontSize: 13, margin: '16px 0 6px' }}>ALIMENTI CREATI</div>
                {alimentiPersonalizzati.length ? (
                  <>
                    <div style={{ display: 'flex', flexDirection: 'column', gap: 5 }}>
                      {[...alimentiPersonalizzati].sort((a, b) => a.nome.localeCompare(b.nome, 'it')).map((a) => (
                        <div key={a.nome} style={{ display: 'flex', alignItems: 'center', gap: 6, ...stileFondoAlimento, border: `1px solid ${BORDO}`, borderRadius: 6, padding: '6px 9px', fontSize: 13 }}>
                          <span style={{ flex: 1, minWidth: 0, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap', color: '#000', fontWeight: 700 }}>{a.nome}</span>
                          <BadgeEtichetta>CREATO</BadgeEtichetta>
                          <span style={{ fontSize: 9, color: '#000', whiteSpace: 'nowrap' }}>{testoValoriAlimento(a)}</span>
                          <TastoX aria-label={`Elimina ${a.nome}`} onClick={() => setAlimentoCreatoDaEliminare(a.nome)} />
                        </div>
                      ))}
                    </div>
                    <BtnAzione variante="secondario" onClick={eliminaTuttiAlimentiCreati} style={{ width: '100%', border: `2px solid ${BORDEAUX}`, marginTop: 8 }}>Elimina tutti gli alimenti creati</BtnAzione>
                  </>
                ) : (
                  <StatoVuoto>Nessun alimento creato.</StatoVuoto>
                )}
          </SezioneAlimentazione>
        </OverlayPagina>
      )}
    </div>
  );
}
