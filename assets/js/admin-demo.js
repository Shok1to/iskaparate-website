/* Iskaparate.ph demo admin (admin-demo.html): the real Admin screens with made-up data and no sign-in.
   There is no database here. This file answers the page's requests from the lists below, which live
   only in this browser tab, so reloading the page starts over. Never put real people in it. */
(() => {
  const BASE = 'https://demo.invalid';
  window.ISK_DEMO = true;
  window.ISK_SUPABASE = { url: BASE, anonKey: 'demo' };
  sessionStorage.setItem('isk-admin-demo', JSON.stringify({ token: 'demo', name: 'Demo visitor', email: 'no sign-in needed', last: Date.now() }));

  const ago = (hours) => new Date(Date.now() - hours * 3600e3).toISOString();
  const db = {
    admin_settings: [{ id: 'true', fee_percent: 10 }],
    shops: [{ id: 'sample', name: 'Sample Kitchen', status: 'live' }, { id: 'new', name: 'Sample new shop', status: 'draft' }],
    categories: [{ id: 'food', name: 'Food and pasalubong' }, { id: 'home', name: 'Home and household' }],
    products: [
      { id: 'ube', shop_id: 'sample', category_id: 'food', kind: 'made_to_order', name: 'Ube halaya', description: 'Purple yam, stirred by hand.', price: 280, image_path: 'assets/img/ube.jpg', status: 'active', show_on_home: true, lead_text: 'ready in 2 days',
        product_sizes: [{ code: '250', label: '250 g', price: 150, is_default: false, sort: 1 }, { code: '500', label: '500 g', price: 280, is_default: true, sort: 2 }] },
      { id: 'flan', shop_id: 'sample', category_id: 'food', kind: 'made_to_order', name: 'Leche flan, 2 llaneras', price: 360, image_path: 'assets/img/flan.jpg', status: 'active', show_on_home: true, product_sizes: [] }
    ],
    staff_orders: [
      { id: 'o2', number: 2, source: 'chat', buyer_name: 'Ana (sample)', mobile: '9170000002', item: 'Leche flan, 2 llaneras', item_price: 360, delivery_fee: 100, fee_percent: 10, status: 'agreed', created_at: ago(3) },
      { id: 'o1', number: 1, source: 'find', buyer_name: 'Ben (sample)', mobile: '9170000001', item: 'Rice cooker, 1 litre', item_price: 899, delivery_fee: 120, fee_percent: 10, status: 'paid', created_at: ago(26) }
    ],
    vendor_applications: [
      { id: 'v1', full_name: 'Maria Santos (sample)', mobile: '9170000003', city: 'Quezon City', sells: 'Ube jam and pastillas', channels: ['Facebook', 'Face to face'], id_type: 'National ID', ai_data_opt_in: false, status: 'new', created_at: ago(2) },
      { id: 'v2', full_name: 'Juan Dela Cruz (sample)', mobile: '9170000004', city: 'Marikina', sells: 'Leather slippers', channels: ['Facebook'], id_type: 'Driver’s licence', ai_data_opt_in: true, status: 'call_scheduled', created_at: ago(30) }
    ],
    find_requests: [
      { id: 'r1', wants: 'A rice cooker, 1 litre', budget: 'Up to ₱1,200', needed_when: 'This week', deliver_to: 'Manila', mobile: '9170000005', status: 'new', created_at: ago(1),
        find_options: [{ label: 'A', description: 'Sample 1 litre rice cooker with steamer', price: 899 }, { label: 'B', description: 'Sample basic rice cooker', price: 650 }] },
      { id: 'r2', wants: 'School bag', deliver_to: 'Cebu', mobile: '9170000006', status: 'closed', created_at: ago(50), find_options: [] }
    ],
    academy_signups: [
      { id: 'a1', first_name: 'Liza', last_name: 'Reyes (sample)', mobile: '09170000007', email: 'liza@example.test', business_name: 'Liza’s Kakanin', business_type: 'Home food', sells: 'Kakanin', city: 'Caloocan', province: 'Metro Manila', topics: ['Pricing', 'Online selling'], marketing_opt_in: true, status: 'new', created_at: ago(5) }
    ]
  };

  // The real database works these two out; the demo has to do it here.
  const money = (o) => {
    o.fee = Math.round(o.item_price * o.fee_percent) / 100;
    o.total = o.item_price + o.fee + o.delivery_fee;
    return o;
  };
  db.staff_orders.forEach(money);

  let number = db.staff_orders.length;
  let photo = '';
  const reply = (data, status = 200) => Promise.resolve(new Response(JSON.stringify(data), { status, headers: { 'Content-Type': 'application/json' } }));

  // Nothing is ever sent anywhere: the page's own security rule also blocks all connections.
  window.fetch = (address, options = {}) => {
    const url = new URL(address, location.href);
    const method = options.method || 'GET';
    if (url.pathname.startsWith('/storage/')) {
      photo = URL.createObjectURL(options.body);
      return reply({});
    }
    if (!url.pathname.startsWith('/rest/v1/')) return reply({});
    const table = url.pathname.slice('/rest/v1/'.length);
    const rows = db[table] || [];
    const match = (name) => (url.searchParams.get(name) || '').replace(/^eq\./, '');
    if (method === 'GET') return reply(rows);

    const body = JSON.parse(options.body);
    if (body.image_path && body.image_path.startsWith(BASE)) body.image_path = photo;
    if (table === 'product_sizes') {
      const product = db.products.find((p) => p.id === match('product_id'));
      const size = product && product.product_sizes.find((s) => s.code === match('code'));
      return reply(size ? [Object.assign(size, body)] : []);
    }
    let row;
    if (method === 'POST') {
      row = Object.assign({ status: 'active', product_sizes: [], created_at: new Date().toISOString() }, body);
      if (table === 'staff_orders') Object.assign(row, { id: 'o' + (++number), number });
      rows.unshift(row);
    } else {
      row = rows.find((r) => String(r.id) === match('id'));
      if (row) Object.assign(row, body);
    }
    if (row && table === 'staff_orders') money(row);
    return reply(row ? [row] : []);
  };
})();
