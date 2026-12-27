-- Notifica coach 20 minuti: riparazione (2026-12-19).
-- Eseguire in Supabase > SQL Editor PRIMA del deploy corretto.
-- Idempotente e solo del modulo separato: ribadisce RPC candidati
-- (nomi manuali inclusi, orario normalizzato) e tutti i GRANT
-- service_role che la corsa cron/pannello usa, così un GRANT
-- mancante non lascia l'avviso silenziosamente a zero.
-- Nessuna tabella creata/modificata, nessuna modifica a
-- campanella, chat, schede, appuntamenti, promemoria check
-- cliente o promemoria peso.
--
-- In parallelo il codice aggiunge un ripiego: il pannello coach
-- aperto esegue la stessa corsa ogni 60 secondi
-- (POST /api/coach/notifica-check-20), anti-duplicati nel log
-- dedicato, così l'avviso parte anche se il cron ogni minuto
-- non scatta o ritarda.

grant select, insert, update, delete
  on public.notifica_coach_check_20_log to service_role;
grant select on public.profiles to service_role;
grant select on public.schede to service_role;
grant select, insert, update, delete
  on public.appuntamenti_calendario_coach to service_role;
grant select, update on public.notifiche_dispositivi to service_role;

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
    -- Nome inserito a mano nel calendario (persona non presente
    -- tra attivi/disattivati): deve ricevere l'avviso come tutti.
    -- Nessun requisito nome+cognome in questa lettura e nessuna
    -- esclusione se la riga conserva nome_calendario dopo
    -- un'associazione a un profilo poi cestinato/inesistente:
    -- in quel caso il ramo registrati non la copre più.
    select
      'manuale:' || a.id::text as soggetto_chiave,
      null::uuid as cliente_id,
      trim(a.nome_calendario) as nome,
      a.data_check,
      a.ora_check,
      'manuale'::text as fonte
    from public.appuntamenti_calendario_coach a
    left join public.profiles p on p.id = a.cliente_id
    where a.nome_calendario is not null
      and char_length(trim(a.nome_calendario)) between 1 and 120
      and (
        a.cliente_id is null
        or p.id is null
        or p.ruolo <> 'cliente'
        or coalesce(p.stato, '') like 'trashed%'
      )
  ),
  tutti as (
    select * from registrati
    union all
    select * from manuali
  )
  select
    soggetto_chiave,
    cliente_id,
    nome,
    data_check,
    -- Orario normalizzato HH:MM: accetta anche H:MM e HH:MM:SS
    -- già presenti in scheda/calendario, così un formato diverso
    -- non fa sparire l'appuntamento dai candidati.
    case
      when ora_check ~ '^[0-9]:[0-5][0-9](:[0-5][0-9])?$'
        then '0' || substring(ora_check from 1 for 4)
      else substring(ora_check from 1 for 5)
    end as ora_check,
    fonte
  from tutti
  where data_check between data_inizio and data_fine
    and ora_check ~ '^([01]?[0-9]|2[0-3]):[0-5][0-9](:[0-5][0-9])?$'
  order by data_check, ora_check, nome;
$$;

revoke all on function public.notifica_coach_check_20_candidati(date, date)
  from public, anon, authenticated;
grant execute on function public.notifica_coach_check_20_candidati(date, date)
  to service_role;
