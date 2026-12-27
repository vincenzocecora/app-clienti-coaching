-- Rimozione completa del percorso separato notifica nota coach
-- (decisione Vincenzo 2026-12-20): le note generali del coach
-- restano in scheda, ma non generano piu alcuna notifica.
drop table if exists public.notifica_nota_coach_log;
