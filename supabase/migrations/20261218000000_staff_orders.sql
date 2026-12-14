-- Orders that staff record on the Admin page (from a "Can't find it?" request or a chat),
-- with Iskaparate's fee. Website checkout orders stay in public.orders.

create table public.admin_settings (
  id          boolean primary key default true check (id),   -- one row only
  fee_percent numeric(5,2) not null default 10 check (fee_percent between 0 and 100)
);
insert into public.admin_settings default values;

create table public.staff_orders (
  id              uuid primary key default gen_random_uuid(),
  number          bigint generated always as identity,
  source          text not null default 'chat' check (source in ('find', 'chat', 'other')),
  find_request_id uuid references public.find_requests (id) on delete set null,
  buyer_name      text check (char_length(buyer_name) <= 80),
  mobile          text not null check (mobile ~ '^9[0-9]{9}$'),
  item            text not null check (char_length(item) between 1 and 300),
  item_price      numeric(10,2) not null check (item_price > 0),
  delivery_fee    numeric(10,2) not null default 0 check (delivery_fee >= 0),
  -- copied from the setting when the order is recorded, so later changes don't alter old orders
  fee_percent     numeric(5,2) not null check (fee_percent between 0 and 100),
  -- the fee is added on top of the item price; delivery carries none
  fee             numeric(10,2) generated always as (round(item_price * fee_percent / 100, 2)) stored,
  total           numeric(10,2) generated always as (item_price + round(item_price * fee_percent / 100, 2) + delivery_fee) stored,
  status          text not null default 'agreed' check (status in ('agreed', 'paid', 'delivered', 'cancelled')),
  note            text check (char_length(note) <= 500),
  created_at      timestamptz not null default now()
);

alter table public.admin_settings enable row level security;
alter table public.staff_orders   enable row level security;
create policy "staff full access" on public.admin_settings for all to authenticated using (public.is_staff()) with check (public.is_staff());
create policy "staff full access" on public.staff_orders   for all to authenticated using (public.is_staff()) with check (public.is_staff());
revoke all on public.admin_settings, public.staff_orders from anon;
grant select, update on public.admin_settings to authenticated;
grant select, insert, update on public.staff_orders to authenticated;
