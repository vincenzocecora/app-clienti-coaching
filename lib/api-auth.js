import { createClient } from '@supabase/supabase-js';
import { NextResponse } from 'next/server';

const pulisci = (valore) => String(valore || '').trim().replace(/^['"]|['"]$/g, '');

export function configurazioneSupabase() {
  const url = pulisci(process.env.NEXT_PUBLIC_SUPABASE_URL);
  const anon = pulisci(process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY);
  const serviceKey = pulisci(process.env.SUPABASE_SECRET_KEY);
  if (!url || !anon || !serviceKey) return null;
  return { url, anon, serviceKey };
}

export function clientAdmin(config = configurazioneSupabase()) {
  if (!config) return null;
  return createClient(config.url, config.serviceKey, {
    auth: { autoRefreshToken: false, persistSession: false },
  });
}

function clientUtente(config, token) {
  return createClient(config.url, config.anon, {
    auth: { autoRefreshToken: false, persistSession: false },
    global: { headers: { Authorization: `Bearer ${token}` } },
  });
}

async function leggiProfilo(client, userId) {
  return client
    .from('profiles')
    .select('id, email, nome, ruolo, stato')
    .eq('id', userId)
    .maybeSingle();
}

// Verifica bearer token + profilo. ruoli/stati: liste ammesse.
//
// Il profilo si legge PRIMA con il client dell'utente autenticato
// (publishable key + suo bearer token, policy "profilo proprio" /
// coach): è lo stesso percorso che home cliente e pannello coach
// usano già con successo. Il client admin (secret key) è solo
// ripiego: con le nuove regole Supabase il ruolo service_role
// bypassa la RLS ma NON i GRANT di tabella, e se il GRANT su
// profiles manca la lettura admin fallisce con "permission denied"
// anche a token valido — era il "Verifica account non riuscita."
// che lasciava la campanella sbarrata. La migrazione
// 20261218_notifiche_grant_service_role.sql aggiunge i GRANT
// mancanti; questo ordine rende la rotta funzionante anche prima.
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

  const utente = clientUtente(config, token);
  const admin = clientAdmin(config);

  // Valida l'access token con Supabase Auth usando la publishable
  // key, come le rotte già funzionanti (messaggi-letti, reset
  // password): qui conta solo che il token sia vero e non scaduto.
  const { data: { user }, error: erroreAuth } = await utente.auth.getUser(token);
  if (erroreAuth || !user) {
    return { errore: NextResponse.json({ errore: 'Accesso non autenticato.' }, { status: 401 }) };
  }

  let { data: profile, error: erroreProfilo } = await leggiProfilo(utente, user.id);
  if ((erroreProfilo || !profile) && admin) {
    const ripiego = await leggiProfilo(admin, user.id);
    if (!ripiego.error && ripiego.data) {
      profile = ripiego.data;
      erroreProfilo = null;
    } else if (!erroreProfilo) {
      erroreProfilo = ripiego.error;
    }
  }
  if (erroreProfilo) {
    // Solo codice/messaggio Postgres nei log server, mai il token.
    console.error('Verifica profilo fallita:', erroreProfilo.code || '', erroreProfilo.message || '');
    return { errore: NextResponse.json({ errore: 'Verifica account non riuscita.' }, { status: 500 }) };
  }
  if (!profile || !ruoli.includes(profile.ruolo) || !stati.includes(profile.stato)) {
    return { errore: NextResponse.json({ errore: 'Accesso non autorizzato.' }, { status: 403 }) };
  }
  return { user, profile, admin, utente, config };
}
