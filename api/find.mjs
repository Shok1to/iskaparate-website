// "Can't find it?" requests. Runs on the server only, so which shops are searched stays private.
// GET  /api/find  → { enabled }
// POST /api/find  → save the request, search for the item, keep the matches for staff.
// The buyer sees the options for their own request (GET /api/find?id=…): picture, name and price. Never the shop or link.

import { waitUntil } from '@vercel/functions';
import { agentEnabled, findOptions } from './_agent.mjs';

const SUPABASE_URL = (process.env.SUPABASE_URL || 'https://xeubkomysonbejrnzban.supabase.co').replace(/\/+$/, '');

// The only places searched: the web addresses in the FIND_SITES setting, separated by commas or spaces.
// It is kept out of the code so it isn't visible in the repository.
const sites = () => String(process.env.FIND_SITES || '').toLowerCase().split(/[\s,;'"`]+/)
  .map((s) => s.replace(/^https?:\/\//, '').replace(/^www\./, '').split(/[/?#]/)[0])
  .filter((s) => s.includes('.'));
const PER_SITE = 4;
const PER_REQUEST = 10;

// Two ways to search: the AI agent (needs ANTHROPIC_API_KEY) or the older shop-by-shop search (needs SERPAPI_KEY and FIND_SITES)
const configured = () => Boolean(process.env.SUPABASE_SECRET_KEY && (agentEnabled() || (process.env.SERPAPI_KEY && sites().length)));
const json = (body, status = 200) =>
  new Response(JSON.stringify(body), { status, headers: { 'Content-Type': 'application/json', 'Cache-Control': 'no-store' } });

// Supabase REST with the secret key
async function db(path, options = {}) {
  const key = process.env.SUPABASE_SECRET_KEY;
  const headers = { apikey: key, 'Content-Type': 'application/json', ...options.headers };
  if (key.startsWith('eyJ')) headers.Authorization = 'Bearer ' + key;
  const res = await fetch(`${SUPABASE_URL}/rest/v1/${path}`, { ...options, headers });
  const text = await res.text();
  if (!res.ok) throw new Error(`${res.status} ${text}`);
  return text ? JSON.parse(text) : null;
}

const clean = (s, max) => String(s || '').replace(/\s+/g, ' ').trim().slice(0, max);

function onSite(link, site) {
  try {
    const host = new URL(link).hostname;
    return host === site || host.endsWith('.' + site);
  } catch (e) { return false; }
}

// A price in pesos, if the search result shows one
export function priceOf(result) {
  if (result.price && /₱|PHP/i.test(`${result.currency || ''}${result.price}`)) {
    const n = Number(String(result.price).replace(/[^\d.]/g, ''));
    if (n > 0) return n;
  }
  const m = `${result.title || ''} ${result.snippet || ''}`.match(/(?:₱|PHP)\s?(\d[\d,]*(?:\.\d{1,2})?)/i);
  const n = m ? Number(m[1].replace(/,/g, '')) : 0;
  return n > 0 ? n : null;
}

async function searchSite(item, site) {
  // Google's "site:" filter returned nothing for these shops, so search by the shop's name
  // and throw away every result that isn't on its address.
  const query = new URLSearchParams({
    engine: 'google', q: `${item} ${site.split('.')[0]} philippines`, gl: 'ph', google_domain: 'google.com.ph', api_key: process.env.SERPAPI_KEY
  });
  const res = await fetch(`https://serpapi.com/search.json?${query}`);
  if (!res.ok) throw new Error(`search ${res.status} ${await res.text()}`);
  const data = await res.json();
  const all = data.organic_results || [];
  const matching = all.filter((r) => r.link && onSite(r.link, site));
  // Shown in Vercel's logs, to explain an empty search
  console.log(`search: ${all.length} results, ${matching.length} usable${data.error ? ` (${data.error})` : ''}`);
  return matching
    .slice(0, PER_SITE)
    .map((r) => {
      const shown = r.rich_snippet?.bottom?.detected_extensions || r.rich_snippet?.top?.detected_extensions || {};
      return { title: clean(r.title, 200), link: r.link, price: priceOf({ ...r, price: shown.price, currency: shown.currency }) };
    });
}

export async function search(wants) {
  // Drop anything in the buyer's words that would change where we search
  const item = clean(wants.replace(/\b\w+:\S*/g, ' ').replace(/["()|]/g, ' '), 120);
  if (!item) return [];
  console.log(`searching ${sites().length} shop(s)`);
  const results = await Promise.allSettled(sites().map((site) => searchSite(item, site)));
  results.filter((r) => r.status === 'rejected').forEach((r) => console.error(r.reason.message));
  return results.flatMap((r) => (r.status === 'fulfilled' ? r.value : []));
}

// How buyers pay. GCash and Maya: they scan a QR code, which is the picture file in assets/pay/
// (gcash-qr.png, maya-qr.png). Replace those two files with the real QR codes from your own accounts.
// The account name and number shown beside the QR code, and the bank details, come from Vercel settings
// (not secret, buyers see them):  PAY_GCASH = Account name|Number   PAY_MAYA = Account name|Number
//                                 PAY_BANK = Bank|Account name|Account number
// While these are not set, clearly marked SAMPLE details are shown so the flow can be tested.
function paymentMethods() {
  const part = (v, fallback) => String(v || fallback).split('|').map((s) => s.trim());
  const [gName, gNo] = part(process.env.PAY_GCASH, 'SAMPLE - Iskaparate Test|0917 000 0000');
  const [mName, mNo] = part(process.env.PAY_MAYA, 'SAMPLE - Iskaparate Test|0918 000 0000');
  const [bBank, bName, bNo] = part(process.env.PAY_BANK, 'SAMPLE - BDO Unibank|SAMPLE - Iskaparate Test|0012 3456 7890');
  return [
    { id: 'gcash', label: 'GCash', qr: '/assets/pay/gcash-qr.png', lines: [`Account name: ${gName}`, `GCash number: ${gNo}`] },
    { id: 'maya', label: 'Maya', qr: '/assets/pay/maya-qr.png', lines: [`Account name: ${mName}`, `Maya number: ${mNo}`] },
    { id: 'bank', label: 'Bank transfer', qr: null, lines: [`Bank: ${bBank}`, `Account name: ${bName}`, `Account number: ${bNo}`, 'Send by online banking or InstaPay / PESONet'] }
  ];
}

const isId = (id) => /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/.test(id);

// GET /api/find?id=<request id> → the options found so far. The id is the buyer's private link to their own request.
export async function GET(request) {
  const id = new URL(request.url).searchParams.get('id');
  if (!id) return json({ enabled: configured() });
  if (!configured() || !isId(id)) return json({ options: [] });
  try {
    // ?payment=1 → how to pay, once the buyer has confirmed their choice
    if (new URL(request.url).searchParams.get('payment')) {
      const [row] = await db(`find_requests?id=eq.${id}&select=confirmed_at&limit=1`);
      if (!row || !row.confirmed_at) return json({ methods: [], chosen: null });
      const [chosen] = await db(`find_options?request_id=eq.${id}&chosen=eq.true&select=label,description,price&limit=1`);
      return json({ methods: paymentMethods(), chosen: chosen || null });
    }
    const rows = await db(`find_options?request_id=eq.${id}&select=label,description,price,image_url,details&order=label.asc&limit=${PER_REQUEST}`);
    // The buyer gets the picture, name and price only. The shop's link stays with staff.
    return json({ options: rows.map((r) => ({ label: r.label, title: r.description, price: r.price, details: r.details || null, image: /^https:\/\//.test(r.image_url || '') ? r.image_url : null })) });
  } catch (e) {
    console.error('find options', e.message);
    return json({ options: [] });
  }
}

export async function POST(request) {
  if (!configured()) return json({ error: 'not_configured' }, 503);
  let body;
  try { body = await request.json(); } catch (e) { return json({ error: 'bad_request' }, 400); }

  // The buyer chose one of the options shown to them: mark it so staff see it on the Admin page
  // The buyer confirms the option they chose
  if (body.confirm) {
    const id = String(body.confirm.id || '');
    if (!isId(id)) return json({ error: 'bad_request' }, 400);
    try {
      const chosen = await db(`find_options?request_id=eq.${id}&chosen=eq.true&select=id&limit=1`);
      if (!chosen.length) return json({ error: 'not_found' }, 404);
      await db(`find_requests?id=eq.${id}`, { method: 'PATCH', headers: { Prefer: 'return=minimal' }, body: JSON.stringify({ confirmed_at: new Date().toISOString() }) });
      return json({ ok: true });
    } catch (e) {
      console.error('find confirm', e.message);
      return json({ error: 'server' }, 500);
    }
  }

  // The buyer says how they paid and types the reference number from their receipt
  if (body.pay) {
    const id = String(body.pay.id || ''), method = String(body.pay.method || ''), ref = clean(body.pay.ref, 40);
    if (!isId(id) || !paymentMethods().some((m) => m.id === method) || !/^[A-Za-z0-9][A-Za-z0-9 -]{3,39}$/.test(ref)) return json({ error: 'bad_request' }, 400);
    try {
      const [row] = await db(`find_requests?id=eq.${id}&select=confirmed_at&limit=1`);
      if (!row || !row.confirmed_at) return json({ error: 'not_confirmed' }, 409);
      await db(`find_requests?id=eq.${id}`, { method: 'PATCH', headers: { Prefer: 'return=minimal' }, body: JSON.stringify({ payment_method: method, payment_ref: ref, payment_reported_at: new Date().toISOString() }) });
      return json({ ok: true });
    } catch (e) {
      console.error('find pay', e.message);
      return json({ error: 'server' }, 500);
    }
  }

  if (body.choose) {
    const id = String(body.choose.id || ''), label = String(body.choose.label || '').toUpperCase();
    if (!isId(id) || !/^[A-J]$/.test(label)) return json({ error: 'bad_request' }, 400);
    try {
      const exists = await db(`find_options?request_id=eq.${id}&label=eq.${label}&select=id&limit=1`);
      if (!exists.length) return json({ error: 'not_found' }, 404);
      await db(`find_options?request_id=eq.${id}`, { method: 'PATCH', headers: { Prefer: 'return=minimal' }, body: JSON.stringify({ chosen: false }) });
      await db(`find_options?request_id=eq.${id}&label=eq.${label}`, { method: 'PATCH', headers: { Prefer: 'return=minimal' }, body: JSON.stringify({ chosen: true }) });
      return json({ ok: true });
    } catch (e) {
      console.error('find choose', e.message);
      return json({ error: 'server' }, 500);
    }
  }

  const wants = clean(body.wants, 300);
  const mobile = String(body.mobile || '').replace(/\D/g, '').slice(-10);
  if (!wants || !/^9\d{9}$/.test(mobile)) return json({ error: 'bad_request' }, 400);

  let saved;
  try {
    // Each search costs money: 3 per mobile number and 30 in total per hour
    const since = new Date(Date.now() - 3600000).toISOString();
    const recent = await db(`find_requests?select=mobile&created_at=gt.${since}&limit=100`);
    if (recent.length >= 30 || recent.filter((r) => r.mobile === mobile).length >= 3) return json({ error: 'rate_limited' }, 429);

    [saved] = await db('find_requests', {
      method: 'POST',
      headers: { Prefer: 'return=representation' },
      body: JSON.stringify({
        wants, mobile,
        budget: clean(body.budget, 60) || null,
        needed_when: clean(body.needed_when, 60) || null,
        deliver_to: clean(body.deliver_to, 120) || null
      })
    });
  } catch (e) {
    console.error('find_requests', e.message);
    return json({ error: 'server' }, 500);
  }

  // The request is saved. If searching fails, staff can still look by hand.
  const keep = async (matches) => {
    if (!matches.length) return 0;
    await db('find_options', {
      method: 'POST',
      headers: { Prefer: 'return=minimal' },
      body: JSON.stringify(matches.map((m, i) => ({
        request_id: saved.id, label: String.fromCharCode(65 + i), description: m.title,
        price: m.price, source: m.link, image_url: m.image || null, details: m.details || null
      })))
    });
    return matches.length;
  };

  if (agentEnabled()) {
    // The agent can take a minute: answer the buyer now and let it finish in the background
    waitUntil(findOptions({ wants, budget: body.budget, when: body.needed_when, where: body.deliver_to, preferred: sites() })
      .then(keep)
      .catch((e) => console.error('find agent', e.message)));
    return json({ ok: true, found: 0, id: saved.id, pending: true });
  }

  let found = 0;
  try {
    found = await keep(await search(wants));
  } catch (e) {
    console.error('find search', e.message);
  }
  return json({ ok: true, found, id: saved.id });
}
