-- Punto 21 ordine unico Vincenzo 2026-12-22: push fine recupero
-- timer Allenamento anche ad app chiusa/background, percorso
-- separato e rimovibile.
-- Eseguire in Supabase > SQL Editor PRIMA del deploy.
-- Non applicata automaticamente: da eseguire a mano come le altre
-- migrazioni. Idempotente.
--
-- Crea solo la tabella dedicata notifica_timer_allenamento: una
-- riga per avvio timer (chiave idempotenza dal dispositivo),
-- scadenza, stato programmata/invio/inviata/annullata/
-- suonato-in-app/fallita/scaduta ed esito push. La rotta
-- /api/timer-allenamento/notifica programma/annulla/segna suonato
-- solo righe proprie; il waiter 'attendi' avviato alla
-- programmazione invia puntuale a scadenza+finestra ack 2s ai
-- dispositivi campanella gia' attivi (notifiche_dispositivi), il
-- cron ogni minuto recupera solo righe dovute entro grace.
-- Non modifica campanella, chat, numerino, promemoria check/peso,
-- notifica coach check 20 o nuova programmazione.
--
-- Rimozione completa del modulo:
--   drop table if exists public.notifica_timer_allenamento;
-- e togliere cron da vercel.json, rotte/lib/test/docs dal codice.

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

-- Waiter/cron recupero: scadenze attive in ordine, senza storico.
create index if not exists notifica_timer_allenamento_scadenza_idx
  on public.notifica_timer_allenamento (scadenza_at)
  where stato in ('programmata', 'invio');

-- Una sola riga attiva per account+dispositivo: nuovo avvio,
-- ripresa o cambio annullano la precedente; in corsa tra schede
-- l'indice impedisce due push per lo stesso dispositivo.
create unique index if not exists notifica_timer_allenamento_attiva_idx
  on public.notifica_timer_allenamento (account_id, dispositivo_id)
  where stato in ('programmata', 'invio');

alter table public.notifica_timer_allenamento enable row level security;

-- Solo righe proprie per l'utente autenticato (cliente o coach
-- approvato: il ruolo/stato lo verifica anche la rotta API).
drop policy if exists "notifica timer proprie" on public.notifica_timer_allenamento;
create policy "notifica timer proprie" on public.notifica_timer_allenamento
  for all
  using (account_id = auth.uid())
  with check (account_id = auth.uid());

revoke all on public.notifica_timer_allenamento from public, anon;
-- GRANT espliciti: RLS da sola non basta, senza GRANT tabella il
-- ruolo authenticated riceve "permission denied" (lezione
-- messaggi 2026-12-11). service_role bypassa RLS, non i GRANT:
-- waiter/cron leggono/aggiornano e la consegna aggiorna l'esito
-- sui dispositivi campanella.
grant select, insert, update, delete
  on public.notifica_timer_allenamento to authenticated;
grant select, insert, update, delete
  on public.notifica_timer_allenamento to service_role;
grant select, update on public.notifiche_dispositivi to service_role;
