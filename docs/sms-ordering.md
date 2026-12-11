# Ordering by text message

[← Wiki home](README.md)

To switch it on (phone, SIM, keys, webhook), follow [`SMS-SETUP.md`](../SMS-SETUP.md).
This page is about the code.

## Flow

```mermaid
sequenceDiagram
  participant B as Buyer
  participant A as api/
  participant D as Supabase
  participant V as Vendor
  B->>A: POST /api/order
  A->>D: create_sms_order
  A->>V: order text
  V->>A: reply A, L or N (webhook)
  A->>D: sms_vendor_reply
  A->>B: Confirmed / Order Later / Decline Order
  A->>V: acknowledgement
  B->>A: GET /api/order?token=… (checkout page)
```

## Files

| File | Contents |
|---|---|
| `api/_sms.mjs` | database calls, sending texts, message wording, reply parsing |
| `api/order.mjs` | creating orders and reporting status |
| `api/sms-inbound.mjs` | receiving vendors' replies |

Message wording is repeated in `demo.html`. Change both.

## API

### `GET /api/order`

Returns `{ "enabled": true }` or `false`.

### `GET /api/order?token=…`

Returns the order number and each seller's name, status, total and items.

### `POST /api/order`

```json
{
  "name": "Mika",
  "mobile": "09182222222",
  "address": "12 Kalye St, Cubao",
  "city": "Quezon City",
  "items": [{ "product_id": "ube", "size_code": "500", "qty": 2 }],
  "shopNotes": { "rosa": { "date": "Saturday", "notes": "Less sweet" } }
}
```

Success: `{ "token": "…", "orderNumber": 4822 }`

| Error | Status | Meaning |
|---|---|---|
| `missing_details`, `bad_mobile`, `bad_item` | 400 | invalid input |
| `no_vendor_phone` | 400 | a seller has no number in `shop_private` |
| `rate_limited` | 429 | more than 3 per buyer number, or 30 in total, per hour |
| `sms_failed` | 502 | no vendor text could be sent |
| `not_configured` | 503 | environment variables missing |

### `POST /api/sms-inbound`

Called by SMSGate when the gateway phone receives a text. The request must be signed:
`X-Signature` is the hex HMAC-SHA256 of the raw body followed by `X-Timestamp`, and the timestamp
must be within 5 minutes. Unsigned or wrong requests get 401. Repeated events are ignored.

## How replies are read

| Vendor sends | Result |
|---|---|
| `A`, `a.` | accept |
| `L Dec 15` | later, with a new date (kept as typed) |
| `L QTY 1`, `L 1 jar` | later, with a smaller quantity |
| `L Dec 15 QTY 1` | both |
| `L` alone | the vendor is asked for a date or quantity; the order keeps waiting |
| `N` | decline |
| `A 4822` | accept order 4822, needed when more than one is waiting |
| anything else | the vendor gets a help text |

The quantity must be lower than the number of items ordered. The offer is stored in
`order_shops.counter_message` (date) and `counter_qty`.

Texts from numbers that aren't a vendor are ignored. A request expires after 2 hours.

## The buyer's answer to an offer

After an **L** reply, the order is `counter_offer` until the buyer texts back.

| Buyer sends | Result |
|---|---|
| `A` | accepted; a smaller quantity trims the order and its total |
| `D` | declined |
| anything else | the buyer gets a help text |

`api/sms-inbound.mjs` first asks `sms_buyer_reply`; if that returns `not_buyer`, the text is
handled as a vendor's reply. The vendor is texted the buyer's answer.

## Safety measures to keep

- The secret key is used only on the server.
- Links and line breaks are removed from buyer-typed text before it goes into a vendor's text.
- The webhook checks the signature before doing anything.
- Rate limits protect against someone running up the SMS bill.
