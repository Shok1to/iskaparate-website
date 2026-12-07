# Iskaparate.ph database (Supabase)

## Set it up (about 10 minutes)

1. Go to https://supabase.com, sign in, and click **New project**.
   - Name: `iskaparate`
   - Region: **Southeast Asia (Singapore)**, closest to the Philippines
   - Save the database password somewhere safe.
2. In the project, open **SQL Editor → New query**. Paste all of
   `migrations/20261207000000_init.sql` and click **Run**.
3. Open a new query, paste all of `seed.sql` and click **Run**. This adds the sample shops and products.
4. Check **Table Editor**: you should see `shops` (8 rows) and `products` (13 rows).
5. Make yourself staff:
   - **Authentication → Users → Add user**: create your own login.
   - Run this in the SQL Editor, using your email:
     ```sql
     insert into public.staff (user_id, full_name, role)
     select id, 'Your name', 'admin' from auth.users where email = 'you@example.com';
     ```

## Keys

From **Project Settings → API**:
- **Project URL** and the **anon / publishable key** are safe to put in the website. Security rules control what they can do.
- The **service_role / secret key** must never go in the website or GitHub. Use it only in server code, such as Vercel functions, for:
  - recording GCash, Maya and InstaPay payments
  - paying vendors
  - sending order texts

## Phone sign-in (OTP)

Buyers sign in with their mobile number through **Authentication → Sign In / Providers → Phone**.
Supabase sends the codes through an SMS provider (Twilio, Vonage, MessageBird or Textlocal).
To use Semaphore instead, send the code from a Vercel function.

## What's in it

| Area | Tables |
|---|---|
| Catalogue (public) | `categories`, `shops`, `products`, `product_sizes`, `bundle_parts`, `reviews`, `shop_ratings` (view) |
| Resellers | `resellers`, `wholesale_tiers` (approved resellers only) |
| Orders | `orders` → `order_shops` (one per seller, each answers separately) → `order_items`, plus `payments`, `payouts` |
| Vendor's order-text link | `order_shop_links` (secret token; staff and server only) |
| Forms | `vendor_applications`, `academy_signups`, `find_requests`, `find_options` |
| People | `profiles` (buyers), `staff` (Iskaparate team), `shop_private` (vendor phone, payout number; staff only) |

Functions the website calls:
- `place_order(...)`: sends a buyer's request to the sellers. Prices are taken from the database, not the browser.
- `respond_to_order(token, 'accept' | 'counter' | 'decline', ...)`: the vendor's answer from their text link. A request closes after 2 hours.
- `mark_received(order_shop_id)`: the buyer's "I received it" button, which starts the 3-day return window.

Not stored on purpose: ID numbers and ID photos. The database only records which type of ID was checked.
