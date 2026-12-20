import { NextResponse } from 'next/server';
import { utenteAutorizzato } from '../../../../lib/api-auth';
import { inviaPushCliente } from '../../../../lib/push-server';
import { conteggioNumerinoCliente } from '../../../../lib/numerino-cliente';
import {
  classificaPushNuovaProgrammazione,
  contenutoNotificaNuovaProgrammazione,
} from '../../../../lib/notifica-nuova-programmazione';

// POST /api/coach/invia-programmazione
// { schedaId, clienteId, chiaveIdempotenza }
//
// Percorso separato e rimovibile del tasto Invia nell'editor:
// - non usa /api/coach/messaggio (chat normale);
// - testo deciso solo dal server, mai dal browser;
// - log dedicato notifica_nuova_programmazione_log;
// - messaggio chat sempre salvato, banner solo con campanella
//   cliente attiva tramite la consegna push esistente;
// - stessa chiave nelle riprove: nessun messaggio/banner duplicato.
export const dynamic = 'force-dynamic';
export const maxDuration = 30;

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[1-5][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;
const COLONNE_LOG = 'id, chiave, coach_id, cliente_id, scheda_id, messaggio_id, tentativi, push_esito, push_inviata_at, completata_at, created_at, updated_at';
const COLONNE_MESSAGGIO = 'id, cliente_id, autore, testo, chiave_idempotenza, created_at';
const CLAIM_IN_CORSO_MS = 90 * 1000;

async function registraEsito(admin, log, push, classificazione) {
  const adesso = new Date().toISOString();
  const definitivo = classificazione !== 'riprova';
  const { error } = await admin
    .from('notifica_nuova_programmazione_log')
    .update({
      tentativi: Number(log.tentativi || 0) + 1,
      push_esito: push,
      push_inviata_at: classificazione === 'consegnata' ? adesso : null,
      completata_at: definitivo ? adesso : null,
      updated_at: adesso,
    })
    .eq('id', log.id);
  if (error) {
    // Se il banner e partito ma il log non si aggiorna, la risposta
    // resta ok: un retry immediato rischierebbe un doppione.
    console.error('Notifica nuova programmazione, esito non registrato:', error.code || '');
  }
}

async function reclamaTentativo(admin, log) {
  const adesso = new Date().toISOString();

  // Tentativo precedente finito con errore transitorio: claim
  // atomico condizionato all'updated_at letto.
  if (log.push_esito && !log.completata_at) {
    const riprova = await admin
      .from('notifica_nuova_programmazione_log')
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

  // Claim senza esito: in corso se recente, recuperabile se rimasto
  // appeso oltre il tetto (richiesta caduta a meta).
  const soglia = new Date(Date.now() - CLAIM_IN_CORSO_MS).toISOString();
  const recupero = await admin
    .from('notifica_nuova_programmazione_log')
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

async function trovaMessaggio(admin, chiave) {
  return admin
    .from('messaggi')
    .select(COLONNE_MESSAGGIO)
    .eq('chiave_idempotenza', chiave)
    .maybeSingle();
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
  const chiave = String(body?.chiaveIdempotenza || '');
  if (!UUID.test(schedaId) || !UUID.test(clienteId) || !UUID.test(chiave)) {
    return NextResponse.json({ errore: 'Invio non valido.' }, { status: 400 });
  }

  const [{ data: cliente, error: errCliente }, { data: scheda, error: errScheda }] = await Promise.all([
    admin.from('profiles').select('id, ruolo, stato').eq('id', clienteId).maybeSingle(),
    admin.from('schede').select('id, cliente_id, dati').eq('id', schedaId).maybeSingle(),
  ]);
  if (errCliente || errScheda) {
    console.error('Notifica nuova programmazione, verifica:', errCliente?.code || errScheda?.code || '');
    return NextResponse.json({ errore: 'Verifica scheda non riuscita. Riprova.' }, { status: 503 });
  }
  if (!cliente || cliente.ruolo !== 'cliente' || String(cliente.stato || '').startsWith('trashed')) {
    return NextResponse.json({ errore: 'Cliente non trovato.' }, { status: 404 });
  }
  if (!scheda || scheda.cliente_id !== clienteId || scheda.dati?.cestinata) {
    return NextResponse.json({ errore: 'Scheda non trovata per questo cliente.' }, { status: 404 });
  }

  let log = null;
  const claim = await admin
    .from('notifica_nuova_programmazione_log')
    .insert({
      chiave,
      coach_id: user.id,
      cliente_id: clienteId,
      scheda_id: schedaId,
    })
    .select(COLONNE_LOG)
    .single();
  if (!claim.error) {
    log = claim.data;
  } else if (claim.error.code === '23505') {
    const esistente = await admin
      .from('notifica_nuova_programmazione_log')
      .select(COLONNE_LOG)
      .eq('chiave', chiave)
      .maybeSingle();
    if (esistente.error || !esistente.data) {
      console.error('Notifica nuova programmazione, lettura log:', esistente.error?.code || 'assente');
      return NextResponse.json({ errore: 'Invio non riuscito. Riprova.' }, { status: 503 });
    }
    log = esistente.data;
    if (log.coach_id !== user.id || log.cliente_id !== clienteId || log.scheda_id !== schedaId) {
      return NextResponse.json({ errore: 'Chiave invio gia usata per un altro invio.' }, { status: 409 });
    }
  } else {
    console.error('Notifica nuova programmazione, claim log:', claim.error.code || '');
    return NextResponse.json({ errore: 'Invio non riuscito. Riprova.' }, { status: 503 });
  }

  if (log.completata_at) {
    return NextResponse.json({
      ok: true,
      duplicato: true,
      id: log.messaggio_id,
      push: log.push_esito || { inviate: 0, fallite: 0, configurata: false, motivo: 'esito-non-registrato' },
    });
  }

  if (claim.error) {
    const reclamo = await reclamaTentativo(admin, log);
    if (reclamo.errore) {
      console.error('Notifica nuova programmazione, reclamo log:', reclamo.errore.code || '');
      return NextResponse.json({ errore: 'Invio non riuscito. Riprova.' }, { status: 503 });
    }
    if (reclamo.inCorso) {
      return NextResponse.json(
        { errore: 'Invio gia in corso: riprova tra qualche secondo.', motivo: 'invio-in-corso' },
        { status: 409 },
      );
    }
    log = reclamo.log;
  }

  const contenuto = contenutoNotificaNuovaProgrammazione();

  // Messaggio chat dedicato: la chiave unica su messaggi impedisce
  // doppioni anche se la richiesta cade dopo l'inserimento e prima
  // dell'aggiornamento del log.
  let messaggio = null;
  const esistente = await trovaMessaggio(admin, chiave);
  if (esistente.error) {
    console.error('Notifica nuova programmazione, lettura messaggio:', esistente.error.code || '');
    return NextResponse.json({ errore: 'Invio non riuscito. Riprova.' }, { status: 503 });
  }
  messaggio = esistente.data;
  if (messaggio && (messaggio.cliente_id !== clienteId
    || messaggio.autore !== 'coach'
    || messaggio.testo !== contenuto.testoChat)) {
    return NextResponse.json({ errore: 'Chiave invio gia usata per un altro messaggio.' }, { status: 409 });
  }
  if (!messaggio) {
    const inserimento = await admin
      .from('messaggi')
      .insert({
        cliente_id: clienteId,
        autore: 'coach',
        testo: contenuto.testoChat,
        letto: false,
        chiave_idempotenza: chiave,
      })
      .select(COLONNE_MESSAGGIO)
      .single();
    if (inserimento.error?.code === '23505') {
      const ritrovato = await trovaMessaggio(admin, chiave);
      messaggio = ritrovato.data;
    } else if (inserimento.error) {
      console.error('Notifica nuova programmazione, inserimento messaggio:', inserimento.error.code || '');
      return NextResponse.json({ errore: 'Invio non riuscito. Riprova.' }, { status: 503 });
    } else {
      messaggio = inserimento.data;
    }
  }
  if (!messaggio || messaggio.cliente_id !== clienteId
    || messaggio.autore !== 'coach'
    || messaggio.testo !== contenuto.testoChat) {
    return NextResponse.json({ errore: 'Invio non riuscito. Riprova.' }, { status: 503 });
  }

  if (log.messaggio_id !== messaggio.id) {
    const { error } = await admin
      .from('notifica_nuova_programmazione_log')
      .update({ messaggio_id: messaggio.id, updated_at: new Date().toISOString() })
      .eq('id', log.id);
    if (error) console.error('Notifica nuova programmazione, collegamento messaggio:', error.code || '');
    log = { ...log, messaggio_id: messaggio.id };
  }

  let push;
  try {
    push = cliente.stato !== 'approved'
      ? { inviate: 0, fallite: 0, configurata: false, motivo: 'cliente-non-approvato' }
      : await inviaPushCliente(admin, clienteId, {
        titolo: contenuto.titolo,
        corpo: contenuto.corpo,
        url: '/cliente',
        tag: `nuova-programmazione-${chiave}`,
        numerino: await conteggioNumerinoCliente(admin, clienteId),
      });
  } catch (e) {
    console.error('Notifica nuova programmazione, push:', e?.name || 'errore');
    push = { inviate: 0, fallite: 0, configurata: false, motivo: 'errore-invio' };
  }

  const classificazione = classificaPushNuovaProgrammazione(push);
  await registraEsito(admin, log, push, classificazione);

  if (classificazione === 'riprova') {
    return NextResponse.json({
      errore: 'Messaggio salvato in chat, ma notifica non consegnata. Riprova.',
      id: messaggio.id,
      push,
    }, { status: 503 });
  }
  return NextResponse.json({ ok: true, id: messaggio.id, push });
}

export async function POST(req) {
  try {
    return await gestisci(req);
  } catch (e) {
    console.error('Notifica nuova programmazione non partita:', e?.name || 'errore');
    return NextResponse.json({ errore: 'Invio non riuscito. Riprova.' }, { status: 503 });
  }
}
