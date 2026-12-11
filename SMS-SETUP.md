# Orders by text message: setup

## How it works

1. A buyer sends a request from the cart.
2. The vendor gets a text with the order.
3. The vendor replies with one letter, and the buyer is texted the answer:

| Vendor replies | Buyer gets |
|---|---|
| **A** | "Confirmed!" |
| **L** + a new date and/or smaller quantity | "Order Later", with the vendor's offer |
| **N** | "Decline Order" |

Examples of **L**: `L Dec 15` (later date), `L QTY 1` (fewer items), `L Dec 15 QTY 1` (both).
If a vendor sends only `L`, they get a text asking for the date or quantity.

After an **L** offer, the **buyer replies A** to accept or **D** to decline, and the vendor is texted
the buyer's answer.

If the vendor has more than one order waiting, they add the number: `A 4822`.
A request closes if nobody answers within 2 hours.

## What you need

- A spare **Android phone** that stays plugged in and online.
- A **Philippine SIM** in it, with an unlimited-text promo. All texts are sent from this number.

## Step 1: the phone

1. On the Android phone, install **SMSGate** from https://sms-gate.app and allow the SMS permissions.
2. Turn on **Cloud Server** and start it. The app shows a **username** and **password**.
3. Open **Settings → Webhooks → Signing Key** and note the key.
4. In the phone's battery settings, turn off battery saving for SMSGate so Android doesn't stop it.

## Step 2: the database (Supabase)

1. **SQL Editor → New query**, paste all of `supabase/migrations/20261211000000_sms_orders.sql`, click **Run**.
   Then do the same with `supabase/migrations/20261213000000_later_offer.sql`,
   and then `supabase/migrations/20261214000000_buyer_answer.sql`.
2. Add each vendor's mobile number. For a test, use a phone you can reply from:

   ```sql
   insert into public.shop_private (shop_id, owner_name, mobile)
   values ('rosa', 'Rosa Mendoza', '09XXXXXXXXX')
   on conflict (shop_id) do update set mobile = excluded.mobile;
   ```

   Shop ids: `rosa`, `habi`, `nena`, `cora`, `bicol`, `malinis`, `cebu`, `isk`.
   A shop without a number can't receive orders.

## Step 3: the secrets (Vercel)

In Vercel, open the project → **Settings → Environment Variables** and add:

| Name | Value |
|---|---|
| `SUPABASE_SECRET_KEY` | Supabase → Project Settings → API Keys → **Secret key** (`sb_secret_…`) |
| `SMSGATE_USER` | username from the app |
| `SMSGATE_PASSWORD` | password from the app |
| `SMSGATE_SIGNING_KEY` | signing key from the app |

Paste these only into Vercel. Never put them in the website files, GitHub or a chat.

Then **Deployments → ⋯ → Redeploy**.

## Step 4: send vendors' replies to the website

Run this once in Terminal, with your app username and password in place of `USERNAME:PASSWORD`:

```bash
curl -u "USERNAME:PASSWORD" -H "Content-Type: application/json" -d '{"url":"https://iskaparate-website.vercel.app/api/sms-inbound","event":"sms:received"}' https://api.sms-gate.app/3rdparty/v1/webhooks
```

## Step 5: test

You need the gateway phone, a "vendor" phone (the number from step 2) and a "buyer" phone.

1. On the website, add ube halaya to the cart (remove other shops' items).
2. Enter the buyer phone's number and send the request.
3. The vendor phone gets the order. Reply `A`.
4. The buyer phone gets "Confirmed!" and the web page updates.

Every text is recorded in Supabase in the `sms_log` table.

## Good to know

- Until step 3 is done, the website keeps working as a prototype and sends nothing.
- To limit cost and abuse: at most 3 requests per buyer number per hour, 30 per hour in total.
- Paying is not connected yet. "Confirmed" tells the buyer you will text them how to pay.
- A personal SIM suits a trial. Telcos can block a SIM that sends a lot of texts, so move to a
  business SMS provider when orders grow.
- Texts pass through SMSGate's cloud service, so mention it in your privacy notice.
- A paused free Supabase project stops orders too.
