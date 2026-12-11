# Customer demo

[← Wiki home](README.md)

Shows the whole ordering process without sending any texts.

1. Open https://iskaparate-website.vercel.app/product?id=banig and click **Add to cart**.
2. In the cart, remove the sample ube halaya so only one seller is shown.
3. Click **Send request to sellers**.
4. On checkout, click **See the text messages**.
5. Tap **A**, **L** or **N** on the vendor's phone. The reply appears on the customer's phone.
6. Click **Back to the order**. After **A**, you can continue to the simulated payment.

`/demo` on its own shows a sample ube halaya order.

## How it works

- `demo?order=cart` reads the cart and shows the shop of the item added last (`isk-last-shop`).
- **Back to the order** opens `checkout?reply=accepted`, `counter` or `declined`.
- With several sellers in the cart, the demo shows one vendor, and the answer is applied to all
  of them on the checkout page.

The demo only works in prototype mode. Once real SMS ordering is switched on, the cart creates real
orders and sends real texts.
