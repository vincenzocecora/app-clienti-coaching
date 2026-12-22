import { NextResponse } from 'next/server';
import { utenteAutorizzato } from '../../../../lib/api-auth';
import { inviaPushCliente } from '../../../../lib/push-server';
import { inviaBannerChatCoach } from '../../../../lib/notifica-chat-coach';
import { conteggioNumerinoCliente } from '../../../../lib/numerino-cliente';
import { uuidValido } from '../../../../lib/uuid';
import { ERRORE_MESSAGGIO_CHAT_TROPPO_LUNGO, messaggioChatTroppoLungo, messaggioChatValido } from '../../../../lib/limite-messaggio-chat';

// POST /api/coach/messaggio { clienteId, testo, chiaveIdempotenza }
// Salva il messaggio coach in chat e invia il banner push ai dispositivi
// del cliente che hanno attivato la campanella. Se la push fallisce per
// errore transitorio, il percorso separato lib/notifica-chat-coach.js
// riprova dopo 3s e dopo 10s sui soli dispositivi non ancora raggiunti,
// poi molla (punto 14). Se la push fallisce o non è configurata, il
// messaggio resta comunque in chat (non letto).
//
// Idempotenza: il pannello genera una chiave UUID per bozza e la riusa
// a ogni riprova. Prima, se la rotta andava in timeout lato client
// (push lenta) il pannello ripiegava sull'inserimento diretto in chat:
// messaggio duplicato, secondo senza banner. Ora la chiave ha un
// indice unico su messaggi: una riprova ritrova lo stesso messaggio e
// l'esito push già registrato, senza reinserire né rinotificare. Se
// la prima richiesta è ancora in corso (push non conclusa), la
// riprova riceve 409 e il pannello può riprovare con la stessa chiave.
export const dynamic = 'force-dynamic';
export const maxDuration = 30;

// Client coach autenticato prima, admin come ripiego: le policy coach
// coprono profiles/messaggi/notifiche_dispositivi (migrazione
// 20261218_messaggio_coach_push.sql) e non dipendono dai GRANT di
// tabella del service_role (vedi lib/api-auth.js).
async function conRipiegoAdmin(utente, admin, operazione) {
  const primo = await operazione(utente);
  if (!primo.error || !admin) return primo;
  return operazione(admin);
}

const COLONNE_MESSAGGIO = 'id, cliente_id, autore, testo, chiave_idempotenza, push_esito, push_completata_at, created_at';

async function cercaPerChiave(utente, admin, chiave) {
  return conRipiegoAdmin(utente, admin, (client) => client
    .from('messaggi')
    .select(COLONNE_MESSAGGIO)
    .eq('chiave_idempotenza', chiave)
    .maybeSingle());
}

export async function POST(req) {
  try {
    return await gestisciInvio(req);
  } catch (e) {
    // Mai 500 HTML senza JSON: il pannello deve mostrare un errore
    // leggibile e poter riprovare con la stessa chiave idempotenza.
    console.error('Invio messaggio coach fallito:', e?.name || 'errore');
    return NextResponse.json({ errore: 'Invio non riuscito. Riprova.' }, { status: 503 });
  }
}

async function gestisciInvio(req) {
  const { admin, utente, errore } = await utenteAutorizzato(req, { ruoli: ['coach'], stati: ['approved'] });
  if (errore) return errore;

  let body;
  try { body = await req.json(); } catch {
    return NextResponse.json({ errore: 'Richiesta non valida.' }, { status: 400 });
  }
  const clienteId = String(body?.clienteId || '');
  const testoGrezzo = String(body?.testo || '');
  const testo = testoGrezzo.trim();
  const chiave = String(body?.chiaveIdempotenza || '');
  if (messaggioChatTroppoLungo(testoGrezzo)) {
    return NextResponse.json({ errore: ERRORE_MESSAGGIO_CHAT_TROPPO_LUNGO }, { status: 400 });
  }
  if (!uuidValido(clienteId) || !messaggioChatValido(testo) || !uuidValido(chiave)) {
    return NextResponse.json({ errore: 'Messaggio non valido.' }, { status: 400 });
  }

  const { data: cliente, error: errCliente } = await conRipiegoAdmin(utente, admin, (client) => client
    .from('profiles')
    .select('id, ruolo, stato')
    .eq('id', clienteId)
    .maybeSingle());
  if (errCliente) return NextResponse.json({ errore: 'Verifica cliente non riuscita. Riprova.' }, { status: 503 });
  if (!cliente || cliente.ruolo !== 'cliente' || String(cliente.stato || '').startsWith('trashed')) {
    return NextResponse.json({ errore: 'Cliente non trovato.' }, { status: 404 });
  }

  // Riprova di una bozza già salvata: stesso messaggio, stesso esito.
  const esistente = await cercaPerChiave(utente, admin, chiave);
  if (esistente.error) {
    return NextResponse.json({ errore: 'Verifica messaggio non riuscita. Riprova.' }, { status: 503 });
  }
  if (esistente.data) {
    const msg = esistente.data;
    if (msg.cliente_id !== clienteId || msg.autore !== 'coach' || msg.testo !== testo) {
      return NextResponse.json({ errore: 'Chiave messaggio già usata per un altro invio.' }, { status: 409 });
    }
    if (!msg.push_completata_at) {
      const etaMs = Date.now() - new Date(msg.created_at).getTime();
      if (etaMs < 30000) {
        return NextResponse.json(
          { errore: 'Invio già in corso: riprova tra qualche secondo.', motivo: 'invio-in-corso', id: msg.id },
          { status: 409 },
        );
      }
      // Prima richiesta caduta dopo l'inserimento e prima dell'esito
      // push: completa ora la push (stesso tag = stesso banner).
      return completaPush(utente, admin, cliente, msg);
    }
    return NextResponse.json({ ok: true, id: msg.id, duplicato: true, push: msg.push_esito || { inviate: 0, fallite: 0, configurata: false, motivo: 'esito-non-registrato' } });
  }

  const inserimento = await conRipiegoAdmin(utente, admin, (client) => client
    .from('messaggi')
    .insert({
      cliente_id: clienteId,
      autore: 'coach',
      testo,
      letto: false,
      chiave_idempotenza: chiave,
    })
    .select(COLONNE_MESSAGGIO)
    .single());
  if (inserimento.error) {
    // Corsa tra due invii con la stessa chiave: chi perde ritrova il
    // messaggio dell'altro invece di duplicarlo.
    if (inserimento.error.code === '23505') {
      const ritrovato = await cercaPerChiave(utente, admin, chiave);
      if (ritrovato.data && ritrovato.data.cliente_id === clienteId && ritrovato.data.testo === testo) {
        if (ritrovato.data.push_completata_at) {
          return NextResponse.json({ ok: true, id: ritrovato.data.id, duplicato: true, push: ritrovato.data.push_esito });
        }
        return NextResponse.json(
          { errore: 'Invio già in corso: riprova tra qualche secondo.', motivo: 'invio-in-corso', id: ritrovato.data.id },
          { status: 409 },
        );
      }
    }
    console.error('Inserimento messaggio coach fallito:', inserimento.error.code || '');
    return NextResponse.json({ errore: 'Invio non riuscito. Riprova.' }, { status: 503 });
  }

  return completaPush(utente, admin, cliente, inserimento.data);
}

async function completaPush(utente, admin, cliente, messaggio) {
  let push;
  try {
    push = cliente.stato !== 'approved'
      ? { inviate: 0, fallite: 0, configurata: false, motivo: 'cliente-non-approvato' }
      : await inviaBannerChatCoach({
        inviaPush: inviaPushCliente,
        clienti: [admin, utente],
        clienteId: messaggio.cliente_id,
        titolo: 'Nuovo messaggio dal coach',
        corpo: messaggio.testo.length > 140 ? `${messaggio.testo.slice(0, 137)}…` : messaggio.testo,
        url: '/cliente',
        tag: `messaggio-${messaggio.id}`,
        numerino: await conteggioNumerinoCliente(admin, messaggio.cliente_id),
      });
  } catch (e) {
    // Messaggio già salvato in chat: un errore push non deve mai
    // trasformarsi in "invio fallito" nel pannello coach.
    console.error('Push messaggio coach fallita:', e?.name || 'errore');
    push = { inviate: 0, fallite: 0, configurata: false, motivo: 'errore-invio' };
  }
  if (!push.inviate) {
    // Mai consegna zero silenziosa: motivo nei log e nella risposta,
    // il pannello coach lo mostra pur restando il messaggio in chat.
    console.error('Messaggio coach senza banner push:', push.motivo || 'sconosciuto');
  }
  // Registra l'esito: una riprova dopo timeout client lo rilegge
  // invece di reinviare messaggio e banner.
  try {
    const { error } = await conRipiegoAdmin(utente, admin, (client) => client
      .from('messaggi')
      .update({ push_esito: push, push_completata_at: new Date().toISOString() })
      .eq('id', messaggio.id));
    if (error) console.error('Esito push messaggio coach non registrato:', error.code || '');
  } catch (e) {
    console.error('Esito push messaggio coach non registrato:', e?.name || 'rete');
  }
  return NextResponse.json({ ok: true, id: messaggio.id, push });
}
