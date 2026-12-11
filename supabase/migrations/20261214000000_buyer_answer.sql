-- After a vendor's "L" offer, the buyer replies A (accept) or D (decline) by text.
-- Run once in Supabase → SQL Editor, after 20261213000000_later_offer.sql.

alter table public.order_shops add column if not exists buyer_answer text
  check (buyer_answer in ('accepted', 'declined'));

-- A text arrived from p_sender. If it is a buyer answering an offer, record it.
-- Returns 'not_buyer' when the text should be treated as a vendor's reply instead.
create or replace function public.sms_buyer_reply(
  p_event_id text, p_sender text, p_text text, p_code text, p_order_number bigint default null
) returns jsonb
language plpgsql security definer set search_path = ''
as $$
declare
  v_mobile text := public.ph_mobile(p_sender);
  v_vendor boolean;
  v_count  int;
  v_os     public.order_shops;
  v_order  public.orders;
  v_item   record;
  v_left   int;
  v_keep   int;
begin
  if exists (select 1 from public.sms_log where event_id = p_event_id) then
    return jsonb_build_object('result', 'duplicate');
  end if;

  select count(*) into v_count from public.order_shops os join public.orders o on o.id = os.order_id
   where public.ph_mobile(o.contact_mobile) = v_mobile and os.status = 'counter_offer';
  if v_count = 0 then return jsonb_build_object('result', 'not_buyer'); end if;

  -- The same number can belong to a vendor: L and N are vendor answers, and so is A while
  -- an order is waiting for them. D is only ever a buyer's answer.
  v_vendor := exists (select 1 from public.shop_private where public.ph_mobile(mobile) = v_mobile);
  if v_vendor and coalesce(p_code, '') <> 'D' and (
       p_code in ('L', 'N') or exists (
         select 1 from public.order_shops os join public.shop_private sp on sp.shop_id = os.shop_id
          where public.ph_mobile(sp.mobile) = v_mobile and os.status = 'waiting' and os.answer_by > now())) then
    return jsonb_build_object('result', 'not_buyer');
  end if;

  insert into public.sms_log (direction, phone, body, event_id)
  values ('in', v_mobile, left(p_text, 300), p_event_id)
  on conflict (event_id) do nothing;
  if not found then return jsonb_build_object('result', 'duplicate'); end if;

  if p_code is null or p_code not in ('A', 'D') then return jsonb_build_object('result', 'help'); end if;

  select count(*) into v_count from public.order_shops os join public.orders o on o.id = os.order_id
   where public.ph_mobile(o.contact_mobile) = v_mobile and os.status = 'counter_offer'
     and (p_order_number is null or o.order_number = p_order_number);
  if v_count <> 1 then
    return jsonb_build_object('result', 'which_order', 'order_numbers',
      (select jsonb_agg(o.order_number order by o.order_number) from public.order_shops os
         join public.orders o on o.id = os.order_id
        where public.ph_mobile(o.contact_mobile) = v_mobile and os.status = 'counter_offer'));
  end if;

  select os.* into v_os from public.order_shops os join public.orders o on o.id = os.order_id
   where public.ph_mobile(o.contact_mobile) = v_mobile and os.status = 'counter_offer'
     and (p_order_number is null or o.order_number = p_order_number)
   for update of os;

  -- Accepting a smaller quantity trims the order to match
  if p_code = 'A' and v_os.counter_qty is not null then
    v_left := v_os.counter_qty;
    for v_item in select id, qty from public.order_items where order_shop_id = v_os.id order by name, id loop
      v_keep := least(v_item.qty, v_left);
      v_left := v_left - v_keep;
      if v_keep = 0 then delete from public.order_items where id = v_item.id;
      else update public.order_items set qty = v_keep where id = v_item.id;
      end if;
    end loop;
    update public.order_shops set items_total =
      (select sum(unit_price * qty) from public.order_items where order_shop_id = v_os.id)
    where id = v_os.id;
    update public.orders o set items_total = (select sum(items_total) from public.order_shops where order_id = o.id)
    where o.id = v_os.order_id;
  end if;

  update public.order_shops set
    status       = case p_code when 'A' then 'accepted' else 'declined' end,
    buyer_answer = case p_code when 'A' then 'accepted' else 'declined' end
  where id = v_os.id
  returning * into v_os;
  update public.sms_log set order_shop_id = v_os.id where event_id = p_event_id;
  perform public.settle_order(v_os.order_id);

  select * into v_order from public.orders where id = v_os.order_id;
  return jsonb_build_object('result', 'answered', 'accepted', p_code = 'A',
    'order_number', v_order.order_number, 'order_shop_id', v_os.id,
    'total', v_os.items_total + v_os.delivery_fee,
    'later_date', v_os.counter_message, 'later_qty', v_os.counter_qty,
    'buyer_mobile', v_mobile,
    'vendor_mobile', (select public.ph_mobile(mobile) from public.shop_private where shop_id = v_os.shop_id));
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
        'later_date', os.counter_message, 'later_qty', os.counter_qty, 'buyer_answer', os.buyer_answer,
        'items', (select jsonb_agg(jsonb_build_object('name', i.name, 'qty', i.qty)) from public.order_items i where i.order_shop_id = os.id))
        order by s.name)
      from public.order_shops os join public.shops s on s.id = os.shop_id
     where os.order_id = v_order.id));
end $$;

-- Server only
revoke execute on function public.sms_buyer_reply(text, text, text, text, bigint) from public, anon, authenticated;
grant  execute on function public.sms_buyer_reply(text, text, text, text, bigint) to service_role;
revoke execute on function public.sms_order_status(text) from public, anon, authenticated;
grant  execute on function public.sms_order_status(text) to service_role;
