-- Promemoria check separato e cancellabile.
-- Eseguire in Supabase > SQL Editor PRIMA del deploy. Idempotente.
--
-- Crea solo strutture dedicate:
-- - promemoria_check_log: claim anti-duplicati (unique cliente+data
--   e unique chiave), testo esatto, messaggio chat collegato, esito
--   e retry banner nella finestra 09:00-11:59 Europe/Rome;
-- - promemoria_check_candidati(date): clienti approvati il cui
--   prossimoCheck della scheda più recente (non cestinata) è la data
--   target, con ora valida.
-- Non modifica campanella (notifiche_dispositivi), chat normale,
-- schede o date prossimo check. Il messaggio promemoria è un normale
-- messaggio coach con chiave_idempotenza 'promemoria-check:...'.
--
-- Rimozione completa del modulo:
--   drop function if exists public.promemoria_check_candidati(date);
--   drop table if exists public.promemoria_check_log;
--   -- facoltativo, solo se si vogliono cancellare anche i messaggi:
--   -- delete from public.messaggi
--   -- where chiave_idempotenza like 'promemoria-check:%';
-- e togliere cron/rotta/lib/componente/test/docs dal codice.

create table if not exists public.promemoria_check_log (
  id uuid primary key default gen_random_uuid(),
  cliente_id uuid not null references public.profiles(id) on delete cascade,
  data_check date not null,
  ora_check text not null check (ora_check ~ '^([01][0-9]|2[0-3]):[0-5][0-9]$'),
  chiave text not null unique,
  testo text not null check (char_length(testo) between 1 and 4000),
  messaggio_id uuid references public.messaggi(id) on delete set null,
  tentativi integer not null default 0 check (tentativi >= 0),
  push_esito jsonb,
  push_inviata_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (cliente_id, data_check)
);

create index if not exists promemoria_check_log_retry_idx
  on public.promemoria_check_log (data_check)
  where push_inviata_at is null;

alter table public.promemoria_check_log enable row level security;

-- Solo il cron server (service_role) legge/scrive il log: nessuna
-- policy authenticated/anon, quindi campanella e chat non lo vedono.
revoke all on public.promemoria_check_log from public, anon, authenticated;
grant select, insert, update, delete on public.promemoria_check_log to service_role;

-- Il cron inserisce il messaggio chat e legge profili/schede via RPC:
-- ribadire i GRANT service_role (bypassa RLS, non i GRANT).
grant select on public.profiles to service_role;
grant select on public.schede to service_role;
grant select, insert, update on public.messaggi to service_role;

-- Candidati: scheda più recente per data programmazione (come home
-- cliente e pannello coach), esclusa se cestinata; solo se il suo
-- prossimoCheck è esattamente la data target con ora valida.
-- Una scheda vecchia con check domani non conta se la più recente
-- ha un altro prossimo check.
create or replace function public.promemoria_check_candidati(data_target date)
returns table (
  cliente_id uuid,
  nome_profilo text,
  nome_scheda text,
  scheda_id uuid,
  data_check date,
  ora_check text
)
language sql
security definer
stable
set search_path = public
as $$
  with ultima_scheda as (
    select distinct on (s.cliente_id)
      s.id as scheda_id,
      s.cliente_id,
      s.dati
    from public.schede s
    where s.cliente_id is not null
      and coalesce(s.dati ->> 'cestinata', 'false') <> 'true'
    order by
      s.cliente_id,
      nullif(s.dati ->> 'dataScheda', '') desc nulls last,
      s.created_at desc nulls last,
      s.id desc
  )
  select
    p.id as cliente_id,
    p.nome as nome_profilo,
    u.dati ->> 'clienteNome' as nome_scheda,
    u.scheda_id,
    data_target as data_check,
    u.dati -> 'prossimoCheck' ->> 'ora' as ora_check
  from public.profiles p
  join ultima_scheda u on u.cliente_id = p.id
  where p.ruolo = 'cliente'
    and p.stato = 'approved'
    and u.dati -> 'prossimoCheck' ->> 'data' = data_target::text
    and u.dati -> 'prossimoCheck' ->> 'ora' ~ '^([01][0-9]|2[0-3]):[0-5][0-9]$'
  order by p.id;
$$;

revoke all on function public.promemoria_check_candidati(date) from public, anon, authenticated;
grant execute on function public.promemoria_check_candidati(date) to service_role;
