-- Riquadro pop-up "Attivare le notifiche? SI / NO" in home cliente.
-- Eseguire in Supabase > SQL Editor PRIMA di caricare il codice online,
-- insieme a 20261218_promemoria_push.sql. Idempotente: si può
-- rieseguire senza danni e senza far ricomparire domande già risposte.
--
-- profiles.richiedi_notifiche = true significa: al prossimo accesso in
-- home cliente va mostrato il riquadro SI/NO. La risposta (SI o NO)
-- lo rimette a false dal server. Torna a true da solo quando un
-- account disattivato viene riapprovato (trigger sotto), così la
-- domanda viene riposta anche in quel caso, come chiesto dal coach.

do $$
declare
  colonna_esiste boolean;
  ha_ultimo_accesso boolean;
begin
  select exists (
    select 1 from information_schema.columns
    where table_schema = 'public'
      and table_name = 'profiles'
      and column_name = 'richiedi_notifiche'
  ) into colonna_esiste;

  if not colonna_esiste then
    -- Nuovi profili: true di default, quindi la domanda compare al
    -- primo accesso assoluto dopo l'approvazione.
    alter table public.profiles
      add column richiedi_notifiche boolean not null default true;

    -- Clienti già approvati e già entrati in app prima di questa
    -- funzione: non è più il loro primo accesso, niente riquadro.
    -- In attesa e disattivati restano a true: i primi lo vedono
    -- appena approvati, i secondi appena riapprovati.
    select exists (
      select 1 from information_schema.columns
      where table_schema = 'public'
        and table_name = 'profiles'
        and column_name = 'ultimo_accesso'
    ) into ha_ultimo_accesso;

    if ha_ultimo_accesso then
      execute $sql$
        update public.profiles
        set richiedi_notifiche = false
        where ruolo = 'coach'
           or (ruolo = 'cliente' and stato = 'approved' and ultimo_accesso is not null)
      $sql$;
    else
      update public.profiles
      set richiedi_notifiche = false
      where ruolo = 'coach';
    end if;
  end if;
end $$;

-- Riapprovazione da disattivato: riproponi la domanda. Vale per il
-- tasto Riattiva del pannello coach e per ogni altro percorso che
-- porti lo stato da 'disabled' ad 'approved' (annullamento compreso).
-- Approvazione da 'pending' non tocca il flag: per i nuovi clienti è
-- già true dal default.
create or replace function public.richiedi_notifiche_dopo_riapprovazione()
returns trigger
language plpgsql
as $$
begin
  if old.stato = 'disabled' and new.stato = 'approved' and new.ruolo = 'cliente' then
    new.richiedi_notifiche := true;
  end if;
  return new;
end;
$$;

drop trigger if exists profiles_richiedi_notifiche_riapprovazione on public.profiles;
create trigger profiles_richiedi_notifiche_riapprovazione
  before update of stato on public.profiles
  for each row
  execute function public.richiedi_notifiche_dopo_riapprovazione();
