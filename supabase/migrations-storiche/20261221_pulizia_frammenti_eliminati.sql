-- Pulizia automatica bimestrale frammenti clienti/schede
-- eliminati definitivamente (regola Vincenzo 2026-12-21).
-- Eseguire in Supabase > SQL Editor PRIMA del deploy. Idempotente.
--
-- Cron Vercel 0 3 1 */2 * -> /api/cron/pulizia-frammenti-eliminati
-- -> RPC public.pulizia_frammenti_eliminati() + rimozione account
-- Auth residui registrati in eliminazioni_definitive_clienti.
--
-- Confini rigidi:
-- - elimina solo righe orfane provabili (riferimento a profilo o
--   scheda inesistente, o cliente_id nullo dove senza cliente la
--   riga non ha senso);
-- - MAI profili: attivi, pending, disattivati e nel Cestino
--   (stato trashed:...) restano sempre;
-- - MAI schede cestinate (dati.cestinata=true), anche orfane;
-- - MAI nomi manuali solo-calendario e log coach cliente_id nullo
--   con nome: possono essere persone non registrate;
-- - account Auth senza registrazione di eliminazione definitiva
--   non viene toccato dal cron (registrazione incompleta).
--
-- Rimozione modulo:
--   drop function if exists public.pulizia_frammenti_eliminati();
--   drop table if exists public.eliminazioni_definitive_clienti;
-- e togliere cron/rotta/lib/test dal codice. Le FK cascade qui
-- sotto restano innocue e impediscono nuovi frammenti.

create table if not exists public.eliminazioni_definitive_clienti (
  cliente_id uuid primary key,
  created_at timestamptz not null default now()
);
alter table public.eliminazioni_definitive_clienti enable row level security;
revoke all on public.eliminazioni_definitive_clienti
  from public, anon, authenticated;
grant select, insert, update, delete
  on public.eliminazioni_definitive_clienti to service_role;

-- Calendario e log coach-20: prima cliente_id passava a null alla
-- cancellazione del profilo e il nome restava come frammento (o il
-- check calendario bloccava la cancellazione se il nome era nullo).
-- Con cascade la riga del cliente eliminato definitivamente cade
-- col profilo; i nomi manuali (cliente_id nullo) non sono toccati.
do $$
declare
  tabella text;
  vincolo record;
begin
  foreach tabella in array array[
    'appuntamenti_calendario_coach',
    'notifica_coach_check_20_log'
  ] loop
    for vincolo in
      select c.conname
      from pg_constraint c
      join pg_attribute a
        on a.attrelid = c.conrelid
       and a.attnum = any (c.conkey)
      where c.conrelid = ('public.' || tabella)::regclass
        and c.contype = 'f'
        and a.attname = 'cliente_id'
        and array_length(c.conkey, 1) = 1
    loop
      execute format(
        'alter table public.%I drop constraint %I',
        tabella, vincolo.conname
      );
    end loop;
    execute format(
      'alter table public.%I add constraint %I '
      || 'foreign key (cliente_id) references public.profiles(id) '
      || 'on delete cascade',
      tabella, tabella || '_cliente_fk'
    );
  end loop;
end $$;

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
  -- Una sola pulizia alla volta, anche con corse parallele.
  perform pg_advisory_xact_lock(
    hashtext('pulizia_frammenti_eliminati')
  );

  -- Log Invia programmazione: cliente/coach/scheda inesistenti.
  -- Tabella di modulo separato: se assente, salta senza fallire.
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

  -- Schede orfane NON cestinate. Una scheda cestinata resta sempre:
  -- e recuperabile dal Cestino anche se il cliente non esiste piu.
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

  -- Log e assegnazioni con cliente inesistente. I profili nel
  -- Cestino esistono ancora, quindi le loro righe non sono orfane.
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

  -- Calendario: solo cliente inesistente, oppure riga vuota senza
  -- cliente e senza nome. Cliente_id nullo CON nome = persona non
  -- registrata: mai eliminata dalla pulizia.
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

  -- Log coach-20: cliente_id nullo con nome puo essere un nome
  -- manuale storico: mai eliminato dalla pulizia.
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

  -- Stato numerino coach senza profilo coach: frammento inutile.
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

  -- Collegamenti a messaggi inesistenti: azzera solo il riferimento
  -- rotto, conserva il log anti-duplicati del cliente esistente.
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

revoke all on function public.pulizia_frammenti_eliminati()
  from public, anon, authenticated;
grant execute on function public.pulizia_frammenti_eliminati()
  to service_role;
