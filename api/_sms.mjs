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
    'Reply L = Later, with a new date or smaller quantity (e.g. L Dec 15 or L QTY 1)',
    'Reply N = No',
    'Please answer within 2 hours.'
  ].filter((l) => l !== false && l !== undefined && l !== null).filter((l, i, all) => l !== '' || all[i - 1] !== '').join('\n');
}

// What the vendor can do instead: "new date Dec 15, quantity 1 instead of 2"
export function laterOffer(r) {
  const date = clean(r.later_date, 40);
  return [date && `new date ${date}`, r.later_qty && `quantity ${r.later_qty} instead of ${r.ordered_qty}`].filter(Boolean).join(', ');
}

// Added when the vendor can only fill part of the order
const REORDER = 'Please reorder at a later time the quantity that we cannot fulfill at this time.';

export function buyerMessage(status, orderNumber, shopName, total, offer, partQuantity) {
  if (status === 'accepted') return `Iskaparate: Confirmed! ${shopName} accepted your order #${orderNumber} (${money(total)}). We will text you how to pay with GCash, Maya or InstaPay.`;
  if (status === 'counter_offer') return `Iskaparate: Order Later. ${shopName} can't do order #${orderNumber} as requested, but offers: ${offer}.${partQuantity ? ' ' + REORDER : ''} Reply A to accept or D to decline. Nothing has been charged.`;
  return `Iskaparate: Decline Order. Sorry, ${shopName} can't take your order #${orderNumber}. Nothing has been charged.`;
}

export function vendorAck(status, orderNumber, offer) {
  const said = status === 'accepted' ? 'ACCEPTED' : status === 'counter_offer' ? `LATER (${offer})` : 'NO';
  const next = status === 'counter_offer' ? 'We asked the buyer to accept or decline.' : 'We have texted the buyer.';
  return `Iskaparate: Got it. Order #${orderNumber}: ${said}. ${next}`;
}

// After the buyer answers a "later" offer: what each side is told
export function buyerAnswerMessages(r) {
  if (!r.accepted) return {
    buyer: `Iskaparate: You declined the offer for order #${r.order_number}. The order is cancelled. Nothing has been charged.`,
    vendor: `Iskaparate: The buyer DECLINED your offer for order #${r.order_number}. No need to prepare it.`
  };
  const date = clean(r.later_date, 40);
  const terms = [date && `date ${date}`, r.later_qty && `quantity ${r.later_qty}`].filter(Boolean).join(', ');
  return {
    buyer: `Iskaparate: Confirmed! You accepted the new offer for order #${r.order_number} (${money(r.total)}). We will text you how to pay with GCash, Maya or InstaPay.`,
    vendor: `Iskaparate: The buyer ACCEPTED your offer for order #${r.order_number}: ${terms}. Please prepare it.`
  };
}

// "A", "D" (buyer declines an offer), "N 4822", "L Dec 15", "L QTY 1", "L 4822 Sunday qty 2"
// → { code, orderNumber, laterDate, laterQty }. Anything else → code null.
export function parseReply(text) {
  const none = { code: null, orderNumber: null, laterDate: null, laterQty: null };
  const m = String(text || '').trim().match(/^([alnd])(?![a-z])[\s#.,:\-]*([\s\S]*)$/i);
  if (!m) return none;
  const code = m[1].toUpperCase();
  let rest = m[2].trim();
  let orderNumber = null;
  // Order numbers have 4 or more digits (and aren't the start of a date like 2027-01-05)
  const n = rest.match(/^(\d{4,12})(?![\d/\-])[\s.,:!]*/);
  if (n) { orderNumber = Number(n[1]); rest = rest.slice(n[0].length); }
  if (code !== 'L') return /^[\s.!]*$/.test(rest) ? { ...none, code, orderNumber } : none;

  let laterQty = null;
  const q = rest.match(/\b(?:qty|quantity)\s*[:=]?\s*(\d{1,3})\b/i) || rest.match(/\b(\d{1,3})\s*(?:(?:pcs?|pieces?|jars?|trays?)(?:\s+only)?|only)\b/i);
  if (q) { laterQty = Number(q[1]); rest = rest.replace(q[0], ' '); }
  const date = clean(rest, 40).replace(/^[\s,;.\-]+|[\s,;.!\-]+$/g, '').replace(/^date\s*[:=]?\s*/i, '');
  // A date needs a word ("Sunday", "Dec 15") or looks like 12/15
  const laterDate = /[a-z]{2}|\d+[/\-]\d+/i.test(date) ? date : null;
  return { code, orderNumber, laterDate, laterQty };
}
