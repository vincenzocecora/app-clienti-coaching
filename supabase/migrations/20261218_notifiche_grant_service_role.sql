-- Campanella sbarrata / "Verifica account non riuscita." / "notifiche
-- disattivate": GRANT di tabella mancanti per service_role.
-- Eseguire in Supabase > SQL Editor. Idempotente.
--
-- Diagnosi: il token del cliente è valido e il profilo si legge dal
-- browser (home cliente), ma la rotta /api/cliente/notifiche leggeva
-- il profilo e salvava la subscription con il client admin (secret
-- key, ruolo service_role). service_role bypassa la RLS ma NON i
-- GRANT di tabella: con le nuove regole Supabase le tabelle create
-- in public non ricevono più GRANT automatici per anon /
-- authenticated / service_role. La migrazione promemoria/push aveva
-- concesso i GRANT solo ad authenticated su push_subscriptions e
-- promemoria_check, e profiles non aveva GRANT service_role: la
-- lettura admin del profilo falliva (permission denied) e la rotta
-- rispondeva 500 "Verifica account non riuscita.", quindi niente
-- subscription salvata e campanella sempre sbarrata.
--
-- Il codice ora usa prima il client dell'utente autenticato
-- (policy + GRANT authenticated) e l'admin solo come ripiego;
-- questa migrazione concede anche i GRANT service_role che servono
-- alle rotte server e al cron promemoria, più una RPC atomica per
-- consumare il flag del riquadro SI/NO senza dipendere dai GRANT.

-- 1) GRANT service_role (secret key, solo server): tabelle usate da
--    rotte API e cron. RLS resta attiva; service_role la bypassa,
--    ma senza questi GRANT ogni query admin viene rifiutata.
grant select, update, delete on public.profiles to service_role;
grant select, insert, update, delete on public.push_subscriptions to service_role;
grant select, insert, update, delete on public.promemoria_check to service_role;
grant select, insert, update, delete on public.messaggi to service_role;
grant select, delete on public.schede to service_role;
grant select, delete on public.checks to service_role;

-- 2) GRANT authenticated ribaditi sulle tabelle core (le policy RLS
--    decidono le righe; senza GRANT anche authenticated riceve
--    "permission denied", lezione messaggi 2026-12-11).
grant select, insert, update on public.profiles to authenticated;
grant select, insert, update, delete on public.schede to authenticated;
grant select, insert, update, delete on public.checks to authenticated;
grant select, insert, update, delete on public.messaggi to authenticated;
grant select, insert, update, delete on public.push_subscriptions to authenticated;

-- 3) Consumo atomico del riquadro "Attivare le notifiche? SI/NO":
--    azzera profiles.richiedi_notifiche solo se è ancora true per il
--    cliente approvato autenticato e restituisce true solo a chi lo
--    consuma (primo accesso assoluto o primo dopo riattivazione).
--    Refresh/accessi successivi ricevono false: una volta e basta.
create or replace function public.consuma_richiesta_notifiche()
returns boolean
language plpgsql
security definer
set search_path = public
as $$
declare
  consumata boolean;
begin
  update public.profiles
  set richiedi_notifiche = false
  where id = auth.uid()
    and ruolo = 'cliente'
    and stato = 'approved'
    and richiedi_notifiche = true
  returning true into consumata;
  return coalesce(consumata, false);
end;
$$;

revoke all on function public.consuma_richiesta_notifiche() from public;
grant execute on function public.consuma_richiesta_notifiche() to authenticated;
