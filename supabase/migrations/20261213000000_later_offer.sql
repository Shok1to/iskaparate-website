-- "L" (later) now carries the vendor's offer: a new date, a smaller quantity, or both.
-- Run once in Supabase → SQL Editor, after 20261211000000_sms_orders.sql.

alter table public.order_shops add column if not exists counter_qty int check (counter_qty > 0);
-- The new date, as the vendor typed it, is kept in the existing counter_message column.

drop function if exists public.sms_vendor_reply(text, text, text, text, bigint);

-- A text arrived from p_sender. p_code is 'A', 'L', 'N' or null (not understood).
create or replace function public.sms_vendor_reply(
  p_event_id text, p_sender text, p_text text, p_code text, p_order_number bigint default null,
  p_later_date text default null, p_later_qty int default null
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
  v_ordered int;
  v_when   text := nullif(left(trim(coalesce(p_later_date, '')), 40), '');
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

  select coalesce(sum(qty), 0) into v_ordered from public.order_items where order_shop_id = v_os.id;
  select * into v_order from public.orders where id = v_os.order_id;
  -- "Later" must say what the vendor can do instead; until then the order stays waiting
  if p_code = 'L' then
    if v_when is null and p_later_qty is null then
      return jsonb_build_object('result', 'need_details', 'order_number', v_order.order_number);
    end if;
    if p_later_qty is not null and (p_later_qty < 1 or p_later_qty >= v_ordered) then
      return jsonb_build_object('result', 'bad_qty', 'order_number', v_order.order_number, 'ordered_qty', v_ordered);
    end if;
  end if;

  v_status := case p_code when 'A' then 'accepted' when 'L' then 'counter_offer' else 'declined' end;
  update public.order_shops set status = v_status, answered_at = now(),
    counter_message = case when p_code = 'L' then v_when end,
    counter_qty     = case when p_code = 'L' then p_later_qty end
  where id = v_os.id;
  update public.sms_log set order_shop_id = v_os.id where event_id = p_event_id;
  perform public.settle_order(v_os.order_id);

  select name into v_shop from public.shops where id = v_os.shop_id;
  return jsonb_build_object('result', 'answered', 'status', v_status, 'order_number', v_order.order_number,
    'order_shop_id', v_os.id, 'shop_name', v_shop, 'buyer_mobile', v_order.contact_mobile,
    'total', v_os.items_total + v_os.delivery_fee, 'ordered_qty', v_ordered,
    'later_date', case when p_code = 'L' then v_when end,
    'later_qty', case when p_code = 'L' then p_later_qty end);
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
        'later_date', os.counter_message, 'later_qty', os.counter_qty,
        'items', (select jsonb_agg(jsonb_build_object('name', i.name, 'qty', i.qty)) from public.order_items i where i.order_shop_id = os.id))
        order by s.name)
      from public.order_shops os join public.shops s on s.id = os.shop_id
     where os.order_id = v_order.id));
end $$;

-- Server only
revoke execute on function public.sms_vendor_reply(text, text, text, text, bigint, text, int) from public, anon, authenticated;
grant  execute on function public.sms_vendor_reply(text, text, text, text, bigint, text, int) to service_role;
revoke execute on function public.sms_order_status(text) from public, anon, authenticated;
grant  execute on function public.sms_order_status(text) to service_role;
