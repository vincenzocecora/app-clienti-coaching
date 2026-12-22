import { NextResponse } from 'next/server';
import { utenteAutorizzato } from '../../../../lib/api-auth';
import { uuidValido } from '../../../../lib/uuid';
import { dispositivoNotificheValido } from '../../../../lib/notifiche-campanella-handler';
import { inviaPushCliente } from '../../../../lib/push-server';
import {
  TABELLA_NOTIFICA_TIMER,
  attendiNotificaTimer,
  scadenzaTimerValida,
} from '../../../../lib/notifica-timer-allenamento';

// POST /api/timer-allenamento/notifica
// { azione: 'programma'|'attendi'|'annulla'|'suonato', chiave,
//   dispositivoId, scadenzaAt }
// Percorso separato push fine recupero: programma la riga
// dedicata; 'attendi' e' il waiter primario fire-and-forget che
// resta in attesa fino a scadenza+finestra ack e invia push+
// banner background puntuale; annulla a pausa/reset/cambio PRIMA
// della scadenza; ack 'suonato' chiude 'suonato-in-app' se a
// scadenza l'app era in primo piano e ha suonato in app (nessuna
// push/banner). Pause/ack viaggiano su richieste separate e non
// aspettano il waiter. Cron solo recupero righe dovute.
// Campanella/numerino/chat non sono toccati. Cliente e coach
// approvati, solo righe proprie (RLS account_id = auth.uid()).
export const dynamic = 'force-dynamic';
// Waiter: timer max 10min + finestra ack/invio. Le altre azioni
// rispondono subito; solo 'attendi' tiene la richiesta aperta.
export const maxDuration = 720;

const COLONNE = 'id, chiave, account_id, dispositivo_id, ruolo, scadenza_at, stato, created_at, updated_at';

// Client utente autenticato prima (policy proprie), admin ripiego
// se i GRANT service_role mancano: stesso ordine della rotta chat.
async function conRipiegoAdmin(utente, admin, operazione) {
  const primo = await operazione(utente);
  if (!primo.error || !admin) return primo;
  return operazione(admin);
}

const erroreDb = (error) => {
  console.error('Notifica timer DB fallita:', error?.code || '');
  return NextResponse.json(
    { errore: 'Notifica timer non riuscita. Riprova.' }, { status: 503 },
  );
};

export async function POST(req) {
  try {
    return await gestisci(req);
  } catch (e) {
    console.error('Notifica timer fallita:', e?.name || 'errore');
    return NextResponse.json(
      { errore: 'Notifica timer non riuscita. Riprova.' }, { status: 503 },
    );
  }
}

async function gestisci(req) {
  const { user, profile, admin, utente, errore } = await utenteAutorizzato(
    req, { ruoli: ['cliente', 'coach'], stati: ['approved'] },
  );
  if (errore) return errore;

  let body;
  try { body = await req.json(); } catch {
    return NextResponse.json({ errore: 'Richiesta non valida.' }, { status: 400 });
  }
  const azione = String(body?.azione || '');
  const chiave = String(body?.chiave || '');
  const dispositivoId = String(body?.dispositivoId || '');
  if (!['programma', 'attendi', 'annulla', 'suonato'].includes(azione)
    || !dispositivoNotificheValido(dispositivoId)
    || (azione !== 'annulla' && !uuidValido(chiave))
    || (chiave && !uuidValido(chiave))) {
    return NextResponse.json({ errore: 'Richiesta timer non valida.' }, { status: 400 });
  }

  if (azione === 'attendi') {
    // Client per riga/decisione: admin se presente (come cron),
    // altrimenti utente autenticato sulle proprie righe (RLS).
    // Consegna push: admin prima, utente ripiego, come campanella.
    const esito = await attendiNotificaTimer({
      client: admin || utente,
      clientiPush: [admin, utente].filter(Boolean),
      inviaPush: inviaPushCliente,
      chiave,
      accountId: user.id,
      dispositivoId,
    });
    return NextResponse.json({ ok: true, stato: esito.esito });
  }

  if (azione === 'programma') {
    const scadenzaMs = Date.parse(String(body?.scadenzaAt || ''));
    if (!scadenzaTimerValida(scadenzaMs)) {
      return NextResponse.json({ errore: 'Scadenza timer non valida.' }, { status: 400 });
    }
    return programma({ user, profile, admin, utente, chiave, dispositivoId, scadenzaMs });
  }

  // Ack foreground: transizione atomica programmata/invio ->
  // suonato-in-app sulla sola chiave propria. Se il waiter ha gia'
  // vinto la decisione atomica d'invio (stato inviata) aggiorna
  // zero righe e il client smette di riprovare. Scadenza ammessa
  // appena passata o entro pochi secondi (orologio telefono).
  if (azione === 'suonato') {
    const scadenzaMs = Date.parse(String(body?.scadenzaAt || ''));
    if (!Number.isFinite(scadenzaMs)
      || scadenzaMs > Date.now() + 10 * 1000
      || scadenzaMs < Date.now() - 10 * 60 * 1000) {
      return NextResponse.json({ errore: 'Scadenza timer non valida.' }, { status: 400 });
    }
    const esitoAck = await conRipiegoAdmin(utente, admin, (client) => client
      .from(TABELLA_NOTIFICA_TIMER)
      .update({ stato: 'suonato-in-app', updated_at: new Date().toISOString() })
      .eq('account_id', user.id)
      .eq('dispositivo_id', dispositivoId)
      .eq('chiave', chiave)
      .in('stato', ['programmata', 'invio'])
      .select(COLONNE));
    if (esitoAck.error) return erroreDb(esitoAck.error);
    return NextResponse.json({
      ok: true,
      stato: 'suonato-in-app',
      aggiornate: (esitoAck.data || []).length,
    });
  }

  // Annulla solo righe attive proprie con scadenza FUTURA:
  // pausa/reset background dopo la scadenza non devono fermare
  // push/banner dovuta; pausa dopo ack foreground trova riga gia'
  // suonato-in-app e non la riapre. Con chiave, solo quella
  // scadenza (un annullamento tardivo non cancella un timer nuovo).
  const nuovoStato = 'annullata';
  const esito = await conRipiegoAdmin(utente, admin, (client) => {
    let query = client
      .from(TABELLA_NOTIFICA_TIMER)
      .update({ stato: nuovoStato, updated_at: new Date().toISOString() })
      .eq('account_id', user.id)
      .eq('dispositivo_id', dispositivoId)
      .in('stato', ['programmata', 'invio'])
      .gt('scadenza_at', new Date().toISOString());
    if (chiave) query = query.eq('chiave', chiave);
    return query.select(COLONNE);
  });
  if (esito.error) return erroreDb(esito.error);
  return NextResponse.json({
    ok: true,
    stato: nuovoStato,
    aggiornate: (esito.data || []).length,
  });
}

async function programma({ user, profile, admin, utente, chiave, dispositivoId, scadenzaMs }) {
  const scadenzaAt = new Date(scadenzaMs).toISOString();

  // Riprova stessa chiave (reload/rete): stessa riga, niente doppia
  // programmazione. Riga gia' chiusa: non resuscita, il client
  // genera una chiave nuova se il timer e' davvero ripartito.
  const esistente = await conRipiegoAdmin(utente, admin, (client) => client
    .from(TABELLA_NOTIFICA_TIMER)
    .select(COLONNE)
    .eq('chiave', chiave)
    .maybeSingle());
  if (esistente.error) return erroreDb(esistente.error);
  if (esistente.data) {
    if (esistente.data.account_id !== user.id
      || esistente.data.dispositivo_id !== dispositivoId) {
      return NextResponse.json(
        { errore: 'Chiave timer già usata per un altro invio.' }, { status: 409 },
      );
    }
    return NextResponse.json({
      ok: true, id: esistente.data.id, stato: esistente.data.stato, duplicato: true,
    });
  }

  for (let tentativo = 0; tentativo < 2; tentativo += 1) {
    // Una sola riga attiva per dispositivo: il nuovo avvio annulla
    // la precedente solo se ancora futura (cambio/ripresa). Se la
    // precedente background e' gia' scaduta e push/banner non e'
    // ancora partita, non si annulla: l'inserimento puo' fallire per
    // l'indice unico e il client riprova finche' waiter/cron la invia,
    // poi la nuova programmazione entra senza doppia push.
    const annullaPrecedenti = await conRipiegoAdmin(utente, admin, (client) => client
      .from(TABELLA_NOTIFICA_TIMER)
      .update({ stato: 'annullata', updated_at: new Date().toISOString() })
      .eq('account_id', user.id)
      .eq('dispositivo_id', dispositivoId)
      .in('stato', ['programmata', 'invio'])
      .gt('scadenza_at', new Date().toISOString()));
    if (annullaPrecedenti.error) return erroreDb(annullaPrecedenti.error);

    const inserimento = await conRipiegoAdmin(utente, admin, (client) => client
      .from(TABELLA_NOTIFICA_TIMER)
      .insert({
        chiave,
        account_id: user.id,
        dispositivo_id: dispositivoId,
        ruolo: profile.ruolo,
        scadenza_at: scadenzaAt,
        stato: 'programmata',
      })
      .select(COLONNE)
      .single());
    if (!inserimento.error) {
      return NextResponse.json({
        ok: true, id: inserimento.data.id, stato: inserimento.data.stato,
      });
    }
    if (inserimento.error.code !== '23505' || tentativo === 1) {
      return erroreDb(inserimento.error);
    }
    // Corsa con la stessa chiave: chi perde rilegge la riga.
    const ritrovata = await conRipiegoAdmin(utente, admin, (client) => client
      .from(TABELLA_NOTIFICA_TIMER)
      .select(COLONNE)
      .eq('chiave', chiave)
      .maybeSingle());
    if (ritrovata.data?.account_id === user.id) {
      return NextResponse.json({
        ok: true, id: ritrovata.data.id, stato: ritrovata.data.stato, duplicato: true,
      });
    }
  }
  return NextResponse.json(
    { errore: 'Notifica timer non riuscita. Riprova.' }, { status: 503 },
  );
}
