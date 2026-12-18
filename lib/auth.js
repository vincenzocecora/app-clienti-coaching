import { supabase } from './supabase';
import { salvaCache, leggiCache, sincronizzaCoda, sospendiSincronizzazioneCoda, cancellaCachePersonale } from './offline';
import { inviaOperazionePendente } from './notifiche-operazioni';
import { preparaLogoutSessioneApi } from './sessione-api';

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

const conTetto = (promessa, ms) => Promise.race([
  Promise.resolve(promessa).catch(() => null),
  new Promise((risolvi) => setTimeout(() => risolvi(null), ms)),
]);

export async function esci() {
  // Prima prova a inviare le modifiche in coda e l'eventuale scelta
  // campanella non ancora confermata dal server (es. disattivazione
  // appena toccata), con un tetto: una rete lenta non deve appendere
  // il logout. Ciò che non parte resta pendente sul telefono e si
  // allinea al rientro; la subscription disattivata è già disiscritta
  // dal browser, quindi i banner si fermano comunque.
  let userId = null;
  try {
    const { data } = await supabase.auth.getSession();
    userId = data?.session?.user?.id || null;
  } catch { /* sessione non leggibile */ }
  await conTetto(sincronizzaCoda(), 4000);
  if (userId) await conTetto(inviaOperazionePendente(userId), 4000);
  // Ferma la coda offline: da qui non riscrive più cache/coda mentre
  // la pulizia personale e signOut sono in corso.
  sospendiSincronizzazioneCoda();
  // Aspetta le richieste autenticate già in coda (es. salvataggio
  // campanella) e blocca quelle nuove: signOut non deve revocare la
  // sessione a metà salvataggio. La preferenza notifiche resta.
  await preparaLogoutSessioneApi();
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
