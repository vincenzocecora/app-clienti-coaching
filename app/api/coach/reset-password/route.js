import { createClient } from '@supabase/supabase-js';
import { NextResponse } from 'next/server';

// POST /api/coach/reset-password
// Reimposta la password di un cliente. Solo il coach può farlo.
// Sicurezza: la rotta verifica che chi chiama sia autenticato e abbia ruolo
// coach in public.profiles, poi usa la service-role key (solo server) per
// aggiornare la password in Supabase Auth.
// v1: niente recupero password via email — la password la reimposta il coach.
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
    return NextResponse.json({ errore: 'Solo il coach può reimpostare le password.' }, { status: 403 });
  }

  let body;
  try {
    body = await req.json();
  } catch {
    return NextResponse.json({ errore: 'Richiesta non valida.' }, { status: 400 });
  }
  const { userId, nuovaPassword } = body || {};
  if (!userId || !nuovaPassword || String(nuovaPassword).length < 8) {
    return NextResponse.json({ errore: 'Servono userId e una nuova password di almeno 8 caratteri.' }, { status: 400 });
  }

  const admin = createClient(url, serviceKey, { auth: { autoRefreshToken: false, persistSession: false } });
  const { error } = await admin.auth.admin.updateUserById(userId, { password: String(nuovaPassword) });
  if (error) return NextResponse.json({ errore: error.message }, { status: 500 });

  return NextResponse.json({ ok: true });
}
