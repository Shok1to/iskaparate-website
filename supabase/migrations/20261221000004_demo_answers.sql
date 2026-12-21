-- The /demo page shows the answer a team member taps in Messenger. Run once in Supabase → SQL Editor.
-- Only the server (secret key) can read or write this table.

create table if not exists public.demo_answers (
  id          bigint generated always as identity primary key,
  answer      text not null check (answer in ('A', 'L', 'N')),
  created_at  timestamptz not null default now()
);
alter table public.demo_answers enable row level security;
