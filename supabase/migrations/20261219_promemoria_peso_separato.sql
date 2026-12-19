-- Promemoria peso separato e cancellabile (2026-12-19).
-- Eseguire in Supabase > SQL Editor PRIMA del deploy. Idempotente.
--
-- Crea solo strutture dedicate:
-- - promemoria_peso_clienti: assegnazioni impostate dal coach dal
--   pulsante bilancia (giorno settimana 1=lunedì..7=domenica, ora
--   tra 06:00, 14:00, 20:00 Europe/Rome), una riga per
--   combinazione cliente+giorno+ora; solo il coach la legge/scrive
--   (RLS is_coach + GRANT authenticated), il cliente non la vede;
-- - promemoria_peso_log: claim anti-duplicati (unique
--   cliente+data+ora e unique chiave), testo esatto, messaggio
--   chat collegato, esito e retry banner nella stessa ora scelta;
--   solo service_role (cron) vi accede;
-- - promemoria_peso_candidati(smallint, text): clienti approvati
--   impostati per quel giorno e quell'ora.
-- Non modifica campanella (notifiche_dispositivi), chat normale,
-- schede o promemoria check. Il messaggio promemoria è un normale
-- messaggio coach con chiave_idempotenza 'promemoria-peso:...'.
-- Eliminazione cliente: assegnazioni e log cadono in cascade col
-- profilo.
--
-- Rimozione completa del modulo:
--   drop function if exists public.promemoria_peso_candidati(smallint, text);
--   drop table if exists public.promemoria_peso_log;
--   drop table if exists public.promemoria_peso_clienti;
--   -- facoltativo, solo se si vogliono cancellare anche i messaggi:
--   -- delete from public.messaggi
--   -- where chiave_idempotenza like 'promemoria-peso:%';
-- e togliere cron/rotta/lib/componente/pulsante/test/docs dal codice.

create table if not exists public.promemoria_peso_clienti (
  id uuid primary key default gen_random_uuid(),
  cliente_id uuid not null references public.profiles(id) on delete cascade,
  giorno smallint not null check (giorno between 1 and 7),
  ora text not null check (ora in ('06:00', '14:00', '20:00')),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (cliente_id, giorno, ora)
);

create index if not exists promemoria_peso_clienti_giorno_ora_idx
  on public.promemoria_peso_clienti (giorno, ora);

alter table public.promemoria_peso_clienti enable row level security;

drop policy if exists "promemoria peso solo coach" on public.promemoria_peso_clienti;
create policy "promemoria peso solo coach"
  on public.promemoria_peso_clienti
  for all
  using (public.is_coach())
  with check (public.is_coach());

revoke all on public.promemoria_peso_clienti from public, anon;
grant select, insert, update, delete on public.promemoria_peso_clienti to authenticated;
grant select, insert, update, delete on public.promemoria_peso_clienti to service_role;
grant execute on function public.is_coach() to authenticated, service_role;

create table if not exists public.promemoria_peso_log (
  id uuid primary key default gen_random_uuid(),
  cliente_id uuid not null references public.profiles(id) on delete cascade,
  data_invito date not null,
  giorno smallint not null check (giorno between 1 and 7),
  ora text not null check (ora in ('06:00', '14:00', '20:00')),
  chiave text not null unique,
  testo text not null check (char_length(testo) between 1 and 4000),
  messaggio_id uuid references public.messaggi(id) on delete set null,
  tentativi integer not null default 0 check (tentativi >= 0),
  push_esito jsonb,
  push_inviata_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (cliente_id, data_invito, ora)
);

create index if not exists promemoria_peso_log_retry_idx
  on public.promemoria_peso_log (data_invito, ora)
  where push_inviata_at is null;

alter table public.promemoria_peso_log enable row level security;

-- Solo il cron server (service_role) legge/scrive il log: nessuna
-- policy authenticated/anon, quindi campanella e chat non lo vedono.
revoke all on public.promemoria_peso_log from public, anon, authenticated;
grant select, insert, update, delete on public.promemoria_peso_log to service_role;

-- Il cron inserisce il messaggio chat e legge profili via RPC:
-- ribadire i GRANT service_role (bypassa RLS, non i GRANT).
grant select on public.profiles to service_role;
grant select, insert, update on public.messaggi to service_role;

-- Candidati: clienti approvati impostati dal coach per quel giorno
-- della settimana e quell'ora. Clienti disattivati, in attesa o
-- cestinati non ricevono il promemoria finché non tornano attivi.
create or replace function public.promemoria_peso_candidati(
  giorno_target smallint,
  ora_target text
)
returns table (
  cliente_id uuid,
  giorno smallint,
  ora text
)
language sql
security definer
stable
set search_path = public
as $$
  select
    p.id as cliente_id,
    a.giorno,
    a.ora
  from public.promemoria_peso_clienti a
  join public.profiles p on p.id = a.cliente_id
  where p.ruolo = 'cliente'
    and p.stato = 'approved'
    and a.giorno = giorno_target
    and a.ora = ora_target
  order by p.id;
$$;

revoke all on function public.promemoria_peso_candidati(smallint, text) from public, anon, authenticated;
grant execute on function public.promemoria_peso_candidati(smallint, text) to service_role;
