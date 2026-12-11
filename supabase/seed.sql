-- Iskaparate.ph — sample data (the demo vendor, Aling Rosa, and her products).
-- Run after the migration. Safe to run again: existing rows are skipped.

insert into public.partner_organisations (name, kind, partner_code) values
  ('[PARTNER COOPERATIVE]', 'cooperative', 'COOP-1234')
on conflict (partner_code) do nothing;

insert into public.categories (id, name, color_group, sort) values
  ('food',      'Food and pasalubong',  'pagkain',  1),
  ('home',      'Home and household',   'gamit',    2),
  ('crafts',    'Crafts and weaves',    'gamit',    3),
  ('services',  'Services',             'serbisyo', 4),
  ('wholesale', 'Wholesale',            'pakyawan', 5),
  ('bundle',    'Curated bundles',      'pagkain',  6)
on conflict (id) do nothing;

insert into public.shops (id, name, short_name, area, delivery_mode, delivery_note, delivery_fee, reply_minutes, id_checked, status, story, partner_id) values
  ('rosa', 'Kusina ni Aling Rosa', 'Aling Rosa', 'Cubao, Quezon City', 'seller',
   'Aling Rosa delivers herself within Quezon City and nearby cities', 100, 30, true, 'live',
   'Rosa started with ube halaya for neighbours'' birthdays. Her cooperative introduced her to Iskaparate, and our team photographed her jars and set up this shop for her.',
   (select id from public.partner_organisations where partner_code = 'COOP-1234'))
on conflict (id) do nothing;

insert into public.products (id, shop_id, category_id, kind, name, card_name, description, ingredients, allergens, price, price_is_from, tag, lead_text, image_path, is_bundle, show_on_home) values
  ('ube', 'rosa', 'food', 'made_to_order', 'Ube halaya', 'Ube halaya, 500 g jar',
   'Purple yam slow-cooked with milk and butter, stirred by hand for two hours. Sold in glass jars.',
   'Ube, condensed milk, evaporated milk, butter, sugar.', 'Contains milk.', 280, false,
   'Made to order · 2 days', 'ready in 2 days', 'assets/img/ube.jpg', false, true),
  ('adobo', 'rosa', 'food', 'made_to_order', 'Chicken adobo party tray', null,
   'Classic soy-and-vinegar chicken adobo with garlic rice on the side. Serves 10 to 12.',
   'Chicken, soy sauce, cane vinegar, garlic, bay leaf, pepper, rice.', 'Contains soy and wheat.', 1450, false,
   'Delivered by the seller', 'serves 10 to 12 · 2 days notice', 'assets/img/adobo.jpg', false, true),
  ('flan', 'rosa', 'food', 'made_to_order', 'Leche flan, 2 llaneras', null,
   'Silky egg-yolk custard with dark caramel, steamed in two llaneras.',
   'Egg yolks, condensed milk, evaporated milk, sugar.', 'Contains egg and milk.', 360, false,
   'Made to order', 'ready in 1 day', 'assets/img/flan.jpg', false, true),
  ('pancit', 'rosa', 'food', 'made_to_order', 'Pancit bihon party tray', null,
   'Rice noodles with chicken, pork, cabbage and carrots. Serves 10 to 12.',
   'Rice noodles, chicken, pork, vegetables, soy sauce.', 'Contains soy and wheat.', 1100, false,
   'Party tray', 'serves 10 to 12 · 2 days notice', 'assets/img/pancit.jpg', false, true),
  ('ube-case', 'rosa', 'wholesale', 'made_to_order', 'Ube halaya, case of 12 jars', null,
   'Twelve 500 g jars of ube halaya for approved resellers.',
   'Ube, condensed milk, evaporated milk, butter, sugar.', 'Contains milk.', 3000, false,
   'Wholesale', 'for approved resellers', 'assets/img/ube-case.jpg', false, false)
on conflict (id) do nothing;

insert into public.product_sizes (product_id, code, label, price, is_default, sort) values
  ('ube', '250',  '250 g', 150, false, 1),
  ('ube', '500',  '500 g', 280, true,  2),
  ('ube', '1000', '1 kg',  520, false, 3)
on conflict (product_id, code) do nothing;

insert into public.wholesale_tiers (product_id, size_code, min_qty, unit_price) values
  ('ube',     '500', 12, 250)
on conflict do nothing;

insert into public.reviews (shop_id, product_id, display_name, rating, body)
select * from (values
  ('rosa', 'ube',   'Mika D.',  5, 'Arrived warm on Saturday. Rosa confirmed in ten minutes and delivered it herself.'),
  ('rosa', 'adobo', 'Jun R.',   5, 'Fed the whole office. She moved our date by a day and we agreed in the app before paying.'),
  ('rosa', 'flan',  'Carla S.', 4, 'Very good, a little sweet for us. Courier was on time.')
) v(shop_id, product_id, display_name, rating, body)
where not exists (select 1 from public.reviews r where r.display_name = v.display_name and r.shop_id = v.shop_id);
