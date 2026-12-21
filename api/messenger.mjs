// Meta calls this when someone messages the Iskaparate Page.
// GET  /api/messenger → Meta's one-time check when you register the webhook
// POST /api/messenger → a Messenger message arrived
//   • "join <code>" from a team member adds them to the people who receive website chats
//   • a team member's reply to a customer alert is saved and shows up in the customer's chat box
// Messages from anyone else are ignored here: the Page inbox in Facebook still shows them.
import { clean, configured, db, json, sameText, sendToPage, signedByMeta } from './_chat.mjs';

export async function GET(request) {
  const url = new URL(request.url);
  if (!process.env.MESSENGER_VERIFY_TOKEN) return new Response('not configured', { status: 503 });
  if (url.searchParams.get('hub.mode') === 'subscribe' && sameText(url.searchParams.get('hub.verify_token') || '', process.env.MESSENGER_VERIFY_TOKEN)) {
    return new Response(url.searchParams.get('hub.challenge') || '', { status: 200 });
  }
  return new Response('forbidden', { status: 403 });
}

async function handle(event) {
  const psid = event.sender && event.sender.id;
  const msg = event.message;
  if (!psid || !msg || msg.is_echo || typeof msg.text !== 'string') return;
  const text = clean(msg.text, 1000);

  // A team member joining
  const join = text.match(/^join\s+(\S+)$/i);
  if (join) {
    if (!sameText(join[1], process.env.STAFF_JOIN_CODE)) return;
    await db('chat_staff', { method: 'POST', headers: { Prefer: 'resolution=ignore-duplicates,return=minimal' }, body: JSON.stringify({ psid }) });
    await sendToPage(psid, 'You’re added. Customer chats from the website will arrive here. To answer one, reply to its message (press and hold, then Reply).');
    return;
  }

  // Everyone else must be on the team
  const staff = await db(`chat_staff?psid=eq.${encodeURIComponent(psid)}&select=psid&limit=1`);
  if (!staff.length) return;

  // The test order from the /demo page: the team member tapped (or typed) A, L or N
  const quick = msg.quick_reply && msg.quick_reply.payload;
  const demo = quick && quick.match(/^DEMO_([ALN])$/) || (!msg.reply_to && text.match(/^([ALN])$/i) && [null, text.toUpperCase()]);
  if (demo) {
    const said = { A: 'ACCEPTED', L: 'LATER', N: 'NO' }[demo[1]];
    // Let the /demo page show this answer (skipped quietly if its table is not there yet)
    try { await db('demo_answers', { method: 'POST', headers: { Prefer: 'return=minimal' }, body: JSON.stringify({ answer: demo[1] }) }); } catch (e) { console.error('demo_answers', e.message); }
    await sendToPage(psid, `Iskaparate: Got it. Order #4821: ${said}. In a real order we would now text the buyer. This was only a test.`);
    return;
  }

  // Which customer is this for?
  let sessionId = null, answer = text;
  const repliedTo = msg.reply_to && msg.reply_to.mid;
  if (repliedTo) {
    const rows = await db(`chat_relays?mid=eq.${encodeURIComponent(repliedTo)}&select=session_id&limit=1`);
    sessionId = rows[0] && rows[0].session_id;
  }
  if (!sessionId) {
    const m = text.match(/^#(\d{1,9})\s+([\s\S]+)$/);
    if (m) {
      const rows = await db(`chat_sessions?number=eq.${m[1]}&select=id&limit=1`);
      sessionId = rows[0] && rows[0].id;
      answer = m[2];
    }
  }
  if (!sessionId) {
    await sendToPage(psid, 'I couldn’t tell which customer this is for. Reply to the customer’s message (press and hold, then Reply), or start with their number, like: #12 Yes, we have it.');
    return;
  }

  // Meta can send the same message twice; the unique id stops a double save
  await db('chat_messages', { method: 'POST', headers: { Prefer: 'resolution=ignore-duplicates,return=minimal' }, body: JSON.stringify({ session_id: sessionId, sender: 'staff', body: answer, mid: msg.mid || null }) });
}

export async function POST(request) {
  if (!configured()) return new Response('not configured', { status: 503 });
  const raw = await request.text();
  if (!signedByMeta(raw, request.headers.get('x-hub-signature-256'))) return new Response('forbidden', { status: 403 });
  let data;
  try { data = JSON.parse(raw); } catch (e) { return new Response('bad request', { status: 400 }); }
  for (const entry of data.entry || []) {
    for (const event of entry.messaging || []) {
      try { await handle(event); } catch (e) { console.error('messenger', e.message); }
    }
  }
  return new Response('EVENT_RECEIVED', { status: 200 });
}
