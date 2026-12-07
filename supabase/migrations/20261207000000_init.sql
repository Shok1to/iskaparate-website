-- Iskaparate.ph — database setup for Supabase (Postgres)
-- Run once in a new Supabase project: Dashboard → SQL Editor → paste → Run.
-- Then run supabase/seed.sql for the sample shops and products.
--
-- Who can do what (Row Level Security):
--   * Anyone can read live shops, products, sizes, wholesale prices and reviews.
--   * Anyone can submit the vendor application, Academy sign-up and "Can't find it?" forms,
--     but cannot read them back.
--   * Signed-in buyers (phone OTP via Supabase Auth) place orders through place_order(),
--     which takes prices from the database, never from the browser. They see only their own orders.
--   * Vendors don't log in: they answer the link in their order text, handled by respond_to_order().
--   * Iskaparate staff (listed in public.staff) can see and change everything.
--   * Payments and payouts are written only by the server (service role key), never from the browser.
-- Money is stored in pesos as numeric(10,2).

create extension if not exists pgcrypto;

-- ---------------------------------------------------------------- staff
create table public.staff (
  user_id    uuid primary key references auth.users (id) on delete cascade,
  full_name  text not null,
  role       text not null default 'store_minder' check (role in ('store_minder', 'admin')),
  created_at timestamptz not null default now()
);

create or replace function public.is_staff()
returns boolean
language sql stable security definer set search_path = ''
as $$ select exists (select 1 from public.staff where user_id = auth.uid()) $$;

-- ---------------------------------------------------------------- partners
create table public.partner_organisations (
  id            uuid primary key default gen_random_uuid(),
  name          text not null,
  kind          text not null check (kind in ('cooperative', 'foundation', 'local_government', 'other')),
  partner_code  text not null unique,           -- e.g. COOP-1234, typed on the vendor application
  contact_email text,
  created_at    timestamptz not null default now()
);

-- ---------------------------------------------------------------- catalogue
create table public.categories (
  id          text primary key,                  -- food, home, crafts, services, wholesale, bundle
  name        text not null,
  color_group text not null check (color_group in ('pagkain', 'gamit', 'serbisyo', 'pakyawan')),
  sort        int  not null default 0
);

create table public.shops (
  id                text primary key,            -- short slug, e.g. 'rosa'
  name              text not null,
  short_name        text,                        -- 'Aling Rosa'
  area              text not null,               -- 'Cubao, Quezon City'
  delivery_mode     text not null check (delivery_mode in ('seller', 'courier')),
  delivery_note     text,
  delivery_fee      numeric(10,2) not null default 0,
  story             text,
  reply_minutes     int,                         -- "usually answers within 30 minutes"
  partner_id        uuid references public.partner_organisations (id),
  id_checked        boolean not null default false,
  status            text not null default 'draft' check (status in ('draft', 'live', 'paused')),
  created_at        timestamptz not null default now()
);

-- Private vendor details: staff only
create table public.shop_private (
  shop_id        text primary key references public.shops (id) on delete cascade,
  owner_name     text not null,
  mobile         text not null,                  -- where order texts are sent
  payout_method  text check (payout_method in ('gcash', 'maya')),
  payout_number  text,
  id_type        text,                           -- which ID was shown (number and image are NOT stored)
  id_checked_at  timestamptz,
  id_checked_by  uuid references public.staff (user_id),
  notes          text
);

create table public.products (
  id            text primary key,                -- slug used in /product?id=...
  shop_id       text not null references public.shops (id),
  category_id   text not null references public.categories (id),
  kind          text not null check (kind in ('made_to_order', 'in_stock', 'service')),
  name          text not null,
  card_name     text,                            -- shorter name on product cards
  description   text,
  ingredients   text,
  allergens     text,
  price         numeric(10,2) not null check (price >= 0),
  price_is_from boolean not null default false,  -- "From ₱900"
  tag           text,                            -- 'Made to order · 2 days'
  lead_text     text,                            -- 'ready in 2 days'
  image_path    text,
  is_bundle     boolean not null default false,
  show_on_home  boolean not null default true,
  status        text not null default 'active' check (status in ('active', 'hidden')),
  created_at    timestamptz not null default now()
);
create index on public.products (shop_id);
create index on public.products (category_id);

create table public.product_sizes (
  id          uuid primary key default gen_random_uuid(),
  product_id  text not null references public.products (id) on delete cascade,
  code        text not null,                     -- '500'
  label       text not null,                     -- '500 g'
  price       numeric(10,2) not null check (price >= 0),
  is_default  boolean not null default false,
  sort        int not null default 0,
  unique (product_id, code)
);

-- Prices for approved resellers
create table public.wholesale_tiers (
  id          uuid primary key default gen_random_uuid(),
  product_id  text not null references public.products (id) on delete cascade,
  size_code   text,                              -- null = any size
  min_qty     int  not null check (min_qty > 0),
  unit_price  numeric(10,2) not null check (unit_price >= 0),
  unique nulls not distinct (product_id, size_code, min_qty)
);

-- Which shops supply a curated bundle (each is paid their share)
create table public.bundle_parts (
  bundle_id   text not null references public.products (id) on delete cascade,
  shop_id     text not null references public.shops (id),
  description text not null,
  shop_share  numeric(10,2),
  primary key (bundle_id, shop_id)
);

-- ---------------------------------------------------------------- buyers and resellers
create table public.profiles (
  id         uuid primary key references auth.users (id) on delete cascade,
  full_name  text,
  mobile     text,
  email      text,
  created_at timestamptz not null default now()
);

create table public.resellers (
  id            uuid primary key default gen_random_uuid(),
  user_id       uuid not null unique references auth.users (id) on delete cascade,
  business_name text not null,
  business_kind text,                            -- sari-sari store, office, event…
  status        text not null default 'pending' check (status in ('pending', 'approved', 'rejected')),
  approved_at   timestamptz,
  created_at    timestamptz not null default now()
);

create table public.shop_follows (
  user_id    uuid not null references auth.users (id) on delete cascade,
  shop_id    text not null references public.shops (id) on delete cascade,
  created_at timestamptz not null default now(),
  primary key (user_id, shop_id)
);

-- ---------------------------------------------------------------- orders
-- One order (request #4821) can include several shops; each shop answers separately.
create sequence public.order_number_seq start 4821;

create table public.orders (
  id               uuid primary key default gen_random_uuid(),
  order_number     bigint not null unique default nextval('public.order_number_seq'),
  buyer_id         uuid not null references auth.users (id),
  contact_name     text not null,
  contact_mobile   text not null,
  delivery_address text not null,
  delivery_city    text not null,
  status           text not null default 'waiting_for_sellers'
                   check (status in ('waiting_for_sellers', 'ready_to_pay', 'paid', 'completed', 'cancelled')),
  items_total      numeric(10,2) not null default 0,
  delivery_total   numeric(10,2) not null default 0,
  created_at       timestamptz not null default now()
);
create index on public.orders (buyer_id);

create table public.order_shops (
  id                 uuid primary key default gen_random_uuid(),
  order_id           uuid not null references public.orders (id) on delete cascade,
  shop_id            text not null references public.shops (id),
  status             text not null default 'waiting'
                     check (status in ('waiting', 'accepted', 'counter_offer', 'declined', 'expired', 'cancelled',
                                       'paid', 'preparing', 'out_for_delivery', 'with_courier',
                                       'delivered', 'received', 'problem_reported', 'seller_paid', 'refunded')),
  needed_by          date,
  needed_by_slot     text,                         -- 'afternoon'
  buyer_notes        text,
  items_total        numeric(10,2) not null default 0,
  delivery_fee       numeric(10,2) not null default 0,
  counter_date       date,                         -- seller's suggestion
  counter_price      numeric(10,2),
  counter_message    text,
  texted_at          timestamptz not null default now(),
  answer_by          timestamptz not null default now() + interval '2 hours',
  answered_at        timestamptz,
  courier            text,
  waybill            text,
  delivered_at       timestamptz,
  received_at        timestamptz,
  return_window_ends timestamptz,                  -- received_at + 3 days
  seller_paid_at     timestamptz,
  unique (order_id, shop_id)
);
create index on public.order_shops (shop_id, status);

-- The secret link in the vendor's order text. Staff/server only.
create table public.order_shop_links (
  order_shop_id uuid primary key references public.order_shops (id) on delete cascade,
  token         text not null unique default encode(gen_random_bytes(18), 'hex'),
  created_at    timestamptz not null default now()
);

create table public.order_items (
  id             uuid primary key default gen_random_uuid(),
  order_shop_id  uuid not null references public.order_shops (id) on delete cascade,
  product_id     text not null references public.products (id),
  size_code      text,
  name           text not null,                    -- name at time of order
  unit_price     numeric(10,2) not null,
  qty            int not null check (qty > 0)
);

-- GCash, Maya or InstaPay only. Written by the server after the payment provider confirms.
create table public.payments (
  id           uuid primary key default gen_random_uuid(),
  order_id     uuid not null references public.orders (id),
  method       text not null check (method in ('gcash', 'maya', 'instapay')),
  amount       numeric(10,2) not null check (amount > 0),
  status       text not null default 'pending' check (status in ('pending', 'held', 'refunded', 'failed')),
  provider_ref text,
  paid_at      timestamptz,
  created_at   timestamptz not null default now()
);

-- Money sent to vendors: 30% advance for made-to-order items, the rest after the return window.
create table public.payouts (
  id             uuid primary key default gen_random_uuid(),
  order_shop_id  uuid not null references public.order_shops (id),
  kind           text not null check (kind in ('advance', 'final')),
  amount         numeric(10,2) not null check (amount >= 0),
  commission     numeric(10,2) not null default 0,
  status         text not null default 'scheduled' check (status in ('scheduled', 'sent', 'cancelled')),
  sent_at        timestamptz,
  created_at     timestamptz not null default now()
);

create table public.reviews (
  id             uuid primary key default gen_random_uuid(),
  shop_id        text not null references public.shops (id),
  product_id     text references public.products (id),
  order_shop_id  uuid unique references public.order_shops (id),  -- one review per received order
  buyer_id       uuid references auth.users (id),
  display_name   text not null,                                   -- 'Mika D.'
  rating         int not null check (rating between 1 and 5),
  body           text,
  created_at     timestamptz not null default now()
);
create index on public.reviews (shop_id);

-- ---------------------------------------------------------------- forms
create table public.vendor_applications (
  id              uuid primary key default gen_random_uuid(),
  mobile          text not null check (mobile ~ '^9[0-9]{9}$'),   -- 10 digits after +63
  mobile_verified boolean not null default false,
  full_name       text not null,
  city            text not null,
  sells           text not null,
  channels        text[] not null default '{}',                   -- Facebook, Face to face, …
  id_type         text not null,
  partner_code    text,
  agreed_terms    boolean not null check (agreed_terms),
  ai_data_opt_in  boolean not null default false,                 -- Ascend Aegis, optional
  status          text not null default 'new'
                  check (status in ('new', 'call_scheduled', 'id_checked', 'photos_done', 'live', 'rejected')),
  shop_id         text references public.shops (id),              -- set when the shop goes live
  created_at      timestamptz not null default now()
);

create table public.academy_signups (
  id                uuid primary key default gen_random_uuid(),
  first_name        text not null,
  last_name         text not null,
  address_line1     text,
  address_line2     text,
  city              text,
  province          text,
  zip               text check (zip is null or zip ~ '^[0-9]{4}$'),
  country           text not null default 'Philippines',
  mobile            text not null,
  landline          text,
  email             text not null check (email ~* '^[^@\s]+@[^@\s]+\.[^@\s]+$'),
  business_name     text not null,
  business_type     text not null,
  sells             text,
  business_address  text,
  business_city     text,
  business_province text,
  business_phone    text,
  business_website  text,
  business_email    text,
  topics            text[] not null default '{}',
  privacy_consent   boolean not null check (privacy_consent),
  marketing_opt_in  boolean not null default false,
  status            text not null default 'new' check (status in ('new', 'contacted', 'in_batch', 'withdrawn')),
  batch             int,
  created_at        timestamptz not null default now()
);

-- "Can't find it?" helper chat
create table public.find_requests (
  id          uuid primary key default gen_random_uuid(),
  wants       text not null,
  budget      text,
  needed_when text,
  deliver_to  text,
  mobile      text not null,
  buyer_id    uuid references auth.users (id),
  status      text not null default 'new'
              check (status in ('new', 'asking_vendor', 'options_sent', 'buyer_paid', 'ordered', 'closed')),
  created_at  timestamptz not null default now()
);

-- Options found by staff. The source shop is never shown to the buyer.
create table public.find_options (
  id            uuid primary key default gen_random_uuid(),
  request_id    uuid not null references public.find_requests (id) on delete cascade,
  label         text not null,                    -- A, B, C
  description   text not null,
  price         numeric(10,2) not null,           -- delivery included
  delivery_days text,
  source        text,                             -- our vendor or the outside shop (staff only)
  chosen        boolean not null default false
);

-- ---------------------------------------------------------------- functions

-- A buyer sends a request to the sellers. Prices come from the database.
-- items: [{"product_id":"ube","size_code":"500","qty":2}, ...]
-- shop_notes: {"rosa":{"needed_by":"2026-12-14","slot":"afternoon","notes":"Less sweet"}}
create or replace function public.place_order(
  items jsonb, contact_name text, contact_mobile text,
  delivery_address text, delivery_city text, shop_notes jsonb default '{}'::jsonb
) returns bigint
language plpgsql security definer set search_path = ''
as $$
declare
  v_order   public.orders;
  v_item    jsonb;
  v_prod    public.products;
  v_price   numeric(10,2);
  v_name    text;
  v_size    public.product_sizes;
  v_os      public.order_shops;
  v_qty     int;
begin
  if auth.uid() is null then raise exception 'Sign in with your mobile number first'; end if;
  if jsonb_typeof(items) <> 'array' or jsonb_array_length(items) = 0 then raise exception 'Your cart is empty'; end if;

  insert into public.orders (buyer_id, contact_name, contact_mobile, delivery_address, delivery_city)
  values (auth.uid(), contact_name, contact_mobile, delivery_address, delivery_city)
  returning * into v_order;

  for v_item in select * from jsonb_array_elements(items) loop
    select p.* into v_prod from public.products p
      join public.shops s on s.id = p.shop_id
      where p.id = v_item->>'product_id' and p.status = 'active' and s.status = 'live';
    if v_prod.id is null then raise exception 'Item % is not available', v_item->>'product_id'; end if;

    v_qty := coalesce((v_item->>'qty')::int, 1);
    if v_qty < 1 or v_qty > 999 then raise exception 'Invalid quantity'; end if;
    v_price := v_prod.price; v_name := v_prod.name;
    if v_item ? 'size_code' then
      select * into v_size from public.product_sizes where product_id = v_prod.id and code = v_item->>'size_code';
      if v_size.id is null then raise exception 'Size not found'; end if;
      v_price := v_size.price; v_name := v_prod.name || ', ' || v_size.label;
    end if;

    select * into v_os from public.order_shops where order_id = v_order.id and shop_id = v_prod.shop_id;
    if v_os.id is null then
      insert into public.order_shops (order_id, shop_id, delivery_fee, needed_by, needed_by_slot, buyer_notes)
      select v_order.id, v_prod.shop_id, s.delivery_fee,
             nullif(shop_notes->v_prod.shop_id->>'needed_by', '')::date,
             shop_notes->v_prod.shop_id->>'slot',
             shop_notes->v_prod.shop_id->>'notes'
        from public.shops s where s.id = v_prod.shop_id
      returning * into v_os;
      insert into public.order_shop_links (order_shop_id) values (v_os.id);
    end if;

    insert into public.order_items (order_shop_id, product_id, size_code, name, unit_price, qty)
    values (v_os.id, v_prod.id, v_item->>'size_code', v_name, v_price, v_qty);
    update public.order_shops set items_total = items_total + v_price * v_qty where id = v_os.id;
  end loop;

  update public.orders o set
    items_total    = (select sum(items_total)  from public.order_shops where order_id = o.id),
    delivery_total = (select sum(delivery_fee) from public.order_shops where order_id = o.id)
  where o.id = v_order.id;

  return v_order.order_number;  -- the server then texts each vendor their link
end $$;

-- A vendor answers the link in their order text: accept, counter (new date/price) or decline.
create or replace function public.respond_to_order(
  link_token text, answer text,
  new_date date default null, new_price numeric default null, message text default null
) returns text
language plpgsql security definer set search_path = ''
as $$
declare
  v_os public.order_shops;
begin
  select os.* into v_os from public.order_shops os
    join public.order_shop_links l on l.order_shop_id = os.id
    where l.token = link_token;
  if v_os.id is null then raise exception 'This link is not valid'; end if;
  if v_os.status <> 'waiting' then return v_os.status; end if;
  if now() > v_os.answer_by then
    update public.order_shops set status = 'expired', answered_at = now() where id = v_os.id;
    return 'expired';
  end if;
  if answer not in ('accept', 'counter', 'decline') then raise exception 'Unknown answer'; end if;

  update public.order_shops set
    status          = case answer when 'accept' then 'accepted' when 'counter' then 'counter_offer' else 'declined' end,
    counter_date    = case when answer = 'counter' then new_date end,
    counter_price   = case when answer = 'counter' then new_price end,
    counter_message = case when answer = 'counter' then message end,
    answered_at     = now()
  where id = v_os.id;

  -- When every shop has answered and at least one accepted, the buyer can pay.
  update public.orders o set status = 'ready_to_pay'
   where o.id = v_os.order_id
     and not exists (select 1 from public.order_shops where order_id = o.id and status in ('waiting', 'counter_offer'))
     and exists (select 1 from public.order_shops where order_id = o.id and status = 'accepted');

  return case answer when 'accept' then 'accepted' when 'counter' then 'counter_offer' else 'declined' end;
end $$;

-- The buyer taps "I received it": starts the 3-day return window.
create or replace function public.mark_received(p_order_shop_id uuid) returns void
language plpgsql security definer set search_path = ''
as $$
begin
  update public.order_shops os set status = 'received', received_at = now(), return_window_ends = now() + interval '3 days'
    from public.orders o
   where os.id = p_order_shop_id and o.id = os.order_id and o.buyer_id = auth.uid()
     and os.status in ('out_for_delivery', 'with_courier', 'delivered');
  if not found then raise exception 'This order can''t be marked as received yet'; end if;
end $$;

-- Public review summary for shop pages ("4.9 from 128 reviews")
create view public.shop_ratings with (security_invoker = true) as
  select shop_id, round(avg(rating)::numeric, 1) as rating, count(*) as review_count
    from public.reviews group by shop_id;

-- New sign-ups get a profile row
create or replace function public.handle_new_user() returns trigger
language plpgsql security definer set search_path = ''
as $$
begin
  insert into public.profiles (id, mobile, email) values (new.id, new.phone, new.email)
  on conflict (id) do nothing;
  return new;
end $$;
create trigger on_auth_user_created after insert on auth.users
  for each row execute function public.handle_new_user();

-- ---------------------------------------------------------------- security (RLS)
alter table public.staff                 enable row level security;
alter table public.partner_organisations enable row level security;
alter table public.categories            enable row level security;
alter table public.shops                 enable row level security;
alter table public.shop_private          enable row level security;
alter table public.products              enable row level security;
alter table public.product_sizes         enable row level security;
alter table public.wholesale_tiers       enable row level security;
alter table public.bundle_parts          enable row level security;
alter table public.profiles              enable row level security;
alter table public.resellers             enable row level security;
alter table public.shop_follows          enable row level security;
alter table public.orders                enable row level security;
alter table public.order_shops           enable row level security;
alter table public.order_shop_links      enable row level security;
alter table public.order_items           enable row level security;
alter table public.payments              enable row level security;
alter table public.payouts               enable row level security;
alter table public.reviews               enable row level security;
alter table public.vendor_applications   enable row level security;
alter table public.academy_signups       enable row level security;
alter table public.find_requests         enable row level security;
alter table public.find_options          enable row level security;

-- Staff can do everything on every table
do $$
declare t text;
begin
  foreach t in array array['staff','partner_organisations','categories','shops','shop_private','products',
    'product_sizes','wholesale_tiers','bundle_parts','profiles','resellers','shop_follows','orders','order_shops',
    'order_shop_links','order_items','payments','payouts','reviews','vendor_applications','academy_signups',
    'find_requests','find_options']
  loop
    execute format('create policy "staff full access" on public.%I for all to authenticated using (public.is_staff()) with check (public.is_staff())', t);
  end loop;
end $$;

-- Public catalogue
create policy "anyone reads categories" on public.categories for select using (true);
create policy "anyone reads live shops" on public.shops for select using (status = 'live');
create policy "anyone reads partner names" on public.partner_organisations for select using (true);
create policy "anyone reads active products" on public.products for select
  using (status = 'active' and exists (select 1 from public.shops s where s.id = shop_id and s.status = 'live'));
create policy "anyone reads sizes" on public.product_sizes for select
  using (exists (select 1 from public.products p where p.id = product_id and p.status = 'active'));
create policy "anyone reads bundle parts" on public.bundle_parts for select using (true);
create policy "anyone reads reviews" on public.reviews for select using (true);

-- Wholesale prices: approved resellers only
create policy "approved resellers read tiers" on public.wholesale_tiers for select to authenticated
  using (exists (select 1 from public.resellers r where r.user_id = auth.uid() and r.status = 'approved'));

-- Buyers' own data
create policy "own profile" on public.profiles for all to authenticated
  using (id = auth.uid()) with check (id = auth.uid());
create policy "own reseller application" on public.resellers for select to authenticated using (user_id = auth.uid());
create policy "apply as reseller" on public.resellers for insert to authenticated
  with check (user_id = auth.uid() and status = 'pending');
create policy "own follows" on public.shop_follows for all to authenticated
  using (user_id = auth.uid()) with check (user_id = auth.uid());
create policy "own orders" on public.orders for select to authenticated using (buyer_id = auth.uid());
create policy "own order shops" on public.order_shops for select to authenticated
  using (exists (select 1 from public.orders o where o.id = order_id and o.buyer_id = auth.uid()));
create policy "own order items" on public.order_items for select to authenticated
  using (exists (select 1 from public.order_shops os join public.orders o on o.id = os.order_id
                 where os.id = order_shop_id and o.buyer_id = auth.uid()));
create policy "own payments" on public.payments for select to authenticated
  using (exists (select 1 from public.orders o where o.id = order_id and o.buyer_id = auth.uid()));

-- Only buyers who received the order can review it
create policy "review a received order" on public.reviews for insert to authenticated
  with check (buyer_id = auth.uid() and exists (
    select 1 from public.order_shops os join public.orders o on o.id = os.order_id
     where os.id = order_shop_id and o.buyer_id = auth.uid() and os.shop_id = reviews.shop_id
       and os.status in ('received', 'seller_paid')));

-- Public forms: anyone can submit, nobody can read back (staff only)
create policy "submit vendor application" on public.vendor_applications for insert to anon, authenticated
  with check (status = 'new' and mobile_verified = false and shop_id is null);
create policy "submit academy sign-up" on public.academy_signups for insert to anon, authenticated
  with check (status = 'new' and batch is null);
create policy "submit find request" on public.find_requests for insert to anon, authenticated
  with check (status = 'new' and (buyer_id is null or buyer_id = auth.uid()));

-- Functions callable from the website
revoke execute on function public.place_order(jsonb, text, text, text, text, jsonb) from public, anon;
grant  execute on function public.place_order(jsonb, text, text, text, text, jsonb) to authenticated;
revoke execute on function public.mark_received(uuid) from public, anon;
grant  execute on function public.mark_received(uuid) to authenticated;
grant  execute on function public.respond_to_order(text, text, date, numeric, text) to anon, authenticated;
revoke execute on function public.handle_new_user() from public, anon, authenticated;
