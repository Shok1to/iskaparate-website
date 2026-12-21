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

## The search agent (optional, searches the whole web)

Add one more Vercel setting, `ANTHROPIC_API_KEY` (a key from https://console.anthropic.com), and redeploy.
The server then uses Claude with web search (`api/_agent.mjs`) instead of the shop-by-shop search:

- The buyer gets "Got it!" at once. The agent finishes in the background (up to about two minutes) and saves up to 10
  options with price and link in `find_options`. Staff review them as before.
- Each option also gets a picture (the page's own preview image) when the page allows it. Run `supabase/migrations/20261221000001_find_option_image.sql` once first. The buyer sees the picture, name and price only; the shop's name and link stay with staff.
- Only links that really appeared in the search results are kept. If the agent finds nothing, the request is still saved.
- `FIND_SITES`, if set, is given to the agent as the websites to look at first.
- Each request costs a few cents. The limit of 3 requests per phone number and 30 per hour still applies.
- Remove `ANTHROPIC_API_KEY` to go back to the shop-by-shop search.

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
