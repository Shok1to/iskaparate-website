# Architecture

[← Wiki home](README.md)

## The pieces

```mermaid
flowchart LR
  B[Buyer's browser<br/>static HTML, CSS, JS]
  V[Vercel functions<br/>api/]
  S[(Supabase<br/>Postgres)]
  G[SMSGate app<br/>on an Android phone]
  P[Vendor's and buyer's phones]

  B -- form submissions<br/>publishable key --> S
  B -- /api/order --> V
  V -- database functions<br/>secret key --> S
  V -- send text --> G
  G -- SMS --> P
  P -- reply A / L / N --> G
  G -- signed webhook<br/>/api/sms-inbound --> V
```

| Piece | Technology | Where |
|---|---|---|
| Website | Plain HTML, CSS, vanilla JavaScript | `*.html`, `assets/` |
| Server code | Vercel functions (ES modules) | `api/` |
| Database | Supabase (Postgres with row-level security) | `supabase/` |
| Text messages | [SMSGate](https://sms-gate.app) cloud API | configured by environment variables |
| Hosting | Vercel, deploying from `main` | `vercel.json` |

## Folder layout

```
*.html              one file per page
assets/css/         styles.css, the only stylesheet
assets/js/          site.js (shared code), i18n-fil.js (Filipino), supabase-config.js
assets/img/         photos (credits in CREDITS.md)
api/                _sms.mjs (shared), order.mjs, sms-inbound.mjs
supabase/           migrations/, seed.sql, README.md
docs/               this wiki
SMS-SETUP.md        owner's setup guide for text ordering
```

Files in `api/` that start with `_` are shared code, not public addresses.

## Two ordering modes

The cart asks `GET /api/order` whether text ordering is switched on.

| | Prototype mode (SMS off) | Live mode (SMS on) |
|---|---|---|
| Cart | goes straight to checkout | also asks for name, mobile and address, then saves a real order |
| Vendor's reply | acted out with buttons, or the [demo](demo.md) | a real text message |
| Checkout page | simulated seller answers and payment | polls the real order status every 5 seconds |
| Payment | simulated | not built yet |

## Where data lives

- **Product catalogue shown on the site:** hard-coded in `assets/js/site.js`.
- **Product catalogue used to price real orders:** the `products` and `product_sizes` tables,
  filled by `supabase/seed.sql`.
- **These are two separate copies.** Change a product or price in both.
- **Cart, language and prototype state:** the visitor's `localStorage`.
- **Form submissions and real orders:** Supabase.
