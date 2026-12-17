import { createClient } from '@supabase/supabase-js';
import { NextResponse } from 'next/server';

// POST /api/cliente/messaggi-letti
// Segna come letti solo i messaggi del coach appartenenti al cliente
// autenticato. Serve una rotta server perché, correttamente, le policy
// RLS non danno al cliente un UPDATE generico sulla tabella messaggi:
// senza questa rotta il campo letto restava false a ogni nuovo accesso.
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

  const { data: profile } = await client
    .from('profiles')
    .select('ruolo, stato')
    .eq('id', user.id)
    .maybeSingle();
  if (!profile || profile.ruolo !== 'cliente' || profile.stato !== 'approved') {
    return NextResponse.json({ errore: 'Solo il cliente approvato può segnare i propri messaggi come letti.' }, { status: 403 });
  }

  let body;
  try {
    body = await req.json();
  } catch {
    return NextResponse.json({ errore: 'Richiesta non valida.' }, { status: 400 });
  }

  const idsGrezzi = Array.isArray(body?.ids) ? body.ids : null;
  if (!idsGrezzi || idsGrezzi.length === 0 || idsGrezzi.length > 500) {
    return NextResponse.json({ errore: 'Servono gli id dei messaggi letti.' }, { status: 400 });
  }
  const uuid = /^[0-9a-f]{8}-[0-9a-f]{4}-[1-5][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;
  const ids = [...new Set(idsGrezzi.filter((id) => typeof id === 'string' && uuid.test(id)))];
  if (ids.length === 0) {
    return NextResponse.json({ errore: 'Id messaggi non validi.' }, { status: 400 });
  }

  const admin = createClient(url, serviceKey, { auth: { autoRefreshToken: false, persistSession: false } });
  const { error } = await admin
    .from('messaggi')
    .update({ letto: true })
    .eq('cliente_id', user.id)
    .eq('autore', 'coach')
    .eq('letto', false)
    .in('id', ids);
  if (error) return NextResponse.json({ errore: error.message }, { status: 500 });

  return NextResponse.json({ ok: true, ids });
}
