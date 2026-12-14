# Admin page (`/admin`)

A private page where staff see vendor applications, buyer requests (with their search matches) and
Academy sign-ups, change each one's status, search, filter and download a CSV. It signs people out
after 15 minutes without activity.

Files: `admin.html`, `assets/js/admin.js`, `assets/js/admin-products.js`. No new tables or server code.

## How access works

Staff sign in with an email from Supabase Auth: they click its link (or type its code, if the email
has one). The page reads with that person's own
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

To remove someone, delete their row from `public.staff` (and their user under Authentication).

Supabase's built-in email is meant for testing: it sends very few emails an hour and may refuse
addresses outside your Supabase team. For more staff, or to put a code in the email (new free
projects can’t edit the email without it), connect an email service under **Authentication → SMTP
settings**. These menu names are from memory and may have moved.

## Limits

- Changing a status only records it. It sends no message and does not publish a shop.
- Each list shows the newest 1000 records.
- Handling orders is not part of this page yet.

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
