'use client';

import { useEffect, useRef, useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { supabase } from '../../lib/supabase';
import { sessioneCorrente, esci } from '../../lib/auth';
import { salvaCache, leggiCache } from '../../lib/offline';
import { nuovaSchedaVuota, sessoNuovaScheda, formattaData, ordinaSchedePerDataProgrammazione, programmiSenzaCarichi } from '../../lib/scheda';
import { diarioCanonico } from '../../lib/diario-condiviso';
import { alimentiPersonalizzatiCanonici } from '../../lib/alimenti-personalizzati';
import { giornateSalvateCanoniche } from '../../lib/giornate-salvate';
import Tendina from '../../components/Tendina';
import TestoMessaggioChat from '../../components/TestoMessaggioChat';
import ContatoreMessaggioChat from '../../components/ContatoreMessaggioChat';
import { ERRORE_MESSAGGIO_CHAT_TROPPO_LUNGO, messaggioChatTroppoLungo } from '../../lib/limite-messaggio-chat';
import CampanellaNotifiche from '../../components/CampanellaNotifiche';
import CalendarioCoach from '../../components/CalendarioCoach';
import PromemoriaPesoCoach from '../../components/PromemoriaPesoCoach';
import FiligranaLogo from '../../components/FiligranaLogo';
import PulsanteRefresh from '../../components/PulsanteRefresh';
import { useChiusuraClickFuori } from '../../lib/chiusura-click-fuori';
import { motivoPushNonConsegnata } from '../../lib/testo-errori-push';
import { fetchAutenticata } from '../../lib/sessione-api';
import { controllaNotificaCoachCheck20 } from '../../lib/notifica-coach-check-20-client';
import { dataIsoValida, nomeCalendarioValido, normalizzaNomeCalendario, oraValida } from '../../lib/calendario-coach';
import { caricaTutteLeRighe } from '../../lib/paginazione-supabase';
import { impostaNumerino } from '../../lib/numerino-client';
import {
  SELECT_SCHEDE_RIEPILOGO, schedaRiepilogoDaRiga,
  unisciSchedeRiepilogoDettaglio, unisciRigheRiepilogoDettaglio,
  sezioniAperteSingole, clienteApertoId,
} from '../../lib/pannello-coach-riepilogo';
import { GRADIENTE_BORDEAUX } from '../../lib/gradiente-bordeaux';

const CHIAVE_CALENDARIO_PULL_REFRESH = 'calendario-coach-pull-refresh-aperto';
const CHIAVE_VISTA_CALENDARIO_PULL_REFRESH = 'calendario-coach-pull-refresh-vista';
const CHIAVE_PROMEMORIA_PESO_APERTO = 'promemoria-peso-aperto';
const CHIAVE_VISTA_PROMEMORIA_PESO = 'promemoria-peso-vista';

export default function Coach() {
  const router = useRouter();
  const [caricamento, setCaricamento] = useState(true);
  const [coachId, setCoachId] = useState(null);
  const [clienti, setClienti] = useState([]);
  const [schede, setSchede] = useState([]);
  // Calendario COACH: appuntamenti solo-calendario dei clienti senza
  // programmazione e promemoria già inviati (avviso solo-coach).
  const [appuntamentiSenzaScheda, setAppuntamentiSenzaScheda] = useState([]);
  // Ombre storico vecchi appuntamenti sostituiti (solo visuali).
  const [storicoAppuntamenti, setStoricoAppuntamenti] = useState([]);
  const [ombreCancellate, setOmbreCancellate] = useState([]);
  const [promemoriaInviati, setPromemoriaInviati] = useState([]);
  const [sessoPopupId, setSessoPopupId] = useState(null);
  // Promemoria peso separato: assegnazioni giorno/orario impostate
  // dal pulsante bilancia, modulo cancellabile senza intaccare
  // campanella, chat e promemoria check.
  const [promemoriaPeso, setPromemoriaPeso] = useState([]);
  const [checks, setChecks] = useState([]);
  const [messaggi, setMessaggi] = useState([]);
  // Dettaglio cliente (chat/pesi/feedback/programmazioni complete):
  // caricato solo aprendo la tendina di quel cliente. Nel pannello
  // restano riepiloghi leggeri per conteggi, anteprime e numerino.
  const [dettagliCliente, setDettagliCliente] = useState({});
  const [dettagliMontati, setDettagliMontati] = useState([]);
  const sezioniAperteRef = useRef({});
  const sequenzaDettaglioRef = useRef(0);
  const timerDettaglioRef = useRef(null);
  const timerSezioneRef = useRef(null);
  const [chatDraft, setChatDraft] = useState({});
  const [chatInInvio, setChatInInvio] = useState({});
  const [chatErrore, setChatErrore] = useState({});
  // Chiave idempotenza per bozza chat: generata al primo invio e
  // riusata a ogni riprova dello stesso testo, così timeout/rete non
  // duplicano messaggio e banner. Cambiare testo = nuova chiave.
  const chiaviChatRef = useRef({});
  const inviiChatRef = useRef({});
  const [chatAperte, setChatAperte] = useState({});
  const [pesiAperti, setPesiAperti] = useState({});
  const [macroAperti, setMacroAperti] = useState({});
  const [macroVisti, setMacroVisti] = useState({});
  const [macroVistiCaricati, setMacroVistiCaricati] = useState(false);
  const [macroAnteprimaVisti, setMacroAnteprimaVisti] = useState({});
  const [novitaViste, setNovitaViste] = useState({});
  useEffect(() => {
    try { const t=JSON.parse(window.localStorage.getItem('tendine-coach') || '{}'); if(t.attivi!==undefined) setAttiviAperti(t.attivi); if(t.disattivati!==undefined) setDisattivatiAperti(t.disattivati); if(t.cestino!==undefined) setCestinoAperto(t.cestino); if(t.reset!==undefined) setResetAperto(t.reset); if(t.sezioni) { const singola = sezioniAperteSingole(t.sezioni); const aperto = clienteApertoId(singola); setSezioniAperte(singola); if(aperto) setDettagliMontati([aperto]); if(t.chat) setChatAperte(aperto && t.chat[aperto] ? { [aperto]: true } : {}); if(t.pesi) setPesiAperti(aperto && t.pesi[aperto] ? { [aperto]: true } : {}); if(t.macro) setMacroAperti(aperto && t.macro[aperto] ? { [aperto]: true } : {}); } } catch (e) {}
    try { const o=window.localStorage.getItem('ordinamento-clienti'); if(['iscrizione','nome','check'].includes(o)) setOrdinamento(o); } catch (e) {}
    try { setNovitaViste(JSON.parse(window.localStorage.getItem('novita-clienti-viste') || '{}')); } catch (e) {}
    try { setMacroVisti(JSON.parse(window.localStorage.getItem('macro-feedback-visti') || '{}')); } catch (e) {}
    setMacroVistiCaricati(true);
    try { setMacroAnteprimaVisti(JSON.parse(window.localStorage.getItem('macro-anteprima-visti') || '{}')); } catch (e) {}
  }, []);
  const [confermaEliminaMsg, setConfermaEliminaMsg] = useState(null);
  const [confermaEliminaPesata, setConfermaEliminaPesata] = useState(null);
  const [confermaEliminaMacroFeedback, setConfermaEliminaMacroFeedback] = useState(null);
  const threadRefs = useRef({});
  const threadLen = useRef({});
  const chatApertePrec = useRef({});
  const sequenzaCaricaRef = useRef(0);
  const [messaggio, setMessaggio] = useState('');
  const [sezioniAperte, setSezioniAperte] = useState({});
  useEffect(() => {
    sezioniAperteRef.current = sezioniAperte;
    const aperto = clienteApertoId(sezioniAperte);
    if (aperto) {
      setDettagliMontati((correnti) => (correnti.includes(aperto) ? correnti : [...correnti, aperto]));
    }
    // Chiusura/cambio cliente: vecchio contenuto montato finché la
    // tendina si richiude, poi via dal DOM.
    if (timerDettaglioRef.current) clearTimeout(timerDettaglioRef.current);
    timerDettaglioRef.current = setTimeout(() => setDettagliMontati(aperto ? [aperto] : []), 320);
  }, [sezioniAperte]);
  const [ricerca, setRicerca] = useState('');
  const [ordinamento, setOrdinamento] = useState('iscrizione');
  const [menuOrdina, setMenuOrdina] = useState(false);
  const [calendarioAperto, setCalendarioAperto] = useState(false);
  const [promemoriaPesoAperto, setPromemoriaPesoAperto] = useState(false);
  // Calendario e promemoria peso si montano/caricano solo alla
  // prima apertura (o se ripristinati aperti da pull-refresh):
  // chiusi non rendono, non hanno timer e non interrogano le loro
  // tabelle a ogni aggiornamento del pannello. A tendina chiusa il
  // contenuto si smonta (Tendina leggera); mese/giorno/aggiunta del
  // calendario e selezione del promemoria restano in memoria nei
  // loro componenti, così riaprendo lo stato è quello di sempre.
  const [calendarioMontato, setCalendarioMontato] = useState(() => {
    try { return typeof window !== 'undefined' && window.sessionStorage.getItem(CHIAVE_CALENDARIO_PULL_REFRESH) === '1'; } catch (e) { return false; }
  });
  const [promemoriaPesoMontato, setPromemoriaPesoMontato] = useState(() => {
    try { return typeof window !== 'undefined' && window.sessionStorage.getItem(CHIAVE_PROMEMORIA_PESO_APERTO) === '1'; } catch (e) { return false; }
  });
  const calendarioApertoRef = useRef(false);
  const promemoriaPesoApertoRef = useRef(false);
  // Tendine calendario/promemoria: una sola aperta, anche con
  // tocchi rapidi. L'apertura ritardata di 280ms (l'altra si sta
  // chiudendo) è un solo timer annullabile: un nuovo tocco lo
  // cancella sempre, quindi non può aprire la seconda tendina
  // dopo che l'utente ha già scelto l'altra o richiuso tutto.
  const tendinaBarraTimerRef = useRef(null);
  const tendinaBarraInAttesaRef = useRef(null);
  const alternaTendinaBarra = (quale) => {
    if (tendinaBarraTimerRef.current) {
      clearTimeout(tendinaBarraTimerRef.current);
      tendinaBarraTimerRef.current = null;
    }
    const inAttesa = tendinaBarraInAttesaRef.current;
    tendinaBarraInAttesaRef.current = null;
    if (inAttesa === quale) return; // secondo tocco: annulla l'apertura in attesa
    const aperta = quale === 'calendario' ? calendarioAperto : promemoriaPesoAperto;
    const altraAperta = quale === 'calendario' ? promemoriaPesoAperto : calendarioAperto;
    if (quale === 'calendario') setCalendarioMontato(true);
    else setPromemoriaPesoMontato(true);
    const imposta = (valore) => {
      if (quale === 'calendario') setCalendarioAperto(valore);
      else setPromemoriaPesoAperto(valore);
    };
    if (aperta) { imposta(false); return; }
    if (altraAperta) {
      if (quale === 'calendario') setPromemoriaPesoAperto(false);
      else setCalendarioAperto(false);
      tendinaBarraInAttesaRef.current = quale;
      tendinaBarraTimerRef.current = setTimeout(() => {
        tendinaBarraTimerRef.current = null;
        tendinaBarraInAttesaRef.current = null;
        imposta(true);
      }, 280);
    } else {
      imposta(true);
    }
  };
  const coachIdRef = useRef(null);
  const messaggiRef = useRef([]);
  const datiCalendarioRef = useRef({ appuntamentiSenzaScheda: [], storicoAppuntamenti: [], ombreCancellate: [], promemoriaInviati: [] });
  const promemoriaPesoRef = useRef([]);
  const caricaCalendarioInCorsoRef = useRef(false);
  const caricaPromemoriaPesoInCorsoRef = useRef(false);
  useEffect(() => {
    calendarioApertoRef.current = calendarioAperto;
    if (calendarioAperto) setCalendarioMontato(true);
  }, [calendarioAperto]);
  useEffect(() => {
    promemoriaPesoApertoRef.current = promemoriaPesoAperto;
    if (promemoriaPesoAperto) setPromemoriaPesoMontato(true);
  }, [promemoriaPesoAperto]);
  useEffect(() => {
    datiCalendarioRef.current = { appuntamentiSenzaScheda, storicoAppuntamenti, ombreCancellate, promemoriaInviati };
  }, [appuntamentiSenzaScheda, storicoAppuntamenti, ombreCancellate, promemoriaInviati]);
  useEffect(() => { promemoriaPesoRef.current = promemoriaPeso; }, [promemoriaPeso]);
  const promemoriaPesoRipristinatoRef = useRef(false);
  // Aggiornamento pagina/pull-refresh: tendina bilancia e selezione
  // giorno/orario (in PromemoriaPesoCoach) non vanno via finché la
  // tendina resta aperta; chiusura manuale le azzera.
  useEffect(() => {
    try {
      if (window.sessionStorage.getItem(CHIAVE_PROMEMORIA_PESO_APERTO) === '1') setPromemoriaPesoAperto(true);
    } catch (e) {}
    promemoriaPesoRipristinatoRef.current = true;
  }, []);
  useEffect(() => {
    if (!promemoriaPesoRipristinatoRef.current) return;
    try {
      if (promemoriaPesoAperto) window.sessionStorage.setItem(CHIAVE_PROMEMORIA_PESO_APERTO, '1');
      else {
        window.sessionStorage.removeItem(CHIAVE_PROMEMORIA_PESO_APERTO);
        window.sessionStorage.removeItem(CHIAVE_VISTA_PROMEMORIA_PESO);
      }
    } catch (e) {}
  }, [promemoriaPesoAperto]);
  // Pull-refresh: la pagina si ricarica davvero, quindi prima del
  // reload salviamo in sessionStorage se il calendario era aperto;
  // CalendarioCoach salva mese e giorno selezionato. Al rientro
  // riapriamo una sola volta e cancelliamo le chiavi: apertura e
  // chiusura manuali restano quelle di sempre.
  useEffect(() => {
    try {
      const riapri = window.sessionStorage.getItem(CHIAVE_CALENDARIO_PULL_REFRESH) === '1';
      window.sessionStorage.removeItem(CHIAVE_CALENDARIO_PULL_REFRESH);
      if (riapri) { setPromemoriaPesoAperto(false); setCalendarioAperto(true); }
      else window.sessionStorage.removeItem(CHIAVE_VISTA_CALENDARIO_PULL_REFRESH);
    } catch (e) {}
  }, []);
  useEffect(() => {
    const salvaCalendario = () => {
      try {
        if (calendarioAperto) window.sessionStorage.setItem(CHIAVE_CALENDARIO_PULL_REFRESH, '1');
        else {
          window.sessionStorage.removeItem(CHIAVE_CALENDARIO_PULL_REFRESH);
          window.sessionStorage.removeItem(CHIAVE_VISTA_CALENDARIO_PULL_REFRESH);
        }
      } catch (e) {}
    };
    window.addEventListener('prima-pull-refresh', salvaCalendario);
    return () => window.removeEventListener('prima-pull-refresh', salvaCalendario);
  }, [calendarioAperto]);
  const [nuovaPassword, setNuovaPassword] = useState({});
  const [rinominaAperta, setRinominaAperta] = useState({});
  const [nuovoNome, setNuovoNome] = useState({});
  const [confermaElimina, setConfermaElimina] = useState(null);
  const [confermaEliminaCliente, setConfermaEliminaCliente] = useState(null);
  const [confermaEliminaDefinitiva, setConfermaEliminaDefinitiva] = useState(null);
  const [confermaSvuotaCestino, setConfermaSvuotaCestino] = useState(false);
  const [svuotamentoCestino, setSvuotamentoCestino] = useState(false);
  // Pop-up a comparsa pannello: M/F, Ordina e ogni conferma sul
  // posto (cliente/scheda/messaggio/pesata/macro feedback/cestino)
  // scompaiono premendo fuori, regola unica hook.
  useChiusuraClickFuori(() => {
    setSessoPopupId(null); setMenuOrdina(false);
    setConfermaElimina(null); setConfermaEliminaCliente(null);
    setConfermaEliminaDefinitiva(null); setConfermaSvuotaCestino(false);
    setConfermaEliminaMsg(null); setConfermaEliminaPesata(null);
    setConfermaEliminaMacroFeedback(null);
  });
  const [attiviAperti, setAttiviAperti] = useState(true);
  const [cestinoAperto, setCestinoAperto] = useState(false);
  const [disattivatiAperti, setDisattivatiAperti] = useState(false);
  const [resetAperto, setResetAperto] = useState(false);
  useEffect(() => { try { window.localStorage.setItem('tendine-coach', JSON.stringify({ attivi: attiviAperti, disattivati: disattivatiAperti, cestino: cestinoAperto, reset: resetAperto, sezioni: sezioniAperte, chat: chatAperte, pesi: pesiAperti, macro: macroAperti })); } catch (e) {} }, [attiviAperti, disattivatiAperti, cestinoAperto, resetAperto, sezioniAperte, chatAperte, pesiAperti, macroAperti]);
  const [clienteResetId, setClienteResetId] = useState('');
  // Pila delle ultime operazioni annullabili (solo in memoria, si azzera
  // ricaricando la pagina): serve da scorciatoia immediata dopo un
  // errore, in particolare dopo aver cestinato una scheda per sbaglio.
  const [cronologia, setCronologia] = useState([]);
  const registraAzione = (azione) => setCronologia((c) => [azione, ...c].slice(0, 10));

  // La chat mostra solo gli ultimi 4 messaggi: il riquadro scorre e si
  // posiziona in fondo (ultimi messaggi) quando si apre la chat o quando
  // arriva un nuovo messaggio. Se il coach sta leggendo i messaggi vecchi
  // non viene riportato in fondo.
  useEffect(() => {
    Object.keys(chatAperte).forEach((id) => {
      const el = threadRefs.current[id];
      if (!el) return;
      const n = messaggi.filter((m) => m.cliente_id === id).length
        + checks.filter((k) => k.cliente_id === id && k.note).length
        + checks.filter((k) => k.cliente_id === id && k.note && k.risposta).length;
      const appenaAperta = chatAperte[id] && !chatApertePrec.current[id];
      if (chatAperte[id] && (appenaAperta || n > (threadLen.current[id] || 0))) {
        el.scrollTop = el.scrollHeight;
      }
      threadLen.current[id] = n;
    });
    chatApertePrec.current = chatAperte;
  }, [messaggi, checks, chatAperte]);

  // Letti sul dispositivo (solo id, nessun testo): fallback se l'update
  // server di chat/pesi fallisce o manca la rete. Restano dopo il logout
  // (vedi cancellaCachePersonale), così anteprime e notifiche già lette
  // non ricompaiono a refresh/nuovo accesso; a ogni carica online vengono
  // riallineati sul server e ripuliti dagli id non più esistenti.
  const leggiLettiDispositivo = () => {
    try {
      const v = JSON.parse(window.localStorage.getItem('coach-letti-dispositivo') || '{}');
      return {
        messaggi: Array.isArray(v?.messaggi) ? v.messaggi.filter((id) => typeof id === 'string') : [],
        checks: Array.isArray(v?.checks) ? v.checks.filter((id) => typeof id === 'string') : [],
      };
    } catch (e) { return { messaggi: [], checks: [] }; }
  };
  const scriviLettiDispositivo = (letti) => {
    try { window.localStorage.setItem('coach-letti-dispositivo', JSON.stringify(letti)); } catch (e) {}
  };
  const salvaLettiDispositivo = ({ messaggi: idsMsg = [], checks: idsCheck = [] } = {}) => {
    const attuali = leggiLettiDispositivo();
    scriviLettiDispositivo({
      messaggi: [...new Set([...attuali.messaggi, ...idsMsg])],
      checks: [...new Set([...attuali.checks, ...idsCheck])],
    });
  };

  // Feedback macro visti per ID, non per conteggio: eliminazione o
  // cestino scheda non devono nascondere feedback successivi.
  // Compatibilità: vecchi valori numerici = primi N in ordine
  // cronologico scheda/indice; alla prossima apertura diventano ID.
  const chiaveMacro = (scheda, feedback, idx) => `${scheda.id}:${feedback?.id || idx}`;
  // Date reali (punto 15): stesso ordinamento unico delle schede
  // (data programmazione esistente, poi creazione, poi id), qui dal
  // più vecchio al più recente. Mai confronto stringa sulla data.
  const macroCronologici = (schedeCliente) => [...ordinaSchedePerDataProgrammazione(schedeCliente)].reverse()
    .flatMap((sch) => (sch.dati?.feedbackMacro || []).map((f, idx) => ({
      ...f, scheda: sch, idx, chiave: chiaveMacro(sch, f, idx),
    })));
  // Pannello coach, Macro feedback compatto: s{n} attaccato a F,
  // macro neri con K/C/P/G in grassetto. Con più schemi nella scheda
  // mostra la media dei valori e (M) subito a destra.
  const numeroMacro = (valore) => {
    const n = parseFloat(String(valore ?? '').replace(',', '.'));
    return Number.isFinite(n) ? n : null;
  };
  const macroFeedbackPannello = (scheda) => {
    const righe = (scheda.dati?.kcal || []).filter((r) => [r.target, r.carboidrati, r.proteine, r.grassi].some((v) => numeroMacro(v) !== null));
    const media = (valori) => {
      const presenti = valori.filter((v) => v !== null);
      return presenti.length ? Math.round(presenti.reduce((somma, v) => somma + v, 0) / presenti.length) : '—';
    };
    return {
      media: righe.length > 1,
      k: media(righe.map((r) => { const c = numeroMacro(r.carboidrati); const proteine = numeroMacro(r.proteine); const g = numeroMacro(r.grassi); return c === null && proteine === null && g === null ? numeroMacro(r.target) : (c || 0) * 4 + (proteine || 0) * 4 + (g || 0) * 9; })),
      c: media(righe.map((r) => numeroMacro(r.carboidrati))),
      p: media(righe.map((r) => numeroMacro(r.proteine))),
      g: media(righe.map((r) => numeroMacro(r.grassi))),
    };
  };
  const partiFeedbackMacro = (testo) => {
    const corrispondenza = String(testo || '').match(/^Fame\s+(\d+(?:[.,]\d+)?)\s*\/\s*10(?:\s*[—-]\s*([\s\S]*))?$/i);
    return corrispondenza
      ? { fame: corrispondenza[1], commento: (corrispondenza[2] || '').trim() }
      : { fame: null, commento: String(testo || '').trim() };
  };
  const macroNonVisti = (voci, visto) => {
    if (Array.isArray(visto)) {
      const visti = new Set(visto);
      return voci.filter((f) => !visti.has(f.chiave));
    }
    const conteggio = Number(visto || 0);
    return Number.isFinite(conteggio) && conteggio > 0 ? voci.slice(conteggio) : voci;
  };

  // Dettaglio completo di un solo cliente: programmazioni intere,
  // tutta la chat, tutti i pesi e feedback. Parte solo aprendo la
  // sua tendina (o al refresh mentre è aperta); gli altri clienti
  // restano al riepilogo leggero.
  const caricaDettaglioCliente = async (clienteId, { forza = false } = {}) => {
    if (!clienteId) return null;
    if (!forza && dettagliCliente[clienteId]?.stato === 'pronto') return null;
    const sequenza = ++sequenzaDettaglioRef.current;
    setDettagliCliente((correnti) => ({
      ...correnti,
      [clienteId]: { stato: correnti[clienteId]?.stato === 'pronto' ? 'pronto' : 'caricamento', errore: '' },
    }));
    let dettaglio = null;
    try {
      const [s, k, m] = await Promise.all([
        caricaTutteLeRighe(() => supabase.from('schede').select('*').eq('cliente_id', clienteId).order('updated_at', { ascending: false }).order('id', { ascending: false })),
        caricaTutteLeRighe(() => supabase.from('checks').select('*').eq('cliente_id', clienteId).order('created_at', { ascending: false }).order('id', { ascending: false })),
        caricaTutteLeRighe(() => supabase.from('messaggi').select('*').eq('cliente_id', clienteId).order('created_at', { ascending: false }).order('id', { ascending: false })),
      ]);
      if (s.error || k.error || m.error) throw new Error('dettaglio non caricato');
      dettaglio = { schede: s.data || [], checks: k.data || [], messaggi: m.data || [] };
      if (coachIdRef.current) {
        salvaCache(`coach-dettaglio:${coachIdRef.current}:${clienteId}`, dettaglio);
        // Cache editor: solo schede complete davvero caricate.
        const cache = leggiCache(`coach:${coachIdRef.current}`) || {};
        const altre = (cache.schede || []).filter((sch) => sch.cliente_id !== clienteId && !sch.__riepilogo);
        salvaCache(`coach:${coachIdRef.current}`, { ...cache, schede: [...dettaglio.schede, ...altre] });
      }
    } catch (e) {
      const cacheDettaglio = coachIdRef.current
        ? leggiCache(`coach-dettaglio:${coachIdRef.current}:${clienteId}`)
        : null;
      const cacheVecchia = coachIdRef.current ? (leggiCache(`coach:${coachIdRef.current}`) || {}) : {};
      const daVecchia = {
        schede: (cacheVecchia.schede || []).filter((sch) => sch.cliente_id === clienteId && !sch.__riepilogo),
        checks: (cacheVecchia.checks || []).filter((chk) => chk.cliente_id === clienteId),
        messaggi: (cacheVecchia.messaggi || []).filter((msg) => msg.cliente_id === clienteId),
      };
      dettaglio = cacheDettaglio || (daVecchia.schede.length || daVecchia.checks.length || daVecchia.messaggi.length ? daVecchia : null);
      if (!dettaglio) {
        if (sequenza === sequenzaDettaglioRef.current) {
          setDettagliCliente((correnti) => ({ ...correnti, [clienteId]: { stato: 'errore', errore: 'Dettagli non caricati. Controlla la connessione e riprova.' } }));
        }
        return null;
      }
    }
    if (sequenza !== sequenzaDettaglioRef.current) return dettaglio;
    const lettiDispositivo = leggiLettiDispositivo();
    const idsMsgLetti = new Set(lettiDispositivo.messaggi);
    const idsCheckLetti = new Set(lettiDispositivo.checks);
    const checksDettaglio = dettaglio.checks.map((chk) => (idsCheckLetti.has(chk.id) ? { ...chk, letto: true } : chk));
    const messaggiDettaglio = dettaglio.messaggi.map((msg) => (
      msg.autore === 'cliente' && idsMsgLetti.has(msg.id) ? { ...msg, letto: true } : msg
    ));
    setSchede((correnti) => [...correnti.filter((sch) => sch.cliente_id !== clienteId), ...dettaglio.schede]);
    setChecks((correnti) => [...correnti.filter((chk) => chk.cliente_id !== clienteId), ...checksDettaglio]);
    setMessaggi((correnti) => {
      const nuovi = [...correnti.filter((msg) => msg.cliente_id !== clienteId), ...messaggiDettaglio];
      messaggiRef.current = nuovi;
      return nuovi;
    });
    setDettagliCliente((correnti) => ({ ...correnti, [clienteId]: { stato: 'pronto', errore: '' } }));
    return { ...dettaglio, checks: checksDettaglio, messaggi: messaggiDettaglio };
  };

  const carica = async () => {
    const sequenza = ++sequenzaCaricaRef.current;
    const { user, profile } = await sessioneCorrente();
    if (sequenza !== sequenzaCaricaRef.current) return;
    if (!profile || profile.ruolo !== 'coach') {
      router.replace('/login');
      return;
    }
    setCoachId(user.id);
    coachIdRef.current = user.id;
    let c; let s; let k; let m;
    try {
      // Solo riepilogo leggero: profili, schede senza dati completi
      // (conteggio, data, prossimo check, feedback da contare) e
      // sole righe non lette di checks/messaggi (conteggi, anteprime
      // novità e numerino invariati). Dettagli completi solo
      // all'apertura della tendina del cliente.
      [c, s, k, m] = await Promise.all([
        caricaTutteLeRighe(() => supabase.from('profiles').select('id, email, nome, ruolo, stato, sesso, ultimo_accesso, programmazione_da_sviluppare, created_at').order('created_at', { ascending: false }).order('id', { ascending: false })),
        caricaTutteLeRighe(() => supabase.from('schede').select(SELECT_SCHEDE_RIEPILOGO).order('updated_at', { ascending: false }).order('id', { ascending: false })),
        caricaTutteLeRighe(() => supabase.from('checks').select('id, cliente_id, peso, note, letto, created_at').or('letto.is.null,letto.eq.false').order('created_at', { ascending: false }).order('id', { ascending: false })),
        caricaTutteLeRighe(() => supabase.from('messaggi').select('id, cliente_id, autore, testo, letto, chiave_idempotenza, created_at').eq('autore', 'cliente').or('letto.is.null,letto.eq.false').order('created_at', { ascending: false }).order('id', { ascending: false })),
      ]);
    } catch { c = s = k = m = { data: null, error: true }; }
    if (sequenza !== sequenzaCaricaRef.current) return;
    const online = !c.error && !s.error && !k.error && !m.error;
    if (!online) {
      const cache = leggiCache(`coach-riepilogo:${user.id}`) || leggiCache(`coach:${user.id}`) || {};
      c = { data: cache.clienti || [] };
      s = { data: (cache.schede || []).map(schedaRiepilogoDaRiga) };
      k = { data: (cache.checks || []).filter((chk) => !chk.letto) };
      m = { data: (cache.messaggi || []).filter((msg) => msg.autore === 'cliente' && !msg.letto) };
    }
    const schedeRiepilogo = (s.data || []).map(schedaRiepilogoDaRiga);
    const lettiDispositivo = leggiLettiDispositivo();
    const idsMsgLetti = new Set(lettiDispositivo.messaggi);
    const idsCheckLetti = new Set(lettiDispositivo.checks);
    const messaggiData = (m.data || []).map((msg) => (
      msg.autore === 'cliente' && idsMsgLetti.has(msg.id) ? { ...msg, letto: true } : msg
    ));
    const checksData = (k.data || []).map((chk) => (
      idsCheckLetti.has(chk.id) ? { ...chk, letto: true } : chk
    ));
    if (online) {
      // Riallinea il server per i letti solo sul dispositivo, senza
      // bloccare il pannello. Gli id restano salvati: dal solo
      // riepilogo non si distingue eliminato da già letto.
      const daSyncMsg = (m.data || []).filter((msg) => msg.autore === 'cliente' && !msg.letto && idsMsgLetti.has(msg.id)).map((msg) => msg.id);
      const daSyncCheck = (k.data || []).filter((chk) => !chk.letto && idsCheckLetti.has(chk.id)).map((chk) => chk.id);
      if (daSyncMsg.length > 0 || daSyncCheck.length > 0) {
        (async () => {
          try { if (daSyncMsg.length > 0) await supabase.from('messaggi').update({ letto: true }).in('id', daSyncMsg); } catch (e) {}
          try { if (daSyncCheck.length > 0) await supabase.from('checks').update({ letto: true }).in('id', daSyncCheck); } catch (e) {}
        })();
      }
      salvaCache(`coach-riepilogo:${user.id}`, { clienti: c.data || [], schede: schedeRiepilogo, checks: checksData, messaggi: messaggiData });
      // Cache coach/editor e calendario: non svuotarla col riepilogo.
      const cacheCoach = leggiCache(`coach:${user.id}`) || {};
      salvaCache(`coach:${user.id}`, { ...cacheCoach, clienti: c.data || [], appuntamentiSenzaScheda: datiCalendarioRef.current.appuntamentiSenzaScheda, storicoAppuntamenti: datiCalendarioRef.current.storicoAppuntamenti, ombreCancellate: datiCalendarioRef.current.ombreCancellate, promemoriaInviati: datiCalendarioRef.current.promemoriaInviati, promemoriaPeso: promemoriaPesoRef.current });
    }
    const clienteAperto = clienteApertoId(sezioniAperteRef.current);
    setDettagliCliente((correnti) => (clienteAperto && correnti[clienteAperto] ? { [clienteAperto]: correnti[clienteAperto] } : {}));
    setClienti(c.data || []);
    setSchede((correnti) => unisciSchedeRiepilogoDettaglio(schedeRiepilogo, correnti, clienteAperto));
    setChecks((correnti) => unisciRigheRiepilogoDettaglio(checksData, correnti, clienteAperto));
    setMessaggi((correnti) => {
      const nuovi = unisciRigheRiepilogoDettaglio(messaggiData, correnti, clienteAperto);
      messaggiRef.current = nuovi;
      return nuovi;
    });
    setCaricamento(false);
    // Tendina già aperta (ripristino o refresh 60s): aggiorna solo
    // il dettaglio di quel cliente, senza bloccare il pannello.
    if (clienteAperto) caricaDettaglioCliente(clienteAperto, { forza: true });
  };

  // Dati calendario/promemoria peso: caricati solo all'apertura
  // della rispettiva tendina e aggiornati ogni 60 secondi solo
  // finché resta aperta. Se la migrazione non è attiva o manca la
  // rete valgono cache e comportamento di sempre (calendario con
  // scheda funzionante, avviso dai messaggi già in chat, tendina
  // bilancia che segnala errore solo al salvataggio).
  const aggiornaCacheCoach = (parziale) => {
    if (!coachIdRef.current) return;
    const cache = leggiCache(`coach:${coachIdRef.current}`) || {};
    salvaCache(`coach:${coachIdRef.current}`, { ...cache, ...parziale });
  };
  const caricaCalendario = async () => {
    if (caricaCalendarioInCorsoRef.current) return;
    caricaCalendarioInCorsoRef.current = true;
    try {
      const [appCal, storicoCal, cancellateCal, promLog, promChiavi] = await Promise.all([
        caricaTutteLeRighe(() => supabase.from('appuntamenti_calendario_coach').select('*').order('data_check', { ascending: true }).order('id', { ascending: true }))
          .catch(() => ({ data: null, error: true })),
        // Ombre storico: tabella separata, se la migrazione non è
        // ancora applicata il calendario attivo resta quello di sempre.
        caricaTutteLeRighe(() => supabase.from('storico_appuntamenti_calendario_coach').select('*').order('data_check', { ascending: true }).order('id', { ascending: true }))
          .catch(() => ({ data: null, error: true })),
        caricaTutteLeRighe(() => supabase.from('ombre_appuntamenti_cancellate_coach').select('*').order('data_check', { ascending: true }).order('id', { ascending: true }))
          .catch(() => ({ data: null, error: true })),
        caricaTutteLeRighe(() => supabase.from('promemoria_check_log').select('cliente_id, data_check, messaggio_id, push_inviata_at, push_esito').order('data_check', { ascending: true }).order('cliente_id', { ascending: true }))
          .catch(() => ({ data: null, error: true })),
        // Solo chiavi promemoria già inviati: nel pannello i messaggi
        // completi non sono più caricati per tutti i clienti.
        caricaTutteLeRighe(() => supabase.from('messaggi').select('chiave_idempotenza').like('chiave_idempotenza', 'promemoria-check:%').order('created_at', { ascending: true }).order('id', { ascending: true }))
          .catch(() => ({ data: null, error: true })),
      ]);
      const cache = leggiCache(`coach:${coachIdRef.current}`) || {};
      const appuntamentiSenzaSchedaData = appCal?.error
        ? (promLog?.error ? (cache.appuntamentiSenzaScheda || []) : [])
        : (appCal?.data || []);
      const promemoriaInviatiData = [
        ...(promLog?.error
          ? (appCal?.error ? (cache.promemoriaInviati || []) : [])
          : (promLog?.data || [])
            .filter((r) => r && typeof r === 'object' && r.messaggio_id)
            .map((r) => ({ cliente_id: r.cliente_id, data_check: String(r.data_check || '').slice(0, 10), push_inviata_at: r.push_inviata_at || null, push_esito: r.push_esito || null }))),
        ...(promChiavi?.error ? messaggiRef.current : (promChiavi?.data || []))
          .map((msg) => msg.chiave_idempotenza)
          .filter((chiave) => typeof chiave === 'string' && chiave.startsWith('promemoria-check:')),
      ];
      const storicoAppuntamentiData = storicoCal?.error
        ? (cache.storicoAppuntamenti || [])
        : (storicoCal?.data || []);
      const ombreCancellateData = cancellateCal?.error
        ? (cache.ombreCancellate || [])
        : (cancellateCal?.data || []);
      datiCalendarioRef.current = { appuntamentiSenzaScheda: appuntamentiSenzaSchedaData, storicoAppuntamenti: storicoAppuntamentiData, ombreCancellate: ombreCancellateData, promemoriaInviati: promemoriaInviatiData };
      setAppuntamentiSenzaScheda(appuntamentiSenzaSchedaData);
      setStoricoAppuntamenti(storicoAppuntamentiData);
      setOmbreCancellate(ombreCancellateData);
      setPromemoriaInviati(promemoriaInviatiData);
      if (!appCal?.error || !promLog?.error) {
        aggiornaCacheCoach({ appuntamentiSenzaScheda: appuntamentiSenzaSchedaData, storicoAppuntamenti: storicoAppuntamentiData, ombreCancellate: ombreCancellateData, promemoriaInviati: promemoriaInviatiData });
      }
    } catch (e) {
      const cache = leggiCache(`coach:${coachIdRef.current}`) || {};
      datiCalendarioRef.current = {
        appuntamentiSenzaScheda: cache.appuntamentiSenzaScheda || [],
        storicoAppuntamenti: cache.storicoAppuntamenti || [],
        ombreCancellate: cache.ombreCancellate || [],
        promemoriaInviati: cache.promemoriaInviati || [],
      };
      setAppuntamentiSenzaScheda(datiCalendarioRef.current.appuntamentiSenzaScheda);
      setStoricoAppuntamenti(datiCalendarioRef.current.storicoAppuntamenti);
      setOmbreCancellate(datiCalendarioRef.current.ombreCancellate || []);
      setPromemoriaInviati(datiCalendarioRef.current.promemoriaInviati);
    } finally {
      caricaCalendarioInCorsoRef.current = false;
    }
  };
  const caricaPromemoriaPeso = async () => {
    if (caricaPromemoriaPesoInCorsoRef.current) return;
    caricaPromemoriaPesoInCorsoRef.current = true;
    try {
      const promPeso = await caricaTutteLeRighe(() => supabase.from('promemoria_peso_clienti').select('*').order('giorno', { ascending: true }).order('ora', { ascending: true }).order('id', { ascending: true }))
        .catch(() => ({ data: null, error: true }));
      const cache = leggiCache(`coach:${coachIdRef.current}`) || {};
      const promemoriaPesoData = promPeso?.error ? (cache.promemoriaPeso || []) : (promPeso?.data || []);
      promemoriaPesoRef.current = promemoriaPesoData;
      setPromemoriaPeso(promemoriaPesoData);
      if (!promPeso?.error) aggiornaCacheCoach({ promemoriaPeso: promemoriaPesoData });
    } catch (e) {
      const cache = leggiCache(`coach:${coachIdRef.current}`) || {};
      promemoriaPesoRef.current = cache.promemoriaPeso || [];
      setPromemoriaPeso(promemoriaPesoRef.current);
    } finally {
      caricaPromemoriaPesoInCorsoRef.current = false;
    }
  };
  useEffect(() => {
    if (calendarioAperto && coachId) caricaCalendario();
    // caricaCalendario usa solo ref e setter stabili.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [calendarioAperto, coachId]);
  useEffect(() => {
    if (promemoriaPesoAperto && coachId) caricaPromemoriaPeso();
    // caricaPromemoriaPeso usa solo ref e setter stabili.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [promemoriaPesoAperto, coachId]);

  useEffect(() => {
    carica();
    // Ripiego notifica coach 20 minuti prima del check: stessa
    // corsa separata del cron ogni minuto, in silenzio, così
    // l'avviso push parte anche se il cron non scatta. Solo
    // banner push: nessun avviso nel pannello, anti-duplicati
    // sul server.
    controllaNotificaCoachCheck20();
    // Aggiorna l'elenco ogni 60 secondi, così il pallino verde dei clienti
    // online si accende e si spegne senza ricaricare la pagina.
    const timer = setInterval(() => {
      carica();
      controllaNotificaCoachCheck20();
      if (calendarioApertoRef.current) caricaCalendario();
      if (promemoriaPesoApertoRef.current) caricaPromemoriaPeso();
    }, 60 * 1000);
    return () => clearInterval(timer);
  }, []);

  // Numerino coach: riallinea l'icona a ogni aggiornamento del
  // pannello (messaggi + pesi + feedback macro + pending).
  useEffect(() => {
    if (!coachId || caricamento || !macroVistiCaricati) return;
    const approvati = new Set(clienti.filter((c) => c.ruolo === 'cliente' && c.stato === 'approved').map((c) => c.id));
    const messaggiNonLetti = messaggi.filter((m) => m.autore === 'cliente' && !m.letto && approvati.has(m.cliente_id)).length;
    const pesiNonVisti = checks.filter((k) => !k.letto && k.peso != null && approvati.has(k.cliente_id)).length;
    const feedbackNuovi = clienti
      .filter((c) => approvati.has(c.id))
      .reduce((n, c) => n + macroNonVisti(
        macroCronologici(schede.filter((sch) => sch.cliente_id === c.id && !sch.dati?.cestinata)),
        macroVisti[c.id],
      ).length, 0);
    const pending = clienti.filter((c) => c.ruolo === 'cliente' && c.stato === 'pending').length;
    impostaNumerino(messaggiNonLetti + pesiNonVisti + feedbackNuovi + pending);
    if (feedbackNuovi === 0 && Date.now() - (window.__numerinoFeedbackSync || 0) > 5 * 60 * 1000) {
      window.__numerinoFeedbackSync = Date.now();
      fetchAutenticata('/api/coach/numerino', {
        method: 'POST', cache: 'no-store',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ feedbackVisti: true }),
      }, { userId: coachId }).catch(() => {});
    }
    // macroCronologici/macroNonVisti ricreate a ogni render.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [coachId, caricamento, macroVistiCaricati, clienti, messaggi, checks, schede, macroVisti]);

  const impostaStato = async (id, stato, registra = true) => {
    const cliente = clienti.find((c) => c.id === id);
    const { data: aggiornato, error } = await supabase.from('profiles').update({ stato }).eq('id', id).select('id, stato').maybeSingle();
    if (error || !aggiornato || aggiornato.stato !== stato) setMessaggio(`Errore: ${error?.message || 'stato non aggiornato'}`);
    else {
      if (registra && cliente) registraAzione({ tipo: 'stato-cliente', etichetta: `stato di ${cliente.nome || cliente.email}`, clienteId: id, statoPrecedente: cliente.stato });
      setMessaggio(`Cliente ${stato === 'approved' ? 'approvato' : 'disattivato'}.`); carica();
    }
  };

  const rinominaCliente = async (cliente) => {
    const nome = (nuovoNome[cliente.id] || '').trim();
    if (!nome) { setMessaggio('Scrivi il nuovo nome.'); return; }
    const { data: aggiornato, error } = await supabase.from('profiles').update({ nome }).eq('id', cliente.id).select('id, nome').maybeSingle();
    if (error || !aggiornato || aggiornato.nome !== nome) setMessaggio(`Errore: ${error?.message || 'nome non aggiornato'}`);
    else { setRinominaAperta({ ...rinominaAperta, [cliente.id]: false }); setMessaggio('Cliente rinominato.'); carica(); }
  };

  // Segna/toglie il segno "programmazione da sviluppare": il nome del
  // cliente resta arancione nel pannello finché il coach non lo toglie.
  // Dal riepilogo non si scrive mai dati parziali: prima si legge
  // la scheda completa, poi si aggiorna.
  // Sempre lettura fresca dal server (punti 11/19): le azioni di
  // spostamento (Cestino/Ripristina/elimina) non devono partire da
  // una copia in memoria vecchia né sovrascrivere modifiche arrivate
  // nel frattempo.
  const leggiSchedaCompleta = async (scheda) => {
    if (!scheda?.id) return null;
    const { data, error } = await supabase.from('schede').select('*').eq('id', scheda.id).maybeSingle();
    return error ? null : data;
  };
  // Cambio M/F (punto 19): salvataggio immediato e verificato riga
  // per riga; la schermata cambia (popup chiuso, lista ricaricata)
  // solo dopo la conferma del server. Se un passaggio fallisce,
  // errore vero e rollback di profilo e schede già toccate.
  const cambiaSesso = async (cliente, schedeCliente, nuovo) => {
    const complete = await caricaTutteLeRighe(() => supabase.from('schede').select('*').eq('cliente_id', cliente.id).order('updated_at', { ascending: false }).order('id', { ascending: false }));
    if (complete.error) { setMessaggio('Errore: sesso non aggiornato. Controlla la connessione e riprova.'); return; }
    const sessoPrima = cliente.sesso || null;
    const schedeToccate = [];
    let profiloToccato = false;
    try {
      const { data: profiloAggiornato, error: erroreProfilo } = await supabase.from('profiles')
        .update({ sesso: nuovo }).eq('id', cliente.id).select('id, sesso').maybeSingle();
      if (erroreProfilo || !profiloAggiornato || profiloAggiornato.sesso !== nuovo) {
        throw new Error(erroreProfilo?.message || 'profilo non aggiornato');
      }
      profiloToccato = true;
      for (const sch of complete.data || []) {
        const { data: aggiornata, error } = await supabase.from('schede')
          .update({ dati: { ...(sch.dati || {}), sesso: nuovo }, updated_at: new Date().toISOString() })
          .eq('id', sch.id).select('id').maybeSingle();
        if (error || !aggiornata) throw new Error(error?.message || 'scheda non aggiornata');
        schedeToccate.push(sch);
      }
    } catch (e) {
      // Rollback: si rimette il sesso precedente dove era già cambiato.
      for (const sch of schedeToccate) {
        await supabase.from('schede')
          .update({ dati: sch.dati, updated_at: new Date().toISOString() }).eq('id', sch.id);
      }
      if (profiloToccato) {
        await supabase.from('profiles').update({ sesso: sessoPrima }).eq('id', cliente.id);
      }
      setMessaggio(`Errore: sesso non aggiornato (${e.message}). Controlla la connessione e riprova.`);
      carica();
      return;
    }
    setSessoPopupId(null);
    carica();
  };
  const segnaDaSviluppare = async (cliente) => {
    const nuovo = !cliente.programmazione_da_sviluppare;
    const { data: aggiornato, error } = await supabase.from('profiles').update({ programmazione_da_sviluppare: nuovo }).eq('id', cliente.id).select('id, programmazione_da_sviluppare').maybeSingle();
    if (error || !aggiornato || aggiornato.programmazione_da_sviluppare !== nuovo) setMessaggio(`Errore: ${error?.message || 'segno non aggiornato'}`);
    else carica();
  };

  const reimpostaPassword = async (cliente) => {
    const pwd = nuovaPassword[cliente.id];
    if (!pwd || pwd.length < 8) {
      setMessaggio('La nuova password deve avere almeno 8 caratteri.');
      return;
    }
    let res;
    try {
      res = await fetchAutenticata('/api/coach/reset-password', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ userId: cliente.id, nuovaPassword: pwd }),
      });
    } catch (e) {
      setMessaggio(`Errore: ${e.message || 'Sessione scaduta: accedi di nuovo.'}`);
      return;
    }
    const body = await res.json().catch(() => ({}));
    if (!res.ok) setMessaggio(`Errore: ${body.errore || 'impossibile reimpostare la password'}`);
    else {
      setMessaggio(`Password di ${cliente.nome || cliente.email} reimpostata. Comunicala al cliente in privato (non via email automatica).`);
      setNuovaPassword({ ...nuovaPassword, [cliente.id]: '' });
    }
  };

  const reimpostaPasswordSelezionato = () => {
    const cliente = clienti.find((c) => c.id === clienteResetId);
    if (!cliente) { setMessaggio('Scegli il cliente.'); return; }
    reimpostaPassword(cliente);
  };

  const nuovaScheda = async (cliente) => {
    // Serve il dettaglio completo (precedente + copie condivise):
    // se non è ancora pronto lo carica ora, solo per questo cliente.
    const dettaglio = dettagliCliente[cliente.id]?.stato === 'pronto'
      ? null
      : await caricaDettaglioCliente(cliente.id, { forza: true });
    const schedeDettaglio = dettaglio?.schede || schede.filter((x) => x.cliente_id === cliente.id);
    if (schedeDettaglio.some((x) => x.__riepilogo)) { setMessaggio('Dettagli cliente non caricati. Controlla la connessione e riprova.'); return; }
    const dati = nuovaSchedaVuota();
    dati.clienteNome = cliente.nome || cliente.email;
    // Precompila dalla programmazione più recente del cliente: solo sesso,
    // data di nascita (l'età si calcola da sola), righe kcal/macro e programmi.
    // Senza programmazione precedente (prima scheda) il sesso viene da
    // quello scelto in registrazione, salvato sul profilo.
    // Tutto il resto della raccolta dati resta vuoto: niente peso, altezza,
    // circonferenze, pliche o BIA. La data scheda resta quella di oggi.
    const precedente = ordinaSchedePerDataProgrammazione(
      schedeDettaglio.filter((s) => !s.dati?.cestinata)
    )[0];
    dati.sesso = sessoNuovaScheda(cliente.sesso, precedente?.dati?.sesso);
    if (precedente?.dati) {
      const copia = (v) => JSON.parse(JSON.stringify(v));
      if (precedente.dati.anagrafica?.dataNascita) dati.anagrafica.dataNascita = precedente.dati.anagrafica.dataNascita;
      if (precedente.dati.anagrafica?.altezza) dati.anagrafica.altezza = precedente.dati.anagrafica.altezza;
      if (Array.isArray(precedente.dati.kcal) && precedente.dati.kcal.length > 0) dati.kcal = copia(precedente.dati.kcal);
      if (Array.isArray(precedente.dati.integrazione) && precedente.dati.integrazione.length > 0) dati.integrazione = copia(precedente.dati.integrazione);
      if (precedente.dati.noteMacro) dati.noteMacro = precedente.dati.noteMacro;
      if (Array.isArray(precedente.dati.programmi) && precedente.dati.programmi.length > 0) dati.programmi = programmiSenzaCarichi(copia(precedente.dati.programmi));
      if (Array.isArray(precedente.dati.attivazione) && precedente.dati.attivazione.length > 0) dati.attivazione = copia(precedente.dati.attivazione);
      if (Array.isArray(precedente.dati.defaticamento) && precedente.dati.defaticamento.length > 0) dati.defaticamento = copia(precedente.dati.defaticamento);
    }
    // Diario e alimenti creati unici del cliente: la nuova programmazione
    // nasce già con la stessa copia condivisa dalle altre.
    const schedeCliente = schedeDettaglio;
    if (schedeCliente.length) {
      const canonico = diarioCanonico([
        ...ordinaSchedePerDataProgrammazione(schedeCliente.filter((x) => !x.dati?.cestinata)),
        ...ordinaSchedePerDataProgrammazione(schedeCliente.filter((x) => x.dati?.cestinata)),
      ]);
      dati.diarioAlimentare = canonico.diario;
      dati.diarioAlimentareMeta = canonico.meta;
      const personalizzatiCanonici = alimentiPersonalizzatiCanonici([
        ...ordinaSchedePerDataProgrammazione(schedeCliente.filter((x) => !x.dati?.cestinata)),
        ...ordinaSchedePerDataProgrammazione(schedeCliente.filter((x) => x.dati?.cestinata)),
      ]);
      dati.alimentiPersonalizzati = personalizzatiCanonici.alimenti;
      dati.alimentiPersonalizzatiMeta = personalizzatiCanonici.meta;
      const giornateCanoniche = giornateSalvateCanoniche([
        ...ordinaSchedePerDataProgrammazione(schedeCliente.filter((x) => !x.dati?.cestinata)),
        ...ordinaSchedePerDataProgrammazione(schedeCliente.filter((x) => x.dati?.cestinata)),
      ]);
      dati.giornateAlimentari = giornateCanoniche.giornate;
      dati.giornateAlimentariMeta = giornateCanoniche.meta;
    }
    const { data, error } = await supabase.from('schede').insert({ cliente_id: cliente.id, dati }).select().single();
    if (error) setMessaggio(`Errore: ${error.message}`);
    else router.push(`/coach/scheda/${data.id}`);
  };

  // "Elimina" non cancella subito: sposta la scheda nel Cestino,
  // da dove si può ripristinare. Solo dal Cestino si elimina
  // definitivamente. Le schede cestinate non sono visibili al cliente.
  const eliminaScheda = async (schedaRiepilogo, registra = true) => {
    const scheda = await leggiSchedaCompleta(schedaRiepilogo);
    if (!scheda) { setMessaggio('Errore: scheda non caricata. Controlla la connessione e riprova.'); return; }
    if (scheda.dati?.cestinata) { setMessaggio('La scheda è già nel Cestino.'); setConfermaElimina(null); carica(); return; }
    const { data: aggiornata, error } = await supabase.from('schede').update({ dati: { ...(scheda.dati || {}), cestinata: true }, updated_at: new Date().toISOString() }).eq('id', scheda.id).select('id').maybeSingle();
    if (error || !aggiornata) setMessaggio(`Errore: ${error?.message || 'scheda non spostata nel Cestino'}`);
    else {
      if (registra) registraAzione({ tipo: 'cestina', etichetta: `cancellazione di ${scheda.dati?.clienteNome || 'scheda'}`, scheda });
      setMessaggio('Scheda spostata nel Cestino. Puoi annullare con ↩ o ripristinarla dal Cestino.'); setConfermaElimina(null); carica();
    }
  };

  // Ripristina (punto 19): salvataggio immediato, schermata aggiornata
  // solo dopo conferma; se sul server la scheda non è (più) nel
  // Cestino o la scrittura fallisce, errore vero e lista riallineata.
  const ripristinaScheda = async (schedaRiepilogo, registra = true) => {
    const scheda = await leggiSchedaCompleta(schedaRiepilogo);
    if (!scheda) { setMessaggio('Errore: scheda non caricata. Controlla la connessione e riprova.'); return; }
    if (!scheda.dati?.cestinata) { setMessaggio('Errore: la scheda non è nel Cestino, niente da ripristinare.'); carica(); return; }
    const dati = { ...(scheda.dati || {}) };
    delete dati.cestinata;
    const { data: aggiornata, error } = await supabase.from('schede').update({ dati, updated_at: new Date().toISOString() }).eq('id', scheda.id).select('id').maybeSingle();
    if (error || !aggiornata) { setMessaggio(`Errore: ${error?.message || 'scheda non ripristinata'}`); carica(); }
    else {
      if (registra) registraAzione({ tipo: 'ripristina', etichetta: `ripristino di ${scheda.dati?.clienteNome || 'scheda'}`, scheda });
      setMessaggio('Scheda ripristinata.'); carica();
    }
  };

  // Eliminazione definitiva (punto 11): ricontrolla lo stato
  // cestinata sul server subito prima e cancella con condizione
  // lato server (dati->>cestinata = true): una scheda ripristinata
  // nel frattempo non viene mai eliminata.
  const eliminaDefinitivamente = async (id, registra = true, opzioni = {}) => {
    const scheda = await leggiSchedaCompleta({ id });
    if (!scheda) {
      if (!opzioni.silenzioso) { setMessaggio('Errore: scheda non trovata sul server.'); setConfermaEliminaDefinitiva(null); carica(); }
      return false;
    }
    if (!scheda.dati?.cestinata) {
      if (!opzioni.silenzioso) { setMessaggio('Errore: la scheda non è nel Cestino, eliminazione definitiva annullata.'); setConfermaEliminaDefinitiva(null); carica(); }
      return false;
    }
    const { data: eliminate, error } = await supabase.from('schede').delete()
      .eq('id', id).eq('dati->>cestinata', 'true').select('id');
    if (error || !eliminate?.length) {
      if (!opzioni.silenzioso) { setMessaggio(`Errore: ${error?.message || 'scheda non eliminata (stato cambiato nel frattempo)'}`); carica(); }
      return false;
    }
    if (registra && scheda) registraAzione({ tipo: 'elimina-definitiva', etichetta: `eliminazione definitiva di ${scheda.dati?.clienteNome || 'scheda'}`, scheda });
    if (!opzioni.silenzioso) { setMessaggio('Scheda eliminata definitivamente.'); setConfermaEliminaDefinitiva(null); carica(); }
    return true;
  };

  // Annulla l'ultima operazione registrata (cestina, ripristina,
  // elimina definitiva, cambio stato cliente). Non registra
  // a sua volta nulla: un secondo tocco annulla l'operazione prima.
  const annullaUltima = async () => {
    const ultima = cronologia[0];
    if (!ultima) return;
    try {
      // Punto 19: la cronologia si consuma solo a conferma del
      // server; in caso di errore l'azione resta annullabile e la
      // schermata si riallinea con carica().
      if (ultima.tipo === 'cestina' || ultima.tipo === 'ripristina') {
        const fresca = await leggiSchedaCompleta({ id: ultima.scheda.id });
        if (!fresca) throw new Error('scheda non trovata sul server');
        const dati = { ...(fresca.dati || {}) };
        if (ultima.tipo === 'cestina') delete dati.cestinata;
        else dati.cestinata = true;
        const { data: aggiornata, error } = await supabase.from('schede')
          .update({ dati, updated_at: new Date().toISOString() }).eq('id', ultima.scheda.id)
          .select('id').maybeSingle();
        if (error || !aggiornata) throw new Error(error?.message || 'scheda non aggiornata');
        setMessaggio(ultima.tipo === 'cestina'
          ? 'Operazione annullata: scheda tornata dov\'era.'
          : 'Operazione annullata: scheda rimessa nel Cestino.');
      } else if (ultima.tipo === 'elimina-definitiva') {
        const { data: inserita, error } = await supabase.from('schede')
          .insert({ id: ultima.scheda.id, cliente_id: ultima.scheda.cliente_id, dati: ultima.scheda.dati })
          .select('id').maybeSingle();
        if (error || !inserita) throw new Error(error?.message || 'scheda non ripristinata');
        setMessaggio('Operazione annullata: scheda ripristinata dal Cestino.');
      } else if (ultima.tipo === 'stato-cliente') {
        const { data: aggiornato, error } = await supabase.from('profiles')
          .update({ stato: ultima.statoPrecedente }).eq('id', ultima.clienteId)
          .select('id, stato').maybeSingle();
        if (error || !aggiornato || aggiornato.stato !== ultima.statoPrecedente) {
          throw new Error(error?.message || 'stato non aggiornato');
        }
        setMessaggio('Operazione annullata.');
      }
      setCronologia((c) => c.slice(1));
      carica();
    } catch (e) {
      setMessaggio(`Errore nell'annullamento: ${e.message}`);
      carica();
    }
  };

  const eliminaCliente = async (cliente, opzioni = {}) => {
    if (!cliente || cliente.ruolo === 'coach') return false;
    let res;
    try {
      res = await fetchAutenticata('/api/coach/elimina-cliente', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ userId: cliente.id }),
      });
    } catch (e) {
      if (!opzioni.silenzioso) setMessaggio(`Errore: ${e.message || 'Sessione scaduta: accedi di nuovo.'}`);
      return false;
    }
    const body = await res.json().catch(() => ({}));
    if (!res.ok) { if (!opzioni.silenzioso) setMessaggio(`Errore: ${body.errore || 'impossibile eliminare il cliente'}`); return false; }
    if (!opzioni.silenzioso) { setMessaggio(`Cliente ${cliente.nome || cliente.email} eliminato.`); setConfermaEliminaCliente(null); carica(); }
    return true;
  };

  // Svuota tutto il Cestino (non solo ciò che è visibile con la ricerca):
  // prima i clienti cestinati, eliminati definitivamente con la rotta
  // sicura esistente, poi le schede cestinate rimaste. Parte solo dalla
  // conferma sul posto Annulla / Elimina tutto.
  const svuotaCestino = async () => {
    if (svuotamentoCestino) return;
    setSvuotamentoCestino(true);
    // Lista fresca dal server (punto 11): si svuota solo ciò che è
    // nel Cestino adesso, non ciò che la schermata ricordava.
    const [profiliFreschi, schedeFresche] = await Promise.all([
      caricaTutteLeRighe(() => supabase.from('profiles').select('id, email, nome, ruolo, stato').order('id', { ascending: false })),
      caricaTutteLeRighe(() => supabase.from('schede').select(SELECT_SCHEDE_RIEPILOGO).order('id', { ascending: false })),
    ]);
    if (profiliFreschi.error || schedeFresche.error) {
      setSvuotamentoCestino(false);
      setMessaggio('Errore: Cestino non ricontrollato sul server. Controlla la connessione e riprova.');
      return;
    }
    const clientiDaEliminare = (profiliFreschi.data || []).filter((c) => c.ruolo === 'cliente' && String(c.stato || '').startsWith('trashed'));
    const schedeDaEliminare = (schedeFresche.data || []).map(schedaRiepilogoDaRiga).filter((sch) => sch.dati?.cestinata);
    if (clientiDaEliminare.length === 0 && schedeDaEliminare.length === 0) {
      setSvuotamentoCestino(false);
      setConfermaSvuotaCestino(false);
      setMessaggio('Il Cestino è già vuoto.');
      carica();
      return;
    }
    const errori = [];
    for (const cliente of clientiDaEliminare) {
      if (!(await eliminaCliente(cliente, { silenzioso: true }))) errori.push(cliente.nome || cliente.email || 'cliente');
    }
    for (const scheda of schedeDaEliminare) {
      if (!(await eliminaDefinitivamente(scheda.id, false, { silenzioso: true }))) errori.push(scheda.dati?.clienteNome || 'scheda');
    }
    setSvuotamentoCestino(false);
    setConfermaSvuotaCestino(false);
    setConfermaEliminaCliente(null);
    setConfermaEliminaDefinitiva(null);
    setMessaggio(errori.length > 0 ? `Cestino svuotato solo in parte: non eliminati ${errori.join(', ')}.` : 'Cestino svuotato definitivamente.');
    carica();
  };

  // Il cliente prima va nel Cestino: stato 'trashed:<stato precedente>',
  // così Ripristina lo rimette esattamente com'era. Solo dal Cestino si
  // elimina definitivamente con eliminaCliente.
  const spostaClienteCestino = async (cliente) => {
    if (!cliente || cliente.ruolo === 'coach' || String(cliente.stato || '').startsWith('trashed')) return;
    const statoCestino = `trashed:${cliente.stato || 'approved'}`;
    const { data: aggiornato, error } = await supabase.from('profiles').update({ stato: statoCestino }).eq('id', cliente.id).select('id, stato').maybeSingle();
    if (error || !aggiornato || aggiornato.stato !== statoCestino) setMessaggio(`Errore: ${error?.message || 'cliente non spostato nel Cestino'}`);
    else { setMessaggio(`Cliente ${cliente.nome || cliente.email} spostato nel Cestino.`); setConfermaEliminaCliente(null); carica(); }
  };

  const ripristinaCliente = async (cliente) => {
    const precedente = String(cliente.stato || '').split(':')[1] || 'approved';
    const { data: aggiornato, error } = await supabase.from('profiles').update({ stato: precedente }).eq('id', cliente.id).select('id, stato').maybeSingle();
    if (error || !aggiornato || aggiornato.stato !== precedente) setMessaggio(`Errore: ${error?.message || 'cliente non ripristinato'}`);
    else { setMessaggio(`Cliente ${cliente.nome || cliente.email} ripristinato.`); carica(); }
  };

  const inviaChat = async (clienteId) => {
    const bozza = chatDraft[clienteId] || '';
    const testo = bozza.trim();
    if (!testo || inviiChatRef.current[clienteId]) return;
    if (messaggioChatTroppoLungo(bozza)) {
      setChatErrore((correnti) => ({ ...correnti, [clienteId]: ERRORE_MESSAGGIO_CHAT_TROPPO_LUNGO }));
      return;
    }
    inviiChatRef.current[clienteId] = true;
    // Feedback immediato sul bottone e errore nella chat stessa:
    // prima i click durante l'invio venivano ignorati in silenzio e
    // l'eventuale errore compariva solo in cima al pannello, fuori
    // schermo rispetto alla chat aperta ("clicco Invia e non parte").
    setChatInInvio((correnti) => ({ ...correnti, [clienteId]: true }));
    setChatErrore((correnti) => ({ ...correnti, [clienteId]: '' }));
    // Chiave idempotenza stabile per questa bozza: timeout, rete
    // caduta o riprova manuale riusano la stessa chiave e il server
    // ritrova lo stesso messaggio/esito push. Niente più ripiego
    // sull'inserimento diretto, che duplicava il messaggio senza
    // banner quando la rotta era lenta ma aveva già salvato.
    let voceChiave = chiaviChatRef.current[clienteId];
    if (!voceChiave || voceChiave.testo !== testo) {
      voceChiave = {
        testo,
        chiave: window.crypto?.randomUUID
          ? window.crypto.randomUUID()
          : 'xxxxxxxx-xxxx-4xxx-yxxx-xxxxxxxxxxxx'.replace(/[xy]/g, (c) => {
            const r = Math.floor(Math.random() * 16);
            return (c === 'x' ? r : (r & 0x3) | 0x8).toString(16);
          }),
      };
      chiaviChatRef.current[clienteId] = voceChiave;
    }
    try {
      // Invio idempotente (stessa chiave a ogni riprova): rete/500/503
      // si riprovano da soli, e un 409 "invio in corso" aspetta e
      // rilegge lo stesso messaggio invece di mostrare un errore
      // mentre il messaggio è già salvato in chat.
      let risposta;
      let dati = {};
      for (let tentativo = 0; tentativo < 8; tentativo += 1) {
        risposta = await fetchAutenticata('/api/coach/messaggio', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ clienteId, testo, chiaveIdempotenza: voceChiave.chiave }),
        }, { timeoutMs: 15000, riprovaServer: true });
        dati = await risposta.json().catch(() => ({}));
        if (risposta.status !== 409 || dati.motivo !== 'invio-in-corso' || tentativo === 7) break;
        await new Promise((risolvi) => setTimeout(risolvi, 3000));
      }
      if (!risposta.ok) {
        // Bozza e chiave restano: riprovare non duplica.
        setChatErrore((correnti) => ({ ...correnti, [clienteId]: dati.errore || 'Invio non riuscito. Riprova.' }));
        return;
      }
      delete chiaviChatRef.current[clienteId];
      // Pulisci solo se la bozza non è cambiata durante l'invio.
      setChatDraft((correnti) => (correnti[clienteId] === bozza ? { ...correnti, [clienteId]: '' } : correnti));
      const push = dati?.push;
      if (push && !push.inviate) {
        const motivo = motivoPushNonConsegnata(push.motivo);
        setChatErrore((correnti) => ({ ...correnti, [clienteId]: `Messaggio salvato in chat, ma banner non consegnato: ${motivo}.` }));
      }
      carica();
    } catch (e) {
      // Rete/timeout/auth: bozza e chiave conservate, nessun inserimento
      // diretto duplicabile. Riprovare riusa la stessa chiave.
      setChatErrore((correnti) => ({ ...correnti, [clienteId]: e?.message || 'Invio non riuscito. Riprova: il messaggio non verrà duplicato.' }));
    } finally {
      inviiChatRef.current[clienteId] = false;
      setChatInInvio((correnti) => ({ ...correnti, [clienteId]: false }));
    }
  };

  // Solo il coach può eliminare i messaggi della chat (i suoi e quelli del
  // cliente): il cliente non ha il bottone e la policy RLS non gli permette
  // la cancellazione. I vecchi feedback (check con nota) non si eliminano
  // da qui perché sono nella cronologia dei check.
  const eliminaMessaggio = async (id) => {
    const { error } = await supabase.from('messaggi').delete().eq('id', id);
    if (error) setMessaggio(`Errore: ${error.message}`);
    else { setConfermaEliminaMsg(null); carica(); }
  };

  // Solo il coach può eliminare una pesata inviata dal cliente.
  const eliminaMacroFeedback = async (scheda, idx) => {
    const dati = { ...scheda.dati, feedbackMacro: (scheda.dati?.feedbackMacro || []).filter((_, j) => j !== idx) };
    const { error } = await supabase.from('schede').update({ dati, updated_at: new Date().toISOString() }).eq('id', scheda.id);
    if (error) setMessaggio(`Errore: ${error.message}`);
    else { setConfermaEliminaMacroFeedback(null); carica(); }
  };

  const eliminaPesata = async (id) => {
    const { error } = await supabase.from('checks').delete().eq('id', id);
    if (error) setMessaggio(`Errore: ${error.message}`);
    else { setConfermaEliminaPesata(null); carica(); }
  };

  // Aprire la tendina di un cliente segna lette chat e feedback macro;
  // chiuderla segna letti anche i pesi (nessuna conferma "Segna letto":
  // la pesata notificata resta grigio chiaro finché la tendina è aperta
  // e sparisce da notifiche/anteprime/badge dopo la chiusura). Letti
  // salvati su dispositivo e server: non ricompaiono a refresh/rientro.
  const apriChiudiSezione = async (cliente) => {
    const aprendo = !sezioniAperte[cliente.id];
    const idsMacro = macroCronologici(schede.filter((sch) => sch.cliente_id === cliente.id && !sch.dati?.cestinata)).map((f) => f.chiave);
    const segnaVisti = () => {
      const viste = { ...novitaViste, [cliente.id]: new Date().toISOString() }; setNovitaViste(viste); try { window.localStorage.setItem('novita-clienti-viste', JSON.stringify(viste)); } catch (e) {}
      const anteprimaVisti = { ...macroAnteprimaVisti, [cliente.id]: idsMacro }; setMacroAnteprimaVisti(anteprimaVisti); try { window.localStorage.setItem('macro-anteprima-visti', JSON.stringify(anteprimaVisti)); } catch (e) {}
      const macroVistiNuovi = { ...macroVisti, [cliente.id]: idsMacro }; setMacroVisti(macroVistiNuovi); try { window.localStorage.setItem('macro-feedback-visti', JSON.stringify(macroVistiNuovi)); } catch (e) {}
    };
    if (timerSezioneRef.current) clearTimeout(timerSezioneRef.current);
    if (aprendo) {
      segnaVisti();
      setDettagliMontati((correnti) => (correnti.includes(cliente.id) ? correnti : [...correnti, cliente.id]));
      caricaDettaglioCliente(cliente.id);
      setChatAperte({}); setPesiAperti({}); setMacroAperti({});
    }
    if (aprendo && Object.keys(sezioniAperte).some((id) => sezioniAperte[id] && id !== cliente.id)) { setSezioniAperte({}); timerSezioneRef.current = setTimeout(() => setSezioniAperte({ [cliente.id]: true }), 280); } else setSezioniAperte(aprendo ? { [cliente.id]: true } : {});
    if (!aprendo) { setChatAperte({}); setPesiAperti({}); setMacroAperti({}); }
    // In apertura: messaggi cliente e vecchi feedback con nota.
    // In chiusura: tutto ciò che resta non letto, pesi inclusi (anche
    // eventuali novità già caricate mentre la tendina era aperta;
    // quelle arrivate dopo il click restano non lette).
    const idsMsg = messaggi.filter((msg) => msg.cliente_id === cliente.id && msg.autore === 'cliente' && !msg.letto).map((msg) => msg.id);
    const idsCheck = checks.filter((chk) => chk.cliente_id === cliente.id && !chk.letto && (aprendo ? (chk.note && chk.peso == null) : true)).map((chk) => chk.id);
    if (!aprendo) segnaVisti();
    if (idsMsg.length === 0 && idsCheck.length === 0) return;
    salvaLettiDispositivo({ messaggi: idsMsg, checks: idsCheck });
    if (idsMsg.length > 0) setMessaggi((attuali) => attuali.map((msg) => (idsMsg.includes(msg.id) ? { ...msg, letto: true } : msg)));
    if (idsCheck.length > 0) setChecks((attuali) => attuali.map((chk) => (idsCheck.includes(chk.id) ? { ...chk, letto: true } : chk)));
    if (idsMsg.length > 0) await supabase.from('messaggi').update({ letto: true }).in('id', idsMsg).eq('letto', false);
    if (idsCheck.length > 0) {
      if (aprendo) await supabase.from('checks').update({ letto: true }).in('id', idsCheck).eq('letto', false);
      else await supabase.from('checks').update({ letto: true }).in('id', idsCheck).eq('letto', false);
    }
    carica();
  };

  // Calendario appuntamenti: con programmazione aggiunta/modifica/
  // eliminazione scrivono prossimoCheck sulla scheda più recente
  // (sync scheda cliente/editor/promemoria, elimina azzera data e
  // orario). Senza programmazione l'appuntamento vive solo nella
  // tabella del calendario: nessuna scheda viene creata. Se il
  // promemoria era già stato inviato nessun messaggio automatico
  // parte da qui: l'avviso nel calendario ricorda al coach di
  // avvisare lui il cliente in chat.
  // Dopo salvataggio/associazione il trigger storico può aver
  // creato l'ombra del vecchio appuntamento: ricarica calendario.
  const ricaricaStoricoCalendario = () => { caricaCalendario(); };
  // X sull'ombra: tombstone persistente + elimina eventuale
  // riga storico salvata. Prossimo check attivo/passato, scheda
  // e notifiche mai toccati; non ricompare al refresh.
  const eliminaOmbraCalendario = async (ombra) => {
    if (!ombra?.data || !ombra?.nome_calendario) return false;
    const tombstone = {
      cliente_id: ombra.cliente_id || null,
      nome_calendario: ombra.nome_calendario,
      data_check: ombra.data,
      ora_check: ombra.ora || null,
    };
    const { data: inserita, error } = await supabase
      .from('ombre_appuntamenti_cancellate_coach')
      .insert(tombstone)
      .select('*')
      .maybeSingle();
    if (error && error.code !== '23505') return false;
    if (!ombra.derivata && ombra.id) {
      const { error: erroreStorico } = await supabase
        .from('storico_appuntamenti_calendario_coach')
        .delete()
        .eq('id', ombra.id);
      if (erroreStorico) return false;
      setStoricoAppuntamenti((attuali) => attuali.filter((r) => r.id !== ombra.id));
    }
    setOmbreCancellate((attuali) => [...attuali, inserita || tombstone]);
    return true;
  };
  const salvaCheckCalendario = async (voce, prossimoCheck) => {
    const clienteId = voce?.cliente?.id;
    const nomeManuale = nomeCalendarioValido(
      voce?.nomeManuale || (voce?.manuale ? voce?.cliente?.nome : ''),
    );
    if (!clienteId && !nomeManuale) { setMessaggio('Errore: cliente non trovato.'); return false; }
    const rigaSoloCalendario = voce?.appuntamentoSenzaScheda || null;
    const rimuoviSenzaScheda = async () => {
      let query = supabase.from('appuntamenti_calendario_coach').delete();
      query = rigaSoloCalendario?.id
        ? query.eq('id', rigaSoloCalendario.id)
        : query.eq('cliente_id', clienteId);
      const { error } = await query;
      if (error) return false;
      setAppuntamentiSenzaScheda((attuali) => attuali.filter((a) => (
        rigaSoloCalendario?.id ? a.id !== rigaSoloCalendario.id : a.cliente_id !== clienteId
      )));
      return true;
    };
    if (!voce.scheda) {
      if (!prossimoCheck.data) {
        if (!(await rimuoviSenzaScheda())) {
          setMessaggio('Errore: appuntamento non eliminato. Controlla la connessione e riprova.');
          return false;
        }
        setMessaggio('Appuntamento eliminato dal calendario.');
        ricaricaStoricoCalendario();
        return true;
      }
      let salvato; let error;
      if (nomeManuale) {
        // Persona non presente/omonimo non registrato: riga solo
        // calendario con nome e cognome, cliente_id nullo. Se la
        // stessa persona si registra, il trigger associa la riga.
        const valori = {
          cliente_id: null,
          nome_calendario: nomeManuale,
          data_check: prossimoCheck.data,
          ora_check: prossimoCheck.ora,
          updated_at: new Date().toISOString(),
        };
        if (rigaSoloCalendario?.id) {
          ({ data: salvato, error } = await supabase
            .from('appuntamenti_calendario_coach')
            .update(valori).eq('id', rigaSoloCalendario.id).select('*').maybeSingle());
        } else {
          const { data: esistente, error: erroreLettura } = await supabase
            .from('appuntamenti_calendario_coach')
            .select('*')
            .is('cliente_id', null)
            .eq('nome_normalizzato', normalizzaNomeCalendario(nomeManuale))
            .maybeSingle();
          if (erroreLettura) error = erroreLettura;
          else if (esistente?.id) {
            ({ data: salvato, error } = await supabase
              .from('appuntamenti_calendario_coach')
              .update(valori).eq('id', esistente.id).select('*').maybeSingle());
          } else {
            ({ data: salvato, error } = await supabase
              .from('appuntamenti_calendario_coach')
              .insert(valori).select('*').maybeSingle());
          }
        }
      } else {
        ({ data: salvato, error } = await supabase
          .from('appuntamenti_calendario_coach')
          .upsert({
            cliente_id: clienteId,
            nome_calendario: null,
            data_check: prossimoCheck.data,
            ora_check: prossimoCheck.ora,
            updated_at: new Date().toISOString(),
          }, { onConflict: 'cliente_id' })
          .select('*')
          .maybeSingle());
      }
      if (error || !salvato || String(salvato.data_check).slice(0, 10) !== prossimoCheck.data || salvato.ora_check !== prossimoCheck.ora) {
        setMessaggio('Errore: appuntamento non salvato. Controlla la connessione e riprova.');
        return false;
      }
      setAppuntamentiSenzaScheda((attuali) => [
        ...attuali.filter((a) => a.id !== salvato.id
          && (nomeManuale
            ? !(a.cliente_id == null && a.nome_normalizzato === salvato.nome_normalizzato)
            : a.cliente_id !== clienteId)),
        salvato,
      ]);
      setMessaggio(nomeManuale
        ? 'Appuntamento salvato solo nel calendario (persona non registrata).'
        : 'Appuntamento salvato nel calendario (cliente senza programmazione).');
      ricaricaStoricoCalendario();
      return true;
    }
    // Scheda creata dopo un appuntamento solo-calendario: in
    // eliminazione la riga solo-calendario va via per prima, così
    // l'appuntamento non ricompare dal calendario dopo l'azzeramento
    // della scheda; in salvataggio viene assorbita nella scheda.
    if (!prossimoCheck.data && voce.appuntamentoSenzaScheda && !(await rimuoviSenzaScheda())) {
      setMessaggio('Errore: appuntamento non eliminato. Controlla la connessione e riprova.');
      return false;
    }
    const scheda = await leggiSchedaCompleta(voce.scheda);
    if (!scheda) { setMessaggio('Errore: appuntamento non salvato. Controlla la connessione e riprova.'); return false; }
    const dati = { ...(scheda.dati || {}), prossimoCheck };
    const { data: aggiornata, error } = await supabase
      .from('schede')
      .update({ dati, updated_at: new Date().toISOString() })
      .eq('id', scheda.id)
      .select('*')
      .maybeSingle();
    const salvato = aggiornata?.dati?.prossimoCheck;
    if (error || !aggiornata || salvato?.data !== prossimoCheck.data || salvato?.ora !== prossimoCheck.ora) {
      setMessaggio('Errore: appuntamento non salvato. Controlla la connessione e riprova.');
      return false;
    }
    if (prossimoCheck.data && voce.appuntamentoSenzaScheda) await rimuoviSenzaScheda();
    setSchede((attuali) => attuali.map((s) => (s.id === aggiornata.id ? (clienteApertoId(sezioniAperteRef.current) === aggiornata.cliente_id ? aggiornata : schedaRiepilogoDaRiga(aggiornata)) : s)));
    setMessaggio(prossimoCheck.data ? 'Appuntamento salvato e sincronizzato con la scheda.' : 'Appuntamento eliminato anche dalla scheda.');
    ricaricaStoricoCalendario();
    return true;
  };

  // Associazione manuale dal calendario: il nome inserito a mano
  // (riga solo-calendario senza cliente_id) viene associato al
  // cliente scelto dai suggerimenti. Con scheda l'appuntamento
  // scrive prossimoCheck sulla programmazione più recente (sync
  // scheda/editor/promemoria) e la riga manuale viene rimossa;
  // senza scheda la riga passa sotto quel cliente, nessuna scheda
  // creata. Se il cliente aveva già un check, la conferma sul
  // posto nel calendario ha già avvisato che viene sostituito.
  const associaCheckCalendario = async (appuntamento, voce) => {
    const rigaManuale = appuntamento?.appuntamentoSenzaScheda || null;
    const clienteId = voce?.cliente?.id;
    const prossimoCheck = { data: appuntamento?.data || '', ora: appuntamento?.ora || '' };
    if (!rigaManuale?.id || rigaManuale.cliente_id || !clienteId
      || !dataIsoValida(prossimoCheck.data) || !oraValida(prossimoCheck.ora)) {
      setMessaggio('Errore: appuntamento non associato. Controlla la connessione e riprova.');
      return false;
    }
    const rimuoviRiga = async (id) => {
      const { error } = await supabase.from('appuntamenti_calendario_coach').delete().eq('id', id);
      if (error) return false;
      setAppuntamentiSenzaScheda((attuali) => attuali.filter((a) => a.id !== id));
      return true;
    };
    if (voce.scheda) {
      const schedaCompleta = await leggiSchedaCompleta(voce.scheda);
      if (!schedaCompleta) { setMessaggio('Errore: appuntamento non associato. Controlla la connessione e riprova.'); return false; }
      const dati = { ...(schedaCompleta.dati || {}), prossimoCheck };
      const { data: aggiornata, error } = await supabase
        .from('schede')
        .update({ dati, updated_at: new Date().toISOString() })
        .eq('id', voce.scheda.id)
        .select('*')
        .maybeSingle();
      const salvato = aggiornata?.dati?.prossimoCheck;
      if (error || !aggiornata || salvato?.data !== prossimoCheck.data || salvato?.ora !== prossimoCheck.ora) {
        setMessaggio('Errore: appuntamento non associato. Controlla la connessione e riprova.');
        return false;
      }
      setSchede((attuali) => attuali.map((sch) => (sch.id === aggiornata.id ? (clienteApertoId(sezioniAperteRef.current) === aggiornata.cliente_id ? aggiornata : schedaRiepilogoDaRiga(aggiornata)) : sch)));
      // Riga manuale (e eventuale vecchia riga solo-calendario del
      // cliente) assorbite nella scheda: via, niente doppioni. Se
      // la rimozione fallisce resta un doppione da eliminare a
      // mano, ma l'appuntamento è già sincronizzato sulla scheda.
      const rimossaManuale = await rimuoviRiga(rigaManuale.id);
      if (voce.appuntamentoSenzaScheda?.id) await rimuoviRiga(voce.appuntamentoSenzaScheda.id);
      setMessaggio(rimossaManuale
        ? 'Appuntamento associato al cliente e sincronizzato con la scheda.'
        : 'Appuntamento sincronizzato con la scheda; elimina a mano il nome rimasto nel calendario.');
      ricaricaStoricoCalendario();
      return true;
    }
    // Senza scheda: se il cliente ha già una sua riga
    // solo-calendario la si aggiorna con questo appuntamento e la
    // riga manuale va via; altrimenti la riga manuale passa
    // direttamente sotto il cliente (nome_calendario azzerato).
    const valori = {
      cliente_id: clienteId,
      nome_calendario: null,
      data_check: prossimoCheck.data,
      ora_check: prossimoCheck.ora,
      updated_at: new Date().toISOString(),
    };
    const idDaAggiornare = voce.appuntamentoSenzaScheda?.id || rigaManuale.id;
    const { data: salvato, error } = await supabase
      .from('appuntamenti_calendario_coach')
      .update(valori).eq('id', idDaAggiornare).select('*').maybeSingle();
    if (error || !salvato || salvato.cliente_id !== clienteId
      || String(salvato.data_check).slice(0, 10) !== prossimoCheck.data || salvato.ora_check !== prossimoCheck.ora) {
      setMessaggio('Errore: appuntamento non associato. Controlla la connessione e riprova.');
      return false;
    }
    setAppuntamentiSenzaScheda((attuali) => [
      ...attuali.filter((a) => a.id !== salvato.id && a.id !== rigaManuale.id && a.cliente_id !== clienteId),
      salvato,
    ]);
    if (idDaAggiornare !== rigaManuale.id && !(await rimuoviRiga(rigaManuale.id))) {
      setMessaggio('Appuntamento associato al cliente; elimina a mano il nome rimasto nel calendario.');
      return true;
    }
    setMessaggio('Appuntamento associato al cliente (senza programmazione, solo calendario).');
    ricaricaStoricoCalendario();
    return true;
  };

  // Promemoria peso separato: aggiunta/rimozione scrivono solo
  // nella tabella dedicata (RLS solo coach). Nessun messaggio parte
  // da qui: l'invio automatico è del cron separato nel giorno e
  // all'ora selezionati, chat sempre e banner solo campanella attiva.
  const aggiungiPromemoriaPeso = async (clienteId, giorno, ora) => {
    const cliente = clienti.find((c) => c.id === clienteId);
    if (!cliente || cliente.ruolo !== 'cliente' || cliente.stato !== 'approved') return false;
    const { data: salvata, error } = await supabase
      .from('promemoria_peso_clienti')
      .insert({ cliente_id: clienteId, giorno, ora, updated_at: new Date().toISOString() })
      .select('*')
      .maybeSingle();
    if (error || !salvata || salvata.cliente_id !== clienteId
      || Number(salvata.giorno) !== giorno || salvata.ora !== ora) return false;
    setPromemoriaPeso((attuali) => [
      ...attuali.filter((a) => a.id !== salvata.id
        && !(a.cliente_id === clienteId && Number(a.giorno) === giorno && a.ora === ora)),
      salvata,
    ]);
    return true;
  };
  const rimuoviPromemoriaPeso = async (assegnazione) => {
    if (!assegnazione?.id) return false;
    const { error } = await supabase
      .from('promemoria_peso_clienti')
      .delete()
      .eq('id', assegnazione.id);
    if (error) return false;
    setPromemoriaPeso((attuali) => attuali.filter((a) => a.id !== assegnazione.id));
    return true;
  };

  if (caricamento) return <p className="caricamento-pagina">Caricamento…</p>;

  // Indici leggeri per cliente: niente scansioni complete ripetute
  // per ogni riga del pannello.
  const schedePerCliente = new Map();
  const schedeAttivePerCliente = new Map();
  for (const sch of schede) {
    if (!sch.cliente_id) continue;
    if (!schedePerCliente.has(sch.cliente_id)) schedePerCliente.set(sch.cliente_id, []);
    schedePerCliente.get(sch.cliente_id).push(sch);
    if (!sch.dati?.cestinata) {
      if (!schedeAttivePerCliente.has(sch.cliente_id)) schedeAttivePerCliente.set(sch.cliente_id, []);
      schedeAttivePerCliente.get(sch.cliente_id).push(sch);
    }
  }
  const checksNonLettiPerCliente = new Map();
  for (const chk of checks) {
    if (chk.letto) continue;
    if (!checksNonLettiPerCliente.has(chk.cliente_id)) checksNonLettiPerCliente.set(chk.cliente_id, []);
    checksNonLettiPerCliente.get(chk.cliente_id).push(chk);
  }
  const messaggiNonLettiPerCliente = new Map();
  for (const msg of messaggi) {
    if (msg.autore !== 'cliente' || msg.letto) continue;
    if (!messaggiNonLettiPerCliente.has(msg.cliente_id)) messaggiNonLettiPerCliente.set(msg.cliente_id, []);
    messaggiNonLettiPerCliente.get(msg.cliente_id).push(msg);
  }

  const clientiFiltrati = clienti
    .filter((c) => c.ruolo === 'cliente')
    .filter((c) => (c.nome || c.email || '').toLowerCase().includes(ricerca.toLowerCase()));
  // Clienti attivi prima, in attesa di conferma raggruppati in fondo
  // all'elenco; dentro ciascun gruppo vale l'ordine scelto (con gli
  // spuntati "programmazione da sviluppare" in cima al proprio gruppo).
  const prossimoCheckCliente = (cliente) => {
    const mie = ordinaSchedePerDataProgrammazione(schedeAttivePerCliente.get(cliente.id) || []);
    const data = mie[0]?.dati?.prossimoCheck?.data;
    return dataIsoValida(data) ? new Date(`${data}T00:00:00`).getTime() : Number.POSITIVE_INFINITY;
  };
  const clientiAttivi = clientiFiltrati
    .filter((c) => c.stato !== 'disabled' && !String(c.stato || '').startsWith('trashed'))
    .sort((a, b) => {
      const attesa = (a.stato === 'pending' ? 1 : 0) - (b.stato === 'pending' ? 1 : 0); if (attesa) return attesa;
      const spunta = (b.programmazione_da_sviluppare ? 1 : 0) - (a.programmazione_da_sviluppare ? 1 : 0); if (spunta) return spunta;
      if (ordinamento === 'nome') return (a.nome || a.email || '').localeCompare(b.nome || b.email || '', 'it') || (new Date(b.created_at || 0) - new Date(a.created_at || 0));
      if (ordinamento === 'check') { const diff = prossimoCheckCliente(a) - prossimoCheckCliente(b); if (diff) return diff; }
      return new Date(b.created_at || 0) - new Date(a.created_at || 0);
    });
  const sessoCliente = (c) => c.sesso || [...(schedePerCliente.get(c.id) || [])].sort((a,b)=>new Date(b.created_at||0)-new Date(a.created_at||0))[0]?.dati?.sesso || 'Uomo';
  const maschiAttivi = clientiAttivi.filter((c) => sessoCliente(c) !== 'Donna').length;
  const femmineAttive = clientiAttivi.filter((c) => sessoCliente(c) === 'Donna').length;
  const clientiDisattivati = clientiFiltrati.filter((c) => c.stato === 'disabled');
  const clientiCestinati = clientiFiltrati.filter((c) => String(c.stato || '').startsWith('trashed'));
  const schedeCestinate = ordinaSchedePerDataProgrammazione(schede.filter((s) => s.dati?.cestinata));
  const clientiPerId = new Map(clienti.map((c) => [c.id, c]));
  const clienteNotificabile = (id) => {
    const cliente = clientiPerId.get(id);
    return cliente && cliente.ruolo === 'cliente' && !String(cliente.stato || '').startsWith('trashed');
  };
  const nomiClienti = (ids) => [...new Set(ids)].map((id) => clientiPerId.get(id)?.nome || clientiPerId.get(id)?.email || 'Cliente').join(', ');
  const chatNonLette = [
    ...messaggi.filter((m) => m.autore === 'cliente' && !m.letto && clienteNotificabile(m.cliente_id)),
    ...checks.filter((k) => !k.letto && k.note && clienteNotificabile(k.cliente_id)),
  ].sort((a, b) => new Date(b.created_at || 0) - new Date(a.created_at || 0));
  const pesiNonLetti = checks.filter((k) => !k.letto && k.peso != null && clienteNotificabile(k.cliente_id));
  const feedbackMacroNuovi = !macroVistiCaricati ? [] : clienti
    .filter((cliente) => clienteNotificabile(cliente.id))
    .map((cliente) => {
      const voci = macroCronologici(schedeAttivePerCliente.get(cliente.id) || []);
      return { cliente, nuovi: macroNonVisti(voci, macroVisti[cliente.id]).length };
    })
    .filter((x) => x.nuovi > 0);
  const totaleFeedbackMacroNuovi = feedbackMacroNuovi.reduce((n, x) => n + x.nuovi, 0);

  // Pallino verde: cliente attivo negli ultimi 5 minuti (l'app del
  // cliente segnala la presenza ogni 2 minuti mentre è aperta).
  const clienteOnline = (cliente) => {
    if (!cliente.ultimo_accesso) return false;
    return Date.now() - new Date(cliente.ultimo_accesso).getTime() < 5 * 60 * 1000;
  };

  const sezioneCliente = (cliente) => {
    const aperta = sezioniAperte[cliente.id] === true;
    const montato = aperta || dettagliMontati.includes(cliente.id);
    const dettaglio = dettagliCliente[cliente.id] || { stato: 'caricamento', errore: '' };
    const mieSchede = ordinaSchedePerDataProgrammazione(schedeAttivePerCliente.get(cliente.id) || []);
    // Chiuso: solo non letti del riepilogo per conteggio/anteprime.
    // Aperto/montato: dettaglio completo caricato per questo cliente.
    const mieiCheck = montato ? checks.filter((k) => k.cliente_id === cliente.id) : (checksNonLettiPerCliente.get(cliente.id) || []);
    const mieiMessaggi = montato ? messaggi.filter((m) => m.cliente_id === cliente.id) : (messaggiNonLettiPerCliente.get(cliente.id) || []);
    const nuoviCheck = (checksNonLettiPerCliente.get(cliente.id) || []).length + (messaggiNonLettiPerCliente.get(cliente.id) || []).length;
    // Chat: vecchi feedback (check con nota + eventuale risposta) e nuovi
    // messaggi, in ordine di tempo, senza divisione per check.
    const mieiThread = !montato ? [] : [
      ...mieiCheck.filter((k) => k.note).map((k) => ({ id: `c-${k.id}`, lato: 'cliente', testo: k.note, data: k.created_at })),
      ...mieiCheck.filter((k) => k.note && k.risposta).map((k) => ({ id: `r-${k.id}`, lato: 'coach', testo: k.risposta, data: k.risposta_at || k.created_at })),
      ...mieiMessaggi.map((m) => ({ id: `m-${m.id}`, lato: m.autore, testo: m.testo, data: m.created_at })),
    ].sort((a, b) => new Date(a.data) - new Date(b.data));
    const mieiPesi = montato ? mieiCheck.filter((k) => k.peso != null) : [];
    const mieiMacro = montato ? mieSchede.flatMap((sch) => (sch.dati?.feedbackMacro || []).map((f, idx) => ({ ...f, scheda: sch, idx, chiave: chiaveMacro(sch, f, idx) }))) : [];
    const mieiMacroCronologici = macroCronologici(mieSchede);
    const nuoviMacro = montato ? macroNonVisti(mieiMacroCronologici, macroVisti[cliente.id]).length : 0;
    const macroAnteprimaNuovi = macroNonVisti(mieiMacroCronologici, macroAnteprimaVisti[cliente.id]);
    const novita = [
      ...mieiCheck.filter((k) => !k.letto && k.peso != null).map((k) => ({ id: `p-${k.id}`, testo: `Peso aggiornato: ${k.peso} kg`, data: k.created_at })),
      ...mieiCheck.filter((k) => !k.letto && k.note).map((k) => ({ id: `n-${k.id}`, testo: k.note, data: k.created_at })),
      ...mieiMessaggi.filter((m) => m.autore === 'cliente' && !m.letto).map((m) => ({ id: `m-${m.id}`, testo: m.testo, data: m.created_at })),
      ...macroAnteprimaNuovi.map((f) => ({ id: `mf-${f.chiave}`, tipo: 'macro', testo: `Macro feedback: ${f.testo}`, data: f.scheda.updated_at || f.scheda.created_at || new Date(0).toISOString() })),
    ].filter((n) => n.tipo === 'macro' || !novitaViste[cliente.id] || new Date(n.data) > new Date(novitaViste[cliente.id])).sort((a, b) => new Date(a.data) - new Date(b.data));
    return (
      <div key={cliente.id} className="card" style={aperta ? { border: '2px solid #4d0000', background: '#f7f7f7' } : undefined}>
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 8, flexWrap: 'wrap' }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: 7 }}>
            <button type="button" onClick={() => segnaDaSviluppare(cliente)} title={cliente.programmazione_da_sviluppare ? 'Programmazione da sviluppare: tocca per togliere il segno' : 'Segna: programmazione da sviluppare'} aria-label="Programmazione da sviluppare" style={{ width: 13, height: 13, minWidth: 13, minHeight: 13, padding: 0, borderRadius: 3, border: cliente.programmazione_da_sviluppare ? '2px solid #4d0000' : '2px solid #bbb', background: cliente.programmazione_da_sviluppare ? GRADIENTE_BORDEAUX : '#fff', color: '#fff', fontSize: 9, fontWeight: 700, lineHeight: 1, display: 'flex', alignItems: 'center', justifyContent: 'center', cursor: 'pointer' }}>{cliente.programmazione_da_sviluppare ? '✓' : ''}</button>
            <button type="button" onClick={() => apriChiudiSezione(cliente)} style={{ background: 'none', border: 'none', fontSize: 13, fontWeight: 700, textAlign: 'left', padding: 0, color: cliente.programmazione_da_sviluppare ? '#4d0000' : cliente.stato === 'pending' ? '#999' : '#000' }}>
              {aperta ? '▾' : '▸'} {clienteOnline(cliente) && <span title="Online adesso" style={{ display: 'inline-block', width: 10, height: 10, borderRadius: '50%', background: '#22c55e', marginRight: 5, verticalAlign: 'middle' }} />} {cliente.nome || cliente.email} ({mieSchede.length}){nuoviCheck > 0 && <span style={{ display: 'inline-block', background: '#e6e6e6', color: '#000', borderRadius: 10, padding: '1px 7px', fontSize: 11, marginLeft: 6 }}>{nuoviCheck} {nuoviCheck === 1 ? 'nuovo' : 'nuovi'}</span>}
            </button>
          </div>
          <div data-popup-sul-posto style={{ position: 'relative' }}>
            <button type="button" onClick={() => setSessoPopupId(sessoPopupId === cliente.id ? null : cliente.id)} title="Cambia sesso M/F" aria-label="Cambia sesso M/F" style={{ background: 'none', border: 'none', padding: 0, fontSize: 13, fontWeight: 700, color: '#b4b4b4', cursor: 'pointer' }}>{(cliente.sesso || mieSchede[0]?.dati?.sesso) === 'Donna' ? 'F' : 'M'}</button>
            {sessoPopupId === cliente.id && (
              <div style={{ position: 'absolute', right: 0, top: 'calc(100% + 4px)', zIndex: 50, background: '#f7f7f7', border: '1px solid #b4b4b4', borderRadius: 10, padding: 4, boxShadow: '0 8px 24px rgba(0,0,0,.25)' }}>
                {['Uomo', 'Donna'].map((sx) => (
                  <button key={sx} type="button" onClick={() => cambiaSesso(cliente, mieSchede, sx)} style={{ display: 'block', width: 44, height: 32, border: 'none', borderRadius: 7, background: (cliente.sesso || mieSchede[0]?.dati?.sesso || 'Uomo') === sx ? '#e6e6e6' : '#f7f7f7', color: '#888', fontSize: 14, fontWeight: 800, cursor: 'pointer' }}>{sx === 'Donna' ? 'F' : 'M'}</button>
                ))}
              </div>
            )}
          </div>
        </div>
        {!aperta && novita.length > 0 && (
          <div style={{ display: 'flex', flexDirection: 'column', gap: 5, marginTop: 8 }}>
            {novita.map((n) => (
              <div key={n.id} style={{ alignSelf: 'flex-start', maxWidth: '85%', background: '#e6e6e6', border: '1px solid #b4b4b4', color: '#000', borderRadius: 10, padding: '6px 9px', fontSize: 12 }}>
                <div><TestoMessaggioChat testo={n.testo} coloreEvidenziazione="#4d0000" /></div>
                <div style={{ fontSize: 9, opacity: 0.7, marginTop: 2, textAlign: 'right' }}>{new Date(n.data).toLocaleString('it-IT', { day: '2-digit', month: '2-digit', hour: '2-digit', minute: '2-digit' })}</div>
              </div>
            ))}
          </div>
        )}
        <Tendina aperto={aperta}>
          {montato && (dettaglio.stato !== 'pronto' ? (
            <div className="dettaglio-cliente" style={{ marginTop: 8 }}>
              {dettaglio.stato === 'errore' ? (
                <div>
                  <p className="etichetta">{dettaglio.errore}</p>
                  <button type="button" className="btn secondario" onClick={() => caricaDettaglioCliente(cliente.id, { forza: true })}>Riprova</button>
                </div>
              ) : <p className="etichetta">Caricamento dettagli…</p>}
            </div>
          ) : (
          <div className="dettaglio-cliente" style={{ marginTop: 8 }}>
            <div style={{ display: 'flex', gap: 5, flexWrap: 'nowrap', justifyContent: 'space-between', alignItems: 'center', marginBottom: 6 }}>
              <div style={{ display: 'flex', gap: 5, flexWrap: 'nowrap' }}>
                {cliente.stato === 'disabled' && <button className="btn" onClick={() => impostaStato(cliente.id, 'approved')}>Riattiva</button>}
                <button className="btn secondario btn-nuova-coach" onClick={() => nuovaScheda(cliente)}>+ Nuova</button>
              </div>
              <div style={{ display: 'flex', gap: 5, flexWrap: 'nowrap', justifyContent: 'flex-end', marginLeft: 'auto' }}>
                <button type="button" className="btn secondario" onClick={() => { setRinominaAperta({ ...rinominaAperta, [cliente.id]: !rinominaAperta[cliente.id] }); setNuovoNome({ ...nuovoNome, [cliente.id]: cliente.nome || '' }); }}>Rinomina</button>
                {cliente.stato === 'pending' && <button className="btn" onClick={() => impostaStato(cliente.id, 'approved')}>Approva</button>}
                {cliente.stato === 'approved' && <button className="btn secondario" onClick={() => impostaStato(cliente.id, 'disabled')}>Disattiva</button>}
                {cliente.ruolo !== 'coach' && (confermaEliminaCliente === cliente.id ? (
                  <span data-popup-sul-posto style={{ display: 'flex', gap: 5 }}>
                    <button type="button" className="btn pericolo" onClick={() => spostaClienteCestino(cliente)}>→ Cestino</button>
                    <button type="button" className="btn secondario" onClick={() => setConfermaEliminaCliente(null)}>Annulla</button>
                  </span>
                ) : (
                  <button type="button" className="btn pericolo" onClick={() => setConfermaEliminaCliente(cliente.id)}>Elimina</button>
                ))}
              </div>
            </div>
            {rinominaAperta[cliente.id] && (
              <div style={{ display: 'flex', gap: 5, alignItems: 'center', marginBottom: 6 }}>
                <input value={nuovoNome[cliente.id] || ''} onChange={(e) => setNuovoNome({ ...nuovoNome, [cliente.id]: e.target.value })} placeholder="Nuovo nome" className="no-zoom" style={{ flex: 1, minWidth: 0, width: '100%', padding: '3px 6px', fontSize: 13, height: 31, minHeight: 31, boxSizing: 'border-box', color: '#000' }} />
                <button type="button" className="btn" onClick={() => rinominaCliente(cliente)} aria-label="Conferma rinomina" style={{ height: 31, minHeight: 31, padding: '3px 10px', fontSize: 13, flexShrink: 0 }}>✓</button>
              </div>
            )}
            {mieSchede.length === 0 && <p className="etichetta">Nessuna scheda.</p>}
            {mieSchede.map((s) => (
              <div key={s.id} style={{ marginBottom: 8 }}>
                <div style={{ display: 'flex', gap: 5, alignItems: 'center', flexWrap: 'nowrap', justifyContent: 'space-between' }}>
                  <div style={{ display: 'flex', gap: 8, alignItems: 'center', flexWrap: 'nowrap' }}>
                    <Link href={`/coach/scheda/${s.id}`} className="btn secondario btn-bianco-coach" style={{ textDecoration: 'none', display: 'inline-flex', alignItems: 'center', justifyContent: 'center', lineHeight: 1 }}>Programmazione</Link>
                    <span style={{ fontWeight: 700 }}>{formattaData(s.dati?.dataScheda)}</span>
                  </div>
                  <div style={{ display: 'flex', gap: 5, flexWrap: 'nowrap', justifyContent: 'flex-end' }}>
                    {confermaElimina === s.id ? (
                      <span data-popup-sul-posto style={{ display: 'flex', gap: 5 }}><button type="button" className="btn pericolo" onClick={() => eliminaScheda(s)}>→ Cestino</button>
                      <button type="button" className="btn secondario" onClick={() => setConfermaElimina(null)}>Annulla</button></span>
                    ) : (
                      <button type="button" className="btn pericolo" onClick={() => setConfermaElimina(s.id)}>Elimina</button>
                    )}
                  </div>
                </div>
              </div>
            ))}
            <button type="button" onClick={() => setChatAperte({ ...chatAperte, [cliente.id]: !chatAperte[cliente.id] })} style={{ background: 'none', border: 'none', padding: 0, cursor: 'pointer', display: 'flex', alignItems: 'center', gap: 5, margin: '10px 0 4px', color: '#4d0000' }}>
              <span style={{ fontSize: 13, fontWeight: 700 }}>{chatAperte[cliente.id] ? '▾' : '▸'} Chat</span>
            </button>
            <Tendina aperto={!!chatAperte[cliente.id]}>
              <div style={{ background: '#f2f2f2', border: '1px solid #d9d9d9', borderRadius: 10, padding: 8 }}>
                {mieiThread.length === 0 && <p className="etichetta">Nessun messaggio.</p>}
                {mieiThread.length > 0 && (
                  <div ref={(el) => { threadRefs.current[cliente.id] = el; }} style={{ display: 'flex', flexDirection: 'column', gap: 5, marginBottom: 6, maxHeight: 220, overflowY: 'auto' }}>
                    {mieiThread.map((msg) => (
                      <div key={msg.id} style={{ alignSelf: msg.lato === 'coach' ? 'flex-end' : 'flex-start', maxWidth: '85%', background: msg.lato === 'coach' ? GRADIENTE_BORDEAUX : '#e6e6e6', color: msg.lato === 'coach' ? '#fff' : '#000', borderRadius: 10, padding: '6px 9px', fontSize: 11, lineHeight: msg.lato === 'coach' ? 'normal' : 1.25 }}>
                        <div><TestoMessaggioChat testo={msg.testo} coloreEvidenziazione={msg.lato === 'coach' ? '#ffd9d9' : '#4d0000'} /></div>
                        <div style={{ display: 'flex', gap: 6, alignItems: 'center', justifyContent: 'flex-end', marginTop: msg.lato === 'coach' ? 2 : 1, lineHeight: 1 }}>
                          {msg.id.startsWith('m-') && (
                            confermaEliminaMsg === msg.id ? (
                              <span data-popup-sul-posto style={{ order: 2 }}>
                                <button type="button" onClick={() => eliminaMessaggio(msg.id.slice(2))} style={{ background: 'none', border: 'none', padding: 0, cursor: 'pointer', fontSize: 9, fontWeight: 700, textDecoration: 'underline', color: msg.lato === 'coach' ? '#fff' : '#000' }}>Elimina</button>{' '}
                                <button type="button" onClick={() => setConfermaEliminaMsg(null)} style={{ background: 'none', border: 'none', padding: 0, cursor: 'pointer', fontSize: 9, opacity: 0.7, color: msg.lato === 'coach' ? '#fff' : '#000' }}>Annulla</button>
                              </span>
                            ) : (
                              <button type="button" onClick={() => setConfermaEliminaMsg(msg.id)} aria-label="Elimina messaggio" style={{ background: 'none', border: 'none', padding: 0, cursor: 'pointer', fontSize: 11, fontWeight: 800, lineHeight: 1, order: 2, color: msg.lato === 'coach' ? '#fff' : '#000' }}>✕</button>
                            )
                          )}
                          <span style={{ fontSize: 9, opacity: 0.7, order: 1 }}>{new Date(msg.data).toLocaleString('it-IT', { day: '2-digit', month: '2-digit', hour: '2-digit', minute: '2-digit' })}</span>
                        </div>
                      </div>
                    ))}
                  </div>
                )}
                <form onSubmit={(e) => { e.preventDefault(); inviaChat(cliente.id); }} style={{ display: 'flex', gap: 5, alignItems: 'flex-start', marginBottom: 6 }}>
                  <div style={{ flex: 1 }}>
                    <textarea rows={2} value={chatDraft[cliente.id] || ''} onChange={(e) => setChatDraft({ ...chatDraft, [cliente.id]: e.target.value })} onKeyDown={(e) => { if (e.key === 'Enter' && !e.shiftKey) { e.preventDefault(); inviaChat(cliente.id); } }} placeholder="Scrivi un messaggio..." className="no-zoom" style={{ width: '100%', boxSizing: 'border-box', padding: '3px 6px', fontSize: 13, minHeight: 31, color: '#000' }} />
                    <ContatoreMessaggioChat testo={chatDraft[cliente.id] || ''} />
                  </div>
                  <button type="submit" className="btn" data-bounce="1" disabled={!!chatInInvio[cliente.id] || messaggioChatTroppoLungo(chatDraft[cliente.id] || '')} style={{ opacity: chatInInvio[cliente.id] || messaggioChatTroppoLungo(chatDraft[cliente.id] || '') ? 0.6 : 1 }}>{chatInInvio[cliente.id] ? 'Invio…' : 'Invia'}</button>
                </form>
                {chatErrore[cliente.id] && <div role="alert" style={{ color: '#8a1f1f', fontSize: 12, fontWeight: 700, marginBottom: 6 }}>{chatErrore[cliente.id]}</div>}
              </div>
            </Tendina>
            <button type="button" onClick={() => setPesiAperti({ ...pesiAperti, [cliente.id]: !pesiAperti[cliente.id] })} style={{ background: 'none', border: 'none', padding: 0, cursor: 'pointer', display: 'flex', alignItems: 'center', gap: 5, margin: '10px 0 4px', color: '#4d0000' }}>
              <span style={{ fontSize: 13, fontWeight: 700 }}>{pesiAperti[cliente.id] ? '▾' : '▸'} Pesi inviati</span>
            </button>
            <Tendina aperto={!!pesiAperti[cliente.id]}>
            {mieiPesi.length === 0 && <p className="etichetta">Nessun peso inviato.</p>}
            {mieiPesi.map((k) => (
              <div key={k.id} style={{ display: 'flex', alignItems: 'center', gap: 6, marginBottom: 2, background: k.letto ? 'transparent' : '#e6e6e6', color: '#000', padding: '2px 4px', borderRadius: 6, fontSize: 12, lineHeight: 1.2 }}>
                <span style={{ flex: 1, minWidth: 0 }}><strong>{new Date(k.created_at).toLocaleString('it-IT')}</strong> — Peso: {k.peso} kg</span>
                {confermaEliminaPesata === k.id ? (
                  <span data-popup-sul-posto style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
                    <button type="button" onClick={() => eliminaPesata(k.id)} style={{ background: 'none', border: 'none', padding: 0, cursor: 'pointer', fontSize: 11, fontWeight: 700, textDecoration: 'underline', color: '#4d0000' }}>Conferma elimina</button>
                    <button type="button" onClick={() => setConfermaEliminaPesata(null)} style={{ background: 'none', border: 'none', padding: 0, cursor: 'pointer', fontSize: 11, opacity: 0.7, color: '#000' }}>Annulla</button>
                  </span>
                ) : (
                  <button type="button" aria-label="Elimina pesata" title="Elimina pesata" onClick={() => setConfermaEliminaPesata(k.id)} style={{ background: 'none', border: 'none', padding: '0 2px', cursor: 'pointer', fontSize: 15, fontWeight: 700, lineHeight: 1, color: '#4d0000' }}>×</button>
                )}
              </div>
            ))}
            </Tendina>
            <button type="button" onClick={() => { const aprendo = !macroAperti[cliente.id]; setMacroAperti({ ...macroAperti, [cliente.id]: aprendo }); if (aprendo) { const visti = { ...macroVisti, [cliente.id]: mieiMacro.map((f) => f.chiave) }; setMacroVisti(visti); try { window.localStorage.setItem('macro-feedback-visti', JSON.stringify(visti)); } catch (e) {} const anteprimaVisti = { ...macroAnteprimaVisti, [cliente.id]: mieiMacro.map((f) => f.chiave) }; setMacroAnteprimaVisti(anteprimaVisti); try { window.localStorage.setItem('macro-anteprima-visti', JSON.stringify(anteprimaVisti)); } catch (e) {} } }} style={{ background: 'none', border: 'none', padding: 0, cursor: 'pointer', display: 'flex', alignItems: 'center', gap: 5, margin: '10px 0 4px', color: '#4d0000' }}>
              <span style={{ fontSize: 13, fontWeight: 700 }}>{macroAperti[cliente.id] ? '▾' : '▸'} Macro feedback{nuoviMacro > 0 && <span style={{ display: 'inline-block', background: '#e6e6e6', color: '#000', borderRadius: 10, padding: '1px 7px', fontSize: 11, marginLeft: 6 }}>{nuoviMacro} {nuoviMacro === 1 ? 'nuovo' : 'nuovi'}</span>}</span>
            </button>
            <Tendina aperto={!!macroAperti[cliente.id]}>
              {mieiMacro.length === 0 && <p className="etichetta">Nessun macro feedback.</p>}
              {[...mieiMacroCronologici].reverse().map((f) => {
                const macro = macroFeedbackPannello(f.scheda);
                const parti = partiFeedbackMacro(f.testo);
                return (
                  <div key={f.chiave} style={{ display: 'flex', alignItems: 'flex-start', gap: 6, marginBottom: 8, color: '#000', fontSize: 13, lineHeight: 1.25 }}>
                    <div style={{ flex: 1, minWidth: 0 }}>
                      <div>
                        <strong style={{ color: '#4d0000' }}>s{f.settimana ?? '—'}</strong>{' '}
                        {parti.fame !== null && <><strong>F</strong> {parti.fame}/10{' · '}</>}
                        <strong>K</strong>{macro.k}{' '}<strong>C</strong>{macro.c}{' '}<strong>P</strong>{macro.p}{' '}<strong>G</strong>{macro.g}{macro.media ? ' (M)' : ''}
                      </div>
                      {parti.commento && <div style={{ marginLeft: 28, color: '#777', fontSize: 11, lineHeight: 1.25, whiteSpace: 'pre-wrap' }}>{parti.commento}</div>}
                    </div>
                    {confermaEliminaMacroFeedback === f.chiave ? (
                      <span data-popup-sul-posto style={{ display: 'flex', flexDirection: 'column', alignItems: 'flex-end', gap: 2 }}>
                        <button type="button" onClick={() => eliminaMacroFeedback(f.scheda, f.idx)} style={{ background: 'none', border: 'none', padding: 0, cursor: 'pointer', fontSize: 11, fontWeight: 700, textDecoration: 'underline', color: '#4d0000', whiteSpace: 'nowrap' }}>Conferma elimina</button>
                        <button type="button" onClick={() => setConfermaEliminaMacroFeedback(null)} style={{ background: 'none', border: 'none', padding: 0, cursor: 'pointer', fontSize: 11, opacity: 0.7, color: '#000' }}>Annulla</button>
                      </span>
                    ) : (
                      <button type="button" aria-label="Elimina macro feedback" title="Elimina macro feedback" onClick={() => setConfermaEliminaMacroFeedback(f.chiave)} style={{ background: 'none', border: 'none', padding: '0 2px', cursor: 'pointer', fontSize: 15, fontWeight: 700, lineHeight: 1, color: '#4d0000' }}>×</button>
                    )}
                  </div>
                );
              })}
            </Tendina>
          </div>
          ))}
        </Tendina>
      </div>
    );
  };

  return (
    <div className="pannello-coach">
      <FiligranaLogo />
      <div className="barra-fissa" style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap' }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
          <button type="button" className="btn secondario" onClick={() => alternaTendinaBarra('calendario')} title="Calendario appuntamenti" aria-label="Calendario appuntamenti" aria-expanded={calendarioAperto} style={{ width: 34, height: 34, minWidth: 34, minHeight: 34, padding: 0, display: 'flex', alignItems: 'center', justifyContent: 'center', ...(calendarioAperto ? { background: '#fff', color: '#4d0000', border: '1px solid #4d0000' } : {}) }}><svg width="22" height="22" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><path d="M19 4h-1V2h-2v2H8V2H6v2H5a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h14a2 2 0 0 0 2-2V6a2 2 0 0 0-2-2zm0 16H5V10h14zM5 8V6h14v2z"/></svg></button>
          <button type="button" className="btn secondario" onClick={() => alternaTendinaBarra('promemoria')} title="Promemoria peso" aria-label="Promemoria peso" aria-expanded={promemoriaPesoAperto} style={{ width: 34, height: 34, minWidth: 34, minHeight: 34, padding: 0, display: 'flex', alignItems: 'center', justifyContent: 'center', ...(promemoriaPesoAperto ? { background: '#fff', color: '#4d0000', border: '1px solid #4d0000' } : {}) }}><svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.9" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><rect x="3" y="3" width="18" height="18" rx="4" /><path d="M7.5 10a5 5 0 0 1 9 0" /><path d="M12 10l2.4-2.4" /><circle cx="8" cy="16.5" r="1.15" fill="currentColor" stroke="none" /><circle cx="16" cy="16.5" r="1.15" fill="currentColor" stroke="none" /></svg></button>
          <h1 style={{ margin: 0, fontWeight: 800, textTransform: 'uppercase', color: '#fff' }}>COACH</h1>
        </div>
        <div style={{ display: 'flex', gap: 8 }}>
          <button className="btn secondario" onClick={annullaUltima} disabled={cronologia.length === 0} title={cronologia[0] ? `Annulla operazione: ${cronologia[0].etichetta}` : 'Annulla operazione'} style={{ width: 34, height: 34, minWidth: 34, minHeight: 34, padding: 0, display: 'flex', alignItems: 'center', justifyContent: 'center' }}><svg width="26" height="26" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true" style={{ display: 'block' }}><path d="M12.5 8c-2.65 0-5.05.99-6.9 2.6L2 7v9h9l-3.62-3.62c1.39-1.16 3.16-1.88 5.12-1.88 3.54 0 6.55 2.31 7.6 5.5l2.37-.78C21.08 11.03 17.15 8 12.5 8z"/></svg></button>
          <PulsanteRefresh className="btn secondario" dimensioneIcona={26} style={{ width: 34, height: 34, minWidth: 34, minHeight: 34, padding: 0, display: 'flex', alignItems: 'center', justifyContent: 'center' }} />
          <button data-popup-sul-posto className="btn secondario" onClick={() => setMenuOrdina(!menuOrdina)} title="Ordina clienti" aria-label="Ordina clienti" aria-expanded={menuOrdina} style={{ width: 34, height: 34, minWidth: 34, minHeight: 34, padding: 0, display: 'flex', alignItems: 'center', justifyContent: 'center', ...(menuOrdina ? { background: '#fff', color: '#4d0000', border: '1px solid #4d0000' } : {}) }}><svg width="22" height="22" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><path d="M8 3l4 4H9v9H7V7H4zM16 21l-4-4h3V8h2v9h3z"/></svg></button>
          {coachId && <CampanellaNotifiche userId={coachId} endpoint="/api/coach/notifiche" altezza={34} />}
          <button className="btn secondario" onClick={esci} style={{ height: 34, minHeight: 34, padding: '0 10px', display: 'flex', alignItems: 'center' }}>Esci</button>
        </div>
      </div>
      <div style={{ position: 'relative', zIndex: 1 }}>
      {menuOrdina && <div data-popup-sul-posto className="card" style={{ position: 'absolute', top: 0, right: 0, zIndex: 200, width: 260, boxShadow: '0 8px 24px rgba(0,0,0,.25)' }}>
        <strong>Ordina clienti</strong>
        <div style={{ display: 'flex', flexDirection: 'column', gap: 8, marginTop: 8 }}>
          <button className="btn secondario" onClick={() => { setOrdinamento('iscrizione'); try { window.localStorage.setItem('ordinamento-clienti','iscrizione'); } catch (e) {} setMenuOrdina(false); }}>Data di iscrizione</button>
          <button className="btn secondario" onClick={() => { setOrdinamento('nome'); try { window.localStorage.setItem('ordinamento-clienti','nome'); } catch (e) {} setMenuOrdina(false); }}>Nome</button>
          <button className="btn secondario" onClick={() => { setOrdinamento('check'); try { window.localStorage.setItem('ordinamento-clienti','check'); } catch (e) {} setMenuOrdina(false); }}>Data prossimo check</button>
        </div>
      </div>}
      {messaggio && <div className="ok">{messaggio}</div>}
      <Tendina aperto={calendarioAperto}>{calendarioMontato && <CalendarioCoach clienti={clienti} schede={schede} appuntamentiSenzaScheda={appuntamentiSenzaScheda} storicoAppuntamenti={storicoAppuntamenti} ombreCancellate={ombreCancellate} promemoriaInviati={promemoriaInviati} onSalvaCheck={salvaCheckCalendario} onAssociaCheck={associaCheckCalendario} onEliminaOmbra={eliminaOmbraCalendario} />}</Tendina>
      <Tendina aperto={promemoriaPesoAperto}>{promemoriaPesoMontato && <PromemoriaPesoCoach clienti={clienti} assegnazioni={promemoriaPeso} onAggiungi={aggiungiPromemoriaPeso} onRimuovi={rimuoviPromemoriaPeso} />}</Tendina>
      {chatNonLette.length > 0 && (
        <div style={{ background: '#e6e6e6', color: '#000', borderRadius: 8, padding: '9px 11px', marginBottom: 12, fontWeight: 700 }}>
          {chatNonLette.length} {chatNonLette.length === 1 ? 'chat nuova da leggere' : 'chat nuove da leggere'}: {nomiClienti(chatNonLette.map((x) => x.cliente_id))}
        </div>
      )}
      {pesiNonLetti.length > 0 && (
        <div style={{ background: '#e6e6e6', color: '#000', borderRadius: 8, padding: '9px 11px', marginBottom: 12, fontWeight: 700 }}>
          {pesiNonLetti.length} {pesiNonLetti.length === 1 ? 'peso nuovo da leggere' : 'pesi nuovi da leggere'}: {nomiClienti(pesiNonLetti.map((x) => x.cliente_id))}
        </div>
      )}
      {totaleFeedbackMacroNuovi > 0 && (
        <div style={{ background: '#e6e6e6', color: '#000', borderRadius: 8, padding: '9px 11px', marginBottom: 12, fontWeight: 700 }}>
          {totaleFeedbackMacroNuovi} {totaleFeedbackMacroNuovi === 1 ? 'feedback macro nuovo da leggere' : 'feedback macro nuovi da leggere'}: {nomiClienti(feedbackMacroNuovi.map((x) => x.cliente.id))}
        </div>
      )}
      <div className="ricerca-cliente-fissa">
        <div style={{ marginBottom: 10 }}>
          <label>Cerca cliente</label>
          <input value={ricerca} onChange={(e) => setRicerca(e.target.value)} placeholder="Nome cliente" />
        </div>
        <p className="etichetta">{clienti.filter((c) => c.ruolo === 'cliente' && c.stato === 'pending').length} clienti in attesa di approvazione.</p>
      </div>
      <div className="card">
        <button type="button" onClick={() => setAttiviAperti(!attiviAperti)} style={{ background: 'none', border: 'none', fontSize: 13, fontWeight: 700, textAlign: 'left', padding: 0, color: '#666' }}>
          {attiviAperti ? '▾' : '▸'} Clienti attivi ({clientiAttivi.length} <span style={{ display: 'inline-flex', flexDirection: 'column', verticalAlign: 'middle', fontSize: 9, lineHeight: 1.05, textAlign: 'center' }}><span>M{maschiAttivi}</span><span style={{ borderTop: '1px solid #666' }}>F{femmineAttive}</span></span>)
        </button>
        <Tendina aperto={attiviAperti}><div style={{ marginTop: 8 }}>{clientiAttivi.map(sezioneCliente)}</div></Tendina>
      </div>
      {true && (
        <div className="card">
          <button type="button" onClick={() => setDisattivatiAperti(!disattivatiAperti)} style={{ background: 'none', border: 'none', fontSize: 13, fontWeight: 700, textAlign: 'left', padding: 0, color: '#666' }}>
            {disattivatiAperti ? '▾' : '▸'} Clienti disattivati ({clientiDisattivati.length})
          </button>
          <Tendina aperto={disattivatiAperti}><div style={{ marginTop: 8 }}>{clientiDisattivati.map(sezioneCliente)}</div></Tendina>
        </div>
      )}
      {true && (
        <div className="card cestino-coach">
          <button type="button" onClick={() => setCestinoAperto(!cestinoAperto)} style={{ background: 'none', border: 'none', fontSize: 13, fontWeight: 700, textAlign: 'left', padding: 0, color: '#666' }}>
            {cestinoAperto ? '▾' : '▸'} Cestino ({schedeCestinate.length + clientiCestinati.length})
          </button>
          <Tendina aperto={cestinoAperto}>
            <div style={{ marginTop: 8 }}>
              <p className="etichetta">Clienti e schede nel Cestino non sono visibili al cliente. Da qui puoi ripristinarli o eliminarli definitivamente.</p>
              {(clienti.some((c) => c.ruolo === 'cliente' && String(c.stato || '').startsWith('trashed')) || schedeCestinate.length > 0) && (
                <div style={{ display: 'flex', gap: 5, alignItems: 'center', flexWrap: 'nowrap', marginBottom: 10 }}>
                  {confermaSvuotaCestino ? (
                    <span data-popup-sul-posto style={{ display: 'flex', gap: 5, alignItems: 'center', flexWrap: 'nowrap' }}>
                      <span style={{ fontWeight: 700, whiteSpace: 'nowrap' }}>Svuota cestino?</span>
                      <button type="button" className="btn secondario" disabled={svuotamentoCestino} onClick={() => setConfermaSvuotaCestino(false)}>Annulla</button>
                      <button type="button" className="btn pericolo" disabled={svuotamentoCestino} onClick={svuotaCestino}>{svuotamentoCestino ? 'Eliminazione…' : 'Elimina tutto'}</button>
                    </span>
                  ) : (
                    <button type="button" className="btn pericolo" onClick={() => setConfermaSvuotaCestino(true)}>Svuota cestino</button>
                  )}
                </div>
              )}
              {clientiCestinati.length > 0 && <h4>Clienti nel Cestino</h4>}
              {clientiCestinati.map((cliente) => (
                <div key={cliente.id} style={{ marginBottom: 8 }}>
                  <div style={{ marginBottom: 4 }}>{cliente.nome || cliente.email} — cliente</div>
                  <div style={{ display: 'flex', gap: 5, alignItems: 'center', flexWrap: 'nowrap' }}>
                    <button type="button" className="btn secondario" onClick={() => ripristinaCliente(cliente)}>Ripristina</button>
                    {confermaEliminaCliente === cliente.id ? (
                      <span data-popup-sul-posto style={{ display: 'flex', gap: 5, flexWrap: 'nowrap' }}>
                        <button type="button" className="btn pericolo" onClick={() => eliminaCliente(cliente)}>Conferma elimina definitiva</button>
                        <button type="button" className="btn secondario" onClick={() => setConfermaEliminaCliente(null)}>Annulla</button>
                      </span>
                    ) : (
                      <button type="button" className="btn pericolo" onClick={() => setConfermaEliminaCliente(cliente.id)}>Elimina definitivamente</button>
                    )}
                  </div>
                </div>
              ))}
              {schedeCestinate.length > 0 && <h4>Schede nel Cestino</h4>}
              {schedeCestinate.map((s) => (
                <div key={s.id} style={{ marginBottom: 8 }}>
                  <div style={{ marginBottom: 4 }}>{s.dati?.clienteNome || 'Scheda'} — {formattaData(s.dati?.dataScheda)}</div>
                  <div style={{ display: 'flex', gap: 5, alignItems: 'center', flexWrap: 'nowrap' }}>
                    <button type="button" className="btn secondario" onClick={() => ripristinaScheda(s)}>Ripristina</button>
                    {confermaEliminaDefinitiva === s.id ? (
                      <span data-popup-sul-posto style={{ display: 'flex', gap: 5, flexWrap: 'nowrap' }}><button type="button" className="btn pericolo" onClick={() => eliminaDefinitivamente(s.id)}>Conferma elimina definitiva</button>
                      <button type="button" className="btn secondario" onClick={() => setConfermaEliminaDefinitiva(null)}>Annulla</button></span>
                    ) : (
                      <button type="button" className="btn pericolo" onClick={() => setConfermaEliminaDefinitiva(s.id)}>Elimina definitivamente</button>
                    )}
                  </div>
                </div>
              ))}
            </div>
          </Tendina>
        </div>
      )}
      <div className="card">
        <button type="button" onClick={() => setResetAperto(!resetAperto)} style={{ background: 'none', border: 'none', fontSize: 13, fontWeight: 700, textAlign: 'left', padding: 0, color: '#666' }}>
          {resetAperto ? '▾' : '▸'} Reimposta password
        </button>
        <Tendina aperto={resetAperto}>
          <div style={{ marginTop: 8 }}>
            <p className="etichetta">Scegli il cliente e inserisci la nuova password (almeno 8 caratteri). Comunicala al cliente in privato.</p>
            <div style={{ display: 'flex', gap: 5, alignItems: 'center', flexWrap: 'wrap' }}>
              <select value={clienteResetId} onChange={(e) => setClienteResetId(e.target.value)} style={{ maxWidth: 260 }}>
                <option value="">Scegli il cliente</option>
                {clienti.filter((c) => c.ruolo === 'cliente').map((c) => (
                  <option key={c.id} value={c.id}>{c.nome || c.email}</option>
                ))}
              </select>
              <input
                type="password"
                style={{ maxWidth: 260 }}
                placeholder="Nuova password cliente"
                value={nuovaPassword[clienteResetId] || ''}
                onChange={(e) => setNuovaPassword({ ...nuovaPassword, [clienteResetId]: e.target.value })}
              />
              <button className="btn secondario" onClick={reimpostaPasswordSelezionato}>Reimposta password</button>
            </div>
          </div>
        </Tendina>
      </div>
      </div>
    </div>
  );
}
