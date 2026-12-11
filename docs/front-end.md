# Front-end code

[← Wiki home](README.md)

## `assets/js/site.js`

Loaded by every page. It builds the header and footer and exposes `window.ISK`:

| Name | What it is |
|---|---|
| `products`, `shops`, `byId(id)` | the catalogue |
| `cart` | the shopping cart (below) |
| `store.get(key, default)`, `store.set(key, value)` | safe `localStorage` with JSON |
| `fmt(n)` | peso formatting, `₱1,150` |
| `esc(text)` | HTML escaping. Use it for anything typed by a person |
| `productCard(product, options)`, `catLabel(cat)`, `CAT_GROUP` | shared markup |
| `toast(message)` | short pop-up notice |
| `submitForm(table, row)` | inserts a row into Supabase |
| `applyLang()`, `missingFil(element)` | translation, see [Translations](translations.md) |
| `ube1kg` | extra shop-page entry for the 1 kg tub |

## Adding a product

1. Add an object to `products` in `site.js` (and a shop to `shops` if it is new).
2. Put the photo in `assets/img/` and credit it in `CREDITS.md`.
3. Add the same product to `supabase/seed.sql` and to the live database.
4. Add Filipino text for its name, tag and description.

## Cart

```js
ISK.cart.add('ube', 2, '500');   // product id, quantity, size (optional)
ISK.cart.read();                 // { items: [{ id, size, qty }], shops: { rosa: { date, notes } } }
ISK.cart.groups();               // one entry per seller, with lines, subtotal and shipping
ISK.cart.clear();                // empty
ISK.cart.reset();                // back to the sample cart
```

A first-time visitor starts with a **sample cart** (`DEFAULT_CART` in `site.js`). Remove it before
a real launch.

## Browser storage keys

| Key | Holds |
|---|---|
| `isk-cart-v2` | the cart |
| `isk-lang` | `en` or `fil` |
| `isk-buyer` | buyer's details, to prefill the cart in live mode |
| `isk-live-order` | token and number of a real order being tracked |
| `isk-last-shop` | shop of the item just added, used by the demo |
| `isk-last-order`, `isk-received` | prototype order tracking |
| `isk-follow-rosa` | "Follow shop" button |
| `isk-vendor-application`, `isk-academy-signups`, `isk-sourcing` | local copies of form entries |
| `isk-ops-apps`, `isk-ops-confirm`, `isk-ops-sourcing` | staff console prototype state |

## Forms

`submitForm(table, row)` resolves to:

- `{ ok: true, sent: true }`: saved in Supabase
- `{ ok: true, sent: false }`: Supabase not configured, prototype mode
- `{ ok: false }`: sending failed

Visitors can insert rows but cannot read them back. Elements marked `data-proto-note` are hidden
once Supabase is configured.

## Styles

All styles are in `assets/css/styles.css`. Use the variables at the top of the file.

| Brand colour | Value |
|---|---|
| Yellow (buttons, with dark text) | `#D9AA27` |
| Gray (text) | `#414042` |
| Beige (background) | `#FAF4EE` |

The font is Roboto. Categories are colour-coded: Pagkain (red), Gamit (blue), Serbisyo (yellow),
and Pakyawan for wholesale.
