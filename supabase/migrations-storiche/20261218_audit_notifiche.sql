-- Audit notifiche/avvisi (2026-12-18): correzioni evidenti.
-- Eseguire in Supabase > SQL Editor PRIMA del deploy. Idempotente.
--
-- 1) Le guardie SECURITY DEFINER decidevano il bypass con
--    current_user: dentro la funzione e' l'owner (postgres), quindi
--    ogni utente autenticato bypassava le guardie. Ora il bypass e'
--    solo auth.uid() nullo (service_role / SQL Editor); le RPC
--    presenza e SI/NO restano consentite perche' la guardia profilo
--    ammette esplicitamente solo quelle transizioni sul proprio
--    profilo, e segna_messaggi_letti solo letto=true sui propri
--    messaggi coach.
-- 2) notifiche_coach_log.completata_at: campanella coach spenta e'
--    esito terminale, un duplicato tardivo non invia piu' il banner
--    se nel frattempo la campanella e' stata accesa.
-- 3) Riapprovazione anche da Cestino ripropone il SI/NO; risposta
--    SI/NO solo entro la scadenza del lease.

alter table public.notifiche_coach_log
  add column if not exists completata_at timestamptz;
update public.notifiche_coach_log
set completata_at = updated_at
where completata_at is null and push_inviata_at is not null;

create or replace function public.endpoint_push_valido_sql(endpoint text)
returns boolean
language sql
immutable
as $$
  select endpoint ~* '^https://(fcm\.googleapis\.com|updates\.push\.services\.mozilla\.com|([a-z0-9-]+\.)*push\.apple\.com|([a-z0-9-]+\.)*notify\.windows\.com)(:443)?(/[^[:space:]#]*)?$'
    and char_length(endpoint) between 20 and 2000;
$$;
revoke all on function public.endpoint_push_valido_sql(text) from public, anon;
grant execute on function public.endpoint_push_valido_sql(text) to authenticated, service_role;

create or replace function public.guardia_profilo_insert()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  -- Registrazione dall'app: mai auto-promozione. Bootstrap coach e
  -- operazioni server (service_role/SQL Editor) restano libere.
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
  -- Proprio profilo: solo presenza (segna_presenza) oppure lease /
  -- consumo SI/NO (prendi/rispondi/consuma_richiesta_notifiche).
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
revoke all on function public.rispondi_richiesta_notifiche(uuid) from public, anon;
grant execute on function public.rispondi_richiesta_notifiche(uuid) to authenticated;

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

revoke all on function public.guardia_profilo_insert() from public, anon, authenticated;
revoke all on function public.guardia_profilo_update() from public, anon, authenticated;
revoke all on function public.richiedi_notifiche_dopo_riapprovazione() from public, anon, authenticated;
revoke all on function public.guardia_scheda_cliente() from public, anon, authenticated;
revoke all on function public.guardia_check_insert() from public, anon, authenticated;
revoke all on function public.guardia_check_update() from public, anon, authenticated;
revoke all on function public.guardia_messaggio_insert() from public, anon, authenticated;
revoke all on function public.guardia_messaggio_update() from public, anon, authenticated;
revoke all on function public.guardia_notifiche_dispositivo() from public, anon, authenticated;

grant select, insert, update, delete on public.notifiche_coach_log to service_role;
