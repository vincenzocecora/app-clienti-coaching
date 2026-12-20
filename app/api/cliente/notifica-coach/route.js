import { NextResponse } from 'next/server';
import { utenteAutorizzato } from '../../../../lib/api-auth';
import { inviaPushAccount } from '../../../../lib/push-server';
import { conteggioNumerinoCoach } from '../../../../lib/numerino-coach';
import {
  TIPI_NOTIFICA_COACH,
  chiaveNotificaCoach,
  contenutoNotificaCoach,
  classificaEsitiPushCoach,
} from '../../../../lib/notifica-coach';

// POST /api/cliente/notifica-coach
// Banner al coach quando un cliente approvato invia: messaggio in
// chat, peso, feedback macro. Il cliente chiama questa rotta solo
// DOPO che l'evento è salvato; qui si verifica che l'evento esista
// davvero e sia suo (mai fidarsi del testo mandato dal browser),
// poi si consegna ai dispositivi con campanella coach attiva.
//
// Anti-duplicati: log notifiche_coach_log con chiave unica per
// evento. Chiamate ripetute (retry rete, coda offline, doppio
// salvataggio) non duplicano il banner. Campanella coach spenta =
// esito definitivo senza retry; errori transitori = 503, il
// cliente accoda e riprova. Cliente/promemoria non sono toccati.
export const dynamic = 'force-dynamic';

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[1-5][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;
const COLONNE_LOG = 'id, chiave, tentativi, push_esito, push_inviata_at, completata_at, created_at, updated_at';
// Una consegna in corso dura secondi (push timeout 8s): prima di
// questo tetto un duplicato aspetta (409), dopo si recupera un
// eventuale claim rimasto appeso per un errore del server.
const CLAIM_IN_CORSO_MS = 90 * 1000;

async function leggiEvento(admin, user, body) {
  if (body.tipo === 'messaggio') {
    if (!UUID.test(String(body.riferimentoId || ''))) return { errore: 'Riferimento non valido.', status: 400 };
    const { data, error } = await admin
      .from('messaggi')
      .select('id, cliente_id, autore, testo')
      .eq('id', body.riferimentoId)
      .eq('cliente_id', user.id)
      .eq('autore', 'cliente')
      .maybeSingle();
    if (error) return { errore: 'Verifica evento non riuscita. Riprova.', status: 503, codice: error.code };
    if (!data) return { errore: 'Evento non trovato.', status: 404 };
    return { testo: data.testo };
  }
  if (body.tipo === 'peso') {
    if (!UUID.test(String(body.riferimentoId || ''))) return { errore: 'Riferimento non valido.', status: 400 };
    const { data, error } = await admin
      .from('checks')
      .select('id, cliente_id, peso')
      .eq('id', body.riferimentoId)
      .eq('cliente_id', user.id)
      .not('peso', 'is', null)
      .maybeSingle();
    if (error) return { errore: 'Verifica evento non riuscita. Riprova.', status: 503, codice: error.code };
    if (!data) return { errore: 'Evento non trovato.', status: 404 };
    return { peso: data.peso };
  }
  // feedback-macro: vive dentro schede.dati.feedbackMacro, ogni
  // nuovo feedback ha un id proprio. Si cerca per id nella scheda
  // del cliente: indice/testo dal browser non contano.
  if (!UUID.test(String(body.schedaId || '')) || !UUID.test(String(body.feedbackId || ''))) {
    return { errore: 'Riferimento non valido.', status: 400 };
  }
  const { data, error } = await admin
    .from('schede')
    .select('id, cliente_id, dati')
    .eq('id', body.schedaId)
    .eq('cliente_id', user.id)
    .maybeSingle();
  if (error) return { errore: 'Verifica evento non riuscita. Riprova.', status: 503, codice: error.code };
  if (!data || data.dati?.cestinata) return { errore: 'Evento non trovato.', status: 404 };
  const feedback = (Array.isArray(data.dati?.feedbackMacro) ? data.dati.feedbackMacro : [])
    .find((f) => f?.id === body.feedbackId);
  if (!feedback) return { errore: 'Evento non trovato.', status: 404 };
  return { testo: feedback.testo, settimana: feedback.settimana };
}

async function gestisci(req) {
  const { user, profile, admin, errore } = await utenteAutorizzato(req, {
    ruoli: ['cliente'], stati: ['approved'],
  });
  if (errore) return errore;
  if (!admin) {
    return NextResponse.json({ errore: 'Configurazione server mancante.' }, { status: 503 });
  }

  let body;
  try { body = await req.json(); } catch {
    return NextResponse.json({ errore: 'Richiesta non valida.' }, { status: 400 });
  }
  if (!TIPI_NOTIFICA_COACH.includes(body?.tipo)) {
    return NextResponse.json({ errore: 'Tipo notifica non valido.' }, { status: 400 });
  }

  const evento = await leggiEvento(admin, user, body);
  if (evento.errore) {
    if (evento.codice) console.error('Notifica coach, verifica evento:', evento.codice);
    return NextResponse.json({ errore: evento.errore }, { status: evento.status });
  }

  const chiave = chiaveNotificaCoach({
    tipo: body.tipo,
    clienteId: user.id,
    riferimentoId: body.riferimentoId,
    schedaId: body.schedaId,
    feedbackId: body.feedbackId,
  });
  const riferimento = body.tipo === 'feedback-macro'
    ? `${body.schedaId}:${body.feedbackId}`
    : String(body.riferimentoId);

  // Claim atomico dell'evento.
  let log = null;
  let claimNuovo = false;
  const claim = await admin
    .from('notifiche_coach_log')
    .insert({ chiave, cliente_id: user.id, tipo: body.tipo, riferimento })
    .select(COLONNE_LOG)
    .single();
  if (!claim.error) {
    log = claim.data;
    claimNuovo = true;
  } else if (claim.error.code === '23505') {
    const esistente = await admin
      .from('notifiche_coach_log')
      .select(COLONNE_LOG)
      .eq('chiave', chiave)
      .maybeSingle();
    if (esistente.error || !esistente.data) {
      console.error('Notifica coach, lettura log:', esistente.error?.code || 'assente');
      return NextResponse.json({ errore: 'Notifica non riuscita. Riprova.' }, { status: 503 });
    }
    log = esistente.data;
  } else {
    console.error('Notifica coach, claim log:', claim.error.code || '');
    return NextResponse.json({ errore: 'Notifica non riuscita. Riprova.' }, { status: 503 });
  }

  if (log.push_inviata_at || log.completata_at) {
    return NextResponse.json({ ok: true, giaConsegnata: Boolean(log.push_inviata_at), campanellaSpenta: Boolean(log.completata_at && !log.push_inviata_at) });
  }
  if (!claimNuovo) {
    // Reclamo atomico del tentativo: finito con esito transitorio
    // (push_esito presente) oppure claim appeso oltre il tetto.
    // L'update condizionato su updated_at esatto fa vincere una sola
    // chiamata concorrente; le altre ricevono 409, senza doppioni.
    const etaMs = Date.now() - new Date(log.updated_at || log.created_at || 0).getTime();
    if (!log.push_esito && etaMs < CLAIM_IN_CORSO_MS) {
      return NextResponse.json(
        { errore: 'Notifica in corso.', motivo: 'invio-in-corso' },
        { status: 409 },
      );
    }
    const reclamo = await admin
      .from('notifiche_coach_log')
      .update({ push_esito: null, updated_at: new Date().toISOString() })
      .eq('id', log.id)
      .eq('updated_at', log.updated_at)
      .is('push_inviata_at', null)
      .is('completata_at', null)
      .select(COLONNE_LOG)
      .maybeSingle();
    if (reclamo.error) {
      console.error('Notifica coach, reclamo log:', reclamo.error.code || '');
      return NextResponse.json({ errore: 'Notifica non riuscita. Riprova.' }, { status: 503 });
    }
    if (!reclamo.data) {
      return NextResponse.json(
        { errore: 'Notifica in corso.', motivo: 'invio-in-corso' },
        { status: 409 },
      );
    }
    log = reclamo.data;
  }

  const { data: coach, error: errCoach } = await admin
    .from('profiles')
    .select('id')
    .eq('ruolo', 'coach')
    .eq('stato', 'approved');
  if (errCoach || !coach?.length) {
    if (errCoach) console.error('Notifica coach, lettura coach:', errCoach.code || '');
    await admin.from('notifiche_coach_log').update({
      tentativi: Number(log.tentativi || 0) + 1,
      push_esito: [{ inviate: 0, fallite: 0, configurata: false, motivo: errCoach ? 'errore-lettura-coach' : 'nessun-coach' }],
      updated_at: new Date().toISOString(),
    }).eq('id', log.id);
    return NextResponse.json({ errore: 'Notifica non riuscita. Riprova.' }, { status: 503 });
  }

  const contenuto = contenutoNotificaCoach({
    tipo: body.tipo,
    nomeCliente: profile?.nome,
    emailCliente: profile?.email,
    testo: evento.testo,
    peso: evento.peso,
    settimana: evento.settimana,
  });
  const esiti = [];
  for (const profiloCoach of coach) {
    // In serie: di norma un solo coach; niente raffiche parallele
    // sullo stesso dispositivo se ci fossero più account coach.
    esiti.push(await inviaPushAccount(admin, profiloCoach.id, {
      titolo: contenuto.titolo,
      corpo: contenuto.corpo,
      url: '/coach',
      tag: chiave,
      numerino: await conteggioNumerinoCoach(admin, profiloCoach.id),
    }));
  }
  const classificazione = classificaEsitiPushCoach(esiti);
  const adesso = new Date().toISOString();
  const { error: errLog } = await admin
    .from('notifiche_coach_log')
    .update({
      tentativi: Number(log.tentativi || 0) + 1,
      push_esito: esiti,
      push_inviata_at: classificazione === 'consegnata' ? adesso : null,
      completata_at: classificazione === 'riprova' ? null : adesso,
      updated_at: adesso,
    })
    .eq('id', log.id);
  if (errLog) console.error('Notifica coach, esito non registrato:', errLog.code || '');

  if (classificazione === 'riprova') {
    return NextResponse.json(
      { errore: 'Banner coach non consegnato. Riprova.', push: esiti },
      { status: 503 },
    );
  }
  return NextResponse.json({
    ok: true,
    consegnata: classificazione === 'consegnata',
    campanellaSpenta: classificazione === 'spenta',
    push: esiti,
  });
}

export async function POST(req) {
  try {
    return await gestisci(req);
  } catch (e) {
    // Mai HTML 500: il cliente deve poter accodare e riprovare.
    console.error('Notifica coach non partita:', e?.name || 'errore');
    return NextResponse.json({ errore: 'Notifica non riuscita. Riprova.' }, { status: 503 });
  }
}
