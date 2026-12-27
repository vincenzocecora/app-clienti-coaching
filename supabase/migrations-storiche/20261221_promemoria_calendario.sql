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
      u.dati -> 'prossimoCheck' ->> 'ora' as ora_check, coalesce(p.sesso, u.dati ->> 'sesso') as sesso, 1 as priorita
    from public.profiles p join ultima_scheda u on u.cliente_id = p.id
    where p.ruolo = 'cliente' and p.stato = 'approved'
      and u.dati -> 'prossimoCheck' ->> 'data' = data_target::text
      and u.dati -> 'prossimoCheck' ->> 'ora' ~ '^([01][0-9]|2[0-3]):[0-5][0-9]$'
  ), da_calendario as (
    select p.id as cliente_id, p.nome as nome_profilo, u.dati ->> 'clienteNome' as nome_scheda, u.scheda_id, data_target as data_check,
      a.ora_check, coalesce(p.sesso, u.dati ->> 'sesso') as sesso, 0 as priorita
    from public.appuntamenti_calendario_coach a
    join public.profiles p on p.id = a.cliente_id
    left join ultima_scheda u on u.cliente_id = p.id
    where a.data_check = data_target and p.ruolo = 'cliente' and p.stato = 'approved'
  )
  select distinct on (cliente_id) cliente_id, nome_profilo, nome_scheda, scheda_id, data_check, ora_check, sesso from (
    select * from da_calendario
    union all
    select * from da_scheda
  ) candidati
  order by cliente_id, priorita;
$$;
revoke all on function public.promemoria_check_candidati_v2(date) from public, anon, authenticated;
grant execute on function public.promemoria_check_candidati_v2(date) to service_role;
