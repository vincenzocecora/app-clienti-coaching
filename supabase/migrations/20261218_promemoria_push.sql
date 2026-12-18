-- Promemoria check in chat + notifiche push/banner (campanella cliente).
-- Eseguire in Supabase > SQL Editor PRIMA di caricare il codice online.
-- Idempotente: si può rieseguire senza danni.

-- 1) Messaggi: tipo (chat normale / promemoria automatico) e chiave
--    anti-doppione del promemoria.
alter table public.messaggi
  add column if not exists tipo text not null default 'chat';
alter table public.messaggi
  add column if not exists chiave_promemoria text;

do $$
begin
  if not exists (
    select 1 from pg_constraint
    where conname = 'messaggi_tipo_check' and conrelid = 'public.messaggi'::regclass
  ) then
    alter table public.messaggi
      add constraint messaggi_tipo_check check (tipo in ('chat', 'promemoria_check'));
  end if;
end $$;

create unique index if not exists messaggi_chiave_promemoria_unica
  on public.messaggi (chiave_promemoria)
  where chiave_promemoria is not null;

-- Il cliente può inviare solo messaggi chat normali (niente promemoria
-- finti); il coach gestisce tutto come prima.
drop policy if exists "cliente invia propri messaggi" on public.messaggi;
create policy "cliente invia propri messaggi" on public.messaggi
  for insert with check (
    cliente_id = auth.uid()
    and autore = 'cliente'
    and tipo = 'chat'
    and chiave_promemoria is null
  );

-- 2) Subscription Web Push per dispositivo (campanella attiva).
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
create index if not exists push_subscriptions_cliente_idx
  on public.push_subscriptions (cliente_id) where attiva;

alter table public.push_subscriptions enable row level security;

drop policy if exists "cliente gestisce proprie subscription" on public.push_subscriptions;
create policy "cliente gestisce proprie subscription" on public.push_subscriptions
  for all using (cliente_id = auth.uid() or public.is_coach())
  with check (cliente_id = auth.uid() or public.is_coach());

-- GRANT espliciti: senza, authenticated riceve "permission denied"
-- anche con policy corrette (lezione messaggi 2026-12-11).
grant select, insert, update, delete on public.push_subscriptions to authenticated;
-- service_role bypassa la RLS ma non i GRANT: senza, le rotte server
-- con secret key ricevono "permission denied" (campanella sbarrata).
grant select, insert, update, delete on public.push_subscriptions to service_role;

-- 3) Log promemoria check: una sola volta per appuntamento.
create table if not exists public.promemoria_check (
  id uuid primary key default gen_random_uuid(),
  cliente_id uuid not null references public.profiles(id) on delete cascade,
  scheda_id uuid references public.schede(id) on delete set null,
  data_check date not null,
  ora_check text,
  chiave text not null unique,
  messaggio_id uuid references public.messaggi(id) on delete set null,
  stato text not null default 'in_corso' check (stato in ('in_corso', 'inviato')),
  push_inviate integer not null default 0,
  push_fallite integer not null default 0,
  inviato_at timestamptz,
  created_at timestamptz not null default now()
);
create index if not exists promemoria_check_cliente_idx
  on public.promemoria_check (cliente_id, data_check);

alter table public.promemoria_check enable row level security;

drop policy if exists "coach legge promemoria" on public.promemoria_check;
create policy "coach legge promemoria" on public.promemoria_check
  for select using (public.is_coach());

grant select, insert, update, delete on public.promemoria_check to authenticated;
grant select, insert, update, delete on public.promemoria_check to service_role;
