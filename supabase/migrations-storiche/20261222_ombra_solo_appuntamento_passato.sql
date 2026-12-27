-- Ombra cliente solo se data+ora appuntamento già superate.
-- Vincenzo 2026-12-22: un appuntamento futuro spostato non
-- lascia ombra sulla vecchia data; un appuntamento passato
-- resta ombra/storico. Eseguire in Supabase > SQL Editor.
-- NON applicata automaticamente.
--
-- La regola sta nell'unica funzione usata da entrambi i trigger
-- (scheda e riga solo-calendario): niente doppioni. Istante
-- esatto ancora attivo, come in app; fuso Europe/Rome.
-- Pulizia: le righe storico future create dalla vecchia regola
-- vengono eliminate, così non compariranno quando la vecchia
-- data passerà. Eliminate anche le tombstone future della X su
-- quelle ombre premature: se l'appuntamento resta a quello slot
-- e poi passa, la sua ombra legittima potrà comparire (e la X
-- potrà cancellarla allora). Ombre passate e X passate intatte.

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
    -- Nome non valido per il check tabella: niente ombra, mai
    -- bloccare il salvataggio dell'appuntamento attivo.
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

-- Ombre premature future: mai state storico, eliminate.
delete from public.storico_appuntamenti_calendario_coach
where (data_check + ora_check::time) at time zone 'Europe/Rome' >= now();

-- Tombstone future da X su ombre premature: eliminate, così
-- l'eventuale ombra legittima a slot passato non resta soppressa.
-- Senza orario l'ombra nasce solo a giornata finita (23:59).
delete from public.ombre_appuntamenti_cancellate_coach
where (data_check + coalesce(ora_check, '23:59')::time)
        at time zone 'Europe/Rome' >= now();
