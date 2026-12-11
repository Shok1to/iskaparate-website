-- Vendor onboarding. Run once in Supabase → SQL Editor, after the earlier files.

-- 1. Keep one demo vendor (Aling Rosa). The other sample shops are hidden, not erased,
--    so this can be undone by setting their status back to 'live'.
update public.shops set status = 'paused'
 where id in ('habi', 'nena', 'cora', 'bicol', 'malinis', 'cebu', 'isk');

-- 2. The website's onboarding page calls this. A new shop is saved as 'draft':
--    nobody can see it or order from it until Iskaparate staff set it to 'live'.
create or replace function public.onboard_vendor(p jsonb) returns text
language plpgsql security definer set search_path = ''
as $$
declare
  v_mobile  text := right(regexp_replace(coalesce(p->>'mobile', ''), '\D', '', 'g'), 10);
  v_owner   text := left(trim(coalesce(p->>'owner_name', '')), 80);
  v_name    text := left(trim(coalesce(p->>'shop_name', '')), 80);
  v_area    text := left(trim(coalesce(p->>'area', '')), 80);
  v_mode    text := p->>'delivery_mode';
  v_fee     numeric;
  v_payout  text := p->>'payout_method';
  v_pay_no  text := right(regexp_replace(coalesce(p->>'payout_number', ''), '\D', '', 'g'), 10);
  v_id_type text := left(trim(coalesce(p->>'id_type', '')), 80);
  v_shop_id text;
  v_item    jsonb;
  v_price   numeric;
begin
  if v_mobile !~ '^9[0-9]{9}$' or v_pay_no !~ '^9[0-9]{9}$' then raise exception 'bad_mobile'; end if;
  if v_owner = '' or v_name = '' or v_area = '' or v_id_type = ''
     or coalesce(v_mode, '') not in ('seller', 'courier')
     or coalesce(v_payout, '') not in ('gcash', 'maya')
     or coalesce(p->>'agreed', '') <> 'true' then
    raise exception 'missing_details';
  end if;
  if coalesce(p->>'delivery_fee', '') !~ '^[0-9]{1,5}(\.[0-9]{1,2})?$' then raise exception 'missing_details'; end if;
  v_fee := (p->>'delivery_fee')::numeric;
  if jsonb_typeof(p->'products') is distinct from 'array' then raise exception 'bad_product'; end if;
  if jsonb_array_length(p->'products') not between 1 and 10 then raise exception 'bad_product'; end if;

  if exists (select 1 from public.shop_private where right(regexp_replace(mobile, '\D', '', 'g'), 10) = v_mobile) then
    raise exception 'already_registered';
  end if;
  -- Slow down spam
  if (select count(*) from public.shops where status = 'draft' and created_at > now() - interval '1 hour') >= 20 then
    raise exception 'rate_limited';
  end if;

  v_shop_id := coalesce(nullif(trim(both '-' from left(regexp_replace(lower(v_name), '[^a-z0-9]+', '-', 'g'), 30)), ''), 'shop')
               || '-' || left(replace(gen_random_uuid()::text, '-', ''), 6);

  insert into public.shops (id, name, area, delivery_mode, delivery_note, delivery_fee, story, status, partner_id)
  values (v_shop_id, v_name, v_area, v_mode, nullif(left(trim(coalesce(p->>'delivery_note', '')), 200), ''), v_fee,
          nullif(left(trim(coalesce(p->>'story', '')), 600), ''), 'draft',
          (select id from public.partner_organisations where partner_code = upper(trim(coalesce(p->>'partner_code', '')))));

  insert into public.shop_private (shop_id, owner_name, mobile, payout_method, payout_number, id_type, notes)
  values (v_shop_id, v_owner, v_mobile, v_payout, v_pay_no, v_id_type,
          'Signed up on the website and agreed to the Terms and Privacy Notice on ' || to_char(now(), 'YYYY-MM-DD'));

  for v_item in select * from jsonb_array_elements(p->'products') loop
    if coalesce(trim(v_item->>'name'), '') = ''
       or coalesce(v_item->>'price', '') !~ '^[0-9]{1,6}(\.[0-9]{1,2})?$'
       or coalesce(v_item->>'kind', '') not in ('made_to_order', 'in_stock', 'service')
       or not exists (select 1 from public.categories where id = v_item->>'category_id') then
      raise exception 'bad_product';
    end if;
    v_price := (v_item->>'price')::numeric;
    if v_price <= 0 then raise exception 'bad_product'; end if;
    insert into public.products (id, shop_id, category_id, kind, name, description, price)
    values (v_shop_id || '-' || left(replace(gen_random_uuid()::text, '-', ''), 6), v_shop_id,
            v_item->>'category_id', v_item->>'kind', left(trim(v_item->>'name'), 100),
            nullif(left(trim(coalesce(v_item->>'description', '')), 400), ''), v_price);
  end loop;

  return v_shop_id;
end $$;

revoke execute on function public.onboard_vendor(jsonb) from public;
grant  execute on function public.onboard_vendor(jsonb) to anon, authenticated;
