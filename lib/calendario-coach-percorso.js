// Percorso unico calendario COACH / spostamento appuntamento.
//
// Un solo calendario: quello base fisso nel pannello coach.
// Nessun pop-up "Cambia data", nessun secondo calendario e
// nessun secondo gestore swipe. Questo modulo contiene tutta la
// logica del percorso:
//   icona calendario vicino al cliente -> modalità spostamento
//   primo tocco su un giorno -> lista di quel giorno, niente salva
//   secondo tocco sullo stesso giorno -> salva/sposta e chiude
//   tocco su giorno diverso -> riparte dal primo tocco
//   cambio mese -> giorno pronto azzerato
// e tutto il salvataggio:
//   cliente con programmazione -> prossimoCheck della scheda più
//     recente letta fresca dal database (mai il riepilogo in
//     memoria, mai una scheda vecchia/cestinata);
//   cliente senza programmazione o nome manuale -> riga
//     appuntamenti_calendario_coach;
//   ombra storico e sync restano ai trigger esistenti.
// Il salvataggio non restituisce mai un generico false: ogni
// esito è { ok, messaggio } e ogni errore porta codice e causa
// reale Supabase/Postgres, così un rifiuto RLS, un trigger, un
// vincolo o una sessione scaduta si vedono subito nel calendario
// invece di sembrare un problema di connessione.
import { ordinaSchedePerDataProgrammazione } from './scheda.js';
import {
  dataIsoValida, nomeCalendarioValido, normalizzaNomeCalendario, oraValida,
} from './calendario-coach.js';

// Orario normalizzato HH:MM: i formati storici "9:00" e
// "09:00:00" in scheda non devono rendere l'appuntamento
// inspostabile. Vuoto/invalido -> ''.
export function normalizzaOraCalendario(ora) {
  const m = String(ora || '').trim().match(/^([01]?\d|2[0-3]):([0-5]\d)(?::[0-5]\d)?$/);
  return m ? `${m[1].padStart(2, '0')}:${m[2]}` : '';
}

// --- Macchina a stati dello spostamento sul calendario base ---

export function avviaSpostamentoCalendario(appuntamento) {
  return appuntamento ? { appuntamento, dataPronta: '' } : null;
}

export function toccoGiornoSpostamento(spostamento, iso) {
  if (!spostamento || !dataIsoValida(iso)) {
    return { spostamento, azione: 'lista', data: iso || '' };
  }
  if (spostamento.dataPronta !== iso) {
    return {
      spostamento: { ...spostamento, dataPronta: iso },
      azione: 'lista',
      data: iso,
    };
  }
  return { spostamento, azione: 'salva', data: iso };
}

export function cambiaMeseSpostamento(spostamento) {
  return spostamento ? { ...spostamento, dataPronta: '' } : spostamento;
}

// --- Errori specifici ---

class ErroreCalendarioCoach extends Error {
  constructor(codice, messaggio, dettaglio = '') {
    super(messaggio);
    this.codice = codice;
    this.messaggio = messaggio;
    this.dettaglio = dettaglio;
  }
}

const testoPulito = (valore) => String(valore || '').replace(/\s+/g, ' ').trim().slice(0, 300);

function dettaglioErrore(error) {
  if (!error) return '';
  return [
    error.code ? `codice ${error.code}` : '',
    testoPulito(error.message),
    testoPulito(error.details),
    testoPulito(error.hint),
  ].filter(Boolean).join(' · ');
}

function erroreDaSupabase(error, contesto) {
  const codice = String(error?.code || '');
  const messaggio = String(error?.message || error || '');
  const dettaglio = dettaglioErrore(error);
  const suffisso = dettaglio ? ` (${dettaglio})` : '';
  if (codice === '42501' || /row-level security|permission denied|not authorized/i.test(messaggio)) {
    return new ErroreCalendarioCoach(
      'PERMESSI',
      `Errore: appuntamento non salvato. Permessi coach/sessione non validi per ${contesto}: esci e rientra come coach, poi tocca di nuovo il giorno${suffisso}.`,
      dettaglio,
    );
  }
  if (codice === 'PGRST301' || /jwt|session.*expired|invalid.*token|not authenticated/i.test(messaggio)) {
    return new ErroreCalendarioCoach(
      'SESSIONE',
      `Errore: appuntamento non salvato. Sessione coach scaduta durante ${contesto}: esci e rientra, poi tocca di nuovo il giorno${suffisso}.`,
      dettaglio,
    );
  }
  if (codice === '23505') {
    return new ErroreCalendarioCoach(
      'DUPLICATO',
      `Errore: appuntamento non salvato. Esiste già una riga calendario in conflitto per questo cliente/nome${suffisso}.`,
      dettaglio,
    );
  }
  if (codice === '23503') {
    return new ErroreCalendarioCoach(
      'CLIENTE_MANCANTE',
      `Errore: appuntamento non salvato. Il cliente collegato non esiste più nel database${suffisso}.`,
      dettaglio,
    );
  }
  if (codice === '23514' || codice === '22007' || codice === '22008') {
    return new ErroreCalendarioCoach(
      'DATI_NON_VALIDI',
      `Errore: appuntamento non salvato. Il database ha rifiutato data, orario o nome dell'appuntamento${suffisso}.`,
      dettaglio,
    );
  }
  if (/failed to fetch|network|load failed|timeout/i.test(messaggio)) {
    return new ErroreCalendarioCoach(
      'RETE',
      `Errore: appuntamento non salvato. Connessione interrotta durante ${contesto}: tocca di nuovo il giorno${suffisso}.`,
      dettaglio,
    );
  }
  return new ErroreCalendarioCoach(
    codice || 'DATABASE',
    `Errore: appuntamento non salvato. Il database ha rifiutato ${contesto}${suffisso}. Tocca di nuovo il giorno per riprovare.`,
    dettaglio,
  );
}

function erroreNessunaRiga(contesto) {
  return new ErroreCalendarioCoach(
    'NESSUNA_RIGA',
    `Errore: appuntamento non salvato. ${contesto} non ha restituito nessuna riga: scheda/riga non trovata oppure sessione coach/permessi RLS non validi. Esci e rientra come coach, poi tocca di nuovo il giorno.`,
  );
}

function erroreVerifica(contesto, atteso, ricevuto) {
  return new ErroreCalendarioCoach(
    'VERIFICA',
    `Errore: appuntamento non salvato. ${contesto} ha restituito ${ricevuto || 'valori vuoti'} invece di ${atteso}. Tocca di nuovo il giorno per riprovare.`,
  );
}

const dataSalvata = (valore) => String(valore || '').slice(0, 10);
const oraSalvata = (valore) => String(valore || '').slice(0, 5);

function verificaRigaCalendario(riga, prossimoCheck, contesto) {
  if (!riga) throw erroreNessunaRiga(contesto);
  if (dataSalvata(riga.data_check) !== prossimoCheck.data
    || oraSalvata(riga.ora_check) !== prossimoCheck.ora) {
    throw erroreVerifica(
      contesto,
      `${prossimoCheck.data} ${prossimoCheck.ora}`,
      `${dataSalvata(riga.data_check)} ${oraSalvata(riga.ora_check)}`,
    );
  }
  return riga;
}

// --- Salvataggio unico ---

export async function salvaAppuntamentoCalendarioCoach({ supabase, voce, prossimoCheck: prossimoCheckGrezzo }) {
  const prossimoCheck = prossimoCheckGrezzo?.data
    ? { data: prossimoCheckGrezzo.data, ora: normalizzaOraCalendario(prossimoCheckGrezzo.ora) }
    : { data: '', ora: '' };
  const clienteIdGrezzo = voce?.cliente?.id || '';
  const nomeManuale = nomeCalendarioValido(
    voce?.nomeManuale || (voce?.manuale ? voce?.cliente?.nome : ''),
  );
  const manuale = Boolean(nomeManuale
    && (voce?.manuale || String(clienteIdGrezzo).startsWith('calendario:')));
  const clienteId = manuale ? null : clienteIdGrezzo;
  const rigaIniziale = voce?.appuntamentoSenzaScheda || null;

  const esegui = async () => {
    if (!manuale && !clienteId) {
      throw new ErroreCalendarioCoach('CLIENTE_MANCANTE', 'Errore: cliente non trovato.');
    }
    if (prossimoCheck?.data && !dataIsoValida(prossimoCheck.data)) {
      throw new ErroreCalendarioCoach('DATI_NON_VALIDI', 'Errore: scegli una data valida.');
    }
    if (prossimoCheck?.data && !oraValida(prossimoCheck.ora)) {
      throw new ErroreCalendarioCoach('DATI_NON_VALIDI', "Errore: scegli anche l'orario.");
    }

    const eliminaRigaCalendario = async () => {
      let query = supabase.from('appuntamenti_calendario_coach').delete();
      if (rigaIniziale?.id) query = query.eq('id', rigaIniziale.id);
      else if (manuale) {
        query = query.is('cliente_id', null)
          .eq('nome_normalizzato', normalizzaNomeCalendario(nomeManuale));
      } else query = query.eq('cliente_id', clienteId);
      const { error } = await query;
      if (error) throw erroreDaSupabase(error, "l'eliminazione della vecchia riga calendario");
      return {
        rigaCalendarioRimossaId: rigaIniziale?.id || null,
        rigaCalendarioRimossaClienteId: manuale ? null : clienteId,
        rigaCalendarioRimossaNomeNormalizzato: manuale
          ? normalizzaNomeCalendario(nomeManuale) : null,
      };
    };

    // Scheda più recente letta fresca: il riepilogo in memoria
    // decide solo cosa si vede, mai dove si scrive. Se la scheda
    // nota al pannello non si ritrova, è un errore specifico
    // (sessione/RLS/scheda eliminata), non un salvataggio
    // silenzioso nella tabella sbagliata.
    let scheda = null;
    if (!manuale) {
      const { data: schedeCliente, error } = await supabase
        .from('schede')
        .select('*')
        .eq('cliente_id', clienteId);
      if (error) throw erroreDaSupabase(error, 'la lettura della programmazione più recente');
      scheda = ordinaSchedePerDataProgrammazione(
        (schedeCliente || []).filter((s) => !s.dati?.cestinata),
      )[0] || null;
      if (voce?.scheda?.id && !scheda) {
        throw erroreNessunaRiga('La lettura della programmazione più recente');
      }
    }

    if (!prossimoCheck?.data) {
      if (!scheda) {
        const rimossa = await eliminaRigaCalendario();
        return {
          ok: true,
          tipo: 'eliminato',
          ...rimossa,
          messaggio: 'Appuntamento eliminato dal calendario.',
        };
      }
      const rimossa = rigaIniziale ? await eliminaRigaCalendario() : {};
      const { data: aggiornata, error } = await supabase
        .from('schede')
        .update({
          dati: { ...(scheda.dati || {}), prossimoCheck: { data: '', ora: '' } },
          updated_at: new Date().toISOString(),
        })
        .eq('id', scheda.id)
        .select('*')
        .maybeSingle();
      if (error) throw erroreDaSupabase(error, "l'eliminazione del prossimo check dalla scheda");
      if (!aggiornata) throw erroreNessunaRiga("L'eliminazione del prossimo check dalla scheda");
      return {
        ok: true,
        tipo: 'eliminato',
        scheda: aggiornata,
        ...rimossa,
        messaggio: 'Appuntamento eliminato anche dalla scheda.',
      };
    }

    if (scheda) {
      const { data: aggiornata, error } = await supabase
        .from('schede')
        .update({
          dati: { ...(scheda.dati || {}), prossimoCheck },
          updated_at: new Date().toISOString(),
        })
        .eq('id', scheda.id)
        .select('*')
        .maybeSingle();
      if (error) throw erroreDaSupabase(error, 'il salvataggio del prossimo check sulla scheda');
      if (!aggiornata) throw erroreNessunaRiga('Il salvataggio del prossimo check sulla scheda');
      const salvato = aggiornata.dati?.prossimoCheck || {};
      if (dataSalvata(salvato.data) !== prossimoCheck.data
        || oraSalvata(salvato.ora) !== prossimoCheck.ora) {
        throw erroreVerifica(
          'Il salvataggio sulla scheda',
          `${prossimoCheck.data} ${prossimoCheck.ora}`,
          `${dataSalvata(salvato.data)} ${oraSalvata(salvato.ora)}`,
        );
      }
      // La vecchia riga solo-calendario è assorbita: il trigger
      // sync la elimina già, questa delete idempotente copre le
      // righe manuali/associate rimaste.
      const rimossa = rigaIniziale ? await eliminaRigaCalendario() : {};
      return {
        ok: true,
        tipo: 'scheda',
        scheda: aggiornata,
        ...rimossa,
        messaggio: 'Appuntamento salvato e sincronizzato con la scheda.',
      };
    }

    let riga = null;
    if (manuale) {
      const valori = {
        cliente_id: null,
        nome_calendario: nomeManuale,
        data_check: prossimoCheck.data,
        ora_check: prossimoCheck.ora,
        updated_at: new Date().toISOString(),
      };
      const aggiornaPerId = async (id) => {
        const { data, error } = await supabase
          .from('appuntamenti_calendario_coach')
          .update(valori)
          .eq('id', id)
          .select('*')
          .maybeSingle();
        if (error) throw erroreDaSupabase(error, "l'aggiornamento dell'appuntamento solo-calendario");
        return data;
      };
      if (rigaIniziale?.id) riga = await aggiornaPerId(rigaIniziale.id);
      if (!riga) {
        const { data: esistente, error: erroreLettura } = await supabase
          .from('appuntamenti_calendario_coach')
          .select('*')
          .is('cliente_id', null)
          .eq('nome_normalizzato', normalizzaNomeCalendario(nomeManuale))
          .maybeSingle();
        if (erroreLettura) {
          throw erroreDaSupabase(erroreLettura, "la ricerca dell'appuntamento solo-calendario");
        }
        if (esistente?.id) riga = await aggiornaPerId(esistente.id);
      }
      if (!riga) {
        const { data, error } = await supabase
          .from('appuntamenti_calendario_coach')
          .insert(valori)
          .select('*')
          .maybeSingle();
        if (error?.code === '23505') {
          // Corsa/duplicato nome: rileggi la riga vincente e
          // aggiorna quella, niente doppione e niente falso errore.
          const { data: esistente, error: erroreLettura } = await supabase
            .from('appuntamenti_calendario_coach')
            .select('*')
            .is('cliente_id', null)
            .eq('nome_normalizzato', normalizzaNomeCalendario(nomeManuale))
            .maybeSingle();
          if (erroreLettura) {
            throw erroreDaSupabase(erroreLettura, "la ricerca dell'appuntamento solo-calendario");
          }
          if (esistente?.id) riga = await aggiornaPerId(esistente.id);
          else throw erroreDaSupabase(error, "l'inserimento dell'appuntamento solo-calendario");
        } else if (error) {
          throw erroreDaSupabase(error, "l'inserimento dell'appuntamento solo-calendario");
        } else riga = data;
      }
    } else {
      const { data, error } = await supabase
        .from('appuntamenti_calendario_coach')
        .upsert({
          cliente_id: clienteId,
          nome_calendario: null,
          data_check: prossimoCheck.data,
          ora_check: prossimoCheck.ora,
          updated_at: new Date().toISOString(),
        }, { onConflict: 'cliente_id' })
        .select('*')
        .maybeSingle();
      if (error) throw erroreDaSupabase(error, "il salvataggio dell'appuntamento solo-calendario");
      riga = data;
    }

    verificaRigaCalendario(riga, prossimoCheck, "Il salvataggio dell'appuntamento solo-calendario");
    return {
      ok: true,
      tipo: 'calendario',
      rigaCalendario: riga,
      messaggio: manuale
        ? 'Appuntamento salvato solo nel calendario (persona non registrata).'
        : 'Appuntamento salvato nel calendario (cliente senza programmazione).',
    };
  };

  try {
    return await esegui();
  } catch (error) {
    const strutturato = error instanceof ErroreCalendarioCoach
      ? error
      : erroreDaSupabase(error, 'il salvataggio dell’appuntamento');
    const sessioneDaRinnovare = ['SESSIONE', 'PERMESSI', 'NESSUNA_RIGA'].includes(strutturato.codice);
    if (sessioneDaRinnovare && typeof supabase?.auth?.refreshSession === 'function') {
      try {
        const { error: erroreRefresh } = await supabase.auth.refreshSession();
        if (!erroreRefresh) return await esegui();
      } catch (e) {
        // Sotto resta l'errore specifico originale.
      }
    }
    return {
      ok: false,
      codice: strutturato.codice,
      messaggio: strutturato.messaggio,
      dettaglio: strutturato.dettaglio || '',
    };
  }
}
