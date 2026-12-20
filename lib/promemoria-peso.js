// Promemoria peso separato e cancellabile (2026-12-19).
//
// Confini del modulo, per poterlo eliminare senza intaccare
// campanella, chat normale e promemoria check:
// - legge solo le assegnazioni coach promemoria_peso_clienti
//   (giorno settimana + uno tra 06:00, 14:00, 20:00 Europe/Rome)
//   tramite RPC promemoria_peso_candidati;
// - scrive un normale messaggio coach in chat, sempre, anche con
//   campanella disattivata o push non configurata;
// - il banner parte solo tramite inviaPushCliente esistente, quindi
//   solo sui dispositivi con campanella attiva;
// - anti-duplicati nella tabella dedicata promemoria_peso_log
//   (unique cliente+data+ora) e nella chiave idempotenza del
//   messaggio: una sola volta a settimana per combinazione;
// - cron ogni 15 minuti, finestra solo nell'ora scelta
//   (06:00-06:59, 14:00-14:59, 20:00-20:59 Europe/Rome): le corse
//   successive nella stessa ora riprovano solo il banner, mai un
//   secondo messaggio. Fuori da quell'ora nessuna azione.
//
// Rimozione: togliere il cron promemoria-peso da vercel.json, rotta
// app/api/cron/promemoria-peso, questo file,
// lib/promemoria-peso-testo.js, components/PromemoriaPesoCoach.js,
// pulsante/stato/caricamento in app/coach/page.js, ramo peso in
// components/TestoMessaggioChat.js, test e docs dedicati; poi in
// Supabase drop function promemoria_peso_candidati(smallint, text),
// drop table promemoria_peso_log e promemoria_peso_clienti. I
// messaggi già in chat restano testo normale se non si vogliono
// cancellare.

import { conteggioNumerinoCliente } from './numerino-cliente.js';
import {
  TESTO_PROMEMORIA_PESO,
  giornoPromemoriaPesoValido,
  oraPromemoriaPesoValida,
} from './promemoria-peso-testo.js';

export const FUSO_PROMEMORIA_PESO = 'Europe/Rome';

const GIORNI_ISO = { Mon: 1, Tue: 2, Wed: 3, Thu: 4, Fri: 5, Sat: 6, Sun: 7 };

function partiRoma(adesso) {
  const parti = new Intl.DateTimeFormat('en-GB', {
    timeZone: FUSO_PROMEMORIA_PESO,
    weekday: 'short',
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
    giornoMese: Number(valori.day),
    giornoSettimana: GIORNI_ISO[valori.weekday],
    ora: Number(valori.hour),
    minuto: Number(valori.minute),
  };
}

const isoData = (anno, mese, giorno) => [
  String(anno).padStart(4, '0'),
  String(mese).padStart(2, '0'),
  String(giorno).padStart(2, '0'),
].join('-');

// Finestra: solo l'ora scelta del giorno scelto, Europe/Rome
// (ora legale/solare gestita). Il cron gira ogni 15 minuti: la
// prima corsa crea chat+banner, le altre nella stessa ora
// riprovano solo il banner se non consegnato.
export function finestraPromemoriaPeso(adesso = new Date()) {
  const p = partiRoma(adesso);
  const ora = `${String(p.ora).padStart(2, '0')}:00`;
  return {
    attiva: giornoPromemoriaPesoValido(p.giornoSettimana) && oraPromemoriaPesoValida(ora),
    data: isoData(p.anno, p.mese, p.giornoMese),
    giorno: p.giornoSettimana,
    ora,
    oraRoma: p.ora,
    minutoRoma: p.minuto,
  };
}

export function chiavePromemoriaPeso(clienteId, data, ora) {
  return `promemoria-peso:${clienteId}:${data}:${ora}`;
}

const COLONNE_LOG = 'id, cliente_id, data_invito, giorno, ora, chiave, testo, messaggio_id, tentativi, push_esito, push_inviata_at, created_at, updated_at';

async function leggiLog(admin, chiave) {
  return admin
    .from('promemoria_peso_log')
    .select(COLONNE_LOG)
    .eq('chiave', chiave)
    .maybeSingle();
}

async function aggiornaLog(admin, id, patch) {
  const { error } = await admin
    .from('promemoria_peso_log')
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
    if (erroreLog) console.error('Promemoria peso: collegamento log/messaggio fallito:', erroreLog.code || '');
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

async function processaCandidato(admin, candidato, finestra, inviaPush, adesso) {
  const clienteId = candidato.cliente_id;
  if (!clienteId || Number(candidato.giorno) !== finestra.giorno || candidato.ora !== finestra.ora) {
    return { clienteId, esito: 'saltato-dati-non-validi' };
  }
  const chiave = chiavePromemoriaPeso(clienteId, finestra.data, finestra.ora);

  // Claim atomico: unique (cliente_id, data_invito, ora) e unique
  // chiave. Chi perde la corsa rilegge il log esistente e al
  // massimo riprova il banner: mai un secondo messaggio in chat.
  let log = null;
  const claim = await admin
    .from('promemoria_peso_log')
    .insert({
      cliente_id: clienteId,
      data_invito: finestra.data,
      giorno: finestra.giorno,
      ora: finestra.ora,
      chiave,
      testo: TESTO_PROMEMORIA_PESO,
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

  if (log.push_inviata_at) return { clienteId, esito: 'gia-inviato' };

  // Claim recente senza messaggio: un'altra corsa sta lavorando.
  // Dopo 10 minuti si recupera (errore transitorio alla prima
  // corsa; il cron riprova ogni 15 minuti), ma solo se nessun
  // tentativo push è mai partito: se il messaggio c'era ed è stato
  // eliminato, non va ricreato.
  if (!log.messaggio_id && Number(log.tentativi || 0) > 0) {
    return { clienteId, esito: 'messaggio-eliminato' };
  }
  if (!log.messaggio_id && claim.error) {
    const etaMs = adesso.getTime() - new Date(log.updated_at || log.created_at || 0).getTime();
    if (etaMs < 10 * 60 * 1000) return { clienteId, esito: 'in-corso' };
  }
  if (claim.error) {
    // Reclamo atomico sulle corse successive: due cron paralleli
    // non devono inviare due banner. Vince solo chi aggiorna la
    // riga con updated_at esatto letto; l'altro si ferma.
    const reclamo = await admin
      .from('promemoria_peso_log')
      .update({ updated_at: adesso.toISOString() })
      .eq('id', log.id)
      .eq('updated_at', log.updated_at)
      .is('push_inviata_at', null)
      .select(COLONNE_LOG)
      .maybeSingle();
    if (reclamo.error) return { clienteId, esito: 'errore-reclamo-log', codice: reclamo.error.code || '' };
    if (!reclamo.data) return { clienteId, esito: 'in-corso' };
    log = reclamo.data;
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
      titolo: 'Promemoria peso',
      corpo: esitoMessaggio.messaggio.testo,
      url: '/cliente',
      tag: chiave,
      numerino: await conteggioNumerinoCliente(admin, clienteId),
    });
  } catch (e) {
    console.error('Promemoria peso: push fallita:', e?.name || 'errore');
    push = { inviate: 0, fallite: 0, configurata: false, motivo: 'errore-invio' };
  }

  const consegnata = Number(push?.inviate || 0) > 0;
  const erroreLog = await aggiornaLog(admin, log.id, {
    messaggio_id: esitoMessaggio.messaggio.id,
    tentativi: Number(log.tentativi || 0) + 1,
    push_esito: push,
    push_inviata_at: consegnata ? new Date().toISOString() : null,
  });
  if (erroreLog) console.error('Promemoria peso: esito push non registrato:', erroreLog.code || '');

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
export async function eseguiPromemoriaPeso({ admin, adesso = new Date(), inviaPush }) {
  const finestra = finestraPromemoriaPeso(adesso);
  if (!finestra.attiva) {
    return { ok: true, attiva: false, ...finestra, candidati: 0, risultati: [] };
  }
  if (!admin || typeof inviaPush !== 'function') {
    return { ok: false, attiva: true, ...finestra, errore: 'configurazione-mancante', candidati: 0, risultati: [] };
  }

  const { data: candidati, error } = await admin.rpc('promemoria_peso_candidati', {
    giorno_target: finestra.giorno,
    ora_target: finestra.ora,
  });
  if (error) {
    console.error('Promemoria peso: lettura candidati fallita:', error.code || '');
    return { ok: false, attiva: true, ...finestra, errore: 'lettura-candidati', codice: error.code || '', candidati: 0, risultati: [] };
  }

  const lista = candidati || [];
  const risultati = [];
  // Piccoli gruppi paralleli: decine di clienti senza serializzare
  // ogni push (timeout 8s) oltre la durata della rotta cron.
  for (let i = 0; i < lista.length; i += 5) {
    const gruppo = lista.slice(i, i + 5);
    risultati.push(...await Promise.all(
      gruppo.map((candidato) => processaCandidato(admin, candidato, finestra, inviaPush, adesso)),
    ));
  }

  const errori = risultati.filter((r) => String(r.esito || '').startsWith('errore')).length;
  return { ok: errori === 0, attiva: true, ...finestra, candidati: lista.length, errori, risultati };
}
