# Iskaparate website wiki

A plain-language guide to the project, as of 27 December 2026. Developers: see the [developer wiki](README.md).

## What this project is

Iskaparate.ph is an online marketplace for small Filipino sellers. A buyer sends a request, the seller confirms it, and the buyer pays when the order arrives. The site is in English and Filipino.

It works today as a test version. You can browse and try it, but some steps are only acted out.

- Live website: [iskaparate-website.vercel.app](https://iskaparate-website.vercel.app)
- Code: [github.com/Shok1to/iskaparate-website](https://github.com/Shok1to/iskaparate-website) (public)

## What you can do on the website

Add the address in the second column to the end of the live website link.

| Page | Address | What it is for |
| --- | --- | --- |
| Home | / | Browse and search products and bundles |
| Shop | /shop | A sample seller's storefront |
| Cart and checkout | /cart, /checkout | Send a request and see the seller's answer |
| Can't Find It? | /find | Ask for an item the sellers don't have |
| Academy | /academy | Videos and sign-up for learners |
| Sell | /sell, /onboard | Apply to sell and set up a shop |
| Help | /info | Delivery, resellers and policies |
| Order demo | /demo | Try the seller and buyer messages |
| Admin | /admin | Staff only, with a password |
| Admin demo | /admin-demo | Same screens with made-up data, no password |

## How ordering and chat work

### Ordering from a seller

1. The buyer adds items to the cart and sends a request.
2. The seller answers with one letter.

   | Seller answers | Meaning | What happens next |
   | --- | --- | --- |
   | A | Accept | The order is confirmed |
   | L | Later date or smaller quantity | The buyer accepts or declines the offer |
   | N | No | The order is declined |

3. The buyer pays in cash when the order arrives.

Real ordering by text message is built but switched off. For now the website acts out the seller's answer. The /demo page can also send a test order to the team's Messenger, so pressing its send button messages real team members.

### Can't Find It?

1. The buyer says what they want, their budget, date, place and mobile number.
2. The website searches online and shows options with picture, name and price. Shop names and links are for staff only.
3. The buyer chooses and confirms one.
4. The buyer can pay by GCash, Maya or bank transfer and type the reference number. Staff must check the money arrived.

This pays first, unlike the cash-on-delivery rule for seller orders. The team may want to make the two match. The payment details are marked SAMPLE unless real ones have been entered in the hosting settings.

### Website chat

A visitor types in the chat box on the website. Team members get it in their Facebook Messenger and reply there, and the reply appears on the website. It is connected to a test Facebook Page for now.

## How it is built

| Part | What it does | Where it lives |
| --- | --- | --- |
| Web pages | What visitors see | The .html files and the assets folder |
| Server code | Search, chat, Messenger and text messages | The api folder, run by Vercel |
| Database | Products, requests, orders and sign-ups | Supabase; setup files in the supabase folder |
| Hosting | Puts the site online | Vercel |

> ⚠️ Saving changes to the main branch on GitHub publishes them to the live website right away. There is no separate practice site.

- Passwords and secret keys go only in Vercel's settings, never in the code.
- The database is updated by hand. Publishing the website does not change it.
- Forms sent from a test copy on your own computer can still save to the real database.
- New English wording needs a Filipino translation.
