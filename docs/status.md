# Status and known gaps

[← Wiki home](README.md)

_Last updated: 11 December 2026._

## Working

- All pages, search, filters, cart and the English/Filipino switch
- The Academy, vendor application and "Can't find it?" forms are connected to Supabase

## Built, not yet switched on

- **Ordering by text message.** Tested locally with a simulated phone; no real text has been sent.
  It needs the SMS migration, vendor numbers, an Android gateway phone and the Vercel variables.
  See [`SMS-SETUP.md`](../SMS-SETUP.md).

## Simulated only

- Payments (GCash, Maya, InstaPay)
- Order tracking and courier booking
- The staff console (`/dashboard`) and the vendor view (`/seller-request`)
- Phone verification codes (OTP)

## Known gaps

| Gap | Detail |
|---|---|
| "Later" has no follow-up | When a vendor replies L, the new date or quantity is saved and texted to the buyer, but the buyer can't accept it online or by text; staff confirm it with them. The order stays in `waiting_for_sellers` until staff change it. |
| New vendors aren't shown on the site | `/onboard` saves them to the database, but the website only lists the products in `site.js`. |
| Two copies of the catalogue | `site.js` and the database must be kept in step by hand. |
| `/dashboard` is public | It shows only sample and browser data. Add a sign-in before connecting it to real data. |
| Spam protection on forms | The Academy form has a hidden trap field that browser autofill could fill, which would silently drop a real sign-up. |
| Sample cart | New visitors see sample items in their cart. |
| No automated tests | Changes are checked by hand. |

## Placeholders to fill before launch

Search the HTML files for these:

`[START DATE]`, `[CITY]`, `[RESPONSE TIME]`, `[HOTLINE]`, `[COURIER]`, `[WAYBILL NUMBER]`,
`[PARTNER COOPERATIVE]`, `[COMMISSION %]`, `[MAILING ADDRESS]`, `[PRIVACY EMAIL]`,
`[PARTNERSHIPS EMAIL]`, `[RESELLER CONTACT]`

The privacy notice and terms also need their final text, and the stand-in photos should be replaced
with sellers' own.
