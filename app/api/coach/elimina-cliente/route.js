import { createClient } from '@supabase/supabase-js';
import { NextResponse } from 'next/server';

// POST /api/coach/elimina-cliente
// Elimina completamente un cliente: messaggi, check, schede, profilo
// e l'account in Supabase Auth. Solo il coach può farlo, e non può eliminare
// se stesso né un altro coach.
// Sicurezza: la rotta verifica che chi chiama sia autenticato e abbia ruolo
// coach in public.profiles, poi usa la service-role key (solo server) per
// cancellare i dati e l'account. L'eliminazione è definitiva.
export async function POST(req) {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const anon = process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY;
  const serviceKey = process.env.SUPABASE_SECRET_KEY;
  if (!url || !anon || !serviceKey) {
    return NextResponse.json({ errore: 'Configurazione Supabase mancante sul server.' }, { status: 500 });
  }

  const authHeader = req.headers.get('authorization') || '';
  const token = authHeader.replace(/^Bearer\s+/i, '');
  if (!token) return NextResponse.json({ errore: 'Accesso non autenticato.' }, { status: 401 });

  const client = createClient(url, anon, { global: { headers: { Authorization: `Bearer ${token}` } } });
  const { data: { user } } = await client.auth.getUser(token);
  if (!user) return NextResponse.json({ errore: 'Accesso non autenticato.' }, { status: 401 });

  const { data: profile } = await client.from('profiles').select('ruolo').eq('id', user.id).maybeSingle();
  if (!profile || profile.ruolo !== 'coach') {
    return NextResponse.json({ errore: 'Solo il coach può eliminare i clienti.' }, { status: 403 });
  }

  let body;
  try {
    body = await req.json();
  } catch {
    return NextResponse.json({ errore: 'Richiesta non valida.' }, { status: 400 });
  }
  const { userId } = body || {};
  if (!userId) {
    return NextResponse.json({ errore: 'Serve userId.' }, { status: 400 });
  }
  if (userId === user.id) {
    return NextResponse.json({ errore: 'Non puoi eliminare il tuo account coach.' }, { status: 403 });
  }

  const admin = createClient(url, serviceKey, { auth: { autoRefreshToken: false, persistSession: false } });

  // Il target non deve essere un coach.
  const { data: target, error: targetError } = await admin.from('profiles').select('ruolo').eq('id', userId).maybeSingle();
  if (targetError) return NextResponse.json({ errore: targetError.message }, { status: 500 });
  if (target && target.ruolo === 'coach') {
    return NextResponse.json({ errore: 'Non puoi eliminare un account coach.' }, { status: 403 });
  }

  // Cancellazione in ordine: messaggi, check, schede, profilo, poi account Auth.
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
