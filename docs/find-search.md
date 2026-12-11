# Automatic search for "Can't find it?"

[← Wiki home](README.md)

When a buyer sends a request on `/find`, the server searches a fixed list of online shops and saves
the matches for staff. Buyers are never shown the shop names, links or product titles.

## Switching it on

1. In Supabase's SQL Editor, run `supabase/migrations/20261215000000_find_options_price.sql`.
2. Create an account at https://serpapi.com and copy your API key. The free plan has a small monthly
   allowance (250 searches when this was written), and each buyer request uses one search per shop.
3. In Vercel → **Settings → Environment Variables**, add:

   | Name | Value |
   |---|---|
   | `FIND_SITES` | the web addresses to search, separated by commas or spaces |
   | `SERPAPI_KEY` | the key from step 2 |
   | `SUPABASE_SECRET_KEY` | Supabase → Project Settings → API Keys → Secret key |

4. Redeploy.

Until then, `/find` saves requests as before and staff search by hand.

**The repository is public.** Don't write the shop names in any file: keep them in `FIND_SITES`.

## Seeing the matches

```sql
select r.created_at, r.wants, r.budget, r.mobile, o.label, o.description, o.price, o.source
  from public.find_requests r
  join public.find_options o on o.request_id = r.id
 order by r.created_at desc, o.label;
```

Open each link to check the price and stock before texting the buyer. Prices come from search
results, so they can be out of date or missing.

## How it works

- `api/find.mjs` saves the request, then runs one search per shop (the item plus the shop's name)
  and keeps up to 4 results each.
- Results from any other address are thrown away.
- The browser only receives the number of matches.
- Limits, because each search costs money: 3 requests per mobile number and 30 in total per hour.
- It uses a search service rather than reading the shops' pages directly, which their terms don't
  allow.
