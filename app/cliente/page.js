'use client';

import { useEffect, useRef, useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { supabase } from '../../lib/supabase';
import { sessioneCorrente, esci } from '../../lib/auth';
import { salvaCache, leggiCache, accoda } from '../../lib/offline';
import Contatti from '../../components/Contatti';
import FiligranaLogo from '../../components/FiligranaLogo';
import PulsanteRefresh from '../../components/PulsanteRefresh';
import Tendina from '../../components/Tendina';
import CampanellaNotifiche from '../../components/CampanellaNotifiche';
import TestoMessaggioChat from '../../components/TestoMessaggioChat';
import ContatoreMessaggioChat from '../../components/ContatoreMessaggioChat';
import AlimentazioneUnica, { CardAlimentazioneHome } from '../../components/AlimentazioneUnica';
import { ERRORE_MESSAGGIO_CHAT_TROPPO_LUNGO, messaggioChatTroppoLungo } from '../../lib/limite-messaggio-chat';
import { fetchAutenticata } from '../../lib/sessione-api';
import { avvisaCoach } from '../../lib/notifica-coach-client';
import { caricaTutteLeRighe } from '../../lib/paginazione-supabase';
import { impostaNumerino } from '../../lib/numerino-client';

import { formattaData, ordinaSchedePerDataProgrammazione } from '../../lib/scheda';
import { oraValida } from '../../lib/date-orari';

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
        style={{ height: 180, overflowY: 'auto', scrollSnapType: 'y mandatory', scrollbarWidth: 'none', border: '1px solid #d8c9c9', borderRadius: 8, background: 'transparent', textAlign: 'center', WebkitOverflowScrolling: 'touch', overscrollBehavior: 'contain', touchAction: 'pan-y' }}
      >
        <div style={{ height: 72 }} />
        {opzioni.map((o) => (
          <div key={o} style={{ height: ALTEZZA, lineHeight: `${ALTEZZA}px`, scrollSnapAlign: 'center', fontSize: String(o) === String(valore) ? 20 : 17, fontWeight: String(o) === String(valore) ? 800 : 400, color: String(o) === String(valore) ? '#4d0000' : '#999' }}>{o}</div>
        ))}
        <div style={{ height: 72 }} />
      </div>
    </div>
  );
}

// Grafico dell'andamento del peso (SVG): punti ordinati per data crescente.
function GraficoPeso({ punti }) {
  const W = 320, H = 160, PL = 36, PR = 10, PT = 12, PB = 24;
  const valori = punti.map((p) => p.peso);
  let min = Math.min(...valori);
  let max = Math.max(...valori);
  if (min === max) { min -= 1; max += 1; }
  const pad = (max - min) * 0.15;
  min -= pad;
  max += pad;
  const x = (i) => PL + (i * (W - PL - PR)) / Math.max(punti.length - 1, 1);
  const y = (v) => PT + (1 - (v - min) / (max - min)) * (H - PT - PB);
  const linea = punti.map((p, i) => `${x(i).toFixed(1)},${y(p.peso).toFixed(1)}`).join(' ');
  const fmtNum = (v) => v.toLocaleString('it-IT', { maximumFractionDigits: 1 });
  const fmtData = (d) => { const dt = new Date(d); return `${String(dt.getDate()).padStart(2, '0')}-${String(dt.getMonth() + 1).padStart(2, '0')}`; };
  const mid = (min + max) / 2;
  return (
    <svg viewBox={`0 0 ${W} ${H}`} style={{ width: '100%' }} role="img" aria-label="Grafico andamento peso">
      {[max, mid, min].map((v) => (
        <g key={v}>
          <line x1={PL} y1={y(v)} x2={W - PR} y2={y(v)} stroke="#eee" strokeWidth="1" />
          <text x={4} y={y(v) + 3} fontSize="9" fill="#666">{fmtNum(v)}</text>
        </g>
      ))}
      <polyline points={linea} fill="none" stroke="#4d0000" strokeWidth="2.5" strokeLinejoin="round" strokeLinecap="round" />
      {punti.map((p, i) => <circle key={i} cx={x(i)} cy={y(p.peso)} r="3.5" fill="#4d0000" />)}
      <text x={x(0)} y={H - 8} fontSize="9" fill="#666" textAnchor="middle">{fmtData(punti[0].data)}</text>
      {punti.length >= 5 && <text x={x(Math.floor((punti.length - 1) / 2))} y={H - 8} fontSize="9" fill="#666" textAnchor="middle">{fmtData(punti[Math.floor((punti.length - 1) / 2)].data)}</text>}
      <text x={x(punti.length - 1)} y={H - 8} fontSize="9" fill="#666" textAnchor="middle">{fmtData(punti[punti.length - 1].data)}</text>
    </svg>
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
  const [messaggio, setMessaggio] = useState('');
  const [userId, setUserId] = useState(null);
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
    if (['peso', 'generatore', 'calcolatrice', 'consigli'].includes(nome)) url.searchParams.set('vista', nome);
    else url.searchParams.delete('vista');
    window.history.replaceState(null, '', url);
  };
  useEffect(() => {
    const vistaUrl = new URLSearchParams(window.location.search).get('vista');
    if (['peso', 'generatore', 'calcolatrice', 'consigli'].includes(vistaUrl)) setVista(vistaUrl);
  }, []);
  const [progAperto, setProgAperto] = useState(false);
  const [chatAperta, setChatAperta] = useState(false);
  const [nuoviVisti, setNuoviVisti] = useState([]);
  const threadRef = useRef(null);
  const invioPesoRef = useRef(false);
  const invioFeedbackRef = useRef(false);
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
      }, { userId, riprovaServer: true });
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
      if (!user || !profile || profile.ruolo !== 'cliente' || profile.stato !== 'approved') {
        router.replace('/login');
        return;
      }
      setUserId(user.id);
      setRichiediNotifiche(profile.richiedi_notifiche === true);
      let s; let k; let m;
      try {
        // Pagine complete oltre 1000 righe: senza, i messaggi più
        // recenti (e le loro anteprime non lette) sparivano in silenzio.
        [s, k, m] = await Promise.all([
          caricaTutteLeRighe(() => supabase.from('schede').select('*').eq('cliente_id', user.id).order('updated_at', { ascending: false }).order('id', { ascending: false })),
          caricaTutteLeRighe(() => supabase.from('checks').select('*').eq('cliente_id', user.id).order('created_at', { ascending: false }).order('id', { ascending: false })),
          caricaTutteLeRighe(() => supabase.from('messaggi').select('*').eq('cliente_id', user.id).order('created_at', { ascending: true }).order('id', { ascending: true })),
        ]);
      } catch { s = k = m = { data: null, error: true }; }
      if (!s.error && !k.error && !m.error) {
        salvaCache(`cliente:${user.id}`, { schede: s.data || [], checks: k.data || [], messaggi: m.data || [] });
      } else {
        const cache = leggiCache(`cliente:${user.id}`) || { schede: [], checks: [], messaggi: [] };
        s = { data: cache.schede }; k = { data: cache.checks }; m = { data: cache.messaggi };
      }
      const messaggiCaricati = m.data || [];
      const visti = leggiVistiDispositivo(user.id, messaggiCaricati);
      const vistiSet = new Set(visti);
      const messaggiConLetti = messaggiCaricati.map((msg) => (
        msg.autore === 'coach' && vistiSet.has(msg.id) ? { ...msg, letto: true } : msg
      ));
      setNuoviVisti(visti);
      salvaVistiDispositivo(user.id, visti);
      // Se sul dispositivo risultavano già letti ma sul server no (vecchio
      // bug o lettura offline), riallinea il server senza bloccare la home.
      const daSincronizzare = messaggiCaricati
        .filter((msg) => msg.autore === 'coach' && !msg.letto && vistiSet.has(msg.id))
        .map((msg) => msg.id);
      if (daSincronizzare.length > 0) {
        segnaLettiServer(daSincronizzare).then((ok) => {
          if (!ok) accoda({ tipo: 'messaggi-letti', clienteId: user.id, ids: daSincronizzare });
        });
      }
      if (!s.error && !k.error && !m.error) {
        salvaCache(`cliente:${user.id}`, { schede: s.data || [], checks: k.data || [], messaggi: messaggiConLetti });
      }
      setSchedeTutte(s.data || []);
      setChecks(k.data || []);
      setMessaggi(messaggiConLetti);
      setCaricamento(false);
    });
  }, [router]);

  // Numerino cliente: messaggi coach non letti sull'icona app.
  useEffect(() => {
    if (!userId) return;
    impostaNumerino(messaggi.filter((m) => m.autore === 'coach' && !m.letto && !nuoviVisti.includes(m.id)).length);
  }, [userId, messaggi, nuoviVisti]);

  // Appena la tendina chat è aperta, i messaggi coach visibili sono letti:
  // aggiorna subito anteprima/cache/dispositivo e poi il server. Se la
  // rete manca o la rotta fallisce, la sincronizzazione resta in coda.
  useEffect(() => {
    if (!chatAperta || !userId) return;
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
  }, [chatAperta, userId, messaggi, nuoviVisti]);

  const ricaricaChecks = async () => {
    const { data } = await caricaTutteLeRighe(() => supabase.from('checks').select('*').eq('cliente_id', userId).order('created_at', { ascending: false }).order('id', { ascending: false }));
    if (data) setChecks(data);
  };

  const inviaPeso = async () => {
    if (invioPesoRef.current) return;
    invioPesoRef.current = true;
    try {
    const peso = parseFloat(`${pesoKg || '70'}.${pesoGr}`);
    if (!idPesoRef.current || idPesoRef.current.peso !== peso) {
      idPesoRef.current = { peso, id: crypto.randomUUID ? crypto.randomUUID() : `${Date.now()}` };
    }
    const idPeso = idPesoRef.current.id;
    if (!navigator.onLine) {
      const id = idPeso;
      accoda({ id, tipo: 'check', clienteId: userId, peso });
      idPesoRef.current = null;
      const nuovi = [{ id, cliente_id: userId, peso, note: null, created_at: new Date().toISOString() }, ...checks];
      setChecks(nuovi);
      const cache = leggiCache(`cliente:${userId}`); if (cache) salvaCache(`cliente:${userId}`, { ...cache, checks: nuovi });
      setMessaggio('Offline: peso salvato sul telefono, verrà inviato al ritorno della rete.');
      setPesoKg(''); setPesoGr('0');
      return;
    }
    const { error } = await supabase.from('checks').insert({ id: idPeso, cliente_id: userId, peso, note: null });
    if (error && !/duplicate|already exists/i.test(error.message || '')) setMessaggio(`Errore: ${error.message}`);
    else {
      // Banner al coach: se la consegna fallisce per un errore
      // transitorio va in coda offline e riprova da sola; il peso
      // resta comunque salvato e il messaggio qui non cambia.
      if (!(await avvisaCoach({ tipo: 'peso', riferimentoId: idPeso }, userId))) {
        accoda({ tipo: 'notifica-coach', clienteId: userId, tipoEvento: 'peso', riferimentoId: idPeso });
      }
      idPesoRef.current = null;
      setMessaggio('Peso inviato al coach.');
      setPesoKg('');
      setPesoGr('0');
      ricaricaChecks();
    }
    } finally {
      invioPesoRef.current = false;
    }
  };

  const ricaricaChat = async () => {
    const { data, error } = await caricaTutteLeRighe(() => supabase.from('messaggi').select('*').eq('cliente_id', userId).order('created_at', { ascending: true }).order('id', { ascending: true }));
    if (error || !data) return;
    const visti = leggiVistiDispositivo(userId, data);
    const vistiSet = new Set(visti);
    const aggiornati = data.map((msg) => (
      msg.autore === 'coach' && vistiSet.has(msg.id) ? { ...msg, letto: true } : msg
    ));
    setNuoviVisti(visti);
    salvaVistiDispositivo(userId, visti);
    setMessaggi(aggiornati);
    const cache = leggiCache(`cliente:${userId}`);
    if (cache) salvaCache(`cliente:${userId}`, { ...cache, messaggi: aggiornati });
  };

  const inviaFeedback = async () => {
    if (!feedback.trim() || invioFeedbackRef.current) return;
    if (messaggioChatTroppoLungo(feedback)) {
      setMessaggio(ERRORE_MESSAGGIO_CHAT_TROPPO_LUNGO);
      return;
    }
    invioFeedbackRef.current = true;
    try {
    const testoFeedback = feedback.trim();
    if (!idFeedbackRef.current || idFeedbackRef.current.testo !== testoFeedback) {
      idFeedbackRef.current = { testo: testoFeedback, id: crypto.randomUUID ? crypto.randomUUID() : `${Date.now()}` };
    }
    const idFeedback = idFeedbackRef.current.id;
    if (!navigator.onLine) {
      const id = idFeedback;
      accoda({ id, tipo: 'messaggio', clienteId: userId, autore: 'cliente', testo: testoFeedback });
      idFeedbackRef.current = null;
      const nuovi = [...messaggi, { id, cliente_id: userId, autore: 'cliente', testo: testoFeedback, created_at: new Date().toISOString() }];
      setMessaggi(nuovi);
      const cache = leggiCache(`cliente:${userId}`); if (cache) salvaCache(`cliente:${userId}`, { ...cache, messaggi: nuovi });
      setMessaggio('Offline: messaggio salvato sul telefono, verrà inviato al ritorno della rete.');
      setFeedback(''); setChatAperta(true);
      return;
    }
    const { error } = await supabase.from('messaggi').insert({ id: idFeedback, cliente_id: userId, autore: 'cliente', testo: testoFeedback });
    if (error && !/duplicate|already exists/i.test(error.message || '')) setMessaggio(`Errore: ${error.message}`);
    else {
      if (!(await avvisaCoach({ tipo: 'messaggio', riferimentoId: idFeedback }, userId))) {
        accoda({ tipo: 'notifica-coach', clienteId: userId, tipoEvento: 'messaggio', riferimentoId: idFeedback });
      }
      idFeedbackRef.current = null;
      setMessaggio('Messaggio inviato al coach.');
      setFeedback('');
      setChatAperta(true);
      ricaricaChat();
    }
      } finally {
      invioFeedbackRef.current = false;
    }
  };

  if (caricamento) return <p>Caricamento…</p>;

  const schedeOrdinate = ordinaSchedePerDataProgrammazione(schede);
  const primaScheda = schedeOrdinate[0];
  const nomeGrezzo = primaScheda?.dati?.clienteNome || '';
  const nomeCliente = nomeGrezzo.includes('@') ? '' : nomeGrezzo.split(' ')[0];
  const prossimo = primaScheda?.dati?.prossimoCheck;
  const domande = checks.filter((k) => k.note);
  // Chat: vecchi feedback (check con nota + eventuale risposta) e nuovi
  // messaggi, in ordine di tempo, senza divisione per check.
  const thread = [
    ...checks.filter((k) => k.note).map((k) => ({ id: `c-${k.id}`, lato: 'cliente', testo: k.note, data: k.created_at })),
    ...checks.filter((k) => k.note && k.risposta).map((k) => ({ id: `r-${k.id}`, lato: 'coach', testo: k.risposta, data: k.risposta_at || k.created_at })),
    ...messaggi.map((m) => ({ id: `m-${m.id}`, lato: m.autore, testo: m.testo, data: m.created_at })),
  ].sort((a, b) => new Date(a.data) - new Date(b.data));
  const nuoviCoach = messaggi.filter((m) => m.autore === 'coach' && !m.letto && !nuoviVisti.includes(m.id));
  const pesi = checks.filter((k) => k.peso != null).slice().sort((a, b) => new Date(a.created_at) - new Date(b.created_at)).map((k) => ({ data: k.created_at, peso: Number(k.peso) }));

  // Alimentazione unica fuori dalle programmazioni: Generatore,
  // Calcolatrice e Consigli e Database una sola volta in HOME,
  // target macro secondo programmazione/data, diario/giornate/
  // alimenti unici.
  if (vista === 'generatore' || vista === 'calcolatrice' || vista === 'consigli') {
    return (
      <AlimentazioneUnica
        sezione={vista}
        userId={userId}
        schede={schedeTutte}
        onChiudi={() => apriVista('menu')}
        onSchedeAggiornate={setSchedeTutte}
      />
    );
  }

  // Pagina Andamento peso (pagina nuova a tutto schermo).
  if (vista === 'peso') {
    const attuale = pesi.length ? pesi[pesi.length - 1].peso : null;
    const variazione = pesi.length >= 2 ? attuale - pesi[pesi.length - 2].peso : null;
    const fmtVar = (v) => `${v > 0 ? '+' : ''}${v.toLocaleString('it-IT', { maximumFractionDigits: 1 })}`;
    return (
      <div style={{ position: 'fixed', inset: 0, zIndex: 100, overflowY: 'auto', background: 'linear-gradient(90deg,#bebebe 0%,#fff 22%,#fff 78%,#bebebe 100%)', backgroundColor: '#fff' }}>
        <FiligranaLogo />
        <div style={{ background: 'radial-gradient(ellipse at 50% 30%, #6b0f0f 0%, #4d0000 55%, #330000 100%)', backgroundColor: '#4d0000', padding: '10px 12px', display: 'flex', justifyContent: 'space-between', alignItems: 'center', position: 'sticky', top: 0, zIndex: 5 }}>
          <button type="button" onClick={() => apriVista('menu')} style={{ background: 'none', border: 'none', color: '#fff', fontWeight: 700, fontSize: 14, cursor: 'pointer', padding: 0 }}>‹ Indietro</button>
          <PulsanteRefresh style={{ background: 'none', border: 'none', color: '#fff', fontWeight: 700, fontSize: 16, cursor: 'pointer', padding: 0 }} />
        </div>
        <div style={{ maxWidth: 400, margin: '0 auto', padding: '12px 12px 24px', position: 'relative', zIndex: 1 }}>
          {nomeGrezzo && !nomeGrezzo.includes('@') && <div style={{ fontSize: 19, fontWeight: 800, color: '#4d0000', marginBottom: 2 }}>{nomeGrezzo}</div>}
          <div style={{ fontSize: 17, fontWeight: 800, color: '#4d0000', margin: '6px 0 10px' }}>Andamento peso</div>
          {messaggio && <div className="ok">{messaggio}</div>}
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
            <button type="button" onClick={inviaPeso} style={{ display: 'flex', margin: '0 auto', alignItems: 'center', gap: 8, background: 'radial-gradient(ellipse at 50% 30%, #6b0f0f 0%, #4d0000 55%, #330000 100%)', color: '#fff', border: 'none', borderRadius: 6, padding: '10px 22px', fontWeight: 700, fontSize: 14, cursor: 'pointer' }}>Invia peso <Spunta /></button>
          </div>
          {pesi.length === 0 && <p className="etichetta">Nessun peso registrato ancora. Invia il primo peso qui sopra.</p>}
          {pesi.length >= 2 && (
            <>
              <GraficoPeso punti={pesi} />
              <div style={{ fontSize: 13 }}>Peso attuale: <strong>{attuale.toLocaleString('it-IT')} kg</strong> · Variazione ultimo peso: <strong>{fmtVar(variazione)} kg</strong></div>
            </>
          )}
          {pesi.length === 1 && <div style={{ fontSize: 13 }}>Peso attuale: <strong>{attuale.toLocaleString('it-IT')} kg</strong></div>}
          {pesi.length > 0 && (
            <div className="card" style={{ padding: 8, marginTop: 10, background: 'rgba(255,255,255,.55)' }}>
              <h2 style={{ fontSize: 12, margin: '0 0 4px' }}>Storico</h2>
              {pesi.slice().reverse().map((p, i) => (
                <div key={i} style={{ fontSize: 12, marginBottom: 3 }}>{new Date(p.data).toLocaleDateString('it-IT')} — <strong>{p.peso.toLocaleString('it-IT')} kg</strong></div>
              ))}
            </div>
          )}
        </div>
      </div>
    );
  }

  // Menu principale: pagina bordeaux con logo grande e tre sezioni.
  return (
    <div className="home-trasparente" style={{ position: 'fixed', inset: 0, zIndex: 100, overflowY: 'auto', background: 'radial-gradient(ellipse at 50% 30%, #6b0f0f 0%, #4d0000 55%, #330000 100%)', backgroundColor: '#4d0000', padding: '18px 14px 24px' }}>
      <div style={{ maxWidth: 400, margin: '0 auto' }}>
        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
          <a href="/info" style={{ background: 'transparent', border: '1px solid rgba(255,255,255,.5)', color: '#fff', borderRadius: 6, height: 26, padding: '0 14px', fontSize: 12, fontWeight: 700, textDecoration: 'none', display: 'inline-flex', alignItems: 'center', justifyContent: 'center', boxSizing: 'border-box' }}>INFO</a>
          <div style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
          <PulsanteRefresh dimensioneIcona={18} style={{ background: 'none', border: '1px solid rgba(255,255,255,.5)', color: '#fff', borderRadius: 6, height: 26, padding: '0 8px', fontSize: 11, cursor: 'pointer', display: 'inline-flex', alignItems: 'center', justifyContent: 'center', boxSizing: 'border-box' }} />
          <CampanellaNotifiche richiediIniziale={richiediNotifiche} userId={userId} />
          <button type="button" onClick={esci} style={{ background: 'none', border: '1px solid rgba(255,255,255,.5)', color: '#fff', borderRadius: 6, height: 26, padding: '0 10px', fontSize: 11, cursor: 'pointer', display: 'inline-flex', alignItems: 'center', justifyContent: 'center', boxSizing: 'border-box' }}>Esci</button>
          </div>
        </div>
        <div style={{ textAlign: 'center', marginTop: 8 }}>
          <img src="/logo-black.png" alt="Natural Bodybuilding & Fitness" style={{ width: 170, maxWidth: '65%', height: 'auto', display: 'block', margin: '0 auto 8px' }} />
          <div className="testo-sfumato-home testo-sfumato-home-centrato" style={{ fontWeight: 800, letterSpacing: '2px', fontSize: 15, marginTop: 2 }}>VINCENZO CECORA</div>
          <div className="testo-sfumato-home testo-sfumato-home-centrato" style={{ fontWeight: 700, letterSpacing: '2.5px', fontSize: 11, marginTop: 2, whiteSpace: 'nowrap' }}>NATURAL BODYBUILDING &amp; FITNESS</div>
        </div>
        <div className="testo-sfumato-home testo-sfumato-home-centrato" style={{ textAlign: 'center', fontSize: 21, fontWeight: 800, margin: '18px auto 2px' }}>Ciao{nomeCliente ? `, ${nomeCliente}` : '!'}</div>
        <div className="testo-sfumato-home testo-sfumato-home-centrato" style={{ textAlign: 'center', fontSize: 13 }}>
          {formattaData(prossimo?.data) ? `Prossimo check: ${formattaData(prossimo.data)}${oraValida(prossimo.ora) ? ` ore ${prossimo.ora}` : ''}` : (primaScheda ? '' : 'Nessuna scheda ancora')}
        </div>
        {messaggio && <div style={{ background: 'rgba(255,255,255,.15)', color: '#fff', borderRadius: 6, padding: '8px 10px', fontSize: 12, marginTop: 12 }}>{messaggio}</div>}
        <div style={{ display: 'flex', flexDirection: 'column', gap: 10, marginTop: 16 }}>
          <div className="riquadro-home" style={{ background: 'transparent', borderRadius: 10, overflow: 'hidden' }}>
            <button type="button" onClick={() => setProgAperto(!progAperto)} style={{ background: 'none', border: 'none', padding: 14, textAlign: 'left', cursor: 'pointer', width: '100%' }}>
              <span className="testo-sfumato-home-sinistra-destra" style={{ fontSize: 16, fontWeight: 700 }}>{progAperto ? '▾' : '▸'} Programmazioni</span><span aria-hidden="true" style={{ float: 'right', fontSize: 34, lineHeight: 1, filter: 'drop-shadow(2px 3px 2px rgba(0,0,0,.45))' }}><svg aria-hidden="true" width="40" height="40" viewBox="0 0 64 64" style={{ filter: 'drop-shadow(2px 3px 2px rgba(0,0,0,.45))' }}><path d="M16 6h24l10 10v42H16z" fill="#fff" stroke="#b4b4b4" strokeWidth="3" strokeLinejoin="round"/><path d="M40 6v10h10" fill="#e6e6e6" stroke="#b4b4b4" strokeWidth="3" strokeLinejoin="round"/><line x1="24" y1="28" x2="42" y2="28" stroke="#4d0000" strokeWidth="3" strokeLinecap="round"/><line x1="24" y1="38" x2="42" y2="38" stroke="#4d0000" strokeWidth="3" strokeLinecap="round"/><line x1="24" y1="48" x2="36" y2="48" stroke="#4d0000" strokeWidth="3" strokeLinecap="round"/></svg></span>
              <div className="didascalia-programmazioni" style={{ fontSize: 12, marginTop: 2 }}>Tutte le schede, in ordine di data</div>
            </button>
            <Tendina aperto={progAperto}>
              <div style={{ borderTop: '1px solid #eee', padding: '10px 14px 14px' }}>
                {schedeOrdinate.length === 0 && <span className="nessuna-scheda-nera">Nessuna scheda ancora: il coach la preparerà per te.</span>}
                {schedeOrdinate.map((s) => (
                  <div key={s.id} style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 8, marginBottom: schedeOrdinate.length > 1 ? 8 : 0 }}>
                    <span style={{ fontSize: 13, fontWeight: 700, color: '#1a1a1a' }}>Programma {formattaData(s.dati?.dataScheda)}</span>
                    <Link href={`/cliente/scheda/${s.id}`} data-bounce="1" aria-label="Apri la scheda" style={{ display: 'inline-flex', alignItems: 'center', gap: 6, background: 'radial-gradient(ellipse at 50% 30%, #6b0f0f 0%, #4d0000 55%, #330000 100%)', color: '#fff', borderRadius: 6, padding: '6px 12px', fontWeight: 700, fontSize: 12, textDecoration: 'none', whiteSpace: 'nowrap' }}><svg aria-hidden="true" width="18" height="14" viewBox="0 0 24 18" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinejoin="round"><path d="M2 4.5A1.5 1.5 0 0 1 3.5 3h5l2 2.5H20.5A1.5 1.5 0 0 1 22 7v7.5a1.5 1.5 0 0 1-1.5 1.5h-17A1.5 1.5 0 0 1 2 14.5v-10Z" /></svg>Apri</Link>
                  </div>
                ))}
              </div>
            </Tendina>
          </div>
          <CardAlimentazioneHome schede={schedeTutte} onApri={apriVista} />
          <button className="riquadro-home" type="button" onClick={() => apriVista('peso')} style={{ background: 'transparent', border: 'none', borderRadius: 10, padding: 14, textAlign: 'left', cursor: 'pointer' }}>
            <div style={{ fontSize: 16, fontWeight: 700, color: '#4d0000' }}>Andamento peso<span aria-hidden="true" style={{ float: 'right', fontSize: 34, lineHeight: 1, filter: 'drop-shadow(2px 3px 2px rgba(0,0,0,.45))' }}><svg aria-hidden="true" width="40" height="40" viewBox="0 0 64 64" style={{ filter: 'drop-shadow(2px 3px 2px rgba(0,0,0,.45))' }}><rect x="8" y="10" width="48" height="44" rx="10" fill="#d9d9d9" stroke="#4d0000" strokeWidth="3"/><path d="M18 34a14 14 0 0 1 28 0" fill="#f2f2f2" stroke="#4d0000" strokeWidth="3"/><line x1="32" y1="34" x2="42" y2="22" stroke="#c00000" strokeWidth="4" strokeLinecap="round"/><circle cx="32" cy="34" r="4" fill="#4d0000"/></svg></span></div>
            <div style={{ fontSize: 12, color: '#555', marginTop: 2 }}>Storico dei pesi e grafico dell'andamento</div>
          </button>
          <div className="riquadro-home" style={{ background: 'transparent', borderRadius: 10, padding: 14 }}>
            <button type="button" onClick={() => setChatAperta(!chatAperta)} style={{ background: 'none', border: 'none', padding: 0, cursor: 'pointer', display: 'block', textAlign: 'left', width: '100%' }}>
              <div style={{ fontSize: 16, fontWeight: 700, color: '#4d0000' }}>{chatAperta ? '▾' : '▸'} Chat<span aria-hidden="true" style={{ float: 'right', fontSize: 34, lineHeight: 1, filter: 'drop-shadow(2px 3px 2px rgba(0,0,0,.45))' }}><svg aria-hidden="true" width="42" height="42" viewBox="0 0 64 64" style={{ filter: 'drop-shadow(2px 3px 2px rgba(0,0,0,.45))' }}><rect x="8" y="12" width="48" height="34" rx="12" fill="#fff" stroke="#b4b4b4" strokeWidth="3"/><path d="M22 46 L22 58 L36 46" fill="#fff" stroke="#b4b4b4" strokeWidth="3" strokeLinejoin="round"/><circle cx="22" cy="29" r="4" fill="#4d0000"/><circle cx="32" cy="29" r="4" fill="#4d0000"/><circle cx="42" cy="29" r="4" fill="#4d0000"/></svg></span></div><div style={{ fontSize: 12, color: '#555', marginTop: 2 }}>Chat, promemoria e avvisi</div>
            </button>
            {!chatAperta && nuoviCoach.length > 0 && (
              <div style={{ display: 'flex', flexDirection: 'column', gap: 6, marginTop: 8 }}>
                {nuoviCoach.map((m) => (
                  <div key={m.id} className="anteprima-messaggio-coach" style={{ alignSelf: 'flex-start', maxWidth: '85%', background: 'linear-gradient(90deg,#bebebe 0%,#fff 22%,#fff 78%,#bebebe 100%)', border: '2px solid #4d0000', color: '#000', borderRadius: 10, padding: '7px 10px', fontSize: 13 }}>
                    <div><TestoMessaggioChat testo={m.testo} /></div>
                    <div style={{ fontSize: 10, color: '#000', marginTop: 2, textAlign: 'right' }}>{new Date(m.created_at).toLocaleString('it-IT', { day: '2-digit', month: '2-digit', hour: '2-digit', minute: '2-digit' })}</div>
                  </div>
                ))}
              </div>
            )}
            <Tendina aperto={chatAperta}>
              <div style={{ marginTop: 8 }}>
                {thread.length === 0 && <div style={{ fontSize: 12, color: '#666' }}>Nessun messaggio ancora. Scrivi qui sotto.</div>}
                {thread.length > 0 && (
                  <div ref={threadRef} style={{ display: 'flex', flexDirection: 'column', gap: 6, maxHeight: 260, overflowY: 'auto', border: '2px solid #b4b4b4', borderRadius: 14, padding: 8 }}>
                    {thread.map((msg) => (
                      <div key={msg.id} style={{ alignSelf: msg.lato === 'cliente' ? 'flex-end' : 'flex-start', maxWidth: '85%', background: msg.lato === 'cliente' ? 'radial-gradient(ellipse at 50% 30%, #6b0f0f 0%, #4d0000 55%, #330000 100%)' : '#fff', border: msg.lato === 'cliente' ? 'none' : '2px solid #4d0000', color: msg.lato === 'cliente' ? '#fff' : '#000', borderRadius: 10, padding: '7px 10px', fontSize: 13 }}>
                        <div><TestoMessaggioChat testo={msg.testo} /></div>
                        <div style={{ fontSize: 10, opacity: 0.7, marginTop: 2, textAlign: 'right' }}>{new Date(msg.data).toLocaleString('it-IT', { day: '2-digit', month: '2-digit', hour: '2-digit', minute: '2-digit' })}</div>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            </Tendina>
            <div style={{ display: 'flex', gap: 6, alignItems: 'flex-start', marginTop: 8 }}>
              <div style={{ flex: 1 }}>
                <textarea rows={2} value={feedback} onChange={(e) => setFeedback(e.target.value)} placeholder="Scrivi qui feedback o domanda..." className="no-zoom" style={{ width: '100%', boxSizing: 'border-box', padding: '3px 6px', fontSize: 13, minHeight: 31, background: 'rgba(40,0,0,.58)', color: '#fff' }} />
                <ContatoreMessaggioChat testo={feedback} />
              </div>
              <button type="button" data-bounce="1" onClick={inviaFeedback} disabled={messaggioChatTroppoLungo(feedback)} aria-label="Invia feedback o domanda" style={{ width: 30, height: 30, minWidth: 30, minHeight: 30, background: 'radial-gradient(ellipse at 50% 30%, #6b0f0f 0%, #4d0000 55%, #330000 100%)', border: 'none', borderRadius: 5, display: 'flex', alignItems: 'center', justifyContent: 'center', padding: 0, cursor: messaggioChatTroppoLungo(feedback) ? 'not-allowed' : 'pointer', opacity: messaggioChatTroppoLungo(feedback) ? 0.45 : 1 }}><Spunta /></button>
            </div>
          </div>
        </div>
        <div style={{ marginTop: 18 }}><Contatti chiaro centro /></div>
      </div>
    </div>
  );
}
