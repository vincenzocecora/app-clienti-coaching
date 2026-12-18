import { NextResponse } from 'next/server';
import { utenteAutorizzato } from '../../../../lib/api-auth';

// POST /api/coach/elimina-cliente
// Elimina completamente un cliente: messaggi, check, schede, profilo
// e l'account in Supabase Auth. Solo il coach può farlo, e non può eliminare
// se stesso né un altro coach.
// Sicurezza: la rotta verifica che chi chiama sia autenticato e abbia ruolo
// coach in public.profiles, poi usa la service-role key (solo server) per
// cancellare i dati e l'account. L'eliminazione è definitiva.
export async function POST(req) {
  const { user, admin, errore } = await utenteAutorizzato(req, { ruoli: ['coach'], stati: ['approved'] });
  if (errore) {
    if (errore.status === 403) {
      return NextResponse.json({ errore: 'Solo il coach può eliminare i clienti.' }, { status: 403 });
    }
    return errore;
  }

  let body;
  try {
    body = await req.json();
  } catch {
    return NextResponse.json({ errore: 'Richiesta non valida.' }, { status: 400 });
  }
  const { userId } = body || {};
  const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[1-5][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;
  if (!UUID.test(String(userId || ''))) {
    return NextResponse.json({ errore: 'Serve userId.' }, { status: 400 });
  }
  if (userId === user.id) {
    return NextResponse.json({ errore: 'Non puoi eliminare il tuo account coach.' }, { status: 403 });
  }


  // Il target non deve essere un coach.
  const { data: target, error: targetError } = await admin.from('profiles').select('ruolo').eq('id', userId).maybeSingle();
  if (targetError) return NextResponse.json({ errore: targetError.message }, { status: 500 });
  if (!target || target.ruolo !== 'cliente') {
    return NextResponse.json({ errore: target ? 'Non puoi eliminare un account coach.' : 'Cliente non trovato.' }, { status: target ? 403 : 404 });
  }

  // Cancellazione in ordine: subscription/preferenze notifiche,
  // messaggi, check, schede, profilo, poi account Auth. Le prime due
  // cadrebbero comunque in cascade col profilo, ma esplicite qui non
  // resta nessuna subscription attiva verso un account eliminato se
  // un passaggio successivo fallisce.
  const { error: subError } = await admin.from('push_subscriptions').delete().eq('cliente_id', userId);
  if (subError) return NextResponse.json({ errore: subError.message }, { status: 500 });
  const { error: prefError } = await admin.from('preferenze_notifiche').delete().eq('cliente_id', userId);
  if (prefError && !/does not exist|schema cache/i.test(prefError.message || '')) {
    return NextResponse.json({ errore: prefError.message }, { status: 500 });
  }
  // I messaggi vanno eliminati prima del profilo: altrimenti il vincolo
  // cliente_id -> profiles blocca l'eliminazione del cliente intero.
  const { error: messaggiError } = await admin.from('messaggi').delete().eq('cliente_id', userId);
  if (messaggiError) return NextResponse.json({ errore: messaggiError.message }, { status: 500 });

  const { error: checksError } = await admin.from('checks').delete().eq('cliente_id', userId);
  if (checksError) return NextResponse.json({ errore: checksError.message }, { status: 500 });

  const { error: schedeError } = await admin.from('schede').delete().eq('cliente_id', userId);
  if (schedeError) return NextResponse.json({ errore: schedeError.message }, { status: 500 });

  const { error: profileError } = await admin.from('profiles').delete().eq('id', userId);
  if (profileError) return NextResponse.json({ errore: profileError.message }, { status: 500 });

  // Se l'account Auth non esiste più (ad esempio era già stato rimosso),
  // la cancellazione è comunque riuscita: non far fallire tutto.
  const { error: authError } = await admin.auth.admin.deleteUser(userId);
  if (authError && !/not found|non trovato|user not found/i.test(authError.message)) {
    return NextResponse.json({ errore: authError.message }, { status: 500 });
  }

  return NextResponse.json({ ok: true });
}
