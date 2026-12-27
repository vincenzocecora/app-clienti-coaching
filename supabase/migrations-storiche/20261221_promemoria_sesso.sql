-- Promemoria check: aggiunge sesso (Uomo/Donna) ai candidati.
drop function if exists public.promemoria_check_candidati(date);
create function public.promemoria_check_candidati(data_target date)
returns table (cliente_id uuid, nome_profilo text, nome_scheda text, scheda_id uuid, data_check date, ora_check text, sesso text)
language sql security definer stable set search_path = public as $$
  with ultima_scheda as (
    select distinct on (s.cliente_id) s.id as scheda_id, s.cliente_id, s.dati
    from public.schede s
    where s.cliente_id is not null and coalesce(s.dati ->> 'cestinata', 'false') <> 'true'
    order by s.cliente_id, nullif(s.dati ->> 'dataScheda', '') desc nulls last, s.created_at desc nulls last, s.id desc
  )
  select p.id, p.nome, u.dati ->> 'clienteNome', u.scheda_id, data_target,
    u.dati -> 'prossimoCheck' ->> 'ora', u.dati ->> 'sesso'
  from public.profiles p join ultima_scheda u on u.cliente_id = p.id
  where p.ruolo = 'cliente' and p.stato = 'approved'
    and u.dati -> 'prossimoCheck' ->> 'data' = data_target::text
    and u.dati -> 'prossimoCheck' ->> 'ora' ~ '^([01][0-9]|2[0-3]):[0-5][0-9]$'
  order by p.id;
$$;
revoke all on function public.promemoria_check_candidati(date) from public, anon, authenticated;
grant execute on function public.promemoria_check_candidati(date) to service_role;
