// Notifica coach 20 minuti prima del check: modulo separato e
// cancellabile (2026-12-19).
//
// Confini del modulo, per poterlo eliminare senza intaccare
// campanella, chat, promemoria check cliente e promemoria peso:
// - legge gli appuntamenti del calendario coach tramite RPC
//   dedicata notifica_coach_check_20_candidati(date, date):
//   prossimoCheck della scheda più recente, appuntamento
//   solo-calendario di cliente registrato e nome manuale;
//   in più rilegge DIRETTAMENTE le righe manuali del calendario
//   (nome_calendario) e le unisce ai candidati RPC con dedupe:
//   se la RPC in produzione è vecchia, lenta a recepire una
//   riga appena inserita o in errore, il nome manuale di prova
//   entra comunque in finestra e l'avviso parte;
// - invia SOLO una notifica push (schermo e barra notifiche del
//   telefono) agli account coach approvati con campanella attiva,
//   leggendo i dispositivi DEDICATI del modulo
//   (notifica_coach_check_20_dispositivi, specchiati alla
//   attivazione campanella coach): app chiusa, logout e cambio
//   account sullo stesso telefono non cancellano la subscription;
// - nessun messaggio in chat, nessun avviso dentro l'app e
//   nessuna modifica ad appuntamenti,
//   schede, campanella o altri promemoria;
// - anti-duplicati nella tabella dedicata
//   notifica_coach_check_20_log (unique soggetto+data+ora e
//   unique chiave): un solo banner consegnato per appuntamento;
// - cron ogni minuto e, come ripiego, pannello coach aperto
//   (POST /api/coach/notifica-check-20 all'apertura e ogni
//   60 secondi): il primo tentativo parte alla prima corsa
//   utile da 20 minuti prima del check in poi (0 < minuti <= 20);
//   retry ogni minuto se non è stato consegnato, fino all'ora del
//   check. Appuntamento inserito/spostato già dentro i 20 minuti
//   (anche nome manuale di prova) o corsa cron saltata/ritardata:
//   l'avviso parte comunque alla prima corsa successiva, prima
//   del check; anti-duplicati nel log, mai dopo l'ora del check.
//
// Rimozione: togliere il cron notifica-coach-check-20 da
// vercel.json, rotte app/api/cron/notifica-coach-check-20 e
// app/api/coach/notifica-check-20, chiamata in app/coach/page.js,
// lib/notifica-coach-check-20-client.js,
// lib/notifica-coach-check-20-dispositivi.js,
// lib/notifica-coach-check-20-admin.js, questo
// file, test e docs dedicati; poi in Supabase drop function
// notifica_coach_check_20_candidati(date, date), drop table
// notifica_coach_check_20_log e drop table
// notifica_coach_check_20_dispositivi.

export const FUSO_NOTIFICA_COACH_CHECK_20 = 'Europe/Rome';
export const MINUTI_PRIMA_CHECK = 20;

const DATA_VALIDA = /^\d{4}-\d{2}-\d{2}$/;
const ORA_VALIDA = /^([01]\d|2[0-3]):[0-5]\d$/;

function partiRoma(adesso) {
  const parti = new Intl.DateTimeFormat('en-GB', {
    timeZone: FUSO_NOTIFICA_COACH_CHECK_20,
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
    hour: '2-digit',
    minute: '2-digit',
    second: '2-digit',
    hourCycle: 'h23',
  }).formatToParts(adesso);
  const valori = Object.fromEntries(parti.map((p) => [p.type, p.value]));
  return {
    anno: Number(valori.year),
    mese: Number(valori.month),
    giorno: Number(valori.day),
    ora: Number(valori.hour),
    minuto: Number(valori.minute),
    secondo: Number(valori.second),
  };
}

const isoData = (anno, mese, giorno) => [
  String(anno).padStart(4, '0'),
  String(mese).padStart(2, '0'),
  String(giorno).padStart(2, '0'),
].join('-');

function spostaDataIso(data, giorni) {
  const [anno, mese, giorno] = data.split('-').map(Number);
  const spostata = new Date(Date.UTC(anno, mese - 1, giorno + giorni));
  return isoData(
    spostata.getUTCFullYear(),
    spostata.getUTCMonth() + 1,
    spostata.getUTCDate(),
  );
}

// Offset Europe/Rome (ms) all'istante dato: ora legale/solare
// gestita da Intl, senza tabelle manuali.
function offsetRomaMs(istante) {
  const p = partiRoma(istante);
  const comeUtc = Date.UTC(p.anno, p.mese - 1, p.giorno, p.ora, p.minuto, p.secondo);
  return comeUtc - Math.floor(istante.getTime() / 1000) * 1000;
}

// Istante reale di data+ora Europe/Rome. Per un'ora inesistente o
// ripetuta nel cambio ora legale si usa la conversione più vicina:
// gli appuntamenti check sono diurni e la finestra è di 20 minuti.
export function istanteCheckRoma(dataCheck, oraCheck) {
  if (!DATA_VALIDA.test(String(dataCheck || '')) || !ORA_VALIDA.test(String(oraCheck || ''))) {
    return null;
  }
  const [anno, mese, giorno] = dataCheck.split('-').map(Number);
  const [ora, minuto] = oraCheck.split(':').map(Number);
  const verifica = new Date(Date.UTC(anno, mese - 1, giorno));
  if (verifica.getUTCFullYear() !== anno
    || verifica.getUTCMonth() !== mese - 1
    || verifica.getUTCDate() !== giorno) return null;
  const comeUtc = Date.UTC(anno, mese - 1, giorno, ora, minuto);
  let istante = comeUtc - offsetRomaMs(new Date(comeUtc));
  const offsetCorretto = offsetRomaMs(new Date(istante));
  if (comeUtc - offsetCorretto !== istante) istante = comeUtc - offsetCorretto;
  return new Date(istante);
}

// Intervallo date da chiedere alla RPC: oggi e domani Europe/Rome,
// così un check alle 00:10 viene avvisato alle 23:50 del giorno
// prima. Il filtro vero sui 20 minuti è in minutiAlCheck.
export function finestraNotificaCoachCheck20(adesso = new Date()) {
  const p = partiRoma(adesso);
  const dataInizio = isoData(p.anno, p.mese, p.giorno);
  return {
    dataInizio,
    dataFine: spostaDataIso(dataInizio, 1),
    oraRoma: p.ora,
    minutoRoma: p.minuto,
  };
}

export function minutiAlCheck(candidato, adesso = new Date()) {
  const istante = istanteCheckRoma(candidato?.data_check, candidato?.ora_check);
  if (!istante) return null;
  return (istante.getTime() - adesso.getTime()) / 60000;
}

export function chiaveNotificaCoachCheck20(candidato) {
  return [
    'notifica-coach-check-20',
    candidato.soggetto_chiave,
    candidato.data_check,
    candidato.ora_check,
  ].join(':');
}

export function contenutoNotificaCoachCheck20(candidato) {
  const nome = String(candidato?.nome || '').trim().replace(/\s+/g, ' ').slice(0, 120)
    || 'Cliente';
  const ora = String(candidato?.ora_check || '');
  return {
    titolo: 'VINCENZO CECORA APP COACHING',
    corpo: `${nome} · ${ora} · check`,
  };
}

const COLONNE_LOG = 'id, soggetto_chiave, cliente_id, nome, data_check, ora_check, chiave, tentativi, push_esito, push_inviata_at, created_at, updated_at';

async function leggiLog(admin, chiave) {
  return admin
    .from('notifica_coach_check_20_log')
    .select(COLONNE_LOG)
    .eq('chiave', chiave)
    .maybeSingle();
}

async function processaCandidato(admin, candidato, coach, inviaPush, adesso, minuti) {
  const chiave = chiaveNotificaCoachCheck20(candidato);
  const nome = String(candidato.nome || '').trim().replace(/\s+/g, ' ').slice(0, 120) || 'Cliente';

  // Nessuna finestra rigida di un solo minuto: chi chiama ha già
  // filtrato 0 < minuti <= 20, quindi anche un appuntamento
  // inserito/spostato dentro i 20 minuti (nome manuale compreso)
  // o visto per la prima volta dopo una corsa cron saltata crea
  // qui il suo claim e riceve l'avviso prima del check.

  // Claim atomico: unique (soggetto_chiave, data_check, ora_check)
  // e unique chiave. Chi perde la corsa rilegge il log e riprova
  // solo se il banner non è mai stato consegnato.
  let log = null;
  const claim = await admin
    .from('notifica_coach_check_20_log')
    .insert({
      soggetto_chiave: candidato.soggetto_chiave,
      cliente_id: candidato.cliente_id || null,
      nome,
      data_check: candidato.data_check,
      ora_check: candidato.ora_check,
      chiave,
    })
    .select(COLONNE_LOG)
    .single();

  if (!claim.error) {
    log = claim.data;
  } else if (claim.error.code === '23505') {
    const esistente = await leggiLog(admin, chiave);
    if (esistente.error) return { esito: 'errore-lettura-log', codice: esistente.error.code || '' };
    if (!esistente.data) return { esito: 'errore-log-assente' };
    log = esistente.data;
  } else {
    return { esito: 'errore-claim', codice: claim.error.code || '' };
  }

  if (log.push_inviata_at) return { esito: 'gia-inviato' };

  if (claim.error) {
    // Una consegna in corso dura secondi (push timeout 8s): claim
    // senza esito più giovane di 90 secondi = altra corsa al
    // lavoro. Con esito presente (campanella spenta, push fallita)
    // o claim appeso oltre i 90 secondi si reclama il tentativo in
    // modo atomico: vince solo chi aggiorna updated_at esatto.
    const etaMs = adesso.getTime() - new Date(log.updated_at || log.created_at || 0).getTime();
    if (!log.push_esito && etaMs < 90 * 1000) return { esito: 'in-corso' };
    const reclamo = await admin
      .from('notifica_coach_check_20_log')
      .update({ push_esito: null, updated_at: adesso.toISOString() })
      .eq('id', log.id)
      .eq('updated_at', log.updated_at)
      .is('push_inviata_at', null)
      .select(COLONNE_LOG)
      .maybeSingle();
    if (reclamo.error) return { esito: 'errore-reclamo-log', codice: reclamo.error.code || '' };
    if (!reclamo.data) return { esito: 'in-corso' };
    log = reclamo.data;
  }

  const contenuto = contenutoNotificaCoachCheck20({ ...candidato, nome });
  const esiti = [];
  for (const profiloCoach of coach) {
    // In serie: di norma un solo coach; niente raffiche parallele
    // sullo stesso dispositivo se ci fossero più account coach.
    try {
      esiti.push(await inviaPush(admin, profiloCoach.id, {
        titolo: contenuto.titolo,
        titoloEsatto: true,
        corpo: contenuto.corpo,
        url: '/coach',
        tag: chiave,
        // TTL solo fino al check: telefono offline non deve
        // ricevere un banner vecchio dopo l'appuntamento.
        ttlSecondi: Math.max(60, Math.ceil((minuti || 1) * 60)),
      }));
    } catch (e) {
      console.error('Notifica coach check 20: push fallita:', e?.name || 'errore');
      esiti.push({ inviate: 0, fallite: 0, configurata: false, motivo: 'errore-invio' });
    }
  }

  const consegnata = esiti.some((e) => Number(e?.inviate || 0) > 0);
  const { error: erroreLog } = await admin
    .from('notifica_coach_check_20_log')
    .update({
      tentativi: Number(log.tentativi || 0) + 1,
      push_esito: esiti,
      push_inviata_at: consegnata ? adesso.toISOString() : null,
      updated_at: adesso.toISOString(),
    })
    .eq('id', log.id);
  if (erroreLog) console.error('Notifica coach check 20: esito non registrato:', erroreLog.code || '');

  return { esito: consegnata ? 'inviato' : 'non-consegnato', push: esiti };
}

// Normalizza un candidato da qualunque fonte: data solo
// YYYY-MM-DD (via eventuale timestamp) e ora HH:MM (via secondi,
// zero iniziale se H:MM), così formati diversi non fanno sparire
// l'appuntamento dal filtro dei 20 minuti.
export function normalizzaCandidatoCheck20(candidato) {
  if (!candidato?.soggetto_chiave) return null;
  const data = String(candidato.data_check || '').slice(0, 10);
  const m = String(candidato.ora_check || '').trim()
    .match(/^([01]?\d|2[0-3]):([0-5]\d)(?::[0-5]\d)?$/);
  if (!DATA_VALIDA.test(data) || !m) return null;
  return {
    ...candidato,
    data_check: data,
    ora_check: `${m[1].padStart(2, '0')}:${m[2]}`,
  };
}

// Ripiego diretto sui nomi manuali: righe del calendario con
// nome_calendario nella finestra date, lette dalla tabella senza
// passare dalla RPC. Solo righe non coperte da un cliente
// registrato non cestinato (quelle le copre il ramo registrati
// della RPC, con precedenza alla scheda): cliente_id nullo,
// profilo inesistente/cestinato o non cliente.
async function candidatiManualiDiretti(admin, finestra) {
  const { data: righe, error } = await admin
    .from('appuntamenti_calendario_coach')
    .select('id, cliente_id, nome_calendario, data_check, ora_check')
    .gte('data_check', finestra.dataInizio)
    .lte('data_check', finestra.dataFine)
    .not('nome_calendario', 'is', null);
  if (error) {
    console.error('Notifica coach check 20: lettura diretta manuali fallita:', error.code || '');
    return { candidati: [], errore: error.code || 'lettura-manuali' };
  }
  const manuali = (righe || []).filter((r) => {
    const nome = String(r.nome_calendario || '').trim();
    return nome.length >= 1 && nome.length <= 120;
  });
  const ids = [...new Set(manuali.map((r) => r.cliente_id).filter(Boolean))];
  let profili = new Map();
  if (ids.length) {
    const { data, error: erroreProfili } = await admin
      .from('profiles')
      .select('id, ruolo, stato')
      .in('id', ids);
    if (erroreProfili) {
      console.error('Notifica coach check 20: lettura profili manuali fallita:', erroreProfili.code || '');
      return { candidati: [], errore: erroreProfili.code || 'lettura-profili' };
    }
    profili = new Map((data || []).map((p) => [p.id, p]));
  }
  const candidati = manuali
    .filter((r) => {
      if (!r.cliente_id) return true;
      const p = profili.get(r.cliente_id);
      return !p || p.ruolo !== 'cliente'
        || String(p.stato || '').startsWith('trashed');
    })
    .map((r) => normalizzaCandidatoCheck20({
      soggetto_chiave: `manuale:${r.id}`,
      cliente_id: null,
      nome: String(r.nome_calendario).trim().replace(/\s+/g, ' '),
      data_check: r.data_check,
      ora_check: r.ora_check,
      fonte: 'manuale-diretta',
    }))
    .filter(Boolean);
  return { candidati, errore: null };
}

// Esegue una corsa. inviaPush è iniettata dalla rotta cron
// (inviaPushCoachCheck20, dispositivi dedicati) e dai test
// (finta): questo modulo non importa web-push e non tocca la
// campanella.
export async function eseguiNotificaCoachCheck20({ admin, adesso = new Date(), inviaPush }) {
  const finestra = finestraNotificaCoachCheck20(adesso);
  if (!admin || typeof inviaPush !== 'function') {
    return { ok: false, ...finestra, errore: 'configurazione-mancante', candidati: 0, risultati: [] };
  }

  const [{ data: candidatiRpc, error }, diretti] = await Promise.all([
    admin.rpc(
      'notifica_coach_check_20_candidati',
      { data_inizio: finestra.dataInizio, data_fine: finestra.dataFine },
    ),
    candidatiManualiDiretti(admin, finestra),
  ]);
  if (error) {
    // RPC in errore non deve azzerare tutto: i nomi manuali
    // letti direttamente restano candidati validi.
    console.error('Notifica coach check 20: lettura candidati RPC fallita:', error.code || '');
  }
  // Unione RPC + manuali diretti, dedupe soggetto+data+ora:
  // stessa chiave anti-duplicati del log, nessun doppio banner.
  const perChiave = new Map();
  for (const grezzo of [...(candidatiRpc || []), ...diretti.candidati]) {
    const candidato = normalizzaCandidatoCheck20(grezzo);
    if (candidato) perChiave.set(chiaveNotificaCoachCheck20(candidato), candidato);
  }
  const candidatiGrezzi = [...perChiave.values()];
  const diagnostica = {
    candidatiRpc: (candidatiRpc || []).length,
    candidatiManualiDiretti: diretti.candidati.length,
    candidatiGrezzi: candidatiGrezzi.length,
    ...(error ? { erroreRpc: error.code || 'lettura-candidati' } : {}),
    ...(diretti.errore ? { erroreManualiDiretti: diretti.errore } : {}),
  };
  if (!candidatiGrezzi.length && error && diretti.errore) {
    return { ok: false, ...finestra, ...diagnostica, errore: 'lettura-candidati', codice: error.code || '', candidati: 0, risultati: [] };
  }

  // Solo appuntamenti nei prossimi 20 minuti, check non ancora
  // iniziato: primo tentativo alla prima corsa utile in questa
  // finestra (inserimento dentro i 20 minuti e corse cron
  // saltate/ritardate inclusi), retry anti-duplicati dal log.
  const candidati = (candidatiGrezzi || [])
    .map((candidato) => ({ candidato, minuti: minutiAlCheck(candidato, adesso) }))
    .filter(({ candidato, minuti }) => candidato?.soggetto_chiave
      && minuti !== null && minuti > 0 && minuti <= MINUTI_PRIMA_CHECK);
  if (!candidati.length) {
    return { ok: true, ...finestra, ...diagnostica, candidati: 0, risultati: [] };
  }

  const { data: coach, error: erroreCoach } = await admin
    .from('profiles')
    .select('id')
    .eq('ruolo', 'coach')
    .eq('stato', 'approved');
  if (erroreCoach || !coach?.length) {
    if (erroreCoach) console.error('Notifica coach check 20: lettura coach:', erroreCoach.code || '');
    return {
      ok: false,
      ...finestra,
      errore: erroreCoach ? 'lettura-coach' : 'nessun-coach',
      codice: erroreCoach?.code || '',
      ...diagnostica,
      candidati: candidati.length,
      risultati: [],
    };
  }

  const risultati = [];
  // Piccoli gruppi paralleli: più check alla stessa ora senza
  // serializzare ogni push oltre la durata della rotta cron.
  for (let i = 0; i < candidati.length; i += 5) {
    const gruppo = candidati.slice(i, i + 5);
    risultati.push(...await Promise.all(
      gruppo.map(({ candidato, minuti }) => processaCandidato(admin, candidato, coach, inviaPush, adesso, minuti)),
    ));
  }

  const errori = risultati.filter((r) => String(r.esito || '').startsWith('errore')).length;
  return { ok: errori === 0, ...finestra, ...diagnostica, candidati: candidati.length, errori, risultati };
}
