// Shared by /api/chat (the website's chat box) and /api/messenger (Meta's webhook).
import { createHash, createHmac, timingSafeEqual } from 'node:crypto';

const SUPABASE_URL = (process.env.SUPABASE_URL || 'https://xeubkomysonbejrnzban.supabase.co').replace(/\/+$/, '');
const GRAPH = 'https://graph.facebook.com/v21.0';

// All five settings live only in Vercel
export const configured = () => Boolean(
  process.env.SUPABASE_SECRET_KEY && process.env.META_PAGE_TOKEN && process.env.META_APP_SECRET &&
  process.env.MESSENGER_VERIFY_TOKEN && process.env.STAFF_JOIN_CODE
);

export const json = (body, status = 200) =>
  new Response(JSON.stringify(body), { status, headers: { 'Content-Type': 'application/json', 'Cache-Control': 'no-store' } });

export const clean = (s, max) => String(s || '').replace(/\s+/g, ' ').trim().slice(0, max);
export const sha256 = (s) => createHash('sha256').update(String(s)).digest('hex');

export function sameText(a, b) {
  const x = Buffer.from(String(a)), y = Buffer.from(String(b));
  return x.length === y.length && timingSafeEqual(x, y);
}

// Supabase REST with the secret key
export async function db(path, options = {}) {
  const key = process.env.SUPABASE_SECRET_KEY;
  const headers = { apikey: key, 'Content-Type': 'application/json', ...options.headers };
  if (key.startsWith('eyJ')) headers.Authorization = 'Bearer ' + key;
  const res = await fetch(`${SUPABASE_URL}/rest/v1/${path}`, { ...options, headers });
  const text = await res.text();
  if (!res.ok) throw new Error(`${res.status} ${text}`);
  return text ? JSON.parse(text) : null;
}

// Meta signs every webhook with the app secret
export function signedByMeta(raw, header) {
  if (!header || !header.startsWith('sha256=')) return false;
  const expected = createHmac('sha256', process.env.META_APP_SECRET).update(raw).digest('hex');
  return sameText(header.slice(7).toLowerCase(), expected);
}

// Sends a Messenger message from the Iskaparate Page. Returns Meta's message id.
export async function sendToPage(psid, text, quickReplies) {
  const res = await fetch(`${GRAPH}/me/messages`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', Authorization: 'Bearer ' + process.env.META_PAGE_TOKEN },
    body: JSON.stringify({ recipient: { id: psid }, messaging_type: 'RESPONSE', message: { text: String(text).slice(0, 1900), ...(quickReplies ? { quick_replies: quickReplies.map(([title, payload]) => ({ content_type: 'text', title, payload })) } : {}) } })
  });
  const data = await res.json().catch(() => ({}));
  if (!res.ok) throw new Error(`messenger ${res.status} ${JSON.stringify(data.error || data)}`);
  return data.message_id;
}
