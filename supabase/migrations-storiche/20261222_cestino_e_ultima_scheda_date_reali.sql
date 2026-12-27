-- Punti 11 (protezione Cestino) e 15 (ultima scheda per date reali)
-- dell'ordine unico Vincenzo 2026-12-22.
-- Eseguire in Supabase > SQL Editor PRIMA del deploy. Non applicata
-- automaticamente: da eseguire a mano come le altre migrazioni.
--
-- 15) Ultima scheda ovunque per data programmazione REALE:
--     helper unico data_programmazione_scheda: accetta ISO
--     YYYY-MM-DD (anche con orario dopo) e italiano GG-MM-AAAA /
--     GG/MM/AAAA solo se la data esiste (niente 31-02, 29-02 solo
--     bisestile); le date inesistenti valgono null (in fondo,
--     spareggio creazione/id come prima). Prima promemoria e coach
--     20 ordinavano per stringa e il trigger calendario faceva
--     cast ::date che su una data inesistente sollevava errore a
--     ogni salvataggio scheda. Stessa precedenza di prima in
--     calendario/promemoria/coach-20/editor; percorsi separati
--     invariati (funzioni/log/cron propri).
-- 11) Protezione Cestino lato server, senza compromettere il resto:
--     - delete scheda da utente autenticato (pannello coach) solo
--       se cestinata adesso; service_role (elimina cliente dal
--       Cestino, pulizia frammenti) non è toccato;
--     - una scheda cestinata non resuscita da autosave/coda
--       offline: togliere cestinata è consentito solo se il resto
--       dei dati è identico (è il Ripristina esplicito, che legge
--       fresco e cancella solo la bandierina); altrimenti la
--       bandierina resta e la scrittura prosegue (la coda offline
--       non si blocca).
-- Nessuna tabella nuova: nessun GRANT authenticated da aggiungere;
-- le funzioni helper sono revocate a public/anon/authenticated e
-- concesse a service_role come le altre funzioni di sistema.

create or replace function public.data_programmazione_scheda(dati jsonb)
returns date
language sql
immutable
set search_path = public
as $$
  select case
    when dati ->> 'dataScheda' ~ '^[0-9]{4}-(0[1-9]|1[0-2])-(0[1-9]|[12][0-9]|3[01])'
      and substring(dati ->> 'dataScheda' from 9 for 2)::integer <= extract(day from (
        make_date(
          substring(dati ->> 'dataScheda' from 1 for 4)::integer,
          substring(dati ->> 'dataScheda' from 6 for 2)::integer,
          1
        ) + interval '1 month - 1 day'
      ))::integer
    then make_date(
      substring(dati ->> 'dataScheda' from 1 for 4)::integer,
      substring(dati ->> 'dataScheda' from 6 for 2)::integer,
      substring(dati ->> 'dataScheda' from 9 for 2)::integer
    )
    when dati ->> 'dataScheda' ~ '^(0[1-9]|[12][0-9]|3[01])[-/](0[1-9]|1[0-2])[-/][0-9]{4}$'
      and substring(dati ->> 'dataScheda' from 1 for 2)::integer <= extract(day from (
        make_date(
          substring(dati ->> 'dataScheda' from 7 for 4)::integer,
          substring(dati ->> 'dataScheda' from 4 for 2)::integer,
          1
        ) + interval '1 month - 1 day'
      ))::integer
    then make_date(
      substring(dati ->> 'dataScheda' from 7 for 4)::integer,
      substring(dati ->> 'dataScheda' from 4 for 2)::integer,
      substring(dati ->> 'dataScheda' from 1 for 2)::integer
    )
  end;
$$;
revoke all on function public.data_programmazione_scheda(jsonb)
  from public, anon, authenticated;
grant execute on function public.data_programmazione_scheda(jsonb)
  to service_role;

create or replace function public.data_check_valida(testo text)
returns boolean
language sql
immutable
set search_path = public
as $$
  select coalesce(
    testo ~ '^[0-9]{4}-(0[1-9]|1[0-2])-(0[1-9]|[12][0-9]|3[01])$'
    and substring(testo from 9 for 2)::integer <= extract(day from (
      make_date(
        substring(testo from 1 for 4)::integer,
        substring(testo from 6 for 2)::integer,
        1
      ) + interval '1 month - 1 day'
    ))::integer,
    false
  );
$$;
revoke all on function public.data_check_valida(text)
  from public, anon, authenticated;
grant execute on function public.data_check_valida(text)
  to service_role;

-- 11a) Anti-resurrezione: vedi intestazione.
create or replace function public.proteggi_cestino_scheda()
returns trigger
language plpgsql
security definer
set search_path = public, pg_temp
as $$
begin
  if coalesce(old.dati ->> 'cestinata', 'false') = 'true'
     and coalesce(new.dati ->> 'cestinata', 'false') <> 'true'
     and (coalesce(new.dati, '{}'::jsonb) - 'cestinata')
         is distinct from (coalesce(old.dati, '{}'::jsonb) - 'cestinata') then
    new.dati := jsonb_set(coalesce(new.dati, '{}'::jsonb), '{cestinata}', 'true'::jsonb, true);
  end if;
  return new;
end;
$$;
drop trigger if exists proteggi_cestino_scheda on public.schede;
create trigger proteggi_cestino_scheda
  before update of dati on public.schede
  for each row
  execute function public.proteggi_cestino_scheda();
revoke all on function public.proteggi_cestino_scheda()
  from public, anon, authenticated;
grant execute on function public.proteggi_cestino_scheda()
  to service_role;

-- 11b) Delete definitiva da pannello solo se cestinata adesso.
create or replace function public.proteggi_delete_scheda()
returns trigger
language plpgsql
security definer
set search_path = public, pg_temp
as $$
begin
  if current_user = 'authenticated'
     and coalesce(old.dati ->> 'cestinata', 'false') <> 'true' then
    raise exception 'Scheda non nel Cestino: eliminazione definitiva annullata';
  end if;
  return old;
end;
$$;
drop trigger if exists proteggi_delete_scheda on public.schede;
create trigger proteggi_delete_scheda
  before delete on public.schede
  for each row
  execute function public.proteggi_delete_scheda();
revoke all on function public.proteggi_delete_scheda()
  from public, anon, authenticated;
grant execute on function public.proteggi_delete_scheda()
  to service_role;

-- 15) Trigger calendario, pulizia righe vecchie, promemoria cliente
-- e avviso coach 20 minuti: stesse definizioni della migrazione
-- 20261221_sync_check_editor_calendario, con ultima scheda per
-- data reale (helper sopra) e data check esistente.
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
    public.data_programmazione_scheda(s.dati) desc nulls last,
    s.created_at desc nulls last,
    s.id desc
  limit 1;

  if ultima_id is not null and (
    public.data_check_valida(ultima_dati -> 'prossimoCheck' ->> 'data')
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
        public.data_programmazione_scheda(s.dati) desc nulls last,
        s.created_at desc nulls last,
        s.id desc
    ) ultima
    where ultima.cliente_id = a.cliente_id
      and public.data_check_valida(ultima.data_check)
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
    order by s.cliente_id, public.data_programmazione_scheda(s.dati) desc nulls last, s.created_at desc nulls last, s.id desc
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
        public.data_check_valida(u.dati -> 'prossimoCheck' ->> 'data')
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
      public.data_programmazione_scheda(s.dati) desc nulls last,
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
