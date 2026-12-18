-- Controllo 360 notifiche + sicurezza collegata.
-- Eseguire in Supabase > SQL Editor PRIMA del deploy. Idempotente.
--
-- Contiene:
-- 1) eliminazione completa del promemoria automatico prossimo check:
--    messaggi automatici, tabella log, colonne tipo/chiave. Le date
--    prossimo check nelle schede e la chat normale NON vengono toccate;
-- 2) anti-escalation profilo (niente auto-promozione a coach/approved);
-- 3) pending/disattivati/cestinati fuori da schede, check, chat,
--    subscription e preferenze notifiche (solo cliente approvato);
-- 4) cliente non può riscrivere la scheda del coach: un trigger
--    conserva i campi coach e accetta solo kg/rep/note/diario/
--    alimenti personalizzati/giornate/feedback macro;
-- 5) riquadro SI/NO con lease e consumo alla risposta (non perso se
--    la pagina si chiude prima della risposta);
-- 6) idempotenza messaggio coach + esito push registrato;
-- 7) policy/GRANT riallineati, funzioni RPC sicure, endpoint push
--    solo dei push service reali.

-- ------------------------------------------------------------------
-- 1) Eliminazione promemoria automatico (dati e strutture)
-- ------------------------------------------------------------------
do $$
begin
  if exists (
    select 1 from information_schema.columns
    where table_schema = 'public' and table_name = 'messaggi' and column_name = 'tipo'
  ) then
    execute 'delete from public.messaggi where tipo = ''promemoria_check''';
  end if;
  if exists (
    select 1 from information_schema.columns
    where table_schema = 'public' and table_name = 'messaggi' and column_name = 'chiave_promemoria'
  ) then
    execute 'delete from public.messaggi where chiave_promemoria is not null';
  end if;
end $$;

drop table if exists public.promemoria_check cascade;
drop index if exists public.messaggi_chiave_promemoria_unica;
alter table public.messaggi drop constraint if exists messaggi_tipo_check;
drop policy if exists "cliente invia propri messaggi"
 on public.messaggi;alter table public.messaggi drop column if exists chiave_promemoria;
alter table public.messaggi drop column if exists tipo;

-- ------------------------------------------------------------------
-- 2) Colonne/tabelle necessarie (push campanella e chat normale)
-- ------------------------------------------------------------------
alter table public.profiles
  add column if not exists richiedi_notifiche boolean not null default true,
  add column if not exists ultimo_accesso timestamptz,
  add column if not exists programmazione_da_sviluppare boolean not null default false,
  add column if not exists notifiche_richiesta_token uuid,
  add column if not exists notifiche_richiesta_scadenza timestamptz;

alter table public.checks
  add column if not exists risposta text,
  add column if not exists risposta_at timestamptz;

alter table public.messaggi
  add column if not exists chiave_idempotenza text,
  add column if not exists push_esito jsonb,
  add column if not exists push_completata_at timestamptz;

create unique index if not exists messaggi_chiave_idempotenza_unica
  on public.messaggi (chiave_idempotenza)
  where chiave_idempotenza is not null;

create table if not exists public.push_subscriptions (
  id uuid primary key default gen_random_uuid(),
  cliente_id uuid not null references public.profiles(id) on delete cascade,
  endpoint text not null unique,
  p256dh text not null,
  auth text not null,
  user_agent text,
  attiva boolean not null default true,
  ultimo_errore text,
  ultimo_invio_at timestamptz,
  ultimo_visto_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table if not exists public.preferenze_notifiche (
  cliente_id uuid not null references public.profiles(id) on delete cascade,
  dispositivo_id text not null check (char_length(dispositivo_id) between 8 and 100),
  attive boolean not null,
  endpoint text,
  user_agent text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  primary key (cliente_id, dispositivo_id)
);

create index if not exists push_subscriptions_cliente_attiva_idx
  on public.push_subscriptions (cliente_id) where attiva;
create index if not exists preferenze_notifiche_endpoint_idx
  on public.preferenze_notifiche (cliente_id, endpoint) where endpoint is not null;
create index if not exists messaggi_cliente_created_idx
  on public.messaggi (cliente_id, created_at, id);
create index if not exists checks_cliente_created_idx
  on public.checks (cliente_id, created_at, id);
create index if not exists schede_cliente_updated_idx
  on public.schede (cliente_id, updated_at, id);

-- Stato profilo: include il Cestino usato dal pannello coach.
do $$
declare
  vincolo record;
begin
  for vincolo in
    select conname
    from pg_constraint
    where conrelid = 'public.profiles'::regclass
      and contype = 'c'
      and pg_get_constraintdef(oid) ilike '%stato%'
  loop
    execute format('alter table public.profiles drop constraint %I', vincolo.conname);
  end loop;
end $$;

alter table public.profiles
  add constraint profiles_stato_check
  check (stato in ('pending', 'approved', 'disabled',
                    'trashed:pending', 'trashed:approved', 'trashed:disabled'));

-- ------------------------------------------------------------------
-- 3) Funzioni di autorizzazione e RPC
-- ------------------------------------------------------------------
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

drop function if exists public.segna_presenza();create or replace function public.segna_presenza()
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

-- Lease riquadro SI/NO: mostra senza consumare; consumo alla risposta.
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
  returning true into consumata;
  return coalesce(consumata, false);
end;
$$;

-- Compatibilità vecchi client: consumo atomico una sola volta.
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
  set richiedi_notifiche = false,
      notifiche_richiesta_token = null,
      notifiche_richiesta_scadenza = null
  where id = auth.uid()
    and ruolo = 'cliente'
    and stato = 'approved'
    and richiedi_notifiche = true
  returning true into consumata;
  return coalesce(consumata, false);
end;
$$;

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

-- ------------------------------------------------------------------
-- 4) Guardie trigger: profilo, scheda, check, messaggi, push
-- ------------------------------------------------------------------
create or replace function public.guardia_profilo_insert()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  -- Registrazione dall'app: mai auto-promozione. Bootstrap coach e
  -- operazioni server (service_role/SQL Editor) restano libere.
  if auth.uid() is not null and current_user = 'authenticated' then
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

create or replace function public.guardia_profilo_update()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  if current_user in ('service_role', 'postgres', 'supabase_admin') or auth.uid() is null then
    return new;
  end if;
  -- Il coach gestisce solo profili cliente e solo nome/stato/segno:
  -- niente cambio ruolo/email, niente promozione, niente tocco al
  -- proprio profilo coach o a flag notifiche/presenza.
  if public.is_coach() then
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
  raise exception 'Aggiornamento profilo non consentito';
end;
$$;

create or replace function public.richiedi_notifiche_dopo_riapprovazione()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  if old.stato = 'disabled' and new.stato = 'approved' and new.ruolo = 'cliente' then
    new.richiedi_notifiche := true;
    new.notifiche_richiesta_token := null;
    new.notifiche_richiesta_scadenza := null;
  end if;
  return new;
end;
$$;

create or replace function public.spegni_subscription_non_approvato()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  if new.ruolo <> 'cliente' or new.stato <> 'approved' then
    update public.push_subscriptions
    set attiva = false, updated_at = now()
    where cliente_id = new.id and attiva = true;
  end if;
  return new;
end;
$$;

drop trigger if exists profiles_guardia_insert on public.profiles;
create trigger profiles_guardia_insert
  before insert on public.profiles
  for each row execute function public.guardia_profilo_insert();

drop trigger if exists profiles_a_guardia_update on public.profiles;
create trigger profiles_a_guardia_update
  before update on public.profiles
  for each row execute function public.guardia_profilo_update();

drop trigger if exists profiles_richiedi_notifiche_riapprovazione on public.profiles;
drop trigger if exists profiles_z_richiedi_notifiche_riapprovazione on public.profiles;
create trigger profiles_z_richiedi_notifiche_riapprovazione
  before update of stato on public.profiles
  for each row execute function public.richiedi_notifiche_dopo_riapprovazione();

drop trigger if exists profiles_z2_spegni_subscription on public.profiles;
create trigger profiles_z2_spegni_subscription
  after update of stato, ruolo on public.profiles
  for each row execute function public.spegni_subscription_non_approvato();

-- Scheda: il cliente approvato aggiorna solo le proprie parti.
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
  if current_user in ('service_role', 'postgres', 'supabase_admin')
     or auth.uid() is null or public.is_coach() then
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
              if settimana_chiave ~ '^[0-9]{1,2}$'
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

drop trigger if exists schede_guardia_cliente on public.schede;
create trigger schede_guardia_cliente
  before update on public.schede
  for each row execute function public.guardia_scheda_cliente();

create or replace function public.guardia_check_insert()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  if current_user in ('service_role', 'postgres', 'supabase_admin') or auth.uid() is null then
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

create or replace function public.guardia_check_update()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  if current_user in ('service_role', 'postgres', 'supabase_admin') or auth.uid() is null then
    return new;
  end if;
  if new.id <> old.id or new.cliente_id <> old.cliente_id
     or new.peso is distinct from old.peso
     or new.note is distinct from old.note
     or new.created_at is distinct from old.created_at then
    raise exception 'Check non modificabile';
  end if;
  return new;
end;
$$;

drop trigger if exists checks_guardia_insert on public.checks;
create trigger checks_guardia_insert
  before insert on public.checks
  for each row execute function public.guardia_check_insert();
drop trigger if exists checks_guardia_update on public.checks;
create trigger checks_guardia_update
  before update on public.checks
  for each row execute function public.guardia_check_update();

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
  if current_user in ('service_role', 'postgres', 'supabase_admin') or auth.uid() is null then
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

create or replace function public.guardia_messaggio_update()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  if current_user in ('service_role', 'postgres', 'supabase_admin') or auth.uid() is null then
    return new;
  end if;
  -- Coach: solo letto ed esito push. Storico chat immutabile.
  if new.id <> old.id or new.cliente_id <> old.cliente_id
     or new.autore <> old.autore or new.testo <> old.testo
     or new.chiave_idempotenza is distinct from old.chiave_idempotenza
     or new.created_at is distinct from old.created_at then
    raise exception 'Messaggio non modificabile';
  end if;
  return new;
end;
$$;

drop trigger if exists messaggi_guardia_insert on public.messaggi;
create trigger messaggi_guardia_insert
  before insert on public.messaggi
  for each row execute function public.guardia_messaggio_insert();
drop trigger if exists messaggi_guardia_update on public.messaggi;
create trigger messaggi_guardia_update
  before update on public.messaggi
  for each row execute function public.guardia_messaggio_update();

create or replace function public.endpoint_push_valido_sql(endpoint text)
returns boolean
language sql
immutable
as $$
  select endpoint ~ '^https://(fcm\.googleapis\.com|updates\.push\.services\.mozilla\.com|web\.push\.apple\.com|[a-z0-9-]+\.push\.apple\.com|notify\.windows\.com|[a-z0-9-]+\.notify\.windows\.com)(:443)?(/[^[:space:]#]*)?$'
    and char_length(endpoint) between 20 and 2000;
$$;

create or replace function public.guardia_push_subscription()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  -- Validazione piena solo su insert o cambio endpoint/chiavi: lo
  -- spegnimento di una riga già invalida deve sempre riuscire.
  if tg_op = 'INSERT'
     or new.endpoint is distinct from old.endpoint
     or new.p256dh is distinct from old.p256dh
     or new.auth is distinct from old.auth
     or new.user_agent is distinct from old.user_agent then
    if not public.endpoint_push_valido_sql(new.endpoint)
       or char_length(coalesce(new.p256dh, '')) not between 80 and 120
       or char_length(coalesce(new.auth, '')) not between 20 and 100
       or char_length(coalesce(new.user_agent, '')) > 300 then
      raise exception 'Subscription push non valida';
    end if;
  end if;
  if current_user in ('service_role', 'postgres', 'supabase_admin') or auth.uid() is null then
    return new;
  end if;
  if auth.uid() <> new.cliente_id or not public.is_cliente_approvato(new.cliente_id) then
    raise exception 'Subscription push non consentita';
  end if;
  return new;
end;
$$;

create or replace function public.guardia_preferenza_notifiche()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  if (tg_op = 'INSERT' or new.endpoint is distinct from old.endpoint)
     and new.endpoint is not null
     and not public.endpoint_push_valido_sql(new.endpoint) then
    raise exception 'Endpoint preferenza non valido';
  end if;
  if char_length(coalesce(new.user_agent, '')) > 300 then
    raise exception 'User agent non valido';
  end if;
  if current_user in ('service_role', 'postgres', 'supabase_admin') or auth.uid() is null then
    return new;
  end if;
  if auth.uid() <> new.cliente_id or not public.is_cliente_approvato(new.cliente_id) then
    raise exception 'Preferenza notifiche non consentita';
  end if;
  return new;
end;
$$;

drop trigger if exists push_subscriptions_guardia on public.push_subscriptions;
create trigger push_subscriptions_guardia
  before insert or update on public.push_subscriptions
  for each row execute function public.guardia_push_subscription();
drop trigger if exists preferenze_notifiche_guardia on public.preferenze_notifiche;
create trigger preferenze_notifiche_guardia
  before insert or update on public.preferenze_notifiche
  for each row execute function public.guardia_preferenza_notifiche();

revoke all on function public.guardia_profilo_insert() from public, anon, authenticated;
revoke all on function public.guardia_profilo_update() from public, anon, authenticated;
revoke all on function public.richiedi_notifiche_dopo_riapprovazione() from public, anon, authenticated;
revoke all on function public.spegni_subscription_non_approvato() from public, anon, authenticated;
revoke all on function public.guardia_scheda_cliente() from public, anon, authenticated;
revoke all on function public.guardia_check_insert() from public, anon, authenticated;
revoke all on function public.guardia_check_update() from public, anon, authenticated;
revoke all on function public.guardia_messaggio_insert() from public, anon, authenticated;
revoke all on function public.guardia_messaggio_update() from public, anon, authenticated;
revoke all on function public.guardia_push_subscription() from public, anon, authenticated;
revoke all on function public.guardia_preferenza_notifiche() from public, anon, authenticated;
revoke all on function public.endpoint_push_valido_sql(text) from public, anon;
grant execute on function public.endpoint_push_valido_sql(text) to authenticated, service_role;

-- Subscription esistenti non valide o di account non approvati: spente.
update public.push_subscriptions s
set attiva = false, updated_at = now()
where s.attiva = true
  and (
    not public.endpoint_push_valido_sql(s.endpoint)
    or not exists (
      select 1 from public.profiles p
      where p.id = s.cliente_id and p.ruolo = 'cliente' and p.stato = 'approved'
    )
  );

-- ------------------------------------------------------------------
-- 5) RLS: rimuovi ogni policy esistente sulle tabelle app e ricrea
--    solo quelle previste (policy permissive dimenticate si sommano
--    in OR e annullerebbero le restrizioni).
-- ------------------------------------------------------------------
alter table public.profiles enable row level security;
alter table public.schede enable row level security;
alter table public.checks enable row level security;
alter table public.messaggi enable row level security;
alter table public.push_subscriptions enable row level security;
alter table public.preferenze_notifiche enable row level security;

do $$
declare
  policy record;
begin
  for policy in
    select tablename, policyname
    from pg_policies
    where schemaname = 'public'
      and tablename in ('profiles', 'schede', 'checks', 'messaggi',
                        'push_subscriptions', 'preferenze_notifiche')
  loop
    execute format('drop policy %I on public.%I', policy.policyname, policy.tablename);
  end loop;
end $$;

create policy "profilo proprio o coach" on public.profiles
  for select using (id = auth.uid() or public.is_coach());
create policy "registrazione cliente pending" on public.profiles
  for insert with check (
    id = auth.uid()
    and ruolo = 'cliente'
    and stato = 'pending'
    and lower(email) = lower(coalesce(auth.jwt() ->> 'email', ''))
  );
create policy "coach aggiorna clienti" on public.profiles
  for update using (public.is_coach() and ruolo = 'cliente')
  with check (public.is_coach() and ruolo = 'cliente');

create policy "schede coach o cliente approvato" on public.schede
  for select using (
    public.is_coach()
    or (cliente_id = auth.uid() and public.is_cliente_approvato(cliente_id))
  );
create policy "coach crea schede" on public.schede
  for insert with check (public.is_coach());
create policy "coach aggiorna schede" on public.schede
  for update using (public.is_coach()) with check (public.is_coach());
create policy "cliente approvato aggiorna proprie schede" on public.schede
  for update using (
    cliente_id = auth.uid() and public.is_cliente_approvato(cliente_id)
  )
  with check (
    cliente_id = auth.uid() and public.is_cliente_approvato(cliente_id)
  );
create policy "coach elimina schede" on public.schede
  for delete using (public.is_coach());

create policy "check coach o cliente approvato" on public.checks
  for select using (
    public.is_coach()
    or (cliente_id = auth.uid() and public.is_cliente_approvato(cliente_id))
  );
create policy "cliente approvato invia check" on public.checks
  for insert with check (
    cliente_id = auth.uid() and public.is_cliente_approvato(cliente_id)
  );
create policy "coach aggiorna check" on public.checks
  for update using (public.is_coach()) with check (public.is_coach());
create policy "coach elimina check" on public.checks
  for delete using (public.is_coach());

create policy "messaggi coach o cliente approvato" on public.messaggi
  for select using (
    public.is_coach()
    or (cliente_id = auth.uid() and public.is_cliente_approvato(cliente_id))
  );
create policy "cliente approvato invia messaggi" on public.messaggi
  for insert with check (
    cliente_id = auth.uid()
    and autore = 'cliente'
    and public.is_cliente_approvato(cliente_id)
  );
create policy "coach invia messaggi" on public.messaggi
  for insert with check (public.is_coach() and autore = 'coach');
create policy "coach aggiorna messaggi" on public.messaggi
  for update using (public.is_coach()) with check (public.is_coach());
create policy "coach elimina messaggi" on public.messaggi
  for delete using (public.is_coach());

create policy "subscription proprie o coach legge" on public.push_subscriptions
  for select using (
    public.is_coach()
    or (cliente_id = auth.uid() and public.is_cliente_approvato(cliente_id))
  );
create policy "cliente approvato crea subscription" on public.push_subscriptions
  for insert with check (
    cliente_id = auth.uid() and public.is_cliente_approvato(cliente_id)
  );
create policy "cliente approvato aggiorna subscription" on public.push_subscriptions
  for update using (
    cliente_id = auth.uid() and public.is_cliente_approvato(cliente_id)
  )
  with check (
    cliente_id = auth.uid() and public.is_cliente_approvato(cliente_id)
  );
create policy "cliente approvato elimina subscription" on public.push_subscriptions
  for delete using (
    cliente_id = auth.uid() and public.is_cliente_approvato(cliente_id)
  );

create policy "preferenze proprie cliente approvato" on public.preferenze_notifiche
  for all using (
    cliente_id = auth.uid() and public.is_cliente_approvato(cliente_id)
  )
  with check (
    cliente_id = auth.uid() and public.is_cliente_approvato(cliente_id)
  );

-- ------------------------------------------------------------------
-- 6) GRANT espliciti (RLS senza GRANT = permission denied;
--    service_role bypassa RLS ma non i GRANT)
-- ------------------------------------------------------------------
revoke all on public.profiles, public.schede, public.checks,
  public.messaggi, public.push_subscriptions, public.preferenze_notifiche
  from anon;
revoke all on public.profiles, public.schede, public.checks,
  public.messaggi, public.push_subscriptions, public.preferenze_notifiche
  from authenticated;
revoke all on public.profiles, public.schede, public.checks,
  public.messaggi, public.push_subscriptions, public.preferenze_notifiche
  from service_role;

grant select, insert, update on public.profiles to authenticated;
grant select, insert, update, delete on public.schede to authenticated;
grant select, insert, update, delete on public.checks to authenticated;
grant select, insert, update, delete on public.messaggi to authenticated;
grant select, insert, update, delete on public.push_subscriptions to authenticated;
grant select, insert, update, delete on public.preferenze_notifiche to authenticated;

grant select, insert, update, delete on public.profiles to service_role;
grant select, insert, update, delete on public.schede to service_role;
grant select, insert, update, delete on public.checks to service_role;
grant select, insert, update, delete on public.messaggi to service_role;
grant select, insert, update, delete on public.push_subscriptions to service_role;
grant select, insert, update, delete on public.preferenze_notifiche to service_role;
