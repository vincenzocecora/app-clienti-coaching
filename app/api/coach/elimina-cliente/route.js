import { NextResponse } from 'next/server';
import { utenteAutorizzato } from '../../../../lib/api-auth';
import { uuidValido } from '../../../../lib/uuid';
import { traduciErrore } from '../../../../lib/errori';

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
  if (!uuidValido(userId)) {
    return NextResponse.json({ errore: 'Serve userId.' }, { status: 400 });
  }
  if (userId === user.id) {
    return NextResponse.json({ errore: 'Non puoi eliminare il tuo account coach.' }, { status: 403 });
  }


  // Il target non deve essere un coach.
  const { data: target, error: targetError } = await admin.from('profiles').select('ruolo, stato').eq('id', userId).maybeSingle();
  if (targetError) return NextResponse.json({ errore: traduciErrore(targetError, { esito: 'Cliente non eliminato', ruolo: 'coach' }) }, { status: 500 });
  if (!target || target.ruolo !== 'cliente') {
    return NextResponse.json({ errore: target ? 'Non puoi eliminare un account coach.' : 'Cliente non trovato.' }, { status: target ? 403 : 404 });
  }
  // Protezione Cestino (punto 11): eliminazione definitiva solo se
  // il cliente è nel Cestino adesso, ricontrollato lato server. Un
  // cliente ripristinato nel frattempo non viene mai eliminato.
  if (!String(target.stato || '').startsWith('trashed')) {
    return NextResponse.json({ errore: 'Il cliente non è nel Cestino: eliminazione definitiva annullata.' }, { status: 409 });
  }

  // Registro per la pulizia bimestrale: se l'account Auth restasse
  // dopo la rimozione del profilo, il cron lo elimina solo quando
  // il profilo risulta davvero assente. Se il profilo resta (per
  // esempio cliente ancora nel Cestino dopo un errore), il cron
  // non tocca nulla. La registrazione non blocca l'eliminazione.
  const { error: registrazioneError } = await admin
    .from('eliminazioni_definitive_clienti')
    .upsert({ cliente_id: userId }, { onConflict: 'cliente_id' });
  if (registrazioneError) {
    console.error('Registro eliminazione definitiva fallito:', registrazioneError.code || '');
  }

  // Cancellazione in ordine: calendario/log coach, dispositivi
  // notifiche, messaggi, check, schede, profilo, poi account Auth.
  // Calendario e log coach vanno rimossi esplicitamente: con il
  // nome manuale conservato resterebbero come frammenti del cliente
  // eliminato definitivamente (o bloccherebbero il profilo).
  const { error: calendarioError } = await admin.from('appuntamenti_calendario_coach').delete().eq('cliente_id', userId);
  if (calendarioError) return NextResponse.json({ errore: traduciErrore(calendarioError, { esito: 'Cliente non eliminato', ruolo: 'coach' }) }, { status: 500 });
  const { error: logCoachError } = await admin.from('notifica_coach_check_20_log').delete().eq('cliente_id', userId);
  if (logCoachError) return NextResponse.json({ errore: traduciErrore(logCoachError, { esito: 'Cliente non eliminato', ruolo: 'coach' }) }, { status: 500 });
  const { error: subError } = await admin.from('notifiche_dispositivi').delete().eq('cliente_id', userId);
  if (subError) return NextResponse.json({ errore: traduciErrore(subError, { esito: 'Cliente non eliminato', ruolo: 'coach' }) }, { status: 500 });
  // I messaggi vanno eliminati prima del profilo: altrimenti il vincolo
  // cliente_id -> profiles blocca l'eliminazione del cliente intero.
  const { error: messaggiError } = await admin.from('messaggi').delete().eq('cliente_id', userId);
  if (messaggiError) return NextResponse.json({ errore: traduciErrore(messaggiError, { esito: 'Cliente non eliminato', ruolo: 'coach' }) }, { status: 500 });

  const { error: checksError } = await admin.from('checks').delete().eq('cliente_id', userId);
  if (checksError) return NextResponse.json({ errore: traduciErrore(checksError, { esito: 'Cliente non eliminato', ruolo: 'coach' }) }, { status: 500 });

  const { error: schedeError } = await admin.from('schede').delete().eq('cliente_id', userId);
  if (schedeError) return NextResponse.json({ errore: traduciErrore(schedeError, { esito: 'Cliente non eliminato', ruolo: 'coach' }) }, { status: 500 });

  const { error: profileError } = await admin.from('profiles').delete().eq('id', userId);
  if (profileError) return NextResponse.json({ errore: traduciErrore(profileError, { esito: 'Cliente non eliminato', ruolo: 'coach' }) }, { status: 500 });

  // Se l'account Auth non esiste più (ad esempio era già stato rimosso),
  // la cancellazione è comunque riuscita: non far fallire tutto.
  const { error: authError } = await admin.auth.admin.deleteUser(userId);
  if (authError && !/not found|non trovato|user not found/i.test(authError.message)) {
    return NextResponse.json({ errore: traduciErrore(authError, { esito: 'Cliente non eliminato', ruolo: 'coach' }) }, { status: 500 });
  }

  return NextResponse.json({ ok: true });
}
