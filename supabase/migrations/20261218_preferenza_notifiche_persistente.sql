-- Impostazione notifiche persistente per account + dispositivo.
-- Eseguire in Supabase > SQL Editor PRIMA di caricare il codice online.
-- Idempotente: si può rieseguire senza danni.
--
-- La scelta campanella (attive/disattivate) non deve dipendere solo
-- da localStorage: logout/rientro, pulizia cache del telefono o
-- cambio account sullo stesso dispositivo non devono azzerarla né
-- far ricomparire il pop-up SI/NO. Qui resta salvata sul server per
-- coppia cliente + dispositivo (id casuale generato sul telefono,
-- nessun dato personale). push_subscriptions resta la subscription
-- tecnica del browser: attiva solo se la preferenza è "attive" e il
-- salvataggio è confermato. Il pop-up iniziale resta governato da
-- profiles.richiedi_notifiche (una sola volta / dopo riattivazione).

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

create index if not exists preferenze_notifiche_cliente_idx
  on public.preferenze_notifiche (cliente_id, attive);

alter table public.preferenze_notifiche enable row level security;

drop policy if exists "cliente gestisce propria preferenza notifiche" on public.preferenze_notifiche;
create policy "cliente gestisce propria preferenza notifiche" on public.preferenze_notifiche
  for all using (cliente_id = auth.uid() or public.is_coach())
  with check (cliente_id = auth.uid() or public.is_coach());

-- GRANT espliciti: authenticated per la rotta con client utente,
-- service_role per ripiego admin/cron (bypassa la RLS, non i GRANT).
grant select, insert, update, delete on public.preferenze_notifiche to authenticated;
grant select, insert, update, delete on public.preferenze_notifiche to service_role;

-- Allineamento iniziale dalle subscription già esistenti: chi aveva
-- già la campanella attiva/disattivata con una riga subscription
-- conserva quella scelta anche se localStorage viene perso. Il
-- dispositivo è derivato dall'endpoint solo per questa migrazione;
-- al primo rientro il client adotta la scelta dall'endpoint e la
-- risalva con il suo id dispositivo stabile.
insert into public.preferenze_notifiche (cliente_id, dispositivo_id, attive, endpoint, user_agent, updated_at)
select cliente_id,
       'endpoint:' || md5(endpoint),
       attiva,
       endpoint,
       user_agent,
       updated_at
from public.push_subscriptions
on conflict (cliente_id, dispositivo_id) do nothing;
