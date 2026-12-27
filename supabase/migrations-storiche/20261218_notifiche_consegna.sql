-- Banner push non arrivano con campanella attiva: pulizia righe
-- preferenza vecchie sullo stesso endpoint.
-- Eseguire in Supabase > SQL Editor. Idempotente.
--
-- Causa: preferenze_notifiche puo contenere piu righe per lo stesso
-- cliente+endpoint (allineamento iniziale dalla migrazione
-- preferenze con dispositivo 'endpoint:<md5>', id dispositivo
-- precedente, copia Home riaggiunta). Se una vecchia riga dice
-- attive=false e la riattivazione successiva ha salvato attive=true
-- con un altro dispositivo_id, il vecchio filtro di invio scartava
-- la subscription attiva e nessun banner partiva (messaggi coach e
-- messaggi coach), con la campanella correttamente attiva.
-- Il codice ora usa la riga piu recente per endpoint e allinea le
-- righe dello stesso endpoint a ogni salvataggio; questa migrazione
-- elimina comunque le righe superate, tenendo solo la piu recente
-- per cliente+endpoint.

delete from public.preferenze_notifiche vecchia
using public.preferenze_notifiche recente
where vecchia.cliente_id = recente.cliente_id
  and vecchia.endpoint is not null
  and vecchia.endpoint = recente.endpoint
  and (recente.updated_at, recente.dispositivo_id)
      > (vecchia.updated_at, vecchia.dispositivo_id);
