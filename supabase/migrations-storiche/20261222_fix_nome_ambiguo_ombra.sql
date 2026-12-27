-- Fix 42702: variabile PL/pgSQL nome collideva con profiles.nome.
create or replace function public.registra_ombra_appuntamento(
  p_cliente_id uuid,
  p_nome text,
  p_data date,
  p_ora text
)
returns void
language plpgsql
security definer
set search_path = public, pg_temp
as $$
declare
  v_nome text := nullif(trim(regexp_replace(coalesce(p_nome, ''), '\s+', ' ', 'g')), '');
begin
  if p_data is null or coalesce(p_ora, '') !~ '^([01][0-9]|2[0-3]):[0-5][0-9]$' then
    return;
  end if;
  -- Regola unica: ombra solo se data+ora sono già superate
  -- (Europe/Rome, istante esatto ancora attivo). Un appuntamento
  -- futuro spostato non lascia ombra sulla vecchia data, neppure
  -- quando quella data passerà in seguito.
  if (p_data + p_ora::time) at time zone 'Europe/Rome' >= now() then
    return;
  end if;
  if v_nome is null and p_cliente_id is not null then
    select coalesce(nullif(trim(p.nome), ''), p.email) into v_nome
    from public.profiles p where p.id = p_cliente_id;
  end if;
  if v_nome is null or position(' ' in v_nome) = 0 then
    return;
  end if;
  insert into public.storico_appuntamenti_calendario_coach
    (cliente_id, nome_calendario, data_check, ora_check)
  values (p_cliente_id, v_nome, p_data, p_ora)
  on conflict do nothing;
end;
$$;
revoke all on function public.registra_ombra_appuntamento(uuid, text, date, text)
  from public, anon, authenticated;
grant execute on function public.registra_ombra_appuntamento(uuid, text, date, text)
  to service_role;
