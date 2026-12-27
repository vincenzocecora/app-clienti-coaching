-- Notifiche ricostruite da zero (2026-12-18).
-- Eseguire in Supabase > SQL Editor PRIMA del deploy. Idempotente.
--
-- Pulizia totale del vecchio sistema: via push_subscriptions e
-- preferenze_notifiche con tutte le vecchie subscription/scelte.
-- Una sola tabella nuova, notifiche_dispositivi: scelta
-- account+dispositivo ed endpoint insieme. Alla prima apertura dopo
-- il deploy la campanella migra la scelta ricordata sul telefono e
-- crea una subscription fresca con la chiave pubblica del server.
-- Il promemoria automatico resta eliminato: qui non viene ricreato
-- nulla di promemoria/cron.

-- Il trigger profilo che spegneva le vecchie subscription va
-- sostituito prima di buttare le tabelle (referenziava
-- push_subscriptions).
create or replace function public.spegni_subscription_non_approvato()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  if new.ruolo <> 'cliente' or new.stato <> 'approved' then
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

drop table if exists public.push_subscriptions cascade;
drop table if exists public.preferenze_notifiche cascade;
drop function if exists public.guardia_push_subscription();
drop function if exists public.guardia_preferenza_notifiche();

create table if not exists public.notifiche_dispositivi (
  cliente_id uuid not null references public.profiles(id) on delete cascade,
  dispositivo_id text not null check (char_length(dispositivo_id) between 8 and 100),
  attive boolean not null default false,
  endpoint text unique,
  p256dh text,
  auth text,
  user_agent text,
  ultimo_errore text,
  ultimo_invio_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  primary key (cliente_id, dispositivo_id),
  -- Invariante: endpoint presente solo con chiavi complete e solo
  -- se la scelta è attiva. Disattivare cancella l'endpoint: nessun
  -- banner possibile da una riga disattivata.
  check (
    (endpoint is null and p256dh is null and auth is null)
    or (attive = true and endpoint is not null and p256dh is not null and auth is not null)
  )
);

create index if not exists notifiche_dispositivi_attivi_idx
  on public.notifiche_dispositivi (cliente_id)
  where attive = true and endpoint is not null;

-- Guardia: solo cliente approvato per se stesso (admin/server
-- liberi), endpoint solo dei push service reali, chiavi lunghezze
-- esatte. Stessa allowlist di lib/push-endpoint.js.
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
  if auth.uid() <> new.cliente_id or not public.is_cliente_approvato(new.cliente_id) then
    raise exception 'Dispositivo notifiche non consentito';
  end if;
  return new;
end;
$$;

drop trigger if exists notifiche_dispositivi_guardia on public.notifiche_dispositivi;
create trigger notifiche_dispositivi_guardia
  before insert or update on public.notifiche_dispositivi
  for each row execute function public.guardia_notifiche_dispositivo();

revoke all on function public.guardia_notifiche_dispositivo() from public, anon, authenticated;
revoke all on function public.spegni_subscription_non_approvato() from public, anon, authenticated;

-- Trigger profilo: disattivazione/riapprovazione già gestiti da
-- controllo-360; ribaditi qui perché puntano alla tabella nuova.
drop trigger if exists profiles_z2_spegni_subscription on public.profiles;
create trigger profiles_z2_spegni_subscription
  after update of stato, ruolo on public.profiles
  for each row execute function public.spegni_subscription_non_approvato();

-- RLS + GRANT espliciti (authenticated e service_role: il service
-- role bypassa la RLS ma non i GRANT).
alter table public.notifiche_dispositivi enable row level security;

drop policy if exists "dispositivi propri cliente approvato" on public.notifiche_dispositivi;
create policy "dispositivi propri cliente approvato" on public.notifiche_dispositivi
  for all using (
    cliente_id = auth.uid() and public.is_cliente_approvato(cliente_id)
  )
  with check (
    cliente_id = auth.uid() and public.is_cliente_approvato(cliente_id)
  );

revoke all on public.notifiche_dispositivi from anon;
grant select, insert, update, delete on public.notifiche_dispositivi to authenticated;
grant select, insert, update, delete on public.notifiche_dispositivi to service_role;
