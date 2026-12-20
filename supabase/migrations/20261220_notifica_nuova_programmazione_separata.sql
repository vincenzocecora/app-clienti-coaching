-- Tasto Invia nell'editor coach: percorso separato e rimovibile.
-- Eseguire in Supabase > SQL Editor PRIMA del deploy. Idempotente.
--
-- Crea solo il log dedicato notifica_nuova_programmazione_log,
-- usato dalla rotta /api/coach/invia-programmazione per claim
-- anti-duplicati, collegamento al messaggio chat ed esito banner.
-- Non modifica campanella (notifiche_dispositivi), chat normale,
-- promemoria check, promemoria peso, peso, feedback macro o
-- notifiche coach; la consegna usa i dispositivi cliente gia
-- attivi con la campanella esistente.
--
-- Rimozione completa del modulo:
--   drop table if exists public.notifica_nuova_programmazione_log;
-- e togliere rotta/lib/test/docs dal codice, piu tasto/pop-up
-- nell'editor e rendering speciale del messaggio esatto.

create table if not exists public.notifica_nuova_programmazione_log (
  id uuid primary key default gen_random_uuid(),
  chiave uuid not null unique,
  coach_id uuid not null references public.profiles(id) on delete cascade,
  cliente_id uuid not null references public.profiles(id) on delete cascade,
  scheda_id uuid not null references public.schede(id) on delete cascade,
  messaggio_id uuid references public.messaggi(id) on delete set null,
  tentativi integer not null default 0 check (tentativi >= 0),
  push_esito jsonb,
  push_inviata_at timestamptz,
  completata_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index if not exists notifica_nuova_programmazione_incomplete_idx
  on public.notifica_nuova_programmazione_log (updated_at)
  where completata_at is null;

alter table public.notifica_nuova_programmazione_log enable row level security;

-- Solo la rotta server (service_role) legge/scrive il log:
-- nessuna policy authenticated/anon.
revoke all on public.notifica_nuova_programmazione_log from public, anon, authenticated;
grant select, insert, update, delete on public.notifica_nuova_programmazione_log to service_role;

-- La rotta verifica coach/cliente/scheda, scrive il messaggio chat
-- dedicato e consegna ai dispositivi attivi aggiornandone l'esito.
-- Ribadire i GRANT service_role: bypassa RLS, non i GRANT tabella.
grant select on public.profiles to service_role;
grant select on public.schede to service_role;
grant select, insert, update on public.messaggi to service_role;
grant select, update on public.notifiche_dispositivi to service_role;
