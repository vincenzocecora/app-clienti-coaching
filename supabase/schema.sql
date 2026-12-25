-- App Clienti Coaching — schema Supabase CONSOLIDATO (audit21
-- punto 17, base PR #710 / commit 367b184).
-- Stato reale finale ricavato da schema precedente + tutte le
-- migrazioni in supabase/migrations/ (versioni finali di funzioni,
-- trigger, policy, indici e GRANT; tabelle/funzioni obsolete
-- escluse perché eliminate dalle migrazioni successive).
-- Uso: ripristino su database Supabase VUOTO o checkpoint, seguendo
-- docs/ripristino-checkpoint.md. NON eseguire sul database vivo per
-- "allinearlo" senza backup e verifica: qui non è stato toccato
-- nessun database reale e il checkpoint PR #710 resta invariato.
-- Le migrazioni restano la storia; per un ripristino da zero questo
-- file da solo è lo stato finale, non serve rieseguirle in ordine.
-- Bootstrap coach e ordine completo: docs/ripristino-checkpoint.md.

create table if not exists public.profiles (
  id uuid primary key,
  email text unique not null,
  nome text,
  ruolo text check (ruolo in ('coach','cliente')) default 'cliente',
  stato text default 'pending',
  richiedi_notifiche boolean not null default true,
  ultimo_accesso timestamptz,
  programmazione_da_sviluppare boolean not null default false,
  notifiche_richiesta_token uuid,
  notifiche_richiesta_scadenza timestamptz,
  sesso text check (sesso in ('Uomo','Donna')),
  created_at timestamptz default now()
);

-- Autorizzazione base (definizioni finali, servono alle policy sotto).
create or replace function public.is_coach()
returns boolean
language sql
security definer
stable
set search_path = public
as $$
  select exists (
    select 1 from public.profiles
    where id = auth.uid() and ruolo = 'coach' and stato = 'approved'
  );
$$;

create or replace function public.is_cliente_approvato(p_id uuid default auth.uid())
returns boolean
language sql
security definer
stable
set search_path = public
as $$
  select exists (
    select 1 from public.profiles
    where id = p_id and ruolo = 'cliente' and stato = 'approved'
  );
$$;

create table if not exists public.schede (
  id uuid primary key default gen_random_uuid(),
  cliente_id uuid references public.profiles(id) on delete cascade,
  dati jsonb not null default '{}'::jsonb,
  created_at timestamptz default now(),
  updated_at timestamptz default now()
);

create table if not exists public.checks (
  id uuid primary key default gen_random_uuid(),
  cliente_id uuid references public.profiles(id) on delete cascade,
  peso numeric,
  note text,
  letto boolean default false,
  risposta text,
  risposta_at timestamptz,
  created_at timestamptz default now()
);

create table if not exists public.messaggi (
  id uuid primary key default gen_random_uuid(),
  cliente_id uuid not null references public.profiles(id) on delete cascade,
  autore text not null check (autore in ('cliente', 'coach')),
  testo text not null,
  constraint messaggi_testo_max_1500 check (char_length(testo) <= 1500),
  letto boolean not null default false,
  chiave_idempotenza text,
  push_esito jsonb,
  push_completata_at timestamptz,
  created_at timestamptz not null default now()
);

create table if not exists public.notifiche_dispositivi (
  cliente_id uuid not null references public.profiles(id) on delete cascade,
  dispositivo_id text not null check (char_length(dispositivo_id) between 8 and 100),
  attive boolean not null default false,
  endpoint text unique,
  p256dh text,
  auth text,
  user_agent text,
  ultimo_errore text,
  ultimo_invio_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  primary key (cliente_id, dispositivo_id),
  check (
    (endpoint is null and p256dh is null and auth is null)
    or (attive = true and endpoint is not null and p256dh is not null and auth is not null)
  )
);

-- Promemoria check separato: claim anti-duplicati e retry banner.
-- Scrive solo service_role (cron); il coach lo legge per l'avviso
-- solo-coach nel calendario. Vedi migrazioni dedicate.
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

-- Calendario COACH senza programmazione / nome non registrato:
-- una riga per cliente registrato o per nome manuale, solo coach.
-- Con scheda la fonte resta prossimoCheck. Funzione, trigger di
-- associazione alla registrazione e indici: migrazione
-- 20261218_calendario_nome_non_registrato.sql.
create or replace function public.nome_calendario_normalizzato(testo text)
returns text language sql immutable set search_path = public, pg_temp as $$
  select trim(regexp_replace(
    translate(lower(coalesce(testo, '')),
      'àáâäãåèéêëìíîïòóôöõùúûüçñÿ', 'aaaaaaeeeeiiiiooooouuuucny'),
    '[^a-z0-9]+', ' ', 'g'))
$$;
create table if not exists public.appuntamenti_calendario_coach (
  id uuid primary key default gen_random_uuid(),
  cliente_id uuid references public.profiles(id) on delete cascade,
  nome_calendario text,
  nome_normalizzato text generated always as (public.nome_calendario_normalizzato(nome_calendario)) stored,
  data_check date not null,
  ora_check text not null check (ora_check ~ '^([01][0-9]|2[0-3]):[0-5][0-9]$'),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  check (
    (cliente_id is not null and nome_calendario is null)
    or (cliente_id is null and nome_calendario is not null
      and char_length(trim(nome_calendario)) between 3 and 120
      and position(' ' in trim(nome_calendario)) > 0)
    or (cliente_id is not null and nome_calendario is not null)
  )
);
create unique index if not exists appuntamenti_calendario_coach_cliente_uidx
  on public.appuntamenti_calendario_coach (cliente_id);
create unique index if not exists appuntamenti_calendario_coach_nome_uidx
  on public.appuntamenti_calendario_coach (nome_normalizzato)
  where cliente_id is null and nome_normalizzato is not null and nome_normalizzato <> '';

-- Helper date reali ultima scheda (migrazione
-- 20261222_cestino_e_ultima_scheda_date_reali).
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

-- Ombra storico vecchio appuntamento sostituito: tabella
-- separata, trigger e RLS/GRANT in migrazione
-- 20261222_storico_appuntamenti_calendario_coach.sql.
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
-- precedente; registra_ombra_appuntamento la crea solo se la
-- vecchia data+ora è già passata. Cancellare il check non crea ombra.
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
-- manuale): cambio DATA in update = vecchio sostituito solo se
-- già passato. Delete:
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

-- Data ISO esistente sul calendario (regola Vincenzo 2026-12-21):
-- niente 31-02, 29-02 solo anni bisestili (gregoriano: secoli solo
-- se divisibili per 400, 2100 no), valida prossimi 100 anni e oltre.
-- Gli orari sono già vincolati 00:00-23:59 dai check ora_check.
create or replace function public.data_iso_valida(testo text)
returns boolean language sql immutable set search_path = public, pg_temp as $$
  select case
    when coalesce(testo, '') ~ '^[0-9]{4}-(0[1-9]|1[0-2])-(0[1-9]|[12][0-9]|3[01])$'
      and substring(testo from 1 for 4)::integer >= 1
    then substring(testo from 9 for 2)::integer <= extract(day from (
      make_date(
        substring(testo from 1 for 4)::integer,
        substring(testo from 6 for 2)::integer,
        1
      ) + interval '1 month - 1 day'
    ))::integer
    else false
  end
$$;
revoke all on function public.data_iso_valida(text) from public, anon, authenticated;
grant execute on function public.data_iso_valida(text) to service_role;

-- Sync check editor -> calendario: con programmazione la fonte è
-- prossimoCheck della scheda più recente; cambiando/cancellando il
-- check in editor la vecchia riga solo-calendario viene eliminata.
-- Dettaglio e RPC allineate: migrazione
-- 20261221_sync_check_editor_calendario.sql.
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

-- Registro eliminazioni definitive clienti: serve alla pulizia
-- bimestrale per rimuovere un eventuale account Auth residuo solo
-- se il profilo non esiste piu. Mai usato per profili in Cestino o
-- attivi. Funzione/cron: migrazione
-- 20261221_pulizia_frammenti_eliminati.sql.
create table if not exists public.eliminazioni_definitive_clienti (
  cliente_id uuid primary key,
  created_at timestamptz not null default now()
);
alter table public.eliminazioni_definitive_clienti enable row level security;
revoke all on public.eliminazioni_definitive_clienti from public, anon, authenticated;
grant select, insert, update, delete on public.eliminazioni_definitive_clienti to service_role;

alter table public.profiles enable row level security;
alter table public.schede enable row level security;
alter table public.checks enable row level security;
alter table public.messaggi enable row level security;
alter table public.notifiche_dispositivi enable row level security;
create table if not exists public.notifiche_coach_log (
  id uuid primary key default gen_random_uuid(),
  chiave text not null unique check (char_length(chiave) between 1 and 300),
  cliente_id uuid not null references public.profiles(id) on delete cascade,
  tipo text not null check (tipo in ('messaggio', 'peso', 'feedback-macro')),
  riferimento text not null check (char_length(riferimento) between 1 and 200),
  tentativi integer not null default 0 check (tentativi >= 0),
  push_esito jsonb,
  push_inviata_at timestamptz,
  completata_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

-- Notifica nuovo cliente separata: claim anti-duplicati ed esito
-- banner richiesta approvazione. Solo service_role vi accede;
-- vedi migrazione dedicata per GRANT e rimozione completa.
create table if not exists public.notifiche_nuovo_cliente_log (
  id uuid primary key default gen_random_uuid(),
  cliente_id uuid not null unique references public.profiles(id) on delete cascade,
  chiave text not null unique check (char_length(chiave) between 1 and 300),
  tentativi integer not null default 0 check (tentativi >= 0),
  push_esito jsonb,
  push_inviata_at timestamptz,
  completata_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

-- Promemoria peso separato: assegnazioni coach (giorno settimana
-- 1=lunedì..7=domenica, ora 06:00/14:00/20:00) e log
-- anti-duplicati del cron. RPC candidati e rimozione completa:
-- migrazione 20261219_promemoria_peso_separato.sql.
create table if not exists public.promemoria_peso_clienti (
  id uuid primary key default gen_random_uuid(),
  cliente_id uuid not null references public.profiles(id) on delete cascade,
  giorno smallint not null check (giorno between 1 and 7),
  ora text not null check (ora in ('06:00', '14:00', '20:00')),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (cliente_id, giorno, ora)
);
create index if not exists promemoria_peso_clienti_giorno_ora_idx
  on public.promemoria_peso_clienti (giorno, ora);
create table if not exists public.promemoria_peso_log (
  id uuid primary key default gen_random_uuid(),
  cliente_id uuid not null references public.profiles(id) on delete cascade,
  data_invito date not null,
  giorno smallint not null check (giorno between 1 and 7),
  ora text not null check (ora in ('06:00', '14:00', '20:00')),
  chiave text not null unique,
  testo text not null check (char_length(testo) between 1 and 4000),
  messaggio_id uuid references public.messaggi(id) on delete set null,
  tentativi integer not null default 0 check (tentativi >= 0),
  push_esito jsonb,
  push_inviata_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (cliente_id, data_invito, ora)
);
create index if not exists promemoria_peso_log_retry_idx
  on public.promemoria_peso_log (data_invito, ora)
  where push_inviata_at is null;

-- Notifica coach 20 minuti prima del check separata: claim
-- anti-duplicati ed esito banner. Solo service_role vi accede;
-- vedi migrazione dedicata per RPC candidati e rimozione.
-- Origine: 20261219_notifica_coach_check_20_separata.sql,
-- 20261219_notifica_coach_check_20_nome_manuale.sql,
-- 20261219_notifica_coach_check_20_riparazione.sql (funzione candidati finale sotto).
create table if not exists public.notifica_coach_check_20_log (
  id uuid primary key default gen_random_uuid(),
  soggetto_chiave text not null
    check (char_length(soggetto_chiave) between 1 and 200),
  cliente_id uuid references public.profiles(id) on delete cascade,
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

-- Dispositivi dedicati notifica coach check 20: specchio della
-- subscription coach, separato dalla campanella condivisa così
-- logout/app chiusa/cambio account non lo cancellano. Solo
-- service_role; vedi migrazione app_chiusa per backfill/rimozione.
-- Origine: 20261219_notifica_coach_check_20_app_chiusa.sql.
create table if not exists public.notifica_coach_check_20_dispositivi (
  coach_id uuid not null references public.profiles(id) on delete cascade,
  dispositivo_id text not null
    check (char_length(dispositivo_id) between 8 and 100),
  attive boolean not null default false,
  endpoint text unique,
  p256dh text,
  auth text,
  user_agent text,
  ultimo_errore text,
  ultimo_invio_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  primary key (coach_id, dispositivo_id),
  check (
    (attive and endpoint is not null and p256dh is not null and auth is not null)
    or (endpoint is null and p256dh is null and auth is null)
    or (attive and endpoint is null)
  )
);
create index if not exists notifica_coach_check_20_dispositivi_attivi_idx
  on public.notifica_coach_check_20_dispositivi (coach_id)
  where attive and endpoint is not null;

-- Push fine recupero timer Allenamento separata: una riga per
-- avvio, scadenza e stato; rotta propria programma/annulla/segna
-- suonato, waiter attendi invia puntuale, cron solo recupero dovuto.
-- Vedi migrazione 20261222_notifica_timer_allenamento.sql.
create table if not exists public.notifica_timer_allenamento (
  id uuid primary key default gen_random_uuid(),
  chiave uuid not null unique,
  account_id uuid not null references public.profiles(id) on delete cascade,
  dispositivo_id text not null
    check (char_length(dispositivo_id) between 8 and 100),
  ruolo text not null check (ruolo in ('cliente', 'coach')),
  scadenza_at timestamptz not null,
  stato text not null default 'programmata'
    check (stato in (
      'programmata', 'invio', 'inviata', 'annullata',
      'suonato-in-app', 'fallita', 'scaduta'
    )),
  tentativi integer not null default 0 check (tentativi >= 0),
  push_esito jsonb,
  push_inviata_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index if not exists notifica_timer_allenamento_scadenza_idx
  on public.notifica_timer_allenamento (scadenza_at)
  where stato in ('programmata', 'invio');
create unique index if not exists notifica_timer_allenamento_attiva_idx
  on public.notifica_timer_allenamento (account_id, dispositivo_id)
  where stato in ('programmata', 'invio');

alter table public.appuntamenti_calendario_coach enable row level security;
alter table public.promemoria_check_log enable row level security;
alter table public.notifiche_coach_log enable row level security;
alter table public.notifiche_nuovo_cliente_log enable row level security;
alter table public.promemoria_peso_clienti enable row level security;
alter table public.promemoria_peso_log enable row level security;
alter table public.notifica_coach_check_20_log enable row level security;
alter table public.notifica_coach_check_20_dispositivi enable row level security;
alter table public.notifica_timer_allenamento enable row level security;
drop policy if exists "notifica timer proprie" on public.notifica_timer_allenamento;
create policy "notifica timer proprie" on public.notifica_timer_allenamento
  for all using (account_id = auth.uid()) with check (account_id = auth.uid());
revoke all on public.notifica_timer_allenamento from public, anon;
grant select, insert, update, delete on public.notifica_timer_allenamento to authenticated;
grant select, insert, update, delete on public.notifica_timer_allenamento to service_role;
drop policy if exists "promemoria peso solo coach" on public.promemoria_peso_clienti;
create policy "promemoria peso solo coach" on public.promemoria_peso_clienti
  for all using (public.is_coach()) with check (public.is_coach());
revoke all on public.promemoria_peso_clienti from public, anon;
grant select, insert, update, delete on public.promemoria_peso_clienti to authenticated;
grant select, insert, update, delete on public.promemoria_peso_clienti to service_role;
revoke all on public.promemoria_peso_log from public, anon, authenticated;
grant select, insert, update, delete on public.promemoria_peso_log to service_role;
revoke all on public.notifica_coach_check_20_log from public, anon, authenticated;
grant select, insert, update, delete on public.notifica_coach_check_20_log to service_role;
revoke all on public.notifica_coach_check_20_dispositivi from public, anon, authenticated;
grant select, insert, update, delete on public.notifica_coach_check_20_dispositivi to service_role;
revoke all on public.notifiche_coach_log from public, anon, authenticated;
grant select, insert, update, delete on public.notifiche_coach_log to service_role;
revoke all on public.promemoria_check_log from public, anon, authenticated;
grant select, insert, update, delete on public.promemoria_check_log to service_role;
-- Avviso solo-coach calendario: il coach legge il log promemoria.
drop policy if exists "promemoria log lettura coach" on public.promemoria_check_log;
create policy "promemoria log lettura coach" on public.promemoria_check_log
  for select using (public.is_coach());
grant select on public.promemoria_check_log to authenticated;
drop policy if exists "appuntamenti calendario solo coach" on public.appuntamenti_calendario_coach;
create policy "appuntamenti calendario solo coach" on public.appuntamenti_calendario_coach
  for all using (public.is_coach()) with check (public.is_coach());
revoke all on public.appuntamenti_calendario_coach from public, anon;
grant select, insert, update, delete on public.appuntamenti_calendario_coach to authenticated;
grant select, insert, update, delete on public.appuntamenti_calendario_coach to service_role;
revoke all on public.notifiche_nuovo_cliente_log from public, anon, authenticated;
grant select, insert, update, delete on public.notifiche_nuovo_cliente_log to service_role;

-- BOOTSTRAP COACH (dopo la prima registrazione, da SQL Editor):
--   update public.profiles set ruolo = 'coach', stato = 'approved'
--   where email = 'vcecora@gmail.com';
-- La registrazione dall'app crea sempre cliente pending: nessuna
-- auto-promozione è possibile dal client.

-- Dispositivi notifiche: cliente proprio + coach legge/aggiorna
-- esito push (migrazione 20261218_messaggio_coach_push.sql).
drop policy if exists "dispositivi propri cliente approvato" on public.notifiche_dispositivi;
create policy "dispositivi propri cliente approvato" on public.notifiche_dispositivi
  for all using (
    cliente_id = auth.uid() and public.is_cliente_approvato(cliente_id)
  )
  with check (
    cliente_id = auth.uid() and public.is_cliente_approvato(cliente_id)
  );
drop policy if exists "dispositivi coach legge aggiorna" on public.notifiche_dispositivi;
create policy "dispositivi coach legge aggiorna" on public.notifiche_dispositivi
  for select using (public.is_coach());
drop policy if exists "dispositivi coach aggiorna esito" on public.notifiche_dispositivi;
create policy "dispositivi coach aggiorna esito" on public.notifiche_dispositivi
  for update using (public.is_coach()) with check (public.is_coach());
grant select, insert, update, delete on public.notifiche_dispositivi to authenticated;
grant select, insert, update, delete on public.notifiche_dispositivi to service_role;
grant select, insert, update, delete on public.messaggi to authenticated;
grant select, insert, update, delete on public.messaggi to service_role;
-- Campanella coach: propri dispositivi come il cliente i suoi
-- (guardia/trigger aggiornati nella migrazione notifiche coach).
drop policy if exists "dispositivi propri coach" on public.notifiche_dispositivi;
create policy "dispositivi propri coach" on public.notifiche_dispositivi
  for all using (
    cliente_id = auth.uid() and public.is_coach()
  )
  with check (
    cliente_id = auth.uid() and public.is_coach()
  );

-- ==================================================================
-- CONSOLIDAMENTO FINALE (audit21 punto 17)
-- Oggetti che prima esistevano solo nelle migrazioni: tabelle log
-- mancanti, indici, funzioni finali, trigger, policy base e GRANT.
-- Ogni definizione è unica e annotata con la migrazione di origine.
-- ==================================================================

-- Colonne/vincoli finali profiles (idempotenti anche su checkpoint).
alter table public.profiles
  add column if not exists sesso text check (sesso in ('Uomo','Donna'));
alter table public.profiles drop constraint if exists profiles_stato_check;
alter table public.profiles
  add constraint profiles_stato_check
  check (stato in ('pending', 'approved', 'disabled',
                    'trashed:pending', 'trashed:approved', 'trashed:disabled'));

-- Tabella finale da 20261220_notifica_nuova_programmazione_separata.sql
create table if not exists public.notifica_nuova_programmazione_log (
  id uuid primary key default gen_random_uuid(),
  chiave uuid not null unique,
  coach_id uuid not null references public.profiles(id) on delete cascade,
  cliente_id uuid not null references public.profiles(id) on delete cascade,
  scheda_id uuid not null references public.schede(id) on delete cascade,
  messaggio_id uuid references public.messaggi(id) on delete set null,
  tentativi integer not null default 0 check (tentativi >= 0),
  push_esito jsonb,
  push_inviata_at timestamptz,
  completata_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

alter table public.notifica_nuova_programmazione_log enable row level security;

-- Tabella finale da 20261220_numerino_coach_cliente.sql
create table if not exists public.numerino_coach_stato (
  coach_id uuid primary key,
  feedback_visti_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

alter table public.numerino_coach_stato enable row level security;

-- Indice finale da 20261218_notifiche_controllo_360.sql
create index if not exists checks_cliente_created_idx
  on public.checks (cliente_id, created_at, id);

-- Indice finale da 20261218_notifiche_controllo_360.sql
create unique index if not exists messaggi_chiave_idempotenza_unica
  on public.messaggi (chiave_idempotenza)
  where chiave_idempotenza is not null;

-- Indice finale da 20261218_notifiche_controllo_360.sql
create index if not exists messaggi_cliente_created_idx
  on public.messaggi (cliente_id, created_at, id);

-- Indice finale da 20261220_notifica_nuova_programmazione_separata.sql
create index if not exists notifica_nuova_programmazione_incomplete_idx
  on public.notifica_nuova_programmazione_log (updated_at)
  where completata_at is null;

-- Indice finale da 20261218_notifiche_coach.sql
create index if not exists notifiche_coach_log_cliente_idx
  on public.notifiche_coach_log (cliente_id, created_at desc);

-- Indice finale da 20261218_notifiche_da_zero.sql
create index if not exists notifiche_dispositivi_attivi_idx
  on public.notifiche_dispositivi (cliente_id)
  where attive = true and endpoint is not null;

-- Indice finale da 20261218_notifica_nuovo_cliente.sql
create index if not exists notifiche_nuovo_cliente_log_incomplete_idx
  on public.notifiche_nuovo_cliente_log (updated_at)
  where completata_at is null;

-- Indice finale da 20261218_promemoria_check_separato.sql
create index if not exists promemoria_check_log_retry_idx
  on public.promemoria_check_log (data_check)
  where push_inviata_at is null;

-- Indice finale da 20261218_notifiche_controllo_360.sql
create index if not exists schede_cliente_updated_idx
  on public.schede (cliente_id, updated_at, id);

-- Funzione finale da 20261218_audit_notifiche.sql
create or replace function public.endpoint_push_valido_sql(endpoint text)
returns boolean
language sql
immutable
as $$
  select endpoint ~* '^https://(fcm\.googleapis\.com|updates\.push\.services\.mozilla\.com|([a-z0-9-]+\.)*push\.apple\.com|([a-z0-9-]+\.)*notify\.windows\.com)(:443)?(/[^[:space:]#]*)?$'
    and char_length(endpoint) between 20 and 2000;
$$;

-- Funzione finale da 20261218_calendario_nome_non_registrato.sql
create or replace function public.associa_appuntamento_calendario_registrazione()
returns trigger
language plpgsql
security definer
set search_path = public, pg_temp
as $$
declare
  nome_norm text := public.nome_calendario_normalizzato(new.nome);
begin
  if new.ruolo <> 'cliente'
     or coalesce(new.stato, '') like 'trashed%'
     or nome_norm = ''
     or position(' ' in nome_norm) = 0 then
    return new;
  end if;


  if exists (
    select 1 from public.profiles p
    where p.id <> new.id
      and p.ruolo = 'cliente'
      and coalesce(p.stato, '') not like 'trashed%'
      and public.nome_calendario_normalizzato(p.nome) = nome_norm
  ) then
    return new;
  end if;

  update public.appuntamenti_calendario_coach a
  set cliente_id = new.id,
      updated_at = now()
  where a.cliente_id is null
    and a.nome_normalizzato = nome_norm
    and not exists (
      select 1 from public.appuntamenti_calendario_coach altra
      where altra.cliente_id = new.id
    );

  return new;
end;
$$;

-- Funzione finale da 20261218_notifiche_grant_service_role.sql
create or replace function public.consuma_richiesta_notifiche()
returns boolean
language plpgsql
security definer
set search_path = public
as $$
declare
  consumata boolean;
begin
  update public.profiles
  set richiedi_notifiche = false
  where id = auth.uid()
    and ruolo = 'cliente'
    and stato = 'approved'
    and richiedi_notifiche = true
  returning true into consumata;
  return coalesce(consumata, false);
end;
$$;

-- Funzione finale da 20261218_audit_notifiche.sql
create or replace function public.guardia_check_insert()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  if auth.uid() is null then
    return new;
  end if;
  if not public.is_coach() then
    if not public.is_cliente_approvato(auth.uid()) then
      raise exception 'Check non consentito';
    end if;
    new.cliente_id := auth.uid();
    new.letto := false;
    new.risposta := null;
    new.risposta_at := null;
  end if;
  if new.peso is not null and (new.peso < 20 or new.peso > 400) then
    raise exception 'Peso non valido';
  end if;
  if char_length(coalesce(new.note, '')) > 4000 then
    raise exception 'Nota troppo lunga';
  end if;
  return new;
end;
$$;

-- Funzione finale da 20261218_audit_notifiche.sql
create or replace function public.guardia_check_update()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  if auth.uid() is null then
    return new;
  end if;
  if not public.is_coach()
     or new.id <> old.id or new.cliente_id <> old.cliente_id
     or new.peso is distinct from old.peso
     or new.note is distinct from old.note
     or new.created_at is distinct from old.created_at then
    raise exception 'Check non modificabile';
  end if;
  return new;
end;
$$;

-- Funzione finale da 20261218_audit_notifiche.sql
create or replace function public.guardia_messaggio_insert()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  if char_length(trim(coalesce(new.testo, ''))) < 1
     or char_length(new.testo) > 4000 then
    raise exception 'Messaggio non valido';
  end if;
  if auth.uid() is null then
    return new;
  end if;
  if public.is_coach() then
    if new.autore <> 'coach' then
      raise exception 'Autore messaggio non valido';
    end if;
    if new.chiave_idempotenza is not null
       and new.chiave_idempotenza !~ '^[0-9a-f]{8}-[0-9a-f]{4}-[1-5][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$' then
      raise exception 'Chiave messaggio non valida';
    end if;
    new.letto := false;
    new.push_esito := null;
    new.push_completata_at := null;
    return new;
  end if;
  if not public.is_cliente_approvato(auth.uid()) then
    raise exception 'Messaggio non consentito';
  end if;
  new.cliente_id := auth.uid();
  new.autore := 'cliente';
  new.letto := false;
  new.chiave_idempotenza := null;
  new.push_esito := null;
  new.push_completata_at := null;
  return new;
end;
$$;

-- Funzione finale da 20261218_audit_notifiche.sql
create or replace function public.guardia_messaggio_update()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  if auth.uid() is null then
    return new;
  end if;
  if new.id <> old.id or new.cliente_id <> old.cliente_id
     or new.autore <> old.autore or new.testo <> old.testo
     or new.chiave_idempotenza is distinct from old.chiave_idempotenza
     or new.created_at is distinct from old.created_at
     or new.push_esito is distinct from old.push_esito
     or new.push_completata_at is distinct from old.push_completata_at then
    raise exception 'Messaggio non modificabile';
  end if;
  if public.is_coach() then
    return new;
  end if;
  if old.cliente_id = auth.uid() and old.autore = 'coach' and new.letto = true then
    return new;
  end if;
  raise exception 'Messaggio non modificabile';
end;
$$;

-- Funzione finale da 20261218_audit_notifiche.sql
create or replace function public.guardia_notifiche_dispositivo()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  if new.endpoint is not null then
    if not public.endpoint_push_valido_sql(new.endpoint)
       or char_length(coalesce(new.p256dh, '')) not between 80 and 120
       or char_length(coalesce(new.auth, '')) not between 20 and 100 then
      raise exception 'Subscription push non valida';
    end if;
  end if;
  if char_length(coalesce(new.user_agent, '')) > 300 then
    raise exception 'User agent non valido';
  end if;
  if auth.uid() is null then
    return new;
  end if;
  if public.is_coach() then
    if new.cliente_id = auth.uid() then
      return new;
    end if;
    if tg_op = 'UPDATE'
       and new.cliente_id = old.cliente_id
       and new.dispositivo_id = old.dispositivo_id
       and new.attive = old.attive
       and new.user_agent is not distinct from old.user_agent
       and new.created_at is not distinct from old.created_at
       and (
         (new.endpoint is not distinct from old.endpoint
          and new.p256dh is not distinct from old.p256dh
          and new.auth is not distinct from old.auth)
         or (new.endpoint is null and new.p256dh is null and new.auth is null)
       ) then
      return new;
    end if;
    raise exception 'Dispositivo notifiche non consentito';
  end if;
  if auth.uid() <> new.cliente_id or not public.is_cliente_approvato(new.cliente_id) then
    raise exception 'Dispositivo notifiche non consentito';
  end if;
  return new;
end;
$$;

-- Funzione finale da 20261218_audit_notifiche.sql
create or replace function public.guardia_profilo_insert()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin


  if auth.uid() is not null then
    new.id := auth.uid();
    new.ruolo := 'cliente';
    new.stato := 'pending';
    new.richiedi_notifiche := true;
    new.notifiche_richiesta_token := null;
    new.notifiche_richiesta_scadenza := null;
    new.programmazione_da_sviluppare := false;
    new.ultimo_accesso := null;
    if char_length(coalesce(new.nome, '')) > 200 then
      raise exception 'Nome non valido';
    end if;
  end if;
  return new;
end;
$$;

-- Funzione finale da 20261218_audit_notifiche.sql
create or replace function public.guardia_profilo_update()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  if auth.uid() is null then
    return new;
  end if;
  if public.is_coach() and old.id <> auth.uid() then
    if old.ruolo <> 'cliente'
       or new.id <> old.id
       or new.email <> old.email
       or new.ruolo <> old.ruolo
       or new.created_at is distinct from old.created_at
       or new.richiedi_notifiche is distinct from old.richiedi_notifiche
       or new.notifiche_richiesta_token is distinct from old.notifiche_richiesta_token
       or new.notifiche_richiesta_scadenza is distinct from old.notifiche_richiesta_scadenza
       or new.ultimo_accesso is distinct from old.ultimo_accesso then
      raise exception 'Aggiornamento profilo non consentito';
    end if;
    if char_length(coalesce(new.nome, '')) > 200 then
      raise exception 'Nome non valido';
    end if;
    return new;
  end if;


  if old.id = auth.uid()
     and new.id = old.id and new.email = old.email
     and new.nome is not distinct from old.nome
     and new.ruolo = old.ruolo and new.stato = old.stato
     and new.programmazione_da_sviluppare = old.programmazione_da_sviluppare
     and new.created_at is not distinct from old.created_at then
    if new.richiedi_notifiche = old.richiedi_notifiche
       and new.notifiche_richiesta_token is not distinct from old.notifiche_richiesta_token
       and new.notifiche_richiesta_scadenza is not distinct from old.notifiche_richiesta_scadenza then
      return new;
    end if;
    if old.ruolo = 'cliente' and old.stato = 'approved'
       and new.ultimo_accesso is not distinct from old.ultimo_accesso
       and (
         (new.richiedi_notifiche = true
          and new.notifiche_richiesta_token is not null
          and new.notifiche_richiesta_scadenza > now())
         or (new.richiedi_notifiche = false
          and new.notifiche_richiesta_token is null
          and new.notifiche_richiesta_scadenza is null)
       ) then
      return new;
    end if;
  end if;
  raise exception 'Aggiornamento profilo non consentito';
end;
$$;

-- Funzione finale da 20261218_audit_notifiche.sql, con chiavi
-- settimana assolute audit21 (migrazione 20261225_audit21_cicli_settimane.sql).
create or replace function public.guardia_scheda_cliente()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
declare
  fusi jsonb;
  programmi_fusi jsonb;
  programma jsonb;
  programma_nuovo jsonb;
  esercizi_fusi jsonb;
  esercizio jsonb;
  esercizio_nuovo jsonb;
  settimane_pulite jsonb;
  settimana_chiave text;
  settimana_valore jsonb;
  i integer;
  j integer;
  chiave text;
begin
  if auth.uid() is null or public.is_coach() then
    return new;
  end if;
  if auth.uid() <> old.cliente_id or not public.is_cliente_approvato(old.cliente_id) then
    raise exception 'Scheda non modificabile';
  end if;
  if pg_column_size(coalesce(new.dati, '{}'::jsonb)) > 2097152 then
    raise exception 'Scheda troppo grande';
  end if;

  new.id := old.id;
  new.cliente_id := old.cliente_id;
  new.created_at := old.created_at;
  new.updated_at := now();
  fusi := coalesce(old.dati, '{}'::jsonb);

  foreach chiave in array array[
    'diarioAlimentare', 'diarioAlimentareMeta',
    'alimentiPersonalizzati', 'giornateAlimentari', 'feedbackMacro'
  ] loop
    if coalesce(new.dati, '{}'::jsonb) ? chiave
       and pg_column_size(new.dati -> chiave) <= 1048576
       and (
         (chiave in ('diarioAlimentare', 'diarioAlimentareMeta')
           and jsonb_typeof(new.dati -> chiave) = 'object')
         or (chiave in ('alimentiPersonalizzati', 'giornateAlimentari', 'feedbackMacro')
           and jsonb_typeof(new.dati -> chiave) = 'array')
       ) then
      fusi := jsonb_set(fusi, array[chiave], new.dati -> chiave, true);
    end if;
  end loop;

  if jsonb_typeof(old.dati -> 'programmi') = 'array'
     and jsonb_typeof(new.dati -> 'programmi') = 'array'
     and jsonb_array_length(old.dati -> 'programmi') = jsonb_array_length(new.dati -> 'programmi') then
    programmi_fusi := old.dati -> 'programmi';
    for i in 0 .. jsonb_array_length(programmi_fusi) - 1 loop
      programma := programmi_fusi -> i;
      programma_nuovo := new.dati -> 'programmi' -> i;
      if jsonb_typeof(programma_nuovo -> 'noteGenerali') = 'array'
         and pg_column_size(programma_nuovo -> 'noteGenerali') <= 262144 then
        programma := jsonb_set(programma, array['noteGenerali'], programma_nuovo -> 'noteGenerali', true);
      end if;
      if jsonb_typeof(programma -> 'esercizi') = 'array'
         and jsonb_typeof(programma_nuovo -> 'esercizi') = 'array'
         and jsonb_array_length(programma -> 'esercizi') = jsonb_array_length(programma_nuovo -> 'esercizi') then
        esercizi_fusi := programma -> 'esercizi';
        for j in 0 .. jsonb_array_length(esercizi_fusi) - 1 loop
          esercizio := esercizi_fusi -> j;
          esercizio_nuovo := programma_nuovo -> 'esercizi' -> j;
          foreach chiave in array array['kg', 'repChiuse'] loop
            if esercizio_nuovo ? chiave
               and jsonb_typeof(esercizio_nuovo -> chiave) in ('string', 'number')
               and char_length(esercizio_nuovo ->> chiave) <= 100 then
              esercizio := jsonb_set(esercizio, array[chiave], esercizio_nuovo -> chiave, true);
            end if;
          end loop;
          if jsonb_typeof(esercizio_nuovo -> 'settimane') = 'object'
             and pg_column_size(esercizio_nuovo -> 'settimane') <= 131072 then
            settimane_pulite := '{}'::jsonb;
            for settimana_chiave, settimana_valore in
              select * from jsonb_each(esercizio_nuovo -> 'settimane')
            loop
              if settimana_chiave ~ '^[0-9]{1,4}$'
                 and jsonb_typeof(settimana_valore) = 'object' then
                settimane_pulite := jsonb_set(
                  settimane_pulite,
                  array[settimana_chiave],
                  jsonb_strip_nulls(jsonb_build_object(
                    'kg', case when jsonb_typeof(settimana_valore -> 'kg') in ('string', 'number')
                               and char_length(settimana_valore ->> 'kg') <= 100
                          then settimana_valore -> 'kg' end,
                    'repChiuse', case when jsonb_typeof(settimana_valore -> 'repChiuse') in ('string', 'number')
                               and char_length(settimana_valore ->> 'repChiuse') <= 100
                          then settimana_valore -> 'repChiuse' end
                  )),
                  true
                );
              end if;
            end loop;
            esercizio := jsonb_set(esercizio, array['settimane'], settimane_pulite, true);
          end if;
          esercizi_fusi := jsonb_set(esercizi_fusi, array[j::text], esercizio, false);
        end loop;
        programma := jsonb_set(programma, array['esercizi'], esercizi_fusi, true);
      end if;
      programmi_fusi := jsonb_set(programmi_fusi, array[i::text], programma, false);
    end loop;
    fusi := jsonb_set(fusi, array['programmi'], programmi_fusi, true);
  end if;

  new.dati := fusi;
  return new;
end;
$$;

-- Funzione finale da 20261222_cestino_e_ultima_scheda_date_reali.sql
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

-- Funzione finale da 20261218_notifiche_controllo_360.sql
create or replace function public.prendi_richiesta_notifiche(token_input uuid)
returns boolean
language plpgsql
security definer
set search_path = public
as $$
declare
  presa boolean;
begin
  if token_input is null then return false; end if;
  update public.profiles
  set notifiche_richiesta_token = token_input,
      notifiche_richiesta_scadenza = now() + interval '10 minutes'
  where id = auth.uid()
    and ruolo = 'cliente'
    and stato = 'approved'
    and richiedi_notifiche = true
    and (
      notifiche_richiesta_token = token_input
      or notifiche_richiesta_scadenza is null
      or notifiche_richiesta_scadenza < now()
    )
  returning true into presa;
  return coalesce(presa, false);
end;
$$;

-- Funzione finale da 20261222_cestino_e_ultima_scheda_date_reali.sql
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

-- Funzione finale da 20261219_promemoria_peso_separato.sql
create or replace function public.promemoria_peso_candidati(
  giorno_target smallint,
  ora_target text
)
returns table (
  cliente_id uuid,
  giorno smallint,
  ora text
)
language sql
security definer
stable
set search_path = public
as $$
  select
    p.id as cliente_id,
    a.giorno,
    a.ora
  from public.promemoria_peso_clienti a
  join public.profiles p on p.id = a.cliente_id
  where p.ruolo = 'cliente'
    and p.stato = 'approved'
    and a.giorno = giorno_target
    and a.ora = ora_target
  order by p.id;
$$;

-- Funzione finale da 20261222_cestino_e_ultima_scheda_date_reali.sql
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

-- Funzione finale da 20261222_cestino_e_ultima_scheda_date_reali.sql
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

-- Funzione finale da 20261221_pulizia_frammenti_eliminati.sql
create or replace function public.pulizia_frammenti_eliminati()
returns jsonb
language plpgsql
security definer
set search_path = public, pg_temp
as $$
declare
  conteggi jsonb := '{}'::jsonb;
  totale integer := 0;
  n integer := 0;
begin

  perform pg_advisory_xact_lock(
    hashtext('pulizia_frammenti_eliminati')
  );



  if to_regclass('public.notifica_nuova_programmazione_log') is not null then
    execute $sql$
      delete from public.notifica_nuova_programmazione_log l
      where not exists (
              select 1 from public.profiles p where p.id = l.cliente_id
            )
         or not exists (
              select 1 from public.profiles p where p.id = l.coach_id
            )
         or not exists (
              select 1 from public.schede s where s.id = l.scheda_id
            )
    $sql$;
    get diagnostics n = row_count;
    conteggi := conteggi || jsonb_build_object(
      'notifica_nuova_programmazione_log', n);
    totale := totale + n;
  end if;



  delete from public.schede s
  where coalesce(s.dati ->> 'cestinata', 'false') <> 'true'
    and (
      s.cliente_id is null
      or not exists (
        select 1 from public.profiles p where p.id = s.cliente_id
      )
    );
  get diagnostics n = row_count;
  conteggi := conteggi || jsonb_build_object('schede', n);
  totale := totale + n;

  delete from public.checks c
  where c.cliente_id is null
     or not exists (
       select 1 from public.profiles p where p.id = c.cliente_id
     );
  get diagnostics n = row_count;
  conteggi := conteggi || jsonb_build_object('checks', n);
  totale := totale + n;



  delete from public.promemoria_check_log l
  where not exists (
    select 1 from public.profiles p where p.id = l.cliente_id
  );
  get diagnostics n = row_count;
  conteggi := conteggi || jsonb_build_object('promemoria_check_log', n);
  totale := totale + n;

  delete from public.promemoria_peso_log l
  where not exists (
    select 1 from public.profiles p where p.id = l.cliente_id
  );
  get diagnostics n = row_count;
  conteggi := conteggi || jsonb_build_object('promemoria_peso_log', n);
  totale := totale + n;

  delete from public.promemoria_peso_clienti a
  where not exists (
    select 1 from public.profiles p where p.id = a.cliente_id
  );
  get diagnostics n = row_count;
  conteggi := conteggi || jsonb_build_object('promemoria_peso_clienti', n);
  totale := totale + n;

  delete from public.notifiche_coach_log l
  where not exists (
    select 1 from public.profiles p where p.id = l.cliente_id
  );
  get diagnostics n = row_count;
  conteggi := conteggi || jsonb_build_object('notifiche_coach_log', n);
  totale := totale + n;

  delete from public.notifiche_nuovo_cliente_log l
  where not exists (
    select 1 from public.profiles p where p.id = l.cliente_id
  );
  get diagnostics n = row_count;
  conteggi := conteggi || jsonb_build_object(
    'notifiche_nuovo_cliente_log', n);
  totale := totale + n;

  delete from public.notifiche_dispositivi d
  where not exists (
    select 1 from public.profiles p where p.id = d.cliente_id
  );
  get diagnostics n = row_count;
  conteggi := conteggi || jsonb_build_object('notifiche_dispositivi', n);
  totale := totale + n;

  delete from public.notifica_coach_check_20_dispositivi d
  where not exists (
    select 1 from public.profiles p where p.id = d.coach_id
  );
  get diagnostics n = row_count;
  conteggi := conteggi || jsonb_build_object(
    'notifica_coach_check_20_dispositivi', n);
  totale := totale + n;




  delete from public.appuntamenti_calendario_coach a
  where (
          a.cliente_id is not null
          and not exists (
            select 1 from public.profiles p where p.id = a.cliente_id
          )
        )
     or (a.cliente_id is null and a.nome_calendario is null);
  get diagnostics n = row_count;
  conteggi := conteggi || jsonb_build_object(
    'appuntamenti_calendario_coach', n);
  totale := totale + n;



  delete from public.notifica_coach_check_20_log l
  where l.cliente_id is not null
    and not exists (
      select 1 from public.profiles p where p.id = l.cliente_id
    );
  get diagnostics n = row_count;
  conteggi := conteggi || jsonb_build_object(
    'notifica_coach_check_20_log', n);
  totale := totale + n;

  delete from public.messaggi m
  where not exists (
    select 1 from public.profiles p where p.id = m.cliente_id
  );
  get diagnostics n = row_count;
  conteggi := conteggi || jsonb_build_object('messaggi', n);
  totale := totale + n;


  if to_regclass('public.numerino_coach_stato') is not null then
    execute $sql$
      delete from public.numerino_coach_stato s
      where not exists (
        select 1 from public.profiles p where p.id = s.coach_id
      )
    $sql$;
    get diagnostics n = row_count;
    conteggi := conteggi || jsonb_build_object('numerino_coach_stato', n);
    totale := totale + n;
  end if;



  update public.promemoria_check_log l
  set messaggio_id = null
  where l.messaggio_id is not null
    and not exists (
      select 1 from public.messaggi m where m.id = l.messaggio_id
    );
  get diagnostics n = row_count;
  conteggi := conteggi || jsonb_build_object(
    'promemoria_check_log_messaggio_id', n);
  totale := totale + n;

  update public.promemoria_peso_log l
  set messaggio_id = null
  where l.messaggio_id is not null
    and not exists (
      select 1 from public.messaggi m where m.id = l.messaggio_id
    );
  get diagnostics n = row_count;
  conteggi := conteggi || jsonb_build_object(
    'promemoria_peso_log_messaggio_id', n);
  totale := totale + n;

  if to_regclass('public.notifica_nuova_programmazione_log') is not null then
    execute $sql$
      update public.notifica_nuova_programmazione_log l
      set messaggio_id = null
      where l.messaggio_id is not null
        and not exists (
          select 1 from public.messaggi m where m.id = l.messaggio_id
        )
    $sql$;
    get diagnostics n = row_count;
    conteggi := conteggi || jsonb_build_object(
      'notifica_nuova_programmazione_log_messaggio_id', n);
    totale := totale + n;
  end if;

  return conteggi || jsonb_build_object('totale', totale);
end;
$$;

-- Funzione finale da 20261218_audit_notifiche.sql
create or replace function public.richiedi_notifiche_dopo_riapprovazione()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  if (old.stato = 'disabled' or old.stato like 'trashed:%')
     and new.stato = 'approved' and new.ruolo = 'cliente' then
    new.richiedi_notifiche := true;
    new.notifiche_richiesta_token := null;
    new.notifiche_richiesta_scadenza := null;
  end if;
  return new;
end;
$$;

-- Funzione finale da 20261218_audit_notifiche.sql
create or replace function public.rispondi_richiesta_notifiche(token_input uuid)
returns boolean
language plpgsql
security definer
set search_path = public
as $$
declare
  consumata boolean;
begin
  if token_input is null then return false; end if;
  update public.profiles
  set richiedi_notifiche = false,
      notifiche_richiesta_token = null,
      notifiche_richiesta_scadenza = null
  where id = auth.uid()
    and ruolo = 'cliente'
    and stato = 'approved'
    and richiedi_notifiche = true
    and notifiche_richiesta_token = token_input
    and notifiche_richiesta_scadenza > now()
  returning true into consumata;
  return coalesce(consumata, false);
end;
$$;

-- Funzione finale da 20261218_notifiche_controllo_360.sql
create or replace function public.segna_messaggi_letti(ids_input uuid[])
returns integer
language plpgsql
security definer
set search_path = public
as $$
declare
  aggiornati integer;
begin
  if not public.is_cliente_approvato(auth.uid()) then
    return 0;
  end if;
  update public.messaggi
  set letto = true
  where cliente_id = auth.uid()
    and autore = 'coach'
    and letto = false
    and id = any(coalesce(ids_input, array[]::uuid[]));
  get diagnostics aggiornati = row_count;
  return aggiornati;
end;
$$;

-- Funzione finale da 20261218_notifiche_controllo_360.sql
create or replace function public.segna_presenza()
returns boolean
language plpgsql
security definer
set search_path = public
as $$
declare
  aggiornata boolean;
begin
  update public.profiles
  set ultimo_accesso = now()
  where id = auth.uid()
    and stato = 'approved'
    and ruolo in ('cliente', 'coach')
  returning true into aggiornata;
  return coalesce(aggiornata, false);
end;
$$;

-- Funzione finale da 20261218_notifiche_coach.sql
create or replace function public.spegni_subscription_non_approvato()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  if new.stato <> 'approved' or new.ruolo not in ('cliente', 'coach') then
    if to_regclass('public.notifiche_dispositivi') is not null then
      update public.notifiche_dispositivi
      set attive = false, endpoint = null, p256dh = null, auth = null,
          updated_at = now()
      where cliente_id = new.id and (attive = true or endpoint is not null);
    end if;
  end if;
  return new;
end;
$$;

-- Trigger finale da 20261218_notifiche_controllo_360.sql
drop trigger if exists profiles_guardia_insert on public.profiles;
create trigger profiles_guardia_insert
  before insert on public.profiles
  for each row execute function public.guardia_profilo_insert();

-- Trigger finale da 20261218_notifiche_controllo_360.sql
drop trigger if exists profiles_a_guardia_update on public.profiles;
create trigger profiles_a_guardia_update
  before update on public.profiles
  for each row execute function public.guardia_profilo_update();

-- Trigger finale da 20261218_notifiche_controllo_360.sql
drop trigger if exists profiles_z_richiedi_notifiche_riapprovazione on public.profiles;
create trigger profiles_z_richiedi_notifiche_riapprovazione
  before update of stato on public.profiles
  for each row execute function public.richiedi_notifiche_dopo_riapprovazione();

-- Trigger finale da 20261218_notifiche_da_zero.sql
drop trigger if exists profiles_z2_spegni_subscription on public.profiles;
create trigger profiles_z2_spegni_subscription
  after update of stato, ruolo on public.profiles
  for each row execute function public.spegni_subscription_non_approvato();

-- Trigger finale da 20261218_calendario_nome_non_registrato.sql
drop trigger if exists associa_appuntamento_calendario_registrazione on public.profiles;
create trigger associa_appuntamento_calendario_registrazione
  after insert or update of nome, ruolo, stato on public.profiles
  for each row
  execute function public.associa_appuntamento_calendario_registrazione();

-- Trigger finale da 20261218_notifiche_controllo_360.sql
drop trigger if exists schede_guardia_cliente on public.schede;
create trigger schede_guardia_cliente
  before update on public.schede
  for each row execute function public.guardia_scheda_cliente();

-- Trigger finale da 20261222_cestino_e_ultima_scheda_date_reali.sql
drop trigger if exists proteggi_cestino_scheda on public.schede;
create trigger proteggi_cestino_scheda
  before update of dati on public.schede
  for each row
  execute function public.proteggi_cestino_scheda();

-- Trigger finale da 20261222_cestino_e_ultima_scheda_date_reali.sql
drop trigger if exists proteggi_delete_scheda on public.schede;
create trigger proteggi_delete_scheda
  before delete on public.schede
  for each row
  execute function public.proteggi_delete_scheda();

-- Trigger finale da 20261218_notifiche_controllo_360.sql
drop trigger if exists checks_guardia_insert on public.checks;
create trigger checks_guardia_insert
  before insert on public.checks
  for each row execute function public.guardia_check_insert();

-- Trigger finale da 20261218_notifiche_controllo_360.sql
drop trigger if exists checks_guardia_update on public.checks;
create trigger checks_guardia_update
  before update on public.checks
  for each row execute function public.guardia_check_update();

-- Trigger finale da 20261218_notifiche_controllo_360.sql
drop trigger if exists messaggi_guardia_insert on public.messaggi;
create trigger messaggi_guardia_insert
  before insert on public.messaggi
  for each row execute function public.guardia_messaggio_insert();

-- Trigger finale da 20261218_notifiche_controllo_360.sql
drop trigger if exists messaggi_guardia_update on public.messaggi;
create trigger messaggi_guardia_update
  before update on public.messaggi
  for each row execute function public.guardia_messaggio_update();

-- Trigger finale da 20261218_notifiche_da_zero.sql
drop trigger if exists notifiche_dispositivi_guardia on public.notifiche_dispositivi;
create trigger notifiche_dispositivi_guardia
  before insert or update on public.notifiche_dispositivi
  for each row execute function public.guardia_notifiche_dispositivo();

-- Policy finale da 20261218_notifiche_controllo_360.sql
drop policy if exists "check coach o cliente approvato" on public.checks;
create policy "check coach o cliente approvato" on public.checks
  for select using (
    public.is_coach()
    or (cliente_id = auth.uid() and public.is_cliente_approvato(cliente_id))
  );

-- Policy finale da 20261218_notifiche_controllo_360.sql
drop policy if exists "cliente approvato invia check" on public.checks;
create policy "cliente approvato invia check" on public.checks
  for insert with check (
    cliente_id = auth.uid() and public.is_cliente_approvato(cliente_id)
  );

-- Policy finale da 20261218_notifiche_controllo_360.sql
drop policy if exists "coach aggiorna check" on public.checks;
create policy "coach aggiorna check" on public.checks
  for update using (public.is_coach()) with check (public.is_coach());

-- Policy finale da 20261218_notifiche_controllo_360.sql
drop policy if exists "coach elimina check" on public.checks;
create policy "coach elimina check" on public.checks
  for delete using (public.is_coach());

-- Policy finale da 20261218_notifiche_controllo_360.sql
drop policy if exists "cliente approvato invia messaggi" on public.messaggi;
create policy "cliente approvato invia messaggi" on public.messaggi
  for insert with check (
    cliente_id = auth.uid()
    and autore = 'cliente'
    and public.is_cliente_approvato(cliente_id)
  );

-- Policy finale da 20261218_notifiche_controllo_360.sql
drop policy if exists "coach aggiorna messaggi" on public.messaggi;
create policy "coach aggiorna messaggi" on public.messaggi
  for update using (public.is_coach()) with check (public.is_coach());

-- Policy finale da 20261218_notifiche_controllo_360.sql
drop policy if exists "coach elimina messaggi" on public.messaggi;
create policy "coach elimina messaggi" on public.messaggi
  for delete using (public.is_coach());

-- Policy finale da 20261218_notifiche_controllo_360.sql
drop policy if exists "coach invia messaggi" on public.messaggi;
create policy "coach invia messaggi" on public.messaggi
  for insert with check (public.is_coach() and autore = 'coach');

-- Policy finale da 20261218_notifiche_controllo_360.sql
drop policy if exists "messaggi coach o cliente approvato" on public.messaggi;
create policy "messaggi coach o cliente approvato" on public.messaggi
  for select using (
    public.is_coach()
    or (cliente_id = auth.uid() and public.is_cliente_approvato(cliente_id))
  );

-- Policy finale da 20261218_notifiche_controllo_360.sql
drop policy if exists "coach aggiorna clienti" on public.profiles;
create policy "coach aggiorna clienti" on public.profiles
  for update using (public.is_coach() and ruolo = 'cliente')
  with check (public.is_coach() and ruolo = 'cliente');

-- Policy finale da 20261218_notifiche_controllo_360.sql
drop policy if exists "profilo proprio o coach" on public.profiles;
create policy "profilo proprio o coach" on public.profiles
  for select using (id = auth.uid() or public.is_coach());

-- Policy finale da 20261218_notifiche_controllo_360.sql
drop policy if exists "registrazione cliente pending" on public.profiles;
create policy "registrazione cliente pending" on public.profiles
  for insert with check (
    id = auth.uid()
    and ruolo = 'cliente'
    and stato = 'pending'
    and lower(email) = lower(coalesce(auth.jwt() ->> 'email', ''))
  );

-- Policy finale da 20261218_notifiche_controllo_360.sql
drop policy if exists "cliente approvato aggiorna proprie schede" on public.schede;
create policy "cliente approvato aggiorna proprie schede" on public.schede
  for update using (
    cliente_id = auth.uid() and public.is_cliente_approvato(cliente_id)
  )
  with check (
    cliente_id = auth.uid() and public.is_cliente_approvato(cliente_id)
  );

-- Policy finale da 20261218_notifiche_controllo_360.sql
drop policy if exists "coach aggiorna schede" on public.schede;
create policy "coach aggiorna schede" on public.schede
  for update using (public.is_coach()) with check (public.is_coach());

-- Policy finale da 20261218_notifiche_controllo_360.sql
drop policy if exists "coach crea schede" on public.schede;
create policy "coach crea schede" on public.schede
  for insert with check (public.is_coach());

-- Policy finale da 20261218_notifiche_controllo_360.sql
drop policy if exists "coach elimina schede" on public.schede;
create policy "coach elimina schede" on public.schede
  for delete using (public.is_coach());

-- Policy finale da 20261218_notifiche_controllo_360.sql
drop policy if exists "schede coach o cliente approvato" on public.schede;
create policy "schede coach o cliente approvato" on public.schede
  for select using (
    public.is_coach()
    or (cliente_id = auth.uid() and public.is_cliente_approvato(cliente_id))
  );

-- GRANT/REVOKE finali: funzioni, poi tabelle core (RLS senza GRANT = permission denied).

revoke all on function public.is_coach() from public, anon;

revoke all on function public.is_cliente_approvato(uuid) from public, anon;

revoke all on function public.segna_presenza() from public, anon;

revoke all on function public.prendi_richiesta_notifiche(uuid) from public, anon;

revoke all on function public.rispondi_richiesta_notifiche(uuid) from public, anon;

revoke all on function public.consuma_richiesta_notifiche() from public, anon;

revoke all on function public.segna_messaggi_letti(uuid[]) from public, anon;

grant execute on function public.is_coach() to authenticated, service_role;

grant execute on function public.is_cliente_approvato(uuid) to authenticated, service_role;

grant execute on function public.segna_presenza() to authenticated;

grant execute on function public.prendi_richiesta_notifiche(uuid) to authenticated;

grant execute on function public.rispondi_richiesta_notifiche(uuid) to authenticated;

grant execute on function public.consuma_richiesta_notifiche() to authenticated;

grant execute on function public.segna_messaggi_letti(uuid[]) to authenticated;

revoke all on function public.guardia_profilo_insert() from public, anon, authenticated;

revoke all on function public.guardia_profilo_update() from public, anon, authenticated;

revoke all on function public.richiedi_notifiche_dopo_riapprovazione() from public, anon, authenticated;

revoke all on function public.spegni_subscription_non_approvato() from public, anon, authenticated;

revoke all on function public.guardia_scheda_cliente() from public, anon, authenticated;

revoke all on function public.guardia_check_insert() from public, anon, authenticated;

revoke all on function public.guardia_check_update() from public, anon, authenticated;

revoke all on function public.guardia_messaggio_insert() from public, anon, authenticated;

revoke all on function public.guardia_messaggio_update() from public, anon, authenticated;

revoke all on function public.endpoint_push_valido_sql(text) from public, anon;

grant execute on function public.endpoint_push_valido_sql(text) to authenticated, service_role;

revoke all on function public.consuma_richiesta_notifiche() from public;

revoke all on function public.guardia_notifiche_dispositivo() from public, anon, authenticated;

revoke all on function public.nome_calendario_normalizzato(text) from public, anon;

grant execute on function public.nome_calendario_normalizzato(text) to authenticated, service_role;

revoke all on function public.associa_appuntamento_calendario_registrazione() from public, anon, authenticated;

grant execute on function public.associa_appuntamento_calendario_registrazione() to service_role;

revoke all on function public.promemoria_peso_candidati(smallint, text) from public, anon, authenticated;

grant execute on function public.promemoria_peso_candidati(smallint, text) to service_role;

revoke all on function public.notifica_coach_check_20_candidati(date, date)
  from public, anon, authenticated;

grant execute on function public.notifica_coach_check_20_candidati(date, date)
  to service_role;

revoke all on function public.promemoria_check_candidati_v2(date) from public, anon, authenticated;

grant execute on function public.promemoria_check_candidati_v2(date) to service_role;

revoke all on function public.pulizia_frammenti_eliminati()
  from public, anon, authenticated;

grant execute on function public.pulizia_frammenti_eliminati()
  to service_role;

revoke all on function public.proteggi_cestino_scheda()
  from public, anon, authenticated;

grant execute on function public.proteggi_cestino_scheda()
  to service_role;

revoke all on function public.proteggi_delete_scheda()
  from public, anon, authenticated;

grant execute on function public.proteggi_delete_scheda()
  to service_role;

revoke all on public.profiles, public.schede, public.checks, public.messaggi from anon;
revoke all on public.profiles, public.schede, public.checks, public.messaggi from authenticated;
revoke all on public.profiles, public.schede, public.checks, public.messaggi from service_role;
grant select, insert, update on public.profiles to authenticated;
grant select, insert, update, delete on public.schede to authenticated;
grant select, insert, update, delete on public.checks to authenticated;
grant select, insert, update, delete on public.messaggi to authenticated;
grant select, insert, update, delete on public.profiles to service_role;
grant select, insert, update, delete on public.schede to service_role;
grant select, insert, update, delete on public.checks to service_role;
grant select, insert, update, delete on public.messaggi to service_role;
revoke all on public.notifiche_dispositivi from anon;
revoke all on public.notifica_nuova_programmazione_log from public, anon, authenticated;
grant select, insert, update, delete on public.notifica_nuova_programmazione_log to service_role;
revoke all on public.numerino_coach_stato from public, anon, authenticated;
grant select, insert, update, delete on public.numerino_coach_stato to service_role;
