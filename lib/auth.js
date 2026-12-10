import { supabase } from './supabase';

// Restituisce { user, profile } oppure { user: null, profile: null }.
// profile è la riga in public.profiles (ruolo coach/cliente, stato pending/approved/disabled).
export async function sessioneCorrente() {
  const { data } = await supabase.auth.getSession();
  const user = data?.session?.user || null;
  if (!user) return { user: null, profile: null };
  const { data: profile } = await supabase
    .from('profiles')
    .select('*')
    .eq('id', user.id)
    .maybeSingle();
  return { user, profile };
}

export async function esci() {
  await supabase.auth.signOut();
  window.location.href = '/login';
}
