// GET  /api/pay → how a checkout buyer can pay (GCash / Maya QR code, or bank transfer)
// POST /api/pay → the buyer says how they paid and types the reference number from their receipt.
// What the buyer types is only a claim: staff check the money arrived, on the Admin page → Payments.
import { db, json } from './_chat.mjs';
import { paymentMethods } from './_pay.mjs';

const clean = (s, max) => String(s || '').replace(/\s+/g, ' ').trim().slice(0, max);

export function GET() {
  return json({ methods: process.env.SUPABASE_SECRET_KEY ? paymentMethods() : [] });
}

export async function POST(request) {
  if (!process.env.SUPABASE_SECRET_KEY) return json({ error: 'not_configured' }, 503);
  let body;
  try { body = await request.json(); } catch (e) { return json({ error: 'bad_request' }, 400); }
  const method = String(body.method || ''), ref = clean(body.ref, 40);
  const mobile = String(body.mobile || '').replace(/\D/g, '').slice(-10);
  const total = Number(body.total), order = String(body.order || ''), items = clean(body.items, 500);
  if (!paymentMethods().some((m) => m.id === method) || !/^[A-Za-z0-9][A-Za-z0-9 -]{3,39}$/.test(ref)) return json({ error: 'bad_reference' }, 400);
  if (!/^9\d{9}$/.test(mobile)) return json({ error: 'bad_mobile' }, 400);
  if (!(total > 0 && total <= 1000000) || !/^\d{1,9}$/.test(order)) return json({ error: 'bad_request' }, 400);
  try {
    // At most 30 reports an hour in total, so nobody can flood the Admin page
    const since = new Date(Date.now() - 3600000).toISOString();
    const recent = await db(`checkout_payments?created_at=gt.${encodeURIComponent(since)}&select=id&limit=30`);
    if (recent.length >= 30) return json({ error: 'rate_limited' }, 429);
    await db('checkout_payments', { method: 'POST', headers: { Prefer: 'return=minimal' }, body: JSON.stringify({ order_number: order, total, items, method, reference: ref, mobile }) });
    return json({ ok: true });
  } catch (e) {
    console.error('pay', e.message);
    return json({ error: 'server' }, 500);
  }
}
