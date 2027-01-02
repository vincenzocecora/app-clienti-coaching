'use client';

import { useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react';
import { flushSync } from 'react-dom';
import { formattaData, kcalDaMacro } from '../lib/scheda';
import { RITARDO_AUTOSAVE_MS } from '../lib/salvataggio-automatico';
import { generaGiornataConAvvisi, grammiInModifica } from '../lib/generatore-giornata';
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
import PopupRisultatiRicerca, { TastoLenteRicerca, TastoTimerRecenti } from './PopupRisultatiRicerca';
import TastoAggiungi from './TastoAggiungi';
import CampoRicerca from './CampoRicerca';
import StatoVuoto from './StatoVuoto';
import { erroreNomeAlimentoCreato } from '../lib/alimenti-personalizzati';
import { targetMacroCompleto, validaAlimento } from '../lib/regole-alimenti';
import { formattaIntero, formattaValoreOMancante, numeroNonNegativo, primoValorePresente, pulisciNumeroNonNegativo, testoCampoNumero, testoValoriAlimento } from '../lib/numeri-non-negativi';
import { GIORNI_SETTIMANA_BREVI as GIORNI, dataCivileRomaIso, dataIsoValida, formattaMeseAnno, giorniNelMese as giorniRealiNelMese } from '../lib/date-orari';
import CodiceABarre, { IconaCodiceABarre } from './CodiceABarre';
import { arricchisciAlimento, calcolaReport, formattaValoreNutriente as fmtValore } from '../lib/nutrienti';
import ReportGenerale from './ReportGenerale';
import { eSpuntinoExtra, nomeSpuntinoExtra, righeMacroSnapshot, snapshotTargetMacro, snapshotTargetValido } from '../lib/diario-condiviso';
import GiornateSalvate from './GiornateSalvate';
import ConfermaCentrale from './ConfermaCentrale';
import { ConfermaEliminaCentrale, ConfermaEliminaRiga } from './ConfermaEliminazione';
import { useBloccoScrollPopupCentrale } from '../lib/blocco-scroll-popup-centrale';
import {
  applicaAdAlimento,
  calcolaTotaliAlimenti,
  copiaGiornataSalvata,
  giornataGiaSalvata,
  normalizzaGiornataSalvata,
  normalizzaPastiDiario,
  formattaScartoPreciso,
  idStabileAlimento,
  chiaveNomeAlimento,
} from '../lib/giornate-salvate';
import { alimentiRecentiPasto, grammiInserimentoAlimento, MAX_RECENTI_PASTO } from '../lib/alimenti-recenti';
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
  GRIGIO_FONDO,
  GRIGIO_MEDIO,
  GRIGIO_SCURO,
  IntestazionePasto,
  OverlayPagina,
  RigaAlimento,
  RigaMacro,
  SezioneAlimentazione,
  SuggerimentoAlimento,
  TastoFrecciaGiornata,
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
        <strong style={{ fontSize: principale ? 11 : 15, lineHeight: 1.2, color: '#D8D8D8', whiteSpace: 'nowrap', letterSpacing: 0.2 }}>{etichetta}</strong>
        {oltre && (
          <span style={{ background: '#fff', color: BORDEAUX, borderRadius: 999, padding: '1px 5px', fontSize: principale ? 9 : 8.5, fontWeight: 800, lineHeight: 1.2, whiteSpace: 'nowrap' }}>+{Math.round(eccesso)}</span>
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
          color: '#fff',
          textShadow: oltre ? '-2px 0 0 #888, 2px 0 0 #888, 0 -2px 0 #888, 0 2px 0 #888, -2px -2px 0 #888, 2px -2px 0 #888, -2px 2px 0 #888, 2px 2px 0 #888, -1px 0 0 #888, 1px 0 0 #888, 0 -1px 0 #888, 0 1px 0 #888, -1px -1px 0 #888, 1px -1px 0 #888, -1px 1px 0 #888, 1px 1px 0 #888, -2px -1px 0 #888, 2px -1px 0 #888, -2px 1px 0 #888, 2px 1px 0 #888, -1px -2px 0 #888, 1px -2px 0 #888, -1px 2px 0 #888, 1px 2px 0 #888' : 'none',
        }}
      >
        {Math.round(valore)}
      </span>
      <span style={{ fontSize: principale ? 10.5 : 9.5, lineHeight: 1.2, height: 13, display: 'flex', alignItems: 'center', color: '#D8D8D8', whiteSpace: 'nowrap' }}>su {target > 0 ? Math.round(target) : '—'}</span>
      <div
        role="progressbar"
        aria-label={`${etichetta} ${Math.round(valore)} su target ${target > 0 ? Math.round(target) : 'non impostato'}`}
        aria-valuemin={0}
        aria-valuemax={target > 0 ? Math.round(target) : undefined}
        aria-valuenow={Math.round(valore)}
        style={{ width: '100%', height: 5, borderRadius: 999, padding: 1, background: oltre ? '#fff' : '#D8D8D8', boxSizing: 'border-box', marginTop: 2 }}
      >
        <div style={{ position: 'relative', height: '100%', borderRadius: 999, background: GRIGIO_SCURO, overflow: 'hidden' }}>
          <div style={{ position: 'absolute', left: 0, top: 0, width: `${percentuale}%`, height: '100%', borderRadius: 999, background: 'linear-gradient(90deg,#D8D8D8 0%,#fff 100%)' }} />
        </div>
      </div>
    </div>
  );
}


export default function GeneratoreUnico({ dati, schedeCliente, chiaveCondivisa, onChange, onAlimentiPersonalizzati, onSalvaGiornata, onEliminaGiornata, onSalvaDiario, onRinominaGiornata, gestioneCoach = false }) {
  // Regola unica data (Vincenzo 2026-12-31): il diario si apre
  // sempre sul giorno attuale Europe/Rome, anche se l'ultima
  // data vista era passata o futura. La navigazione manuale
  // sulle altre date resta possibile finché si resta in pagina;
  // a mezzanotte (o rientrando dopo) passa al nuovo giorno.
  const [oggi, setOggi] = useState(() => dataCivileRomaIso());
  const [dataSelezionata, setDataSelezionata] = useState(oggi);
  // Tendine pasti aperte/chiuse per giornata: restano come lasciate
  // anche dopo refresh (salvate in locale, vedi stato sotto). Senza
  // stato salvato per quella giornata, il primo pasto parte aperto.
  const [apertiPerGiorno, setApertiPerGiorno] = useState({});
  const aperti = apertiPerGiorno[dataSelezionata] || {};
  const setAperti = (nuovi) => setApertiPerGiorno((prec) => ({ ...prec, [dataSelezionata]: nuovi }));
  const [ricerca, setRicerca] = useState({});
  // Elenco completo risultati (lente nella barra): indice del
  // pasto aperto o null. Nessuna bozza: scegliere inserisce
  // subito come un suggerimento normale, x/fuori chiude senza
  // inserire e senza svuotare la ricerca.
  const [ricercaCompletaAperta, setRicercaCompletaAperta] = useState(null);
  const barreRicercaRef = useRef({});
  const chiudiRicercaCompleta = useCallback(() => setRicercaCompletaAperta(null), []);
  const [codiceAperto, setCodiceAperto] = useState({});
  // Recenti nascosti: si aprono solo col timer effimero accanto
  // al barcode, per pasto; secondo tocco chiude.
  const [recentiAperti, setRecentiAperti] = useState({});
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
  // Modalità della giornata selezionata: refresh sullo stesso
  // giorno la conserva; solo il cambio giorno torna MANUALE.
  const [modalita, setModalita] = useState('manuale');
  // TOTALE GIORNATA a fascia, due sole posizioni esatte
  // (Vincenzo 2026-12-29): tastiera chiusa attaccata proprio
  // sotto la barra Indietro (fixed CSS safe-area + 46px, zero
  // stacco); solo tastiera aperta attaccata proprio sotto la
  // barra di stato (safe-area + 0px). Su iOS la tastiera
  // sposta la viewport visiva (offsetTop) rispetto a quella
  // di layout a cui il fixed e ancorato: solo questa fascia
  // compensa sincronicamente con un transform diretto e
  // idempotente, offsetTop meno 46px binari a tastiera aperta (stessi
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
  // segnaposto misurato sulla fascia (sola altezza), cosi
  // nome/data, target, calendario e pasti non vengono
  // coperti e non saltano aprendo o chiudendo la tastiera.
  const [altezzaTotale, setAltezzaTotale] = useState(102);
  const totaleRef = useRef(null);
  useEffettoLayout(() => {
    const totale = totaleRef.current;
    if (!totale) return undefined;
    const misura = () => setAltezzaTotale(totale.offsetHeight);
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
  const [avvisoGeneratore, setAvvisoGeneratore] = useState('');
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
    setAvvisoGeneratore('');
    if (timerGenerazioneRef.current) {
      clearTimeout(timerGenerazioneRef.current);
      timerGenerazioneRef.current = null;
    }
  };
  const [confermaEliminaCreati, setConfermaEliminaCreati] = useState(false);
  const [giornataDuplicata, setGiornataDuplicata] = useState(null);
  const [alimentoCreatoDaEliminare, setAlimentoCreatoDaEliminare] = useState(null);
  const [confermaEliminaPasto, setConfermaEliminaPasto] = useState(null);
  const [temporanei, setTemporanei] = useState([]);
  const [scostamentoGiorni, setScostamentoGiorni] = useState(0);
  const [animazioneGiorni, setAnimazioneGiorni] = useState(false);
  const [nuovoAlimento, setNuovoAlimento] = useState({ nome: '', c: '', p: '', g: '' });
  const [erroreCreazione, setErroreCreazione] = useState('');

  // I dati del Generatore unico restano sempre: il diario è unico per
  // cliente e condiviso tra tutte le programmazioni; alimenti
  // temporanei (web/barcode usati senza salvare) e modalità
  // restano in locale sul dispositivo con chiave del cliente.
  // La data salvata non viene mai riaperta: serve solo a sapere
  // se la modalità salvata era di oggi (refresh stesso giorno
  // conserva AUTOMATICO; apertura su un altro giorno = cambio
  // giorno, quindi MANUALE). Gli alimenti
  // sono condivisi, ma il target macro è quello del periodo della
  // data selezionata: settembre mostra i macro di settembre anche
  // aprendo il diario dalla programmazione di dicembre.
  const chiaveStato = chiaveCondivisa ? `cliente:${chiaveCondivisa}` : (typeof window !== 'undefined' ? window.location.pathname : 'scheda');
  const [statoCaricato, setStatoCaricato] = useState(false);
  // Stato locale prima del paint: niente flash Colazione/giornata.
  useEffettoLayout(() => {
    // Ripristino: prima MANUALE, poi la modalità salvata solo
    // se era stata lasciata oggi (refresh stesso giorno). La
    // data si apre sempre su oggi, mai su quella salvata.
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
        if (salvato.dataSelezionata === oggi
          && (salvato.modalita === 'automatico' || salvato.modalita === 'manuale')) {
          modalitaRef.current = salvato.modalita;
          setModalita(salvato.modalita);
        }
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
        JSON.stringify({ dataSelezionata, modalita, temporanei, apertiPerGiorno }),
      );
    } catch { /* spazio locale pieno o non disponibile: i dati restano in pagina */ }
  }, [statoCaricato, chiaveStato, dataSelezionata, modalita, temporanei, apertiPerGiorno]);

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
  // Recenti separati per pasto dal diario (ultimo uso in alto,
  // ultima grammatura per alimento): lista max 8 a barra vuota
  // e mappa grammature per badge/inserimento da ricerca normale.
  const nomiPasti = pasti.map((pasto) => pasto.nome).join('|');
  const recentiPerPasto = useMemo(() => {
    const perPasto = {};
    nomiPasti.split('|').forEach((nomePasto) => {
      if (!nomePasto || perPasto[nomePasto]) return;
      const recenti = alimentiRecentiPasto(diario, nomePasto);
      perPasto[nomePasto] = {
        recenti,
        grammi: new Map(recenti.map((recente) => [chiaveNomeAlimento(recente.nome), recente.grammi])),
      };
    });
    return perPasto;
  }, [diario, nomiPasti]);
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
  const totaleGiornata = calcolaReport(
    pasti.flatMap((pasto) => pasto.alimenti || []),
    risolviAlimento,
  );

  // Giornata corrente per la freccia download SALVA: stesso schema del Generatore, nessuna costruzione doppia.
  const giornataCorrente = () => normalizzaGiornataSalvata({
    titolo: nomeRigaGiorno,
    riga: nomeRigaGiorno,
    target,
    pasti: pasti.map((pasto) => ({ pasto: pasto.nome, alimenti: pasto.alimenti || [] })),
  }, risolviAlimento);
  // SALVA grigio e disattivato con giornata vuota (zero alimenti
  // in tutti i pasti): torna bordeaux appena c'e' un alimento.
  const giornataVuota = !pasti.some((pasto) => (pasto.alimenti || []).length);
  // Duplicato identico gia in GIORNATE SALVATE: pop-up centrale
  // Annulla / Salva copia, niente salvataggio silenzioso scartato
  // dalla deduplica. Salva copia aggiunge copiaId unico e bypassa
  // la deduplica; un grammo diverso non e duplicato e salva subito.
  const salvaInGiornate = () => {
    if (giornataVuota || !onSalvaGiornata) return;
    const giornata = giornataCorrente();
    if (giornataGiaSalvata(dati.giornateAlimentari || [], giornata, risolviAlimento)) {
      setGiornataDuplicata(giornata);
      return;
    }
    onSalvaGiornata(giornata);
  };

  useEffect(() => {
    // Le tendine non si resettano cambiando giornata: ogni giornata
    // ritrova le sue aperte/chiuse come lasciate. Cambio giorno:
    // ricerche svuotate ed elenco completo chiuso.
    setRicerca({});
    setRicercaCompletaAperta(null);
    setRecentiAperti({});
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
  // Generazione AUTOMATICO sulla lista pasti della giornata:
  // ritorna i nuovi pasti o null se non c'e' nulla da ricalcolare.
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
    const { alimenti: generati, avvisi } = generaGiornataConAvvisi(perPasto, targetRef.current);
    const contatori = {};
    const nuoviPasti = pastiInput.map((pasto) => ({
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
    return { pasti: nuoviPasti, avvisi };
  };
  const eseguiGenerazione = () => {
    if (modalitaRef.current !== 'automatico') return;
    if (!targetMacroCompleto(targetRef.current)) { impostaManuale(); return; }
    const risultato = generaPastiAutomatici(pastiRef.current);
    if (risultato) {
      setAvvisoGeneratore(risultato.avvisi.join(' '));
      salvaGiornoRef.current(risultato.pasti, rigaNomeRef.current);
    }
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
      eseguiGenerazione();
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
  // Mezzanotte Europe/Rome con Generatore aperto (o rientro in
  // primo piano dopo): passa al nuovo giorno attuale, MANUALE
  // come ogni cambio giorno. Prima completa un'eventuale
  // generazione AUTOMATICO in attesa sulla giornata vecchia;
  // le modifiche al diario sono già in stato/cache e l'autosave
  // in corso continua (il componente resta montato), quindi non
  // si perde nulla. Se si sta scrivendo in un campo o il
  // calendario è aperto, il salto aspetta il controllo dopo.
  const calendarioApertoRef = useRef(calendarioAperto);
  calendarioApertoRef.current = calendarioAperto;
  useEffect(() => {
    const controllaGiornoAttuale = () => {
      const nuovoOggi = dataCivileRomaIso();
      if (!nuovoOggi || nuovoOggi === oggi) return;
      const attivo = document.activeElement;
      const staScrivendo = attivo && (attivo.tagName === 'INPUT' || attivo.tagName === 'TEXTAREA' || attivo.tagName === 'SELECT' || attivo.isContentEditable);
      if (staScrivendo || calendarioApertoRef.current) return;
      if (timerGenerazioneRef.current) {
        clearTimeout(timerGenerazioneRef.current);
        timerGenerazioneRef.current = null;
        eseguiGenerazione();
      }
      setOggi(nuovoOggi);
      setMeseCalendario(nuovoOggi);
      setDataCalendario(nuovoOggi);
      setDataProntaCalendario(null);
      cambiaGiorno(nuovoOggi);
    };
    const intervallo = setInterval(controllaGiornoAttuale, 20000);
    document.addEventListener('visibilitychange', controllaGiornoAttuale);
    window.addEventListener('pageshow', controllaGiornoAttuale);
    window.addEventListener('focus', controllaGiornoAttuale);
    return () => {
      clearInterval(intervallo);
      document.removeEventListener('visibilitychange', controllaGiornoAttuale);
      window.removeEventListener('pageshow', controllaGiornoAttuale);
      window.removeEventListener('focus', controllaGiornoAttuale);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [oggi]);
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
    setRecentiAperti(riallinea(recentiAperti));
    setRicercaCompletaAperta(null);
    salvaGiorno(pasti.filter((_, i) => i !== indice));
    programmaGenerazione();
  };

  // Inserimento unico (recenti, suggerimento ricerca, elenco
  // completo lente, web, barcode): entra con l'ultima
  // grammatura usata in quel pasto (100 g se mai usato, dose
  // etichetta invariata per gli integratori DOSE_FIX) e in
  // AUTOMATICO parte da quella grammatura e ricalcola tutto
  // dopo 500 ms, senza FIX automatico (FIX solo dose etichetta
  // o swipe). Ogni inserimento svuota la ricerca del pasto
  // (lente di nuovo pallida) e chiude l'elenco completo.
  const aggiungiAlimento = (indicePasto, alimentoDiretto) => {
    const alimento = alimentoDiretto
      || tuttiAlimenti.find((a) => a.nome.toLowerCase() === (ricerca[indicePasto] || '').trim().toLowerCase());
    if (!alimento) return;
    const doseFix = alimento.classeDose === 'DOSE_FIX' && Number(alimento.doseGrammi) > 0;
    const grammiRecenti = recentiPerPasto[pasti[indicePasto]?.nome]?.grammi.get(chiaveNomeAlimento(alimento.nome));
    const grammiFinali = grammiInserimentoAlimento(alimento, grammiRecenti);
    const voce = doseFix
      ? { ...alimento, grammi: grammiFinali, fissato: true, grammiFissati: Number(grammiFinali) }
      : { ...alimento, grammi: grammiFinali, fissato: false, grammiFissati: null };
    const nuoviPasti = pasti.map((pasto, i) => i === indicePasto
      ? { ...pasto, alimenti: [...(pasto.alimenti || []), voce] }
      : pasto);
    salvaGiorno(nuoviPasti);
    programmaGenerazione();
    setRicerca({ ...ricerca, [indicePasto]: '' });
    setRicercaCompletaAperta((aperto) => (aperto === indicePasto ? null : aperto));
  };

  const scegliAlimento = (indicePasto, alimento) => {
    if (!alimento) return;
    if (modalitaRef.current !== 'manuale') {
      aggiungiAlimento(indicePasto, alimento);
      return;
    }
    // MANUALE: inserimento diretto con l'ultima grammatura del
    // pasto (100 g se mai usato) e focus sincrono nel gesto di
    // tocco sul riquadro grammi della riga inserita (o del
    // duplicato unito), con valore selezionato e tastiera
    // numerica pronta. Digitando, aggiornaGrammi aggiorna subito
    // pasti e TOTALE GIORNATA live. Stessa regola da recenti,
    // suggerimento normale e elenco completo lente.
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

  const scegliRisultatoRicerca = (indicePasto, nome) => {
    if (!nome) return;
    scegliAlimento(indicePasto, tuttiAlimenti.find((a) => a.nome.toLowerCase() === nome.toLowerCase()));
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

  // Elenco completo lente: TUTTI i risultati di cercaAlimenti
  // per le lettere digitate, senza il limite 8 dei suggerimenti
  // normali (firma cercaAlimenti(ricerca, alimenti, limite=8):
  // limite = dimensione database, come Database alimenti).
  // Badge sola grammatura solo se l'alimento e gia stato usato
  // in quel pasto (dose etichetta per DOSE_FIX); valori della
  // riga calcolati su quella grammatura, come in anteprima.
  const grammiBadgePasto = (nomePasto, alimento) => {
    const grammiRecenti = recentiPerPasto[nomePasto]?.grammi.get(chiaveNomeAlimento(alimento.nome));
    return grammiRecenti === undefined ? undefined : grammiInserimentoAlimento(alimento, grammiRecenti);
  };
  const valoriConGrammi = (alimento, grammi) => testoValori(calcolaTotaliAlimenti([{ ...alimento, grammi }]));
  const pastoRicercaCompleta = ricercaCompletaAperta !== null ? pasti[ricercaCompletaAperta] : null;
  const testoRicercaCompleta = pastoRicercaCompleta ? (ricerca[ricercaCompletaAperta] || '').trim() : '';
  const risultatiRicercaCompleta = testoRicercaCompleta
    ? cercaAlimenti(testoRicercaCompleta, tuttiAlimenti, tuttiAlimenti.length)
      .map((risultato) => ({ ...risultato, grammiBadge: grammiBadgePasto(pastoRicercaCompleta.nome, risultato.alimento) }))
    : [];


  return (
    <div>
      <div aria-hidden="true" className="segnaposto-totale-giornata" style={{ height: altezzaTotale }} />
      <div ref={totaleRef} className="totale-giornata-fisso">
      <BoxTotali
        style={{
          marginBottom: 0,
          background: GRADIENTE,
          color: '#fff',
          border: 'none',
          borderRadius: 0,
          padding: '11px 24px',
        }}
      >
        <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
          <strong style={{ color: '#fff', fontSize: 12.5, whiteSpace: 'nowrap' }}>TOTALE GIORNATA</strong>
          <button type="button" data-bounce="1" onClick={() => setReportAperto(true)} aria-expanded={reportAperto} style={{ pointerEvents: 'auto', flex: '0 0 auto', width: 'auto', background: 'transparent', color: '#fff', border: '1px solid #fff', borderRadius: 'var(--radius-tasto)', padding: '2px 8px', fontWeight: 700, fontSize: 10.5, lineHeight: 1, cursor: 'pointer' }}>REPORT</button>
          <span style={{ marginLeft: 'auto', color: '#D8D8D8', fontSize: 10.5, fontWeight: 400, whiteSpace: 'nowrap' }}>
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
              <div style={{ color: '#D8D8D8', fontSize: 11, marginTop: 6, textAlign: 'center' }}>
                Scarto: K{formattaScartoPreciso(totaleGiornata.kcal - target.kcal)}{'  '}C{formattaScartoPreciso(totaleGiornata.c - target.c)}{'  '}P{formattaScartoPreciso(totaleGiornata.p - target.p)}{'  '}G{formattaScartoPreciso(totaleGiornata.g - target.g)}
              </div>
            )}
          </>
        )}
      </BoxTotali>
      </div>

      <NomeDataProgrammazione dati={dati} />
      {/* Variante A: campi liberi, niente riquadro né titoli. */}
      <div>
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
                  background: modalita === valore ? GRADIENTE : '#fff',
                  color: modalita === valore ? '#fff' : BORDEAUX,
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
          {modalita === 'automatico' && avvisoGeneratore && (
            <div role="alert" style={{ border: `1px solid ${BORDEAUX}`, background: GRIGIO_FONDO, color: BORDEAUX, borderRadius: 8, padding: '8px 10px', fontSize: 12, fontWeight: 700, marginBottom: 10 }}>{avvisoGeneratore}</div>
          )}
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
                background: dataSelezionata === oggi ? '#fff' : GRADIENTE,
                border: dataSelezionata === oggi ? `1px solid ${GRIGIO_MEDIO}` : '1px solid transparent',
                borderRadius: 'var(--radius-tasto)',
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

        <div aria-hidden="true" className="separatore-generatore" />
      </div>

      {pasti.map((pasto, indicePasto) => {
        const aperto = !!aperti[indicePasto];
        const totalePasto = calcolaTotaliAlimenti(pasto.alimenti || []);
        const testoRicerca = (ricerca[indicePasto] || '').trim();
        const suggerimenti = testoRicerca
          ? cercaAlimenti(testoRicerca, tuttiAlimenti, 8)
          : [];
        // Recenti del pasto nascosti: compaiono solo col timer
        // effimero accanto al barcode (secondo tocco chiude),
        // max 8, esclusi quelli gia presenti in questo pasto.
        const presenti = new Set((pasto.alimenti || []).map((a) => chiaveNomeAlimento(a.nome)));
        const recentiDisponibili = (recentiPerPasto[pasto.nome]?.recenti || [])
          .filter((recente) => !presenti.has(chiaveNomeAlimento(recente.nome)))
          .slice(0, MAX_RECENTI_PASTO);
        const recentiApertoPasto = !!recentiAperti[indicePasto] && !testoRicerca;
        const recentiVisibili = recentiApertoPasto ? recentiDisponibili : [];
        return (
          <div key={`${pasto.nome}-${indicePasto}`} data-indice-pasto={indicePasto} className="pasto-generatore tendina-pillola-riquadro">
            <IntestazionePasto
              titolo={pasto.nome}
              aperto={aperto}
              onToggle={() => {
                if (aperto && ricercaCompletaAperta === indicePasto) setRicercaCompletaAperta(null);
                if (aperto) setRecentiAperti({ ...recentiAperti, [indicePasto]: false });
                setAperti({ ...aperti, [indicePasto]: !aperto });
              }}
              totale={<span style={{ color: '#000', fontSize: 10.5, whiteSpace: 'nowrap' }}><ValoriKCPG valori={totalePasto} /></span>}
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

                {/* Barcode nello slot sinistro ex tasto + (stessa
                    funzione scanner), timer effimero 13px dentro la
                    barra a sinistra accanto al barcode (recenti
                    nascosti, secondo tocco chiude), lente piccola
                    con + a destra dentro la barra: pallida a barra
                    vuota, bordeaux piena digitando, apre tutti i
                    risultati. Barra stessa misura. */}
                <div style={{ display: 'flex', gap: 5, marginTop: (pasto.alimenti || []).length ? 7 : 0 }}>
                  <IconaCodiceABarre
                    slotSinistro
                    label={`Codice a barre ${pasto.nome}`}
                    ariaExpanded={!!codiceAperto[indicePasto]}
                    onClick={() => {
                      setRicercaCompletaAperta(null);
                      setCodiceAperto(codiceAperto[indicePasto] ? {} : { [indicePasto]: true });
                    }}
                  />
                  <div
                    ref={(elemento) => {
                      if (elemento) barreRicercaRef.current[indicePasto] = elemento;
                      else delete barreRicercaRef.current[indicePasto];
                    }}
                    data-ricerca-completa={indicePasto}
                    style={{ flex: 1, minWidth: 0, display: 'flex' }}
                  >
                    <CampoRicerca
                      conIconaDestra
                      conIconaSinistra
                      placeholder="Cerca alimento…"
                      valore={ricerca[indicePasto] || ''}
                      onCambia={(testo) => {
                        setRicerca({ ...ricerca, [indicePasto]: testo });
                        if (testo.trim()) setRecentiAperti({ ...recentiAperti, [indicePasto]: false });
                        if (!testo.trim() && ricercaCompletaAperta === indicePasto) setRicercaCompletaAperta(null);
                      }}
                      ariaLabel={`Cerca alimento ${pasto.nome}`}
                    >
                      <TastoTimerRecenti
                        attiva={!testoRicerca && recentiDisponibili.length > 0}
                        aperta={recentiApertoPasto}
                        nomePasto={pasto.nome}
                        onClick={() => setRecentiAperti({ ...recentiAperti, [indicePasto]: !recentiAperti[indicePasto] })}
                      />
                      <TastoLenteRicerca
                        attiva={!!testoRicerca}
                        aperta={ricercaCompletaAperta === indicePasto}
                        nomePasto={pasto.nome}
                        onClick={() => {
                          if (!testoRicerca) return;
                          setRicercaCompletaAperta(ricercaCompletaAperta === indicePasto ? null : indicePasto);
                        }}
                      />
                    </CampoRicerca>
                  </div>
                </div>

                <CodiceABarre aperto={!!codiceAperto[indicePasto]} setAperto={(v) => setCodiceAperto({ ...codiceAperto, [indicePasto]: v })} onUsa={(alimento, salva) => usaAlimentoEsterno(indicePasto, alimento, salva)} />
                {recentiVisibili.length > 0 && (
                  <div style={{ marginTop: 7 }}>
                    <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 8, marginBottom: 5 }}>
                      <strong style={{ color: BORDEAUX, fontSize: 11.5, letterSpacing: 0.3 }}>RECENTI · {pasto.nome}</strong>
                      <span style={{ color: GRIGIO_SCURO, fontSize: 10.5 }}>ultimo uso ↓</span>
                    </div>
                    <div
                      data-recenti-pasto={pasto.nome}
                      style={{ display: 'flex', flexDirection: 'column', gap: 4, maxHeight: 224, overflowY: 'auto', overscrollBehavior: 'contain', WebkitOverflowScrolling: 'touch', paddingRight: 2, boxSizing: 'border-box' }}
                    >
                      {recentiVisibili.map((recente) => {
                        const alimento = tuttiAlimenti.find((a) => chiaveNomeAlimento(a.nome) === chiaveNomeAlimento(recente.nome)) || recente.alimento;
                        const grammiBadge = grammiInserimentoAlimento(alimento, recente.grammi);
                        return (
                          <SuggerimentoAlimento
                            key={recente.nome}
                            nome={alimento.nome}
                            valori={valoriConGrammi(alimento, grammiBadge)}
                            grammiBadge={grammiBadge}
                            onClick={() => scegliAlimento(indicePasto, alimento)}
                          />
                        );
                      })}
                    </div>
                  </div>
                )}
                {testoRicerca && (
                  <div style={{ display: 'flex', flexDirection: 'column', gap: 4, marginTop: 5 }}>
                    {suggerimenti.map(({ alimento: a, motivo }) => {
                      const grammiBadge = grammiBadgePasto(pasto.nome, a);
                      return (
                        <SuggerimentoAlimento
                          key={a.nome}
                          nome={a.nome}
                          motivo={motivo}
                          valori={grammiBadge === undefined ? testoValoriAlimento(a) : valoriConGrammi(a, grammiBadge)}
                          grammiBadge={grammiBadge}
                          onClick={() => scegliRisultatoRicerca(indicePasto, a.nome)}
                        />
                      );
                    })}
                    <CercaSulWeb ricerca={testoRicerca} onUsa={(alimento, salva) => usaAlimentoEsterno(indicePasto, alimento, salva)} />
                  </div>
                )}
              </div>
            </Tendina>
          </div>
        );
      })}

      {pastoRicercaCompleta && testoRicercaCompleta && (
        <PopupRisultatiRicerca
          indicePasto={ricercaCompletaAperta}
          nomePasto={pastoRicercaCompleta.nome}
          testo={testoRicercaCompleta}
          risultati={risultatiRicercaCompleta}
          barreRicercaRef={barreRicercaRef}
          onScegli={(nome) => scegliRisultatoRicerca(ricercaCompletaAperta, nome)}
          onChiudi={chiudiRicercaCompleta}
        />
      )}

      {/* Riga intatta a 30px: Aggiungi/Crea si restringono e a
          destra la freccia download SALVA (icona 17, SALVA 8)
          sta nei 30px visivi; area tocco 44x44 con margini
          verticali negativi, senza inspessire la riga. */}
      <div style={{ display: 'flex', gap: 8, alignItems: 'center', height: 30 }}>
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
        {onSalvaGiornata && (
          <TastoFrecciaGiornata
            direzione="download"
            etichetta="SALVA"
            dimensioneIcona={17}
            dimensioneTesto={8}
            disabilitato={giornataVuota}
            data-bounce="1"
            aria-label="Salva in giornate"
            onClick={salvaInGiornate}
            style={{ flex: '0 0 44px', width: 44, height: 44, marginTop: -7, marginBottom: -7 }}
          />
        )}
      </div>
      <GiornateSalvate
        giornate={dati.giornateAlimentari || []}
        risolviAlimento={risolviAlimento}
        onElimina={onEliminaGiornata}
        onRinomina={onRinominaGiornata}
        onSalvaDiario={onSalvaDiario ? (giornata, data) => {
          // CARICA sulla stessa data del diario aperto: resta
          // MANUALE, grammature/FIX intatti, nessuna rigenerazione.
          if (data === dataSelezionata) impostaManuale();
          onSalvaDiario(giornata, data);
        } : undefined}
        dataIniziale={dataSelezionata}
        style={{ marginTop: 8 }}
      />

      {giornataDuplicata && (
        <ConfermaCentrale
          titolo="Giornata già salvata"
          sottotitolo="Questa giornata è già in GIORNATE SALVATE. Vuoi salvarne un’altra copia?"
          testoConferma="Salva copia"
          onAnnulla={() => setGiornataDuplicata(null)}
          onConferma={() => { const giornata = giornataDuplicata; setGiornataDuplicata(null); onSalvaGiornata(copiaGiornataSalvata(giornata)); }}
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
