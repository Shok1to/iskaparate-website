# Customer demo

[← Wiki home](README.md)

Shows the whole ordering process without sending any texts.

The demo vendor is Kusina ni Aling Rosa.

1. Open https://iskaparate-website.vercel.app/product?id=ube and click **Add to cart**.
2. In the cart, click **Send request to sellers**.
3. On checkout, click **See the text messages**.
4. Tap **A**, **L** or **N** on the vendor's phone. **L** asks for a later date and/or a smaller
   quantity. The reply appears on the customer's phone. After **L**, tap **A** or **D** on the
   customer's phone.
5. Click **Back to the order**. After **A**, you can continue to the simulated payment.

`/demo` on its own shows a sample ube halaya order.

## How it works

- `demo?order=cart` reads the cart and shows the shop of the item added last (`isk-last-shop`).
- **Back to the order** opens `checkout?reply=accepted`, `counter` or `declined`. A `counter` link also carries `date` and `qty`.
- With several sellers in the cart, the demo shows one vendor, and the answer is applied to all
  of them on the checkout page.

The demo only works in prototype mode. Once real SMS ordering is switched on, the cart creates real
orders and sends real texts.
