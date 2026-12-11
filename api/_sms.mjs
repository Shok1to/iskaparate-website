// Shared server code for SMS orders. Runs on Vercel, never in the browser.
// Secrets come from Vercel → Settings → Environment Variables (see SMS-SETUP.md).

const SUPABASE_URL = (process.env.SUPABASE_URL || 'https://xeubkomysonbejrnzban.supabase.co').replace(/\/+$/, '');

export function configured() {
  return Boolean(process.env.SUPABASE_SECRET_KEY && process.env.SMSGATE_USER && process.env.SMSGATE_PASSWORD && process.env.SMSGATE_SIGNING_KEY);
}

export function json(body, status = 200) {
  return new Response(JSON.stringify(body), { status, headers: { 'Content-Type': 'application/json', 'Cache-Control': 'no-store' } });
}

// Call a database function with the secret key
export async function rpc(name, args) {
  const key = process.env.SUPABASE_SECRET_KEY;
  const headers = { apikey: key, 'Content-Type': 'application/json' };
  // Older service_role keys are JWTs and also go in Authorization; new sb_secret_ keys must not.
  if (key.startsWith('eyJ')) headers.Authorization = 'Bearer ' + key;
  const res = await fetch(`${SUPABASE_URL}/rest/v1/rpc/${name}`, { method: 'POST', headers, body: JSON.stringify(args) });
  const text = await res.text();
  if (!res.ok) {
    let message = text;
    try { message = JSON.parse(text).message || text; } catch (e) { /* not JSON */ }
    const err = new Error(message); err.status = res.status; throw err;
  }
  return text ? JSON.parse(text) : null;
}

// Send one text through the SMSGate app on the Iskaparate phone. mobile = 10 digits starting with 9.
export async function sendSms(mobile, text) {
  try {
    const auth = Buffer.from(`${process.env.SMSGATE_USER}:${process.env.SMSGATE_PASSWORD}`).toString('base64');
    const res = await fetch('https://api.sms-gate.app/3rdparty/v1/messages', {
      method: 'POST',
      headers: { Authorization: 'Basic ' + auth, 'Content-Type': 'application/json' },
      body: JSON.stringify({ textMessage: { text }, phoneNumbers: ['+63' + mobile] })
    });
    if (!res.ok) console.error('SMSGate', res.status, await res.text());
    return res.ok;
  } catch (e) {
    console.error('SMSGate', e);
    return false;
  }
}

// Send a text and keep a record of it
export async function textAndLog(mobile, text, orderShopId = null, cancelIfFailed = false) {
  const ok = await sendSms(mobile, text);
  try {
    await rpc('sms_sent', { p_phone: mobile, p_body: text, p_order_shop_id: orderShopId, p_ok: ok, p_cancel_if_failed: cancelIfFailed });
  } catch (e) { console.error('sms_sent', e.message); }
  return ok;
}

// Buyer-typed words go into texts to vendors, so drop links and line breaks
export function clean(s, max) {
  return String(s || '').replace(/(https?:\/\/|www\.)\S+/gi, '').replace(/\s+/g, ' ').trim().slice(0, max);
}

const money = (n) => 'PHP ' + Number(n).toLocaleString('en-US');

export function vendorMessage(orderNumber, city, shop) {
  const needed = clean(shop.needed_by, 40);
  const note = clean(shop.notes, 80);
  return [
    `Iskaparate order #${orderNumber}`,
    ...shop.items.map((i) => `${i.qty}x ${i.name}`),
    `Total ${money(Number(shop.items_total) + Number(shop.delivery_fee))} incl. delivery`,
    `Deliver to: ${clean(city, 40)}`,
    needed && `Needed: ${needed}`,
    note && `Buyer note: ${note}`,
    '',
    'Reply A = Accept',
    'Reply L = Later',
    'Reply N = No',
    'Please answer within 2 hours.'
  ].filter((l) => l !== false && l !== undefined && l !== null).filter((l, i, all) => l !== '' || all[i - 1] !== '').join('\n');
}

export function buyerMessage(status, orderNumber, shopName, total) {
  if (status === 'accepted') return `Iskaparate: Confirmed! ${shopName} accepted your order #${orderNumber} (${money(total)}). We will text you how to pay with GCash, Maya or InstaPay.`;
  if (status === 'counter_offer') return `Iskaparate: Order Later. ${shopName} can take your order #${orderNumber}, but at a later time. We will contact you about the new date. Nothing has been charged.`;
  return `Iskaparate: Decline Order. Sorry, ${shopName} can't take your order #${orderNumber}. Nothing has been charged.`;
}

export function vendorAck(status, orderNumber) {
  const said = status === 'accepted' ? 'ACCEPTED' : status === 'counter_offer' ? 'LATER' : 'NO';
  return `Iskaparate: Got it. Order #${orderNumber}: ${said}. We have texted the buyer.`;
}

// "A", "a.", "L 4822", "N#4822" → { code, orderNumber }. Anything else → { code: null }.
export function parseReply(text) {
  const m = String(text || '').match(/^\s*([aln])[\s#.\-]*(\d{1,12})?[\s.!]*$/i);
  return m ? { code: m[1].toUpperCase(), orderNumber: m[2] ? Number(m[2]) : null } : { code: null, orderNumber: null };
}
