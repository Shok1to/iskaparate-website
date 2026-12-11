# Database

[← Wiki home](README.md)

Supabase (Postgres). First-time setup steps are in [`supabase/README.md`](../supabase/README.md).

## Files, in the order they are run

| File | Contents |
|---|---|
| `supabase/migrations/20261207000000_init.sql` | tables, functions, security rules |
| `supabase/seed.sql` | sample shops and products |
| `supabase/migrations/20261211000000_sms_orders.sql` | text-message ordering |
| `supabase/migrations/20261212000000_vendor_onboarding.sql` | vendor onboarding; hides the old sample shops |
| `supabase/migrations/20261213000000_later_offer.sql` | later date or smaller quantity on an **L** reply |
| `supabase/migrations/20261214000000_buyer_answer.sql` | buyer's **A** or **D** answer to that offer |

Run them by pasting into **SQL Editor** in the Supabase dashboard. There is no automatic migration:
pushing to GitHub does not change the database.

To change the schema, add a **new** file in `migrations/` with a later date. Don't edit one that
has already been run.

## Tables

| Area | Tables |
|---|---|
| Catalogue | `categories`, `shops`, `products`, `product_sizes`, `bundle_parts`, `wholesale_tiers` |
| People | `profiles`, `staff`, `resellers`, `shop_follows`, `shop_private` |
| Orders | `orders` → `order_shops` → `order_items`, plus `order_shop_links`, `payments`, `payouts`, `reviews` |
| Forms | `vendor_applications`, `academy_signups`, `find_requests`, `find_options` |
| Partners | `partner_organisations` |
| Text messages | `sms_log` |

One order can include several sellers. Each seller has a row in `order_shops` and answers
separately.

**Vendor phone numbers are in `shop_private.mobile`.** The seed file doesn't add any, and a shop
without one can't receive orders.

## Approving a new vendor

New shops from `/onboard` are saved with status `draft`, which the public can't see.

```sql
-- Who is waiting
select s.id, s.name, s.area, p.owner_name, p.mobile, p.id_type
  from public.shops s join public.shop_private p on p.shop_id = s.id
 where s.status = 'draft' order by s.created_at desc;

-- Approve one after checking their ID
update public.shops set status = 'live', id_checked = true where id = 'the-shop-id';
```

Approved shops can be ordered from in the database, but they **don't appear on the website yet**:
the site's catalogue is still the list in `assets/js/site.js`.

## Statuses

- `orders.status`: `waiting_for_sellers` → `ready_to_pay` → `paid` → `completed`, or `cancelled`
- `order_shops.status`: starts at `waiting`, then `accepted`, `counter_offer` ("later"),
  `declined`, `expired` or `cancelled`; later stages cover payment, delivery and refunds

## Security

Row-level security is on for every table.

| Who | Can |
|---|---|
| Anyone | read live shops and active products; submit the three forms |
| Signed-in buyer | see their own orders |
| Approved reseller | read wholesale prices |
| Staff (rows in `staff`) | read and change everything |
| Server (secret key) | everything, including the SMS functions |

## Functions

| Function | Called by | Purpose |
|---|---|---|
| `onboard_vendor` | `/onboard` page (anyone) | save a new vendor's shop as a draft |
| `create_sms_order` | server | save a buyer's request, priced from the database |
| `sms_vendor_reply` | server | record a vendor's A, L or N |
| `sms_buyer_reply` | server | record a buyer's A or D to an offer |
| `sms_sent` | server | log an outgoing text; cancel if the vendor text failed |
| `sms_order_status` | server | status for the buyer's checkout page; expires old requests |
| `settle_order` | other functions | mark an order ready to pay or cancelled |
| `place_order` | not used by the website yet | order by a signed-in buyer |
| `respond_to_order` | not used by the website yet | vendor answers through a secret link |
| `mark_received` | not used by the website yet | buyer confirms delivery |

## Useful queries

Latest Academy sign-ups:

```sql
select created_at, first_name, last_name, email from public.academy_signups order by created_at desc limit 20;
```

Recent text messages:

```sql
select created_at, direction, phone, ok, body from public.sms_log order by created_at desc limit 20;
```

Free Supabase projects pause when unused. If the dashboard or forms time out, check that the
project status is **Healthy**.
