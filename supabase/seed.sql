-- Iskaparate.ph — sample data (the same shops and products as the website prototype).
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
   (select id from public.partner_organisations where partner_code = 'COOP-1234')),
  ('habi',    'Habi Iloilo Weaves',       null,        'Iloilo City',          'courier', null, 180, null, true, 'live', null, null),
  ('nena',    'Tita Nena’s Pantry',       null,        'Batangas',             'courier', null, 180, null, true, 'live', null, null),
  ('cora',    'Matamis ni Lola Cora',     'Lola Cora', 'Bulacan',              'seller',
   'Lola Cora’s family delivers within Bulacan and North Metro Manila', 120, null, true, 'live', null, null),
  ('bicol',   'Bicol Hibla Makers',       null,        'Albay',                'courier', null, 180, null, true, 'live', null, null),
  ('malinis', 'Malinis Aircon Services',  null,        'Metro Manila',         'seller',
   'The technician comes to your home in Metro Manila', 0, null, true, 'live', null, null),
  ('cebu',    'Cebu Tamis Co-op',         null,        'Cebu City',            'courier', null, 180, null, true, 'live', null, null),
  ('isk',     'Iskaparate bundles',       null,        'Packed by Iskaparate', 'courier', null, 180, null, true, 'live', null, null)
on conflict (id) do nothing;

insert into public.products (id, shop_id, category_id, kind, name, card_name, description, ingredients, allergens, price, price_is_from, tag, lead_text, image_path, is_bundle, show_on_home) values
  ('ube', 'rosa', 'food', 'made_to_order', 'Ube halaya', 'Ube halaya, 500 g jar',
   'Purple yam slow-cooked with milk and butter, stirred by hand for two hours. Sold in glass jars.',
   'Ube, condensed milk, evaporated milk, butter, sugar.', 'Contains milk.', 280, false,
   'Made to order · 2 days', 'ready in 2 days', 'assets/img/ube.jpg', false, true),
  ('banig', 'habi', 'crafts', 'in_stock', 'Banig placemats, set of 4', null,
   'Hand-woven tikog grass placemats in natural and indigo stripes. Wipe clean with a damp cloth.',
   null, null, 650, false, 'Ships nationwide', 'ships from Iloilo City', 'assets/img/banig.jpg', false, true),
  ('calamansi', 'nena', 'food', 'in_stock', 'Calamansi concentrate, 1 L', null,
   'Pure calamansi juice concentrate, lightly sweetened. Mix 1 part to 4 parts water.',
   'Calamansi juice, cane sugar.', 'No common allergens.', 220, false, 'Ships nationwide', 'ships from Batangas', 'assets/img/calamansi.jpg', false, true),
  ('pastillas', 'cora', 'food', 'made_to_order', 'Pastillas de leche, box of 30', null,
   'Soft carabao-milk pastillas wrapped in cut paper, made the way Lola Cora learned in Bulacan.',
   'Carabao milk, sugar, calamansi zest.', 'Contains milk.', 300, false, 'Made to order · 3 days', 'ready in 3 days', 'assets/img/pastillas.jpg', false, true),
  ('adobo', 'rosa', 'food', 'made_to_order', 'Chicken adobo party tray', null,
   'Classic soy-and-vinegar chicken adobo with garlic rice on the side. Serves 10 to 12.',
   'Chicken, soy sauce, cane vinegar, garlic, bay leaf, pepper, rice.', 'Contains soy and wheat.', 1450, false,
   'Delivered by the seller', 'serves 10 to 12 · 2 days notice', 'assets/img/adobo.jpg', false, true),
  ('tote', 'bicol', 'crafts', 'in_stock', 'Abaca tote bag', null,
   'Sturdy tote woven from Bicol abaca fibre with cotton handles. Fits a laptop up to 14 inches.',
   null, null, 780, false, 'Ships nationwide', 'ships from Albay', 'assets/img/tote.jpg', false, true),
  ('aircon', 'malinis', 'services', 'service', 'Aircon cleaning, split type', null,
   'Full cleaning of one split-type unit: filters, coils, blower and drain line. About 1.5 hours per unit.',
   null, null, 900, true, 'Metro Manila service', 'booked by date and area', 'assets/img/aircon.jpg', false, true),
  ('mangoes', 'cebu', 'food', 'in_stock', 'Dried mangoes, 250 g', null,
   'Sweet Cebu Carabao mangoes, sliced and sun-dried by the co-op’s members.',
   'Mango, sugar.', 'No common allergens.', 190, false, 'Wholesale available', 'ships from Cebu City', 'assets/img/mango.jpg', false, true),
  ('flan', 'rosa', 'food', 'made_to_order', 'Leche flan, 2 llaneras', null,
   'Silky egg-yolk custard with dark caramel, steamed in two llaneras.',
   'Egg yolks, condensed milk, evaporated milk, sugar.', 'Contains egg and milk.', 360, false,
   'Made to order', 'ready in 1 day', 'assets/img/flan.jpg', false, false),
  ('pancit', 'rosa', 'food', 'made_to_order', 'Pancit bihon party tray', null,
   'Rice noodles with chicken, pork, cabbage and carrots. Serves 10 to 12.',
   'Rice noodles, chicken, pork, vegetables, soy sauce.', 'Contains soy and wheat.', 1100, false,
   'Party tray', 'serves 10 to 12 · 2 days notice', 'assets/img/pancit.jpg', false, false),
  ('ube-case', 'rosa', 'wholesale', 'made_to_order', 'Ube halaya, case of 12 jars', null,
   'Twelve 500 g jars of ube halaya for approved resellers.',
   'Ube, condensed milk, evaporated milk, butter, sugar.', 'Contains milk.', 3000, false,
   'Wholesale', 'for approved resellers', 'assets/img/ube-case.jpg', false, false),
  ('visayas-box', 'isk', 'bundle', 'in_stock', 'Visayas pasalubong box', null,
   'Dried mangoes, banig coasters and piaya, packed together. Each seller is paid their share.',
   null, null, 1150, false, 'Bundle', 'from 3 shops', 'assets/img/visayas-box.jpg', true, false),
  ('merienda', 'isk', 'bundle', 'in_stock', 'Merienda for the office', null,
   'Pastillas, ube halaya and calamansi concentrate for 15 people. Each seller is paid their share.',
   null, null, 980, false, 'Bundle', 'from 3 shops', 'assets/img/merienda.jpg', true, false)
on conflict (id) do nothing;

insert into public.product_sizes (product_id, code, label, price, is_default, sort) values
  ('ube', '250',  '250 g', 150, false, 1),
  ('ube', '500',  '500 g', 280, true,  2),
  ('ube', '1000', '1 kg',  520, false, 3)
on conflict (product_id, code) do nothing;

insert into public.wholesale_tiers (product_id, size_code, min_qty, unit_price) values
  ('ube',     '500', 12, 250),
  ('mangoes', null,  24, 165),
  ('mangoes', null,  96, 150)
on conflict do nothing;

insert into public.bundle_parts (bundle_id, shop_id, description) values
  ('visayas-box', 'cebu',  'Dried mangoes'),
  ('visayas-box', 'habi',  'Banig coasters'),
  ('merienda',    'cora',  'Pastillas'),
  ('merienda',    'rosa',  'Ube halaya'),
  ('merienda',    'nena',  'Calamansi concentrate')
on conflict do nothing;
-- Piaya in the Visayas box has no shop on the site yet: add it once that vendor is onboarded.

insert into public.reviews (shop_id, product_id, display_name, rating, body)
select * from (values
  ('rosa', 'ube',   'Mika D.',  5, 'Arrived warm on Saturday. Rosa confirmed in ten minutes and delivered it herself.'),
  ('rosa', 'adobo', 'Jun R.',   5, 'Fed the whole office. She moved our date by a day and we agreed in the app before paying.'),
  ('rosa', 'flan',  'Carla S.', 4, 'Very good, a little sweet for us. Courier was on time.')
) v(shop_id, product_id, display_name, rating, body)
where not exists (select 1 from public.reviews r where r.display_name = v.display_name and r.shop_id = v.shop_id);
