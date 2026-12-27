alter table public.profiles add column if not exists sesso text check (sesso in ('Uomo','Donna'));
grant select, insert, update on public.profiles to authenticated;
