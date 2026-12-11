-- Orders by text message.
-- Run once in Supabase → SQL Editor, after 20261207000000_init.sql.
--
-- A buyer sends a request from the cart. The server texts each vendor. The vendor replies
--   A = accept  →  buyer is texted "Confirmed"
--   L = later   →  buyer is texted "Order Later"
--   N = no      →  buyer is texted "Decline Order"
-- Every function here can only be called by the website's server (service role key).

-- Buyers don't need an account to send a request. The token lets their browser check the status.
alter table public.orders alter column buyer_id drop not null;
alter table public.orders add column status_token text not null unique
  default replace(gen_random_uuid()::text, '-', '');

-- Every text sent and received
create table public.sms_log (
  id            uuid primary key default gen_random_uuid(),
  direction     text not null check (direction in ('in', 'out')),
  phone         text not null,
  body          text not null,
  event_id      text unique,                       -- incoming: stops the same text being handled twice
  order_shop_id uuid references public.order_shops (id) on delete set null,
  ok            boolean not null default true,
  created_at    timestamptz not null default now()
);
alter table public.sms_log enable row level security;
create policy "staff full access" on public.sms_log for all to authenticated
  using (public.is_staff()) with check (public.is_staff());

-- Last 10 digits, so 0917…, +63917… and 63917… all match
create or replace function public.ph_mobile(p text) returns text
language sql immutable set search_path = ''
as $$ select right(regexp_replace(coalesce(p, ''), '\D', '', 'g'), 10) $$;

-- Save a buyer's request and return what to text each vendor. Prices come from the database.
create or replace function public.create_sms_order(
  p_items jsonb, p_name text, p_mobile text, p_address text, p_city text,
  p_shop_notes jsonb default '{}'::jsonb
) returns jsonb
language plpgsql security definer set search_path = ''
as $$
declare
  v_mobile text := public.ph_mobile(p_mobile);
  v_order  public.orders;
  v_item   jsonb;
  v_prod   public.products;
  v_size   public.product_sizes;
  v_price  numeric(10,2);
  v_name   text;
  v_qty    int;
  v_os_id  uuid;
  v_shop   text;
begin
  if v_mobile !~ '^9[0-9]{9}$' then raise exception 'bad_mobile'; end if;
  if coalesce(trim(p_name), '') = '' or coalesce(trim(p_address), '') = '' or coalesce(trim(p_city), '') = '' then
    raise exception 'missing_details';
  end if;
  if jsonb_typeof(p_items) <> 'array' or jsonb_array_length(p_items) not between 1 and 20 then
    raise exception 'bad_item';
  end if;
  -- Texts cost money: limit how often requests can be sent
  if (select count(*) from public.orders where public.ph_mobile(contact_mobile) = v_mobile
        and created_at > now() - interval '1 hour') >= 3
     or (select count(*) from public.orders where created_at > now() - interval '1 hour') >= 30 then
    raise exception 'rate_limited';
  end if;

  insert into public.orders (contact_name, contact_mobile, delivery_address, delivery_city)
  values (left(trim(p_name), 80), v_mobile, left(trim(p_address), 200), left(trim(p_city), 80))
  returning * into v_order;

  for v_item in select * from jsonb_array_elements(p_items) loop
    select p.* into v_prod from public.products p
      join public.shops s on s.id = p.shop_id
      where p.id = v_item->>'product_id' and p.status = 'active' and s.status = 'live';
    if v_prod.id is null then raise exception 'bad_item'; end if;
    v_qty := coalesce((v_item->>'qty')::int, 1);
    if v_qty not between 1 and 99 then raise exception 'bad_item'; end if;
    v_price := v_prod.price; v_name := v_prod.name;
    if coalesce(v_item->>'size_code', '') <> '' then
      select * into v_size from public.product_sizes where product_id = v_prod.id and code = v_item->>'size_code';
      if v_size.id is null then raise exception 'bad_item'; end if;
      v_price := v_size.price; v_name := v_prod.name || ', ' || v_size.label;
    end if;

    select id into v_os_id from public.order_shops where order_id = v_order.id and shop_id = v_prod.shop_id;
    if v_os_id is null then
      if not exists (select 1 from public.shop_private where shop_id = v_prod.shop_id
                       and public.ph_mobile(mobile) ~ '^9[0-9]{9}$') then
        select name into v_shop from public.shops where id = v_prod.shop_id;
        raise exception 'no_vendor_phone:%', v_shop;
      end if;
      insert into public.order_shops (order_id, shop_id, delivery_fee, needed_by_slot, buyer_notes)
      select v_order.id, s.id, s.delivery_fee,
             left(p_shop_notes->s.id->>'date', 60), left(p_shop_notes->s.id->>'notes', 120)
        from public.shops s where s.id = v_prod.shop_id
      returning id into v_os_id;
    end if;

    insert into public.order_items (order_shop_id, product_id, size_code, name, unit_price, qty)
    values (v_os_id, v_prod.id, nullif(v_item->>'size_code', ''), v_name, v_price, v_qty);
    update public.order_shops set items_total = items_total + v_price * v_qty where id = v_os_id;
  end loop;

  update public.orders o set
    items_total    = (select sum(items_total)  from public.order_shops where order_id = o.id),
    delivery_total = (select sum(delivery_fee) from public.order_shops where order_id = o.id)
  where o.id = v_order.id;

  return jsonb_build_object(
    'order_number', v_order.order_number,
    'token', v_order.status_token,
    'city', v_order.delivery_city,
    'shops', (select jsonb_agg(jsonb_build_object(
        'order_shop_id', os.id, 'shop_name', s.name, 'vendor_mobile', public.ph_mobile(sp.mobile),
        'items_total', os.items_total, 'delivery_fee', os.delivery_fee,
        'needed_by', os.needed_by_slot, 'notes', os.buyer_notes,
        'items', (select jsonb_agg(jsonb_build_object('name', i.name, 'qty', i.qty)) from public.order_items i where i.order_shop_id = os.id)))
      from public.order_shops os
      join public.shops s on s.id = os.shop_id
      join public.shop_private sp on sp.shop_id = os.shop_id
      where os.order_id = v_order.id));
end $$;

-- Once no shop is still waiting, the order moves on
create or replace function public.settle_order(p_order_id uuid) returns void
language sql security definer set search_path = ''
as $$
  update public.orders o set status = case
      when exists (select 1 from public.order_shops where order_id = o.id and status = 'accepted') then 'ready_to_pay'
      else 'cancelled' end
   where o.id = p_order_id and o.status = 'waiting_for_sellers'
     and not exists (select 1 from public.order_shops where order_id = o.id and status in ('waiting', 'counter_offer'))
$$;

-- A text arrived from p_sender. p_code is 'A', 'L', 'N' or null (not understood).
create or replace function public.sms_vendor_reply(
  p_event_id text, p_sender text, p_text text, p_code text, p_order_number bigint default null
) returns jsonb
language plpgsql security definer set search_path = ''
as $$
declare
  v_mobile text := public.ph_mobile(p_sender);
  v_count  int;
  v_os     public.order_shops;
  v_order  public.orders;
  v_shop   text;
  v_status text;
begin
  -- Only vendors' numbers are acted on; other texts to the phone are ignored and not stored
  if v_mobile !~ '^9[0-9]{9}$'
     or not exists (select 1 from public.shop_private where public.ph_mobile(mobile) = v_mobile) then
    return jsonb_build_object('result', 'unknown_sender');
  end if;

  insert into public.sms_log (direction, phone, body, event_id)
  values ('in', v_mobile, left(p_text, 300), p_event_id)
  on conflict (event_id) do nothing;
  if not found then return jsonb_build_object('result', 'duplicate'); end if;

  if p_code is null or p_code not in ('A', 'L', 'N') then
    return jsonb_build_object('result', 'help');
  end if;

  select count(*) into v_count from public.order_shops os
    join public.shop_private sp on sp.shop_id = os.shop_id
    join public.orders o on o.id = os.order_id
   where public.ph_mobile(sp.mobile) = v_mobile and os.status = 'waiting' and os.answer_by > now()
     and (p_order_number is null or o.order_number = p_order_number);

  if v_count = 0 then return jsonb_build_object('result', 'none_waiting'); end if;
  if v_count > 1 then
    return jsonb_build_object('result', 'which_order', 'order_numbers',
      (select jsonb_agg(o.order_number order by o.order_number) from public.order_shops os
         join public.shop_private sp on sp.shop_id = os.shop_id
         join public.orders o on o.id = os.order_id
        where public.ph_mobile(sp.mobile) = v_mobile and os.status = 'waiting' and os.answer_by > now()));
  end if;

  select os.* into v_os from public.order_shops os
    join public.shop_private sp on sp.shop_id = os.shop_id
    join public.orders o on o.id = os.order_id
   where public.ph_mobile(sp.mobile) = v_mobile and os.status = 'waiting' and os.answer_by > now()
     and (p_order_number is null or o.order_number = p_order_number)
   for update of os;

  v_status := case p_code when 'A' then 'accepted' when 'L' then 'counter_offer' else 'declined' end;
  update public.order_shops set status = v_status, answered_at = now() where id = v_os.id;
  update public.sms_log set order_shop_id = v_os.id where event_id = p_event_id;
  perform public.settle_order(v_os.order_id);

  select * into v_order from public.orders where id = v_os.order_id;
  select name into v_shop from public.shops where id = v_os.shop_id;
  return jsonb_build_object('result', 'answered', 'status', v_status, 'order_number', v_order.order_number,
    'order_shop_id', v_os.id, 'shop_name', v_shop, 'buyer_mobile', v_order.contact_mobile,
    'total', v_os.items_total + v_os.delivery_fee);
end $$;

-- Record an outgoing text. If a vendor couldn't be texted, their part of the order is cancelled.
create or replace function public.sms_sent(
  p_phone text, p_body text, p_order_shop_id uuid, p_ok boolean, p_cancel_if_failed boolean default false
) returns void
language plpgsql security definer set search_path = ''
as $$
declare v_order uuid;
begin
  insert into public.sms_log (direction, phone, body, order_shop_id, ok)
  values ('out', public.ph_mobile(p_phone), p_body, p_order_shop_id, p_ok);
  if not p_ok and p_cancel_if_failed then
    update public.order_shops set status = 'cancelled' where id = p_order_shop_id and status = 'waiting'
    returning order_id into v_order;
    if v_order is not null then perform public.settle_order(v_order); end if;
  end if;
end $$;

-- What the buyer's browser shows while waiting. No phone numbers or addresses.
create or replace function public.sms_order_status(p_token text) returns jsonb
language plpgsql security definer set search_path = ''
as $$
declare v_order public.orders;
begin
  select * into v_order from public.orders where status_token = p_token;
  if v_order.id is null then return null; end if;
  update public.order_shops set status = 'expired'
   where order_id = v_order.id and status = 'waiting' and answer_by <= now();
  perform public.settle_order(v_order.id);
  return jsonb_build_object(
    'order_number', v_order.order_number,
    'created_at', v_order.created_at,
    'shops', (select jsonb_agg(jsonb_build_object(
        'name', s.name, 'status', os.status, 'total', os.items_total + os.delivery_fee,
        'items', (select jsonb_agg(jsonb_build_object('name', i.name, 'qty', i.qty)) from public.order_items i where i.order_shop_id = os.id))
        order by s.name)
      from public.order_shops os join public.shops s on s.id = os.shop_id
     where os.order_id = v_order.id));
end $$;

-- Server only
do $$
declare f text;
begin
  foreach f in array array[
    'public.create_sms_order(jsonb, text, text, text, text, jsonb)',
    'public.settle_order(uuid)',
    'public.sms_vendor_reply(text, text, text, text, bigint)',
    'public.sms_sent(text, text, uuid, boolean, boolean)',
    'public.sms_order_status(text)']
  loop
    execute format('revoke execute on function %s from public, anon, authenticated', f);
    execute format('grant execute on function %s to service_role', f);
  end loop;
end $$;
