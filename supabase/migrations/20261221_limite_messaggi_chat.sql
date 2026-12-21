-- Limite messaggi chat (2026-12-21, regola Vincenzo): massimo
-- 1500 caratteri per cliente e coach. Eseguire in Supabase > SQL
-- Editor PRIMA del deploy. NOT VALID conserva eventuali messaggi
-- storici piu lunghi, ma applica subito il vincolo a ogni nuovo
-- inserimento/modifica, anche fuori dall'interfaccia.
alter table public.messaggi
  drop constraint if exists messaggi_testo_max_1500;
alter table public.messaggi
  add constraint messaggi_testo_max_1500
  check (char_length(testo) <= 1500) not valid;
