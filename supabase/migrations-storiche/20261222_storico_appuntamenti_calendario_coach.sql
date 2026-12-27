-- Ombra storico vecchio appuntamento calendario COACH
-- (Vincenzo 2026-12-22, anteprima approvata).
-- Eseguire in Supabase > SQL Editor PRIMA del deploy.
-- NON applicata automaticamente.
--
-- Quando un nuovo appuntamento sostituisce il vecchio cambiando
-- DATA (calendario, editor, nuova programmazione, associazione,
-- sync offline), il vecchio resta come ombra sbiadita sulla
-- vecchia data SOLO se la sua data+ora è già superata; se era
-- futuro, nessuna ombra sulla vecchia data. Tabella SEPARATA dalle
-- fonti attive (prossimoCheck scheda più recente +
-- appuntamenti_calendario_coach): conteggi/pallini, promemoria
-- cliente, avviso coach 20 minuti e prossimo check non la leggono
-- mai, nessun percorso notifiche toccato.
-- - Eliminare il nuovo appuntamento: resta l'eventuale ombra
--   passata, nessun attivo finché non se ne fissa un altro (la
--   cancellazione da sola non crea ombra).
-- - Spostarlo di nuovo: ombra sulla data precedente solo se già passata.
-- - Solo cambio orario stessa data: nessuna ombra.
-- - X sull'ombra in calendario: elimina solo questa riga
--   (persistente, non ricompare al refresh; ricompare solo se lo
--   stesso appuntamento viene di nuovo sostituito).
-- Rimozione: drop trigger ombra_storico_da_scheda on public.schede;
-- drop trigger ombra_storico_da_calendario
--   on public.appuntamenti_calendario_coach;
-- drop table public.storico_appuntamenti_calendario_coach;

create table if not exists public.storico_appuntamenti_calendario_coach (
  id uuid primary key default gen_random_uuid(),
  cliente_id uuid references public.profiles(id) on delete cascade,
  nome_calendario text not null
    check (char_length(trim(nome_calendario)) between 3 and 120
      and position(' ' in trim(nome_calendario)) > 0),
  nome_normalizzato text generated always as (
    public.nome_calendario_normalizzato(nome_calendario)
  ) stored,
  data_check date not null,
  ora_check text not null
    check (ora_check ~ '^([01][0-9]|2[0-3]):[0-5][0-9]$'),
  created_at timestamptz not null default now()
);
-- Una sola ombra per soggetto+data+orario: sostituzioni ripetute
-- dello stesso appuntamento non duplicano la riga.
create unique index if not exists storico_appuntamenti_cliente_uidx
  on public.storico_appuntamenti_calendario_coach
  (cliente_id, data_check, ora_check)
  where cliente_id is not null;
create unique index if not exists storico_appuntamenti_nome_uidx
  on public.storico_appuntamenti_calendario_coach
  (nome_normalizzato, data_check, ora_check)
  where cliente_id is null;
create index if not exists storico_appuntamenti_data_idx
  on public.storico_appuntamenti_calendario_coach (data_check);

alter table public.storico_appuntamenti_calendario_coach
  enable row level security;
drop policy if exists "storico appuntamenti solo coach"
  on public.storico_appuntamenti_calendario_coach;
create policy "storico appuntamenti solo coach"
  on public.storico_appuntamenti_calendario_coach
  for all using (public.is_coach()) with check (public.is_coach());
revoke all on public.storico_appuntamenti_calendario_coach
  from public, anon;
-- GRANT espliciti: lettura e X elimina ombra dal pannello coach
-- (authenticated, RLS solo coach); scrittura ombre dai trigger
-- security definer qui sotto.
grant select, delete on public.storico_appuntamenti_calendario_coach
  to authenticated;
grant select, insert, update, delete
  on public.storico_appuntamenti_calendario_coach to service_role;

-- Registra un'ombra solo se data+ora sono già passate
-- (idempotente sui doppioni).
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

-- Ombra da scheda: prossimoCheck della scheda più recente cambia
-- DATA (editor/calendario/sync offline) oppure una nuova
-- programmazione diventa la più recente con data diversa dalla
-- precedente. Cancellare il check non crea ombra.
create or replace function public.ombra_storico_da_scheda()
returns trigger
language plpgsql
security definer
set search_path = public, pg_temp
as $$
declare
  ultima_id uuid;
  precedente_dati jsonb;
  vecchia_data text;
  vecchia_ora text;
  nuova_data text;
begin
  if new.cliente_id is null
     or coalesce(new.dati ->> 'cestinata', 'false') = 'true' then
    return new;
  end if;
  nuova_data := new.dati -> 'prossimoCheck' ->> 'data';
  if not public.data_check_valida(nuova_data) then
    return new;
  end if;
  -- Solo la scheda più recente governa il calendario.
  select s.id into ultima_id
  from public.schede s
  where s.cliente_id = new.cliente_id
    and coalesce(s.dati ->> 'cestinata', 'false') <> 'true'
  order by
    public.data_programmazione_scheda(s.dati) desc nulls last,
    s.created_at desc nulls last,
    s.id desc
  limit 1;
  if ultima_id is distinct from new.id then
    return new;
  end if;
  if tg_op = 'UPDATE' then
    vecchia_data := old.dati -> 'prossimoCheck' ->> 'data';
    vecchia_ora := old.dati -> 'prossimoCheck' ->> 'ora';
  else
    -- Nuova programmazione più recente: vecchio appuntamento =
    -- check della precedente scheda più recente.
    select s.dati into precedente_dati
    from public.schede s
    where s.cliente_id = new.cliente_id
      and s.id <> new.id
      and coalesce(s.dati ->> 'cestinata', 'false') <> 'true'
    order by
      public.data_programmazione_scheda(s.dati) desc nulls last,
      s.created_at desc nulls last,
      s.id desc
    limit 1;
    vecchia_data := precedente_dati -> 'prossimoCheck' ->> 'data';
    vecchia_ora := precedente_dati -> 'prossimoCheck' ->> 'ora';
  end if;
  if public.data_check_valida(vecchia_data)
     and vecchia_data <> nuova_data then
    perform public.registra_ombra_appuntamento(
      new.cliente_id, null, vecchia_data::date, vecchia_ora);
  end if;
  return new;
end;
$$;
drop trigger if exists ombra_storico_da_scheda on public.schede;
create trigger ombra_storico_da_scheda
  after insert or update of dati, cliente_id on public.schede
  for each row
  execute function public.ombra_storico_da_scheda();
revoke all on function public.ombra_storico_da_scheda()
  from public, anon, authenticated;
grant execute on function public.ombra_storico_da_scheda()
  to service_role;

-- Ombra da riga solo-calendario (senza programmazione / nome
-- manuale): cambio DATA in update = vecchio sostituito. Delete:
-- ombra solo se la riga viene assorbita/sostituita da un check
-- scheda con data diversa (sync); eliminazione diretta del nuovo
-- appuntamento non crea ombra e lascia quella esistente.
create or replace function public.ombra_storico_da_calendario()
returns trigger
language plpgsql
security definer
set search_path = public, pg_temp
as $$
declare
  ultima_dati jsonb;
  data_scheda text;
begin
  if tg_op = 'UPDATE' then
    if old.data_check is distinct from new.data_check then
      perform public.registra_ombra_appuntamento(
        old.cliente_id, old.nome_calendario, old.data_check, old.ora_check);
    end if;
    return new;
  end if;
  -- DELETE
  if old.cliente_id is not null then
    select s.dati into ultima_dati
    from public.schede s
    where s.cliente_id = old.cliente_id
      and coalesce(s.dati ->> 'cestinata', 'false') <> 'true'
    order by
      public.data_programmazione_scheda(s.dati) desc nulls last,
      s.created_at desc nulls last,
      s.id desc
    limit 1;
    data_scheda := ultima_dati -> 'prossimoCheck' ->> 'data';
    if public.data_check_valida(data_scheda)
       and data_scheda::date <> old.data_check then
      perform public.registra_ombra_appuntamento(
        old.cliente_id, old.nome_calendario, old.data_check, old.ora_check);
    end if;
  end if;
  return old;
end;
$$;
drop trigger if exists ombra_storico_da_calendario
  on public.appuntamenti_calendario_coach;
create trigger ombra_storico_da_calendario
  after update or delete on public.appuntamenti_calendario_coach
  for each row
  execute function public.ombra_storico_da_calendario();
revoke all on function public.ombra_storico_da_calendario()
  from public, anon, authenticated;
grant execute on function public.ombra_storico_da_calendario()
  to service_role;

-- Ombre cancellate con la X: tombstone persistente, così anche
-- l'ombra derivata da un appuntamento attivo già passato (che
-- resta prossimo check sulla scheda) non ricompare al refresh.
-- Cancellare l'ombra non tocca scheda/prossimo check/notifiche.
create table if not exists public.ombre_appuntamenti_cancellate_coach (
  id uuid primary key default gen_random_uuid(),
  cliente_id uuid references public.profiles(id) on delete cascade,
  nome_calendario text not null
    check (char_length(trim(nome_calendario)) between 3 and 120
      and position(' ' in trim(nome_calendario)) > 0),
  nome_normalizzato text generated always as (
    public.nome_calendario_normalizzato(nome_calendario)
  ) stored,
  data_check date not null,
  ora_check text
    check (ora_check is null or ora_check ~ '^([01][0-9]|2[0-3]):[0-5][0-9]$'),
  created_at timestamptz not null default now()
);
create unique index if not exists ombre_cancellate_cliente_uidx
  on public.ombre_appuntamenti_cancellate_coach
  (cliente_id, data_check, ora_check)
  where cliente_id is not null;
create unique index if not exists ombre_cancellate_nome_uidx
  on public.ombre_appuntamenti_cancellate_coach
  (nome_normalizzato, data_check, ora_check)
  where cliente_id is null;
alter table public.ombre_appuntamenti_cancellate_coach
  enable row level security;
drop policy if exists "ombre cancellate solo coach"
  on public.ombre_appuntamenti_cancellate_coach;
create policy "ombre cancellate solo coach"
  on public.ombre_appuntamenti_cancellate_coach
  for all using (public.is_coach()) with check (public.is_coach());
revoke all on public.ombre_appuntamenti_cancellate_coach
  from public, anon;
grant select, insert, delete on public.ombre_appuntamenti_cancellate_coach
  to authenticated;
grant select, insert, update, delete
  on public.ombre_appuntamenti_cancellate_coach to service_role;

-- Seed storico richiesto da Vincenzo (2026-12-22): appuntamenti
-- di oggi già svolti, visibili solo come ombre sulla data
-- 2026-12-22. cliente_id solo se il nome normalizzato individua
-- un unico profilo cliente non cestinato; altrimenti null (nome
-- manuale), così l'ombra compare comunque. Idempotente: niente
-- doppioni per nome/data/orario né per cliente/data/orario, anche
-- rieseguendo la migrazione. Se un appuntamento attivo coincide
-- ancora con data/orario, la UI nasconde l'ombra (solo attivo).
with richiesti(nome_calendario, data_check, ora_check) as (
  values
    ('Giovanni Principe', date '2026-12-22', '15:00'),
    ('Andrea Tizzano', date '2026-12-22', '16:00'),
    ('Walter Rossi', date '2026-12-22', '17:00')
), abbinati as (
  select
    r.nome_calendario,
    r.data_check,
    r.ora_check,
    case when count(p.id) = 1 then (array_agg(p.id))[1] end as cliente_id
  from richiesti r
  left join public.profiles p
    on p.ruolo = 'cliente'
   and coalesce(p.stato, '') not like 'trashed%'
   and public.nome_calendario_normalizzato(p.nome)
       = public.nome_calendario_normalizzato(r.nome_calendario)
  group by r.nome_calendario, r.data_check, r.ora_check
)
insert into public.storico_appuntamenti_calendario_coach
  (cliente_id, nome_calendario, data_check, ora_check)
select a.cliente_id, a.nome_calendario, a.data_check, a.ora_check
from abbinati a
where (a.data_check + a.ora_check::time) at time zone 'Europe/Rome' < now()
  and not exists (
  select 1
  from public.storico_appuntamenti_calendario_coach s
  where s.data_check = a.data_check
    and s.ora_check = a.ora_check
    and (
      s.nome_normalizzato = public.nome_calendario_normalizzato(a.nome_calendario)
      or (a.cliente_id is not null and s.cliente_id = a.cliente_id)
    )
)
on conflict do nothing;
