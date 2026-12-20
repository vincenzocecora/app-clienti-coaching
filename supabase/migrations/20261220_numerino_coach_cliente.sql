-- Numerino coach/cliente: stato dedicato solo per i feedback macro
-- visti dal coach (il resto si conta da messaggi/checks/profiles).
create table if not exists public.numerino_coach_stato (
  coach_id uuid primary key,
  feedback_visti_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
alter table public.numerino_coach_stato enable row level security;
revoke all on public.numerino_coach_stato from public, anon, authenticated;
grant select, insert, update, delete on public.numerino_coach_stato to service_role;
