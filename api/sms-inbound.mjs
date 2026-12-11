// POST /api/sms-inbound — the SMSGate app calls this each time the Iskaparate phone gets a text.
import { createHmac, timingSafeEqual } from 'node:crypto';
import { buyerAnswerMessages, buyerMessage, configured, json, laterOffer, parseReply, rpc, textAndLog, vendorAck } from './_sms.mjs';

// Only accept requests signed with the key from the app (Settings → Webhooks → Signing Key)
function signedByOurPhone(raw, signature, timestamp) {
  if (!signature || !timestamp || Math.abs(Date.now() / 1000 - Number(timestamp)) > 300) return false;
  const expected = createHmac('sha256', process.env.SMSGATE_SIGNING_KEY).update(raw + timestamp).digest('hex');
  const given = Buffer.from(signature.toLowerCase());
  return given.length === expected.length && timingSafeEqual(given, Buffer.from(expected));
}

export async function POST(request) {
  if (!configured()) return json({ error: 'not_configured' }, 503);
  const raw = await request.text();
  if (!signedByOurPhone(raw, request.headers.get('x-signature'), request.headers.get('x-timestamp'))) {
    return json({ error: 'bad_signature' }, 401);
  }

  let event;
  try { event = JSON.parse(raw); } catch (e) { return json({ error: 'bad_request' }, 400); }
  if (event.event !== 'sms:received') return json({ ignored: true });

  const sender = event.payload && (event.payload.sender || event.payload.phoneNumber);
  const message = (event.payload && event.payload.message) || '';
  const { code, orderNumber, laterDate, laterQty } = parseReply(message);

  const from = String(sender || '').replace(/\D/g, '').slice(-10);

  // Is it a buyer answering a vendor's "later" offer?
  let b;
  try {
    b = await rpc('sms_buyer_reply', { p_event_id: event.id, p_sender: sender, p_text: message, p_code: code, p_order_number: orderNumber });
  } catch (e) {
    console.error('sms_buyer_reply', e.message);
    return json({ error: 'server' }, 500);
  }
  if (b.result !== 'not_buyer') {
    if (b.result === 'answered') {
      const texts = buyerAnswerMessages(b);
      await textAndLog(b.buyer_mobile, texts.buyer, b.order_shop_id);
      await textAndLog(b.vendor_mobile, texts.vendor, b.order_shop_id);
    } else if (b.result === 'which_order') {
      await textAndLog(from, `Iskaparate: You have more than one offer to answer (${b.order_numbers.join(', ')}). Reply with the letter and number, e.g. A ${b.order_numbers[0]}`);
    } else if (b.result === 'help') {
      await textAndLog(from, 'Iskaparate: Please reply A to accept the offer or D to decline it.');
    }
    return json({ result: b.result });
  }

  let r;
  try {
    r = await rpc('sms_vendor_reply', { p_event_id: event.id, p_sender: sender, p_text: message, p_code: code, p_order_number: orderNumber, p_later_date: laterDate, p_later_qty: laterQty });
  } catch (e) {
    console.error('sms_vendor_reply', e.message);
    return json({ error: 'server' }, 500); // the app will try again
  }

  const vendor = from;
  if (r.result === 'answered') {
    const offer = laterOffer(r);
    await textAndLog(r.buyer_mobile, buyerMessage(r.status, r.order_number, r.shop_name, r.total, offer, Boolean(r.later_qty)), r.order_shop_id);
    await textAndLog(vendor, vendorAck(r.status, r.order_number, offer), r.order_shop_id);
  } else if (r.result === 'need_details') {
    await textAndLog(vendor, `Iskaparate: For order #${r.order_number}, reply L with a new date, a smaller quantity, or both. Examples: L Dec 15 / L QTY 1 / L Dec 15 QTY 1`);
  } else if (r.result === 'bad_qty') {
    await textAndLog(vendor, r.ordered_qty > 1
      ? `Iskaparate: Order #${r.order_number} is for ${r.ordered_qty}. For a smaller quantity, send a number below ${r.ordered_qty}, e.g. L QTY 1`
      : `Iskaparate: Order #${r.order_number} is for only 1. Reply L with a new date, or N for no.`);
  } else if (r.result === 'which_order') {
    await textAndLog(vendor, `Iskaparate: You have more than one order waiting (${r.order_numbers.join(', ')}). Reply with the letter and number, e.g. A ${r.order_numbers[0]}`);
  } else if (r.result === 'none_waiting') {
    await textAndLog(vendor, 'Iskaparate: No order is waiting for that answer. It may have closed after 2 hours.');
  } else if (r.result === 'help') {
    await textAndLog(vendor, 'Iskaparate: Please reply A to accept, N for no, or L with a new date or smaller quantity (e.g. L Dec 15).');
  }
  return json({ result: r.result });
}
