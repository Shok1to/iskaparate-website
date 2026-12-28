/* Iskaparate.ph admin page.
   Staff sign in with their password (Supabase Auth), or with a link sent to their email. The page then reads with the
   signed-in person's own token, so the database rules decide what they can see: only people
   listed in the `staff` table get any rows. No secret key is used here.
   Everything shown was typed by the public, so it is only ever added as text, never as HTML. */
(() => {
  const cfg = window.ISK_SUPABASE || {};
  const BASE = String(cfg.url || '').replace(/\/+$/, '');
  const IDLE_MS = 15 * 60 * 1000;
  const MAX_ROWS = 1000;
  const KEY = window.ISK_DEMO ? 'isk-admin-demo' : 'isk-admin';
  const $ = (id) => document.getElementById(id);

  const LISTS = {
    products: {
      label: 'Products',
      table: 'products',
      select: '*,product_sizes(code,label,price,is_default,sort)',
      title: (r) => r.name,
      statuses: { active: 'Showing', hidden: 'Hidden' },
      fields: []
    },
    orders: {
      label: 'Orders',
      table: 'staff_orders',
      select: '*',
      title: (r) => '#' + r.number + ' · ' + r.item,
      statuses: { agreed: 'Agreed', paid: 'Paid', delivered: 'Delivered', cancelled: 'Cancelled' },
      fields: [['Buyer', 'buyer_name'], ['Mobile', (r) => phone(r.mobile)], ['Item price', (r) => orders.peso(r.item_price)], ['Our fee', (r) => orders.peso(r.fee) + ' (' + Number(r.fee_percent) + '%)'], ['Delivery', (r) => orders.peso(r.delivery_fee)], ['Buyer pays', (r) => orders.peso(r.total)], ['Came from', (r) => orders.SOURCES[r.source]], ['Note', 'note'], ['Recorded', (r) => when(r.created_at)]]
    },
    vendors: {
      label: 'Vendor applications',
      table: 'vendor_applications',
      select: '*',
      title: (r) => r.full_name,
      statuses: { new: 'New', call_scheduled: 'Call booked', id_checked: 'ID checked', photos_done: 'Photos done', live: 'Approved (live)', rejected: 'Rejected' },
      fields: [['Mobile', (r) => phone(r.mobile)], ['City', 'city'], ['Sells', 'sells'], ['Sells on', (r) => (r.channels || []).join(', ')], ['ID type', 'id_type'], ['Partner code', 'partner_code'], ['AI data opt-in', (r) => yesNo(r.ai_data_opt_in)], ['Received', (r) => when(r.created_at)]]
    },
    requests: {
      label: 'Buyer requests',
      table: 'find_requests',
      select: '*,find_options(label,description,price,source,chosen)',
      title: (r) => r.wants,
      statuses: { new: 'New', asking_vendor: 'Asking sellers', options_sent: 'Options sent', buyer_paid: 'Buyer paid', ordered: 'Ordered', closed: 'Closed' },
      fields: [['Mobile', (r) => phone(r.mobile)], ['Budget', 'budget'], ['Needed', 'needed_when'], ['Deliver to', 'deliver_to'], ['Received', (r) => when(r.created_at)], ['Buyer confirmed', (r) => r.confirmed_at ? when(r.confirmed_at) : ''], ['Payment (check it in your account)', (r) => r.payment_method ? ({ gcash: 'GCash', maya: 'Maya', bank: 'Bank transfer' }[r.payment_method] || r.payment_method) + ' · reference ' + r.payment_ref + ' · told us ' + when(r.payment_reported_at) : '']]
    },
    payments: {
      label: 'Payments',
      table: 'checkout_payments',
      select: '*',
      title: (r) => 'Order #' + r.order_number + ' · ₱' + Number(r.total).toLocaleString('en-PH'),
      statuses: { new: 'New', received: 'Money received', not_found: 'Not found' },
      fields: [['Paid with', (r) => ({ gcash: 'GCash', maya: 'Maya', bank: 'Bank transfer' }[r.method] || r.method)], ['Reference (check it in your account)', 'reference'], ['Mobile', (r) => phone(r.mobile)], ['Items', 'items'], ['Told us', (r) => when(r.created_at)]]
    },
    academy: {
      label: 'Academy sign-ups',
      table: 'academy_signups',
      select: '*',
      title: (r) => r.first_name + ' ' + r.last_name,
      statuses: { new: 'New', contacted: 'Contacted', in_batch: 'In a class', withdrawn: 'Withdrawn' },
      fields: [['Mobile', 'mobile'], ['Email', 'email'], ['Business', 'business_name'], ['Business type', 'business_type'], ['Sells', 'sells'], ['Address', (r) => [r.address_line1, r.address_line2, r.city, r.province, r.zip].filter(Boolean).join(', ')], ['Topics', (r) => (r.topics || []).join(', ')], ['Marketing opt-in', (r) => yesNo(r.marketing_opt_in)], ['Received', (r) => when(r.created_at)]]
    }
  };

  let session = null;
  let current = 'vendors';
  // (the Products tab lives in admin-products.js)
  let rows = [];
  let email = '';
  let loadId = 0;
  let loading = null;

  // Local format, so a spreadsheet keeps it as text.
  const phone = (m) => (m ? String(m).replace(/^(\d{3})(\d{3})(\d{4})$/, '0$1 $2 $3') : '');
  const yesNo = (v) => (v ? 'Yes' : 'No');
  const when = (s) => (s ? new Date(s).toLocaleString('en-PH', { dateStyle: 'medium', timeStyle: 'short' }) : '');
  const say = (text) => { $('msg').textContent = text || ''; };

  function el(tag, attrs, text) {
    const node = document.createElement(tag);
    Object.entries(attrs || {}).forEach(([k, v]) => node.setAttribute(k, v));
    if (text != null) node.textContent = text;
    return node;
  }

  function call(path, options = {}) {
    const headers = Object.assign({ apikey: cfg.anonKey, 'Content-Type': 'application/json' }, options.headers);
    if (session) headers.Authorization = 'Bearer ' + session.token;
    return fetch(BASE + path, Object.assign({}, options, { headers, cache: 'no-store' }));
  }

  /* ---------- signing in and out ---------- */

  function show(step) {
    $('step-email').hidden = step !== 'email';
    $('step-code').hidden = step !== 'code';
    $('panel').hidden = step !== 'panel';
    $('who').hidden = step !== 'panel';
  }

  function save() { sessionStorage.setItem(KEY, JSON.stringify(session)); }

  function signOut(message) {
    if (session) call('/auth/v1/logout?scope=local', { method: 'POST' }).catch(() => {});
    session = null;
    rows = [];
    loadId++;
    sessionStorage.removeItem(KEY);
    $('list').replaceChildren();
    showEditor(null);
    $('code').value = '';
    $('password').value = '';
    $('search').value = '';
    show('email');
    say(message);
  }

  // Sends no email, so Supabase's hourly email limit doesn't apply.
  async function withPassword(e) {
    e.preventDefault();
    email = $('email').value.trim().toLowerCase();
    const password = $('password').value;
    if (!password) { say('Please type your password, or ask for a sign-in link instead.'); $('password').focus(); return; }
    const button = e.target.querySelector('[type=submit]');
    button.disabled = true;
    say('Signing in…');
    try {
      const res = await call('/auth/v1/token?grant_type=password', { method: 'POST', body: JSON.stringify({ email, password }) });
      if (res.status === 429) { say('Too many tries. Please wait a few minutes and try again.'); return; }
      if (res.status >= 500) { say('Sign-in isn’t working right now. Please try again later.'); return; }
      if (!res.ok) { say('That email and password don’t match.'); return; }
      const data = await res.json();
      $('password').value = '';
      await enter(data.access_token, data.user);
    } catch (err) {
      session = null;
      say('Could not connect. Check your internet and try again.');
    } finally {
      button.disabled = false;
    }
  }

  async function sendCode() {
    if (!$('email').reportValidity()) return;
    email = $('email').value.trim().toLowerCase();
    const button = $('send-link');
    button.disabled = true;
    say('Sending…');
    try {
      const res = await call('/auth/v1/otp?redirect_to=' + encodeURIComponent(location.origin + '/admin'), { method: 'POST', body: JSON.stringify({ email, create_user: false }) });
      if (res.status === 429) { say('No more sign-in emails can be sent for now (there’s an hourly limit). Sign in with your password instead.'); return; }
      if (res.status >= 500) { say('The sign-in email could not be sent. Please try again later.'); return; }
      // Same message for unknown emails, so nobody can find out who is staff.
      show('code');
      say('If this email is approved, a sign-in email is on its way. Check your spam folder too.');
      $('code').focus();
    } catch (err) {
      say('Could not connect. Check your internet and try again.');
    } finally {
      button.disabled = false;
    }
  }

  async function verifyCode(e) {
    e.preventDefault();
    const button = e.target.querySelector('[type=submit]');
    button.disabled = true;
    say('Signing in…');
    try {
      const res = await call('/auth/v1/verify', { method: 'POST', body: JSON.stringify({ type: 'email', email, token: $('code').value.trim() }) });
      if (!res.ok) { say('That code didn’t work. Codes work once and expire, so send a new one if needed.'); return; }
      const data = await res.json();
      await enter(data.access_token, data.user);
    } catch (err) {
      session = null;
      say('Could not connect. Check your internet and try again.');
    } finally {
      button.disabled = false;
    }
  }

  // Both ways of signing in end here: only people on the staff list get further.
  async function enter(token, user) {
    session = { token, email: user.email || email, last: Date.now() };
    const staff = await call('/rest/v1/staff?select=full_name&user_id=eq.' + encodeURIComponent(user.id));
    const found = staff.ok ? await staff.json() : [];
    if (!found.length) { signOut('This email isn’t on the staff list.'); return; }
    session.name = found[0].full_name;
    save();
    openPanel();
  }

  // The link in the email comes back with the sign-in after the # in the address.
  async function fromLink(hash) {
    // Take it out of the address bar and the history straight away.
    history.replaceState(null, '', location.pathname);
    const expired = 'That sign-in link didn’t work. Links work once and expire, so ask for a new one.';
    const token = hash.get('access_token');
    if (!token) { show('email'); say(expired); return; }
    say('Signing in…');
    try {
      session = { token };
      const res = await call('/auth/v1/user');
      if (!res.ok) { session = null; show('email'); say(expired); return; }
      await enter(token, await res.json());
    } catch (err) {
      session = null;
      show('email');
      say('Could not connect. Check your internet and try again.');
    }
  }

  function openPanel() {
    say('');
    $('who-name').textContent = session.name + ' · ' + session.email;
    show('panel');
    openList(current);
  }

  /* ---------- lists ---------- */

  function openList(name) {
    current = name;
    rows = [];
    showEditor(null);
    $('add').hidden = name !== 'products' && name !== 'orders';
    $('add').textContent = name === 'orders' ? 'Add order' : 'Add product';
    $('orders-bar').hidden = name !== 'orders';
    $('csv').hidden = name === 'products';
    $('note-status').hidden = name === 'products' || name === 'orders';
    $('note-products').hidden = name !== 'products';
    $('search').value = '';
    $('search').placeholder = name === 'products' ? 'Product, shop, category…' : 'Name, mobile, city…';
    [...$('tabs').children].forEach((b) => b.setAttribute('aria-selected', String(b.dataset.list === name)));
    const filter = $('filter');
    filter.replaceChildren(el('option', { value: '' }, 'Everything'),
      ...Object.entries(LISTS[name].statuses).map(([v, t]) => el('option', { value: v }, t)));
    loading = load();
  }

  async function load() {
    const list = LISTS[current];
    const id = ++loadId;
    say('');
    $('count').textContent = 'Loading…';
    $('list').replaceChildren();
    try {
      const res = await call('/rest/v1/' + list.table + '?select=' + encodeURIComponent(list.select) + '&order=created_at.desc&limit=' + MAX_ROWS);
      if (id !== loadId) return;
      if (res.status === 401) { signOut('Your sign-in has ended. Please sign in again.'); return; }
      if (!res.ok) throw new Error(res.status);
      const data = await res.json();
      if (current === 'products') await products.prepare();
      if (current === 'orders') await orders.prepare();
      if (id !== loadId) return;
      rows = data;
      render();
    } catch (err) {
      if (id !== loadId) return;
      $('count').textContent = '';
      say(current === 'orders' && err.message === '404'
        ? 'Orders aren’t set up in the database yet. Run the orders SQL file, then press Refresh.'
        : 'Could not load the list. Press Refresh to try again.');
    }
  }

  // Everything a person could search for in one record.
  const haystack = (list, r) => [list.title(r), ...(current === 'products' ? products.searchText(r) : []), ...list.fields.map(([, f]) => (typeof f === 'function' ? f(r) : r[f])), r.mobile,
    ...(r.find_options || []).map((o) => o.description)].filter(Boolean).join(' ').toLowerCase();

  function visible() {
    const list = LISTS[current];
    const words = $('search').value.trim().toLowerCase();
    const status = $('filter').value;
    return rows.filter((r) => (!status || r.status === status) && (!words || haystack(list, r).includes(words)));
  }

  function render() {
    const shown = visible();
    if (current === 'orders') orders.summary(rows);
    $('count').textContent = shown.length + ' of ' + rows.length + (rows.length === MAX_ROWS ? ' (newest ' + MAX_ROWS + ' only)' : '');
    $('list').replaceChildren(...(shown.length ? shown.map(current === 'products' ? products.card : card) : [el('p', {}, rows.length ? 'Nothing matches.' : 'Nothing here yet.')]));
  }

  function card(r) {
    const list = LISTS[current];
    const item = el('article', { class: 'adm-item' });
    const head = el('div', { class: 'adm-head' });
    const title = list.title(r);
    const select = el('select', { class: 'input', 'aria-label': 'Status of ' + title });
    Object.entries(list.statuses).forEach(([v, t]) => select.appendChild(el('option', { value: v }, t)));
    select.value = r.status;
    select.addEventListener('change', () => setStatus(r, select));
    head.append(el('h2', {}, title), select);

    const dl = el('dl', { class: 'adm-dl' });
    list.fields.forEach(([label, f]) => {
      const value = typeof f === 'function' ? f(r) : r[f];
      if (!value) return;
      const box = el('div');
      box.append(el('dt', {}, label), el('dd', {}, value));
      dl.appendChild(box);
    });
    item.append(head, dl);
    if (current === 'requests') {
      item.appendChild(matches(r.find_options || []));
      item.appendChild(orderFrom(r));
    }
    if (current === 'orders') {
      const edit = el('button', { type: 'button', class: 'btn btn-outline btn-sm', style: 'margin-top:14px', 'aria-label': 'Edit order ' + r.number }, 'Edit');
      edit.addEventListener('click', () => orders.edit(r));
      item.appendChild(edit);
    }
    return item;
  }

  // Starts an order with the buyer's details and, if there is one, the first priced match.
  function orderFrom(r) {
    const button = el('button', { type: 'button', class: 'btn btn-outline btn-sm', style: 'margin-top:14px', 'aria-label': 'Make an order for ' + r.wants }, 'Make an order');
    button.addEventListener('click', async () => {
      const sorted = [...(r.find_options || [])].sort((a, b) => String(a.label).localeCompare(String(b.label)));
      // The option the buyer chose comes first; otherwise the first one with a price
      const first = sorted.find((o) => o.chosen && o.price != null) || sorted.find((o) => o.price != null);
      openList('orders');
      await loading;
      if (current === 'orders') orders.add({ source: 'find', find_request_id: r.id, mobile: r.mobile, item: r.wants, item_price: first ? first.price : '' });
    });
    return button;
  }

  function matches(options) {
    if (!options.length) return el('p', { class: 'small', style: 'margin:14px 0 0' }, 'No search matches saved.');
    const ul = el('ul', { class: 'adm-matches' });
    [...options].sort((a, b) => String(a.label).localeCompare(String(b.label))).forEach((o) => {
      const li = el('li', o.chosen ? { style: 'font-weight:700' } : {}, (o.chosen ? '✔ BUYER CHOSE: ' : '') + o.label + '. ' + o.description + (o.price != null ? ' · ₱' + Number(o.price).toLocaleString('en-PH') : ' · no price'));
      if (/^https?:\/\//i.test(o.source || '')) {
        li.append(' · ', el('a', { href: o.source, target: '_blank', rel: 'noopener noreferrer' }, 'open'));
      }
      ul.appendChild(li);
    });
    return ul;
  }

  async function setStatus(r, select) {
    const list = LISTS[current];
    const status = select.value;
    select.disabled = true;
    say('Saving…');
    try {
      const res = await call('/rest/v1/' + list.table + '?id=eq.' + encodeURIComponent(r.id), {
        method: 'PATCH', headers: { Prefer: 'return=representation' }, body: JSON.stringify({ status })
      });
      if (res.status === 401) { signOut('Your sign-in has ended. Please sign in again.'); return; }
      const changed = res.ok ? await res.json() : [];
      if (!changed.length) throw new Error(res.status);
      r.status = status;
      if (current === 'orders') orders.summary(rows);
      say('Saved: ' + list.title(r) + ' is now “' + list.statuses[status] + '”.');
    } catch (err) {
      select.value = r.status;
      say('Not saved. Please try again.');
    } finally {
      select.disabled = false;
    }
  }

  /* ---------- products ---------- */

  // The add / edit form takes the place of the list while it is open.
  function showEditor(form) {
    $('editor').replaceChildren(...(form ? [form] : []));
    $('browse').hidden = !!form;
  }

  const products = window.ISK_ADMIN_PRODUCTS({ BASE, call, el, say, signOut, reload: () => load(), showEditor });

  const orders = window.ISK_ADMIN_ORDERS({ call, el, say, signOut, reload: () => load(), showEditor });

  /* ---------- CSV ---------- */

  function cell(value) {
    let text = value == null ? '' : String(value);
    // A spreadsheet would run text starting with these as a formula.
    if (/^[=+\-@\t\r]/.test(text)) text = "'" + text;
    return '"' + text.replace(/"/g, '""') + '"';
  }

  function downloadCsv() {
    const list = LISTS[current];
    const shown = visible();
    if (!shown.length) { say('Nothing to download.'); return; }
    const head = [current === 'requests' ? 'Wants' : 'Name', 'Status', ...list.fields.map(([label]) => label)];
    if (current === 'requests') head.push('Matches');
    const lines = shown.map((r) => {
      const out = [list.title(r), list.statuses[r.status] || r.status, ...list.fields.map(([, f]) => (typeof f === 'function' ? f(r) : r[f]))];
      if (current === 'requests') out.push((r.find_options || []).map((o) => o.label + '. ' + o.description + ' ' + (o.source || '')).join('\n'));
      return out;
    });
    const text = [head, ...lines].map((line) => line.map(cell).join(',')).join('\r\n');
    const link = el('a', { href: URL.createObjectURL(new Blob(['﻿' + text], { type: 'text/csv;charset=utf-8' })), download: 'iskaparate-' + current + '-' + new Date().toISOString().slice(0, 10) + '.csv' });
    link.click();
    setTimeout(() => URL.revokeObjectURL(link.href), 1000);
  }

  /* ---------- start ---------- */

  function checkIdle() {
    if (!window.ISK_DEMO && session && Date.now() - session.last > IDLE_MS) signOut('Signed out after 15 minutes without activity.');
  }

  function activity() {
    checkIdle();
    if (session && Date.now() - session.last > 5000) { session.last = Date.now(); save(); }
  }

  Object.entries(LISTS).forEach(([name, list]) => {
    const b = el('button', { type: 'button', role: 'tab', class: 'btn btn-outline btn-sm', 'data-list': name }, list.label);
    b.addEventListener('click', () => openList(name));
    $('tabs').appendChild(b);
  });
  $('email-form').addEventListener('submit', withPassword);
  $('send-link').addEventListener('click', sendCode);
  $('code-form').addEventListener('submit', verifyCode);
  $('back').addEventListener('click', () => { show('email'); say(''); });
  $('signout').addEventListener('click', () => signOut('You’re signed out.'));
  $('refresh').addEventListener('click', load);
  $('add').addEventListener('click', () => (current === 'orders' ? orders.add() : products.add()));
  $('csv').addEventListener('click', downloadCsv);
  $('search').addEventListener('input', render);
  $('filter').addEventListener('change', render);
  ['pointerdown', 'keydown', 'scroll'].forEach((type) => window.addEventListener(type, activity, { passive: true }));
  setInterval(checkIdle, 30000);

  if (!BASE || !cfg.anonKey) { say('The database isn’t connected yet.'); show('email'); return; }
  const hash = new URLSearchParams(location.hash.slice(1));
  if (hash.get('access_token') || hash.get('error')) { $('step-email').hidden = true; fromLink(hash); return; }
  try { session = JSON.parse(sessionStorage.getItem(KEY)); } catch (e) { session = null; }
  if (session && session.token) { openPanel(); checkIdle(); } else { session = null; show('email'); }
})();
