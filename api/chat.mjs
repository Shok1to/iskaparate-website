// The website's chat box talks to this.
// GET  /api/chat                      → { enabled }
// GET  /api/chat?token=…&after=<id>   → the team's replies newer than <id>
// POST /api/chat { token?, text }     → saves the visitor's message and alerts the team on Messenger
import { randomBytes } from 'node:crypto';
import { clean, configured, db, json, sendToPage, sha256 } from './_chat.mjs';

async function sessionFor(token) {
  if (!token || !/^[a-f0-9]{48}$/.test(token)) return null;
  const rows = await db(`chat_sessions?token_hash=eq.${sha256(token)}&select=id,number&limit=1`);
  return rows[0] || null;
}

export async function GET(request) {
  const url = new URL(request.url);
  const token = url.searchParams.get('token');
  if (!token) return json({ enabled: configured() });
  if (!configured()) return json({ error: 'not_configured' }, 503);
  try {
    const session = await sessionFor(token);
    if (!session) return json({ error: 'unknown' }, 404);
    const after = Math.max(0, parseInt(url.searchParams.get('after'), 10) || 0);
    const messages = await db(`chat_messages?session_id=eq.${session.id}&sender=eq.staff&id=gt.${after}&select=id,body&order=id.asc&limit=50`);
    return json({ messages });
  } catch (e) {
    console.error('chat poll', e.message);
    return json({ error: 'server' }, 500);
  }
}

export async function POST(request) {
  if (!configured()) return json({ error: 'not_configured' }, 503);
  let body;
  try { body = await request.json(); } catch (e) { return json({ error: 'bad_request' }, 400); }
  const text = clean(body.text, 500);
  if (!text) return json({ error: 'bad_request' }, 400);

  let session, token = body.token, isNew = false;
  try {
    session = await sessionFor(token);
    const since = new Date(Date.now() - 60000).toISOString();
    if (session) {
      // Each alert is a Messenger message, so keep it modest: 8 a minute per visitor
      const recent = await db(`chat_messages?session_id=eq.${session.id}&sender=eq.customer&created_at=gt.${since}&select=id&limit=20`);
      if (recent.length >= 8) return json({ error: 'rate_limited' }, 429);
    } else {
      const hourAgo = new Date(Date.now() - 3600000).toISOString();
      const fresh = await db(`chat_sessions?created_at=gt.${hourAgo}&select=id&limit=100`);
      if (fresh.length >= 60) return json({ error: 'rate_limited' }, 429);
      token = randomBytes(24).toString('hex');
      [session] = await db('chat_sessions', { method: 'POST', headers: { Prefer: 'return=representation' }, body: JSON.stringify({ token_hash: sha256(token) }) });
      isNew = true;
    }
    await db('chat_messages', { method: 'POST', headers: { Prefer: 'return=minimal' }, body: JSON.stringify({ session_id: session.id, sender: 'customer', body: text }) });
  } catch (e) {
    console.error('chat save', e.message);
    return json({ error: 'server' }, 500);
  }

  // The message is saved. Alert each team member; one failing doesn't stop the others.
  let alerted = 0;
  try {
    const staff = await db('chat_staff?select=psid');
    const alert = `Customer #${session.number}: ${text}` + (isNew ? '\n\n(Reply to this message to answer. Or start your message with #' + session.number + '.)' : '');
    for (const s of staff) {
      try {
        const mid = await sendToPage(s.psid, alert);
        if (mid) await db('chat_relays', { method: 'POST', headers: { Prefer: 'resolution=ignore-duplicates,return=minimal' }, body: JSON.stringify({ mid, session_id: session.id }) });
        alerted += 1;
      } catch (e) { console.error('chat alert', e.message); }
    }
  } catch (e) { console.error('chat staff', e.message); }
  return json({ ok: true, token, alerted });
}
