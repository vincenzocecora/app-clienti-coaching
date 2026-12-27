-- Calendario COACH: nome e cognome di persona non presente /
-- omonimo non registrato, solo calendario (2026-12-18).
--
-- Da eseguire DOPO 20261218_calendario_coach_senza_scheda.sql e
-- PRIMA del codice che inserisce nomi manuali.
--
-- - appuntamenti_calendario_coach ganha id proprio, cliente_id
--   nullable e nome_calendario: o cliente registrato senza scheda
--   (cliente_id) o persona non registrata (nome e cognome).
-- - Un solo appuntamento per cliente registrato e un solo
--   appuntamento per nome manuale normalizzato.
-- - Alla registrazione (insert/update profilo cliente) una riga
--   manuale con lo stesso nome e cognome normalizzato viene
--   associata al nuovo profilo, SOLO se non esiste già un altro
--   cliente registrato con lo stesso nome (omonimo ambiguo:
--   nessuna associazione automatica, resta solo calendario).
-- - Nessuna scheda viene creata; con scheda in futuro la riga
--   viene assorbita in prossimoCheck dal pannello come prima.
--
-- Rimozione: drop trigger associa_appuntamento_calendario_registrazione
--   on public.profiles;
-- drop function public.associa_appuntamento_calendario_registrazione();
-- (colonne/id restano innocui; per tornare indietro eliminare prima
-- le righe con cliente_id nullo.)

create or replace function public.nome_calendario_normalizzato(testo text)
returns text
language sql
immutable
set search_path = public, pg_temp
as $$
  select trim(regexp_replace(
    translate(
      lower(coalesce(testo, '')),
      'àáâäãåèéêëìíîïòóôöõùúûüçñÿ',
      'aaaaaaeeeeiiiiooooouuuucny'
    ),
    '[^a-z0-9]+', ' ', 'g'
  ))
$$;

alter table public.appuntamenti_calendario_coach
  add column if not exists id uuid not null default gen_random_uuid(),
  add column if not exists nome_calendario text;

-- cliente_id non è più la chiave: può essere nullo per i nomi
-- manuali. La FK resta, con set null se il profilo viene eliminato
-- (il nome resta nel calendario).
do $$
declare
  vincolo record;
begin
  for vincolo in
    select conname, contype
    from pg_constraint
    where conrelid = 'public.appuntamenti_calendario_coach'::regclass
      and (contype = 'p'
        or (contype = 'f'
          and conkey = array[(
            select attnum from pg_attribute
            where attrelid = 'public.appuntamenti_calendario_coach'::regclass
              and attname = 'cliente_id'
          )]::smallint[]))
  loop
    execute format(
      'alter table public.appuntamenti_calendario_coach drop constraint %I',
      vincolo.conname
    );
  end loop;
end $$;

alter table public.appuntamenti_calendario_coach
  alter column cliente_id drop not null;

alter table public.appuntamenti_calendario_coach
  add constraint appuntamenti_calendario_coach_pkey primary key (id);

alter table public.appuntamenti_calendario_coach
  add constraint appuntamenti_calendario_coach_cliente_fk
  foreign key (cliente_id) references public.profiles(id) on delete set null;

alter table public.appuntamenti_calendario_coach
  drop constraint if exists appuntamenti_calendario_coach_soggetto_check;
alter table public.appuntamenti_calendario_coach
  add constraint appuntamenti_calendario_coach_soggetto_check check (
    (cliente_id is not null and nome_calendario is null)
    or (
      cliente_id is null
      and nome_calendario is not null
      and char_length(trim(nome_calendario)) between 3 and 120
      and position(' ' in trim(nome_calendario)) > 0
    )
    -- Riga associata alla registrazione: cliente_id presente e
    -- nome manuale conservato finché il pannello non la assorbe.
    or (cliente_id is not null and nome_calendario is not null)
  );

alter table public.appuntamenti_calendario_coach
  add column if not exists nome_normalizzato text
  generated always as (public.nome_calendario_normalizzato(nome_calendario)) stored;

-- Indice unico non parziale: i null dei nomi manuali restano
-- distinti e l'upsert del pannello (onConflict cliente_id) lo usa.
create unique index if not exists appuntamenti_calendario_coach_cliente_uidx
  on public.appuntamenti_calendario_coach (cliente_id);

create unique index if not exists appuntamenti_calendario_coach_nome_uidx
  on public.appuntamenti_calendario_coach (nome_normalizzato)
  where cliente_id is null and nome_normalizzato is not null and nome_normalizzato <> '';

-- Associazione alla registrazione: stesso nome e cognome
-- normalizzato, nessuna ambiguità con omonimi già registrati.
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

  -- Omonimo già registrato: ambiguo, non associare in automatico.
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

drop trigger if exists associa_appuntamento_calendario_registrazione on public.profiles;
create trigger associa_appuntamento_calendario_registrazione
  after insert or update of nome, ruolo, stato on public.profiles
  for each row
  execute function public.associa_appuntamento_calendario_registrazione();

revoke all on function public.nome_calendario_normalizzato(text) from public, anon;
grant execute on function public.nome_calendario_normalizzato(text) to authenticated, service_role;
revoke all on function public.associa_appuntamento_calendario_registrazione() from public, anon, authenticated;
grant execute on function public.associa_appuntamento_calendario_registrazione() to service_role;

alter table public.appuntamenti_calendario_coach enable row level security;
drop policy if exists "appuntamenti calendario solo coach" on public.appuntamenti_calendario_coach;
create policy "appuntamenti calendario solo coach"
  on public.appuntamenti_calendario_coach
  for all
  using (public.is_coach())
  with check (public.is_coach());

revoke all on public.appuntamenti_calendario_coach from public, anon;
grant select, insert, update, delete on public.appuntamenti_calendario_coach to authenticated;
grant select, insert, update, delete on public.appuntamenti_calendario_coach to service_role;
