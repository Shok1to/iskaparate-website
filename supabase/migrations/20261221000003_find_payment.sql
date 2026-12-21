-- After the buyer chooses an option, they confirm it and say how they paid. Run once in Supabase → SQL Editor.
-- Staff check the payment in their own GCash, Maya or bank account: what the buyer types here is only a claim.

alter table public.find_requests
  add column if not exists confirmed_at         timestamptz,
  add column if not exists payment_method       text check (payment_method in ('gcash', 'maya', 'bank')),
  add column if not exists payment_ref          text,
  add column if not exists payment_reported_at  timestamptz;
