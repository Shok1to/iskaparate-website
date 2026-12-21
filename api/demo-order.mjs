// POST /api/demo-order → sends the sample order from the /demo page to the Messenger of the team members
// (people who did "join <code>"), with Accept / Later / No buttons. A test only: no real order is made.
// The answer comes back through /api/messenger, which replies "Got it" in the same chat.
import { configured, db, json, sendToPage } from './_chat.mjs';

let last = 0; // at most one test every 10 seconds (per server instance)

// GET /api/demo-order?after=<time> → the newest answer tapped in Messenger after that time
export async function GET(request) {
  if (!configured()) return json({ answer: null });
  const after = new URL(request.url).searchParams.get('after') || '';
  if (!(Date.parse(after) > 0)) return json({ answer: null });
  try {
    const rows = await db(`demo_answers?created_at=gt.${encodeURIComponent(new Date(after).toISOString())}&select=answer&order=created_at.desc&limit=1`);
    return json({ answer: rows[0] ? rows[0].answer : null });
  } catch (e) {
    return json({ answer: null });
  }
}

export async function POST() {
  if (!configured()) return json({ error: 'not_configured' }, 503);
  if (Date.now() - last < 10000) return json({ error: 'slow_down' }, 429);
  last = Date.now();
  const text = 'TEST - Iskaparate order #4821\n2x Ube halaya, 500 g\nTotal PHP 660 incl. delivery\nDeliver to: Quezon City\n\nTap A = Accept\nTap L = Later, with a new date or smaller quantity\nTap N = No\nPlease answer within 2 hours.';
  let staff;
  try { staff = await db('chat_staff?select=psid&limit=20'); } catch (e) { console.error('demo-order', e.message); return json({ error: 'server' }, 500); }
  const at = new Date().toISOString();
  let sent = 0;
  for (const s of staff) {
    try {
      await sendToPage(s.psid, text, [['A  Accept', 'DEMO_A'], ['L  Later', 'DEMO_L'], ['N  No', 'DEMO_N']]);
      sent += 1;
    } catch (e) { console.error('demo-order send', e.message); }
  }
  return json({ ok: true, sent, at });
}
