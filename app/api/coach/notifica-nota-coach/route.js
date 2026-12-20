import { NextResponse } from 'next/server';
import { utenteAutorizzato } from '../../../../lib/api-auth';
import { inviaPushCliente } from '../../../../lib/push-server';
import {
  classificaPushNotaCoach,
  contenutoNotificaNotaCoach,
  notaCoachDaNotificare,
} from '../../../../lib/notifica-nota-coach';

// POST /api/coach/notifica-nota-coach { schedaId, clienteId, notaId }
//
// Percorso separato e rimovibile: push al cliente quando il coach
// inserisce direttamente una nota generale nell'editor, solo se la
// nota e stata inserita in un giorno Europe/Rome successivo alla
// creazione della scheda. Nessun messaggio chat. Log dedicato e
// anti-duplicati per nota_id; campanella cliente unico controllo
// comune tramite la consegna push esistente.
export const dynamic = 'force-dynamic';
export const maxDuration = 30;

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[1-5][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;
const COLONNE_LOG = 'id, nota_id, coach_id, cliente_id, scheda_id, programma_nome, tentativi, push_esito, push_inviata_at, completata_at, created_at, updated_at';
const CLAIM_IN_CORSO_MS = 90 * 1000;

async function registraEsito(admin, log, push, classificazione) {
  const adesso = new Date().toISOString();
  const definitivo = classificazione !== 'riprova';
  const { error } = await admin
    .from('notifica_nota_coach_log')
    .update({
      tentativi: Number(log.tentativi || 0) + 1,
      push_esito: push,
      push_inviata_at: classificazione === 'consegnata' ? adesso : null,
      completata_at: definitivo ? adesso : null,
      updated_at: adesso,
    })
    .eq('id', log.id);
  if (error) {
    console.error('Notifica nota coach, esito non registrato:', error.code || '');
  }
}

async function reclamaTentativo(admin, log) {
  const adesso = new Date().toISOString();
  if (log.push_esito && !log.completata_at) {
    const riprova = await admin
      .from('notifica_nota_coach_log')
      .update({ push_esito: null, updated_at: adesso })
      .eq('id', log.id)
      .eq('updated_at', log.updated_at)
      .is('completata_at', null)
      .not('push_esito', 'is', null)
      .select(COLONNE_LOG)
      .maybeSingle();
    if (riprova.error) return { errore: riprova.error };
    if (riprova.data) return { log: riprova.data };
    return { inCorso: true };
  }
  const soglia = new Date(Date.now() - CLAIM_IN_CORSO_MS).toISOString();
  const recupero = await admin
    .from('notifica_nota_coach_log')
    .update({ push_esito: null, updated_at: adesso })
    .eq('id', log.id)
    .eq('updated_at', log.updated_at)
    .is('completata_at', null)
    .is('push_esito', null)
    .lt('updated_at', soglia)
    .select(COLONNE_LOG)
    .maybeSingle();
  if (recupero.error) return { errore: recupero.error };
  if (recupero.data) return { log: recupero.data };
  return { inCorso: true };
}

function trovaNotaCoach(scheda, notaId) {
  const trovate = [];
  for (const programma of scheda?.dati?.programmi || []) {
    for (const nota of programma?.noteGenerali || []) {
      if (nota?.id === notaId) trovate.push({ programma, nota });
    }
  }
  return trovate;
}

async function gestisci(req) {
  const { user, admin, errore } = await utenteAutorizzato(req, {
    ruoli: ['coach'], stati: ['approved'],
  });
  if (errore) return errore;
  if (!admin) {
    return NextResponse.json({ errore: 'Configurazione server mancante.' }, { status: 503 });
  }

  let body;
  try { body = await req.json(); } catch {
    return NextResponse.json({ errore: 'Richiesta non valida.' }, { status: 400 });
  }
  const schedaId = String(body?.schedaId || '');
  const clienteId = String(body?.clienteId || '');
  const notaId = String(body?.notaId || '');
  if (!UUID.test(schedaId) || !UUID.test(clienteId) || !UUID.test(notaId)) {
    return NextResponse.json({ errore: 'Notifica nota non valida.' }, { status: 400 });
  }

  const [{ data: cliente, error: errCliente }, { data: scheda, error: errScheda }] = await Promise.all([
    admin.from('profiles').select('id, ruolo, stato').eq('id', clienteId).maybeSingle(),
    admin.from('schede').select('id, cliente_id, dati, created_at').eq('id', schedaId).maybeSingle(),
  ]);
  if (errCliente || errScheda) {
    console.error('Notifica nota coach, verifica:', errCliente?.code || errScheda?.code || '');
    return NextResponse.json({ errore: 'Verifica nota non riuscita. Riprova.' }, { status: 503 });
  }
  if (!cliente || cliente.ruolo !== 'cliente' || String(cliente.stato || '').startsWith('trashed')) {
    return NextResponse.json({ errore: 'Cliente non trovato.' }, { status: 404 });
  }
  if (!scheda || scheda.cliente_id !== clienteId || scheda.dati?.cestinata) {
    return NextResponse.json({ errore: 'Scheda non trovata per questo cliente.' }, { status: 404 });
  }

  const trovate = trovaNotaCoach(scheda, notaId);
  if (trovate.length !== 1) {
    // Nota non ancora salvata online, eliminata prima dell'invio o
    // duplicata da copia/incolla: nessuna notifica.
    return NextResponse.json({
      ok: true,
      notificata: false,
      motivo: trovate.length ? 'nota-duplicata' : 'nota-non-trovata',
    });
  }
  const { programma, nota } = trovate[0];
  if (nota.autore !== 'coach' || !String(nota.testo || '').trim()) {
    return NextResponse.json({ ok: true, notificata: false, motivo: 'nota-non-coach' });
  }
  if (!notaCoachDaNotificare({ schedaCreataIl: scheda.created_at, notaCreataIl: nota.creataIl })) {
    return NextResponse.json({ ok: true, notificata: false, motivo: 'giorno-creazione-scheda' });
  }

  const programmaNome = String(programma?.nome || '').trim();
  let log = null;
  const claim = await admin
    .from('notifica_nota_coach_log')
    .insert({
      nota_id: notaId,
      coach_id: user.id,
      cliente_id: clienteId,
      scheda_id: schedaId,
      programma_nome: programmaNome,
    })
    .select(COLONNE_LOG)
    .single();
  if (!claim.error) {
    log = claim.data;
  } else if (claim.error.code === '23505') {
    const esistente = await admin
      .from('notifica_nota_coach_log')
      .select(COLONNE_LOG)
      .eq('nota_id', notaId)
      .maybeSingle();
    if (esistente.error || !esistente.data) {
      console.error('Notifica nota coach, lettura log:', esistente.error?.code || 'assente');
      return NextResponse.json({ errore: 'Notifica nota non riuscita. Riprova.' }, { status: 503 });
    }
    log = esistente.data;
    if (log.coach_id !== user.id || log.cliente_id !== clienteId || log.scheda_id !== schedaId) {
      return NextResponse.json({ errore: 'Nota gia usata per un altro invio.' }, { status: 409 });
    }
  } else {
    console.error('Notifica nota coach, claim log:', claim.error.code || '');
    return NextResponse.json({ errore: 'Notifica nota non riuscita. Riprova.' }, { status: 503 });
  }

  if (log.completata_at) {
    return NextResponse.json({
      ok: true,
      notificata: Boolean(log.push_inviata_at),
      duplicato: true,
      push: log.push_esito,
    });
  }

  if (claim.error) {
    const reclamo = await reclamaTentativo(admin, log);
    if (reclamo.errore) {
      console.error('Notifica nota coach, reclamo log:', reclamo.errore.code || '');
      return NextResponse.json({ errore: 'Notifica nota non riuscita. Riprova.' }, { status: 503 });
    }
    if (reclamo.inCorso) {
      return NextResponse.json(
        { errore: 'Notifica nota gia in corso.', motivo: 'invio-in-corso' },
        { status: 409 },
      );
    }
    log = reclamo.log;
  }

  const contenuto = contenutoNotificaNotaCoach({
    programmaNome,
    testo: nota.testo,
  });
  let push;
  try {
    push = cliente.stato !== 'approved'
      ? { inviate: 0, fallite: 0, configurata: false, motivo: 'cliente-non-approvato' }
      : await inviaPushCliente(admin, clienteId, {
        titolo: contenuto.titolo,
        corpo: contenuto.corpo,
        url: `/cliente/scheda/${schedaId}?sezione=allenamento`,
        tag: `nota-coach-${notaId}`,
      });
  } catch (e) {
    console.error('Notifica nota coach, push:', e?.name || 'errore');
    push = { inviate: 0, fallite: 0, configurata: false, motivo: 'errore-invio' };
  }

  const classificazione = classificaPushNotaCoach(push);
  await registraEsito(admin, log, push, classificazione);
  if (classificazione === 'riprova') {
    return NextResponse.json({
      errore: 'Notifica nota non consegnata. Riprova.',
      notificata: false,
      push,
    }, { status: 503 });
  }
  return NextResponse.json({
    ok: true,
    notificata: classificazione === 'consegnata',
    push,
  });
}

export async function POST(req) {
  try {
    return await gestisci(req);
  } catch (e) {
    console.error('Notifica nota coach non partita:', e?.name || 'errore');
    return NextResponse.json({ errore: 'Notifica nota non riuscita. Riprova.' }, { status: 503 });
  }
}
