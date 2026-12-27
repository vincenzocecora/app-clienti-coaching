-- Invio messaggio dal profilo coach dopo notifiche da zero.
-- Eseguire in Supabase > SQL Editor PRIMA del deploy. Idempotente.
--
-- La migrazione da-zero ha creato notifiche_dispositivi con la sola
-- policy "propri cliente approvato": il client coach autenticato
-- non poteva leggere i dispositivi del cliente. L'invio push
-- dipendeva quindi solo dal client admin (service_role): se i suoi
-- GRANT mancano, lettura dispositivi fallita e banner mai partito,
-- pur con messaggio salvato in chat. Qui: policy coach di
-- lettura/aggiornamento dispositivi (come la vecchia
-- push_subscriptions "proprie o coach legge") e GRANT ribaditi su
-- messaggi e notifiche_dispositivi per authenticated/service_role.

alter table public.notifiche_dispositivi enable row level security;

drop policy if exists "dispositivi coach legge aggiorna" on public.notifiche_dispositivi;
create policy "dispositivi coach legge aggiorna" on public.notifiche_dispositivi
  for select using (public.is_coach());

drop policy if exists "dispositivi coach aggiorna esito" on public.notifiche_dispositivi;
create policy "dispositivi coach aggiorna esito" on public.notifiche_dispositivi
  for update using (public.is_coach()) with check (public.is_coach());

grant select, insert, update, delete on public.notifiche_dispositivi to authenticated;
grant select, insert, update, delete on public.notifiche_dispositivi to service_role;
grant select, insert, update, delete on public.messaggi to authenticated;
grant select, insert, update, delete on public.messaggi to service_role;

grant execute on function public.is_coach() to authenticated, service_role;
