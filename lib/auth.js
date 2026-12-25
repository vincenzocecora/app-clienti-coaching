import { supabase } from './supabase';
import { salvaCache, pendentiOffline, quarantenaOffline, sincronizzaCoda, sospendiSincronizzazioneCoda, riprendiSincronizzazioneCoda, cancellaCachePersonale } from './offline';
import { leggiProfiloCache } from './cache-profilo';
import { preparaLogoutSessioneApi } from './sessione-api';

// Restituisce { user, profile } oppure { user: null, profile: null }.
// profile è la riga in public.profiles (ruolo coach/cliente, stato pending/approved/disabled).
// Offline (dopo un primo accesso online) usa il profilo già caricato,
// solo finché la cache non scade (lib/cache-profilo.js, punto 21).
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
  return { user, profile: leggiProfiloCache(user.id) };
}

const conTetto = (promessa, ms) => Promise.race([
  Promise.resolve(promessa).catch(() => null),
  new Promise((risolvi) => setTimeout(() => risolvi(null), ms)),
]);

export async function esci() {
  // Prima prova a inviare le modifiche in coda, con un tetto: una
  // rete lenta non deve appendere il logout. La scelta campanella
  // resta salvata su telefono e server: logout non la azzera e i
  // banner attivi arrivano anche da sloggato.
  await conTetto(sincronizzaCoda(), 4000);
  // Avviso logout con pendenti (audit21 punto 10): uscire cancella
  // coda e quarantena dal telefono. Se restano modifiche non
  // sincronizzate si chiede conferma esplicita; annullando si
  // resta dentro e la sincronizzazione riprende da sola.
  const pendenti = pendentiOffline();
  const inQuarantena = quarantenaOffline();
  if ((pendenti > 0 || inQuarantena > 0) && typeof window !== 'undefined') {
    const parti = [];
    if (pendenti > 0) parti.push(`${pendenti} ${pendenti === 1 ? 'modifica non ancora sincronizzata' : 'modifiche non ancora sincronizzate'}`);
    if (inQuarantena > 0) parti.push(`${inQuarantena} ${inQuarantena === 1 ? 'modifica messa da parte perché rifiutata dal server' : 'modifiche messe da parte perché rifiutate dal server'}`);
    const conferma = window.confirm(
      `Attenzione: sul telefono ci sono ${parti.join(' e ')}.\n\nUscendo verranno cancellate da questo telefono e non potranno più sincronizzarsi.\n\nVuoi uscire lo stesso?`,
    );
    if (!conferma) {
      riprendiSincronizzazioneCoda();
      return false;
    }
  }
  // Ferma la coda offline: da qui non riscrive più cache/coda mentre
  // la pulizia personale e signOut sono in corso.
  sospendiSincronizzazioneCoda();
  // Aspetta le richieste autenticate già in coda (es. salvataggio
  // campanella) e blocca quelle nuove: signOut non deve revocare la
  // sessione a metà salvataggio. La preferenza notifiche resta.
  await preparaLogoutSessioneApi();
  await cancellaCachePersonale();
  // Logout solo di questo dispositivo: la sessione locale viene
  // rimossa subito, anche offline, senza toccare gli altri dispositivi.
  try { await supabase.auth.signOut({ scope: 'local' }); } catch { /* rete assente */ }
  window.location.replace('/login');
  return true;
}
