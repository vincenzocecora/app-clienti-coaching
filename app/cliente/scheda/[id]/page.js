'use client';

import { useEffect, useLayoutEffect, useRef, useState } from 'react';
import { useParams, useRouter } from 'next/navigation';
import { supabase } from '../../../../lib/supabase';
import { sessioneCorrente, esci } from '../../../../lib/auth';
import { salvaCache, leggiCache, accoda } from '../../../../lib/offline';
import { pulisciScheda, formattaData, ordinaSchedePerDataProgrammazione, esercizioConCaricoSettimana } from '../../../../lib/scheda';
import { diarioCanonico, revisioneDiario, stessoValore } from '../../../../lib/diario-condiviso';
import { adottaCopiaServer, propagazioneNecessaria } from '../../../../lib/revisioni-condivise';
import { dataDaIso, oraValidaOvuota } from '../../../../lib/date-orari';
import { SEGNO_ORA_MANCANTE } from '../../../../lib/numeri-non-negativi';
import SchedaView from '../../../../components/SchedaView';
import TimerAllenamento from '../../../../components/TimerAllenamento';
import Contatti from '../../../../components/Contatti';
import { TELEFONO_COACH, LINK_WHATSAPP_COACH } from '../../../../lib/contatti';
import FiligranaLogo from '../../../../components/FiligranaLogo';
import PulsanteRefresh from '../../../../components/PulsanteRefresh';
import NomeDataProgrammazione from '../../../../components/NomeDataProgrammazione';
import LampadinaIstruzioni from '../../../../components/LampadinaIstruzioni';
import TastoIndietro from '../../../../components/TastoIndietro';
import { caricaTutteLeRighe } from '../../../../lib/paginazione-supabase';
import { risolutoreAlimenti, unisciDatabaseAlimenti } from '../../../../lib/alimenti';
import { giornateSalvateCanoniche, revisioneGiornateSalvate } from '../../../../lib/giornate-salvate';
import { avvisaCoach } from '../../../../lib/notifica-coach-client';
import {
  alimentiPersonalizzatiCanonici,
  revisioneAlimentiPersonalizzati,
} from '../../../../lib/alimenti-personalizzati';
import { GRADIENTE_BORDEAUX } from '../../../../lib/gradiente-bordeaux';
import { clienteIdDaRicerca, percorsoHomeClienteCoach } from '../../../../lib/home-cliente-coach';
import { mostraAvvisoOfflineUnaVolta, riarmaAvvisoOffline } from '../../../../lib/avvisi';
import { CaricamentoPagina } from '../../../../components/Caricamento';
import { RITARDO_AUTOSAVE_MS } from '../../../../lib/salvataggio-automatico';

export default function SchedaCliente() {
  const params = useParams();
  const router = useRouter();
  const [dati, setDati] = useState(null);
  const [userId, setUserId] = useState(null);
  const [modalitaCoach, setModalitaCoach] = useState(false);
  const [errore, setErrore] = useState('');
  // Nessuna scritta Salvataggio/Salvato: autosave silenzioso,
  // solo errori/offline nella pila avvisi fissa.
  const [modificato, setModificato] = useState(false);
  const [bloccoScaduto, setBloccoScaduto] = useState(false);
  const baseUpdatedAtRef = useRef(null);
  // Tutte le schede del cliente: il diario del Generatore unico è unico e
  // condiviso, la stessa copia va propagata a ogni programmazione.
  const schedeRef = useRef([]);
  // Tutte le programmazioni del cliente: servono per programma e
  // dati precedenti (P/D/M) e per le copie canoniche condivise.
  const [schedeCliente, setSchedeCliente] = useState([]);
  const condivisiDaSincronizzareRef = useRef(false);
  const salvataggioInCorsoRef = useRef(null);
  const salvataggioDaRipetereRef = useRef(false);
  // Feedback macro nuovi in attesa di banner al coach: si avvisa
  // solo dopo che il salvataggio online li ha scritti sul server.
  const feedbackDaNotificareRef = useRef([]);
  // Sezione aperta: null = menu della scheda, altrimenti 'dati' | 'macro' | 'allenamento'.
  const [sezione, setSezione] = useState(null);
  const fasciaCheckRef = useRef(null);
  // Fondo bordeaux continuo da PROSSIMO CHECK ai contatti: la
  // posizione iniziale dello strato fisso è misurata sulla fascia
  // reale e aggiornata a scorrimento/ridimensionamento. Una sola
  // misura per telefono e PC, senza CSS Anchor Positioning (non
  // supportato da tutti i browser PC: lì la fascia restava bianca
  // e DATA/ORA illeggibili). Grafica e proporzioni invariate.
  useLayoutEffect(() => {
    const fascia = fasciaCheckRef.current;
    if (!fascia) {
      document.documentElement.style.removeProperty('--inizio-fascia-check-contatti');
      return undefined;
    }
    let fotogramma = 0;
    let ultimoValore = '';
    const aggiorna = () => {
      fotogramma = 0;
      const valore = `${Math.round(fascia.getBoundingClientRect().top * 100) / 100}px`;
      if (valore === ultimoValore) return;
      ultimoValore = valore;
      document.documentElement.style.setProperty('--inizio-fascia-check-contatti', valore);
    };
    const programma = () => {
      if (!fotogramma) fotogramma = requestAnimationFrame(aggiorna);
    };
    aggiorna();
    const opzioni = { passive: true };
    window.addEventListener('scroll', programma, opzioni);
    window.addEventListener('resize', programma, opzioni);
    window.visualViewport?.addEventListener('resize', programma, opzioni);
    window.visualViewport?.addEventListener('scroll', programma, opzioni);
    const osservatore = typeof ResizeObserver !== 'undefined' ? new ResizeObserver(programma) : null;
    osservatore?.observe(fascia);
    const menu = fascia.closest('.menu-cliente');
    if (menu) osservatore?.observe(menu);
    return () => {
      if (fotogramma) cancelAnimationFrame(fotogramma);
      window.removeEventListener('scroll', programma, opzioni);
      window.removeEventListener('resize', programma, opzioni);
      window.visualViewport?.removeEventListener('resize', programma, opzioni);
      window.visualViewport?.removeEventListener('scroll', programma, opzioni);
      osservatore?.disconnect();
      document.documentElement.style.removeProperty('--inizio-fascia-check-contatti');
    };
  }, [sezione, dati]);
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
    const sincronizzaSezione = () => {
      const nome = new URLSearchParams(window.location.search).get('sezione');
      // Generatore unico e Consigli e Database sono unici in
      // HOME (Alimentazione): i vecchi link dentro la scheda portano lì.
      if (nome === 'generatore' || nome === 'calcolatrice' || nome === 'consigli') { router.replace(percorsoHomeClienteCoach(clienteIdDaRicerca(window.location.search), nome === 'calcolatrice' ? 'generatore' : nome)); return; }
      setSezione(['dati', 'macro', 'allenamento'].includes(nome) ? nome : null);
    };
    sincronizzaSezione();
    window.addEventListener('popstate', sincronizzaSezione);
    return () => {
      window.removeEventListener('popstate', sincronizzaSezione);
    };
  }, []);
  // Dati più recenti, sempre aggiornati: salva() deve leggere da qui,
  // mai da una closure di un timer creato con dati vecchi (stesso
  // meccanismo della pagina coach).
  const datiRef = useRef(null);
  useEffect(() => { datiRef.current = dati; }, [dati]);
  const modificatoRef = useRef(false);
  useEffect(() => { modificatoRef.current = modificato; }, [modificato]);
  useEffect(() => {
    sessioneCorrente().then(async ({ user, profile }) => {
      const clienteRichiesto = clienteIdDaRicerca(window.location.search);
      const gestioneCoach = profile?.ruolo === 'coach' && profile.stato === 'approved';
      if (!user || !profile || (!gestioneCoach && (profile.ruolo !== 'cliente' || profile.stato !== 'approved'))) {
        router.replace('/login');
        return;
      }
      const clienteId = gestioneCoach ? clienteRichiesto : user.id;
      if (!clienteId) {
        router.replace('/coach');
        return;
      }
      if (gestioneCoach) {
        let profiloCliente = null;
        try {
          const { data } = await supabase.from('profiles')
            .select('id, ruolo, stato')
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
      setModalitaCoach(gestioneCoach);
      setUserId(clienteId);
      // RLS garantisce che un cliente legga solo le proprie schede: la query
      // è filtrata anche per cliente_id, così un ID indovinato non mostra nulla.
      let data = null;
      let tutte = null;
      try {
        const r = await supabase.from('schede').select('*').eq('id', params.id).eq('cliente_id', clienteId).maybeSingle();
        if (!r.error) data = r.data;
        const rt = await caricaTutteLeRighe(() => supabase.from('schede').select('*').eq('cliente_id', clienteId).order('updated_at', { ascending: false }).order('id', { ascending: false }));
        if (!rt.error) tutte = rt.data;
      } catch { /* offline: snapshot */ }
      if (!(data && tutte)) {
        tutte = leggiCache(`cliente:${clienteId}`)?.schede || [];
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
        setBloccoScaduto(!gestioneCoach && oggi > scadenza);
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
      salvaCache(`cliente:${clienteId}`, { ...(leggiCache(`cliente:${clienteId}`) || {}), schede: schedeRef.current });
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
  // (modifiche del coach incluse). Regola unica revisioni: si scrive
  // solo dove il server è indietro; a pari revisione diversa la
  // copia sul server vince e non si sovrascrive. Offline o in errore la propagazione va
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
        senzaNotificaFeedback: modalitaCoach,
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
          if (propagazioneNecessaria(revisioneDiario(attuale.dati), condivisi.diarioAlimentareMeta?.revisione || 0)) {
            datiAggiornati.diarioAlimentare = condivisi.diarioAlimentare;
            datiAggiornati.diarioAlimentareMeta = condivisi.diarioAlimentareMeta;
            daScrivere = true;
          }
          if (propagazioneNecessaria(revisioneAlimentiPersonalizzati(attuale.dati), condivisi.alimentiPersonalizzatiMeta?.revisione || 0)) {
            datiAggiornati.alimentiPersonalizzati = condivisi.alimentiPersonalizzati;
            datiAggiornati.alimentiPersonalizzatiMeta = condivisi.alimentiPersonalizzatiMeta;
            daScrivere = true;
          }
          if (propagazioneNecessaria(revisioneGiornateSalvate(attuale.dati), condivisi.giornateAlimentariMeta?.revisione || 0)) {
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
    let codaFallita = false;
    const accodaSchedaCorrente = () => { if (accoda({ tipo: 'scheda-cliente', schedaId: params.id, clienteId: userId, dati: pulita, baseUpdatedAt: baseUpdatedAtRef.current, senzaNotificaFeedback: modalitaCoach }) < 0) codaFallita = true; };
    if (!navigator.onLine) {
      accodaSchedaCorrente();
      error = 'offline';
    } else {
      // Conflitto sicuro (regola unica revisioni): se sul server una
      // parte condivisa ha revisione più alta, o pari ma diversa
      // (altro dispositivo), quella copia non si sovrascrive e viene
      // adottata anche qui: le eliminazioni non resuscitano.
      let letturaServerFallita = false;
      try {
        const { data: attuale, error: erroreLettura } = await supabase.from('schede').select('dati, updated_at').eq('id', params.id).eq('cliente_id', userId).maybeSingle();
        if (erroreLettura || !attuale) letturaServerFallita = true;
        if (attuale) {
          // Protezione Cestino (punto 11): se il coach ha cestinato
          // la scheda mentre era aperta, l'autosave la lascia nel
          // Cestino, non la resuscita.
          if (attuale.dati?.cestinata) pulita = { ...pulita, cestinata: true };
          else if (pulita.cestinata) { const { cestinata: _via, ...rest } = pulita; pulita = rest; }
          let adottati = false;
          if (adottaCopiaServer(revisioneDiario(attuale.dati), revisioneDiario(pulita), stessoValore(attuale.dati?.diarioAlimentare, pulita.diarioAlimentare))) {
            pulita = { ...pulita, diarioAlimentare: attuale.dati.diarioAlimentare || {}, diarioAlimentareMeta: attuale.dati.diarioAlimentareMeta };
            adottati = true;
          }
          if (adottaCopiaServer(revisioneAlimentiPersonalizzati(attuale.dati), revisioneAlimentiPersonalizzati(pulita), stessoValore(attuale.dati?.alimentiPersonalizzati, pulita.alimentiPersonalizzati))) {
            pulita = {
              ...pulita,
              alimentiPersonalizzati: attuale.dati.alimentiPersonalizzati || [],
              alimentiPersonalizzatiMeta: attuale.dati.alimentiPersonalizzatiMeta,
            };
            adottati = true;
          }
          if (adottaCopiaServer(revisioneGiornateSalvate(attuale.dati), revisioneGiornateSalvate(pulita), stessoValore(attuale.dati?.giornateAlimentari, pulita.giornateAlimentari))) {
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
      } catch { letturaServerFallita = true; }
      if (letturaServerFallita) {
        // Niente scrittura diretta alla cieca: la coda offline fonde
        // col server e preserva lo stato Cestino.
        accodaSchedaCorrente();
        error = 'offline';
      } else {
        ({ error } = await supabase.from('schede').update({ dati: pulita, updated_at: new Date().toISOString() }).eq('id', params.id).eq('cliente_id', userId));
        if (error) accodaSchedaCorrente();
      }
    }
    if (sincronizzaCondivisi) {
      await sincronizzaCondivisiAltreSchede(condivisiDa(pulita));
    }
    if (error) {
      if (!codaFallita) mostraAvvisoOfflineUnaVolta();
      if (!codaFallita && datiRef.current === snapshot) setModificato(false); else setModificato(true);
    }
    else {
      // Banner coach per i feedback macro contenuti in questo
      // salvataggio (quelli aggiunti nel frattempo aspettano il
      // prossimo autosave). Fallimento transitorio: coda offline.
      const idsSalvati = new Set((pulita.feedbackMacro || []).map((f) => f?.id).filter(Boolean));
      const daNotificare = feedbackDaNotificareRef.current.filter((id) => idsSalvati.has(id));
      if (!modalitaCoach && daNotificare.length) {
        feedbackDaNotificareRef.current = feedbackDaNotificareRef.current
          .filter((id) => !daNotificare.includes(id));
        for (const feedbackId of daNotificare) {
          const payload = { tipo: 'feedback-macro', schedaId: params.id, feedbackId };
          if (!(await avvisaCoach(payload, userId))) {
            accoda({ tipo: 'notifica-coach', clienteId: userId, tipoEvento: 'feedback-macro', schedaId: params.id, feedbackId });
          }
        }
      }
      riarmaAvvisoOffline();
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

  // Salvataggio automatico unico (punto 7): 500 ms dopo l'ultima
  // modifica, come editor coach e Alimentazione.
  // Dipende da dati e modificato: ogni battitura azzera e riavvia il timer.
  useEffect(() => {
    if (!modificato || !dati) return;
    const t = setTimeout(salva, RITARDO_AUTOSAVE_MS);
    return () => clearTimeout(t);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [dati, modificato]);

  // Refresh (tasto aggiorna e pull-to-refresh): salva subito le
  // modifiche in attesa nell'autosave da 500 ms, o aspetta il
  // salvataggio già in corso, e fai aspettare il reload, così i
  // dati inseriti non si perdono mai aggiornando la pagina.
  useEffect(() => {
    const gestisci = (e) => {
      if ((modificato || salvataggioInCorsoRef.current) && datiRef.current) e.detail.promesse.push(salva());
    };
    window.addEventListener('prima-pull-refresh', gestisci);
    return () => window.removeEventListener('prima-pull-refresh', gestisci);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [modificato, userId]);

  // Solo i Kg: aggiorna dati.programmi[pi].esercizi[ei].kg nello stato
  // locale; nient'altro della scheda è modificabile da qui.

  // Cambio schermata (punto 7): salva prima le modifiche in
  // attesa nell'autosave o aspetta il salvataggio in corso,
  // poi torna alla HOME.
  const tornaHome = async () => {
    if (modificatoRef.current || salvataggioInCorsoRef.current) await salva();
    router.replace(modalitaCoach ? percorsoHomeClienteCoach(userId) : '/cliente');
  };

  // settimana è assoluta (senza check: 7 = Settimana 1 del
  // secondo ciclo): i cicli passati in settimane{} restano.
  const aggiornaKg = (pi, ei, nuovoKg, settimana = 1) => {
    const base = datiRef.current || dati;
    if (!base) return;
    const programmi = (base.programmi || []).map((pr, k) =>
      k === pi ? { ...pr, esercizi: (pr.esercizi || []).map((e, j) => (j === ei ? esercizioConCaricoSettimana(e, 'kg', nuovoKg, settimana) : e)) } : pr,
    );
    setDati({ ...base, programmi });
    setModificato(true);
  };

  // Come i Kg: aggiorna dati.programmi[pi].esercizi[ei].repChiuse
  // nello stato locale, con lo stesso autosave a 500 ms.
  const aggiornaRepChiuse = (pi, ei, nuoveRep, settimana = 1) => {
    const base = datiRef.current || dati;
    if (!base) return;
    const programmi = (base.programmi || []).map((pr, k) =>
      k === pi ? { ...pr, esercizi: (pr.esercizi || []).map((e, j) => (j === ei ? esercizioConCaricoSettimana(e, 'repChiuse', nuoveRep, settimana) : e)) } : pr,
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
    setDati({ ...base, feedbackMacro: [...(base.feedbackMacro || []), { id, settimana, testo, dataOra: new Date().toISOString() }] });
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
  if (errore) return <div className="messaggio messaggio-errore">{errore}</div>;
  if (!dati) return <CaricamentoPagina />;

  // Blocco calcolato solo sull'ultima programmazione: se attivo,
  // vale per tutte le programmazioni del cliente.
  if (bloccoScaduto) {
    return (
      <div data-schermata-scaduta="1" style={{ textAlign: 'center', padding: '36px 18px 24px', position: 'relative', zIndex: 1 }}>
        <FiligranaLogo />
        <h1 style={{ color: '#fff', fontSize: 24, lineHeight: 1.2, margin: '0 0 18px' }}>PROGRAMMAZIONE<br />SCADUTA</h1>
        <p style={{ fontSize: 16, lineHeight: 1.55, color: '#D8D8D8', maxWidth: 420, margin: '0 auto 26px' }}>
          Sono passati più di 10 giorni dalla data del tuo check.<br />
          Contatta il coach per fissare il nuovo check e riattivare la tua programmazione.
        </p>
        <a href={LINK_WHATSAPP_COACH} style={{ display: 'block', width: 'fit-content', marginLeft: 'auto', marginRight: 'auto', background: 'var(--gradiente-argento)', color: '#4d0000', textDecoration: 'none', fontWeight: 700, fontSize: 15, minHeight: 44, boxSizing: 'border-box', borderRadius: 'var(--radius-tasto)', padding: '12px 22px', marginBottom: 18 }}>WhatsApp {TELEFONO_COACH}</a>
        <div style={{ marginBottom: 'calc(-9px - env(safe-area-inset-bottom))' }}><Contatti centro senzaWhatsApp /></div>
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
      <div className="contenitore-spazio-barra" style={{ position: 'fixed', inset: 0, zIndex: 100, overflowY: 'auto', backgroundImage: 'var(--gradiente-bordeaux-verticale)', backgroundColor: '#4d0000', color: '#fff' }}>
        <FiligranaLogo />
        <div className="no-stampa" data-barra-superiore="1" style={{ backgroundImage: 'var(--gradiente-bordeaux-verticale)', backgroundColor: '#4d0000', padding: '10px 12px', display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
          <span className="barra-bordeaux-scroll no-stampa" aria-hidden="true" />
          <TastoIndietro variante="barra" onClick={() => apriSezione(null)} />
          {sezione === 'allenamento' && <TimerAllenamento />}
          <span style={{ display: 'inline-flex', alignItems: 'center', gap: 10 }}>
            <PulsanteRefresh variante="barra" />
            {sezione === 'allenamento' && <LampadinaIstruzioni tipo="allenamento" />}
          </span>
        </div>
        <div style={{ maxWidth: 960, margin: '0 auto', padding: '12px 12px 24px', position: 'relative' }}>
          <NomeData dati={dati} />
          <>
            {sezione === 'allenamento' && (
              <>
                <p className="messaggio messaggio-info no-stampa">
                  • Segna i carichi e le ripetizioni chiuse (Kg; Rep chiuse) nella settimana di riferimento tramite la barra selettrice (Seleziona settimana).<hr style={{ border: 'none', borderTop: '1px solid var(--bordo)', margin: '10px -9px' }} />
                  • Usa la sezione "Note generali" per appuntare tutto ciò che ti interessa; ogni nota verrà salvata con un riferimento alla settimana in corso.<hr style={{ border: 'none', borderTop: '1px solid var(--bordo)', margin: '10px -9px' }} />
                  • Per vedere il resto dei testi, scorri col dito sui riquadri.<hr style={{ border: 'none', borderTop: '1px solid var(--bordo)', margin: '10px -9px' }} />
                  • Una volta segnato un carico o le rep, il file si salva da solo.
                </p>
              </>
            )}
            <SchedaView dati={dati} programmiPrecedenti={(() => { const ordinate = ordinaSchedePerDataProgrammazione((schedeCliente || []).filter((x) => !x.dati?.cestinata)); const idx = ordinate.findIndex((x) => String(x.id) === String(params.id)); return idx >= 0 && ordinate[idx + 1] ? (ordinate[idx + 1].dati?.programmi || []) : []; })()} datiPrecedenti={(() => { const ordinate = ordinaSchedePerDataProgrammazione((schedeCliente || []).filter((x) => !x.dati?.cestinata)); const idx = ordinate.findIndex((x) => String(x.id) === String(params.id)); return idx >= 0 && ordinate[idx + 1] ? ordinate[idx + 1].dati : null; })()} onKgChange={sezione === 'allenamento' ? aggiornaKg : undefined} onRepChiuseChange={sezione === 'allenamento' ? aggiornaRepChiuse : undefined} onNotaChange={sezione === 'allenamento' ? aggiornaNota : undefined} onEliminaNota={sezione === 'allenamento' ? eliminaNota : undefined} onFeedbackMacro={sezione === 'macro' ? aggiornaFeedbackMacro : undefined} onEliminaFeedbackMacro={sezione === 'macro' ? eliminaFeedbackMacro : undefined} sezioni={numeri[sezione]} senzaIntestazione visualizzazioneCliente />
          </>
        </div>
      </div>
    );
  }

  // Menu della scheda: titolo sopra il nome, triangolo Dati/Macro/Allenamento.
  const separatoreMenu = <div aria-hidden="true" className="fascia-menu" style={{ height: 10, background: 'linear-gradient(90deg,#D8D8D8 0%,#ffffff 50%,#D8D8D8 100%)' }} />;
  const testoBiancoSfumato = { display: 'block', width: 'fit-content', marginLeft: 'auto', marginRight: 'auto', backgroundImage: 'var(--gradiente-testo)', WebkitBackgroundClip: 'text', backgroundClip: 'text', color: 'transparent' };
  const tastiMenu = [
    { sezione: 'dati', testo: 'Dati', icona: <IconaGrafico /> },
    { sezione: 'macro', testo: <>Macro &amp;<br />Integrazione</>, icona: <IconaPiatto /> },
    { sezione: 'allenamento', testo: 'Allenamento', icona: <IconaBilanciere /> },
  ];
  const tastoMenu = ({ sezione: nomeSezione, testo, icona }) => (
    <div key={nomeSezione} style={{ width: '42%', minWidth: 0, aspectRatio: '1 / 1', position: 'relative', flexShrink: 0 }}>
      <button type="button" className="tasto-cerchio-menu" data-bounce="1" onClick={() => apriSezione(nomeSezione)} style={{ position: 'absolute', inset: 0, width: '100%', height: '100%', minWidth: 0, minHeight: 0, background: 'var(--gradiente-argento)', color: '#4d0000', border: 'none', boxShadow: '0 3px 8px rgba(0,0,0,.28)', borderRadius: '50%', padding: '13% 7% 10%', fontWeight: 700, fontSize: 'clamp(11px, 3.6vw, 15px)', lineHeight: 1.12, cursor: 'pointer', display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center', gap: '5%' }}>
        <span aria-hidden="true" style={{ width: '58%', flex: '0 1 40%', minHeight: 0, display: 'flex', alignItems: 'center', justifyContent: 'center', filter: 'drop-shadow(1.5px 2px 1px rgba(0,0,0,.55))' }}>{icona}</span>
        <span style={{ flex: '0 0 auto' }}>{testo}</span>
      </button>
    </div>
  );
  return (
    <div className="menu-cliente">
      <FiligranaLogo />
      <div className="no-stampa" style={{ position: 'relative', zIndex: 1, paddingTop: 46 }}>
        <div className="barra-menu" data-barra-superiore="1" style={{ display: 'flex', gap: 8, alignItems: 'center', justifyContent: 'space-between' }}>
          <TastoIndietro variante="menu" onClick={tornaHome} />
          <img src="/logo-black.png" alt="" aria-hidden="true" style={{ position: 'absolute', left: '50%', top: '50%', transform: 'translate(-50%, -50%)', width: 34, height: 30, objectFit: 'contain', pointerEvents: 'none', background: 'var(--gradiente-argento)', borderRadius: 'var(--radius-tasto)', padding: 2, boxSizing: 'border-box' }} />
          <PulsanteRefresh variante="menu" />
        </div>
        {separatoreMenu}
        <div className="fascia-menu" style={{ background: 'var(--gradiente-argento)', padding: '14px 12px 12px', boxSizing: 'border-box' }}>
          <button type="button" data-bounce="1" aria-label="Vai a INFO" onClick={() => router.replace('/info')} style={{ width: '100%', textAlign: 'center', lineHeight: 1.08, background: 'transparent', border: 'none', padding: 0, cursor: 'pointer' }}>
            <div style={{ fontSize: 18, fontWeight: 800, letterSpacing: 0.5, color: '#4d0000' }}>VINCENZO CECORA</div>
            <div className="ruolo-app-coaching-menu" style={{ fontSize: 11, fontWeight: 800, letterSpacing: 2.5, marginTop: 3, color: '#4d0000' }}>APP COACHING</div>
          </button>
        </div>
        {separatoreMenu}
        <div style={{ marginTop: 14 }}>
          <NomeData dati={dati} centro />
        </div>
        <div style={{ width: 'min(100%, 560px)', aspectRatio: '100 / 81', margin: '0 auto', display: 'flex', flexDirection: 'column', alignItems: 'center' }}>
          <div style={{ width: '100%', display: 'flex', justifyContent: 'center', gap: '7%' }}>
            {tastiMenu.slice(0, 2).map(tastoMenu)}
          </div>
          <div style={{ width: '100%', display: 'flex', justifyContent: 'center', marginTop: '-3%' }}>
            {tastoMenu(tastiMenu[2])}
          </div>
        </div>
        <div style={{ marginTop: 16 }}>
          {separatoreMenu}
          <div ref={fasciaCheckRef} className="fascia-check-contatti fascia-menu" style={{ minHeight: 112, padding: '16px 12px 34px', boxSizing: 'border-box' }}>
            {(dati.prossimoCheck?.data || dati.prossimoCheck?.ora) && (
              <div style={{ textAlign: 'center' }}>
                <div style={{ fontSize: 19, fontWeight: 800, letterSpacing: '2px', ...testoBiancoSfumato }}>PROSSIMO CHECK</div>
                <div style={{ display: 'grid', gridTemplateColumns: '104px 104px', justifyContent: 'center', marginTop: 12 }}><span className="pillola-argento pillola-data-ora">DATA</span><span className="pillola-argento pillola-data-ora">ORA</span></div>
                <div style={{ display: 'grid', gridTemplateColumns: '104px 104px', justifyContent: 'center', marginTop: 3, color: '#fff', fontWeight: 700, textAlign: 'center' }}><span>{formattaData(dati.prossimoCheck?.data) || '—'}</span><span>{oraValidaOvuota(dati.prossimoCheck?.ora) || SEGNO_ORA_MANCANTE}</span></div>
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}

function IconaGrafico() {
  return (
    <svg viewBox="0 0 64 48" width="100%" height="100%" fill="none" stroke="#4d0000" strokeWidth="3" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <path d="M6 4v38h52" />
      <path d="M15 42V29M28 42V21M41 42V25M54 42V13" strokeWidth="7" />
      <path d="m14 28 13-9 13 5 14-14" />
      <circle cx="14" cy="28" r="3" fill="#4d0000" stroke="none" /><circle cx="27" cy="19" r="3" fill="#4d0000" stroke="none" /><circle cx="40" cy="24" r="3" fill="#4d0000" stroke="none" /><circle cx="54" cy="10" r="3" fill="#4d0000" stroke="none" />
    </svg>
  );
}

function IconaPiatto() {
  return (
    <svg viewBox="0 0 72 48" width="100%" height="100%" fill="none" stroke="#4d0000" strokeWidth="3" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <path d="M7 5v12M13 5v12M7 11h6M10 17v26" />
      <circle cx="36" cy="24" r="19" /><circle cx="36" cy="24" r="11" />
      <path d="M63 5c5 7 5 15 0 20v18M63 5v38" />
    </svg>
  );
}

function IconaBilanciere() {
  return (
    <svg viewBox="0 0 72 48" width="100%" height="100%" fill="none" stroke="#4d0000" strokeWidth="5" strokeLinecap="round" aria-hidden="true">
      <path d="M4 24h64" />
      <path d="M13 14v20M21 8v32M51 8v32M59 14v20" strokeWidth="7" />
    </svg>
  );
}

// Nome cliente nel MENÙ: più grande, sempre su una riga sola. Se il
// nome è troppo lungo il testo si ridimensiona quanto basta per
// entrare con i margini, mai a capo. Misura reale del testo (canvas)
// alla dimensione piena, ricalcolata a ogni cambio di larghezza.
const DIMENSIONE_NOME_MENU = 27;
function NomeClienteMenu({ nome }) {
  const contenitoreRef = useRef(null);
  const [dimensione, setDimensione] = useState(DIMENSIONE_NOME_MENU);
  useLayoutEffect(() => {
    const contenitore = contenitoreRef.current;
    if (!contenitore) return undefined;
    const adatta = () => {
      const disponibile = contenitore.clientWidth;
      if (!disponibile) return;
      const contesto = document.createElement('canvas').getContext('2d');
      const famiglia = getComputedStyle(contenitore).fontFamily;
      contesto.font = `800 ${DIMENSIONE_NOME_MENU}px ${famiglia}`;
      const larghezzaTesto = contesto.measureText(nome.toUpperCase()).width;
      const nuova = larghezzaTesto > disponibile
        ? Math.max(10, Math.floor((DIMENSIONE_NOME_MENU * disponibile / larghezzaTesto) * 10) / 10)
        : DIMENSIONE_NOME_MENU;
      setDimensione((precedente) => (Math.abs(precedente - nuova) > 0.05 ? nuova : precedente));
    };
    adatta();
    const osservatore = new ResizeObserver(adatta);
    osservatore.observe(contenitore);
    return () => osservatore.disconnect();
  }, [nome]);
  return (
    <div ref={contenitoreRef} style={{ width: '100%', fontSize: dimensione, fontWeight: 800, color: '#fff', textTransform: 'uppercase', whiteSpace: 'nowrap', textAlign: 'center' }}>{nome}</div>
  );
}

// Nome e cognome del cliente e data della programmazione, sempre in alto.
function NomeData({ dati, destra, centro }) {
  if (!centro) return <NomeDataProgrammazione dati={dati} />;
  return (
    <div style={{ marginBottom: 12, textAlign: 'center' }}>
      {dati.clienteNome && <NomeClienteMenu nome={dati.clienteNome} />}
      {dati.dataScheda && <div style={{ fontSize: 14, color: '#D8D8D8', marginTop: 1, fontWeight: 700 }}>{formattaData(dati.dataScheda)}</div>}
      {destra}
    </div>
  );
}
