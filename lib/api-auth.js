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
  const token = (req.headers.get('authorization') || '')
    .replace(/^Bearer\s+/i, '')
    .trim();
  if (!token || token === 'undefined' || token === 'null') {
    return { errore: NextResponse.json({ errore: 'Accesso non autenticato.' }, { status: 401 }) };
  }

  const admin = clientAdmin(config);
  // Valida l'access token con Supabase Auth. Il client admin evita che
  // publishable key/RLS del client utente interferiscano con la verifica:
  // qui conta solo che il token sia vero e non scaduto.
  const { data: { user }, error: erroreAuth } = await admin.auth.getUser(token);
  if (erroreAuth || !user) {
    return { errore: NextResponse.json({ errore: 'Accesso non autenticato.' }, { status: 401 }) };
  }

  // Profilo letto dal server dopo la validazione del token: niente
  // dipendenza dalle policy RLS di lettura del singolo utente.
  const { data: profile, error: erroreProfilo } = await admin
    .from('profiles')
    .select('id, email, nome, ruolo, stato')
    .eq('id', user.id)
    .maybeSingle();
  if (erroreProfilo) {
    return { errore: NextResponse.json({ errore: 'Verifica account non riuscita.' }, { status: 500 }) };
  }
  if (!profile || !ruoli.includes(profile.ruolo) || !stati.includes(profile.stato)) {
    return { errore: NextResponse.json({ errore: 'Accesso non autorizzato.' }, { status: 403 }) };
  }
  return { user, profile, admin, config };
}
