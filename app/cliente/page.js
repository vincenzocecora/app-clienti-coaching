'use client';

import { useEffect, useRef, useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { supabase } from '../../lib/supabase';
import { sessioneCorrente, esci } from '../../lib/auth';
import { salvaCache, leggiCache, accoda } from '../../lib/offline';
import Contatti from '../../components/Contatti';
import PulsanteRefresh from '../../components/PulsanteRefresh';
import TastoIndietro from '../../components/TastoIndietro';
import Tendina from '../../components/Tendina';
import CampanellaNotifiche from '../../components/CampanellaNotifiche';
import { BollaChat, CampoInvioChat, StatoVuotoChat } from '../../components/ChatUnica';
import AlimentazioneUnica, { CardAlimentazioneHome } from '../../components/AlimentazioneUnica';
import DidascaliaHome from '../../components/DidascaliaHome';
import StatoVuoto from '../../components/StatoVuoto';
import { ContenutoAndamentoPeso } from '../../components/AndamentoPeso';
import { CaricamentoPagina, testoTastoInAzione } from '../../components/Caricamento';
import { ERRORE_MESSAGGIO_CHAT_TROPPO_LUNGO, messaggioChatTroppoLungo } from '../../lib/limite-messaggio-chat';
import { fetchAutenticata } from '../../lib/sessione-api';
import { avvisaCoach } from '../../lib/notifica-coach-client';
import { caricaTutteLeRighe } from '../../lib/paginazione-supabase';
import { impostaNumerino } from '../../lib/numerino-client';
import { mostraAvviso, mostraErrore } from '../../lib/avvisi';
import { TESTO_OFFLINE_MESSAGGIO_TELEFONO, TESTO_OFFLINE_PESO_TELEFONO } from '../../lib/salvataggio-automatico';

import { formattaData, ordinaSchedePerDataProgrammazione } from '../../lib/scheda';
import { oraValida } from '../../lib/date-orari';
import { GRADIENTE_BORDEAUX } from '../../lib/gradiente-bordeaux';
import { clienteIdDaRicerca, percorsoSchedaClienteCoach } from '../../lib/home-cliente-coach';

const KG_MIN = 30;
const KG_MAX = 200;
const kgOpzioni = Array.from({ length: KG_MAX - KG_MIN + 1 }, (_, i) => KG_MIN + i);
const grammiOpzioni = Array.from({ length: 10 }, (_, i) => i);

function Spunta() {
  return (
    <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="#fff" strokeWidth="3.5" strokeLinecap="round" strokeLinejoin="round"><polyline points="20 6 9 17 4 12" /></svg>
  );
}

// Rotella di scroll per il peso: tieni premuto e scrolla per selezionare
// il numero, rilasciando resta selezionato quello al centro.
function Rotella({ opzioni, valore, onChange, ariaLabel }) {
  const ref = useRef(null);
  const ALTEZZA = 36;
  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    const idx = Math.max(0, opzioni.indexOf(Number(valore)));
    if (Math.abs(el.scrollTop - idx * ALTEZZA) > 2) el.scrollTop = idx * ALTEZZA;
  }, [valore, opzioni]);
  return (
    <div style={{ position: 'relative', width: 92 }}>
      <div style={{ position: 'absolute', left: 0, right: 0, top: '50%', marginTop: -18, height: 36, borderTop: '2px solid #4d0000', borderBottom: '2px solid #4d0000', borderRadius: 6, pointerEvents: 'none', zIndex: 2 }} />
      <div
        ref={ref}
        data-rotella-peso="1"
        role="listbox"
        aria-label={ariaLabel}
        onScroll={(e) => {
          const idx = Math.min(opzioni.length - 1, Math.max(0, Math.round(e.currentTarget.scrollTop / ALTEZZA)));
          if (String(opzioni[idx]) !== String(valore)) onChange(String(opzioni[idx]));
        }}
        style={{ height: 180, overflowY: 'auto', scrollSnapType: 'y mandatory', scrollbarWidth: 'none', border: '1px solid var(--bordo)', borderRadius: 8, background: 'transparent', textAlign: 'center', WebkitOverflowScrolling: 'touch', overscrollBehavior: 'contain', touchAction: 'pan-y' }}
      >
        <div style={{ height: 72 }} />
        {opzioni.map((o) => (
          <div key={o} style={{ height: ALTEZZA, lineHeight: `${ALTEZZA}px`, scrollSnapAlign: 'center', fontSize: String(o) === String(valore) ? 20 : 17, fontWeight: String(o) === String(valore) ? 800 : 400, color: String(o) === String(valore) ? '#4d0000' : 'var(--grigio-attenuato)' }}>{o}</div>
        ))}
        <div style={{ height: 72 }} />
      </div>
    </div>
  );
}

export default function Cliente() {
  const router = useRouter();
  const [caricamento, setCaricamento] = useState(true);
  // Tutte le schede, Cestino incluso: servono all'Alimentazione
  // unica per le copie canoniche condivise. In HOME si mostrano
  // solo quelle non cestinate (schede qui sotto).
  const [schedeTutte, setSchedeTutte] = useState([]);
  const schede = schedeTutte.filter((x) => !x.dati?.cestinata);
  const [checks, setChecks] = useState([]);
  const [messaggi, setMessaggi] = useState([]);
  const [pesoKg, setPesoKg] = useState('');
  const [pesoGr, setPesoGr] = useState('0');
  const [feedback, setFeedback] = useState('');
  // Avvisi conferma/errore: pila fissa unica sotto la barra (lib/avvisi).
  const setMessaggio = (testo, tipo = 'ok') => mostraAvviso(testo, tipo);
  const [userId, setUserId] = useState(null);
  // HOME aperta dal coach con la casetta: userId è il cliente da
  // gestire, accountId resta il coach loggato. Campanella, numerino
  // e letti restano quelli giusti: mai spostare l'endpoint del
  // telefono sul cliente e mai segnare letti i suoi messaggi.
  const [accountId, setAccountId] = useState(null);
  const [modalitaCoach, setModalitaCoach] = useState(false);
  const [nomeProfiloCliente, setNomeProfiloCliente] = useState('');
  // true al primo accesso assoluto da approvato e di nuovo dopo una
  // riapprovazione da disattivato: la campanella mostra il riquadro
  // pop-up SI/NO delle notifiche.
  const [richiediNotifiche, setRichiediNotifiche] = useState(false);
  const [vista, setVista] = useState('menu');
  // La vista aperta sta anche nell'indirizzo (?vista=peso), così
  // ricaricando la pagina si resta nella vista aperta.
  const apriVista = (nome) => {
    setVista(nome);
    const url = new URL(window.location.href);
    if (['peso', 'generatore', 'consigli'].includes(nome)) url.searchParams.set('vista', nome);
    else url.searchParams.delete('vista');
    window.history.replaceState(null, '', url);
  };
  useEffect(() => {
    const sincronizzaVista = () => {
      const vistaUrl = new URLSearchParams(window.location.search).get('vista');
      // Vecchio link Generatore unico: ora è la modalità MANUALE del
      // Generatore unico.
      setVista(vistaUrl === 'calcolatrice' ? 'generatore' : (['peso', 'generatore', 'consigli'].includes(vistaUrl) ? vistaUrl : 'menu'));
    };
    sincronizzaVista();
    window.addEventListener('popstate', sincronizzaVista);
    return () => {
      window.removeEventListener('popstate', sincronizzaVista);
    };
  }, []);
  // HOME: una sola tendina alla volta. Aprendo una nuova sezione,
  // quella aperta si chiude completamente e solo dal callback di
  // chiusura finita parte la nuova (mai aperture/chiusure insieme,
  // come nel pannello coach). Tocchi rapidi: vince l'ultimo, la
  // coda precedente viene sostituita. Andamento peso apre subito
  // la sua pagina e al ritorno in HOME sono tutte chiuse.
  const [tendinaAperta, setTendinaAperta] = useState(null);
  const tendinaApertaRef = useRef(null);
  const tendinaInChiusuraRef = useRef(null);
  const prossimaTendinaRef = useRef(null);
  const impostaTendinaAperta = (nome) => {
    tendinaApertaRef.current = nome;
    setTendinaAperta(nome);
  };
  const impostaTendinaInChiusura = (nome) => {
    tendinaInChiusuraRef.current = nome;
  };
  const progAperto = tendinaAperta === 'programmazioni';
  const alimentazioneAperta = tendinaAperta === 'alimentazione';
  const chatAperta = tendinaAperta === 'chat';
  const apriTendinaHome = (nome) => {
    if (tendinaApertaRef.current === nome) {
      prossimaTendinaRef.current = null;
      return;
    }
    if (tendinaApertaRef.current) {
      prossimaTendinaRef.current = nome;
      impostaTendinaInChiusura(tendinaApertaRef.current);
      impostaTendinaAperta(null);
      return;
    }
    if (tendinaInChiusuraRef.current) {
      prossimaTendinaRef.current = nome;
      return;
    }
    impostaTendinaAperta(nome);
  };
  const alternaTendinaHome = (nome) => {
    if (tendinaApertaRef.current === nome) {
      prossimaTendinaRef.current = null;
      impostaTendinaInChiusura(nome);
      impostaTendinaAperta(null);
      return;
    }
    if (prossimaTendinaRef.current === nome) {
      prossimaTendinaRef.current = null;
      return;
    }
    apriTendinaHome(nome);
  };
  const chiusuraTendinaHomeCompleta = (nome) => {
    if (tendinaInChiusuraRef.current !== nome) return;
    impostaTendinaInChiusura(null);
    const prossima = prossimaTendinaRef.current;
    prossimaTendinaRef.current = null;
    if (prossima) impostaTendinaAperta(prossima);
  };
  const chiudiTutteTendineHome = () => {
    prossimaTendinaRef.current = null;
    impostaTendinaInChiusura(null);
    impostaTendinaAperta(null);
  };
  const [nuoviVisti, setNuoviVisti] = useState([]);
  const threadRef = useRef(null);
  const invioPesoRef = useRef(false);
  const [invioPesoInCorso, setInvioPesoInCorso] = useState(false);
  const invioFeedbackRef = useRef(false);
  const [invioFeedbackInCorso, setInvioFeedbackInCorso] = useState(false);
  // Id stabili per peso/messaggio in invio: se la risposta si perde
  // dopo l'inserimento, la riprova con lo stesso id non duplica.
  const idPesoRef = useRef(null);
  const idFeedbackRef = useRef(null);

  // Persistenza dei messaggi coach già letti:
  // 1) sul server, tramite la rotta dedicata (il cliente non ha un UPDATE
  //    generico su messaggi per RLS, quindi il vecchio update diretto
  //    non salvava letto=true);
  // 2) sul dispositivo, con chiave separata per cliente e soli id, così
  //    l'anteprima non ricompare dopo logout/nuovo accesso anche se la
  //    sincronizzazione server non è ancora riuscita.
  // Lo storico resta sempre completo dentro la tendina.
  const chiaveVisti = (idUtente) => `messaggi-coach-visti:${idUtente}`;
  const leggiVistiDispositivo = (idUtente, messaggiCorrenti = []) => {
    const idsCoach = new Set(messaggiCorrenti.filter((m) => m.autore === 'coach').map((m) => m.id));
    const leggi = (chiave) => {
      try {
        const valore = JSON.parse(window.localStorage.getItem(chiave) || '[]');
        return Array.isArray(valore) ? valore.filter((id) => typeof id === 'string') : [];
      } catch (e) { return []; }
    };
    return [...new Set([
      ...leggi(chiaveVisti(idUtente)),
      // Migrazione della vecchia chiave generica: si tengono solo gli id
      // che appartengono davvero a questo cliente.
      ...leggi('messaggi-coach-visti').filter((id) => idsCoach.has(id)),
      ...messaggiCorrenti.filter((m) => m.autore === 'coach' && m.letto).map((m) => m.id),
    ])];
  };
  const salvaVistiDispositivo = (idUtente, ids) => {
    try { window.localStorage.setItem(chiaveVisti(idUtente), JSON.stringify([...new Set(ids)])); } catch (e) {}
  };
  const segnaLettiServer = async (ids) => {
    if (!ids.length || !navigator.onLine) return false;
    try {
      const risposta = await fetchAutenticata('/api/cliente/messaggi-letti', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ ids }),
      }, { userId: accountId || userId, riprovaServer: true });
      return risposta.ok;
    } catch (e) {
      return false;
    }
  };

  // La chat mostra solo gli ultimi 4 messaggi: il riquadro scorre e si
  // posiziona in fondo (ultimi messaggi) quando si apre e quando arriva
  // un nuovo messaggio.
  useEffect(() => {
    if (chatAperta && threadRef.current) threadRef.current.scrollTop = threadRef.current.scrollHeight;
  }, [chatAperta, messaggi, checks]);

  useEffect(() => {
    sessioneCorrente().then(async ({ user, profile }) => {
      const clienteRichiesto = clienteIdDaRicerca(window.location.search);
      const gestioneCoach = profile?.ruolo === 'coach' && profile.stato === 'approved';
      if (!user || !profile || (!gestioneCoach && (profile.ruolo !== 'cliente' || profile.stato !== 'approved'))) {
        router.replace('/login');
        return;
      }
      // Il parametro cliente vale solo per il coach: un cliente
      // loggato resta sempre sulla propria HOME.
      const clienteId = gestioneCoach ? clienteRichiesto : user.id;
      if (!clienteId) {
        router.replace('/coach');
        return;
      }
      let profiloCliente = gestioneCoach ? null : profile;
      if (gestioneCoach) {
        try {
          const { data } = await supabase.from('profiles')
            .select('id, nome, email, ruolo, stato')
            .eq('id', clienteId)
            .maybeSingle();
          profiloCliente = data || null;
        } catch { profiloCliente = null; }
        if ((profiloCliente && (profiloCliente.ruolo !== 'cliente' || profiloCliente.stato !== 'approved'))
          || (!profiloCliente && !leggiCache(`cliente:${clienteId}`))) {
          router.replace('/coach');
          return;
        }
      }
      setAccountId(user.id);
      setModalitaCoach(gestioneCoach);
      setUserId(clienteId);
      setNomeProfiloCliente(profiloCliente?.nome || '');
      setRichiediNotifiche(!gestioneCoach && profile.richiedi_notifiche === true);
      let s; let k; let m;
      try {
        // Pagine complete oltre 1000 righe: senza, i messaggi più
        // recenti (e le loro anteprime non lette) sparivano in silenzio.
        [s, k, m] = await Promise.all([
          caricaTutteLeRighe(() => supabase.from('schede').select('*').eq('cliente_id', clienteId).order('updated_at', { ascending: false }).order('id', { ascending: false })),
          caricaTutteLeRighe(() => supabase.from('checks').select('*').eq('cliente_id', clienteId).order('created_at', { ascending: false }).order('id', { ascending: false })),
          caricaTutteLeRighe(() => supabase.from('messaggi').select('*').eq('cliente_id', clienteId).order('created_at', { ascending: true }).order('id', { ascending: true })),
        ]);
      } catch { s = k = m = { data: null, error: true }; }
      if (!s.error && !k.error && !m.error) {
        salvaCache(`cliente:${clienteId}`, { schede: s.data || [], checks: k.data || [], messaggi: m.data || [] });
      } else {
        const cache = leggiCache(`cliente:${clienteId}`) || { schede: [], checks: [], messaggi: [] };
        s = { data: cache.schede }; k = { data: cache.checks }; m = { data: cache.messaggi };
      }
      const messaggiCaricati = m.data || [];
      // In modalità coach i messaggi coach non letti restano non
      // letti per il cliente: niente visti locali o server.
      const visti = gestioneCoach ? [] : leggiVistiDispositivo(clienteId, messaggiCaricati);
      const vistiSet = new Set(visti);
      const messaggiConLetti = messaggiCaricati.map((msg) => (
        msg.autore === 'coach' && vistiSet.has(msg.id) ? { ...msg, letto: true } : msg
      ));
      setNuoviVisti(visti);
      if (!gestioneCoach) salvaVistiDispositivo(clienteId, visti);
      // Se sul dispositivo risultavano già letti ma sul server no (vecchio
      // bug o lettura offline), riallinea il server senza bloccare la home.
      const daSincronizzare = messaggiCaricati
        .filter((msg) => msg.autore === 'coach' && !msg.letto && vistiSet.has(msg.id))
        .map((msg) => msg.id);
      if (daSincronizzare.length > 0) {
        segnaLettiServer(daSincronizzare).then((ok) => {
          if (!ok) accoda({ tipo: 'messaggi-letti', clienteId, ids: daSincronizzare });
        });
      }
      if (!s.error && !k.error && !m.error) {
        salvaCache(`cliente:${clienteId}`, { schede: s.data || [], checks: k.data || [], messaggi: messaggiConLetti });
      }
      setSchedeTutte(s.data || []);
      setChecks(k.data || []);
      setMessaggi(messaggiConLetti);
      setCaricamento(false);
    });
  }, [router]);

  // Numerino cliente: messaggi coach non letti sull'icona app.
  useEffect(() => {
    // Punto 17: prima del caricamento la lista è vuota e impostare 0
    // azzererebbe un numerino non ancora letto.
    if (!userId || caricamento || modalitaCoach) return;
    impostaNumerino(messaggi.filter((m) => m.autore === 'coach' && !m.letto && !nuoviVisti.includes(m.id)).length);
  }, [userId, caricamento, messaggi, nuoviVisti, modalitaCoach]);

  // Appena la tendina chat è aperta, i messaggi coach visibili sono letti:
  // aggiorna subito anteprima/cache/dispositivo e poi il server. Se la
  // rete manca o la rotta fallisce, la sincronizzazione resta in coda.
  useEffect(() => {
    if (!chatAperta || !userId || modalitaCoach) return;
    const ids = messaggi
      .filter((m) => m.autore === 'coach' && !m.letto && !nuoviVisti.includes(m.id))
      .map((m) => m.id);
    if (ids.length === 0) return;
    const visti = [...new Set([...nuoviVisti, ...ids])];
    const idsSet = new Set(ids);
    const aggiornati = messaggi.map((m) => (idsSet.has(m.id) ? { ...m, letto: true } : m));
    setNuoviVisti(visti);
    salvaVistiDispositivo(userId, visti);
    setMessaggi(aggiornati);
    const cache = leggiCache(`cliente:${userId}`);
    if (cache) salvaCache(`cliente:${userId}`, { ...cache, messaggi: aggiornati });
    segnaLettiServer(ids).then((ok) => {
      if (!ok) accoda({ tipo: 'messaggi-letti', clienteId: userId, ids });
    });
    // Le funzioni helper sono ricreate a ogni render; l'effetto deve
    // partire solo quando cambiano apertura, utente, messaggi o visti.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [chatAperta, userId, messaggi, nuoviVisti, modalitaCoach]);

  const ricaricaChecks = async () => {
    const { data } = await caricaTutteLeRighe(() => supabase.from('checks').select('*').eq('cliente_id', userId).order('created_at', { ascending: false }).order('id', { ascending: false }));
    if (data) setChecks(data);
  };

  const inviaPeso = async () => {
    if (invioPesoRef.current) return;
    invioPesoRef.current = true;
    setInvioPesoInCorso(true);
    try {
    const peso = parseFloat(`${pesoKg || '70'}.${pesoGr}`);
    if (!idPesoRef.current || idPesoRef.current.peso !== peso) {
      idPesoRef.current = { peso, id: crypto.randomUUID ? crypto.randomUUID() : `${Date.now()}` };
    }
    const idPeso = idPesoRef.current.id;
    if (!navigator.onLine) {
      const id = idPeso;
      const inCoda = (modalitaCoach
        ? accoda({ id, tipo: 'check-coach', clienteId: userId, accountId, peso })
        : accoda({ id, tipo: 'check', clienteId: userId, peso })) >= 0;
      idPesoRef.current = null;
      const nuovi = [{ id, cliente_id: userId, peso, note: null, letto: modalitaCoach, created_at: new Date().toISOString() }, ...checks];
      setChecks(nuovi);
      const cache = leggiCache(`cliente:${userId}`); if (cache) salvaCache(`cliente:${userId}`, { ...cache, checks: nuovi });
      if (inCoda) { setMessaggio(TESTO_OFFLINE_PESO_TELEFONO, 'info'); setPesoKg(''); setPesoGr('0'); }
      return;
    }
    let error = null;
    if (modalitaCoach) {
      // Peso del cliente inserito dal coach: rotta dedicata, già
      // letto e senza banner al coach stesso.
      try {
        const risposta = await fetchAutenticata('/api/coach/home-cliente/peso', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ clienteId: userId, peso, id: idPeso }),
        }, { userId: accountId, riprovaServer: true });
        if (!risposta.ok) {
          const datiErrore = await risposta.json().catch(() => ({}));
          error = new Error(datiErrore.errore || 'Peso non salvato. Riprova.');
        }
      } catch (e) {
        // Rete caduta durante l'invio: stessa coda offline, id
        // stabile e nessuna duplicazione alla sincronizzazione.
        const inCoda = accoda({ id: idPeso, tipo: 'check-coach', clienteId: userId, accountId, peso }) >= 0;
        const nuovi = [{ id: idPeso, cliente_id: userId, peso, note: null, letto: true, created_at: new Date().toISOString() }, ...checks];
        setChecks(nuovi);
        const cache = leggiCache(`cliente:${userId}`); if (cache) salvaCache(`cliente:${userId}`, { ...cache, checks: nuovi });
        idPesoRef.current = null;
        if (inCoda) { setMessaggio(TESTO_OFFLINE_PESO_TELEFONO, 'info'); setPesoKg(''); setPesoGr('0'); }
        return;
      }
    } else {
      ({ error } = await supabase.from('checks').insert({ id: idPeso, cliente_id: userId, peso, note: null }));
    }
    if (error && !/duplicate|already exists/i.test(error.message || '')) mostraErrore(error, { esito: modalitaCoach ? 'Peso non salvato' : 'Peso non inviato' });
    else {
      if (!modalitaCoach) {
        // Banner al coach: se la consegna fallisce per un errore
        // transitorio va in coda offline e riprova da sola; il peso
        // resta comunque salvato e il messaggio qui non cambia.
        if (!(await avvisaCoach({ tipo: 'peso', riferimentoId: idPeso }, userId))) {
          accoda({ tipo: 'notifica-coach', clienteId: userId, tipoEvento: 'peso', riferimentoId: idPeso });
        }
      }
      idPesoRef.current = null;
      setMessaggio(modalitaCoach ? 'Peso salvato.' : 'Peso inviato al coach.');
      setPesoKg('');
      setPesoGr('0');
      ricaricaChecks();
    }
    } finally {
      invioPesoRef.current = false;
      setInvioPesoInCorso(false);
    }
  };

  const ricaricaChat = async () => {
    const { data, error } = await caricaTutteLeRighe(() => supabase.from('messaggi').select('*').eq('cliente_id', userId).order('created_at', { ascending: true }).order('id', { ascending: true }));
    if (error || !data) return;
    const visti = modalitaCoach ? [] : leggiVistiDispositivo(userId, data);
    const vistiSet = new Set(visti);
    const aggiornati = data.map((msg) => (
      msg.autore === 'coach' && vistiSet.has(msg.id) ? { ...msg, letto: true } : msg
    ));
    setNuoviVisti(visti);
    if (!modalitaCoach) salvaVistiDispositivo(userId, visti);
    setMessaggi(aggiornati);
    const cache = leggiCache(`cliente:${userId}`);
    if (cache) salvaCache(`cliente:${userId}`, { ...cache, messaggi: aggiornati });
  };

  const inviaFeedback = async () => {
    if (!feedback.trim() || invioFeedbackRef.current) return;
    if (messaggioChatTroppoLungo(feedback)) {
      setMessaggio(ERRORE_MESSAGGIO_CHAT_TROPPO_LUNGO, 'errore');
      return;
    }
    invioFeedbackRef.current = true;
    setInvioFeedbackInCorso(true);
    try {
    const testoFeedback = feedback.trim();
    if (!idFeedbackRef.current || idFeedbackRef.current.testo !== testoFeedback) {
      idFeedbackRef.current = { testo: testoFeedback, id: crypto.randomUUID ? crypto.randomUUID() : `${Date.now()}` };
    }
    const idFeedback = idFeedbackRef.current.id;
    if (!navigator.onLine) {
      const id = idFeedback;
      const inCoda = (modalitaCoach
        ? accoda({ id, tipo: 'messaggio-coach-home', clienteId: userId, accountId, testo: testoFeedback, chiaveIdempotenza: id })
        : accoda({ id, tipo: 'messaggio', clienteId: userId, autore: 'cliente', testo: testoFeedback })) >= 0;
      idFeedbackRef.current = null;
      const nuovi = [...messaggi, { id, cliente_id: userId, autore: modalitaCoach ? 'coach' : 'cliente', testo: testoFeedback, created_at: new Date().toISOString() }];
      setMessaggi(nuovi);
      const cache = leggiCache(`cliente:${userId}`); if (cache) salvaCache(`cliente:${userId}`, { ...cache, messaggi: nuovi });
      if (inCoda) { setMessaggio(TESTO_OFFLINE_MESSAGGIO_TELEFONO, 'info'); setFeedback(''); }
      apriTendinaHome('chat');
      return;
    }
    let error = null;
    if (modalitaCoach) {
      // Dalla HOME del cliente il coach scrive come coach, con la
      // stessa rotta idempotente del pannello e banner al cliente.
      try {
        const risposta = await fetchAutenticata('/api/coach/messaggio', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ clienteId: userId, testo: testoFeedback, chiaveIdempotenza: idFeedback }),
        }, { userId: accountId, riprovaServer: true, timeoutMs: 15000 });
        if (!risposta.ok) {
          const datiErrore = await risposta.json().catch(() => ({}));
          error = new Error(datiErrore.errore || 'Messaggio non inviato. Riprova.');
        }
      } catch (e) {
        const inCoda = accoda({ id: idFeedback, tipo: 'messaggio-coach-home', clienteId: userId, accountId, testo: testoFeedback, chiaveIdempotenza: idFeedback }) >= 0;
        const nuovi = [...messaggi, { id: idFeedback, cliente_id: userId, autore: 'coach', testo: testoFeedback, created_at: new Date().toISOString() }];
        setMessaggi(nuovi);
        const cache = leggiCache(`cliente:${userId}`); if (cache) salvaCache(`cliente:${userId}`, { ...cache, messaggi: nuovi });
        idFeedbackRef.current = null;
        if (inCoda) { setMessaggio(TESTO_OFFLINE_MESSAGGIO_TELEFONO, 'info'); setFeedback(''); }
        apriTendinaHome('chat');
        return;
      }
    } else {
      ({ error } = await supabase.from('messaggi').insert({ id: idFeedback, cliente_id: userId, autore: 'cliente', testo: testoFeedback }));
    }
    if (error && !/duplicate|already exists/i.test(error.message || '')) mostraErrore(error, { esito: 'Messaggio non inviato' });
    else {
      if (!modalitaCoach && !(await avvisaCoach({ tipo: 'messaggio', riferimentoId: idFeedback }, userId))) {
        accoda({ tipo: 'notifica-coach', clienteId: userId, tipoEvento: 'messaggio', riferimentoId: idFeedback });
      }
      idFeedbackRef.current = null;
      setMessaggio(modalitaCoach ? 'Messaggio inviato al cliente.' : 'Messaggio inviato al coach.');
      setFeedback('');
      apriTendinaHome('chat');
      ricaricaChat();
    }
      } finally {
      invioFeedbackRef.current = false;
      setInvioFeedbackInCorso(false);
    }
  };

  if (caricamento) return <CaricamentoPagina />;

  const schedeOrdinate = ordinaSchedePerDataProgrammazione(schede);
  const primaScheda = schedeOrdinate[0];
  const nomeGrezzo = primaScheda?.dati?.clienteNome || nomeProfiloCliente || '';
  const nomeCliente = nomeGrezzo.includes('@') ? '' : nomeGrezzo.split(' ')[0];
  const prossimo = primaScheda?.dati?.prossimoCheck;
  // Chat: vecchi feedback (check con nota + eventuale risposta) e nuovi
  // messaggi, in ordine di tempo, senza divisione per check.
  const thread = [
    ...checks.filter((k) => k.note).map((k) => ({ id: `c-${k.id}`, lato: 'cliente', testo: k.note, data: k.created_at })),
    ...checks.filter((k) => k.note && k.risposta).map((k) => ({ id: `r-${k.id}`, lato: 'coach', testo: k.risposta, data: k.risposta_at || k.created_at })),
    ...messaggi.map((m) => ({ id: `m-${m.id}`, lato: m.autore, testo: m.testo, data: m.created_at })),
  ].sort((a, b) => new Date(a.data) - new Date(b.data));
  const nuoviCoach = modalitaCoach ? [] : messaggi.filter((m) => m.autore === 'coach' && !m.letto && !nuoviVisti.includes(m.id));
  const pesi = checks.filter((k) => k.peso != null).slice().sort((a, b) => new Date(a.created_at) - new Date(b.created_at)).map((k) => ({ data: k.created_at, peso: Number(k.peso) }));

  // Alimentazione unica fuori dalle programmazioni: Generatore
  // unico e Consigli e Database una sola volta in HOME,
  // target macro secondo programmazione/data, diario/giornate/
  // alimenti unici.
  if (vista === 'generatore' || vista === 'consigli') {
    return (
      <AlimentazioneUnica
        sezione={vista}
        userId={userId}
        schede={schedeTutte}
        onChiudi={() => apriVista('menu')}
        onSchedeAggiornate={setSchedeTutte}
        gestioneCoach={modalitaCoach}
      />
    );
  }

  // Pagina Andamento peso (pagina nuova a tutto schermo).
  if (vista === 'peso') {
    return (
      <div className="contenitore-spazio-barra" style={{ position: 'fixed', inset: 0, zIndex: 100, overflowY: 'auto', backgroundImage: 'var(--gradiente-argento)', backgroundColor: '#fff' }}>
        <div data-barra-superiore="1" style={{ backgroundImage: 'var(--gradiente-bordeaux-verticale)', backgroundColor: '#4d0000', padding: '10px 12px', display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
          <span className="barra-bordeaux-scroll no-stampa" aria-hidden="true" />
          <TastoIndietro variante="barra" onClick={() => apriVista('menu')} />
          <PulsanteRefresh variante="barra" />
        </div>
        <div style={{ maxWidth: 400, margin: '0 auto', padding: '12px 12px 24px', position: 'relative', zIndex: 1 }}>
          {nomeGrezzo && !nomeGrezzo.includes('@') && <div style={{ fontSize: 19, fontWeight: 800, color: '#4d0000', marginBottom: 2 }}>{nomeGrezzo}</div>}
          <div style={{ fontSize: 17, fontWeight: 800, color: '#4d0000', margin: '6px 0 10px' }}>Andamento peso</div>
          <div className="card" style={{ padding: 8, background: 'rgba(255,255,255,.55)' }}>
            <h2 style={{ fontSize: 12, margin: '0 0 4px' }}>Aggiornamento peso</h2>
            <div style={{ fontSize: 12, color: '#555', textAlign: 'center', margin: '4px 0 10px' }}>Tieni premuto e scrolla per selezionare il peso</div>
            <div style={{ display: 'flex', gap: 6, alignItems: 'center', justifyContent: 'center' }}>
              <Rotella opzioni={kgOpzioni} valore={pesoKg || '70'} onChange={setPesoKg} ariaLabel="Chilogrammi" />
              <div style={{ fontSize: 22, fontWeight: 800, color: '#4d0000' }}>,</div>
              <Rotella opzioni={grammiOpzioni} valore={pesoGr} onChange={setPesoGr} ariaLabel="Grammi" />
              <div style={{ fontSize: 15, fontWeight: 700, color: '#555' }}>kg</div>
            </div>
            <div style={{ textAlign: 'center', fontSize: 15, fontWeight: 800, color: '#4d0000', margin: '12px 0' }}>Peso selezionato: {pesoKg || '70'},{pesoGr} kg</div>
            <button type="button" onClick={inviaPeso} disabled={invioPesoInCorso} style={{ display: 'flex', margin: '0 auto', alignItems: 'center', gap: 8, background: GRADIENTE_BORDEAUX, color: '#fff', border: 'none', borderRadius: 'var(--radius-tasto)', minHeight: 44, padding: '10px 22px', fontWeight: 700, fontSize: 15, cursor: invioPesoInCorso ? 'default' : 'pointer' }}>{testoTastoInAzione(invioPesoInCorso, 'Invio peso…', 'Invia peso')} {!invioPesoInCorso && <Spunta />}</button>
          </div>
          <ContenutoAndamentoPeso pesi={pesi} messaggioVuoto={modalitaCoach ? 'Nessun peso registrato ancora.' : 'Nessun peso registrato ancora. Invia il primo peso qui sopra.'} />
        </div>
      </div>
    );
  }

  // Menu principale: pagina bordeaux con logo grande e quattro sezioni.
  return (
    <div className="home-trasparente" style={{ position: 'fixed', inset: 0, zIndex: 100, overflowY: 'auto', background: 'transparent', backgroundColor: '#4d0000', padding: '18px 14px 24px' }}>
      <div className="contenuto-home">
        <div className="barra-home" data-barra-superiore="1" style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
          <a href="/info" style={{ border: '1px solid rgba(255,255,255,.5)', color: '#fff', borderRadius: 'var(--radius-tasto)', height: 26, padding: '0 14px', fontSize: 12, fontWeight: 700, textDecoration: 'none', display: 'inline-flex', alignItems: 'center', justifyContent: 'center', boxSizing: 'border-box' }}>INFO</a>
          <div style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
          <PulsanteRefresh variante="home" />
          {modalitaCoach ? <CampanellaNotifiche userId={accountId} endpoint="/api/coach/notifiche" /> : <CampanellaNotifiche richiediIniziale={richiediNotifiche} userId={userId} />}
          {modalitaCoach
            ? <button type="button" onClick={() => router.replace('/coach')} style={{ border: '1px solid rgba(255,255,255,.5)', color: '#fff', borderRadius: 'var(--radius-tasto)', height: 26, padding: '0 10px', fontSize: 11, cursor: 'pointer', display: 'inline-flex', alignItems: 'center', justifyContent: 'center', boxSizing: 'border-box' }}>COACH</button>
            : <button type="button" onClick={esci} style={{ border: '1px solid rgba(255,255,255,.5)', color: '#fff', borderRadius: 'var(--radius-tasto)', height: 26, padding: '0 10px', fontSize: 11, cursor: 'pointer', display: 'inline-flex', alignItems: 'center', justifyContent: 'center', boxSizing: 'border-box' }}>Esci</button>}
          </div>
        </div>
        <div style={{ textAlign: 'center', marginTop: 8, position: 'relative' }}>
          {primaScheda && (
            <Link href={modalitaCoach ? percorsoSchedaClienteCoach(primaScheda.id, userId, 'allenamento') : `/cliente/scheda/${primaScheda.id}?sezione=allenamento`} data-bounce="1" aria-label="Allenati: apri l'allenamento dell'ultima programmazione" style={{ position: 'absolute', left: 0, top: 44, width: 64, display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 4, textDecoration: 'none' }}>
              <span style={{ width: 64, height: 64, borderRadius: '50%', backgroundImage: 'var(--gradiente-argento)', boxShadow: '0 3px 8px rgba(0,0,0,.28)', display: 'flex', alignItems: 'center', justifyContent: 'center', boxSizing: 'border-box' }}>
                <svg viewBox="0 0 72 48" width="40" height="27" fill="none" stroke="#4d0000" strokeWidth="5" strokeLinecap="round" aria-hidden="true"><path d="M4 24h64" /><path d="M13 14v20M21 8v32M51 8v32M59 14v20" strokeWidth="7" /></svg>
              </span>
              <span style={{ fontSize: 11, fontWeight: 800, letterSpacing: '.5px', color: '#fff' }}>ALLENATI</span>
            </Link>
          )}
          {primaScheda && (
            <button type="button" onClick={() => { chiudiTutteTendineHome(); apriVista('generatore'); }} data-bounce="1" aria-label="Mangia: apri direttamente il Generatore" style={{ position: 'absolute', right: 0, top: 44, width: 64, display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 4, background: 'none', border: 'none', padding: 0, cursor: 'pointer' }}>
              <span style={{ width: 64, height: 64, borderRadius: '50%', backgroundImage: 'var(--gradiente-argento)', boxShadow: '0 3px 8px rgba(0,0,0,.28)', display: 'flex', alignItems: 'center', justifyContent: 'center', boxSizing: 'border-box' }}>
                <span aria-hidden="true" style={{ width: 42, height: 29, backgroundColor: '#4d0000', WebkitMaskImage: 'url(/logo-target-motore.png)', maskImage: 'url(/logo-target-motore.png)', WebkitMaskSize: 'contain', maskSize: 'contain', WebkitMaskRepeat: 'no-repeat', maskRepeat: 'no-repeat', WebkitMaskPosition: 'center', maskPosition: 'center' }} />
              </span>
              <span style={{ fontSize: 11, fontWeight: 800, letterSpacing: '.5px', color: '#fff', whiteSpace: 'nowrap' }}>MANGIA</span>
            </button>
          )}
          <img src="/logo-black.png" alt="Natural Bodybuilding & Fitness" style={{ width: 170, maxWidth: '65%', height: 'auto', display: 'block', margin: '0 auto 8px' }} />
        </div>
        <div className="testo-sfumato-home testo-sfumato-home-centrato" style={{ textAlign: 'center', fontSize: 21, fontWeight: 800, margin: '18px auto 2px' }}>{modalitaCoach ? (nomeGrezzo && !nomeGrezzo.includes('@') ? nomeGrezzo : 'HOME cliente') : <>Ciao{nomeCliente ? `, ${nomeCliente}` : '!'}</>}</div>
        <div className="testo-sfumato-home testo-sfumato-home-centrato" style={{ textAlign: 'center', fontSize: 13 }}>
          {formattaData(prossimo?.data) ? `Prossimo check: ${formattaData(prossimo.data)}${oraValida(prossimo.ora) ? ` ore ${prossimo.ora}` : ''}` : (primaScheda ? '' : 'Nessuna scheda ancora')}
        </div>
        <div style={{ display: 'flex', flexDirection: 'column', gap: 10, marginTop: 22 }}>
          <div className="riquadro-home riquadro-home-bordeaux riquadro-programmazioni-home tendina-pillola-riquadro">
            <button type="button" aria-expanded={progAperto} onClick={() => alternaTendinaHome('programmazioni')} style={{ background: 'none', border: 'none', padding: 14, textAlign: 'left', cursor: 'pointer', width: '100%' }}>
              <span className="testo-sfumato-home-sinistra-destra" style={{ fontSize: 16, fontWeight: 700 }}>{progAperto ? '▾' : '▸'} Programmazioni</span><span aria-hidden="true" style={{ float: 'right', fontSize: 34, lineHeight: 1 }}><svg aria-hidden="true" width="40" height="40" viewBox="0 0 64 64" style={{ filter: 'drop-shadow(2px 3px 2px rgba(0,0,0,.45))' }}><path d="M16 6h24l10 10v42H16z" fill="#fff" stroke="#b4b4b4" strokeWidth="3" strokeLinejoin="round"/><path d="M40 6v10h10" fill="#F2F2F2" stroke="#b4b4b4" strokeWidth="3" strokeLinejoin="round"/><line x1="24" y1="28" x2="42" y2="28" stroke="#4d0000" strokeWidth="3" strokeLinecap="round"/><line x1="24" y1="38" x2="42" y2="38" stroke="#4d0000" strokeWidth="3" strokeLinecap="round"/><line x1="24" y1="48" x2="36" y2="48" stroke="#4d0000" strokeWidth="3" strokeLinecap="round"/></svg></span>
              <DidascaliaHome>
                Tutte le programmazioni, in ordine cronologico.
              </DidascaliaHome>
            </button>
            <Tendina aperto={progAperto} onChiusuraCompleta={() => chiusuraTendinaHomeCompleta('programmazioni')}>
              <div className="contenuto-home-interno">
                {schedeOrdinate.length === 0 && <StatoVuoto>{modalitaCoach ? 'Nessuna scheda ancora.' : 'Nessuna scheda ancora: il coach la preparerà per te.'}</StatoVuoto>}
                {schedeOrdinate.map((s) => (
                  <div key={s.id} style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 8, marginBottom: schedeOrdinate.length > 1 ? 8 : 0 }}>
                    <span style={{ fontSize: 13, fontWeight: 700, color: 'var(--testo)' }}>Programma {formattaData(s.dati?.dataScheda)}</span>
                    <Link href={modalitaCoach ? percorsoSchedaClienteCoach(s.id, userId) : `/cliente/scheda/${s.id}`} data-bounce="1" aria-label="Apri la scheda" style={{ display: 'inline-flex', alignItems: 'center', gap: 6, background: GRADIENTE_BORDEAUX, color: '#fff', borderRadius: 'var(--radius-tasto)', padding: '6px 12px', fontWeight: 700, fontSize: 12, textDecoration: 'none', whiteSpace: 'nowrap' }}><svg aria-hidden="true" width="18" height="14" viewBox="0 0 24 18" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinejoin="round"><path d="M2 4.5A1.5 1.5 0 0 1 3.5 3h5l2 2.5H20.5A1.5 1.5 0 0 1 22 7v7.5a1.5 1.5 0 0 1-1.5 1.5h-17A1.5 1.5 0 0 1 2 14.5v-10Z" /></svg>Apri</Link>
                  </div>
                ))}
              </div>
            </Tendina>
          </div>
          <CardAlimentazioneHome schede={schedeTutte} aperto={alimentazioneAperta} onToggle={() => alternaTendinaHome('alimentazione')} onChiusuraCompleta={() => chiusuraTendinaHomeCompleta('alimentazione')} onApri={(nome) => { chiudiTutteTendineHome(); apriVista(nome); }} gestioneCoach={modalitaCoach} />
          <button className="riquadro-home riquadro-home-bordeaux riquadro-andamento-home" type="button" data-bounce="1" onClick={() => { chiudiTutteTendineHome(); apriVista('peso'); }} style={{ padding: 12, textAlign: 'left', cursor: 'pointer' }}>
            <div><span className="testo-sfumato-home-sinistra-destra" style={{ fontSize: 16, fontWeight: 700 }}>• Andamento peso</span><span aria-hidden="true" style={{ float: 'right', fontSize: 34, lineHeight: 1 }}><svg aria-hidden="true" width="40" height="40" viewBox="0 0 64 64" style={{ filter: 'drop-shadow(2px 3px 2px rgba(0,0,0,.45))' }}><rect x="8" y="10" width="48" height="44" rx="10" fill="#D8D8D8" stroke="#4d0000" strokeWidth="3"/><path d="M18 34a14 14 0 0 1 28 0" fill="#f2f2f2" stroke="#4d0000" strokeWidth="3"/><line x1="32" y1="34" x2="42" y2="22" stroke="#4d0000" strokeWidth="4" strokeLinecap="round"/><circle cx="32" cy="34" r="4" fill="#4d0000"/></svg></span></div>
            <DidascaliaHome>
              Storico, grafico ed andamento peso.
            </DidascaliaHome>
          </button>
          <div className="riquadro-home riquadro-home-bordeaux riquadro-chat-home tendina-pillola-riquadro" style={{ padding: 12 }}>
            <button type="button" aria-expanded={chatAperta} onClick={() => alternaTendinaHome('chat')} style={{ background: 'none', border: 'none', padding: 0, cursor: 'pointer', display: 'block', textAlign: 'left', width: '100%' }}>
              <div><span className="testo-sfumato-home-sinistra-destra" style={{ fontSize: 16, fontWeight: 700 }}>{chatAperta ? '▾' : '▸'} Chat</span><span aria-hidden="true" style={{ float: 'right', fontSize: 34, lineHeight: 1 }}><svg aria-hidden="true" width="40" height="40" viewBox="0 0 64 64" style={{ filter: 'drop-shadow(2px 3px 2px rgba(0,0,0,.45))' }}><rect x="8" y="12" width="48" height="34" rx="12" fill="#fff" stroke="#b4b4b4" strokeWidth="3"/><path d="M22 46 L22 58 L36 46" fill="#fff" stroke="#b4b4b4" strokeWidth="3" strokeLinejoin="round"/><circle cx="22" cy="29" r="4" fill="#4d0000"/><circle cx="32" cy="29" r="4" fill="#4d0000"/><circle cx="42" cy="29" r="4" fill="#4d0000"/></svg></span></div><DidascaliaHome>Messaggi, promemoria e avvisi.</DidascaliaHome>
            </button>
            {/* Come Programmazioni/Alimentazione: Tendina figlia
                diretta della card e sempre montata, cosi durata,
                morph pillola-riquadro e anello si muovono insieme;
                contenuto argento dentro la tendina. I nuovi
                messaggi restano fuori e visibili a chat chiusa
                (sole bolle); campo e Invia stanno dentro la
                tendina, quindi esistono solo a chat aperta (in
                chiusura si ritirano con l'animazione, poi la
                tendina smonta e rende inerte il contenuto).
                Lettura, archiviazione e numerino invariati. */}
            {!chatAperta && nuoviCoach.length > 0 && (
              <div className="contenuto-home-interno">
                <div style={{ display: 'flex', flexDirection: 'column', gap: 6 }}>
                  {nuoviCoach.map((m) => (
                    <BollaChat key={m.id} proprio={false} testo={m.testo} data={m.created_at} />
                  ))}
                </div>
              </div>
            )}
            <Tendina aperto={chatAperta} onChiusuraCompleta={() => chiusuraTendinaHomeCompleta('chat')}>
              <div className="contenuto-home-interno">
                {thread.length === 0 && <StatoVuotoChat />}
                {thread.length > 0 && (
                  <div ref={threadRef} className="thread-chat" style={{ display: 'flex', flexDirection: 'column', gap: 5, maxHeight: 260, overflowY: 'auto', padding: 8 }}>
                    {thread.map((msg) => (
                      <BollaChat key={msg.id} proprio={modalitaCoach ? msg.lato === 'coach' : msg.lato === 'cliente'} testo={msg.testo} data={msg.data} />
                    ))}
                  </div>
                )}
                <CampoInvioChat valore={feedback} onChange={setFeedback} onInvia={inviaFeedback} invioInCorso={invioFeedbackInCorso} style={{ marginTop: 8 }} />
              </div>
            </Tendina>
          </div>
        </div>
        <div className="contatti-propri" style={{ marginTop: 18 }}><Contatti chiaro centro /></div>
      </div>
    </div>
  );
}
