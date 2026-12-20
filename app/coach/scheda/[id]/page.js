'use client';

import { useEffect, useRef, useState } from 'react';
import { useParams, useRouter } from 'next/navigation';
import { supabase } from '../../../../lib/supabase';
import { sessioneCorrente } from '../../../../lib/auth';
import { salvaCache, leggiCache, accoda } from '../../../../lib/offline';
import { nuovaSchedaVuota, pulisciScheda, formattaData } from '../../../../lib/scheda';
import { fetchAutenticata } from '../../../../lib/sessione-api';
import { TESTO_NUOVA_PROGRAMMAZIONE } from '../../../../lib/messaggio-nuova-programmazione';
import { notaCoachDaNotificare } from '../../../../lib/notifica-nota-coach';
import {
  accodaNotaCoach,
  inviaNotificaNotaCoach,
  leggiNoteCoachPendenti,
  rimuoviNotaCoachPendente,
} from '../../../../lib/notifica-nota-coach-client';
import SchedaEditor from '../../../../components/SchedaEditor';
import SchedaView from '../../../../components/SchedaView';
import TestoMessaggioChat from '../../../../components/TestoMessaggioChat';

export default function EditorScheda() {
  const params = useParams();
  const router = useRouter();
  const [dati, setDati] = useState(null);
  const [salvataggio, setSalvataggio] = useState('');
  const [errore, setErrore] = useState('');
  const [modificato, setModificato] = useState(false);
  const [anteprimaClienteVisibile, setAnteprimaClienteVisibile] = useState(false);
  // Pop-up del tasto Invia: conferma prima, esito dopo. La chiave di
  // idempotenza resta uguale nelle riprove dello stesso invio, così un
  // timeout non duplica messaggio e notifica.
  const [popUpInvia, setPopUpInvia] = useState(null);
  // Cronologia delle versioni precedenti della scheda (solo in memoria,
  // si azzera uscendo dall'editor): il tasto ↩ Annulla operazione
  // riporta la scheda alla versione precedente, ad esempio dopo aver
  // cancellato una riga, un esercizio o una sezione per sbaglio.
  // Lo snapshot viene preso al massimo una volta ogni 2 secondi, così
  // digitare non crea un passo per ogni lettera ma una riga cancellata
  // torna sempre indietro.
  const [storia, setStoria] = useState([]);
  const ultimoPushRef = useRef(0);

  // Copia/incolla del programma di allenamento (solo sezione 6): la copia
  // resta salvata su questo dispositivo, così si apre la scheda di un
  // altro cliente e la si incolla lì. I due tasti stanno a fondo pagina.
  const CHIAVE_COPIA = 'app-clienti-coaching-programma-copiato';
  const [programmiCopiati, setProgrammiCopiati] = useState(null);
  useEffect(() => {
    try {
      const raw = window.localStorage.getItem(CHIAVE_COPIA);
      if (raw) setProgrammiCopiati(JSON.parse(raw));
    } catch { /* clipboard illeggibile: si ignora */ }
  }, []);
  const copiaProgrammi = () => {
    const copia = { programmi: JSON.parse(JSON.stringify((datiRef.current || {}).programmi || [])) };
    try { window.localStorage.setItem(CHIAVE_COPIA, JSON.stringify(copia)); } catch { /* spazio non disponibile */ }
    setProgrammiCopiati(copia);
  };
  const incollaProgrammi = () => {
    if (!programmiCopiati) return;
    const programmi = JSON.parse(JSON.stringify(programmiCopiati.programmi || []));
    // Passa da cambiaDati così l'incolla si può annullare con ↩.
    cambiaDati({ ...(datiRef.current || {}), programmi });
  };
  // Dati più recenti, sempre aggiornati: salva() deve leggere da qui,
  // mai da una closure di un timer creato con dati vecchi.
  const datiRef = useRef(null);
  const baseUpdatedAtRef = useRef(null);
  const userIdRef = useRef(null);
  const clienteIdRef = useRef(null);
  const salvataggioInCorsoRef = useRef(null);
  const chiaveInviaRef = useRef(null);
  const invioProgrammazioneInCorsoRef = useRef(false);
  const schedaCreataIlRef = useRef(null);
  const processoNoteCoachRef = useRef(null);
  const noteCoachInizialiProcessateRef = useRef(false);
  useEffect(() => { datiRef.current = dati; }, [dati]);

  useEffect(() => {
    sessioneCorrente().then(async ({ user, profile }) => {
      if (!profile || profile.ruolo !== 'coach') { router.replace('/login'); return; }
      userIdRef.current = user?.id || null;
      let data = null;
      try {
        const r = await supabase.from('schede').select('*').eq('id', params.id).maybeSingle();
        if (!r.error) data = r.data;
      } catch { /* offline: snapshot */ }
      if (data) {
        const cache = leggiCache(`coach:${user.id}`) || {};
        const schede = (cache.schede || []).filter((x) => String(x.id) !== String(data.id));
        salvaCache(`coach:${user.id}`, { ...cache, schede: [data, ...schede] });
      } else {
        data = (leggiCache(`coach:${user.id}`)?.schede || []).find((x) => String(x.id) === String(params.id)) || null;
      }
      if (!data) { setErrore('Scheda non trovata.'); return; }
      baseUpdatedAtRef.current = data.updated_at || null;
      clienteIdRef.current = data.cliente_id || null;
      schedaCreataIlRef.current = data.created_at || null;
      setDati(data.dati || nuovaSchedaVuota());
    });
  }, [params.id, router]);

  const eseguiSalvataggio = async () => {
    const snapshot = datiRef.current;
    if (!snapshot) return false;
    setSalvataggio('Salvataggio…');
    const pulita = pulisciScheda(snapshot);
    if (userIdRef.current) {
      const cache = leggiCache(`coach:${userIdRef.current}`);
      if (cache?.schede) salvaCache(`coach:${userIdRef.current}`, { ...cache, schede: cache.schede.map((x) => (String(x.id) === String(params.id) ? { ...x, dati: pulita } : x)) });
    }
    let error = null;
    if (!navigator.onLine) {
      accoda({ tipo: 'scheda-coach', schedaId: params.id, dati: pulita, baseUpdatedAt: baseUpdatedAtRef.current });
      error = 'offline';
    } else {
      // Il diario Calcolatrice è del cliente e condiviso tra le sue
      // programmazioni: l'editor non lo modifica, quindi al
      // salvataggio si conserva sempre la copia sul server.
      try {
        const { data: attuale } = await supabase.from('schede').select('dati').eq('id', params.id).maybeSingle();
        if (attuale?.dati) {
          if (attuale.dati.diarioAlimentare !== undefined) pulita.diarioAlimentare = attuale.dati.diarioAlimentare;
          if (attuale.dati.diarioAlimentareMeta !== undefined) pulita.diarioAlimentareMeta = attuale.dati.diarioAlimentareMeta;
        }
      } catch { /* lettura fallita: si salva come prima */ }
      ({ error } = await supabase.from('schede').update({ dati: pulita, updated_at: new Date().toISOString() }).eq('id', params.id));
      if (error) accoda({ tipo: 'scheda-coach', schedaId: params.id, dati: pulita, baseUpdatedAt: baseUpdatedAtRef.current });
    }
    if (error) {
      setSalvataggio('Offline: modifiche salvate sul telefono, sincronizzate al ritorno della rete.');
      if (datiRef.current === snapshot) setModificato(false); else setModificato(true);
      return false;
    }
    setSalvataggio('Salvata.');
    // Non fare setDati(pulita): la pulizia toglie le righe vuote e
    // una riga appena aggiunta sparirebbe dall'editor. Lo stato
    // locale resta com'è; solo il dato salvato è pulito.
    // Se i dati sono cambiati durante il salvataggio, resta
    // modificato così parte un altro autosave con i dati nuovi.
    if (datiRef.current === snapshot) setModificato(false);
    else setModificato(true);
    return true;
  };

  // Un solo salvataggio alla volta: autosave, Salva e Invia non devono
  // scrivere la stessa scheda in parallelo. Chi arriva mentre uno è in
  // corso aspetta lo stesso esito; Invia ricontrolla poi se nel
  // frattempo i dati sono cambiati e salva di nuovo.
  const salva = () => {
    if (salvataggioInCorsoRef.current) return salvataggioInCorsoRef.current;
    const promessa = eseguiSalvataggio().finally(() => {
      if (salvataggioInCorsoRef.current === promessa) salvataggioInCorsoRef.current = null;
    });
    salvataggioInCorsoRef.current = promessa;
    return promessa;
  };

  const nuovaChiaveInvia = () => (window.crypto?.randomUUID
    ? window.crypto.randomUUID()
    : 'xxxxxxxx-xxxx-4xxx-yxxx-xxxxxxxxxxxx'.replace(/[xy]/g, (c) => {
      const r = Math.floor(Math.random() * 16);
      return (c === 'x' ? r : (r & 0x3) | 0x8).toString(16);
    }));

  const apriPopUpInvia = () => {
    if (invioProgrammazioneInCorsoRef.current) return;
    if (!chiaveInviaRef.current) chiaveInviaRef.current = nuovaChiaveInvia();
    setPopUpInvia({ fase: 'conferma', testo: '' });
  };

  const chiudiPopUpInvia = () => {
    if (invioProgrammazioneInCorsoRef.current) return;
    setPopUpInvia(null);
  };

  // Percorso separato e rimovibile: rotta dedicata
  // /api/coach/invia-programmazione, log dedicato e testo esatto.
  // Non usa la rotta della chat normale; condivide solo la consegna
  // push esistente, quindi la campanella del cliente resta il controllo.
  const confermaInviaProgrammazione = async () => {
    if (invioProgrammazioneInCorsoRef.current) return;
    const clienteId = clienteIdRef.current;
    if (!clienteId) {
      setPopUpInvia({ fase: 'errore', testo: 'Cliente della scheda non trovato. Ricarica la pagina e riprova.' });
      return;
    }
    invioProgrammazioneInCorsoRef.current = true;
    setPopUpInvia({ fase: 'invio', testo: '' });
    try {
      // Prima la scheda deve essere salvata online: mai annunciare una
      // programmazione pronta se le ultime modifiche sono solo sul
      // telefono o in coda offline.
      let salvata = false;
      for (let tentativo = 0; tentativo < 3; tentativo += 1) {
        const snapshot = datiRef.current;
        salvata = await salva();
        if (!salvata) break;
        if (datiRef.current === snapshot) break;
        salvata = false;
      }
      if (!salvata) {
        setPopUpInvia({
          fase: 'errore',
          testo: 'Scheda non salvata online: messaggio non inviato. Controlla la connessione e riprova.',
        });
        return;
      }

      if (!chiaveInviaRef.current) chiaveInviaRef.current = nuovaChiaveInvia();
      let risposta;
      let esito = {};
      for (let tentativo = 0; tentativo < 8; tentativo += 1) {
        risposta = await fetchAutenticata('/api/coach/invia-programmazione', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            schedaId: params.id,
            clienteId,
            chiaveIdempotenza: chiaveInviaRef.current,
          }),
        }, { timeoutMs: 15000, riprovaServer: true });
        esito = await risposta.json().catch(() => ({}));
        if (risposta.status !== 409 || esito.motivo !== 'invio-in-corso' || tentativo === 7) break;
        await new Promise((risolvi) => setTimeout(risolvi, 3000));
      }
      if (!risposta.ok) {
        setPopUpInvia({ fase: 'errore', testo: esito.errore || 'Invio non riuscito. Riprova.' });
        return;
      }

      chiaveInviaRef.current = null;
      const push = esito.push || {};
      if (Number(push.inviate || 0) > 0) {
        setPopUpInvia({ fase: 'esito', testo: 'Messaggio inviato.' });
      } else {
        const motivi = {
          'nessuna-subscription-attiva': 'il cliente non ha le notifiche attive sul telefono',
          'cliente-non-approvato': 'il cliente non è approvato',
          'vapid-mancanti': 'chiavi notifiche mancanti sul server',
          'vapid-non-valide': 'chiavi notifiche del server non valide',
          'vapid-non-corrispondenti': 'chiavi notifiche del server non corrispondenti',
          'vapid-subject-non-valido': 'configurazione notifiche del server non valida',
          'errore-lettura-subscription': 'lettura dispositivi del cliente non riuscita',
        };
        const motivo = motivi[push.motivo]
          || (String(push.motivo || '').startsWith('push-service-')
            ? `il servizio notifiche ha rifiutato l'invio (${String(push.motivo).replace('push-service-', '')})`
            : 'motivo sconosciuto');
        setPopUpInvia({
          fase: 'esito',
          testo: `Messaggio salvato in chat, ma notifica non consegnata: ${motivo}.`,
        });
      }
    } catch (e) {
      // Chiave conservata: riprovare ritrova lo stesso invio e non
      // duplica messaggio o notifica.
      setPopUpInvia({
        fase: 'errore',
        testo: e?.message || 'Invio non riuscito. Riprova: il messaggio non verrà duplicato.',
      });
    } finally {
      invioProgrammazioneInCorsoRef.current = false;
    }
  };

  // Percorso separato notifica nota coach: la nota deve prima
  // risultare salvata online nella scheda; il server ricontrolla
  // giorno di creazione, autore e anti-duplicati. Note inserite il
  // giorno di creazione scheda non vengono accodate.
  const notaCoachPresente = (notaId) => (datiRef.current?.programmi || [])
    .some((programma) => (programma.noteGenerali || []).some((nota) => nota?.id === notaId));

  const processaNoteCoachPendenti = () => {
    if (processoNoteCoachRef.current) return processoNoteCoachRef.current;
    const promessa = (async () => {
      const clienteId = clienteIdRef.current;
      if (!clienteId || !datiRef.current) return;
      for (const pendente of leggiNoteCoachPendenti(params.id)) {
        // Attendi che React abbia aggiornato datiRef dopo l'inserimento.
        for (let attesa = 0; attesa < 50 && !notaCoachPresente(pendente.notaId); attesa += 1) {
          await new Promise((risolvi) => setTimeout(risolvi, 100));
        }
        if (!notaCoachPresente(pendente.notaId)) {
          rimuoviNotaCoachPendente(params.id, pendente.notaId);
          continue;
        }
        let salvata = false;
        for (let tentativo = 0; tentativo < 3; tentativo += 1) {
          const snapshot = datiRef.current;
          salvata = await salva();
          if (!salvata) break;
          if (datiRef.current === snapshot) break;
          salvata = false;
        }
        if (!salvata) break;
        if (!notaCoachPresente(pendente.notaId)) {
          rimuoviNotaCoachPendente(params.id, pendente.notaId);
          continue;
        }
        try {
          const { risposta } = await inviaNotificaNotaCoach({
            schedaId: params.id,
            clienteId,
            notaId: pendente.notaId,
          });
          if (risposta.ok || risposta.status === 404 || risposta.status === 409) {
            rimuoviNotaCoachPendente(params.id, pendente.notaId);
          } else {
            break;
          }
        } catch {
          break;
        }
      }
    })().finally(() => {
      if (processoNoteCoachRef.current === promessa) processoNoteCoachRef.current = null;
    });
    processoNoteCoachRef.current = promessa;
    return promessa;
  };

  const onNotaCoachInserita = (nota) => {
    if (!nota?.id) return;
    if (schedaCreataIlRef.current && !notaCoachDaNotificare({
      schedaCreataIl: schedaCreataIlRef.current,
      notaCreataIl: nota.creataIl,
    })) return;
    accodaNotaCoach(params.id, nota.id);
    window.setTimeout(() => { processaNoteCoachPendenti(); }, 0);
  };

  useEffect(() => {
    if (!dati || noteCoachInizialiProcessateRef.current) return;
    noteCoachInizialiProcessateRef.current = true;
    processaNoteCoachPendenti();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [dati]);

  useEffect(() => {
    const riprova = () => { processaNoteCoachPendenti(); };
    window.addEventListener('online', riprova);
    return () => window.removeEventListener('online', riprova);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [params.id]);

  // Salvataggio automatico 2 secondi dopo l'ultima modifica.
  // Dipende da dati e modificato: ogni battitura azzera e riavvia il timer.
  useEffect(() => {
    if (!modificato || !dati) return;
    const t = setTimeout(salva, 2000);
    return () => clearTimeout(t);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [dati, modificato]);

  // Ogni modifica dell'editor passa da qui: prima di applicarla, salva
  // la versione precedente nella cronologia (al massimo ogni 2 secondi).
  const cambiaDati = (nuovi) => {
    const ora = Date.now();
    if (ora - ultimoPushRef.current > 2000) {
      ultimoPushRef.current = ora;
      const precedente = datiRef.current;
      if (precedente) setStoria((s) => [...s.slice(-19), precedente]);
    }
    setDati(nuovi);
    setModificato(true);
  };

  // Riporta la scheda alla versione precedente e la salva in automatico
  // dopo 2 secondi. Un secondo tocco torna alla versione ancora prima.
  const annullaUltima = () => {
    if (!storia.length) return;
    const precedente = storia[storia.length - 1];
    setStoria(storia.slice(0, -1));
    setDati(precedente);
    setModificato(true);
  };

  if (errore) return <div className="errore">{errore}</div>;
  if (!dati) return <p>Caricamento…</p>;

  // Una scheda cestinata non si modifica dall'editor: si ripristina
  // prima dal Cestino nel pannello coach.
  if (dati.cestinata) {
    return (
      <div>
        <div className="errore">Questa scheda è nel Cestino e non è visibile al cliente.</div>
        <div style={{ display: 'flex', gap: 8, marginTop: 12, flexWrap: 'wrap' }}>
          <button className="btn btn-invertito-coach" onClick={async () => {
            const rest = { ...dati };
            delete rest.cestinata;
            await supabase.from('schede').update({ dati: rest, updated_at: new Date().toISOString() }).eq('id', params.id);
            setDati(rest);
          }}>Ripristina scheda</button>
          <button className="btn secondario btn-invertito-coach" onClick={() => router.push('/coach')}>← Torna al pannello</button>
        </div>
      </div>
    );
  }

  return (
    <div>
      <div className="no-stampa barra-fissa barra-editor" style={{ display: 'flex', gap: 8, marginBottom: 16, flexWrap: 'wrap', alignItems: 'center' }}>
        <button className="btn btn-salva-invariato" onClick={salva}>Salva</button>
        <button className="btn secondario" onClick={annullaUltima} disabled={storia.length === 0} title="Annulla operazione" style={{ width: 42, height: 42, minWidth: 42, minHeight: 42, padding: 0, display: 'flex', alignItems: 'center', justifyContent: 'center' }}><svg width="32" height="32" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true" style={{ display: 'block' }}><path d="M12.5 8c-2.65 0-5.05.99-6.9 2.6L2 7v9h9l-3.62-3.62c1.39-1.16 3.16-1.88 5.12-1.88 3.54 0 6.55 2.31 7.6 5.5l2.37-.78C21.08 11.03 17.15 8 12.5 8z"/></svg></button>
        <button className="btn secondario" onClick={() => window.location.reload()} title="Ricarica pagina" style={{ width: 42, height: 42, minWidth: 42, minHeight: 42, padding: 0, display: 'flex', alignItems: 'center', justifyContent: 'center' }}><svg width="32" height="32" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true" style={{ display: 'block' }}><path d="M12 4V1L8 5l4 4V6c3.31 0 6 2.69 6 6 0 1.01-.25 1.97-.7 2.8l1.46 1.46C19.54 15.03 20 13.57 20 12c0-4.42-3.58-8-8-8zm0 14c-3.31 0-6-2.69-6-6 0-1.01.25-1.97.7-2.8L5.24 7.74C4.46 8.97 4 10.43 4 12c0 4.42 3.58 8 8 8v3l4-4-4-4v3z"/></svg></button>
        <button className="btn secondario" onClick={() => router.push('/coach')}>← Torna al pannello</button>
        <button className="btn secondario" onClick={() => window.print()}>exp</button>
        <span className="etichetta">{salvataggio}</span>
      </div>
      <div className="no-stampa">
        <SchedaEditor dati={dati} onChange={cambiaDati} programmiCopiati={programmiCopiati} onNotaCoachInserita={onNotaCoachInserita} />
      </div>
      <div style={{ marginTop: 16, position: 'relative' }}>
        <img src="/logo-black.png" alt="" aria-hidden="true" className="no-stampa" style={{ position: 'fixed', top: '50%', left: '50%', transform: 'translate(-50%, -50%)', width: 'min(72vw, 420px)', opacity: 0.28, pointerEvents: 'none', zIndex: 0 }} />
        <div className="no-stampa" style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 8, marginBottom: 12 }}>
          <h3 style={{ margin: 0, color: '#4d0000' }}>ANTEPRIMA CLIENTE</h3>
          <button type="button" className="btn btn-invertito-coach" aria-expanded={anteprimaClienteVisibile} aria-controls="anteprima-cliente-editor" onClick={() => setAnteprimaClienteVisibile((v) => !v)}>{anteprimaClienteVisibile ? 'Nascondi' : 'Mostra'}</button>
        </div>
        <div id="anteprima-cliente-editor" className={anteprimaClienteVisibile ? undefined : 'anteprima-cliente-nascosta'}>
          <div style={{ position: 'relative', zIndex: 1 }}>
            <div style={{ marginBottom: 12 }}>
              {dati.clienteNome && <div style={{ fontSize: 19, fontWeight: 800, color: '#4d0000' }}>{dati.clienteNome}</div>}
              {dati.dataScheda && <div style={{ fontSize: 12.5, color: '#666', marginTop: 1 }}>Programmazione del {formattaData(dati.dataScheda)}</div>}
            </div>
            <SchedaView dati={dati} senzaIntestazione />
          </div>
        </div>
      </div>
      <div className="no-stampa" style={{ display: 'flex', gap: 8, marginTop: 24, flexWrap: 'wrap', alignItems: 'center' }}>
        <button type="button" className="btn btn-invertito-coach" style={{ flex: '1 1 0', minWidth: 0 }} onClick={copiaProgrammi} aria-label="Copia programma" title="Copia programma">Copia</button>
        <button type="button" className="btn btn-invertito-coach" style={{ flex: '1 1 0', minWidth: 0 }} onClick={incollaProgrammi} disabled={!programmiCopiati} aria-label="Incolla programma" title={programmiCopiati ? `Incolla i programmi ${(programmiCopiati.programmi || []).map((p) => p.nome).join(', ')}` : 'Prima copia un programma da un\'altra scheda'}>Incolla</button>
        <button type="button" className="btn btn-invertito-coach" style={{ flex: '1 1 0', minWidth: 0 }} onClick={apriPopUpInvia} disabled={popUpInvia?.fase === 'invio'} aria-label="Invia notifica nuova programmazione al cliente" title="Invia notifica nuova programmazione al cliente">Invia</button>
        {programmiCopiati && <span className="etichetta" style={{ flexBasis: '100%' }}>Programma copiato: {(programmiCopiati.programmi || []).map((p) => p.nome).join(', ')} ({(programmiCopiati.programmi || []).reduce((n, p) => n + (p.esercizi || []).length, 0)} esercizi)</span>}
      </div>
      {popUpInvia && (
        <div
          className="no-stampa"
          style={{ position: 'fixed', inset: 0, zIndex: 400, background: 'rgba(0,0,0,.45)', display: 'flex', alignItems: 'center', justifyContent: 'center', padding: 18, boxSizing: 'border-box' }}
          onClick={chiudiPopUpInvia}
        >
          <div
            role="dialog"
            aria-modal="true"
            aria-label="Invia notifica nuova programmazione"
            style={{ width: 'min(100%, 420px)', background: '#fff', color: '#000', border: '1px solid #b4b4b4', borderRadius: 14, padding: 20, boxSizing: 'border-box', boxShadow: '0 12px 36px rgba(0,0,0,.28)' }}
            onClick={(e) => e.stopPropagation()}
          >
            {popUpInvia.fase === 'conferma' || popUpInvia.fase === 'invio' ? (
              <>
                <div style={{ fontSize: 20, fontWeight: 800, color: '#4d0000', textAlign: 'center', marginBottom: 14 }}>Inviare al cliente?</div>
                <div style={{ fontSize: 16, lineHeight: 1.45, textAlign: 'center', marginBottom: 20 }}>
                  <TestoMessaggioChat testo={TESTO_NUOVA_PROGRAMMAZIONE} />
                </div>
                <div style={{ display: 'flex', gap: 10 }}>
                  <button type="button" className="btn btn-invertito-coach" style={{ flex: '1 1 0', minWidth: 0 }} onClick={chiudiPopUpInvia} disabled={popUpInvia.fase === 'invio'}>Annulla</button>
                  <button type="button" className="btn" style={{ flex: '1 1 0', minWidth: 0 }} onClick={confermaInviaProgrammazione} disabled={popUpInvia.fase === 'invio'}>
                    {popUpInvia.fase === 'invio' ? 'Invio…' : 'Invia'}
                  </button>
                </div>
              </>
            ) : (
              <>
                <div style={{ fontSize: 20, fontWeight: 800, color: '#4d0000', textAlign: 'center', marginBottom: 12 }}>
                  {popUpInvia.fase === 'esito' ? 'Invio completato' : 'Invio non riuscito'}
                </div>
                <div role={popUpInvia.fase === 'errore' ? 'alert' : undefined} style={{ fontSize: 15, lineHeight: 1.45, textAlign: 'center', marginBottom: 20 }}>{popUpInvia.testo}</div>
                {popUpInvia.fase === 'errore' ? (
                  <div style={{ display: 'flex', gap: 10 }}>
                    <button type="button" className="btn btn-invertito-coach" style={{ flex: '1 1 0', minWidth: 0 }} onClick={chiudiPopUpInvia}>Chiudi</button>
                    <button type="button" className="btn" style={{ flex: '1 1 0', minWidth: 0 }} onClick={confermaInviaProgrammazione}>Riprova</button>
                  </div>
                ) : (
                  <button type="button" className="btn" style={{ width: '100%' }} onClick={chiudiPopUpInvia}>Ok</button>
                )}
              </>
            )}
          </div>
        </div>
      )}
    </div>
  );
}
