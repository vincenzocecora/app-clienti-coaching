-- Notifica coach 20 minuti: rifatta per app chiusa e sloggato
-- (2026-12-19). Eseguire in Supabase > SQL Editor PRIMA del deploy.
-- Idempotente e solo del modulo separato.
--
-- Problema: la subscription coach viveva solo in
-- notifiche_dispositivi, dove un unico endpoint per telefono
-- viene riassegnato all'ultimo account sincronizzato sullo stesso
-- dispositivo. Logout + altro account (o verifica cliente) poteva
-- cancellare la riga coach: cron attivo, candidati presenti, ma
-- nessuna subscription coach a cui inviare ad app chiusa.
--
-- Soluzione: tabella dispositivi dedicata al modulo. La rotta
-- campanella coach vi specchia scelta/subscription a ogni
-- attivazione/scelta; il cron legge solo questa tabella.
-- Logout, app chiusa e cambio account non la toccano.
-- Campanella, chat, promemoria check cliente e promemoria peso
-- continuano a usare notifiche_dispositivi, intatti.

create table if not exists public.notifica_coach_check_20_dispositivi (
  coach_id uuid not null references public.profiles(id) on delete cascade,
  dispositivo_id text not null
    check (char_length(dispositivo_id) between 8 and 100),
  attive boolean not null default false,
  endpoint text unique,
  p256dh text,
  auth text,
  user_agent text,
  ultimo_errore text,
  ultimo_invio_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  primary key (coach_id, dispositivo_id),
  check (
    (attive and endpoint is not null and p256dh is not null and auth is not null)
    or (endpoint is null and p256dh is null and auth is null)
    or (attive and endpoint is null)
  )
);

create index if not exists notifica_coach_check_20_dispositivi_attivi_idx
  on public.notifica_coach_check_20_dispositivi (coach_id)
  where attive and endpoint is not null;

alter table public.notifica_coach_check_20_dispositivi
  enable row level security;
revoke all on public.notifica_coach_check_20_dispositivi
  from public, anon, authenticated;
grant select, insert, update, delete
  on public.notifica_coach_check_20_dispositivi to service_role;

-- Backfill immediato: copia le righe coach attuali dalla tabella
-- condivisa, così la notifica funziona ad app chiusa/sloggato
-- senza dover riaprire il pannello e riattivare la campanella.
-- Solo coach approvati; endpoint già specchiato non viene
-- duplicato (unique endpoint + on conflict do nothing sul PK,
-- e il filtro NOT EXISTS copre l'endpoint di un altro device).
insert into public.notifica_coach_check_20_dispositivi (
  coach_id, dispositivo_id, attive, endpoint, p256dh, auth,
  user_agent, ultimo_errore, ultimo_invio_at, created_at, updated_at
)
select
  d.cliente_id, d.dispositivo_id, d.attive, d.endpoint, d.p256dh,
  d.auth, d.user_agent, d.ultimo_errore, d.ultimo_invio_at,
  d.created_at, d.updated_at
from public.notifiche_dispositivi d
join public.profiles p
  on p.id = d.cliente_id
  and p.ruolo = 'coach'
  and p.stato = 'approved'
where not exists (
  select 1
  from public.notifica_coach_check_20_dispositivi x
  where x.endpoint is not null
    and x.endpoint = d.endpoint
)
on conflict (coach_id, dispositivo_id) do update set
  attive = excluded.attive,
  endpoint = excluded.endpoint,
  p256dh = excluded.p256dh,
  auth = excluded.auth,
  user_agent = excluded.user_agent,
  ultimo_errore = excluded.ultimo_errore,
  ultimo_invio_at = excluded.ultimo_invio_at,
  updated_at = excluded.updated_at;

-- GRANT ribaditi per l'intera corsa cron server-only.
grant select, insert, update, delete
  on public.notifica_coach_check_20_log to service_role;
grant select on public.profiles to service_role;
grant select on public.schede to service_role;
grant select on public.appuntamenti_calendario_coach to service_role;
grant execute on function public.notifica_coach_check_20_candidati(date, date)
  to service_role;
