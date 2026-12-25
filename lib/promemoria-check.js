// Promemoria check separato e cancellabile (2026-12-18).
//
// Confini del modulo, per poterlo eliminare senza intaccare
// campanella e chat normale:
// - legge il check dalla stessa fonte del calendario e dell'avviso
//   coach 20 minuti, con la stessa precedenza: prossimoCheck
//   completo della scheda più recente prima, riga solo-calendario
//   solo senza check completo in scheda (RPC
//   promemoria_check_candidati_v2); percorsi/log restano separati;
// - scrive un normale messaggio coach in chat, sempre, anche con
//   campanella disattivata o push non configurata;
// - il banner parte solo tramite inviaPushCliente esistente, quindi
//   solo sui dispositivi con campanella attiva;
// - anti-duplicati nella tabella dedicata promemoria_check_log
//   (unique cliente+data) e nella chiave idempotenza del messaggio;
// - retry nella finestra 09:00-11:59 Europe/Rome: le corse delle
//   10 e delle 11 riprovano solo il banner, mai un secondo messaggio;
// - cambio ora (punto 9 audit21): prima dell'invio riuscito il
//   pendente si aggiorna (log e messaggio già in chat, stessa riga,
//   nessun secondo messaggio); dopo l'invio parte un correttivo
//   chiaro in chat+banner con chiave propria, e finché il banner
//   non è consegnato le corse successive riprovano solo il banner
//   del correttivo (l'ora nel log resta la vecchia fino a consegna).
//
// Rimozione: togliere cron da vercel.json, rotta
// app/api/cron/promemoria-check, questo file,
// lib/promemoria-check-testo.js, components/TestoMessaggioChat.js
// (ripristinando {testo} in cliente/coach), test e docs dedicati;
// poi in Supabase drop table promemoria_check_log e drop function
// promemoria_check_candidati_v2(date). I messaggi già in chat restano
// testo normale se non si vogliono cancellare.

import { testoCorrezionePromemoriaCheck, testoPromemoriaCheck } from './promemoria-check-testo.js';
import { conteggioNumerinoCliente } from './numerino-cliente.js';

export const FUSO_PROMEMORIA = 'Europe/Rome';
export const ORA_INIZIO_PROMEMORIA = 9;
export const ORA_FINE_PROMEMORIA = 12; // esclusa: ultima corsa 11:xx

function partiRoma(adesso) {
  const parti = new Intl.DateTimeFormat('en-GB', {
    timeZone: FUSO_PROMEMORIA,
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
    hour: '2-digit',
    minute: '2-digit',
    hourCycle: 'h23',
  }).formatToParts(adesso);
  const valori = Object.fromEntries(parti.map((p) => [p.type, p.value]));
  return {
    anno: Number(valori.year),
    mese: Number(valori.month),
    giorno: Number(valori.day),
    ora: Number(valori.hour),
    minuto: Number(valori.minute),
  };
}

const isoData = (anno, mese, giorno) => [
  String(anno).padStart(4, '0'),
  String(mese).padStart(2, '0'),
  String(giorno).padStart(2, '0'),
].join('-');

// Finestra giornaliera: giorno prima del check, dalle 09:00 alle
// 11:59 Europe/Rome. Il cron Vercel gira ogni ora (UTC) e questa
// funzione decide con l'ora italiana, quindi vale anche con ora
// legale/solare e cambio anno. Fuori finestra: nessuna azione.
export function finestraPromemoria(adesso = new Date()) {
  const p = partiRoma(adesso);
  const oggi = isoData(p.anno, p.mese, p.giorno);
  const domaniUtc = new Date(Date.UTC(p.anno, p.mese - 1, p.giorno + 1));
  const dataCheck = isoData(
    domaniUtc.getUTCFullYear(),
    domaniUtc.getUTCMonth() + 1,
    domaniUtc.getUTCDate(),
  );
  return {
    attiva: p.ora >= ORA_INIZIO_PROMEMORIA && p.ora < ORA_FINE_PROMEMORIA,
    oggi,
    dataCheck,
    oraRoma: p.ora,
    minutoRoma: p.minuto,
  };
}

export function chiavePromemoriaCheck(clienteId, dataCheck) {
  return `promemoria-check:${clienteId}:${dataCheck}`;
}

const COLONNE_LOG = 'id, cliente_id, data_check, ora_check, chiave, testo, messaggio_id, tentativi, push_esito, push_inviata_at, created_at, updated_at';

async function leggiLog(admin, chiave) {
  return admin
    .from('promemoria_check_log')
    .select(COLONNE_LOG)
    .eq('chiave', chiave)
    .maybeSingle();
}

async function aggiornaLog(admin, id, patch) {
  const { error } = await admin
    .from('promemoria_check_log')
    .update({ ...patch, updated_at: new Date().toISOString() })
    .eq('id', id);
  return error || null;
}

async function leggiMessaggio(admin, chiave) {
  return admin
    .from('messaggi')
    .select('id, cliente_id, autore, testo, chiave_idempotenza, created_at')
    .eq('chiave_idempotenza', chiave)
    .maybeSingle();
}

// Inserisce il messaggio chat una sola volta. La chiave idempotenza
// unica su messaggi protegge anche da corse parallele e da un log
// rimasto senza messaggio dopo un errore transitorio.
async function assicuraMessaggio(admin, log) {
  if (log.messaggio_id) {
    const esistente = await leggiMessaggio(admin, log.chiave);
    if (esistente.error) return { errore: esistente.error };
    if (esistente.data) return { messaggio: esistente.data, creato: false };
    // Messaggio eliminato dal coach dopo l'invio: non ricrearlo.
    return { eliminato: true };
  }

  const inserimento = await admin
    .from('messaggi')
    .insert({
      cliente_id: log.cliente_id,
      autore: 'coach',
      testo: log.testo,
      letto: false,
      chiave_idempotenza: log.chiave,
    })
    .select('id, cliente_id, autore, testo, chiave_idempotenza, created_at')
    .single();

  if (!inserimento.error) {
    const erroreLog = await aggiornaLog(admin, log.id, { messaggio_id: inserimento.data.id });
    if (erroreLog) console.error('Promemoria: collegamento log/messaggio fallito:', erroreLog.code || '');
    return { messaggio: inserimento.data, creato: true };
  }

  if (inserimento.error.code === '23505') {
    const esistente = await leggiMessaggio(admin, log.chiave);
    if (esistente.error) return { errore: esistente.error };
    if (esistente.data) {
      await aggiornaLog(admin, log.id, { messaggio_id: esistente.data.id });
      return { messaggio: esistente.data, creato: false };
    }
  }
  return { errore: inserimento.error };
}


// Correttivo dopo invio riuscito (punto 9): nuovo messaggio chiaro
// con chiave idempotenza propria per la nuova ora. L'ora nel log si
// aggiorna solo a banner consegnato: prima, le corse successive
// ritrovano il correttivo dalla chiave e riprovano solo il banner,
// mai un secondo correttivo. Correttivo eliminato dal coach (id
// ricordato in push_esito, messaggio assente): non si ricrea.
async function inviaCorrezione(admin, log, { clienteId, dataCheck, oraCheck, testo, candidato, inviaPush }) {
  const testoCorrezione = testoCorrezionePromemoriaCheck({
    nome: candidato.nome_profilo || candidato.nome_scheda,
    dataCheck,
    oraCheck,
  });
  if (!testoCorrezione) return { clienteId, esito: 'saltato-dati-non-validi' };
  const chiaveCorrezione = `${log.chiave}:correzione:${oraCheck}`;

  if (log.messaggio_id) {
    const originale = await leggiMessaggio(admin, log.chiave);
    if (originale.error) return { clienteId, esito: 'errore-messaggio', codice: originale.error.code || '' };
    if (!originale.data) {
      await aggiornaLog(admin, log.id, { ora_check: oraCheck, testo });
      return { clienteId, esito: 'correzione-saltata-messaggio-eliminato' };
    }
  }

  const esistente = await leggiMessaggio(admin, chiaveCorrezione);
  if (esistente.error) return { clienteId, esito: 'errore-messaggio', codice: esistente.error.code || '' };
  let messaggio = esistente.data;
  let creato = false;
  if (!messaggio) {
    if (log.push_esito?.correzioneOra === oraCheck && log.push_esito?.correzioneMessaggioId) {
      await aggiornaLog(admin, log.id, { ora_check: oraCheck, testo });
      return { clienteId, esito: 'correzione-eliminata' };
    }
    const inserimento = await admin
      .from('messaggi')
      .insert({
        cliente_id: clienteId,
        autore: 'coach',
        testo: testoCorrezione,
        letto: false,
        chiave_idempotenza: chiaveCorrezione,
      })
      .select('id, cliente_id, autore, testo, chiave_idempotenza, created_at')
      .single();
    if (inserimento.error && inserimento.error.code === '23505') {
      const ritrovato = await leggiMessaggio(admin, chiaveCorrezione);
      if (ritrovato.error || !ritrovato.data) {
        return { clienteId, esito: 'errore-messaggio', codice: ritrovato.error?.code || '' };
      }
      messaggio = ritrovato.data;
    } else if (inserimento.error) {
      return { clienteId, esito: 'errore-messaggio', codice: inserimento.error.code || '' };
    } else {
      messaggio = inserimento.data;
      creato = true;
    }
  }

  let push;
  try {
    push = await inviaPush(admin, clienteId, {
      titolo: 'Correzione orario check',
      corpo: messaggio.testo,
      url: '/cliente',
      tag: chiaveCorrezione,
      numerino: await conteggioNumerinoCliente(admin, clienteId),
    });
  } catch (e) {
    console.error('Promemoria: push correzione fallita:', e?.name || 'errore');
    push = { inviate: 0, fallite: 0, configurata: false, motivo: 'errore-invio' };
  }
  const consegnata = Number(push?.inviate || 0) > 0;
  const erroreLog = await aggiornaLog(admin, log.id, {
    tentativi: Number(log.tentativi || 0) + 1,
    push_esito: { ...push, correzioneOra: oraCheck, correzioneMessaggioId: messaggio.id },
    ...(consegnata
      ? { ora_check: oraCheck, testo, push_inviata_at: new Date().toISOString() }
      : {}),
  });
  if (erroreLog) console.error('Promemoria: esito correzione non registrato:', erroreLog.code || '');
  return {
    clienteId,
    esito: consegnata ? 'correzione-inviata' : 'correzione-chat-senza-banner',
    messaggioCreato: creato,
    push,
  };
}

async function processaCandidato(admin, candidato, dataCheck, inviaPush, adesso) {
  const clienteId = candidato.cliente_id;
  const oraCheck = candidato.ora_check;
  const testo = testoPromemoriaCheck({
    nome: candidato.nome_profilo || candidato.nome_scheda,
    dataCheck,
    oraCheck,
    sesso: candidato.sesso,
  });
  if (!testo) return { clienteId, esito: 'saltato-dati-non-validi' };

  const chiave = chiavePromemoriaCheck(clienteId, dataCheck);

  // Claim atomico: unique (cliente_id, data_check) e unique chiave.
  // Chi perde la corsa rilegge il log esistente e al massimo riprova
  // il banner: mai un secondo messaggio in chat.
  let log = null;
  const claim = await admin
    .from('promemoria_check_log')
    .insert({
      cliente_id: clienteId,
      data_check: dataCheck,
      ora_check: oraCheck,
      chiave,
      testo,
    })
    .select(COLONNE_LOG)
    .single();

  if (!claim.error) {
    log = claim.data;
  } else if (claim.error.code === '23505') {
    const esistente = await leggiLog(admin, chiave);
    if (esistente.error) return { clienteId, esito: 'errore-lettura-log', codice: esistente.error.code || '' };
    if (!esistente.data) return { clienteId, esito: 'errore-log-assente' };
    log = esistente.data;
  } else {
    return { clienteId, esito: 'errore-claim', codice: claim.error.code || '' };
  }

  // Cambio ora rispetto al log (punto 9): pendente si aggiorna,
  // già inviato riceve il correttivo. Stessa ora: regole di sempre.
  const oraCambiata = Boolean(claim.error) && log.ora_check !== oraCheck;
  if (log.push_inviata_at && !oraCambiata) return { clienteId, esito: 'gia-inviato' };

  // Claim recente senza messaggio: un'altra corsa sta lavorando.
  // Dopo 10 minuti si recupera (errore transitorio alla prima corsa),
  // ma solo se nessun tentativo push è mai partito: se il messaggio
  // c'era ed è stato eliminato, non va ricreato.
  if (!log.messaggio_id && Number(log.tentativi || 0) > 0 && !log.push_inviata_at) {
    return { clienteId, esito: 'messaggio-eliminato' };
  }
  if (!log.messaggio_id && claim.error) {
    const etaMs = adesso.getTime() - new Date(log.updated_at || log.created_at || 0).getTime();
    if (etaMs < 10 * 60 * 1000) return { clienteId, esito: 'in-corso' };
  }
  if (claim.error) {
    // Reclamo atomico sulle corse successive: due cron paralleli non
    // devono inviare due banner (né due correttivi). Vince solo chi
    // aggiorna la riga con updated_at esatto letto; l'altro si ferma
    // come in-corso. Per il correttivo push_inviata_at è già pieno:
    // il reclamo non lo richiede vuoto, lo serializza updated_at.
    const reclamo = await admin
      .from('promemoria_check_log')
      .update({ updated_at: adesso.toISOString() })
      .eq('id', log.id)
      .eq('updated_at', log.updated_at)
      .select(COLONNE_LOG)
      .maybeSingle();
    if (reclamo.error) return { clienteId, esito: 'errore-reclamo-log', codice: reclamo.error.code || '' };
    if (!reclamo.data) return { clienteId, esito: 'in-corso' };
    log = reclamo.data;
  }

  if (oraCambiata && log.push_inviata_at) {
    return inviaCorrezione(admin, log, {
      clienteId, dataCheck, oraCheck, testo, candidato, inviaPush,
    });
  }
  if (oraCambiata) {
    // Pendente: aggiorna log e, se già in chat, lo stesso messaggio
    // (stesso id): il cliente vede solo l'ora nuova, poi parte il
    // banner con il testo nuovo. Messaggio eliminato dal coach:
    // non si ricrea, come sempre.
    if (log.messaggio_id) {
      const esistente = await leggiMessaggio(admin, log.chiave);
      if (esistente.error) return { clienteId, esito: 'errore-messaggio', codice: esistente.error.code || '' };
      if (!esistente.data) return { clienteId, esito: 'messaggio-eliminato' };
      const { error: errTesto } = await admin
        .from('messaggi')
        .update({ testo })
        .eq('id', esistente.data.id);
      if (errTesto) return { clienteId, esito: 'errore-aggiornamento-pendente', codice: errTesto.code || '' };
    }
    const erroreLog = await aggiornaLog(admin, log.id, { ora_check: oraCheck, testo });
    if (erroreLog) return { clienteId, esito: 'errore-aggiornamento-pendente', codice: erroreLog.code || '' };
    log = { ...log, ora_check: oraCheck, testo };
  }

  const esitoMessaggio = await assicuraMessaggio(admin, log);
  if (esitoMessaggio.eliminato) return { clienteId, esito: 'messaggio-eliminato' };
  if (esitoMessaggio.errore) {
    return { clienteId, esito: 'errore-messaggio', codice: esitoMessaggio.errore.code || '' };
  }

  // Chat sempre presente a questo punto. Banner solo se la
  // campanella è attiva: lo decide inviaPushCliente leggendo
  // notifiche_dispositivi, senza modifiche alla campanella.
  let push;
  try {
    push = await inviaPush(admin, clienteId, {
      titolo: 'Promemoria check',
      corpo: esitoMessaggio.messaggio.testo,
      url: '/cliente',
      tag: chiave,
      numerino: await conteggioNumerinoCliente(admin, clienteId),
    });
  } catch (e) {
    console.error('Promemoria: push fallita:', e?.name || 'errore');
    push = { inviate: 0, fallite: 0, configurata: false, motivo: 'errore-invio' };
  }

  const consegnata = Number(push?.inviate || 0) > 0;
  const erroreLog = await aggiornaLog(admin, log.id, {
    messaggio_id: esitoMessaggio.messaggio.id,
    tentativi: Number(log.tentativi || 0) + 1,
    push_esito: push,
    push_inviata_at: consegnata ? new Date().toISOString() : null,
  });
  if (erroreLog) console.error('Promemoria: esito push non registrato:', erroreLog.code || '');

  return {
    clienteId,
    esito: consegnata ? 'inviato' : 'chat-senza-banner',
    messaggioCreato: esitoMessaggio.creato,
    push,
  };
}

// Esegue una corsa. inviaPush è iniettata dalla rotta cron
// (inviaPushCliente) e dai test (finta): questo modulo non importa
// web-push e non tocca la campanella.
export async function eseguiPromemoriaCheck({ admin, adesso = new Date(), inviaPush }) {
  const finestra = finestraPromemoria(adesso);
  if (!finestra.attiva) {
    return { ok: true, attiva: false, ...finestra, candidati: 0, risultati: [] };
  }
  if (!admin || typeof inviaPush !== 'function') {
    return { ok: false, attiva: true, ...finestra, errore: 'configurazione-mancante', candidati: 0, risultati: [] };
  }

  const { data: candidati, error } = await admin.rpc('promemoria_check_candidati_v2', {
    data_target: finestra.dataCheck,
  });
  if (error) {
    console.error('Promemoria: lettura candidati fallita:', error.code || '');
    return { ok: false, attiva: true, ...finestra, errore: 'lettura-candidati', codice: error.code || '', candidati: 0, risultati: [] };
  }

  const lista = candidati || [];
  const risultati = [];
  // Piccoli gruppi paralleli: decine di clienti senza serializzare
  // ogni push (timeout 8s) oltre la durata della rotta cron.
  for (let i = 0; i < lista.length; i += 5) {
    const gruppo = lista.slice(i, i + 5);
    risultati.push(...await Promise.all(
      gruppo.map((candidato) => processaCandidato(admin, candidato, finestra.dataCheck, inviaPush, adesso)),
    ));
  }

  const errori = risultati.filter((r) => String(r.esito || '').startsWith('errore')).length;
  return { ok: errori === 0, attiva: true, ...finestra, candidati: lista.length, errori, risultati };
}
