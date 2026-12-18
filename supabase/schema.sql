-- App Clienti Coaching — schema Supabase (progetto app-clienti-coaching, regione eu-central-1)
-- Eseguire in Supabase > SQL Editor. Le tabelle esistono già: lo script usa
-- IF NOT EXISTS e attiva la Row Level Security con le politiche di isolamento.
-- Un cliente vede SOLO le proprie schede e i propri check, anche indovinando un ID.

create table if not exists public.profiles (
  id uuid primary key,
  email text unique not null,
  nome text,
  ruolo text check (ruolo in ('coach','cliente')) default 'cliente',
  stato text check (stato in ('pending','approved','disabled')) default 'pending',
  richiedi_notifiche boolean not null default true,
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
  created_at timestamptz default now()
);

-- Funzione per sapere se l'utente corrente è il coach (security definer per
-- evitare ricorsione nelle policy).
create or replace function public.is_coach()
returns boolean
language sql
security definer
stable
as $$
  select exists (
    select 1 from public.profiles
    where id = auth.uid() and ruolo = 'coach'
  );
$$;

alter table public.profiles enable row level security;
alter table public.schede enable row level security;
alter table public.checks enable row level security;

-- profiles
drop policy if exists "profilo proprio" on public.profiles;
create policy "profilo proprio" on public.profiles
  for select using (id = auth.uid() or public.is_coach());

drop policy if exists "creazione profilo proprio" on public.profiles;
create policy "creazione profilo proprio" on public.profiles
  for insert with check (id = auth.uid());

drop policy if exists "coach aggiorna profili" on public.profiles;
create policy "coach aggiorna profili" on public.profiles
  for update using (public.is_coach());

-- schede
drop policy if exists "cliente legge proprie schede" on public.schede;
create policy "cliente legge proprie schede" on public.schede
  for select using (cliente_id = auth.uid() or public.is_coach());

drop policy if exists "coach gestisce schede" on public.schede;
create policy "coach gestisce schede" on public.schede
  for all using (public.is_coach()) with check (public.is_coach());

-- Il cliente può aggiornare SOLO le proprie schede (per segnare i Kg del
-- programma): using e with check sono uguali, cliente_id = auth.uid().
drop policy if exists "cliente aggiorna kg proprie schede" on public.schede;
create policy "cliente aggiorna kg proprie schede" on public.schede
  for update using (cliente_id = auth.uid()) with check (cliente_id = auth.uid());

-- checks
drop policy if exists "cliente legge propri check" on public.checks;
create policy "cliente legge propri check" on public.checks
  for select using (cliente_id = auth.uid() or public.is_coach());

drop policy if exists "cliente invia propri check" on public.checks;
create policy "cliente invia propri check" on public.checks
  for insert with check (cliente_id = auth.uid());

drop policy if exists "coach segna check letti" on public.checks;
create policy "coach segna check letti" on public.checks
  for update using (public.is_coach());

-- messaggi (chat coach-cliente: feedback e domande come conversazione)
create table if not exists public.messaggi (
  id uuid primary key default gen_random_uuid(),
  cliente_id uuid not null references public.profiles(id) on delete cascade,
  autore text not null check (autore in ('cliente', 'coach')),
  testo text not null,
  letto boolean not null default false,
  created_at timestamptz not null default now()
);
alter table public.messaggi enable row level security;

drop policy if exists "cliente legge propri messaggi" on public.messaggi;
create policy "cliente legge propri messaggi" on public.messaggi
  for select using (cliente_id = auth.uid() or public.is_coach());

drop policy if exists "cliente invia propri messaggi" on public.messaggi;
create policy "cliente invia propri messaggi" on public.messaggi
  for insert with check (cliente_id = auth.uid() and autore = 'cliente');

drop policy if exists "coach gestisce messaggi" on public.messaggi;
create policy "coach gestisce messaggi" on public.messaggi
  for all using (public.is_coach()) with check (public.is_coach());

-- BOOTSTRAP COACH (eseguire dopo la prima registrazione del coach, con il suo UUID):
--   update public.profiles set ruolo = 'coach', stato = 'approved' where email = 'vcecora@gmail.com';
-- Il coach va creato registrandosi dall'app come un normale utente, poi promosso con questa riga.

-- Promemoria check + push/banner: vedi
-- supabase/migrations/20261218_promemoria_push.sql (messaggi.tipo,
-- messaggi.chiave_promemoria, push_subscriptions, promemoria_check,
-- policy e GRANT authenticated).
-- Riquadro SI/NO notifiche UNA SOLA VOLTA al primo accesso assoluto e
-- una sola volta dopo riattivazione da disattivato: vedi
-- supabase/migrations/20261218_richiesta_notifiche.sql e
-- supabase/migrations/20261218_richiesta_notifiche_una_volta.sql
-- (profiles.richiedi_notifiche consumato atomicamente prima della
-- comparsa + trigger su stato disabled -> approved).
-- GRANT service_role + RPC consuma_richiesta_notifiche: vedi
-- supabase/migrations/20261218_notifiche_grant_service_role.sql
-- (service_role bypassa la RLS ma non i GRANT di tabella).
-- Impostazione notifiche persistente account+dispositivo: vedi
-- supabase/migrations/20261218_preferenza_notifiche_persistente.sql
-- (preferenze_notifiche: scelta attive/disattivate sul server per
-- cliente+dispositivo, policy RLS e GRANT authenticated/service_role;
-- logout/rientro non azzerano la scelta e il pop-up non ricompare).
-- Consegna push zero con campanella attiva: vedi
-- supabase/migrations/20261218_notifiche_consegna.sql e
-- supabase/migrations/20261218_notifiche_consegna_zero.sql
-- (riallineamento policy/GRANT push_subscriptions e
-- preferenze_notifiche, indice endpoint; il codice unisce coach+admin,
-- valida la coppia VAPID e gestisce la rotazione subscription).
