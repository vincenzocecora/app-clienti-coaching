-- Calendario COACH: appuntamenti di clienti senza programmazione
-- + avviso solo-coach "promemoria già inviato" (2026-12-18).
--
-- - appuntamenti_calendario_coach: una riga per cliente, SOLO per
--   chi non ha una programmazione. Con scheda la fonte resta
--   prossimoCheck della scheda più recente (sync invariata) e
--   questa tabella non viene usata; nessuna scheda viene creata
--   per un appuntamento solo-calendario.
-- - promemoria_check_log: il coach può LEGGERE il log (solo
--   select, RLS is_coach) per mostrare nel calendario l'avviso
--   "promemoria già inviato" quando modifica/elimina un check.
--   Nessun messaggio automatico di correzione: avvisa lui il
--   cliente in chat. Scrittura log invariata: solo service_role.
--
-- Eseguire PRIMA di pubblicare il codice che usa la nuova tabella
-- (il pannello comunque non si rompe senza: calendario con scheda
-- e avviso dai messaggi chat restano funzionanti, l'aggiunta di un
-- cliente senza programmazione segnala errore finché manca).
--
-- Rimozione: drop table public.appuntamenti_calendario_coach;
-- drop policy "promemoria log lettura coach"
--   on public.promemoria_check_log;
-- revoke select on public.promemoria_check_log from authenticated;

create table if not exists public.appuntamenti_calendario_coach (
  cliente_id uuid primary key references public.profiles(id) on delete cascade,
  data_check date not null,
  ora_check text not null check (ora_check ~ '^([01][0-9]|2[0-3]):[0-5][0-9]$'),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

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

-- Avviso solo-coach nel calendario: lettura log promemoria.
drop policy if exists "promemoria log lettura coach" on public.promemoria_check_log;
create policy "promemoria log lettura coach"
  on public.promemoria_check_log
  for select
  using (public.is_coach());

grant select on public.promemoria_check_log to authenticated;
grant select, insert, update, delete on public.promemoria_check_log to service_role;
grant execute on function public.is_coach() to authenticated, service_role;
