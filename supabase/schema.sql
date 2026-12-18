-- App Clienti Coaching — schema base Supabase.
-- Dopo questo file eseguire SEMPRE, in ordine, le migrazioni in
-- supabase/migrations/ e per ultima
-- 20261218_notifiche_controllo_360.sql: è quella che installa policy
-- RLS, trigger di guardia, GRANT, RPC notifiche e pulizia completa
-- del promemoria automatico. Questo file da solo non è lo stato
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

create table if not exists public.push_subscriptions (
  id uuid primary key default gen_random_uuid(),
  cliente_id uuid not null references public.profiles(id) on delete cascade,
  endpoint text not null unique,
  p256dh text not null,
  auth text not null,
  user_agent text,
  attiva boolean not null default true,
  ultimo_errore text,
  ultimo_invio_at timestamptz,
  ultimo_visto_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table if not exists public.preferenze_notifiche (
  cliente_id uuid not null references public.profiles(id) on delete cascade,
  dispositivo_id text not null check (char_length(dispositivo_id) between 8 and 100),
  attive boolean not null,
  endpoint text,
  user_agent text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  primary key (cliente_id, dispositivo_id)
);

alter table public.profiles enable row level security;
alter table public.schede enable row level security;
alter table public.checks enable row level security;
alter table public.messaggi enable row level security;
alter table public.push_subscriptions enable row level security;
alter table public.preferenze_notifiche enable row level security;

-- BOOTSTRAP COACH (dopo la prima registrazione, da SQL Editor):
--   update public.profiles set ruolo = 'coach', stato = 'approved'
--   where email = 'vcecora@gmail.com';
-- La registrazione dall'app crea sempre cliente pending: nessuna
-- auto-promozione è possibile dal client.
