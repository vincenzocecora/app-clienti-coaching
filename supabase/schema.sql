-- App Clienti Coaching — schema base Supabase.
-- Dopo questo file eseguire SEMPRE, in ordine, le migrazioni in
-- supabase/migrations/ e per ultima
-- 20261218_notifiche_controllo_360.sql e per ultimissima
-- 20261218_notifiche_da_zero.sql (tabella unica notifiche_dispositivi,
-- pulizia vecchie subscription/preferenze, promemoria eliminato). Questo file da solo non è lo stato
-- finale di sicurezza e non va usato per ripristinare vecchie policy.

create table if not exists public.profiles (
  id uuid primary key,
  email text unique not null,
  nome text,
  ruolo text check (ruolo in ('coach','cliente')) default 'cliente',
  stato text default 'pending',
  richiedi_notifiche boolean not null default true,
  ultimo_accesso timestamptz,
  programmazione_da_sviluppare boolean not null default false,
  notifiche_richiesta_token uuid,
  notifiche_richiesta_scadenza timestamptz,
  created_at timestamptz default now()
);

create table if not exists public.schede (
  id uuid primary key default gen_random_uuid(),
  cliente_id uuid references public.profiles(id) on delete cascade,
  dati jsonb not null default '{}'::jsonb,
  created_at timestamptz default now(),
  updated_at timestamptz default now()
);

create table if not exists public.checks (
  id uuid primary key default gen_random_uuid(),
  cliente_id uuid references public.profiles(id) on delete cascade,
  peso numeric,
  note text,
  letto boolean default false,
  risposta text,
  risposta_at timestamptz,
  created_at timestamptz default now()
);

create table if not exists public.messaggi (
  id uuid primary key default gen_random_uuid(),
  cliente_id uuid not null references public.profiles(id) on delete cascade,
  autore text not null check (autore in ('cliente', 'coach')),
  testo text not null,
  letto boolean not null default false,
  chiave_idempotenza text,
  push_esito jsonb,
  push_completata_at timestamptz,
  created_at timestamptz not null default now()
);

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
  check (
    (endpoint is null and p256dh is null and auth is null)
    or (attive = true and endpoint is not null and p256dh is not null and auth is not null)
  )
);

alter table public.profiles enable row level security;
alter table public.schede enable row level security;
alter table public.checks enable row level security;
alter table public.messaggi enable row level security;
alter table public.notifiche_dispositivi enable row level security;

-- BOOTSTRAP COACH (dopo la prima registrazione, da SQL Editor):
--   update public.profiles set ruolo = 'coach', stato = 'approved'
--   where email = 'vcecora@gmail.com';
-- La registrazione dall'app crea sempre cliente pending: nessuna
-- auto-promozione è possibile dal client.

-- Dispositivi notifiche: cliente proprio + coach legge/aggiorna
-- esito push (migrazione 20261218_messaggio_coach_push.sql).
drop policy if exists "dispositivi propri cliente approvato" on public.notifiche_dispositivi;
create policy "dispositivi propri cliente approvato" on public.notifiche_dispositivi
  for all using (
    cliente_id = auth.uid() and public.is_cliente_approvato(cliente_id)
  )
  with check (
    cliente_id = auth.uid() and public.is_cliente_approvato(cliente_id)
  );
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
