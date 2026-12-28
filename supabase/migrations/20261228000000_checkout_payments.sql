-- What a checkout buyer says they paid. Staff check it against their own GCash, Maya or bank account.
-- Run once in Supabase → SQL Editor.

create table if not exists public.checkout_payments (
  id            uuid primary key default gen_random_uuid(),
  order_number  text not null,
  total         numeric not null,
  items         text,
  method        text not null check (method in ('gcash', 'maya', 'bank')),
  reference     text not null,
  mobile        text not null,
  status        text not null default 'new' check (status in ('new', 'received', 'not_found')),
  created_at    timestamptz not null default now()
);
alter table public.checkout_payments enable row level security;
drop policy if exists "staff full access" on public.checkout_payments;
create policy "staff full access" on public.checkout_payments for all to authenticated using (public.is_staff()) with check (public.is_staff());
