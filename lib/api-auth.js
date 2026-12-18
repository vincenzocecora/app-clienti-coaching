import { createClient } from '@supabase/supabase-js';
import { NextResponse } from 'next/server';

export function configurazioneSupabase() {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const anon = process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY;
  const serviceKey = process.env.SUPABASE_SECRET_KEY;
  if (!url || !anon || !serviceKey) return null;
  return { url, anon, serviceKey };
}

export function clientAdmin(config = configurazioneSupabase()) {
  if (!config) return null;
  return createClient(config.url, config.serviceKey, {
    auth: { autoRefreshToken: false, persistSession: false },
  });
}

// Verifica bearer token + profilo. ruoli/stati: liste ammesse.
export async function utenteAutorizzato(req, { ruoli = ['cliente'], stati = ['approved'] } = {}) {
  const config = configurazioneSupabase();
  if (!config) {
    return { errore: NextResponse.json({ errore: 'Configurazione Supabase mancante sul server.' }, { status: 500 }) };
  }
  const token = (req.headers.get('authorization') || '').replace(/^Bearer\s+/i, '');
  if (!token) return { errore: NextResponse.json({ errore: 'Accesso non autenticato.' }, { status: 401 }) };

  const client = createClient(config.url, config.anon, {
    global: { headers: { Authorization: `Bearer ${token}` } },
    auth: { autoRefreshToken: false, persistSession: false },
  });
  const { data: { user } } = await client.auth.getUser(token);
  if (!user) return { errore: NextResponse.json({ errore: 'Accesso non autenticato.' }, { status: 401 }) };

  const { data: profile } = await client
    .from('profiles')
    .select('id, email, nome, ruolo, stato')
    .eq('id', user.id)
    .maybeSingle();
  if (!profile || !ruoli.includes(profile.ruolo) || !stati.includes(profile.stato)) {
    return { errore: NextResponse.json({ errore: 'Accesso non autorizzato.' }, { status: 403 }) };
  }
  return { user, profile, admin: clientAdmin(config), config };
}
