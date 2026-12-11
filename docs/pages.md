# Website pages

[← Wiki home](README.md)

Each page is one HTML file with its own script at the bottom. Link to pages without `.html`.

| Address | File | What it does | Saves to the database |
|---|---|---|---|
| `/` | `index.html` | Home. `?q=ube` searches, `?cat=food` filters | |
| `/shop` | `shop.html` | Aling Rosa's storefront | |
| `/product?id=ube` | `product.html` | Any product. `&size=500` preselects a size | |
| `/cart` | `cart.html` | Cart, grouped by seller | real orders, in live mode |
| `/checkout` | `checkout.html` | Seller answers, then payment | |
| `/order` | `order.html` | Order tracking (prototype) | |
| `/find` | `find.html` | "Can't find it?" chat | `find_requests` |
| `/academy` | `academy.html` | Iskaparate Academy and sign-up | `academy_signups` |
| `/sell` | `sell.html` | Vendor application | `vendor_applications` |
| `/onboard` | `onboard.html` | New vendor sets up a shop and products | `shops`, `shop_private`, `products` |
| `/seller-request` | `seller-request.html` | Mock-up of the vendor's view of a request | |
| `/dashboard` | `dashboard.html` | Staff console, prototype data in the browser only | |
| `/info` | `info.html` | Help, delivery, partners, privacy, terms | |
| `/demo` | `demo.html` | Simulated text exchange, see [Customer demo](demo.md) | |

## Adding a page

1. Copy a simple page such as `info.html`.
2. Set `<title>` and `<body data-page="yourpage">`.
3. Keep `<div id="site-header"></div>` and `<div id="site-footer"></div>`; `site.js` fills them.
4. Load the scripts in this order: `i18n-fil.js`, then `site.js`, then your own script.
   Pages with forms also load `supabase-config.js`.
5. Add Filipino text for everything new.
