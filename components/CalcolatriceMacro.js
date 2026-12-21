'use client';

import { useEffect, useMemo, useRef, useState } from 'react';
import { formattaData, kcalDaMacro } from '../lib/scheda';
import Tendina from './Tendina';
import { ALIMENTI, cercaAlimenti } from './GeneratoreAlimentare';
import CercaSulWeb from './CercaSulWeb';
import CodiceABarre, { IconaCodiceABarre } from './CodiceABarre';
import { arricchisciAlimento, calcolaReport } from '../lib/nutrienti';
import ReportGenerale from './ReportGenerale';
import { righeMacroSnapshot, snapshotTargetMacro, snapshotTargetValido } from '../lib/diario-condiviso';
import SwipeElimina from './SwipeElimina';

const PASTI_BASE = ['COLAZIONE', 'PRANZO', 'CENA', 'SPUNTINO'];
const GIORNI = ['LUN', 'MAR', 'MER', 'GIO', 'VEN', 'SAB', 'DOM'];
const GRADIENTE = 'linear-gradient(90deg,#3a0000 0%,#4d0000 22%,#4d0000 78%,#3a0000 100%)';

// Clic su grammatura o barra Cerca alimento: seleziona tutto il
// testo presente, così si scrive subito sopra quello già inserito.
function selezionaGrammatura(e) {
  const campoGrammi = e.currentTarget;
  requestAnimationFrame(() => {
    try {
      campoGrammi.select();
      campoGrammi.setSelectionRange(0, campoGrammi.value.length);
    } catch { /* selezione non disponibile: il campo resta modificabile */ }
  });
}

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

function valoriAlimento(alimento) {
  const fattore = (parseFloat(String(alimento.grammi).replace(',', '.')) || 0) / 100;
  return {
    kcal: (parseFloat(alimento.kcal) || 0) * fattore,
    c: (parseFloat(alimento.c) || 0) * fattore,
    p: (parseFloat(alimento.p) || 0) * fattore,
    g: (parseFloat(alimento.g) || 0) * fattore,
  };
}

function sommaValori(alimenti) {
  return (alimenti || []).reduce((totale, alimento) => {
    const valori = valoriAlimento(alimento);
    return {
      kcal: totale.kcal + valori.kcal,
      c: totale.c + valori.c,
      p: totale.p + valori.p,
      g: totale.g + valori.g,
    };
  }, { kcal: 0, c: 0, p: 0, g: 0 });
}

function testoValori(valori) {
  return `K${Math.round(valori.kcal)}  C${Math.round(valori.c)}  P${Math.round(valori.p)}  G${Math.round(valori.g)}`;
}

// Totali: lettere K C P G in grassetto, valori numerici non in grassetto.
function ValoriTotali({ valori }) {
  return (
    <>
      <strong>K</strong>{Math.round(valori.kcal)}{'  '}
      <strong>C</strong>{Math.round(valori.c)}{'  '}<strong>P</strong>{Math.round(valori.p)}{'  '}<strong>G</strong>{Math.round(valori.g)}
    </>
  );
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

// Database alimenti consultabile: per ogni alimento tutti i valori
// del Report generale, per 100g.
function fmtValore(v, decimali = 1) {
  const n = parseFloat(v) || 0;
  return n.toLocaleString('it-IT', { minimumFractionDigits: 0, maximumFractionDigits: decimali });
}

function ValoriDatabase({ alimento }) {
  const a = arricchisciAlimento(alimento);
  const kcalMacro = (parseFloat(a.c) || 0) * 4 + (parseFloat(a.p) || 0) * 4 + (parseFloat(a.g) || 0) * 9;
  const righe = [
    ['Calorie', `${fmtValore(a.kcal, 0)} kcal`],
    ['Carboidrati', `${fmtValore(a.c)} g`],
    ['di cui zuccheri', `${fmtValore(a.zuccheri)} g`, true],
    ['Proteine', `${fmtValore(a.p)} g`],
    ['di cui nobili', `${fmtValore(a.proteineNobili)} g`, true],
    ['Grassi', `${fmtValore(a.g)} g`],
    ['di cui saturi', `${fmtValore(a.grassiSaturi)} g`, true],
    ['Fibre', `${fmtValore(a.fibre)} g`],
    ['Sodio', `${fmtValore(a.sodioMg, 0)} mg`],
    ['Potassio', `${fmtValore(a.potassioMg, 0)} mg`],
    ['Rapporto carboidrati / grassi', (parseFloat(a.g) || 0) > 0 ? fmtValore((parseFloat(a.c) || 0) / (parseFloat(a.g) || 0)) : '—'],
    ['Ripartizione macro', kcalMacro > 0
      ? `C ${fmtValore(((parseFloat(a.c) || 0) * 4 / kcalMacro) * 100, 0)}% · P ${fmtValore(((parseFloat(a.p) || 0) * 4 / kcalMacro) * 100, 0)}% · G ${fmtValore(((parseFloat(a.g) || 0) * 9 / kcalMacro) * 100, 0)}%`
      : '—'],
  ];
  return (
    <div style={{ border: '1px solid #ccc', borderRadius: 8, background: 'rgba(255,255,255,.55)', padding: '8px 10px', marginBottom: 8, contentVisibility: 'auto' }}>
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'baseline', gap: 8 }}>
        <strong style={{ color: '#4d0000', fontSize: 15 }}>{a.nome}</strong>
        <span style={{ color: '#666', fontSize: 11, whiteSpace: 'nowrap' }}>per 100g{a.fonte === 'CREA' ? ' · CREA' : ''}{a.extraStimati ? ' · valori extra stimati' : ''}</span>
      </div>
      <div style={{ marginTop: 4 }}>
        {righe.map(([etichetta, valore, sottovoce]) => (
          <div key={etichetta} style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 10, padding: '3px 2px', borderBottom: '1px solid #e2e2e2', fontSize: sottovoce ? 12 : 13 }}>
            {sottovoce
              ? <span style={{ color: '#000', fontWeight: 400, marginLeft: 18 }}>{etichetta}</span>
              : <strong style={{ color: '#000' }}>{etichetta}</strong>}
            <span style={{ color: '#4d0000', whiteSpace: 'nowrap', fontWeight: sottovoce ? 400 : undefined }}>{valore}</span>
          </div>
        ))}
      </div>
    </div>
  );
}

export default function CalcolatriceMacro({ dati, schedeCliente, chiaveCondivisa, onChange, onAlimentiPersonalizzati, onSalvaGiornate, onEliminaGiornate, onSalvaDiario, onRinominaGiornate }) {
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
  const [creaAperto, setCreaAperto] = useState(false);
  const [reportAperto, setReportAperto] = useState(false);
  const [databaseAperto, setDatabaseAperto] = useState(false);
  const [giornateAperte, setGiornateAperte] = useState(false);
  const [giornataDiario, setGiornataDiario] = useState(null);
  const [calendarioDiario, setCalendarioDiario] = useState(null);
  const [confermaDiario, setConfermaDiario] = useState(null);
  const [giornataDaEliminare, setGiornataDaEliminare] = useState(null);
  const [giornataDaRinominare, setGiornataDaRinominare] = useState(null);
  const [nuovoNomeGiornata, setNuovoNomeGiornata] = useState('');
  const [ricercaDatabase, setRicercaDatabase] = useState('');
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
      const salvato = JSON.parse(
        window.localStorage.getItem(`calcolatrice-stato:${chiaveStato}`)
        || window.localStorage.getItem(`calcolatrice-stato:${window.location.pathname}`)
        || 'null',
      );
      if (salvato && typeof salvato === 'object') {
        if (/^\d{4}-\d{2}-\d{2}$/.test(salvato.dataSelezionata || '')) setDataSelezionata(salvato.dataSelezionata);
        if (Array.isArray(salvato.temporanei)) setTemporanei(salvato.temporanei.filter((a) => a && a.nome));
        if (salvato.apertiPerGiorno && typeof salvato.apertiPerGiorno === 'object') {
          const puliti = {};
          for (const [data, valori] of Object.entries(salvato.apertiPerGiorno)) {
            if (!/^\d{4}-\d{2}-\d{2}$/.test(data) || !valori || typeof valori !== 'object') continue;
            puliti[data] = Object.fromEntries(
              Object.entries(valori).filter(([i, v]) => /^\d+$/.test(i) && typeof v === 'boolean'),
            );
          }
          setApertiPerGiorno(puliti);
        }
      }
    } catch { /* stato locale illeggibile: si riparte da oggi */ }
    try {
      const database = JSON.parse(window.sessionStorage.getItem(`calcolatrice-database:${chiaveStato}`) || window.sessionStorage.getItem(`calcolatrice-database:${window.location.pathname}`) || 'null');
      if (database && typeof database === 'object') {
        if (database.aperto === true) setDatabaseAperto(true);
        if (typeof database.ricerca === 'string') setRicercaDatabase(database.ricerca);
      }
    } catch { /* stato Database illeggibile: resta chiuso */ }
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
  // Refresh dentro Database alimenti: al ricaricamento si resta nella
  // pagina Database, con la stessa ricerca. Torna ai macro lo chiude e
  // riporta in Calcolatrice sulla stessa giornata.
  useEffect(() => {
    if (!statoCaricato) return;
    try {
      window.sessionStorage.setItem(
        `calcolatrice-database:${chiaveStato}`,
        JSON.stringify({ aperto: databaseAperto, ricerca: ricercaDatabase }),
      );
    } catch { /* sessione non disponibile: Database resta in pagina */ }
  }, [statoCaricato, chiaveStato, databaseAperto, ricercaDatabase]);

  const diario = dati.diarioAlimentare || {};
  const alimentiPersonalizzati = dati.alimentiPersonalizzati || [];
  const tuttiAlimenti = [...new Map([...ALIMENTI, ...alimentiPersonalizzati.map(arricchisciAlimento), ...temporanei.map(arricchisciAlimento)].map((a) => [a.nome.toLowerCase(), a])).values()];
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
    c: parseFloat(riga.carboidrati) || 0,
    p: parseFloat(riga.proteine) || 0,
    g: parseFloat(riga.grassi) || 0,
  };
  target.kcal = kcalDaMacro(target.p, target.c, target.g) || parseFloat(riga.target) || 0;

  // Stesso calcolo del Report generale: KCPG dallo snapshot del diario,
  // sodio/potassio dagli extra salvati o dal database aggiornato.
  const totaleGiornata = calcolaReport(
    pasti.flatMap((pasto) => pasto.alimenti || []),
    (nome) => tuttiAlimenti.find((a) => a.nome.toLowerCase() === String(nome || '').toLowerCase()),
  );

  useEffect(() => {
    // Le tendine non si resettano cambiando giornata: ogni giornata
    // ritrova le sue aperte/chiuse come lasciate.
    setRicerca({});
    setGrammi({});
  }, [dataSelezionata]);

  const salvaGiorno = (nuoviPasti, rigaNome = riga.nome || '') => {
    // Ogni salvataggio fissa nella giornata lo snapshot obiettivo del
    // suo periodo, così resta storico anche se in futuro cambia la
    // programmazione aperta o il coach modifica quella scheda.
    const targetMacro = snapshotGiorno
      ? { ...snapshotGiorno, rigaNome }
      : undefined;
    onChange({
      ...diario,
      [dataSelezionata]: { rigaNome, ...(targetMacro ? { targetMacro } : {}), pasti: nuoviPasti },
    });
  };

  const selezionaRiga = (indice) => {
    salvaGiorno(pasti, righe[indice]?.nome || '');
  };

  const aggiungiPasto = () => {
    const nuoviPasti = [...pasti, { nome: 'SPUNTINO EXTRA', alimenti: [] }];
    setAperti({ ...aperti, [nuoviPasti.length - 1]: true });
    salvaGiorno(nuoviPasti);
  };

  const eliminaPasto = (indice) => {
    // Riallinea le tendine agli indici dopo la rimozione del pasto.
    const riallineati = {};
    pasti.forEach((_, i) => {
      if (i === indice) return;
      riallineati[i > indice ? i - 1 : i] = !!aperti[i];
    });
    setAperti(riallineati);
    salvaGiorno(pasti.filter((_, i) => i !== indice));
  };

  // Clic sull'alimento (ricerca, elenco +, web o barcode): entra
  // subito nella selezione del pasto, senza tasto di conferma.
  // Grammatura: quella scritta nel campo g, altrimenti 100g
  // (modificabile poi nella riga dell'alimento inserito).
  const aggiungiAlimento = (indicePasto, alimentoDiretto) => {
    const alimento = alimentoDiretto
      || tuttiAlimenti.find((a) => a.nome.toLowerCase() === (ricerca[indicePasto] || '').trim().toLowerCase());
    const quantita = parseFloat(String(grammi[indicePasto] || '100').replace(',', '.')) || 0;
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
    salvaGiorno(nuoviPasti);
  };

  const numero = (v) => parseFloat(String(v).replace(',', '.')) || 0;
  const kcalNuovoAlimento = Math.round(numero(nuovoAlimento.c) * 4 + numero(nuovoAlimento.p) * 4 + numero(nuovoAlimento.g) * 9);

  const salvaAlimentoCreato = () => {
    const nome = nuovoAlimento.nome.trim();
    if (!nome) { setErroreCreazione('Scrivi il nome dell\'alimento.'); return; }
    const alimento = arricchisciAlimento({ nome, kcal: kcalNuovoAlimento, c: numero(nuovoAlimento.c), p: numero(nuovoAlimento.p), g: numero(nuovoAlimento.g) });
    const altri = alimentiPersonalizzati.filter((a) => a.nome.toLowerCase() !== nome.toLowerCase());
    if (onAlimentiPersonalizzati) onAlimentiPersonalizzati([...altri, alimento]);
    setNuovoAlimento({ nome: '', c: '', p: '', g: '' });
    setErroreCreazione('');
  };

  const eliminaAlimentoCreato = (nome) => {
    if (onAlimentiPersonalizzati) onAlimentiPersonalizzati(alimentiPersonalizzati.filter((a) => a.nome !== nome));
  };

  const eliminaTuttiAlimentiCreati = () => {
    if (!window.confirm('Eliminare tutti gli alimenti creati?')) return;
    if (onAlimentiPersonalizzati) onAlimentiPersonalizzati([]);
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
  const alimentiOrdinati = [...tuttiAlimenti].sort((a, b) => a.nome.localeCompare(b.nome, 'it'));

  const apriCalendario = () => {
    setMeseCalendario(dataSelezionata);
    setDataCalendario(dataSelezionata);
    setRicercaData('');
    setErroreData('');
    setCalendarioAperto(true);
  };

  const cercaData = () => {
    const testo = ricercaData.trim();
    let data = null;
    let m = testo.match(/^(\d{1,2})[-\/.](\d{1,2})[-\/.](\d{4})$/);
    if (m) data = new Date(Number(m[3]), Number(m[2]) - 1, Number(m[1]));
    else {
      m = testo.match(/^(\d{4})-(\d{1,2})-(\d{1,2})$/);
      if (m) data = new Date(Number(m[1]), Number(m[2]) - 1, Number(m[3]));
    }
    if (!data || Number.isNaN(data.getTime())) {
      setErroreData('Data non valida: usa GG-MM-AAAA.');
      return;
    }
    // Controlla che giorno/mese esistano davvero (es. 31-02 non deve slittare a marzo).
    const parti = testo.includes('-') && testo.split('-')[0].length === 4
      ? testo.split('-').map(Number).reverse()
      : testo.split(/[-\/.]/).map(Number);
    if (data.getDate() !== parti[0] || data.getMonth() + 1 !== parti[1] || data.getFullYear() !== parti[2]) {
      setErroreData('Data non valida: usa GG-MM-AAAA.');
      return;
    }
    setErroreData('');
    setDataCalendario(isoData(data));
    setMeseCalendario(isoData(data));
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
  const giorniNelMese = new Date(meseCalendarioData.getFullYear(), meseCalendarioData.getMonth() + 1, 0).getDate();
  const celleCalendario = Array.from(
    { length: Math.ceil((offsetCalendario + giorniNelMese) / 7) * 7 },
    (_, i) => aggiungiGiorni(primoDelMese, i - offsetCalendario),
  );
  const totaleDataCalendario = sommaValori((diario[dataCalendario]?.pasti || []).flatMap((pasto) => pasto.alimenti || []));
  const meseCalendarioTesto = meseCalendarioData.toLocaleDateString('it-IT', { month: 'long', year: 'numeric' });

  const titolo = { margin: 0, background: GRADIENTE, color: '#fff', fontWeight: 700, fontSize: 12, padding: '5px 9px' };
  const riquadro = { border: '2px solid #4d0000', borderRadius: 8, marginBottom: 8, overflow: 'hidden', background: 'rgba(255,255,255,.55)' };
  const corpo = { padding: 8 };
  const campo = { fontSize: 16, padding: '2px 8px', background: '#fff', color: '#000', boxSizing: 'border-box' };

  return (
    <div>
      <div style={riquadro}>
        <h2 style={titolo}>CALCOLATRICE MACRO</h2>
        <div style={corpo}>
          <div style={{ display: 'flex', alignItems: 'center', gap: 6, marginBottom: 6 }}>
            <button type="button" aria-label="Settimana precedente" onClick={() => setDataSelezionata(isoData(aggiungiGiorni(dataCorrente, -7)))} style={{ background: 'none', border: 'none', color: '#4d0000', fontWeight: 800, fontSize: 18, cursor: 'pointer', padding: '0 2px' }}>‹</button>
            <button type="button" onClick={apriCalendario} aria-label="Apri calendario completo" style={{ flex: 1, textAlign: 'center', fontWeight: 700, fontSize: 12.5, color: '#4d0000', textTransform: 'capitalize', background: 'none', border: 'none', cursor: 'pointer', padding: 2 }}>{meseAnno} ▾</button>
            <button type="button" aria-label="Settimana successiva" onClick={() => setDataSelezionata(isoData(aggiungiGiorni(dataCorrente, 7)))} style={{ background: 'none', border: 'none', color: '#4d0000', fontWeight: 800, fontSize: 18, cursor: 'pointer', padding: '0 2px' }}>›</button>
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
                <div key={`bianco-${iso}`} style={{ position: 'absolute', top: '50%', left: sinistra, width: '13%', height: 46, transform: `translate(-50%, -50%) scale(${1.08 - 0.14 * distanza})`, transition: transizione, background: '#fff', border: iso === oggi ? '2px solid #4d0000' : '1px solid #ccc', borderRadius: 7, zIndex: 1 }} />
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
                border: dataSelezionata === oggi ? '1px solid #999' : '1px solid transparent',
                borderRadius: 6,
                color: dataSelezionata === oggi ? '#999' : '#fff',
                WebkitTextFillColor: dataSelezionata === oggi ? '#999' : '#fff',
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
                <button
                  key={i}
                  type="button"
                  onClick={() => selezionaRiga(i)}
                  style={{
                    textAlign: 'left',
                    background: '#fff',
                    border: i === rigaIdx ? '6px solid #4d0000' : '1px solid #ccc',
                    borderRadius: 6,
                    padding: '6px 9px',
                    fontSize: 13,
                    cursor: 'pointer',
                    color: '#000',
                  }}
                >
                  <strong style={{ color: '#4d0000' }}>{righe.length === 1 && (!r.nome || r.nome.trim().toLowerCase() === 'riga') ? '•' : (r.nome || 'Riga')}</strong>{'  '}
                  <strong>K</strong>{kcalDaMacro(r.proteine, r.carboidrati, r.grassi) || r.target || '—'}{'  '}
                  <strong>C</strong>{r.carboidrati || '—'}{'  '}<strong>P</strong>{r.proteine || '—'}{'  '}<strong>G</strong>{r.grassi || '—'}
                </button>
              ))}
            </div>
          ) : (
            <div style={{ fontSize: 12.5, color: '#666' }}>Nessuna riga macro nella scheda: chiedi al coach di inserirla.</div>
          )}
        </div>
      </div>

      <div
        style={{
          position: 'sticky',
          top: 50,
          zIndex: 4,
          background: '#e6e6e6',
          border: '2px solid #b4b4b4',
          borderRadius: 8,
          marginBottom: 8,
          padding: 8,
          color: '#000',
        }}
      >
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'baseline', gap: 8 }}>
          <strong style={{ color: '#4d0000', fontSize: 12.5, whiteSpace: 'nowrap' }}>TOTALE GIORNATA</strong>
          <span style={{ color: '#000', fontSize: 10.5, fontWeight: 400, whiteSpace: 'nowrap' }}>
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
      </div>

      {pasti.map((pasto, indicePasto) => {
        const aperto = !!aperti[indicePasto];
        const totalePasto = sommaValori(pasto.alimenti || []);
        const testoRicerca = (ricerca[indicePasto] || '').trim();
        const suggerimenti = testoRicerca
          ? cercaAlimenti(testoRicerca, tuttiAlimenti, 8)
          : [];
        return (
          <div key={`${pasto.nome}-${indicePasto}`} style={riquadro}>
            <div style={{ background: GRADIENTE, color: '#fff', display: 'flex', alignItems: 'center', paddingRight: 8 }}>
              <button
                type="button"
                onClick={() => setAperti({ ...aperti, [indicePasto]: !aperto })}
                style={{ flex: 1, minWidth: 0, textAlign: 'left', background: 'none', border: 'none', color: '#fff', fontWeight: 700, fontSize: 12, padding: '5px 9px', cursor: 'pointer' }}
              >
                {aperto ? '▾' : '▸'} {pasto.nome}
              </button>
              {!aperto && <span style={{ fontSize: 10.5, whiteSpace: 'nowrap' }}>{testoValori(totalePasto)}</span>}
              {pasto.nome === 'SPUNTINO EXTRA' && (
                <button type="button" aria-label="Elimina spuntino extra" onClick={() => eliminaPasto(indicePasto)} style={{ background: 'none', border: 'none', color: '#fff', fontSize: 14, fontWeight: 800, cursor: 'pointer', padding: '0 0 0 7px' }}>×</button>
              )}
            </div>
            <Tendina aperto={aperto}>
              <div style={corpo}>
                {(pasto.alimenti || []).map((alimento, indiceAlimento) => (
                  <SwipeElimina
                    key={indiceAlimento}
                    etichetta={alimento.nome}
                    onElimina={() => eliminaAlimento(indicePasto, indiceAlimento)}
                    stilePrimoPiano={{ display: 'flex', alignItems: 'center', gap: 6, fontSize: 13, lineHeight: 1.15, padding: '1px 4px', background: 'transparent', borderRadius: 6 }}
                  >
                    <span style={{ flex: 1, minWidth: 0, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
                      {alimento.nome}
                    </span>
                    <span style={{ fontSize: 9, color: '#777', whiteSpace: 'nowrap', flex: '0 0 auto' }}>{testoValori(valoriAlimento(alimento))}</span>
                    <span style={{ display: 'inline-flex', alignItems: 'center', gap: 2, flex: '0 0 auto' }}>
                      <input
                        value={alimento.grammi}
                        onFocus={selezionaGrammatura}
                        onClick={selezionaGrammatura}
                        onChange={(e) => aggiornaGrammi(indicePasto, indiceAlimento, e.target.value)}
                        inputMode="decimal"
                        aria-label={`Grammi ${alimento.nome}`}
                        style={{ fontSize: 11, height: 16, lineHeight: 1, padding: '0 2px', width: 44, flex: '0 0 44px', textAlign: 'center', background: 'transparent', color: '#000', border: '2px solid #4d0000', borderRadius: 3, boxSizing: 'border-box', fontWeight: 700 }}
                      />
                      <span style={{ fontSize: 11 }}>g</span>
                    </span>
                  </SwipeElimina>
                ))}

                <div style={{ display: 'flex', gap: 5, marginTop: (pasto.alimenti || []).length ? 7 : 0 }}>
                  <select
                    value=""
                    onChange={(e) => scegliAlimento(indicePasto, e.target.value)}
                    style={{ ...campo, padding: '2px 4px', width: 36, flex: '0 0 36px', height: 31, fontSize: 14, fontWeight: 800, textAlign: 'center' }}
                    aria-label={`Aggiungi alimento ${pasto.nome}`}
                  >
                    <option value="">+</option>
                    {alimentiOrdinati.map((a) => (
                      <option key={a.nome} value={a.nome}>{a.nome} — K{a.kcal} C{a.c} P{a.p} G{a.g}</option>
                    ))}
                  </select>
                  <div style={{ position: 'relative', flex: 1, minWidth: 0 }}>
                    <input
                      placeholder="Cerca alimento…"
                      value={ricerca[indicePasto] || ''}
                      onFocus={selezionaGrammatura}
                      onClick={selezionaGrammatura}
                      onChange={(e) => setRicerca({ ...ricerca, [indicePasto]: e.target.value })}
                      style={{ ...campo, width: '100%', minWidth: 0, boxSizing: 'border-box', paddingRight: 42, fontWeight: 700, height: 31, fontSize: 13 }}
                      aria-label={`Cerca alimento ${pasto.nome}`}
                    />
                    <IconaCodiceABarre label={`Codice a barre ${pasto.nome}`} onClick={() => setCodiceAperto(codiceAperto[indicePasto] ? {} : { [indicePasto]: true })} />
                  </div>
                  <input
                    placeholder="g"
                    inputMode="decimal"
                    value={grammi[indicePasto] || ''}
                    onFocus={selezionaGrammatura}
                    onClick={selezionaGrammatura}
                    onChange={(e) => setGrammi({ ...grammi, [indicePasto]: e.target.value })}
                    style={{ ...campo, fontSize: 11, height: 20, alignSelf: 'center', lineHeight: 1, padding: '0 2px', width: 40, flex: '0 0 40px', textAlign: 'center', fontWeight: 700 }}
                    aria-label={`Grammi ${pasto.nome}`}
                  />
                </div>

                <CodiceABarre aperto={!!codiceAperto[indicePasto]} setAperto={(v) => setCodiceAperto({ ...codiceAperto, [indicePasto]: v })} onUsa={(alimento, salva) => {
                  if (salva && onAlimentiPersonalizzati) onAlimentiPersonalizzati([...alimentiPersonalizzati.filter((a) => a.nome.toLowerCase() !== alimento.nome.toLowerCase()), alimento]);
                  else setTemporanei([...temporanei.filter((a) => a.nome.toLowerCase() !== alimento.nome.toLowerCase()), alimento]);
                  aggiungiAlimento(indicePasto, alimento);
                }} />
                {testoRicerca && (
                  <div style={{ display: 'flex', flexDirection: 'column', gap: 4, marginTop: 5 }}>
                    {suggerimenti.map(({ alimento: a, motivo }) => (
                      <button
                        key={a.nome}
                        type="button"
                        onClick={() => scegliAlimento(indicePasto, a.nome)}
                        style={{ textAlign: 'left', background: '#fff', color: '#000', border: '1px solid #ddd', borderRadius: 6, padding: '7px 9px', fontSize: 13, cursor: 'pointer' }}
                      >
                        <strong>{a.nome}</strong>
                        {motivo && <span style={{ display: 'block', fontSize: 10, color: '#4d0000' }}>{motivo}</span>}
                        <span style={{ fontSize: 9, color: '#777' }}>K{a.kcal} C{a.c} P{a.p} G{a.g}</span>
                      </button>
                    ))}
                    <CercaSulWeb ricerca={testoRicerca} onUsa={(alimento, salva) => {
                      if (salva && onAlimentiPersonalizzati) onAlimentiPersonalizzati([...alimentiPersonalizzati.filter((a) => a.nome.toLowerCase() !== alimento.nome.toLowerCase()), alimento]);
                      else setTemporanei([...temporanei.filter((a) => a.nome.toLowerCase() !== alimento.nome.toLowerCase()), alimento]);
                      aggiungiAlimento(indicePasto, alimento);
                    }} />
                  </div>
                )}

                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 8, borderTop: '1px solid #ccc', marginTop: 8, paddingTop: 6 }}>
                  <strong style={{ color: '#4d0000', fontSize: 12.5 }}>Totale pasto</strong>
                  <span style={{ color: '#000', fontSize: 13, whiteSpace: 'nowrap' }}><ValoriTotali valori={totalePasto} /></span>
                </div>
              </div>
            </Tendina>
          </div>
        );
      })}

      <div style={{ display: 'flex', gap: 8 }}>
        <button
          type="button"
          onClick={aggiungiPasto}
          style={{
            flex: 1,
            minWidth: 0,
            background: 'rgba(255,255,255,.55)',
            color: '#4d0000',
            border: '2px dashed #4d0000',
            borderRadius: 8,
            padding: '3px 10px',
            fontWeight: 700,
            fontSize: 12,
            cursor: 'pointer',
          }}
        >
          + Aggiungi pasto
        </button>
        <button
          type="button"
          onClick={() => { setErroreCreazione(''); setCreaAperto(true); }}
          style={{
            flex: 1,
            minWidth: 0,
            background: 'rgba(255,255,255,.55)',
            color: '#4d0000',
            border: '2px dashed #4d0000',
            borderRadius: 8,
            padding: '3px 10px',
            fontWeight: 700,
            fontSize: 12,
            cursor: 'pointer',
          }}
        >
          + Crea alimento
        </button>
      </div>

      <div style={{ display: 'flex', gap: 8, marginTop: 8 }}>
        {onSalvaGiornate && <button type="button" onClick={(e) => { e.currentTarget.classList.remove('tasto-bounce'); void e.currentTarget.offsetWidth; e.currentTarget.classList.add('tasto-bounce'); onSalvaGiornate({ riga: nomeRigaGiorno, pasti: pasti.map((pasto) => ({ pasto: pasto.nome, alimenti: pasto.alimenti || [] })), totali: totaleGiornata }); }} style={{ flex: 1, minWidth: 0, background: 'linear-gradient(90deg,#3a0000,#4d0000 50%,#3a0000)', color: '#fff', border: 'none', borderRadius: 8, padding: '10px 4px', fontWeight: 700, fontSize: 12, cursor: 'pointer' }}>SALVA IN GIORNATE</button>}
        <button type="button" onClick={() => setReportAperto(true)} style={{ flex: 1, minWidth: 0, background: 'transparent', color: '#4d0000', border: '1px solid #4d0000', borderRadius: 8, padding: '10px 4px', fontWeight: 700, fontSize: 12, cursor: 'pointer' }}>REPORT GENERALE</button>
        <button type="button" onClick={() => setDatabaseAperto(true)} style={{ flex: 1, minWidth: 0, background: 'transparent', color: '#4d0000', border: '1px solid #4d0000', borderRadius: 8, padding: '10px 4px', fontWeight: 700, fontSize: 12, cursor: 'pointer' }}>DATABASE ALIMENTI</button>
      </div>
      {(dati.giornateAlimentari || []).length > 0 && (
        <div style={{ ...riquadro, marginTop: 8 }}>
          <button type="button" onClick={() => setGiornateAperte(!giornateAperte)} style={{ ...titolo, width: '100%', textAlign: 'left', border: 'none', cursor: 'pointer' }}>{giornateAperte ? '▾' : '▸'} GIORNATE SALVATE ({(dati.giornateAlimentari || []).length})</button>
          <Tendina aperto={giornateAperte}>
          <div style={corpo}>
            {[...(dati.giornateAlimentari || [])].map((giornata, indiceOriginale) => ({ giornata, indiceOriginale })).reverse().map(({ giornata, indiceOriginale: i }, posizione) => (
              <div key={i} style={{ marginBottom: 8, fontSize: 12.5, ...(posizione > 0 ? { borderTop: '1px solid #b4b4b4', paddingTop: 8 } : {}) }}>
                <div style={{ display: 'flex', alignItems: 'center', lineHeight: 1 }}><strong style={{ color: '#4d0000' }}>{giornata.riga || 'Giornata'}</strong> {onSalvaDiario && ['OGGI','DATA'].map((etichetta) => <button key={etichetta} type="button" aria-label={`Salva diario ${etichetta.toLowerCase()}`} onClick={() => { setGiornataDiario(giornata); if (etichetta === 'OGGI') setConfermaDiario(new Date().toLocaleDateString('en-CA')); else setCalendarioDiario(new Date()); }} style={{ background: 'none', border: 'none', padding: 0, marginLeft: 6, cursor: 'pointer', verticalAlign: 'middle' }}><svg width="34" height="34" viewBox="0 0 34 34"><rect x="2" y="4" width="30" height="27" rx="4" fill="#4d0000"/><rect x="5" y="11" width="24" height="17" fill="#fff"/><text x="17" y="23" textAnchor="middle" fontSize="8" fontWeight="800" fill="#000">{etichetta}</text></svg></button>)}{ onRinominaGiornate && <button type="button" onClick={() => { setGiornataDaRinominare(i); setNuovoNomeGiornata(giornata.riga || ''); }} aria-label="Rinomina giornata" style={{ background: 'none', border: 'none', color: '#4d0000', fontSize: 16, cursor: 'pointer', marginLeft: 6, padding: 0 }}>✎</button>}{onEliminaGiornate && <button type="button" onClick={() => setGiornataDaEliminare(i)} aria-label="Elimina giornata" style={{ background: 'none', border: 'none', color: '#888', fontSize: 13, cursor: 'pointer', marginLeft: 'auto', padding: 0 }}>×</button>}</div>
                <div style={{ lineHeight: 1.15, marginBottom: 4 }}><strong>K</strong>{Math.round(giornata.totali?.kcal || 0)} <strong>C</strong>{Math.round(giornata.totali?.c || 0)} <strong>P</strong>{Math.round(giornata.totali?.p || 0)} <strong>G</strong>{Math.round(giornata.totali?.g || 0)}</div>
                {(giornata.pasti || []).filter((x) => (x.alimenti || []).length > 0).map((x, j) => <div key={j}><strong>{x.pasto.charAt(0).toUpperCase() + x.pasto.slice(1).toLowerCase()}:</strong> {(x.alimenti || []).map((a) => `${a.nome} ${a.grammi}g`).join(' · ')}</div>)}
              </div>
            ))}
          </div>
          </Tendina>
        </div>
      )}

      {calendarioDiario && (
        <div role="dialog" aria-modal="true" style={{ position: 'fixed', inset: 0, zIndex: 300, background: 'rgba(0,0,0,.45)', display: 'flex', alignItems: 'center', justifyContent: 'center', padding: 20, boxSizing: 'border-box' }}>
          <div onTouchStart={(e) => { e.currentTarget.dataset.x = e.touches[0].clientX; }} onTouchEnd={(e) => { const dx = e.changedTouches[0].clientX - Number(e.currentTarget.dataset.x || 0); if (Math.abs(dx) > 40) setCalendarioDiario(new Date(calendarioDiario.getFullYear(), calendarioDiario.getMonth() + (dx < 0 ? 1 : -1), 1)); }} style={{ background: '#fff', borderRadius: 16, padding: 20, maxWidth: 360, width: '100%', textAlign: 'center' }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', fontWeight: 800, color: '#4d0000' }}>
              <button type="button" className="btn calendario-mese" onClick={() => setCalendarioDiario(new Date(calendarioDiario.getFullYear(), calendarioDiario.getMonth() - 1, 1))}>‹</button>
              <span>{calendarioDiario.toLocaleDateString('it-IT', { month: 'long', year: 'numeric' })}</span>
              <button type="button" className="btn calendario-mese" onClick={() => setCalendarioDiario(new Date(calendarioDiario.getFullYear(), calendarioDiario.getMonth() + 1, 1))}>›</button>
            </div>
            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(7,1fr)', gap: 4, marginTop: 14 }}>
              {['LUN','MAR','MER','GIO','VEN','SAB','DOM'].map((giorno) => <div key={giorno} style={{ fontSize: 11, fontWeight: 800, color: '#888' }}>{giorno}</div>)}
              {Array.from({ length: (new Date(calendarioDiario.getFullYear(), calendarioDiario.getMonth(), 1).getDay() + 6) % 7 }).map((_, i) => <div key={`vuoto-${i}`} />)}
              {Array.from({ length: new Date(calendarioDiario.getFullYear(), calendarioDiario.getMonth() + 1, 0).getDate() }, (_, i) => i + 1).map((giorno) => {
                const data = new Date(calendarioDiario.getFullYear(), calendarioDiario.getMonth(), giorno).toLocaleDateString('en-CA');
                const oggi = data === new Date().toLocaleDateString('en-CA');
                return <button key={giorno} type="button" className={`btn calendario-giorno${oggi ? ' calendario-oggi' : ''}`} style={{ padding: '8px 0' }} onClick={() => { setCalendarioDiario(null); setConfermaDiario(data); }}>{giorno}</button>;
              })}
            </div>
            <button type="button" className="btn calendario-annulla" style={{ width: '100%', marginTop: 14 }} onClick={() => setCalendarioDiario(null)}>Annulla</button>
          </div>
        </div>
      )}
      {confermaDiario && (
        <div role="dialog" aria-modal="true" style={{ position: 'fixed', inset: 0, zIndex: 300, background: 'rgba(0,0,0,.45)', display: 'flex', alignItems: 'center', justifyContent: 'center', padding: 20, boxSizing: 'border-box' }}>
          <div style={{ background: '#fff', borderRadius: 16, padding: 20, maxWidth: 360, width: '100%', textAlign: 'center' }}>
            <div style={{ fontWeight: 800, color: '#4d0000' }}>Salvare nel diario del {confermaDiario.split('-').reverse().join('-')}?</div>
            <div style={{ fontSize: 12, color: '#888', marginTop: 8 }}>Il salvataggio sostituisce tutte le cose segnate.</div>
            <div style={{ display: 'flex', gap: 8, marginTop: 16 }}>
              <button type="button" className="btn secondario" style={{ flex: 1 }} onClick={() => setConfermaDiario(null)}>Annulla</button>
              <button type="button" className="btn" style={{ flex: 1 }} onClick={() => { const data = confermaDiario; setConfermaDiario(null); onSalvaDiario(giornataDiario, data); setGiornataDiario(null); }}>Conferma</button>
            </div>
          </div>
        </div>
      )}
      {giornataDaRinominare !== null && (
        <div role="dialog" aria-modal="true" style={{ position: 'fixed', inset: 0, zIndex: 300, background: 'rgba(0,0,0,.45)', display: 'flex', alignItems: 'center', justifyContent: 'center', padding: 20, boxSizing: 'border-box' }}>
          <div style={{ background: '#fff', borderRadius: 16, padding: 20, maxWidth: 360, width: '100%', textAlign: 'center' }}>
            <div style={{ fontWeight: 800, color: '#4d0000' }}>Rinomina giornata</div>
            <input value={nuovoNomeGiornata} onChange={(e) => setNuovoNomeGiornata(e.target.value)} style={{ width: '100%', marginTop: 14, padding: '10px 12px', border: '1px solid #b4b4b4', borderRadius: 9, boxSizing: 'border-box' }} />
            <div style={{ display: 'flex', gap: 8, marginTop: 16 }}>
              <button type="button" onClick={() => setGiornataDaRinominare(null)} style={{ flex: 1, background: '#fff', color: '#000', border: '1px solid #4d0000', borderRadius: 9, padding: '11px 8px', fontSize: 15, fontWeight: 800, cursor: 'pointer' }}>Annulla</button>
              <button type="button" onClick={() => { const indice = giornataDaRinominare; setGiornataDaRinominare(null); onRinominaGiornate(indice, nuovoNomeGiornata.trim()); }} style={{ flex: 1, background: 'linear-gradient(90deg,#3a0000,#4d0000 50%,#3a0000)', color: '#fff', border: 'none', borderRadius: 9, padding: '11px 8px', fontSize: 15, fontWeight: 800, cursor: 'pointer' }}>Conferma</button>
            </div>
          </div>
        </div>
      )}

      {giornataDaEliminare !== null && (
        <div role="dialog" aria-modal="true" style={{ position: 'fixed', inset: 0, zIndex: 300, background: 'rgba(0,0,0,.45)', display: 'flex', alignItems: 'center', justifyContent: 'center', padding: 20, boxSizing: 'border-box' }}>
          <div style={{ background: '#fff', borderRadius: 16, padding: 20, maxWidth: 360, width: '100%', textAlign: 'center' }}>
            <div style={{ fontWeight: 800, color: '#4d0000' }}>Eliminare la giornata salvata?</div>
            <div style={{ display: 'flex', gap: 8, marginTop: 16 }}>
              <button type="button" onClick={() => setGiornataDaEliminare(null)} style={{ flex: 1, background: '#fff', color: '#000', border: '1px solid #4d0000', borderRadius: 9, padding: '11px 8px', fontSize: 15, fontWeight: 800, cursor: 'pointer' }}>Annulla</button>
              <button type="button" onClick={() => { const indice = giornataDaEliminare; setGiornataDaEliminare(null); onEliminaGiornate(indice); }} style={{ flex: 1, background: 'linear-gradient(90deg,#3a0000,#4d0000 50%,#3a0000)', color: '#fff', border: 'none', borderRadius: 9, padding: '11px 8px', fontSize: 15, fontWeight: 800, cursor: 'pointer' }}>Elimina</button>
            </div>
          </div>
        </div>
      )}

      {calendarioAperto && (
        <div style={{ position: 'fixed', inset: 0, zIndex: 120, overflowY: 'auto', background: '#fff' }}>
          <div style={{ background: GRADIENTE, padding: '10px 12px', display: 'flex', justifyContent: 'space-between', alignItems: 'center', position: 'sticky', top: 0, zIndex: 5 }}>
            <button type="button" onClick={() => setCalendarioAperto(false)} style={{ background: 'none', border: 'none', color: '#fff', fontWeight: 700, fontSize: 14, cursor: 'pointer', padding: 0 }}>‹ Indietro</button>
            <span style={{ color: '#fff', fontWeight: 700, fontSize: 12 }}>CALENDARIO</span>
          </div>
          <div style={{ maxWidth: 960, margin: '0 auto', padding: '12px 12px 12px' }}>
            {dati.clienteNome && <div style={{ fontSize: 19, fontWeight: 800, color: '#4d0000' }}>{dati.clienteNome}</div>}
            {dati.dataScheda && <div style={{ fontSize: 12.5, color: '#666', margin: '1px 0 12px' }}>Programmazione del {formattaData(dati.dataScheda)}</div>}
            <div style={riquadro}>
              <h2 style={titolo}>CALENDARIO</h2>
              <div style={corpo}>
                <div style={{ display: 'flex', gap: 5 }}>
                  <input
                    placeholder="Cerca data: GG-MM-AAAA"
                    value={ricercaData}
                    onChange={(e) => setRicercaData(e.target.value)}
                    onKeyDown={(e) => { if (e.key === 'Enter') cercaData(); }}
                    inputMode="numeric"
                    style={{ ...campo, flex: 1, minWidth: 0 }}
                    aria-label="Cerca data"
                  />
                  <button type="button" onClick={cercaData} style={{ background: '#4d0000', color: '#fff', border: 'none', borderRadius: 6, padding: '2px 18px', fontWeight: 800, cursor: 'pointer' }}>Vai</button>
                </div>
                {erroreData && <div style={{ color: '#4d0000', fontSize: 12, marginTop: 5 }}>{erroreData}</div>}
                <div
                  data-no-pull-refresh
                  onPointerDown={iniziaSlideCalendario}
                  onPointerMove={muoviSlideCalendario}
                  onPointerUp={fineSlideCalendario}
                  onPointerCancel={annullaSlideCalendario}
                  style={{ touchAction: 'pan-y', overflow: 'hidden' }}
                >
                <div style={{ transform: `translateX(${scostamentoCalendario}px)`, transition: animazioneCalendario ? 'transform .22s ease' : 'none' }}>
                <div key={meseCalendario} className={slideMeseCalendario > 0 ? 'slide-mese-avanti' : slideMeseCalendario < 0 ? 'slide-mese-indietro' : undefined}>
                <div style={{ display: 'flex', alignItems: 'center', gap: 6, margin: '12px 0 6px' }}>
                  <button type="button" aria-label="Mese precedente" onClick={() => cambiaMeseCalendario(-1)} style={{ background: 'none', border: 'none', color: '#4d0000', fontWeight: 800, fontSize: 22, cursor: 'pointer', padding: '0 4px' }}>‹</button>
                  <div style={{ flex: 1, textAlign: 'center', fontWeight: 800, fontSize: 16, color: '#4d0000', textTransform: 'capitalize' }}>{meseCalendarioTesto}</div>
                  <button type="button" aria-label="Mese successivo" onClick={() => cambiaMeseCalendario(1)} style={{ background: 'none', border: 'none', color: '#4d0000', fontWeight: 800, fontSize: 22, cursor: 'pointer', padding: '0 4px' }}>›</button>
                </div>
                <div style={{ display: 'flex', gap: 5, marginBottom: 5 }}>
                  {GIORNI.map((giorno) => (
                    <div key={giorno} style={{ flex: 1, textAlign: 'center', fontSize: 10, fontWeight: 700, color: '#666' }}>{giorno}</div>
                  ))}
                </div>
                <div style={{ display: 'flex', flexWrap: 'wrap', gap: 3 }}>
                  {celleCalendario.map((data) => {
                    const iso = isoData(data);
                    const altroMese = data.getMonth() !== meseCalendarioData.getMonth();
                    const selezionata = iso === dataCalendario;
                    const compilata = (diario[iso]?.pasti || []).some((pasto) => (pasto.alimenti || []).length > 0);
                    return (
                      <button
                        key={iso}
                        type="button"
                        onClick={() => apriDataCalendario(iso)}
                        style={{
                          flex: '1 0 calc((100% - 18px) / 7)',
                          minWidth: 0,
                          height: 40,
                          background: selezionata ? GRADIENTE : compilata ? '#e6e6e6' : '#fff',
                          color: selezionata ? '#fff' : altroMese ? '#aaa' : '#000',
                          border: selezionata || iso === oggi ? '2px solid #4d0000' : '1px solid #ccc',
                          borderRadius: 7,
                          cursor: 'pointer',
                          fontSize: 13,
                          fontWeight: selezionata ? 800 : 400,
                          position: 'relative',
                          padding: 0,
                        }}
                      >
                        {data.getDate()}
                        {compilata && (
                          <span style={{ position: 'absolute', left: '50%', bottom: 3, transform: 'translateX(-50%)', width: 5, height: 5, borderRadius: '50%', background: selezionata ? '#fff' : '#4d0000' }} />
                        )}
                      </button>
                    );
                  })}
                </div>
                </div>
                </div>
                </div>
                <div style={{ display: 'flex', alignItems: 'center', gap: 6, color: '#666', fontSize: 12, marginTop: 10 }}>
                  <span style={{ width: 7, height: 7, borderRadius: '50%', background: '#4d0000', display: 'inline-block' }} />
                  Giornata compilata
                </div>
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 8, background: '#e6e6e6', border: '1px solid #b4b4b4', borderRadius: 7, padding: '3px 9px', minHeight: 31, boxSizing: 'border-box', marginTop: 10 }}>
                  <strong style={{ color: '#4d0000', fontSize: 13 }}>{formattaData(dataCalendario)}</strong>
                  <strong style={{ color: '#000', fontSize: 13, whiteSpace: 'nowrap' }}>{testoValori(totaleDataCalendario)}</strong>
                </div>
              </div>
            </div>
          </div>
        </div>
      )}

      {reportAperto && (
        <div style={{ position: 'fixed', inset: 0, zIndex: 120, overflowY: 'auto', background: 'linear-gradient(90deg,#bebebe 0%,#fff 22%,#fff 78%,#bebebe 100%)' }}>
          <div style={{ background: GRADIENTE, padding: '10px 12px', display: 'flex', justifyContent: 'space-between', alignItems: 'center', position: 'sticky', top: 0, zIndex: 5 }}>
            <button type="button" onClick={() => setReportAperto(false)} style={{ background: 'none', border: 'none', color: '#fff', fontWeight: 700, fontSize: 14, cursor: 'pointer', padding: 0 }}>‹ Indietro</button>
            <button type="button" onClick={() => window.location.reload()} title="Ricarica pagina" style={{ background: 'none', border: 'none', color: '#fff', fontWeight: 700, fontSize: 16, cursor: 'pointer', padding: 0 }}><svg width="22" height="22" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true" style={{ display: 'block' }}><path d="M12 4V1L8 5l4 4V6c3.31 0 6 2.69 6 6 0 1.01-.25 1.97-.7 2.8l1.46 1.46C19.54 15.03 20 13.57 20 12c0-4.42-3.58-8-8-8zm0 14c-3.31 0-6-2.69-6-6 0-1.01.25-1.97.7-2.8L5.24 7.74C4.46 8.97 4 10.43 4 12c0 4.42 3.58 8 8 8v3l4-4-4-4v3z"/></svg></button>
          </div>
          <div style={{ maxWidth: 960, margin: '0 auto', padding: '12px 12px 24px' }}>
            {dati.clienteNome && <div style={{ fontSize: 19, fontWeight: 800, color: '#4d0000' }}>{dati.clienteNome}</div>}
            {dati.dataScheda && <div style={{ fontSize: 12.5, color: '#666', margin: '1px 0 12px' }}>Programmazione del {formattaData(dati.dataScheda)}</div>}
            <ReportGenerale dati={dati} dataIso={dataSelezionata} />
          </div>
        </div>
      )}

      {databaseAperto && (
        <div style={{ position: 'fixed', inset: 0, zIndex: 120, overflowY: 'auto', background: 'linear-gradient(90deg,#bebebe 0%,#fff 22%,#fff 78%,#bebebe 100%)' }}>
          <div style={{ background: GRADIENTE, padding: '10px 12px', display: 'flex', justifyContent: 'space-between', alignItems: 'center', position: 'sticky', top: 0, zIndex: 5 }}>
            <button type="button" onClick={() => setDatabaseAperto(false)} style={{ background: 'none', border: 'none', color: '#fff', fontWeight: 700, fontSize: 14, cursor: 'pointer', padding: 0 }}>‹ Indietro</button>
            <button type="button" onClick={() => window.location.reload()} title="Ricarica pagina" style={{ background: 'none', border: 'none', color: '#fff', fontWeight: 700, fontSize: 16, cursor: 'pointer', padding: 0 }}><svg width="22" height="22" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true" style={{ display: 'block' }}><path d="M12 4V1L8 5l4 4V6c3.31 0 6 2.69 6 6 0 1.01-.25 1.97-.7 2.8l1.46 1.46C19.54 15.03 20 13.57 20 12c0-4.42-3.58-8-8-8zm0 14c-3.31 0-6-2.69-6-6 0-1.01.25-1.97.7-2.8L5.24 7.74C4.46 8.97 4 10.43 4 12c0 4.42 3.58 8 8 8v3l4-4-4-4v3z"/></svg></button>
          </div>
          <div style={{ maxWidth: 960, margin: '0 auto', padding: '12px 12px 24px' }}>
            {dati.clienteNome && <div style={{ fontSize: 19, fontWeight: 800, color: '#4d0000' }}>{dati.clienteNome}</div>}
            {dati.dataScheda && <div style={{ fontSize: 12.5, color: '#666', margin: '1px 0 12px' }}>Programmazione del {formattaData(dati.dataScheda)}</div>}
            <input
              placeholder="Cerca alimento..."
              value={ricercaDatabase}
              onChange={(e) => setRicercaDatabase(e.target.value)}
              onFocus={selezionaGrammatura}
              onClick={selezionaGrammatura}
              style={{ ...campo, width: '100%', marginBottom: 10, fontWeight: 700, height: 31, fontSize: 13 }}
              aria-label="Cerca alimento nel database"
            />
            {(() => {
              const elenco = ricercaDatabase.trim()
                ? cercaAlimenti(ricercaDatabase, tuttiAlimenti, tuttiAlimenti.length).map(({ alimento }) => alimento)
                : [...tuttiAlimenti].sort((a, b) => a.nome.localeCompare(b.nome, 'it'));
              return (
                <>
                  <div style={{ fontSize: 12, color: '#666', marginBottom: 8 }}>
                    {elenco.length} {elenco.length === 1 ? 'alimento' : 'alimenti'} · valori per 100g
                  </div>
                  {elenco.length
                    ? elenco.map((a) => <ValoriDatabase key={a.nome} alimento={a} />)
                    : <div style={{ fontSize: 13, color: '#666' }}>Nessun alimento trovato.</div>}
                </>
              );
            })()}
          </div>
        </div>
      )}

      {creaAperto && (
        <div style={{ position: 'fixed', inset: 0, zIndex: 120, overflowY: 'auto', background: '#fff' }}>
          <div style={{ background: GRADIENTE, padding: '10px 12px', display: 'flex', justifyContent: 'space-between', alignItems: 'center', position: 'sticky', top: 0, zIndex: 5 }}>
            <button type="button" onClick={() => setCreaAperto(false)} style={{ background: 'none', border: 'none', color: '#fff', fontWeight: 700, fontSize: 14, cursor: 'pointer', padding: 0 }}>‹ Indietro</button>
            <button type="button" onClick={() => window.location.reload()} title="Ricarica pagina" style={{ background: 'none', border: 'none', color: '#fff', fontWeight: 700, fontSize: 16, cursor: 'pointer', padding: 0 }}><svg width="22" height="22" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true" style={{ display: 'block' }}><path d="M12 4V1L8 5l4 4V6c3.31 0 6 2.69 6 6 0 1.01-.25 1.97-.7 2.8l1.46 1.46C19.54 15.03 20 13.57 20 12c0-4.42-3.58-8-8-8zm0 14c-3.31 0-6-2.69-6-6 0-1.01.25-1.97.7-2.8L5.24 7.74C4.46 8.97 4 10.43 4 12c0 4.42 3.58 8 8 8v3l4-4-4-4v3z"/></svg></button>
          </div>
          <div style={{ maxWidth: 960, margin: '0 auto', padding: '12px 12px 24px' }}>
            {dati.clienteNome && <div style={{ fontSize: 19, fontWeight: 800, color: '#4d0000' }}>{dati.clienteNome}</div>}
            {dati.dataScheda && <div style={{ fontSize: 12.5, color: '#666', margin: '1px 0 12px' }}>Programmazione del {formattaData(dati.dataScheda)}</div>}
            <div style={riquadro}>
              <h2 style={titolo}>CREA ALIMENTO</h2>
              <div style={corpo}>
                <div style={{ fontWeight: 700, fontSize: 13, color: '#4d0000', marginBottom: 5 }}>Nome alimento</div>
                <input placeholder="Es. Skyr bianco" value={nuovoAlimento.nome} onChange={(e) => setNuovoAlimento({ ...nuovoAlimento, nome: e.target.value })} style={{ ...campo, width: '100%', height: 31, minHeight: 31, fontSize: 13, padding: '3px 8px' }} aria-label="Nome alimento" />
                <div style={{ fontWeight: 700, fontSize: 13, color: '#4d0000', margin: '14px 0 5px' }}>Valori da aggiungere</div>
                <div style={{ display: 'flex', gap: 5 }}>
                  <div style={{ flex: '0 0 72px', display: 'flex', alignItems: 'center', justifyContent: 'center', textAlign: 'center', background: '#e6e6e6', border: '2px solid #b4b4b4', borderRadius: 6, padding: '2px 4px', fontWeight: 800, color: '#000', fontSize: 13, lineHeight: 1, height: 31, boxSizing: 'border-box' }}>100g</div>
                  {['c', 'p', 'g'].map((k) => (
                    <input key={k} placeholder={k.toUpperCase()} inputMode="decimal" value={nuovoAlimento[k]} onChange={(e) => setNuovoAlimento({ ...nuovoAlimento, [k]: e.target.value })} style={{ ...campo, flex: 1, minWidth: 0, textAlign: 'center', height: 31, minHeight: 31, fontSize: 13, padding: '3px 8px' }} aria-label={k.toUpperCase()} />
                  ))}
                </div>
                <div style={{ fontSize: 12, color: '#666', marginTop: 5 }}>Carboidrati, proteine e grassi per 100g</div>
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 8, background: '#e6e6e6', border: '1px solid #b4b4b4', borderRadius: 7, padding: '3px 9px', minHeight: 31, boxSizing: 'border-box', marginTop: 10 }}>
                  <span style={{ fontSize: 12.5, color: '#000' }}>Kcal calcolate in automatico</span>
                  <strong style={{ color: '#000', fontSize: 13 }}>K{kcalNuovoAlimento || '—'}</strong>
                </div>
                {erroreCreazione && <div style={{ color: '#4d0000', fontSize: 12, marginTop: 6 }}>{erroreCreazione}</div>}
                <button type="button" onClick={salvaAlimentoCreato} style={{ width: '100%', background: GRADIENTE, color: '#fff', border: 'none', borderRadius: 8, padding: '11px 10px', fontWeight: 700, fontSize: 14, cursor: 'pointer', marginTop: 12 }}>Salva alimento</button>
                <div style={{ textAlign: 'center', fontSize: 12, color: '#666', marginTop: 8 }}>Resta salvato per sempre nella scheda</div>
                <div style={{ fontWeight: 700, fontSize: 13, margin: '16px 0 6px' }}>ALIMENTI CREATI</div>
                {alimentiPersonalizzati.length ? (
                  <>
                    <div style={{ display: 'flex', flexDirection: 'column', gap: 5 }}>
                      {[...alimentiPersonalizzati].sort((a, b) => a.nome.localeCompare(b.nome, 'it')).map((a) => (
                        <div key={a.nome} style={{ display: 'flex', alignItems: 'center', gap: 6, background: '#6b0f0f', border: '1px solid #ccc', borderRadius: 7, padding: '6px 9px', fontSize: 13 }}>
                          <span style={{ flex: 1, minWidth: 0, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>{a.nome}</span>
                          <span style={{ fontSize: 9, color: '#777', whiteSpace: 'nowrap' }}>K{a.kcal} C{a.c} P{a.p} G{a.g}</span>
                          <button type="button" aria-label={`Elimina ${a.nome}`} onClick={() => eliminaAlimentoCreato(a.nome)} style={{ background: 'none', border: 'none', color: '#4d0000', fontWeight: 800, cursor: 'pointer', padding: 0 }}>×</button>
                        </div>
                      ))}
                    </div>
                    <button type="button" onClick={eliminaTuttiAlimentiCreati} style={{ width: '100%', background: '#fff', color: '#4d0000', border: '2px solid #4d0000', borderRadius: 8, padding: '9px 10px', fontWeight: 700, fontSize: 13, cursor: 'pointer', marginTop: 8 }}>Elimina tutti gli alimenti creati</button>
                  </>
                ) : (
                  <div style={{ fontSize: 12.5, color: '#666' }}>Nessun alimento creato.</div>
                )}
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
