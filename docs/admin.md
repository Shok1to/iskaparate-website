# Admin page (`/admin`)

A private page where staff see vendor applications, buyer requests (with their search matches) and
Academy sign-ups, change each one's status, search, filter and download a CSV. It signs people out
after 15 minutes without activity.

Files: `admin.html`, `assets/js/admin.js`, `assets/js/admin-products.js`. No new tables or server code.

## How access works

Staff sign in with their email and password (Supabase Auth). They can ask for a sign-in link by
email instead, but Supabase's built-in email sends only about two an hour. The page reads with that person's own
token, so the database rules decide what comes back: only people listed in `public.staff` see
anything. The page itself holds no secret.

## One-time setup in Supabase

1. **Authentication → Users → Add user**: enter the staff member's email.
2. **Authentication → URL Configuration → Redirect URLs**: add
   `https://iskaparate-website.vercel.app/admin` (and `http://localhost:5196/admin` to try it on your
   computer). Without this the link opens the wrong page.
3. **SQL Editor**: add them to the staff list (change the name and email):

   ```sql
   insert into public.staff (user_id, full_name, role)
   select id, 'Full Name', 'admin' from auth.users where email = 'person@example.com';
   ```

4. Open `/admin` and sign in.

To set or change someone's password, run this in the SQL Editor, then delete the query so the
password isn't kept there. Never put a real password in this repository or in a message.

```sql
update auth.users set encrypted_password = extensions.crypt('NEW-PASSWORD', extensions.gen_salt('bf'))
where email = 'person@example.com';
```

To remove someone, delete their row from `public.staff` (and their user under Authentication).

Supabase's built-in email is meant for testing: it sends very few emails an hour and may refuse
addresses outside your Supabase team. For more staff, or to put a code in the email (new free
projects can’t edit the email without it), connect an email service under **Authentication → SMTP
settings**. These menu names are from memory and may have moved.

## Limits

- Changing a status only records it. It sends no message and does not publish a shop.
- Each list shows the newest 1000 records.
- Website checkout orders are not listed here.

## Orders tab

Staff record an order (from a buyer request or a chat) and move it through agreed → paid →
delivered, or cancelled. Iskaparate's fee is a percentage added on top of the item price (10% to
start); staff can change it, and each order keeps the rate it was recorded with. Run
`supabase/migrations/20261218000000_staff_orders.sql` once.

## Products tab

Staff can add, edit and hide products. It reads the `products`, `shops` and `categories` tables, so
run `supabase/seed.sql` once if the list is empty, and `supabase/migrations/20261217000000_product_photos.sql`
once to allow photo uploads.

The public pages read the same tables (`loadCatalogue` in `assets/js/site.js`), so a saved change
shows on the next page load. A product reaches buyers only when it is showing and its shop is `live`.
If the database can't be reached, or returns no products, the pages show the built-in list in
`site.js` instead. Sizes can be re-priced but not added.

New products are not translated into Filipino. The home page's top pictures and the shop's story and
reviews are still written into the pages.

## Demo

`admin-demo.html` (/admin-demo) is the same screens with made-up data and no sign-in. `assets/js/admin-demo.js` answers its requests in the browser; nothing reaches the database. It copies the HTML of `admin.html`, so change both together.
