-- Riquadro pop-up "Attivare le notifiche? SI / NO": UNA SOLA VOLTA.
-- Eseguire in Supabase > SQL Editor PRIMA di caricare il codice online
-- (dopo 20261218_richiesta_notifiche.sql). Idempotente.
--
-- Problema corretto: il riquadro ricompariva a ogni accesso/refresh
-- perché il flag profiles.richiedi_notifiche veniva azzerato solo
-- dopo la risposta SI/NO; se quella segnatura falliva (es. "accesso
-- non autenticato"), il flag restava true e la domanda tornava.
-- Ora il codice consuma il flag in modo atomico PRIMA di mostrare il
-- riquadro (azione 'richiesta-iniziale' in /api/cliente/notifiche):
-- solo chi lo consuma lo vede, una volta e basta, al primo accesso
-- assoluto da approvato oppure al primo dopo riattivazione dal coach.
--
-- Questa migrazione ripulisce anche chi il riquadro lo ha già visto
-- con la vecchia versione e ha il flag rimasto true: clienti già
-- approvati e già entrati in app non devono rivederlo. Restano a
-- true solo: nuovi clienti mai entrati (primo accesso assoluto),
-- in attesa (lo vedono appena approvati) e disattivati (lo vedono
-- appena riattivati, tramite il trigger qui sotto).

do $$
declare
  ha_ultimo_accesso boolean;
begin
  -- Colonna presente anche se la migrazione precedente non fosse
  -- stata eseguita (in quel caso la crea con default true).
  alter table public.profiles
    add column if not exists richiedi_notifiche boolean not null default true;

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
      where richiedi_notifiche = true
        and (
          ruolo = 'coach'
          or (ruolo = 'cliente' and stato = 'approved' and ultimo_accesso is not null)
        )
    $sql$;
  else
    update public.profiles
    set richiedi_notifiche = false
    where richiedi_notifiche = true
      and ruolo = 'coach';
  end if;
end $$;

-- Riattivazione da disattivato: riproponi la domanda una sola volta
-- al primo accesso successivo. Vale per il tasto Riattiva del
-- pannello coach e per ogni percorso disabled -> approved.
-- Approvazione da 'pending' non tocca il flag: per i nuovi clienti è
-- già true dal default e viene consumato al primo accesso assoluto.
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
