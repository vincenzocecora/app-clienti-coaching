-- Notifica cliente per nota generale del coach: percorso separato.
-- Eseguire in Supabase > SQL Editor PRIMA del deploy. Idempotente.
--
-- Crea solo il log dedicato notifica_nota_coach_log, usato dalla
-- rotta /api/coach/notifica-nota-coach per claim anti-duplicati ed
-- esito banner. Non modifica campanella (notifiche_dispositivi),
-- chat, tasto Invia, promemoria check/peso, peso, feedback macro
-- o notifiche coach; la consegna usa i dispositivi cliente gia
-- attivi con la campanella esistente.
--
-- Rimozione completa del modulo:
--   drop table if exists public.notifica_nota_coach_log;
-- e togliere rotta/lib/client/test/docs dal codice, piu callback
-- editor e id/data sulle nuove note coach.

create table if not exists public.notifica_nota_coach_log (
  id uuid primary key default gen_random_uuid(),
  nota_id uuid not null unique,
  coach_id uuid not null references public.profiles(id) on delete cascade,
  cliente_id uuid not null references public.profiles(id) on delete cascade,
  scheda_id uuid not null references public.schede(id) on delete cascade,
  programma_nome text not null default '',
  tentativi integer not null default 0 check (tentativi >= 0),
  push_esito jsonb,
  push_inviata_at timestamptz,
  completata_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index if not exists notifica_nota_coach_incomplete_idx
  on public.notifica_nota_coach_log (updated_at)
  where completata_at is null;

alter table public.notifica_nota_coach_log enable row level security;

-- Solo la rotta server (service_role) legge/scrive il log:
-- nessuna policy authenticated/anon.
revoke all on public.notifica_nota_coach_log from public, anon, authenticated;
grant select, insert, update, delete on public.notifica_nota_coach_log to service_role;

-- La rotta verifica coach/cliente/scheda/nota e consegna ai
-- dispositivi attivi aggiornandone l'esito. Ribadire i GRANT
-- service_role: bypassa RLS, non i GRANT di tabella.
grant select on public.profiles to service_role;
grant select on public.schede to service_role;
grant select, update on public.notifiche_dispositivi to service_role;
