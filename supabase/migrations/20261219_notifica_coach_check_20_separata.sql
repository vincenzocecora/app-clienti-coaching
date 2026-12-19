-- Notifica coach 20 minuti prima del check, separata e
-- cancellabile (2026-12-19).
-- Eseguire in Supabase > SQL Editor PRIMA del deploy. Idempotente.
--
-- Crea solo strutture dedicate:
-- - notifica_coach_check_20_log: claim anti-duplicati (unique
--   soggetto+data+ora e unique chiave), nome/orario mostrati nel
--   banner, esito e retry ogni minuto fino all'ora del check;
-- - notifica_coach_check_20_candidati(date, date): appuntamenti
--   del calendario coach nell'intervallo date richiesto, con la
--   stessa fonte del pannello: prossimoCheck della scheda più
--   recente (non cestinata) se ha una data valida, altrimenti
--   riga solo-calendario del cliente registrato; in più i nomi
--   manuali non registrati. Clienti cestinati esclusi.
-- Non modifica campanella (notifiche_dispositivi), chat, schede,
-- appuntamenti, promemoria check cliente o promemoria peso.
-- Nessun messaggio in chat: solo banner push al coach.
--
-- Rimozione completa del modulo:
--   drop function if exists
--     public.notifica_coach_check_20_candidati(date, date);
--   drop table if exists public.notifica_coach_check_20_log;
-- e togliere cron/rotta/lib/test/docs dal codice.

create table if not exists public.notifica_coach_check_20_log (
  id uuid primary key default gen_random_uuid(),
  soggetto_chiave text not null
    check (char_length(soggetto_chiave) between 1 and 200),
  cliente_id uuid references public.profiles(id) on delete set null,
  nome text not null check (char_length(nome) between 1 and 120),
  data_check date not null,
  ora_check text not null check (ora_check ~ '^([01][0-9]|2[0-3]):[0-5][0-9]$'),
  chiave text not null unique check (char_length(chiave) between 1 and 300),
  tentativi integer not null default 0 check (tentativi >= 0),
  push_esito jsonb,
  push_inviata_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (soggetto_chiave, data_check, ora_check)
);

create index if not exists notifica_coach_check_20_log_retry_idx
  on public.notifica_coach_check_20_log (data_check, ora_check)
  where push_inviata_at is null;

alter table public.notifica_coach_check_20_log enable row level security;

-- Solo il cron server (service_role) legge/scrive il log: nessuna
-- policy authenticated/anon, quindi pannello e campanella non lo
-- vedono e non possono modificarlo.
revoke all on public.notifica_coach_check_20_log from public, anon, authenticated;
grant select, insert, update, delete on public.notifica_coach_check_20_log to service_role;

-- Il cron legge profili coach e candidati via RPC: ribadire i
-- GRANT service_role (bypassa RLS, non i GRANT).
grant select on public.profiles to service_role;
grant select on public.schede to service_role;
grant select on public.appuntamenti_calendario_coach to service_role;

-- Candidati: stessa logica di appuntamentiCalendario nel pannello.
-- Scheda più recente per data programmazione (escluse cestinate);
-- se il suo prossimoCheck ha una data valida è la fonte unica
-- (ora non valida = nessun avviso, niente ripiego sul calendario),
-- altrimenti vale la riga solo-calendario. Nomi manuali inclusi.
-- Il filtro vero "tra 20 minuti" (Europe/Rome) è nel cron.
create or replace function public.notifica_coach_check_20_candidati(
  data_inizio date,
  data_fine date
)
returns table (
  soggetto_chiave text,
  cliente_id uuid,
  nome text,
  data_check date,
  ora_check text,
  fonte text
)
language sql
security definer
stable
set search_path = public
as $$
  with ultima_scheda as (
    select distinct on (s.cliente_id)
      s.cliente_id,
      s.dati ->> 'clienteNome' as cliente_nome,
      s.dati -> 'prossimoCheck' ->> 'data' as data_scheda,
      s.dati -> 'prossimoCheck' ->> 'ora' as ora_scheda
    from public.schede s
    where s.cliente_id is not null
      and coalesce(s.dati ->> 'cestinata', 'false') <> 'true'
    order by
      s.cliente_id,
      nullif(s.dati ->> 'dataScheda', '') desc nulls last,
      s.created_at desc nulls last,
      s.id desc
  ),
  registrati as (
    select
      'cliente:' || p.id::text as soggetto_chiave,
      p.id as cliente_id,
      coalesce(
        nullif(trim(p.nome), ''),
        nullif(trim(u.cliente_nome), ''),
        nullif(split_part(coalesce(p.email, ''), '@', 1), ''),
        'Cliente'
      ) as nome,
      case
        when u.data_scheda ~ '^[0-9]{4}-(0[1-9]|1[0-2])-(0[1-9]|[12][0-9]|3[01])$'
          and substring(u.data_scheda from 9 for 2)::integer <= extract(day from (
            make_date(
              substring(u.data_scheda from 1 for 4)::integer,
              substring(u.data_scheda from 6 for 2)::integer,
              1
            ) + interval '1 month - 1 day'
          ))::integer
        then u.data_scheda::date
        else a.data_check
      end as data_check,
      case
        when u.data_scheda ~ '^[0-9]{4}-(0[1-9]|1[0-2])-(0[1-9]|[12][0-9]|3[01])$'
          and substring(u.data_scheda from 9 for 2)::integer <= extract(day from (
            make_date(
              substring(u.data_scheda from 1 for 4)::integer,
              substring(u.data_scheda from 6 for 2)::integer,
              1
            ) + interval '1 month - 1 day'
          ))::integer
        then u.ora_scheda
        else a.ora_check
      end as ora_check,
      case
        when u.data_scheda ~ '^[0-9]{4}-(0[1-9]|1[0-2])-(0[1-9]|[12][0-9]|3[01])$'
          and substring(u.data_scheda from 9 for 2)::integer <= extract(day from (
            make_date(
              substring(u.data_scheda from 1 for 4)::integer,
              substring(u.data_scheda from 6 for 2)::integer,
              1
            ) + interval '1 month - 1 day'
          ))::integer
        then 'scheda'
        else 'calendario'
      end as fonte
    from public.profiles p
    left join ultima_scheda u on u.cliente_id = p.id
    left join public.appuntamenti_calendario_coach a on a.cliente_id = p.id
    where p.ruolo = 'cliente'
      and coalesce(p.stato, '') not like 'trashed%'
  ),
  manuali as (
    select
      'manuale:' || a.id::text as soggetto_chiave,
      null::uuid as cliente_id,
      trim(a.nome_calendario) as nome,
      a.data_check,
      a.ora_check,
      'manuale'::text as fonte
    from public.appuntamenti_calendario_coach a
    where a.cliente_id is null
      and a.nome_calendario is not null
      and char_length(trim(a.nome_calendario)) between 3 and 120
      and position(' ' in trim(a.nome_calendario)) > 0
  ),
  tutti as (
    select * from registrati
    union all
    select * from manuali
  )
  select soggetto_chiave, cliente_id, nome, data_check, ora_check, fonte
  from tutti
  where data_check between data_inizio and data_fine
    and ora_check ~ '^([01][0-9]|2[0-3]):[0-5][0-9]$'
  order by data_check, ora_check, nome;
$$;

revoke all on function public.notifica_coach_check_20_candidati(date, date)
  from public, anon, authenticated;
grant execute on function public.notifica_coach_check_20_candidati(date, date)
  to service_role;
