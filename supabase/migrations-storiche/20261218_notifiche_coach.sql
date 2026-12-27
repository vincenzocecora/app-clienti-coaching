-- Notifiche profilo coach (2026-12-18).
-- Eseguire in Supabase > SQL Editor PRIMA del deploy. Idempotente.
--
-- Il coach attiva la stessa campanella del cliente dal pannello:
-- stessa tabella notifiche_dispositivi (cliente_id = id account),
-- stessa scelta persistente account+dispositivo. Riceve banner per
-- messaggi chat, pesi e feedback macro dei clienti approvati.
-- Cliente e promemoria check separato non vengono toccati.
--
-- Senza questa migrazione il coach non potrebbe ricevere nulla:
-- la guardia ammetteva solo clienti approvati, il trigger profilo
-- spegneva le subscription di chi non è cliente e la rotazione
-- subscription da service worker rifiutava il coach.

-- 1) Trigger profilo: spegni solo account non approvati o ruoli
--    diversi da cliente/coach. Coach approvato conserva la scelta.
create or replace function public.spegni_subscription_non_approvato()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  if new.stato <> 'approved' or new.ruolo not in ('cliente', 'coach') then
    if to_regclass('public.notifiche_dispositivi') is not null then
      update public.notifiche_dispositivi
      set attive = false, endpoint = null, p256dh = null, auth = null,
          updated_at = now()
      where cliente_id = new.id and (attive = true or endpoint is not null);
    end if;
  end if;
  return new;
end;
$$;

-- 2) Guardia dispositivi: endpoint/chiavi validi sempre; scrittura
--    consentita a server, coach (propri dispositivi ed esito push
--    sui dispositivi clienti) e cliente approvato per se stesso.
create or replace function public.guardia_notifiche_dispositivo()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  if new.endpoint is not null then
    if not public.endpoint_push_valido_sql(new.endpoint)
       or char_length(coalesce(new.p256dh, '')) not between 80 and 120
       or char_length(coalesce(new.auth, '')) not between 20 and 100 then
      raise exception 'Subscription push non valida';
    end if;
  end if;
  if char_length(coalesce(new.user_agent, '')) > 300 then
    raise exception 'User agent non valido';
  end if;
  if current_user in ('service_role', 'postgres', 'supabase_admin') or auth.uid() is null then
    return new;
  end if;
  if public.is_coach() then
    return new;
  end if;
  if auth.uid() <> new.cliente_id or not public.is_cliente_approvato(new.cliente_id) then
    raise exception 'Dispositivo notifiche non consentito';
  end if;
  return new;
end;
$$;

revoke all on function public.guardia_notifiche_dispositivo() from public, anon, authenticated;
revoke all on function public.spegni_subscription_non_approvato() from public, anon, authenticated;

-- 3) Policy: il coach gestisce i propri dispositivi come il cliente
--    i suoi. Restano le policy coach legge/aggiorna esito già
--    presenti (migrazione messaggio coach push).
alter table public.notifiche_dispositivi enable row level security;

drop policy if exists "dispositivi propri coach" on public.notifiche_dispositivi;
create policy "dispositivi propri coach" on public.notifiche_dispositivi
  for all using (
    cliente_id = auth.uid() and public.is_coach()
  )
  with check (
    cliente_id = auth.uid() and public.is_coach()
  );

-- 4) Log anti-duplicati eventi cliente -> coach. Solo service_role
--    (rotta /api/cliente/notifica-coach): RLS attiva, nessuna policy
--    per authenticated/anon, GRANT espliciti solo service_role.
create table if not exists public.notifiche_coach_log (
  id uuid primary key default gen_random_uuid(),
  chiave text not null unique check (char_length(chiave) between 1 and 300),
  cliente_id uuid not null references public.profiles(id) on delete cascade,
  tipo text not null check (tipo in ('messaggio', 'peso', 'feedback-macro')),
  riferimento text not null check (char_length(riferimento) between 1 and 200),
  tentativi integer not null default 0 check (tentativi >= 0),
  push_esito jsonb,
  push_inviata_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index if not exists notifiche_coach_log_cliente_idx
  on public.notifiche_coach_log (cliente_id, created_at desc);

alter table public.notifiche_coach_log enable row level security;
revoke all on public.notifiche_coach_log from public, anon, authenticated;
grant select, insert, update, delete on public.notifiche_coach_log to service_role;

-- 5) GRANT ribaditi sulle tabelle usate dalle rotte nuove.
grant select, insert, update, delete on public.notifiche_dispositivi to authenticated;
grant select, insert, update, delete on public.notifiche_dispositivi to service_role;
grant select on public.profiles to service_role;
grant select on public.messaggi to service_role;
grant select on public.checks to service_role;
grant select on public.schede to service_role;
grant execute on function public.is_coach() to authenticated, service_role;
grant execute on function public.is_cliente_approvato(uuid) to authenticated, service_role;
