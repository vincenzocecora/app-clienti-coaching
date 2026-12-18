-- Campanella attiva ma consegna push zero (app aperta, background,
-- chiusa, logout): riallineamento tabelle notifiche.
-- Eseguire in Supabase > SQL Editor PRIMA del deploy. Idempotente.
--
-- Il codice ora: unisce le subscription lette da coach+admin (un
-- vuoto da RLS non nasconde più le righe), non blocca più l'invio
-- per vecchie righe preferenza, valida la coppia VAPID, aggiorna
-- esplicitamente il service worker e gestisce la rotazione
-- subscription dal service worker (rotta notifiche-rotazione, che
-- usa il client admin: servono i GRANT service_role qui sotto).
-- Questa migrazione ribadisce policy e GRANT di entrambe le tabelle
-- nel caso una migrazione precedente non sia stata eseguita o sia
-- stata eseguita solo in parte, e aggiunge l'indice per endpoint
-- usato da rotazione e allineamenti.

alter table public.push_subscriptions enable row level security;
alter table public.preferenze_notifiche enable row level security;

drop policy if exists "cliente gestisce proprie subscription" on public.push_subscriptions;
create policy "cliente gestisce proprie subscription" on public.push_subscriptions
  for all using (cliente_id = auth.uid() or public.is_coach())
  with check (cliente_id = auth.uid() or public.is_coach());

drop policy if exists "cliente gestisce propria preferenza notifiche" on public.preferenze_notifiche;
create policy "cliente gestisce propria preferenza notifiche" on public.preferenze_notifiche
  for all using (cliente_id = auth.uid() or public.is_coach())
  with check (cliente_id = auth.uid() or public.is_coach());

-- authenticated: campanella cliente e lettura coach.
-- service_role: cron promemoria, ripiego admin e rotazione
-- subscription dal service worker (bypassa la RLS, non i GRANT).
grant select, insert, update, delete on public.push_subscriptions to authenticated;
grant select, insert, update, delete on public.push_subscriptions to service_role;
grant select, insert, update, delete on public.preferenze_notifiche to authenticated;
grant select, insert, update, delete on public.preferenze_notifiche to service_role;

create index if not exists preferenze_notifiche_endpoint_idx
  on public.preferenze_notifiche (cliente_id, endpoint)
  where endpoint is not null;
