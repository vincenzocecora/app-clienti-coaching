'use client';

import { useEffect, useRef, useState } from 'react';
import { useParams, useRouter } from 'next/navigation';
import { supabase } from '../../../../lib/supabase';
import { sessioneCorrente, esci } from '../../../../lib/auth';
import { salvaCache, leggiCache, accoda } from '../../../../lib/offline';
import { pulisciScheda, formattaData, ordinaSchedePerDataProgrammazione } from '../../../../lib/scheda';
import { diarioCanonico, nuovaMetaDiario, revisioneDiario } from '../../../../lib/diario-condiviso';
import { dataDaIso, dataIsoValida, oraValidaOvuota } from '../../../../lib/date-orari';
import SchedaView from '../../../../components/SchedaView';
import TimerAllenamento from '../../../../components/TimerAllenamento';
import GeneratoreAlimentare from '../../../../components/GeneratoreAlimentare';
import CalcolatriceMacro from '../../../../components/CalcolatriceMacro';
import DatabaseAlimenti from '../../../../components/DatabaseAlimenti';
import Contatti from '../../../../components/Contatti';
import FiligranaLogo from '../../../../components/FiligranaLogo';
import PulsanteRefresh from '../../../../components/PulsanteRefresh';
import { caricaTutteLeRighe } from '../../../../lib/paginazione-supabase';
import { risolutoreAlimenti, unisciDatabaseAlimenti } from '../../../../lib/alimenti';
import { giornataPerDiario, giornataRinominata, giornateSalvateCanoniche, normalizzaGiornataSalvata, normalizzaGiornateSalvate, nuovaMetaGiornateSalvate, revisioneGiornateSalvate } from '../../../../lib/giornate-salvate';
import { avvisaCoach } from '../../../../lib/notifica-coach-client';
import {
  alimentiPersonalizzatiCanonici,
  normalizzaAlimentiPersonalizzati,
  nuovaMetaAlimentiPersonalizzati,
  revisioneAlimentiPersonalizzati,
} from '../../../../lib/alimenti-personalizzati';

export default function SchedaCliente() {
  const params = useParams();
  const router = useRouter();
  const [dati, setDati] = useState(null);
  const [userId, setUserId] = useState(null);
  const [errore, setErrore] = useState('');
  const [salvataggio, setSalvataggio] = useState('');
  const [modificato, setModificato] = useState(false);
  const [bloccoScaduto, setBloccoScaduto] = useState(false);
  const baseUpdatedAtRef = useRef(null);
  // Tutte le schede del cliente: il diario Calcolatrice è unico e
  // condiviso, la stessa copia va propagata a ogni programmazione.
  const schedeRef = useRef([]);
  // Tutte le programmazioni del cliente: servono alla Calcolatrice
  // per il target macro del periodo della data selezionata.
  const [schedeCliente, setSchedeCliente] = useState([]);
  const condivisiDaSincronizzareRef = useRef(false);
  const salvataggioInCorsoRef = useRef(null);
  const salvataggioDaRipetereRef = useRef(false);
  // Feedback macro nuovi in attesa di banner al coach: si avvisa
  // solo dopo che il salvataggio online li ha scritti sul server.
  const feedbackDaNotificareRef = useRef([]);
  // Sezione aperta: null = menu della scheda, altrimenti 'dati' | 'macro' | 'allenamento'.
  const [sezione, setSezione] = useState(null);
  // La sezione aperta sta anche nell'indirizzo (?sezione=...), così
  // ricaricando la pagina si resta nella sezione aperta.
  const apriSezione = (nome) => {
    setSezione(nome);
    const url = new URL(window.location.href);
    if (nome) url.searchParams.set('sezione', nome);
    else url.searchParams.delete('sezione');
    window.history.replaceState(null, '', url);
  };
  useEffect(() => {
    const nome = new URLSearchParams(window.location.search).get('sezione');
    if (['dati', 'macro', 'allenamento', 'consigli', 'generatore', 'calcolatrice'].includes(nome)) setSezione(nome);
  }, []);
  // Dati più recenti, sempre aggiornati: salva() deve leggere da qui,
  // mai da una closure di un timer creato con dati vecchi (stesso
  // meccanismo della pagina coach).
  const datiRef = useRef(null);
  useEffect(() => { datiRef.current = dati; }, [dati]);

  useEffect(() => {
    sessioneCorrente().then(async ({ user, profile }) => {
      if (!user || !profile || profile.ruolo !== 'cliente' || profile.stato !== 'approved') {
        router.replace('/login');
        return;
      }
      setUserId(user.id);
      // RLS garantisce che un cliente legga solo le proprie schede: la query
      // è filtrata anche per cliente_id, così un ID indovinato non mostra nulla.
      let data = null;
      let tutte = null;
      try {
        const r = await supabase.from('schede').select('*').eq('id', params.id).eq('cliente_id', user.id).maybeSingle();
        if (!r.error) data = r.data;
        const rt = await caricaTutteLeRighe(() => supabase.from('schede').select('*').eq('cliente_id', user.id).order('updated_at', { ascending: false }).order('id', { ascending: false }));
        if (!rt.error) tutte = rt.data;
      } catch { /* offline: snapshot */ }
      if (!(data && tutte)) {
        tutte = leggiCache(`cliente:${user.id}`)?.schede || [];
        data = tutte.find((x) => String(x.id) === String(params.id)) || data;
      }
      if (data && !(tutte || []).some((x) => String(x.id) === String(data.id))) tutte = [data, ...(tutte || [])];
      if (!data) { setErrore('Scheda non trovata.'); return; }
      baseUpdatedAtRef.current = data.updated_at || null;
      // Una scheda nel Cestino non è visibile al cliente, nemmeno
      // aprendo il link diretto.
      if (data.dati?.cestinata) { setErrore('Scheda non trovata.'); return; }
      // Regola rinnovo solo sulla programmazione più recente: se quella
      // è scaduta (check + 10 giorni), sono bloccate anche tutte le
      // vecchie; se l'ultima è attiva o senza data check, il cliente
      // naviga liberamente anche nelle vecchie programmazioni.
      const ordinate = ordinaSchedePerDataProgrammazione(
        (tutte || []).filter((x) => !x.dati?.cestinata)
      );
      const ultima = ordinate[0];
      const dataCheckUltima = dataDaIso(ultima?.dati?.prossimoCheck?.data);
      if (dataCheckUltima) {
        const scadenza = new Date(dataCheckUltima.getFullYear(), dataCheckUltima.getMonth(), dataCheckUltima.getDate() + 10);
        const oggi = new Date(); oggi.setHours(0, 0, 0, 0);
        setBloccoScaduto(oggi > scadenza);
      }
      // Diario unico del cliente: migrazione/unione dei diari delle
      // singole programmazioni (o copia con revisione più alta) e
      // stessa copia in ogni scheda, Cestino incluso, così al
      // ripristino non ricompaiono alimenti già eliminati. Gli
      // alimenti sono condivisi, ma ogni giornata conserva lo
      // snapshot macro del suo periodo: settembre resta settembre
      // anche aprendo il diario dalla programmazione di dicembre.
      const priorita = [
        ...ordinaSchedePerDataProgrammazione((tutte || []).filter((x) => !x.dati?.cestinata)),
        ...ordinaSchedePerDataProgrammazione((tutte || []).filter((x) => x.dati?.cestinata)),
      ];
      const canonico = diarioCanonico(priorita);
      // Anche gli alimenti creati dal cliente sono unici per cliente:
      // stessa copia in ogni programmazione, precedenti e successive,
      // Cestino incluso, con revisione anti-resurrezione.
      const personalizzatiCanonici = alimentiPersonalizzatiCanonici(priorita);
      const giornateCanoniche = giornateSalvateCanoniche(priorita, risolutoreAlimenti(unisciDatabaseAlimenti(personalizzatiCanonici.alimenti, [])));
      const condivisi = {
        diarioAlimentare: canonico.diario,
        diarioAlimentareMeta: canonico.meta,
        alimentiPersonalizzati: personalizzatiCanonici.alimenti,
        alimentiPersonalizzatiMeta: personalizzatiCanonici.meta,
        giornateAlimentari: giornateCanoniche.giornate,
        giornateAlimentariMeta: giornateCanoniche.meta,
      };
      schedeRef.current = (tutte || []).map((x) => ({
        ...x,
        dati: { ...(x.dati || {}), ...condivisi },
      }));
      setSchedeCliente(schedeRef.current);
      salvaCache(`cliente:${user.id}`, { ...(leggiCache(`cliente:${user.id}`) || {}), schede: schedeRef.current });
      setDati({ ...data.dati, ...condivisi });
      if (canonico.daPropagare || personalizzatiCanonici.daPropagare || giornateCanoniche.daPropagare) {
        condivisiDaSincronizzareRef.current = true;
        setModificato(true);
      }
    });
  }, [params.id, router]);

  // Propaga le copie canoniche condivise (diario e alimenti creati)
  // alle altre programmazioni del cliente: si rilegge ogni scheda e
  // si sostituiscono solo quelle parti, senza toccare il resto
  // (modifiche del coach incluse). Se sul server una parte ha già
  // una revisione più alta non si sovrascrive: quella copia vince
  // al prossimo caricamento. Offline o in errore la propagazione va
  // in coda come le altre modifiche, una voce per scheda.
  const sincronizzaCondivisiAltreSchede = async (condivisi) => {
    const altre = schedeRef.current.filter((x) => String(x.id) !== String(params.id));
    for (const scheda of altre) {
      const accodaScheda = () => accoda({
        tipo: 'scheda-cliente',
        schedaId: scheda.id,
        clienteId: userId,
        dati: pulisciScheda({ ...(scheda.dati || {}), ...condivisi }),
        baseUpdatedAt: scheda.updated_at || null,
      });
      if (!navigator.onLine) { accodaScheda(); continue; }
      let riuscita = false;
      for (let tentativo = 0; tentativo < 2 && !riuscita; tentativo += 1) {
        try {
          const { data: attuale, error: erroreLettura } = await supabase
            .from('schede').select('dati, updated_at')
            .eq('id', scheda.id).eq('cliente_id', userId).maybeSingle();
          if (erroreLettura || !attuale) break;
          const datiAggiornati = { ...(attuale.dati || {}) };
          let daScrivere = false;
          if (revisioneDiario(attuale.dati) <= (condivisi.diarioAlimentareMeta?.revisione || 0)) {
            datiAggiornati.diarioAlimentare = condivisi.diarioAlimentare;
            datiAggiornati.diarioAlimentareMeta = condivisi.diarioAlimentareMeta;
            daScrivere = true;
          }
          if (revisioneAlimentiPersonalizzati(attuale.dati) <= (condivisi.alimentiPersonalizzatiMeta?.revisione || 0)) {
            datiAggiornati.alimentiPersonalizzati = condivisi.alimentiPersonalizzati;
            datiAggiornati.alimentiPersonalizzatiMeta = condivisi.alimentiPersonalizzatiMeta;
            daScrivere = true;
          }
          if (revisioneGiornateSalvate(attuale.dati) <= (condivisi.giornateAlimentariMeta?.revisione || 0)) {
            datiAggiornati.giornateAlimentari = condivisi.giornateAlimentari;
            datiAggiornati.giornateAlimentariMeta = condivisi.giornateAlimentariMeta;
            daScrivere = true;
          }
          if (!daScrivere) { riuscita = true; break; }
          let query = supabase.from('schede')
            .update({ dati: datiAggiornati, updated_at: new Date().toISOString() })
            .eq('id', scheda.id).eq('cliente_id', userId);
          if (attuale.updated_at) query = query.eq('updated_at', attuale.updated_at);
          const { data: aggiornate, error } = await query.select('id');
          if (!error && aggiornate?.length) riuscita = true;
          else if (error) break;
          // Nessuna riga aggiornata: la scheda è cambiata nel
          // frattempo, si rilegge e si riprova una volta.
        } catch { break; }
      }
      if (!riuscita) accodaScheda();
    }
    schedeRef.current = schedeRef.current.map((x) => ({
      ...x,
      dati: { ...(x.dati || {}), ...condivisi },
    }));
    const cache = leggiCache(`cliente:${userId}`);
    if (cache?.schede) {
      salvaCache(`cliente:${userId}`, {
        ...cache,
        schede: cache.schede.map((x) => ({
          ...x,
          dati: { ...(x.dati || {}), ...condivisi },
        })),
      });
    }
  };

  const salvaInterno = async () => {
    const snapshot = datiRef.current;
    if (!snapshot || !userId) return;
    setSalvataggio('Salvataggio…');
    let pulita = pulisciScheda(snapshot);
    const sincronizzaCondivisi = condivisiDaSincronizzareRef.current;
    condivisiDaSincronizzareRef.current = false;
    const condivisiDa = (d) => ({
      diarioAlimentare: d.diarioAlimentare,
      diarioAlimentareMeta: d.diarioAlimentareMeta,
      alimentiPersonalizzati: d.alimentiPersonalizzati,
      alimentiPersonalizzatiMeta: d.alimentiPersonalizzatiMeta,
      giornateAlimentari: d.giornateAlimentari,
      giornateAlimentariMeta: d.giornateAlimentariMeta,
    });
    // Snapshot locale sempre aggiornato: riaprendo offline si vede l'ultima versione.
    const cache = leggiCache(`cliente:${userId}`);
    if (cache?.schede) salvaCache(`cliente:${userId}`, { ...cache, schede: cache.schede.map((x) => (String(x.id) === String(params.id) ? { ...x, dati: pulita } : { ...x, dati: { ...(x.dati || {}), ...condivisiDa(pulita) } })) });
    schedeRef.current = schedeRef.current.map((x) => (String(x.id) === String(params.id) ? { ...x, dati: pulita } : { ...x, dati: { ...(x.dati || {}), ...condivisiDa(pulita) } }));
    let error = null;
    if (!navigator.onLine) {
      accoda({ tipo: 'scheda-cliente', schedaId: params.id, clienteId: userId, dati: pulita, baseUpdatedAt: baseUpdatedAtRef.current });
      error = 'offline';
    } else {
      // Conflitto sicuro: se sul server il diario ha una revisione
      // più alta (altro dispositivo), quella copia non si
      // sovrascrive e viene adottata anche qui.
      try {
        const { data: attuale } = await supabase.from('schede').select('dati, updated_at').eq('id', params.id).eq('cliente_id', userId).maybeSingle();
        if (attuale) {
          let adottati = false;
          if (revisioneDiario(attuale.dati) > revisioneDiario(pulita)) {
            pulita = { ...pulita, diarioAlimentare: attuale.dati.diarioAlimentare || {}, diarioAlimentareMeta: attuale.dati.diarioAlimentareMeta };
            adottati = true;
          }
          if (revisioneAlimentiPersonalizzati(attuale.dati) > revisioneAlimentiPersonalizzati(pulita)) {
            pulita = {
              ...pulita,
              alimentiPersonalizzati: attuale.dati.alimentiPersonalizzati || [],
              alimentiPersonalizzatiMeta: attuale.dati.alimentiPersonalizzatiMeta,
            };
            adottati = true;
          }
          if (revisioneGiornateSalvate(attuale.dati) > revisioneGiornateSalvate(pulita)) {
            pulita = {
              ...pulita,
              giornateAlimentari: attuale.dati.giornateAlimentari || [],
              giornateAlimentariMeta: attuale.dati.giornateAlimentariMeta,
            };
            adottati = true;
          }
          if (adottati && datiRef.current === snapshot) {
            setDati({ ...snapshot, ...condivisiDa(pulita) });
          }
        }
      } catch { /* lettura fallita: si salva come prima, la coda protegge in caso di errore */ }
      ({ error } = await supabase.from('schede').update({ dati: pulita, updated_at: new Date().toISOString() }).eq('id', params.id).eq('cliente_id', userId));
      if (error) accoda({ tipo: 'scheda-cliente', schedaId: params.id, clienteId: userId, dati: pulita, baseUpdatedAt: baseUpdatedAtRef.current });
    }
    if (sincronizzaCondivisi) {
      await sincronizzaCondivisiAltreSchede(condivisiDa(pulita));
    }
    if (error) {
      setSalvataggio('Offline: modifiche salvate sul telefono, sincronizzate al ritorno della rete.');
      if (datiRef.current === snapshot) setModificato(false); else setModificato(true);
    }
    else {
      // Banner coach per i feedback macro contenuti in questo
      // salvataggio (quelli aggiunti nel frattempo aspettano il
      // prossimo autosave). Fallimento transitorio: coda offline.
      const idsSalvati = new Set((pulita.feedbackMacro || []).map((f) => f?.id).filter(Boolean));
      const daNotificare = feedbackDaNotificareRef.current.filter((id) => idsSalvati.has(id));
      if (daNotificare.length) {
        feedbackDaNotificareRef.current = feedbackDaNotificareRef.current
          .filter((id) => !daNotificare.includes(id));
        for (const feedbackId of daNotificare) {
          const payload = { tipo: 'feedback-macro', schedaId: params.id, feedbackId };
          if (!(await avvisaCoach(payload, userId))) {
            accoda({ tipo: 'notifica-coach', clienteId: userId, tipoEvento: 'feedback-macro', schedaId: params.id, feedbackId });
          }
        }
      }
      setSalvataggio('Kg e rep chiuse salvati.');
      // Non fare setDati(pulita): lo stato locale resta com'è.
      // Se i dati sono cambiati durante il salvataggio, resta
      // modificato così parte un altro autosave con i dati nuovi.
      if (datiRef.current === snapshot) setModificato(false);
      else setModificato(true);
    }
  };

  // Salvataggi serializzati: autosave e pull-refresh in
  // parallelo potevano scrivere snapshot vecchi sopra quelli nuovi.
  // Se arriva una richiesta durante un salvataggio, alla fine si
  // ripete una volta con i dati più recenti.
  const salva = () => {
    if (salvataggioInCorsoRef.current) {
      salvataggioDaRipetereRef.current = true;
      return salvataggioInCorsoRef.current;
    }
    const lavoro = (async () => {
      do {
        salvataggioDaRipetereRef.current = false;
        await salvaInterno();
      } while (salvataggioDaRipetereRef.current);
    })().finally(() => { salvataggioInCorsoRef.current = null; });
    salvataggioInCorsoRef.current = lavoro;
    return lavoro;
  };

  // Salvataggio automatico 2 secondi dopo l'ultima modifica.
  // Dipende da dati e modificato: ogni battitura azzera e riavvia il timer.
  useEffect(() => {
    if (!modificato || !dati) return;
    const t = setTimeout(salva, 2000);
    return () => clearTimeout(t);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [dati, modificato]);

  // Pull-to-refresh (anche in Calcolatrice e Generatore): salva subito
  // le modifiche in attesa e fai aspettare il reload, così i dati
  // inseriti non si perdono mai con l'aggiornamento della pagina.
  useEffect(() => {
    const gestisci = (e) => {
      if (modificato && datiRef.current) e.detail.promessa = salva();
    };
    window.addEventListener('prima-pull-refresh', gestisci);
    return () => window.removeEventListener('prima-pull-refresh', gestisci);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [modificato, userId]);

  // Solo i Kg: aggiorna dati.programmi[pi].esercizi[ei].kg nello stato
  // locale; nient'altro della scheda è modificabile da qui.
  const aggiornaKg = (pi, ei, nuovoKg, settimana = 1) => {
    const base = datiRef.current || dati;
    if (!base) return;
    const programmi = (base.programmi || []).map((pr, k) =>
      k === pi ? { ...pr, esercizi: (pr.esercizi || []).map((e, j) => (j === ei ? { ...e, ...(settimana === 1 ? { kg: nuovoKg } : {}), settimane: { ...(e.settimane || {}), [settimana]: { ...(e.settimane?.[settimana] || {}), kg: nuovoKg } } } : e)) } : pr,
    );
    setDati({ ...base, programmi });
    setModificato(true);
  };

  // Come i Kg: aggiorna dati.programmi[pi].esercizi[ei].repChiuse
  // nello stato locale, con lo stesso autosave a 2 secondi.
  const aggiornaRepChiuse = (pi, ei, nuoveRep, settimana = 1) => {
    const base = datiRef.current || dati;
    if (!base) return;
    const programmi = (base.programmi || []).map((pr, k) =>
      k === pi ? { ...pr, esercizi: (pr.esercizi || []).map((e, j) => (j === ei ? { ...e, ...(settimana === 1 ? { repChiuse: nuoveRep } : {}), settimane: { ...(e.settimane || {}), [settimana]: { ...(e.settimane?.[settimana] || {}), repChiuse: nuoveRep } } } : e)) } : pr,
    );
    setDati({ ...base, programmi });
    setModificato(true);
  };

  const aggiornaNota = (pi, testo, settimana) => {
    const base = datiRef.current || dati;
    if (!base) return;
    const programmi = (base.programmi || []).map((pr, k) => k === pi ? { ...pr, noteGenerali: [...(pr.noteGenerali || []), { settimana, testo }] } : pr);
    setDati({ ...base, programmi });
    setModificato(true);
  };

  const eliminaNota = (pi, i) => {
    const base = datiRef.current || dati;
    if (!base) return;
    const programmi = (base.programmi || []).map((pr, k) => k === pi ? { ...pr, noteGenerali: (pr.noteGenerali || []).filter((_, j) => j !== i) } : pr);
    setDati({ ...base, programmi });
    setModificato(true);
  };

  const aggiornaFeedbackMacro = (testo, settimana) => {
    const base = datiRef.current || dati;
    if (!base) return;
    // Id proprio per feedback: serve al banner coach anti-duplicati
    // e a ritrovarlo anche se altri feedback vengono eliminati.
    const id = window.crypto?.randomUUID
      ? window.crypto.randomUUID()
      : 'xxxxxxxx-xxxx-4xxx-yxxx-xxxxxxxxxxxx'.replace(/[xy]/g, (c) => {
        const r = Math.floor(Math.random() * 16);
        return (c === 'x' ? r : (r & 0x3) | 0x8).toString(16);
      });
    feedbackDaNotificareRef.current = [...feedbackDaNotificareRef.current, id];
    setDati({ ...base, feedbackMacro: [...(base.feedbackMacro || []), { id, settimana, testo }] });
    setModificato(true);
  };
  const eliminaFeedbackMacro = (i) => {
    const base = datiRef.current || dati;
    if (!base) return;
    const eliminatoId = (base.feedbackMacro || [])[i]?.id;
    if (eliminatoId) {
      feedbackDaNotificareRef.current = feedbackDaNotificareRef.current
        .filter((id) => id !== eliminatoId);
    }
    setDati({ ...base, feedbackMacro: (base.feedbackMacro || []).filter((_, j) => j !== i) });
    setModificato(true);
  };
  const aggiornaDiarioAlimentare = (diarioAlimentare) => {
    const base = datiRef.current || dati;
    if (!base) return;
    // Ogni modifica al diario alza la revisione e va propagata a
    // tutte le programmazioni del cliente al salvataggio.
    const diarioAlimentareMeta = nuovaMetaDiario(base.diarioAlimentareMeta);
    schedeRef.current = schedeRef.current.map((x) => ({
      ...x,
      dati: { ...(x.dati || {}), diarioAlimentare, diarioAlimentareMeta },
    }));
    condivisiDaSincronizzareRef.current = true;
    setDati({ ...base, diarioAlimentare, diarioAlimentareMeta });
    setModificato(true);
  };
  const aggiornaAlimentiPersonalizzati = (elenco) => {
    const base = datiRef.current || dati;
    if (!base) return;
    // Creazione, modifica ed eliminazione valgono in tutte le
    // programmazioni del cliente: revisione nuova e propagazione
    // al salvataggio, come il diario condiviso.
    const alimentiPersonalizzati = normalizzaAlimentiPersonalizzati(elenco);
    const alimentiPersonalizzatiMeta = nuovaMetaAlimentiPersonalizzati(base.alimentiPersonalizzatiMeta);
    schedeRef.current = schedeRef.current.map((x) => ({
      ...x,
      dati: { ...(x.dati || {}), alimentiPersonalizzati, alimentiPersonalizzatiMeta },
    }));
    condivisiDaSincronizzareRef.current = true;
    setDati({ ...base, alimentiPersonalizzati, alimentiPersonalizzatiMeta });
    setModificato(true);
  };
  // Handler giornate salvate condivisi e nominati: Generatore e
  // Calcolatrice ricevono gli stessi, giornate uniche per cliente
  // in tutte le programmazioni, con lo stesso schema unico
  // (snapshot nutrizionale + grammi esatti) normalizzato qui una
  // volta sola, anche per le vecchie giornate senza snapshot.
  const risolviAlimentoScheda = (base) => risolutoreAlimenti(
    unisciDatabaseAlimenti(base?.alimentiPersonalizzati || [], []),
  );
  const aggiornaGiornateSalvate = (elenco) => {
    const base = datiRef.current || dati;
    if (!base) return;
    const giornateAlimentari = normalizzaGiornateSalvate(elenco, risolviAlimentoScheda(base));
    const giornateAlimentariMeta = nuovaMetaGiornateSalvate(base.giornateAlimentariMeta);
    schedeRef.current = schedeRef.current.map((x) => ({
      ...x,
      dati: { ...(x.dati || {}), giornateAlimentari, giornateAlimentariMeta },
    }));
    condivisiDaSincronizzareRef.current = true;
    setDati({ ...base, giornateAlimentari, giornateAlimentariMeta });
    setModificato(true);
  };
  const salvaGiornataSalvata = (giornata) => {
    const base = datiRef.current || dati;
    if (!base) return;
    aggiornaGiornateSalvate([...(base.giornateAlimentari || []), giornata]);
  };
  const eliminaGiornataSalvata = (indice) => {
    const base = datiRef.current || dati;
    if (!base) return;
    aggiornaGiornateSalvate((base.giornateAlimentari || []).filter((_, j) => j !== indice));
  };
  const rinominaGiornataSalvata = (indice, nome) => {
    const base = datiRef.current || dati;
    if (!base) return;
    // Rinomina: solo il titolo, la riga macro collegata resta.
    aggiornaGiornateSalvate((base.giornateAlimentari || []).map((g, j) => (j === indice ? giornataRinominata(g, nome) : g)));
  };
  const salvaGiornataNelDiario = (giornata, data) => {
    const base = datiRef.current || dati;
    if (!base || !dataIsoValida(data)) return;
    const diario = { ...(base.diarioAlimentare || {}) };
    diario[data] = giornataPerDiario(giornata, risolviAlimentoScheda(base));
    aggiornaDiarioAlimentare(diario);
  };

  if (errore) return <div className="errore">{errore}</div>;
  if (!dati) return <p>Caricamento…</p>;

  // Blocco calcolato solo sull'ultima programmazione: se attivo,
  // vale per tutte le programmazioni del cliente.
  if (bloccoScaduto) {
    return (
      <div style={{ textAlign: 'center', padding: '36px 18px 24px', position: 'relative', zIndex: 1 }}>
        <FiligranaLogo />
        <h1 style={{ color: '#4d0000', fontSize: 28, lineHeight: 1.2, margin: '0 0 18px' }}>PROGRAMMAZIONE<br />SCADUTA</h1>
        <p style={{ fontSize: 16, lineHeight: 1.55, color: '#333', maxWidth: 420, margin: '0 auto 26px' }}>
          Sono passati più di 10 giorni dalla data del tuo check.<br />
          Contatta il coach per fissare il nuovo check e riattivare la tua programmazione.
        </p>
        <a href="https://wa.me/393468272627" style={{ display: 'inline-block', background: 'linear-gradient(90deg,#3a0000 0%,#4d0000 22%,#4d0000 78%,#3a0000 100%)', color: '#fff', textDecoration: 'none', fontWeight: 700, borderRadius: 8, padding: '12px 22px', marginBottom: 18 }}>WhatsApp 346 82 72 627</a>
        <Contatti centro />
        <div style={{ marginTop: 26 }}>
          <button type="button" className="btn secondario" onClick={esci}>Esci</button>
        </div>
      </div>
    );
  }

  // Vista di una sezione: pagina nuova a tutto schermo, stessa grafica.
  if (sezione) {
    const numeri = { dati: [1], macro: [2, 3], allenamento: [4, 5, 6, 7] };
    return (
      <div style={{ position: 'fixed', inset: 0, zIndex: 100, overflowY: 'auto', background: 'linear-gradient(90deg,#bebebe 0%,#fff 22%,#fff 78%,#bebebe 100%)' }}>
        <FiligranaLogo />
        <div className="no-stampa" data-barra-sezione="1" style={{ background: 'linear-gradient(90deg,#3a0000 0%,#4d0000 22%,#4d0000 78%,#3a0000 100%)', padding: '10px 12px', display: 'flex', justifyContent: 'space-between', alignItems: 'center', position: 'sticky', top: 0, zIndex: 5 }}>
          <button type="button" onClick={() => apriSezione(null)} style={{ background: 'none', border: 'none', color: '#fff', fontWeight: 700, fontSize: 14, cursor: 'pointer', padding: 0 }}>‹ Indietro</button>
          {sezione === 'allenamento' && <TimerAllenamento />}
          <PulsanteRefresh style={{ background: 'none', border: 'none', color: '#fff', fontWeight: 700, fontSize: 16, cursor: 'pointer', padding: 0 }} />
        </div>
        <div style={{ maxWidth: 960, margin: '0 auto', padding: '12px 12px 24px', position: 'relative' }}>
          <NomeData dati={dati} destra={sezione === 'generatore' ? (
            <button type="button" data-bounce="1" onClick={() => window.dispatchEvent(new Event('generatore-reset'))} style={{ background: 'linear-gradient(90deg,#3a0000 0%,#4d0000 22%,#4d0000 78%,#3a0000 100%)', color: '#fff', border: 'none', borderRadius: 8, padding: '10px 18px', fontWeight: 800, fontSize: 14, cursor: 'pointer', flexShrink: 0 }}>Reset</button>
          ) : null} />
          {sezione === 'consigli' ? <ConsigliElenchi dati={dati} chiaveCondivisa={userId} onAlimentiPersonalizzati={aggiornaAlimentiPersonalizzati} /> : sezione === 'generatore' ? <GeneratoreAlimentare dati={dati} chiaveCondivisa={userId} onAlimentiPersonalizzati={aggiornaAlimentiPersonalizzati} onSalvaGiornata={salvaGiornataSalvata} onSalvaDiario={salvaGiornataNelDiario} onRinominaGiornata={rinominaGiornataSalvata} onEliminaGiornata={eliminaGiornataSalvata} /> : sezione === 'calcolatrice' ? <CalcolatriceMacro dati={dati} schedeCliente={schedeCliente} chiaveCondivisa={userId} onChange={aggiornaDiarioAlimentare} onAlimentiPersonalizzati={aggiornaAlimentiPersonalizzati} onSalvaGiornata={salvaGiornataSalvata} onRinominaGiornata={rinominaGiornataSalvata} onEliminaGiornata={eliminaGiornataSalvata} onSalvaDiario={salvaGiornataNelDiario} /> : (
            <>
              {sezione === 'allenamento' && (
                <>
                  {salvataggio && (
                    <div className="no-stampa" style={{ marginBottom: 12 }}>
                      <span className="etichetta">{salvataggio}</span>
                    </div>
                  )}
                  <p className="messaggio no-stampa" style={{ background: '#6b0f0f', borderColor: '#ccc' }}>
                    • Segna i carichi e le ripetizioni chiuse (Kg; Rep chiuse) nella settimana di riferimento tramite la barra selettrice (Seleziona settimana).<hr style={{ border: 'none', borderTop: '1px solid #ccc', margin: '10px -9px' }} />
                    • Usa la sezione "Note generali" per appuntare tutto ciò che ti interessa; ogni nota verrà salvata con un riferimento alla settimana in corso.<hr style={{ border: 'none', borderTop: '1px solid #ccc', margin: '10px -9px' }} />
                    • Per vedere il resto dei testi, scorri col dito sui riquadri.<hr style={{ border: 'none', borderTop: '1px solid #ccc', margin: '10px -9px' }} />
                    • Una volta segnato un carico o le rep, il file si salva da solo.
                  </p>
                </>
              )}
              <SchedaView dati={dati} programmiPrecedenti={(() => { const ordinate = ordinaSchedePerDataProgrammazione((schedeCliente || []).filter((x) => !x.dati?.cestinata)); const idx = ordinate.findIndex((x) => String(x.id) === String(params.id)); return idx >= 0 && ordinate[idx + 1] ? (ordinate[idx + 1].dati?.programmi || []) : []; })()} datiPrecedenti={(() => { const ordinate = ordinaSchedePerDataProgrammazione((schedeCliente || []).filter((x) => !x.dati?.cestinata)); const idx = ordinate.findIndex((x) => String(x.id) === String(params.id)); return idx >= 0 && ordinate[idx + 1] ? ordinate[idx + 1].dati : null; })()} onKgChange={sezione === 'allenamento' ? aggiornaKg : undefined} onRepChiuseChange={sezione === 'allenamento' ? aggiornaRepChiuse : undefined} onNotaChange={sezione === 'allenamento' ? aggiornaNota : undefined} onEliminaNota={sezione === 'allenamento' ? eliminaNota : undefined} onFeedbackMacro={sezione === 'macro' ? aggiornaFeedbackMacro : undefined} onEliminaFeedbackMacro={sezione === 'macro' ? eliminaFeedbackMacro : undefined} sezioni={numeri[sezione]} senzaIntestazione />
            </>
          )}
        </div>
      </div>
    );
  }

  // Menu della scheda: tre bottoni affiancati + prossimo check sotto.
  return (
    <div>
      <FiligranaLogo />
      <div className="no-stampa" style={{ position: 'relative', zIndex: 1 }}>
        <div style={{ display: 'flex', gap: 8, marginBottom: 16, flexWrap: 'wrap', alignItems: 'center', justifyContent: 'space-between' }}>
          <button className="btn secondario" style={{ background: 'transparent', height: 30, minHeight: 30, padding: '4px 12px', fontSize: 12, display: 'inline-flex', alignItems: 'center' }} onClick={() => router.push('/cliente')}>← TORNA AD HOME</button>
          <button type="button" data-bounce="1" aria-label="Vai a INFO" onClick={() => router.push('/info')} style={{ flex: 1, textAlign: 'center', lineHeight: 1.05, background: 'transparent', border: 'none', padding: 0, cursor: 'pointer' }}><div style={{ fontSize: 17, fontWeight: 800, letterSpacing: 0.5, background: 'linear-gradient(90deg,#2d0000,#6e0000,#2d0000)', WebkitBackgroundClip: 'text', backgroundClip: 'text', color: 'transparent' }}>VINCENZO CECORA</div><div style={{ fontSize: 13, fontWeight: 800, letterSpacing: 2, background: 'linear-gradient(90deg,#787878,#d2d2d2,#787878)', WebkitBackgroundClip: 'text', backgroundClip: 'text', color: 'transparent' }}>APP COACHING</div></button>
          <div style={{ display: 'flex', gap: 6, alignItems: 'center' }}>
            <PulsanteRefresh style={{ background: 'linear-gradient(90deg,#3a0000 0%,#4d0000 22%,#4d0000 78%,#3a0000 100%)', color: '#fff', border: 'none', borderRadius: 6, padding: '4px 8px', fontWeight: 700, fontSize: 12, cursor: 'pointer', display: 'inline-flex', alignItems: 'center' }} />
          </div>
        </div>
        <div aria-hidden="true" style={{ height: 10, background: 'linear-gradient(90deg,#d9d9d9 0%,#ffffff 50%,#d9d9d9 100%)', margin: '0 -12px 12px' }} />
        <div style={{ display: 'flex', gap: 8, marginBottom: 12 }}>
          {[
            { sezione: 'consigli', testo: <>Consigli<br />Elenchi</>, icona: <IconaPagina /> },
            { sezione: 'generatore', testo: <>Generatore<br />alimentare</>, icona: <IconaSpiaMotore /> },
            { sezione: 'calcolatrice', testo: <>Calcolatrice<br />macro</>, icona: <IconaCalcolatrice /> },
          ].map(({ sezione: nomeSezione, testo, icona }) => (
            <div key={nomeSezione} style={{ flex: 1, minWidth: 0, display: 'flex', flexDirection: 'column', alignItems: 'center' }}>
              <button type="button" data-bounce="1" onClick={() => apriSezione(nomeSezione)} style={{ width: '100%', minWidth: 0, background: 'linear-gradient(90deg,#3a0000 0%,#4d0000 22%,#4d0000 78%,#3a0000 100%)', color: '#fff', border: 'none', borderRadius: 6, padding: '6px 2px', fontWeight: 700, fontSize: 12, cursor: 'pointer' }}>{testo}</button>
              <div aria-hidden="true" style={{ height: 24, marginTop: 2, display: 'flex', alignItems: 'flex-start', justifyContent: 'center', color: '#4d0000', pointerEvents: 'none' }}>{icona}</div>
            </div>
          ))}
        </div>
        <div aria-hidden="true" style={{ height: 10, background: 'linear-gradient(90deg,#d9d9d9 0%,#ffffff 50%,#d9d9d9 100%)', margin: '0 -12px 12px' }} />
        <NomeData dati={dati} centro />
        <div style={{ display: 'flex', gap: 8, alignItems: 'flex-start' }}>
          {[
            { sezione: 'dati', testo: 'Dati', icona: <IconaGrafico /> },
            { sezione: 'macro', testo: <>Macro &amp;<br />Integrazione</>, icona: <IconaPiatto /> },
            { sezione: 'allenamento', testo: 'Allenamento', icona: <IconaBilanciere /> },
          ].map(({ sezione: nomeSezione, testo, icona }) => (
            <div key={nomeSezione} style={{ flex: 1, minWidth: 0, aspectRatio: '1 / 1', position: 'relative' }}>
              <button type="button" data-bounce="1" onClick={() => apriSezione(nomeSezione)} style={{ position: 'absolute', inset: 0, width: '100%', height: '100%', minWidth: 0, minHeight: 0, background: 'linear-gradient(90deg,#3a0000 0%,#4d0000 22%,#4d0000 78%,#3a0000 100%)', color: '#fff', border: 'none', outline: 'none', boxShadow: '0 3px 8px rgba(0,0,0,.28)', borderRadius: '50%', padding: '10% 4% 8%', fontWeight: 700, fontSize: 'clamp(11px, 3.6vw, 15px)', lineHeight: 1.12, cursor: 'pointer', display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center', gap: '5%' }}>
                <span aria-hidden="true" style={{ width: '72%', flex: '0 1 48%', minHeight: 0, display: 'flex', alignItems: 'center', justifyContent: 'center', filter: 'drop-shadow(1.5px 2px 1px rgba(0,0,0,.55))' }}>{icona}</span>
                <span style={{ flex: '0 0 auto' }}>{testo}</span>
              </button>
            </div>
          ))}
        </div>
        <div style={{ marginTop: 16 }}>
          <div aria-hidden="true" style={{ height: 10, background: 'linear-gradient(90deg,#d9d9d9 0%,#ffffff 50%,#d9d9d9 100%)', margin: '0 -12px 12px' }} />
          {(dati.prossimoCheck?.data || dati.prossimoCheck?.ora) && (
            <div style={{ textAlign: 'center' }}>
              <div style={{ fontSize: 17, fontWeight: 800, letterSpacing: '1px', background: 'linear-gradient(90deg,#2d0000 0%,#6e0000 50%,#2d0000 100%)', WebkitBackgroundClip: 'text', backgroundClip: 'text', color: 'transparent' }}>PROSSIMO CHECK</div>
              <div style={{ display: 'grid', gridTemplateColumns: '120px 120px', justifyContent: 'center', marginTop: 10, color: '#666', fontWeight: 700 }}><span>DATA</span><span>ORA</span></div>
              <div style={{ display: 'grid', gridTemplateColumns: '120px 120px', justifyContent: 'center', marginTop: 2, fontWeight: 700 }}><span>{formattaData(dati.prossimoCheck?.data) || '—'}</span><span>{oraValidaOvuota(dati.prossimoCheck?.ora) || '—'}</span></div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}

function IconaGrafico() {
  return (
    <svg viewBox="0 0 64 48" width="100%" height="100%" fill="none" stroke="#fff" strokeWidth="3" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <path d="M6 4v38h52" />
      <path d="M15 42V29M28 42V21M41 42V25M54 42V13" strokeWidth="7" />
      <path d="m14 28 13-9 13 5 14-14" />
      <circle cx="14" cy="28" r="3" fill="#fff" stroke="none" /><circle cx="27" cy="19" r="3" fill="#fff" stroke="none" /><circle cx="40" cy="24" r="3" fill="#fff" stroke="none" /><circle cx="54" cy="10" r="3" fill="#fff" stroke="none" />
    </svg>
  );
}

function IconaPiatto() {
  return (
    <svg viewBox="0 0 72 48" width="100%" height="100%" fill="none" stroke="#fff" strokeWidth="3" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <path d="M7 5v12M13 5v12M7 11h6M10 17v26" />
      <circle cx="36" cy="24" r="19" /><circle cx="36" cy="24" r="11" />
      <path d="M63 5c5 7 5 15 0 20v18M63 5v38" />
    </svg>
  );
}

function IconaBilanciere() {
  return (
    <svg viewBox="0 0 72 48" width="100%" height="100%" fill="none" stroke="#fff" strokeWidth="5" strokeLinecap="round" aria-hidden="true">
      <path d="M4 24h64" />
      <path d="M13 14v20M21 8v32M51 8v32M59 14v20" strokeWidth="7" />
    </svg>
  );
}

const trattoIconaSotto = { fill: 'none', stroke: 'currentColor', strokeWidth: 1.7, strokeLinecap: 'round', strokeLinejoin: 'round' };

function IconaPagina() {
  return (
    <svg viewBox="0 0 24 24" width="21" height="23" {...trattoIconaSotto} aria-hidden="true">
      <path d="M6 2.5h8L19 7v14.5H6z" /><path d="M14 2.5V7h5M9 11h7M9 14.5h7M9 18h5" />
    </svg>
  );
}

function IconaSpiaMotore() {
  return (
    <svg viewBox="0 0 36 24" width="29" height="20" {...trattoIconaSotto} aria-hidden="true">
      <path d="M13 3h10M16 3v3H11l-2 3H5v3H2.5v5H5v2.5h4l3 2.5h13l2-2.5h2V14h4v-5h-4l-1.5-3H20V3" />
    </svg>
  );
}

function IconaCalcolatrice() {
  return (
    <svg viewBox="0 0 24 24" width="21" height="23" {...trattoIconaSotto} aria-hidden="true">
      <rect x="5" y="2.5" width="14" height="19" rx="1.5" /><path d="M8.5 6h7M8.5 11h.1M12 11h.1M15.5 11h.1M8.5 14.5h.1M12 14.5h.1M15.5 14.5h.1M8.5 18h.1M12 18h.1M15.5 18h.1" strokeWidth="2.2" />
    </svg>
  );
}

// Nome e cognome del cliente e data della programmazione, sempre in alto.
function NomeData({ dati, destra, centro }) {
  return (
    <div style={{ marginBottom: 12, display: 'flex', justifyContent: centro ? 'center' : 'space-between', alignItems: 'flex-start', gap: 8, textAlign: centro ? 'center' : 'left' }}>
      <div style={{ minWidth: 0 }}>
        {dati.clienteNome && <div style={{ fontSize: centro ? 24 : 19, fontWeight: 800, color: '#4d0000', textTransform: centro ? 'uppercase' : 'none' }}>{dati.clienteNome}</div>}
        {dati.dataScheda && <div style={{ fontSize: centro ? 14 : 12.5, color: '#666', marginTop: 1, fontWeight: centro ? 700 : 400 }}>{centro ? formattaData(dati.dataScheda) : `Programmazione del ${formattaData(dati.dataScheda)}`}</div>}
      </div>
      {destra}
    </div>
  );
}

// Pagina "Consigli & Elenchi": note generali e alimenti consigliati,
// uguali per tutti i clienti (testi del coach).
function ConsigliElenchi({ dati, chiaveCondivisa, onAlimentiPersonalizzati }) {
  const titolo = { margin: 0, background: 'linear-gradient(90deg,#3a0000 0%,#4d0000 22%,#4d0000 78%,#3a0000 100%)', color: '#fff', fontWeight: 700, fontSize: 13.5, padding: '8px 11px' };
  const voce = { fontWeight: 800, fontSize: 12.5, color: '#4d0000', margin: '10px 0 4px' };
  const testo = { fontSize: 12.5, lineHeight: 1.45 };
  const riquadro = { border: '2px solid #4d0000', borderRadius: 8, marginBottom: 12, overflow: 'hidden', background: 'rgba(255,255,255,.55)' };
  const corpo = { padding: 11 };
  return (
    <div>
      <DatabaseAlimenti dati={dati} chiaveCondivisa={chiaveCondivisa} onAlimentiPersonalizzati={onAlimentiPersonalizzati} />
      <div style={riquadro}>
        <h2 style={titolo}>NOTE GENERALI E CONSIGLI</h2>
        <div style={corpo}>
        <div style={voce}>CONTEGGIO / SELEZIONE / COTTURA / CONDIMENTO DEGLI ALIMENTI</div>
        <div style={testo}>
          Bisogna bere almeno 3 litri d'acqua al giorno (salvo indicazioni specifiche). Bisogna usare un quantitativo dai 3g ai 5g di sale al giorno (salvo indicazioni specifiche). Quando si selezionano alimenti ricchi di sale limitare maggiormente o eliminare il sale aggiuntivo. Eliminare le fritture e prediligere cotture a vapore, al forno, alla griglia, bollitura. Selezionare e prediligere sempre alimenti ad alta digeribilità. I condimenti come olio, burro o altre fonti di grassi, non vanno mai cotti ma vanno sempre aggiunti a crudo a fine cottura. Evitare prodotti con alte fonti di grassi saturi. Prediligere carni e pesci magri a basso contenuto di grassi animali. Prediligere alimenti con basso indice glicemico.<br />
          È concessa ogni tipo di spezia e sono concessi caffè amari (o dolcificante) e tisane. Sono concesse bevande con denominazione "zero" ma mai sostituirle al target di acqua giornaliera da bere. Utilizza un'app contacalorie* per monitorare la tua giornata e raggiungere kcal e macro stabiliti. Dare priorità ai macro, trovarsi in regola con essi porterà ad un raggiungimento automatico delle kcal. Per il conteggio dei macro è consigliato organizzare nella prima fase della giornata lo schema completo dei pasti giornalieri. Per semplificare l'organizzazione del conteggio è consigliato conteggiare prima tutte le fonti di carboidrati, poi le proteine e come ultimi i grassi. Limitarsi massimo ad un pasto libero a settimana e separarlo da un altro almeno di 7 giorni. Cercare di non saltare mai la colazione. Cercare di distribuire tutto in un minimo di 3 pasti al giorno (salvo eventuali strategie alimentari sotto indicazione).
        </div>
        <div style={voce}>CONSIGLI ALLENAMENTO / STILE DI VITA</div>
        <div style={testo}>
          Cercare di modificare in positivo le proprie abitudini. Andare a letto presto la sera ed organizzare le proprie giornate in anticipo. Non allenarsi mai a stomaco pieno, allenarsi almeno dopo un minimo di 60/80 minuti dall'ultimo pasto. <strong>Allenamento, alimentazione e riposo hanno la stessa importanza, non trascurare mai nessuno dei tre punti.</strong>
        </div>
        <div style={voce}>LE MIGLIORI APP CONTACALORIE GRATUITE*</div>
        <div style={testo}>
          <strong>Fat Secret - Macros - Yazio - Lifesum - MyFitnessPal</strong> <em>(iOS, iPadOS, Android)</em>
        </div>
        </div>
      </div>
      <div style={riquadro}>
        <h2 style={titolo}>MIGLIORI ALIMENTI CONSIGLIATI PER IL RAGGIUNGIMENTO DEI MACRO E DELLE KCAL</h2>
        <div style={corpo}>
        <div style={voce}>FARINACEI / CEREALI / ORTAGGI / LEGUMI</div>
        <div style={testo}>
          Pasta, riso, patate, pane, gallette, farro, quinoa, avena, couscous, cereali, fette biscottate, biscotti, biscotti dell'infanzia, muesli, lenticchie, fagioli, ceci, piselli. <em>Evitare il consumo di zuccheri il più possibile. Selezionare maggiormente fonti di alta digeribilità.</em>
        </div>
        <div style={voce}>CARNE / PESCE / UOVA</div>
        <div style={testo}>
          Petto di pollo/tacchino, hamburger senza aggiunte di pollo/tacchino, tagli magri di carne bianca (maiale, coniglio, ecc.), carne di manzo/vitello/cavallo magra, fesa di tacchino/pollo, prosciutto crudo magro, bresaola, merluzzo, filetti di pesce azzurro, tonno a filetti, salmone a filetti, tonno al naturale, salmone al naturale, sgombro, pesce spada, calamari, polpo, uova sode, albume d'uovo. <em>Limitare la carne rossa ad una volta a settimana, i prodotti in scatola e/o gli insaccati max 2 volte a settimana, consumare porzioni di pesce almeno 3 volte a settimana.</em>
        </div>
        <div style={voce}>FORMAGGI / LATTICINI</div>
        <div style={testo}>
          Yogurt bianco, yogurt magro, yogurt alla frutta, milk pro budino proteico e simili, milk pro drink proteico e simili, yogurt greco, parmigiano/grana, formaggi molli, formaggi freschi, ricotta magra, fior di latte. <em>Evita il consumo di grassi saturi il più possibile.</em>
        </div>
        <div style={voce}>VERDURE</div>
        <div style={testo}>
          Qualsiasi tipo di verdura cruda/cotta. <em>Due porzioni abbondanti al giorno (per un totale giornaliero che parta da 300g ad un massimo di 500g).</em>
        </div>
        <div style={voce}>FRUTTA FRESCA DI STAGIONE</div>
        <div style={testo}>
          Qualsiasi tipo di frutta. <em>Porzione giornaliera di circa 150-200g.</em>
        </div>
        <div style={voce}>OLIO / FRUTTA SECCA</div>
        <div style={testo}>
          Olio d'oliva, olio extravergine d'oliva, olio di semi di lino, mandorle, noci, anacardi, arachidi, pistacchi, nocciole, burro di arachidi/mandole e simili. <em>Inserire come fonte di grassi obbligatoriamente almeno 10g di olio al giorno. Selezionare frutta secca senza aggiunta di sale.</em>
        </div>
        </div>
      </div>
    </div>
  );
}
