-- Notifica coach per nuovo cliente in attesa di approvazione.
-- Eseguire in Supabase > SQL Editor PRIMA del deploy. Idempotente.
--
-- Modulo separato e rimovibile: crea solo il log dedicato
-- notifiche_nuovo_cliente_log, usato dalla rotta
-- /api/registrazione/notifica-nuovo-cliente per claim
-- anti-duplicati ed esito banner. Non modifica campanella
-- (notifiche_dispositivi), chat, peso, feedback macro o
-- promemoria check; la consegna usa i dispositivi coach già
-- attivi con la campanella esistente.
--
-- Rimozione completa del modulo:
--   drop table if exists public.notifiche_nuovo_cliente_log;
-- e togliere rotta/lib/client/test/docs dal codice, più import e
-- chiamata in app/registrati/page.js.

create table if not exists public.notifiche_nuovo_cliente_log (
  id uuid primary key default gen_random_uuid(),
  cliente_id uuid not null unique references public.profiles(id) on delete cascade,
  chiave text not null unique check (char_length(chiave) between 1 and 300),
  tentativi integer not null default 0 check (tentativi >= 0),
  push_esito jsonb,
  push_inviata_at timestamptz,
  completata_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index if not exists notifiche_nuovo_cliente_log_incomplete_idx
  on public.notifiche_nuovo_cliente_log (updated_at)
  where completata_at is null;

alter table public.notifiche_nuovo_cliente_log enable row level security;

-- Solo la rotta server (service_role) legge/scrive il log:
-- nessuna policy authenticated/anon.
revoke all on public.notifiche_nuovo_cliente_log from public, anon, authenticated;
grant select, insert, update, delete on public.notifiche_nuovo_cliente_log to service_role;

-- La rotta legge gli account coach approvati e consegna ai loro
-- dispositivi attivi aggiornandone l'esito: ribadire i GRANT
-- service_role (bypassa RLS, non i GRANT di tabella).
grant select on public.profiles to service_role;
grant select, update on public.notifiche_dispositivi to service_role;
