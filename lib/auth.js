import { supabase } from './supabase';
import { salvaCache, leggiCache, sincronizzaCoda, cancellaCachePersonale } from './offline';

// Restituisce { user, profile } oppure { user: null, profile: null }.
// profile è la riga in public.profiles (ruolo coach/cliente, stato pending/approved/disabled).
// Offline (dopo un primo accesso online) usa il profilo già caricato.
export async function sessioneCorrente() {
  const { data } = await supabase.auth.getSession();
  const user = data?.session?.user || null;
  if (!user) return { user: null, profile: null };
  try {
    const { data: profile, error } = await supabase
      .from('profiles')
      .select('*')
      .eq('id', user.id)
      .maybeSingle();
    if (!error && profile) {
      salvaCache(`profilo:${user.id}`, profile);
      return { user, profile };
    }
  } catch { /* rete assente: si usa lo snapshot */ }
  return { user, profile: leggiCache(`profilo:${user.id}`) };
}

export async function esci() {
  // Prima prova a inviare le modifiche in coda, poi cancella la cache
  // personale dal telefono e chiudi la sessione.
  try { await sincronizzaCoda(); } catch { /* coda non inviabile ora */ }
  await cancellaCachePersonale();
  try { await supabase.auth.signOut(); } catch { /* rete assente */ }
  // Se il logout globale non è riuscito (offline), rimuovi comunque la
  // sessione locale: altrimenti il login rimanderebbe dentro l'app.
  try {
    const { data } = await supabase.auth.getSession();
    if (data?.session) await supabase.auth.signOut({ scope: 'local' });
  } catch { /* sessione già rimossa */ }
  window.location.href = '/login';
}
