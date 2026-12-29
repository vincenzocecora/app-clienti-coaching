'use client';

import { useEffect, useRef, useState } from 'react';
import { useParams, useRouter } from 'next/navigation';
import { supabase } from '../../../../lib/supabase';
import { sessioneCorrente } from '../../../../lib/auth';
import { salvaCache, leggiCache, accoda } from '../../../../lib/offline';
import { nuovaSchedaVuota, pulisciScheda, formattaData, programmiSenzaCarichi, ordinaSchedePerDataProgrammazione } from '../../../../lib/scheda';
import { dataIsoValida } from '../../../../lib/calendario-coach';
import { dataDaIso } from '../../../../lib/date-orari';
import { fetchAutenticata } from '../../../../lib/sessione-api';
import { TESTO_NUOVA_PROGRAMMAZIONE } from '../../../../lib/messaggio-nuova-programmazione';
import SchedaEditor from '../../../../components/SchedaEditor';
import SchedaView from '../../../../components/SchedaView';
import TestoMessaggioChat from '../../../../components/TestoMessaggioChat';
import { ConfermaEliminaCentrale } from '../../../../components/ConfermaEliminazione';
import FiligranaLogo from '../../../../components/FiligranaLogo';
import PulsanteRefresh from '../../../../components/PulsanteRefresh';
import TastoIndietro from '../../../../components/TastoIndietro';
import { motivoPushNonConsegnata } from '../../../../lib/testo-errori-push';
import { useBloccoScrollPopupCentrale } from '../../../../lib/blocco-scroll-popup-centrale';
import { aggiornaStoricoTargetMacro, dataProgrammazioneIso } from '../../../../lib/diario-condiviso';
import { mostraAvviso, mostraAvvisoOfflineUnaVolta, mostraErrore, riarmaAvvisoOffline } from '../../../../lib/avvisi';
import { traduciErrore } from '../../../../lib/errori';
import { CaricamentoPagina, testoTastoInAzione } from '../../../../components/Caricamento';
import { RITARDO_AUTOSAVE_MS } from '../../../../lib/salvataggio-automatico';
import { caricaTutteLeRighe } from '../../../../lib/paginazione-supabase';

export default function EditorScheda() {
  const params = useParams();
  const router = useRouter();
  const [dati, setDati] = useState(null);
  // Nessuna scritta Salvataggio/Salvato: autosave silenzioso,
  // solo errori/offline nella pila avvisi fissa.
  const setSalvataggio = (testo, tipo) => { if (tipo) mostraAvviso(testo, tipo); };
  const [errore, setErrore] = useState('');
  const [modificato, setModificato] = useState(false);
  const [anteprimaClienteVisibile, setAnteprimaClienteVisibile] = useState(false);
  // Settimana selezionata per lettera programma, unica per
  // editor, ANTEPRIMA CLIENTE ed Esporta PDF (stampa anteprima).
  const [settimaneSelezionate, setSettimaneSelezionate] = useState({});
  // Pop-up del tasto Invia: conferma prima, esito dopo. La chiave di
  // idempotenza resta uguale nelle riprove dello stesso invio, così un
  // timeout non duplica messaggio e notifica.
  const [popUpInvia, setPopUpInvia] = useState(null);
  useBloccoScrollPopupCentrale(Boolean(popUpInvia));
  const [confermaEliminaProgrammazione, setConfermaEliminaProgrammazione] = useState(false);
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
  const [programmiPrecedenti, setProgrammiPrecedenti] = useState(null);
  const [pesiCliente, setPesiCliente] = useState([]);
  useEffect(() => {
    try {
      const raw = window.localStorage.getItem(CHIAVE_COPIA);
      if (raw) setProgrammiCopiati(JSON.parse(raw));
    } catch { /* clipboard illeggibile: si ignora */ }
  }, []);
  const copiaProgrammi = () => {
    const copia = { programmi: programmiSenzaCarichi((datiRef.current || {}).programmi || []) };
    try { window.localStorage.setItem(CHIAVE_COPIA, JSON.stringify(copia)); } catch { /* spazio non disponibile */ }
    setProgrammiCopiati(copia);
  };
  const incollaProgrammi = () => {
    if (!programmiCopiati) return;
    const programmi = programmiSenzaCarichi(programmiCopiati.programmi || []);
    // Passa da cambiaDati così l'incolla si può annullare con ↩.
    cambiaDati({ ...(datiRef.current || {}), programmi });
  };
  // Dati più recenti, sempre aggiornati: salva() deve leggere da qui,
  // mai da una closure di un timer creato con dati vecchi.
  const datiRef = useRef(null);
  const baseUpdatedAtRef = useRef(null);
  const userIdRef = useRef(null);
  const clienteIdRef = useRef(null);
  // Sync check editor -> calendario: schede del cliente note al
  // caricamento (per sapere se questa è la più recente) e check
  // com'era all'ultimo salvataggio riuscito.
  const schedeClienteRef = useRef([]);
  const schedeClienteNoteRef = useRef(false);
  const checkBaseRef = useRef(null);
  // Macro com'erano all'ultimo salvataggio (o al caricamento): se il
  // coach li cambia durante la programmazione, lo storico target
  // registra il cambio dalla data di salvataggio, così le giornate
  // di diario già compilate restano sui macro di allora. Nei primi
  // 7 giorni dalla data programmazione niente checkpoint: sono
  // correzioni/prove e valgono da inizio programmazione.
  const macroBaseRef = useRef(null);
  const salvataggioInCorsoRef = useRef(null);
  const chiaveInviaRef = useRef(null);
  const invioProgrammazioneInCorsoRef = useRef(false);
  useEffect(() => { datiRef.current = dati; }, [dati]);
  const modificatoRef = useRef(false);
  useEffect(() => { modificatoRef.current = modificato; }, [modificato]);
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
      checkBaseRef.current = JSON.stringify({ data: data.dati?.prossimoCheck?.data || '', ora: data.dati?.prossimoCheck?.ora || '' });
      macroBaseRef.current = { kcal: data.dati?.kcal, storicoTargetMacro: data.dati?.storicoTargetMacro };
      setDati(data.dati || nuovaSchedaVuota());
      // Storico andamento peso del cliente per la tendina editor
      // sotto il feedback macro (sola lettura, fuori dal PDF):
      // stessa fonte checks della pagina cliente e dei Pesi
      // inviati nel pannello; offline vale la cache dettaglio.
      try {
        let checksPeso = [];
        if (data.cliente_id) {
          const r = await caricaTutteLeRighe(() => supabase.from('checks').select('peso, created_at').eq('cliente_id', data.cliente_id).not('peso', 'is', null).order('created_at', { ascending: true }).order('id', { ascending: true }));
          if (!r.error && Array.isArray(r.data)) checksPeso = r.data;
        }
        if (!checksPeso.length && data.cliente_id) {
          checksPeso = (leggiCache(`coach-dettaglio:${user.id}:${data.cliente_id}`)?.checks || []).filter((k) => k.peso != null);
        }
        setPesiCliente(checksPeso.map((k) => ({ data: k.created_at, peso: Number(k.peso) })).filter((k) => Number.isFinite(k.peso)));
      } catch { /* storico peso non disponibile: tendina vuota */ }
      // Programmazione precedente dello stesso cliente (per il tasto
      // Programma A/B/C ↩ in editor): ultima scheda non cestinata
      // prima di questa, per data programmazione e creazione.
      try {
        let schedeCliente = [];
        if (data.cliente_id) {
          const r = await supabase.from('schede').select('id, cliente_id, dati, created_at').eq('cliente_id', data.cliente_id);
          if (!r.error && Array.isArray(r.data)) schedeCliente = r.data;
        }
        if (!schedeCliente.length) {
          schedeCliente = (leggiCache(`coach:${user.id}`)?.schede || []).filter((x) => String(x.cliente_id) === String(data.cliente_id));
        }
        schedeClienteRef.current = schedeCliente;
        schedeClienteNoteRef.current = schedeCliente.length > 0;
        // Date reali (punto 15): ordinamento unico per data
        // programmazione esistente; la precedente è la scheda
        // subito dopo questa in quell'ordine, mai confronto stringa.
        const ordinate = ordinaSchedePerDataProgrammazione(
          schedeCliente.filter((x) => !x.dati?.cestinata),
        );
        const indiceCorrente = ordinate.findIndex((x) => String(x.id) === String(data.id));
        const precedente = indiceCorrente >= 0 ? ordinate[indiceCorrente + 1] : null;
        if (precedente?.dati?.programmi) setProgrammiPrecedenti(precedente.dati.programmi);
      } catch { /* precedente non disponibile: niente tasto */ }
    });
  }, [params.id, router]);

  const eseguiSalvataggio = async () => {
    const snapshot = datiRef.current;
    if (!snapshot) return false;
    const pulita = pulisciScheda(snapshot);
    // Storico target macro: confronto con le righe già salvate
    // (server se leggibile, altrimenti base locale/offline). Il
    // cambio vale da oggi; le giornate di diario precedenti
    // restano sul target di allora.
    let datiPrima = macroBaseRef.current;
    let error = null;
    let letturaServerFallita = false;
    if (navigator.onLine) {
      // Diario e alimenti creati sono del cliente e condivisi tra le sue
      // programmazioni: l'editor non lo modifica, quindi al
      // salvataggio si conserva sempre la copia sul server.
      try {
        const { data: attuale, error: erroreLettura } = await supabase.from('schede').select('dati').eq('id', params.id).maybeSingle();
        if (erroreLettura || !attuale?.dati) letturaServerFallita = true;
        if (attuale?.dati) {
          datiPrima = attuale.dati;
          // Protezione Cestino (punto 11): scheda cestinata sul
          // server mentre l'editor era aperto: l'autosave la lascia
          // nel Cestino, non la resuscita.
          if (attuale.dati.cestinata) pulita.cestinata = true;
          else delete pulita.cestinata;
          if (attuale.dati.diarioAlimentare !== undefined) pulita.diarioAlimentare = attuale.dati.diarioAlimentare;
          if (attuale.dati.diarioAlimentareMeta !== undefined) pulita.diarioAlimentareMeta = attuale.dati.diarioAlimentareMeta;
          if (attuale.dati.alimentiPersonalizzati !== undefined) pulita.alimentiPersonalizzati = attuale.dati.alimentiPersonalizzati;
          if (attuale.dati.alimentiPersonalizzatiMeta !== undefined) pulita.alimentiPersonalizzatiMeta = attuale.dati.alimentiPersonalizzatiMeta;
          if (attuale.dati.giornateAlimentari !== undefined) pulita.giornateAlimentari = attuale.dati.giornateAlimentari;
          if (attuale.dati.giornateAlimentariMeta !== undefined) pulita.giornateAlimentariMeta = attuale.dati.giornateAlimentariMeta;
        }
      } catch { letturaServerFallita = true; }
    }
    const oggiLocale = new Date();
    const dataCambio = `${oggiLocale.getFullYear()}-${String(oggiLocale.getMonth() + 1).padStart(2, '0')}-${String(oggiLocale.getDate()).padStart(2, '0')}`;
    const tempoCorrente = dataDaIso(pulita.dataScheda)?.getTime() ?? null;
    const dataSuccessiva = tempoCorrente === null ? '' : schedeClienteRef.current
      .filter((x) => String(x.id) !== String(params.id) && !x.dati?.cestinata)
      .map((x) => dataProgrammazioneIso(x))
      .filter((d) => d && dataDaIso(d).getTime() > tempoCorrente)
      .sort((a, b) => dataDaIso(a).getTime() - dataDaIso(b).getTime())[0] || '';
    const storicoTarget = aggiornaStoricoTargetMacro({
      storico: datiPrima?.storicoTargetMacro,
      righePrima: datiPrima?.kcal,
      righeDopo: pulita.kcal,
      dataProgrammazione: pulita.dataScheda,
      dataCambio,
      dataProgrammazioneSuccessiva: dataSuccessiva,
    });
    if (storicoTarget) pulita.storicoTargetMacro = storicoTarget;
    else delete pulita.storicoTargetMacro;
    macroBaseRef.current = { kcal: pulita.kcal, storicoTargetMacro: pulita.storicoTargetMacro };
    if (userIdRef.current) {
      const cache = leggiCache(`coach:${userIdRef.current}`);
      if (cache?.schede) salvaCache(`coach:${userIdRef.current}`, { ...cache, schede: cache.schede.map((x) => (String(x.id) === String(params.id) ? { ...x, dati: pulita } : x)) });
    }
    let codaFallita = false;
    const accodaSchedaCorrente = () => { if (accoda({ tipo: 'scheda-coach', schedaId: params.id, dati: pulita, baseUpdatedAt: baseUpdatedAtRef.current }) < 0) codaFallita = true; };
    if (!navigator.onLine || letturaServerFallita) {
      // Lettura server fallita: niente scrittura diretta alla cieca
      // (potrebbe resuscitare una scheda cestinata); la coda offline
      // fonde col server e preserva lo stato Cestino.
      accodaSchedaCorrente();
      error = 'offline';
    } else {
      ({ error } = await supabase.from('schede').update({ dati: pulita, updated_at: new Date().toISOString() }).eq('id', params.id));
      if (error) accodaSchedaCorrente();
      if (!error && clienteIdRef.current && schedeClienteNoteRef.current) {
        // Regola Vincenzo: cambiando data/orario del prossimo check
        // in editor, il calendario si aggiorna da solo e la vecchia
        // data sparisce. Con programmazione la fonte è prossimoCheck
        // della scheda più recente: la vecchia riga solo-calendario
        // del cliente va eliminata (il trigger in migrazione fa lo
        // stesso lato server, anche per la sync offline).
        const check = pulita.prossimoCheck || {};
        const checkJson = JSON.stringify({ data: check.data || '', ora: check.ora || '' });
        const candidati = schedeClienteRef.current.map((x) => (String(x.id) === String(params.id) ? { ...x, dati: pulita } : x));
        const ultima = ordinaSchedePerDataProgrammazione(candidati.filter((x) => !x.dati?.cestinata))[0];
        if (String(ultima?.id) === String(params.id) && (dataIsoValida(check.data) || checkJson !== checkBaseRef.current)) {
          const { error: erroreCalendario } = await supabase
            .from('appuntamenti_calendario_coach')
            .delete()
            .eq('cliente_id', clienteIdRef.current);
          if (erroreCalendario) {
            setSalvataggio('Scheda salvata, calendario non sincronizzato. Riprova Salva.', 'errore');
            setModificato(true);
            return false;
          }
        }
        checkBaseRef.current = checkJson;
      }
    }
    if (error) {
      if (!codaFallita) mostraAvvisoOfflineUnaVolta();
      if (!codaFallita && datiRef.current === snapshot) setModificato(false); else setModificato(true);
      return false;
    }
    riarmaAvvisoOffline();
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
          testo: 'Messaggio non inviato. Scheda non salvata online. Controlla la connessione e riprova.',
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
        setPopUpInvia({ fase: 'errore', testo: traduciErrore(esito.errore, { esito: 'Invio non riuscito', ruolo: 'coach' }) });
        return;
      }

      chiaveInviaRef.current = null;
      const push = esito.push || {};
      if (Number(push.inviate || 0) > 0) {
        setPopUpInvia({ fase: 'esito', testo: 'Messaggio inviato.' });
      } else {
        const motivo = motivoPushNonConsegnata(push.motivo, { clienteNonApprovato: 'il cliente non è approvato' });
        setPopUpInvia({
          fase: 'esito',
          testo: `Messaggio salvato in chat, ma notifica non consegnata. ${motivo}`,
        });
      }
    } catch (e) {
      // Chiave conservata: riprovare ritrova lo stesso invio e non
      // duplica messaggio o notifica.
      setPopUpInvia({
        fase: 'errore',
        testo: traduciErrore(e, { esito: 'Invio non riuscito', ruolo: 'coach' }),
      });
    } finally {
      invioProgrammazioneInCorsoRef.current = false;
    }
  };

  // Salvataggio automatico unico (punto 7): 500 ms dopo l'ultima
  // modifica, come scheda cliente e Alimentazione.
  // Dipende da dati e modificato: ogni battitura azzera e riavvia il timer.
  useEffect(() => {
    if (!modificato || !dati) return;
    const t = setTimeout(salva, RITARDO_AUTOSAVE_MS);
    return () => clearTimeout(t);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [dati, modificato]);

  // Refresh (tasto aggiorna e pull-to-refresh): salva subito le
  // modifiche in attesa nell'autosave da 500 ms, o aspetta il
  // salvataggio già in corso, prima che la pagina si ricarichi.
  // Se durante il salvataggio i dati cambiano ancora, seconda
  // passata con i dati più recenti.
  useEffect(() => {
    const gestisci = (e) => {
      if (!modificatoRef.current && !salvataggioInCorsoRef.current) return;
      e.detail.promesse.push((async () => {
        await salva();
        if (modificatoRef.current) await salva();
      })());
    };
    window.addEventListener('prima-pull-refresh', gestisci);
    return () => window.removeEventListener('prima-pull-refresh', gestisci);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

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
  // dopo 500 ms. Un secondo tocco torna alla versione ancora prima.

  // Cambio schermata (punto 7): salva prima le modifiche in
  // attesa nell'autosave o aspetta il salvataggio in corso,
  // poi torna al pannello. Seconda passata se i dati cambiano
  // durante il salvataggio.
  const tornaAlPannello = async () => {
    if (modificatoRef.current || salvataggioInCorsoRef.current) {
      await salva();
      if (modificatoRef.current) await salva();
    }
    router.replace('/coach');
  };

  const annullaUltima = () => {
    if (!storia.length) return;
    const precedente = storia[storia.length - 1];
    setStoria(storia.slice(0, -1));
    setDati(precedente);
    setModificato(true);
  };

  if (errore) return <div className="errore">{errore}</div>;
  if (!dati) return <CaricamentoPagina />;

  // Una scheda cestinata non si modifica dall'editor: si ripristina
  // prima dal Cestino nel pannello coach.
  if (dati.cestinata) {
    return (
      <div>
        <div className="errore">Questa scheda è nel Cestino e non è visibile al cliente.</div>
        <div style={{ display: 'flex', gap: 8, marginTop: 12, flexWrap: 'wrap' }}>
          <button className="btn btn-invertito-coach" onClick={async () => {
            // Punto 19: schermata cambia solo dopo conferma server;
            // in errore resta nel Cestino e l'errore è vero.
            const { data: fresca, error: erroreLettura } = await supabase.from('schede').select('dati').eq('id', params.id).maybeSingle();
            if (erroreLettura || !fresca?.dati) { setSalvataggio('Scheda non letta sul server. Controlla la connessione e riprova.', 'errore'); return; }
            if (!fresca.dati.cestinata) { setDati(fresca.dati); return; }
            const rest = { ...fresca.dati };
            delete rest.cestinata;
            const { data: aggiornata, error } = await supabase.from('schede').update({ dati: rest, updated_at: new Date().toISOString() }).eq('id', params.id).select('id').maybeSingle();
            if (error || !aggiornata) { mostraErrore(error || new Error('stato cambiato'), { esito: 'Scheda non ripristinata', ruolo: 'coach' }); return; }
            setDati(rest);
          }}>Ripristina scheda</button>
          <TastoIndietro variante="editor" onClick={tornaAlPannello} />
        </div>
      </div>
    );
  }

  return (
    <div className="editor-coach">
      <div className="no-stampa barra-editor" data-barra-superiore="1" style={{ display: 'flex', gap: 8, flexWrap: 'nowrap', alignItems: 'center' }}>
        <TastoIndietro variante="editor" onClick={tornaAlPannello} />
        <button className="btn btn-salva-invariato" onClick={salva}>Salva</button>
        <div style={{ display: 'flex', gap: 8, marginLeft: 'auto', alignItems: 'center' }}>
          <PulsanteRefresh variante="editor" />
          <button className="btn secondario" onClick={annullaUltima} disabled={storia.length === 0} title="Annulla operazione" aria-label="Annulla operazione" style={{ width: 34, height: 34, minWidth: 34, minHeight: 34, padding: 0, display: 'flex', alignItems: 'center', justifyContent: 'center' }}><svg width="22" height="22" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true" style={{ display: 'block' }}><path d="M12.5 8c-2.65 0-5.05.99-6.9 2.6L2 7v9h9l-3.62-3.62c1.39-1.16 3.16-1.88 5.12-1.88 3.54 0 6.55 2.31 7.6 5.5l2.37-.78C21.08 11.03 17.15 8 12.5 8z"/></svg></button>
        </div>
      </div>
      <div className="no-stampa">
        <SchedaEditor dati={dati} onChange={cambiaDati} programmiCopiati={programmiCopiati} programmiPrecedenti={programmiPrecedenti} pesiCliente={pesiCliente} settimaneSelezionate={settimaneSelezionate} onSettimaneSelezionateChange={setSettimaneSelezionate} onEliminaProgrammazione={() => setConfermaEliminaProgrammazione(true)} />
      </div>
      <div style={{ marginTop: 16, position: 'relative' }}>
        <FiligranaLogo />
        <div className="no-stampa" style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 8, marginBottom: 12 }}>
          <h3 style={{ margin: 0, color: '#fff', fontSize: 13 }}>ANTEPRIMA CLIENTE</h3>
          <button type="button" className="btn btn-invertito-coach" style={{ height: 32, minHeight: 32, padding: '0 8px', fontSize: 12 }} aria-expanded={anteprimaClienteVisibile} aria-controls="anteprima-cliente-editor" onClick={() => setAnteprimaClienteVisibile((v) => !v)}>{anteprimaClienteVisibile ? 'Nascondi' : 'Mostra'}</button>
        </div>
        <div id="anteprima-cliente-editor" className={anteprimaClienteVisibile ? undefined : 'anteprima-cliente-nascosta'}>
          <div style={{ position: 'relative', zIndex: 1 }}>
            <div style={{ marginBottom: 12 }}>
              {dati.clienteNome && <div style={{ fontSize: 19, fontWeight: 800, color: '#fff' }}>{dati.clienteNome}</div>}
              {dati.dataScheda && <div style={{ fontSize: 12.5, color: '#D8D8D8', marginTop: 1 }}>Programmazione del {formattaData(dati.dataScheda)}</div>}
            </div>
            <SchedaView dati={dati} senzaIntestazione visualizzazioneCliente settimaneSelezionate={settimaneSelezionate} onSettimaneSelezionateChange={setSettimaneSelezionate} />
          </div>
        </div>
      </div>
      <div className="no-stampa" style={{ display: 'flex', gap: 8, marginTop: 24, flexWrap: 'wrap', alignItems: 'center' }}>
        <button type="button" className="btn btn-invertito-coach" style={{ flex: '1 1 0', minWidth: 0, height: 32, minHeight: 32, padding: '0 8px', fontSize: 12 }} onClick={copiaProgrammi} aria-label="Copia programma" title="Copia programma">Copia</button>
        <button type="button" className="btn btn-invertito-coach" style={{ flex: '1 1 0', minWidth: 0, height: 32, minHeight: 32, padding: '0 8px', fontSize: 12 }} onClick={incollaProgrammi} disabled={!programmiCopiati} aria-label="Incolla programma" title={programmiCopiati ? `Incolla i programmi ${(programmiCopiati.programmi || []).map((p) => p.nome).join(', ')}` : 'Prima copia un programma da un\'altra scheda'}>Incolla</button>
        <button type="button" className="btn btn-invertito-coach" style={{ flex: '1 1 0', minWidth: 0, height: 32, minHeight: 32, padding: '0 8px', fontSize: 12, whiteSpace: 'nowrap' }} onClick={() => window.print()} aria-label="Esporta PDF" title="Esporta PDF">Esporta PDF</button>
        <button type="button" className="btn btn-invertito-coach" style={{ flex: '1 1 0', minWidth: 0, height: 32, minHeight: 32, padding: '0 8px', fontSize: 12, background: 'var(--gradiente-argento)', color: '#4d0000', border: '1px solid #4d0000' }} onClick={apriPopUpInvia} disabled={popUpInvia?.fase === 'invio'} aria-label="Invia notifica nuova programmazione al cliente"  title="Invia notifica nuova programmazione al cliente">Invia</button>
        {programmiCopiati && <span className="etichetta" style={{ flexBasis: '100%' }}>Programma copiato: {(programmiCopiati.programmi || []).map((p) => p.nome).join(', ')} ({(programmiCopiati.programmi || []).reduce((n, p) => n + (p.esercizi || []).length, 0)} esercizi)</span>}
      </div>
      {confermaEliminaProgrammazione && (
        <ConfermaEliminaCentrale
          className="no-stampa"
          titolo="Eliminare la programmazione?"
          sottotitolo="Va nel Cestino: da lì puoi ripristinarla."
          onAnnulla={() => setConfermaEliminaProgrammazione(false)}
          onSfondo={() => setConfermaEliminaProgrammazione(false)}
          onConferma={async () => {
            const { data: fresca, error: erroreLettura } = await supabase.from('schede').select('dati').eq('id', params.id).maybeSingle();
            if (erroreLettura || !fresca?.dati) { setConfermaEliminaProgrammazione(false); setSalvataggio('Scheda non letta sul server. Controlla la connessione e riprova.', 'errore'); return; }
            const { data: aggiornata, error } = await supabase.from('schede').update({ dati: { ...fresca.dati, cestinata: true }, updated_at: new Date().toISOString() }).eq('id', params.id).select('id').maybeSingle();
            if (!error && aggiornata) router.replace('/coach');
            else { setConfermaEliminaProgrammazione(false); mostraErrore(error || new Error('stato cambiato'), { esito: 'Programmazione non spostata nel Cestino', ruolo: 'coach' }); }
          }}
        />
      )}
      {popUpInvia && (
        <div
          className="no-stampa popup-invia-coach-sfondo" data-popup-centrale="1"
          style={{ position: 'fixed', inset: 0, zIndex: 400, background: 'rgba(0,0,0,.45)', display: 'flex', alignItems: 'center', justifyContent: 'center', padding: 18, boxSizing: 'border-box' }}
          onClick={chiudiPopUpInvia}
        >
          <div
            className="popup-invia-coach"
            role="dialog"
            aria-modal="true"
            aria-label="Invia notifica nuova programmazione"
            style={{ width: 'min(100%, 420px)', background: '#fff', color: '#000', border: '1px solid #D8D8D8', borderRadius: 16, padding: 20, boxSizing: 'border-box', boxShadow: '0 12px 36px rgba(0,0,0,.28)' }}
            onClick={(e) => e.stopPropagation()}
          >
            {popUpInvia.fase === 'conferma' || popUpInvia.fase === 'invio' ? (
              <>
                <div className="popup-centrale-titolo" style={{ fontSize: 20, textAlign: 'center', marginBottom: 14 }}>Inviare al cliente?</div>
                <div className="popup-centrale-sottotitolo" style={{ fontSize: 16, lineHeight: 1.45, textAlign: 'center', marginTop: 0, marginBottom: 20 }}>
                  <TestoMessaggioChat testo={TESTO_NUOVA_PROGRAMMAZIONE} />
                </div>
                <div style={{ display: 'flex', gap: 10 }}>
                  <button type="button" className="btn btn-invertito-coach" style={{ flex: '1 1 0', minWidth: 0 }} onClick={chiudiPopUpInvia} disabled={popUpInvia.fase === 'invio'}>Annulla</button>
                  <button type="button" className="btn" style={{ flex: '1 1 0', minWidth: 0 }} onClick={confermaInviaProgrammazione} disabled={popUpInvia.fase === 'invio'}>
                    {testoTastoInAzione(popUpInvia.fase === 'invio', 'Invio…', 'Invia')}
                  </button>
                </div>
              </>
            ) : (
              <>
                <div className="popup-centrale-titolo" style={{ fontSize: 20, textAlign: 'center', marginBottom: 12 }}>
                  {popUpInvia.fase === 'esito' ? 'Invio completato' : 'Invio non riuscito'}
                </div>
                <div role={popUpInvia.fase === 'errore' ? 'alert' : undefined} className="popup-centrale-sottotitolo" style={{ fontSize: 15, lineHeight: 1.45, textAlign: 'center', marginTop: 0, marginBottom: 20 }}>{popUpInvia.testo}</div>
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
