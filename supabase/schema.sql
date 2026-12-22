-- App Clienti Coaching — schema base Supabase.
-- Dopo questo file eseguire SEMPRE, in ordine, le migrazioni in
-- supabase/migrations/ e per ultima
-- 20261218_notifiche_controllo_360.sql e per ultimissima
-- 20261218_notifiche_da_zero.sql (tabella unica notifiche_dispositivi,
-- pulizia vecchie subscription/preferenze) e per ultimo in assoluto
-- 20261218_promemoria_check_separato.sql (promemoria check isolato:
-- tabella log dedicata + RPC candidati, campanella/chat intatte) e
-- 20261218_notifiche_coach.sql (campanella coach messaggi/peso/
-- feedback macro + log anti-duplicati notifiche_coach_log) e
-- 20261218_notifica_nuovo_cliente.sql (notifica coach nuovo
-- cliente pending, modulo separato con log dedicato) e per ultima
-- 20261218_audit_notifiche.sql (guardie trigger senza bypass
-- current_user, completata_at log coach, SI/NO da Cestino/lease) e
-- per ultimissima 20261218_calendario_coach_senza_scheda.sql
-- (appuntamenti calendario clienti senza programmazione + lettura
-- coach del log promemoria per l'avviso solo-coach) e
-- 20261218_calendario_nome_non_registrato.sql (nome e cognome non
-- presente/omonimo solo calendario, associazione alla registrazione) e
-- per ultimissima 20261219_promemoria_peso_separato.sql (promemoria
-- peso settimanale separato: assegnazioni coach giorno/orario + log
-- anti-duplicati + RPC candidati, campanella/chat/check intatti).
-- e per ultimissima 20261219_notifica_coach_check_20_separata.sql
-- (banner coach 20 minuti prima del check, modulo separato con
-- log anti-duplicati + RPC candidati calendario, resto intatto)
-- seguita da 20261219_notifica_coach_check_20_nome_manuale.sql
-- e da 20261219_notifica_coach_check_20_riparazione.sql
-- (RPC candidati: nome manuale calendario incluso, ora HH:MM)
-- e da 20261219_notifica_coach_check_20_app_chiusa.sql
-- (dispositivi dedicati coach: app chiusa/sloggato, backfill).
-- Questo file da solo non è lo stato
-- finale di sicurezza e non va usato per ripristinare vecchie policy.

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
  created_at timestamptz default now()
);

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
    case
      when public.data_iso_valida(substring(s.dati ->> 'dataScheda' from 1 for 10))
        then substring(s.dati ->> 'dataScheda' from 1 for 10)::date
      when s.dati ->> 'dataScheda' ~ '^(0[1-9]|[12][0-9]|3[01])[-/](0[1-9]|1[0-2])[-/][0-9]{4}$'
        and public.data_iso_valida(
          substring(s.dati ->> 'dataScheda' from 7 for 4) || '-'
          || substring(s.dati ->> 'dataScheda' from 4 for 2) || '-'
          || substring(s.dati ->> 'dataScheda' from 1 for 2))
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
    public.data_iso_valida(ultima_dati -> 'prossimoCheck' ->> 'data')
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
