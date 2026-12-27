-- Sincronizzazione prossimo check editor <-> calendario (2026-12-21).
-- Eseguire in Supabase > SQL Editor PRIMA del deploy.
--
-- Regola unica (Vincenzo): con programmazione la fonte del check è
-- prossimoCheck della scheda più recente non cestinata. Dal
-- calendario si scrive lì (già così); da editor, cambiando
-- data/orario del check (o cancellandolo), la vecchia riga
-- solo-calendario del cliente viene eliminata: nel calendario resta
-- solo la nuova data/orario della scheda, mai la vecchia.
-- Senza scheda (o scheda nuova ancora senza check) la riga
-- solo-calendario resta e viene assorbita al primo check in scheda.
--
-- Promemoria cliente e avviso coach 20 minuti restano percorsi
-- separati (RPC/log/cron propri), ma leggono la stessa fonte con la
-- stessa precedenza: scheda completa prima, calendario solo senza
-- check completo in scheda. Prima il promemoria cliente preferiva
-- la riga calendario e poteva avvisare per la vecchia data mentre
-- il coach riceveva l'avviso per la nuova.

-- 1) Trigger: ogni salvataggio scheda (editor online, sync offline,
--    pannello, cliente) allinea il calendario alla scheda più
--    recente. La riga solo-calendario del cliente viene eliminata
--    quando la scheda più recente ha una data check valida (è lei
--    la fonte, la riga è vecchia/ridondante) oppure quando in
--    editor il check della scheda più recente viene cambiato o
--    cancellato. Scheda nuova senza check: la riga resta.
create or replace function public.sincronizza_calendario_da_scheda()
returns trigger
language plpgsql
security definer
set search_path = public, pg_temp
as $$
declare
  cliente uuid;
  ultima_id uuid;
  ultima_dati jsonb;
  check_cambiato boolean := false;
begin
  if tg_op = 'UPDATE' then
    check_cambiato := (old.dati -> 'prossimoCheck') is distinct from (new.dati -> 'prossimoCheck');
  end if;
  foreach cliente in array array(
    select distinct c from unnest(array[
      case when tg_op in ('UPDATE', 'DELETE') then old.cliente_id end,
      case when tg_op in ('INSERT', 'UPDATE') then new.cliente_id end
    ]) c where c is not null
  ) loop

  -- Scheda più recente non cestinata: stesso criterio di pannello,
  -- calendario e promemoria (data programmazione, poi creazione).
  select s.id, s.dati into ultima_id, ultima_dati
  from public.schede s
  where s.cliente_id = cliente
    and coalesce(s.dati ->> 'cestinata', 'false') <> 'true'
  order by
    case
      when s.dati ->> 'dataScheda' ~ '^[0-9]{4}-(0[1-9]|1[0-2])-(0[1-9]|[12][0-9]|3[01])'
        then substring(s.dati ->> 'dataScheda' from 1 for 10)::date
      when s.dati ->> 'dataScheda' ~ '^(0[1-9]|[12][0-9]|3[01])[-/](0[1-9]|1[0-2])[-/][0-9]{4}$'
        then make_date(
          substring(s.dati ->> 'dataScheda' from 7 for 4)::integer,
          substring(s.dati ->> 'dataScheda' from 4 for 2)::integer,
          substring(s.dati ->> 'dataScheda' from 1 for 2)::integer
        )
    end desc nulls last,
    s.created_at desc nulls last,
    s.id desc
  limit 1;

  if ultima_id is not null and (
    (ultima_dati -> 'prossimoCheck' ->> 'data')
      ~ '^[0-9]{4}-(0[1-9]|1[0-2])-(0[1-9]|[12][0-9]|3[01])$'
    or (tg_op = 'UPDATE' and cliente = new.cliente_id and ultima_id = new.id and check_cambiato)
  ) then
    delete from public.appuntamenti_calendario_coach
    where cliente_id = cliente;
  end if;
  end loop;

  return case when tg_op = 'DELETE' then old else new end;
end;
$$;

drop trigger if exists sincronizza_calendario_da_scheda on public.schede;
create trigger sincronizza_calendario_da_scheda
  after insert or update of dati, cliente_id or delete on public.schede
  for each row
  execute function public.sincronizza_calendario_da_scheda();

revoke all on function public.sincronizza_calendario_da_scheda()
  from public, anon, authenticated;
grant execute on function public.sincronizza_calendario_da_scheda()
  to service_role;

-- Pulizia righe già vecchie: cliente con check valido nella scheda
-- più recente, la riga solo-calendario è superata e va via subito.
delete from public.appuntamenti_calendario_coach a
where a.cliente_id is not null
  and exists (
    select 1
    from (
      select distinct on (s.cliente_id)
        s.cliente_id,
        s.dati -> 'prossimoCheck' ->> 'data' as data_check
      from public.schede s
      where s.cliente_id is not null
        and coalesce(s.dati ->> 'cestinata', 'false') <> 'true'
      order by
        s.cliente_id,
        case
          when s.dati ->> 'dataScheda' ~ '^[0-9]{4}-(0[1-9]|1[0-2])-(0[1-9]|[12][0-9]|3[01])'
            then substring(s.dati ->> 'dataScheda' from 1 for 10)::date
          when s.dati ->> 'dataScheda' ~ '^(0[1-9]|[12][0-9]|3[01])[-/](0[1-9]|1[0-2])[-/][0-9]{4}$'
            then make_date(
              substring(s.dati ->> 'dataScheda' from 7 for 4)::integer,
              substring(s.dati ->> 'dataScheda' from 4 for 2)::integer,
              substring(s.dati ->> 'dataScheda' from 1 for 2)::integer
            )
        end desc nulls last,
        s.created_at desc nulls last,
        s.id desc
    ) ultima
    where ultima.cliente_id = a.cliente_id
      and ultima.data_check ~ '^[0-9]{4}-(0[1-9]|1[0-2])-(0[1-9]|[12][0-9]|3[01])$'
  );

-- 2) Promemoria check cliente (percorso separato): scheda completa
--    prima; la riga calendario vale solo se la scheda più recente
--    non ha un check completo (data+orario validi), così vecchia
--    data calendario e nuova data scheda non avvisano in parallelo.
drop function if exists public.promemoria_check_candidati(date);
drop function if exists public.promemoria_check_candidati_v2(date);
create function public.promemoria_check_candidati_v2(data_target date)
returns table (cliente_id uuid, nome_profilo text, nome_scheda text, scheda_id uuid, data_check date, ora_check text, sesso text)
language sql security definer stable set search_path = public as $$
  with ultima_scheda as (
    select distinct on (s.cliente_id) s.id as scheda_id, s.cliente_id, s.dati
    from public.schede s
    where s.cliente_id is not null and coalesce(s.dati ->> 'cestinata', 'false') <> 'true'
    order by s.cliente_id, nullif(s.dati ->> 'dataScheda', '') desc nulls last, s.created_at desc nulls last, s.id desc
  ), da_scheda as (
    select p.id as cliente_id, p.nome as nome_profilo, u.dati ->> 'clienteNome' as nome_scheda, u.scheda_id, data_target as data_check,
      u.dati -> 'prossimoCheck' ->> 'ora' as ora_check, coalesce(p.sesso, u.dati ->> 'sesso') as sesso, 0 as priorita
    from public.profiles p join ultima_scheda u on u.cliente_id = p.id
    where p.ruolo = 'cliente' and p.stato = 'approved'
      and u.dati -> 'prossimoCheck' ->> 'data' = data_target::text
      and u.dati -> 'prossimoCheck' ->> 'ora' ~ '^([01][0-9]|2[0-3]):[0-5][0-9]$'
  ), da_calendario as (
    select p.id as cliente_id, p.nome as nome_profilo, u.dati ->> 'clienteNome' as nome_scheda, u.scheda_id, data_target as data_check,
      a.ora_check, coalesce(p.sesso, u.dati ->> 'sesso') as sesso, 1 as priorita
    from public.appuntamenti_calendario_coach a
    join public.profiles p on p.id = a.cliente_id
    left join ultima_scheda u on u.cliente_id = p.id
    where a.data_check = data_target and p.ruolo = 'cliente' and p.stato = 'approved'
      and not (
        coalesce(u.dati -> 'prossimoCheck' ->> 'data', '') ~ '^[0-9]{4}-(0[1-9]|1[0-2])-(0[1-9]|[12][0-9]|3[01])$'
        and coalesce(u.dati -> 'prossimoCheck' ->> 'ora', '') ~ '^([01][0-9]|2[0-3]):[0-5][0-9]$'
      )
  )
  select distinct on (cliente_id) cliente_id, nome_profilo, nome_scheda, scheda_id, data_check, ora_check, sesso from (
    select * from da_scheda
    union all
    select * from da_calendario
  ) candidati
  order by cliente_id, priorita;
$$;
revoke all on function public.promemoria_check_candidati_v2(date) from public, anon, authenticated;
grant execute on function public.promemoria_check_candidati_v2(date) to service_role;

-- 3) Avviso coach 20 minuti (percorso separato): stessa precedenza.
--    La scheda governa solo con check completo (data valida e
--    orario valido); con orario mancante/invalido si ripiega sulla
--    riga calendario, come il promemoria cliente.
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
          and u.ora_scheda ~ '^([01]?[0-9]|2[0-3]):[0-5][0-9](:[0-5][0-9])?$'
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
          and u.ora_scheda ~ '^([01]?[0-9]|2[0-3]):[0-5][0-9](:[0-5][0-9])?$'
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
          and u.ora_scheda ~ '^([01]?[0-9]|2[0-3]):[0-5][0-9](:[0-5][0-9])?$'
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
