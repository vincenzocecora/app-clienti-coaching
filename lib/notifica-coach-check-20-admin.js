// Client Supabase dedicato alla notifica coach 20 minuti prima
// del check (modulo separato e cancellabile).
//
// Next.js 14 mette in Data Cache le risposte fetch GET se non
// viene detto il contrario: le letture Supabase del cron (righe
// manuali del calendario, profili, log e dispositivi dedicati)
// rischiavano quindi di riusare la prima risposta salvata e di
// non vedere un appuntamento appena inserito con la stessa query.
// Qui ogni richiesta del modulo forza cache: 'no-store', senza
// toccare il client admin condiviso delle altre notifiche.

import { createClient } from '@supabase/supabase-js';

export function fetchSenzaCacheNotificaCoachCheck20(fetchImpl = globalThis.fetch) {
  if (typeof fetchImpl !== 'function') {
    throw new TypeError('Fetch non disponibile per la notifica coach check 20.');
  }
  return (input, init = {}) => fetchImpl(input, {
    ...init,
    cache: 'no-store',
  });
}

export function clientAdminNotificaCoachCheck20(config, fetchImpl) {
  if (!config?.url || !config?.serviceKey) return null;
  return createClient(config.url, config.serviceKey, {
    auth: { autoRefreshToken: false, persistSession: false },
    global: { fetch: fetchSenzaCacheNotificaCoachCheck20(fetchImpl) },
  });
}
