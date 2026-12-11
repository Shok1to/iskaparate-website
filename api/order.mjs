// POST /api/order            → save a buyer's request and text each vendor
// GET  /api/order            → { enabled } : is SMS ordering switched on?
// GET  /api/order?token=...  → the vendors' answers so far
import { configured, json, rpc, textAndLog, vendorMessage } from './_sms.mjs';

export async function GET(request) {
  const token = new URL(request.url).searchParams.get('token');
  if (!token) return json({ enabled: configured() });
  if (!configured()) return json({ error: 'not_configured' }, 503);
  if (!/^[a-f0-9]{32}$/.test(token)) return json({ error: 'not_found' }, 404);
  try {
    const order = await rpc('sms_order_status', { p_token: token });
    return order ? json(order) : json({ error: 'not_found' }, 404);
  } catch (e) {
    console.error('status', e.message);
    return json({ error: 'server' }, 500);
  }
}

export async function POST(request) {
  if (!configured()) return json({ error: 'not_configured' }, 503);
  let body;
  try { body = await request.json(); } catch (e) { return json({ error: 'bad_request' }, 400); }

  let order;
  try {
    order = await rpc('create_sms_order', {
      p_items: body.items, p_name: body.name, p_mobile: body.mobile,
      p_address: body.address, p_city: body.city, p_shop_notes: body.shopNotes || {}
    });
  } catch (e) {
    const [code, detail] = String(e.message).split(':');
    if (['bad_mobile', 'missing_details', 'bad_item', 'rate_limited', 'no_vendor_phone'].includes(code)) {
      return json({ error: code, shop: detail }, code === 'rate_limited' ? 429 : 400);
    }
    console.error('create_sms_order', e.message);
    return json({ error: 'server' }, 500);
  }

  const results = await Promise.all(order.shops.map((shop) =>
    textAndLog(shop.vendor_mobile, vendorMessage(order.order_number, order.city, shop), shop.order_shop_id, true)));
  if (!results.some(Boolean)) return json({ error: 'sms_failed' }, 502);

  return json({ token: order.token, orderNumber: order.order_number });
}
