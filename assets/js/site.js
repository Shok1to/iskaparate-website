/* Iskaparate.ph — shared site script: catalogue, cart, header/footer, language. */
(function () {
  'use strict';

  const fmt = (n) => '₱' + Number(n).toLocaleString('en-US');
  const esc = (s) => String(s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));

  /* ---------- Catalogue (sample data from the prototype) ---------- */
  // deliver: 'seller' = the vendor delivers herself in her area; 'courier' = booked courier
  const shops = {
    rosa: { name: 'Kusina ni Aling Rosa', short: 'Aling Rosa', area: 'Cubao, Quezon City', deliver: 'seller', deliverNote: 'Aling Rosa delivers herself within Quezon City and nearby cities', fee: 100, url: 'shop' },
    habi: { name: 'Habi Iloilo Weaves', area: 'Iloilo City', deliver: 'courier', fee: 180 },
    nena: { name: 'Tita Nena’s Pantry', area: 'Batangas', deliver: 'courier', fee: 180 },
    cora: { name: 'Matamis ni Lola Cora', short: 'Lola Cora', area: 'Bulacan', deliver: 'seller', deliverNote: 'Lola Cora’s family delivers within Bulacan and North Metro Manila', fee: 120 },
    bicol: { name: 'Bicol Hibla Makers', area: 'Albay', deliver: 'courier', fee: 180 },
    malinis: { name: 'Malinis Aircon Services', area: 'Metro Manila', deliver: 'seller', deliverNote: 'The technician comes to your home in Metro Manila', fee: 0 },
    cebu: { name: 'Cebu Tamis Co-op', area: 'Cebu City', deliver: 'courier', fee: 180 },
    isk: { name: 'Iskaparate bundles', area: 'Packed by Iskaparate', deliver: 'courier', fee: 180 }
  };

  const products = [
    { id: 'ube', img: 'assets/img/ube.jpg', name: 'Ube halaya', cardName: 'Ube halaya, 500 g jar', shop: 'rosa', cat: 'food', type: 'mto', price: 280, tag: 'Made to order · 2 days', lead: 'ready in 2 days',
      sizes: [{ id: '250', label: '250 g', price: 150 }, { id: '500', label: '500 g', price: 280 }, { id: '1000', label: '1 kg', price: 520 }], defaultSize: '500',
      desc: 'Purple yam slow-cooked with milk and butter, stirred by hand for two hours. Sold in glass jars.',
      ingredients: 'Ube, condensed milk, evaporated milk, butter, sugar.', allergens: 'Contains milk.',
      resale: 'Approved resellers pay <strong>₱250 a jar</strong> for 12 or more.' },
    { id: 'banig', img: 'assets/img/banig.jpg', name: 'Banig placemats, set of 4', shop: 'habi', cat: 'crafts', type: 'stock', price: 650, tag: 'Ships nationwide', lead: 'ships from Iloilo City',
      desc: 'Hand-woven tikog grass placemats in natural and indigo stripes. Wipe clean with a damp cloth.' },
    { id: 'calamansi', img: 'assets/img/calamansi.jpg', name: 'Calamansi concentrate, 1 L', shop: 'nena', cat: 'food', type: 'stock', price: 220, tag: 'Ships nationwide', lead: 'ships from Batangas',
      desc: 'Pure calamansi juice concentrate, lightly sweetened. Mix 1 part to 4 parts water.', ingredients: 'Calamansi juice, cane sugar.', allergens: 'No common allergens.' },
    { id: 'pastillas', img: 'assets/img/pastillas.jpg', name: 'Pastillas de leche, box of 30', shop: 'cora', cat: 'food', type: 'mto', price: 300, tag: 'Made to order · 3 days', lead: 'ready in 3 days',
      desc: 'Soft carabao-milk pastillas wrapped in cut paper, made the way Lola Cora learned in Bulacan.', ingredients: 'Carabao milk, sugar, calamansi zest.', allergens: 'Contains milk.' },
    { id: 'adobo', img: 'assets/img/adobo.jpg', name: 'Chicken adobo party tray', shop: 'rosa', cat: 'food', type: 'mto', price: 1450, tag: 'Delivered by the seller', lead: 'serves 10 to 12 · 2 days notice', shopTag: 'Party tray', kind: 'tray',
      desc: 'Classic soy-and-vinegar chicken adobo with garlic rice on the side. Serves 10 to 12.', ingredients: 'Chicken, soy sauce, cane vinegar, garlic, bay leaf, pepper, rice.', allergens: 'Contains soy and wheat.' },
    { id: 'tote', img: 'assets/img/tote.jpg', name: 'Abaca tote bag', shop: 'bicol', cat: 'crafts', type: 'stock', price: 780, tag: 'Ships nationwide', lead: 'ships from Albay',
      desc: 'Sturdy tote woven from Bicol abaca fibre with cotton handles. Fits a laptop up to 14 inches.' },
    { id: 'aircon', img: 'assets/img/aircon.jpg', name: 'Aircon cleaning, split type', shop: 'malinis', cat: 'services', type: 'service', price: 900, priceText: 'From ₱900', tag: 'Metro Manila service', lead: 'booked by date and area',
      desc: 'Full cleaning of one split-type unit: filters, coils, blower and drain line. About 1.5 hours per unit.' },
    { id: 'mangoes', img: 'assets/img/mango.jpg', name: 'Dried mangoes, 250 g', shop: 'cebu', cat: 'food', type: 'stock', price: 190, tag: 'Wholesale available', lead: 'ships from Cebu City',
      desc: 'Sweet Cebu Carabao mangoes, sliced and sun-dried by the co-op’s members.', ingredients: 'Mango, sugar.', allergens: 'No common allergens.',
      resale: 'Approved resellers pay <strong>₱165 a pack</strong> for 24 or more, ₱150 for 96 or more.' },
    { id: 'flan', img: 'assets/img/flan.jpg', name: 'Leche flan, 2 llaneras', shop: 'rosa', cat: 'food', type: 'mto', price: 360, tag: 'Made to order', lead: 'ready in 1 day', kind: 'mto', hideHome: true,
      desc: 'Silky egg-yolk custard with dark caramel, steamed in two llaneras.', ingredients: 'Egg yolks, condensed milk, evaporated milk, sugar.', allergens: 'Contains egg and milk.' },
    { id: 'pancit', img: 'assets/img/pancit.jpg', name: 'Pancit bihon party tray', shop: 'rosa', cat: 'food', type: 'mto', price: 1100, tag: 'Party tray', lead: 'serves 10 to 12 · 2 days notice', kind: 'tray', hideHome: true,
      desc: 'Rice noodles with chicken, pork, cabbage and carrots. Serves 10 to 12.', ingredients: 'Rice noodles, chicken, pork, vegetables, soy sauce.', allergens: 'Contains soy and wheat.' },
    { id: 'ube-case', img: 'assets/img/ube-case.jpg', name: 'Ube halaya, case of 12 jars', shop: 'rosa', cat: 'wholesale', type: 'mto', price: 3000, tag: 'Wholesale', lead: 'for approved resellers', kind: 'wholesale', hideHome: true,
      desc: 'Twelve 500 g jars of ube halaya for approved resellers.', ingredients: 'Ube, condensed milk, evaporated milk, butter, sugar.', allergens: 'Contains milk.' },
    { id: 'visayas-box', img: 'assets/img/visayas-box.jpg', name: 'Visayas pasalubong box', shop: 'isk', cat: 'bundle', type: 'stock', price: 1150, tag: 'Bundle', lead: 'from 3 shops', bundle: true, hideHome: true,
      from: 'From 3 shops', items: 'Dried mangoes, banig coasters and piaya, packed together.',
      desc: 'Dried mangoes, banig coasters and piaya, packed together. Each seller is paid their share.' },
    { id: 'merienda', img: 'assets/img/merienda.jpg', name: 'Merienda for the office', shop: 'isk', cat: 'bundle', type: 'stock', price: 980, tag: 'Bundle', lead: 'from 3 shops', bundle: true, hideHome: true,
      from: 'From 3 shops', items: 'Pastillas, ube halaya and calamansi concentrate for 15 people.',
      desc: 'Pastillas, ube halaya and calamansi concentrate for 15 people. Each seller is paid their share.' }
  ];
  // Shop-page notes and kinds for Aling Rosa's items
  const ube1kg = { id: 'ube', size: '1000', name: 'Ube halaya, 1 kg tub', note: 'Ready in 2 days', price: 520, tag: 'Made to order', kind: 'mto' };

  const byId = (id) => products.find((p) => p.id === id);

  /* ---------- Cart (localStorage) ---------- */
  const CART_KEY = 'isk-cart-v2';
  const DEFAULT_CART = { items: [{ id: 'ube', size: '500', qty: 2 }, { id: 'banig', qty: 1 }], shops: {} };
  const store = {
    get(k, d) { try { const v = localStorage.getItem(k); return v ? JSON.parse(v) : d; } catch (e) { return d; } },
    set(k, v) { try { localStorage.setItem(k, JSON.stringify(v)); } catch (e) { /* private mode */ } }
  };

  const cart = {
    read() { return store.get(CART_KEY, JSON.parse(JSON.stringify(DEFAULT_CART))); },
    write(c) { store.set(CART_KEY, c); updateCartCount(); },
    lineKey(i) { return i.id + (i.size ? ':' + i.size : ''); },
    lines() {
      return this.read().items.map((i) => {
        const p = byId(i.id); if (!p) return null;
        const size = p.sizes ? (p.sizes.find((s) => s.id === i.size) || p.sizes[0]) : null;
        const unit = size ? size.price : p.price;
        return { ...i, key: this.lineKey(i), product: p, shopId: p.shop, shop: shops[p.shop], name: size ? `${p.name}, ${size.label}${p.id === 'ube' && size.id !== '1000' ? ' jar' : ''}` : p.name, unit, total: unit * i.qty };
      }).filter(Boolean);
    },
    add(id, qty, size) {
      const c = this.read();
      const key = id + (size ? ':' + size : '');
      const found = c.items.find((i) => this.lineKey(i) === key);
      if (found) found.qty = Math.min(99, found.qty + qty); else c.items.push(size ? { id, size, qty } : { id, qty });
      this.write(c);
    },
    setQty(key, qty) { const c = this.read(); c.items.forEach((i) => { if (this.lineKey(i) === key) i.qty = qty; }); this.write(c); },
    remove(key) { const c = this.read(); c.items = c.items.filter((i) => this.lineKey(i) !== key); this.write(c); },
    shopMeta(shopId) { const c = this.read(); return (c.shops && c.shops[shopId]) || {}; },
    setShopMeta(shopId, patch) { const c = this.read(); c.shops = c.shops || {}; c.shops[shopId] = { ...(c.shops[shopId] || {}), ...patch }; this.write(c); },
    count() { return this.read().items.reduce((n, i) => n + i.qty, 0); },
    clear() { this.write({ items: [], shops: {} }); },
    reset() { this.write(JSON.parse(JSON.stringify(DEFAULT_CART))); },
    groups() {
      const out = [];
      this.lines().forEach((l) => {
        let g = out.find((x) => x.shopId === l.shopId);
        if (!g) { g = { shopId: l.shopId, shop: l.shop, lines: [], meta: this.shopMeta(l.shopId) }; out.push(g); }
        g.lines.push(l);
      });
      out.forEach((g) => {
        g.confirmFirst = true; // every order is confirmed by the vendor before the buyer pays
        g.how = g.shop.deliver;
        g.subtotal = g.lines.reduce((n, l) => n + l.total, 0);
        g.shipping = g.shop.fee;
      });
      return out;
    }
  };

  /* ---------- Language ----------
     Pages are written in English. In Filipino mode every piece of text is looked up
     in assets/js/i18n-fil.js (window.ISK_FIL) and swapped, including text that
     scripts add later (cart totals, chat replies, form messages). Switching back
     restores the original English. */
  const LANG_KEY = 'isk-lang';
  const lang = () => store.get(LANG_KEY, 'en');
  const I18N_INLINE = new Set(['A', 'STRONG', 'B', 'EM', 'I', 'SPAN', 'SMALL', 'BR', 'ABBR', 'U', 'MARK']);
  const I18N_SKIP = new Set(['SCRIPT', 'STYLE', 'NOSCRIPT', 'SVG', 'svg', 'TEXTAREA', 'CODE', 'PRE']);
  const I18N_ATTRS = ['placeholder', 'aria-label', 'title'];
  const normText = (t) => t.replace(/\s+/g, ' ').trim();
  const changed = new Map(); // node -> {text} | {html} | {attrs}
  const lastSet = new WeakMap();
  let observer = null;

  function lookup(key) {
    const F = window.ISK_FIL || { exact: {}, patterns: [] };
    if (!key) return null;
    if (Object.prototype.hasOwnProperty.call(F.exact, key)) return F.exact[key];
    for (const [re, rep] of F.patterns) if (re.test(key)) return key.replace(re, rep);
    return null;
  }
  // An element whose content is text mixed with simple inline tags is translated as one unit,
  // so word order can change in Filipino.
  function isUnit(el) {
    let text = false, inl = false;
    for (const c of el.childNodes) {
      if (c.nodeType === 3) { if (c.textContent.trim()) text = true; }
      else if (c.nodeType === 1) {
        if (!I18N_INLINE.has(c.tagName) || c.id || [...c.attributes].some((x) => x.name.startsWith('data-'))) return false;
        if (c.querySelector('*:not(br):not(strong):not(b):not(em):not(span):not(a):not(small)')) return false;
        inl = true;
      } else return false;
    }
    return text && inl;
  }
  const unitKey = (el) => '<>' + normText(el.innerHTML);
  function trText(node) {
    const raw = node.textContent; const key = normText(raw);
    if (!key || !/[a-z]/i.test(key)) return;
    const t = lookup(key); if (t == null || t === key) return;
    const v = raw.match(/^\s*/)[0] + t + raw.match(/\s*$/)[0];
    if (!changed.has(node)) changed.set(node, { text: raw });
    lastSet.set(node, v); node.textContent = v;
  }
  function trAttrs(el) {
    for (const a of I18N_ATTRS) {
      const raw = el.getAttribute(a); if (!raw || !/[a-z]/i.test(raw)) continue;
      const t = lookup('@' + normText(raw)) ?? lookup(normText(raw)); if (t == null) continue;
      const rec = changed.get(el) || {}; rec.attrs = rec.attrs || {};
      if (!(a in rec.attrs)) rec.attrs[a] = raw; changed.set(el, rec); el.setAttribute(a, t);
    }
  }
  function trEl(el) {
    if (I18N_SKIP.has(el.tagName) || el.closest('[translate="no"]')) return;
    trAttrs(el);
    if (isUnit(el)) {
      const t = lookup(unitKey(el));
      if (t != null) { const rec = changed.get(el) || {}; if (!rec.html) rec.html = el.innerHTML; changed.set(el, rec); el.innerHTML = t; lastSet.set(el, el.innerHTML); return; }
    }
    for (const c of [...el.childNodes]) { if (c.nodeType === 3) trText(c); else if (c.nodeType === 1) trEl(c); }
  }
  function translatePage() {
    if (!changed.has(document)) { const t = lookup(normText(document.title)); if (t) { changed.set(document, { title: document.title }); document.title = t; } }
    trEl(document.body);
    if (observer) return;
    observer = new MutationObserver((muts) => {
      for (const m of muts) {
        if (m.type === 'characterData') { if (lastSet.get(m.target) !== m.target.textContent) { changed.delete(m.target); trText(m.target); } continue; }
        if (m.type === 'attributes') { trAttrs(m.target); continue; }
        if (lastSet.has(m.target) && lastSet.get(m.target) === m.target.innerHTML) continue;
        m.addedNodes.forEach((n) => { if (n.nodeType === 3) trText(n); else if (n.nodeType === 1 && n.isConnected) { const p = n.parentElement; if (p && isUnit(p) && lookup(unitKey(p)) != null) trEl(p); else trEl(n); } });
      }
    });
    observer.observe(document.body, { childList: true, subtree: true, characterData: true, attributes: true, attributeFilter: ['placeholder', 'aria-label', 'title'] });
  }
  function restoreEnglish() {
    if (observer) { observer.disconnect(); observer = null; }
    for (const [node, rec] of changed) {
      if (node === document) { document.title = rec.title; continue; }
      if (rec.text != null) node.textContent = rec.text;
      if (rec.html != null) node.innerHTML = rec.html;
      if (rec.attrs) for (const a in rec.attrs) node.setAttribute(a, rec.attrs[a]);
    }
    changed.clear();
  }
  function applyLang() {
    const l = lang();
    document.documentElement.lang = l === 'fil' ? 'fil' : 'en';
    document.querySelectorAll('.lang button').forEach((b) => b.setAttribute('aria-pressed', String(b.dataset.lang === l)));
    if (l === 'fil') translatePage(); else restoreEnglish();
  }
  // For checking coverage: lists text in the page that has no Filipino yet.
  function missingFil(root) {
    const out = new Set();
    (function walk(el) {
      if (I18N_SKIP.has(el.tagName) || el.closest('[translate="no"]')) return;
      for (const a of I18N_ATTRS) { const v = el.getAttribute(a); if (v && /[a-z]/i.test(v) && lookup('@' + normText(v)) == null && lookup(normText(v)) == null) out.add('@' + normText(v)); }
      if (isUnit(el) && lookup(unitKey(el)) == null) { out.add(unitKey(el)); }
      if (isUnit(el)) return;
      for (const c of el.childNodes) { if (c.nodeType === 3) { const k = normText(c.textContent); if (k && /[a-z]/i.test(k) && lookup(k) == null) out.add(k); } else if (c.nodeType === 1) walk(c); }
    })(root || document.body);
    return [...out];
  }

  /* ---------- Header / footer ---------- */

  function headerHTML(active) {
    const cur = (k) => (k === active ? ' aria-current="page"' : '');
    return `
<div class="topbar"><div class="container">
  <span class="msg">Every seller confirms your order before you pay · Pay with GCash, Maya or InstaPay</span>
  <div class="lang" role="group" aria-label="Language" translate="no">
    <button type="button" data-lang="en" aria-pressed="true">English</button>
    <button type="button" data-lang="fil" aria-pressed="false">Filipino</button>
  </div>
</div></div>
<header class="site-header"><div class="container bar">
  <a class="brand" href="/"><img src="assets/logo-iskaparate.png" alt="Iskaparate home" width="160" height="50" class="brand-logo"></a>
  <button class="menu-btn" type="button" aria-expanded="false" aria-controls="mainnav" aria-label="Menu"><svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="#1D2140" stroke-width="2" stroke-linecap="round"><path d="M4 7h16M4 12h16M4 17h16"/></svg></button>
  <form class="search" role="search" action="/#featured" method="get">
    <label for="site-search" class="sr-only">Search Iskaparate</label>
    <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="#565B73" stroke-width="2" stroke-linecap="round" aria-hidden="true"><circle cx="11" cy="11" r="7"/><path d="M20 20l-4-4"/></svg>
    <input id="site-search" name="q" type="search" placeholder="Search ube halaya, banig, aircon cleaning…">
    <button type="submit">Search</button>
  </form>
  <nav class="mainnav" id="mainnav" aria-label="Main">
    <a href="/#categories">Categories</a>
    <a href="/#wholesale">Wholesale</a>
    <a href="sell"${cur('sell')}>Become a vendor</a>
    <a href="academy" class="nav-academy"${cur('academy')}><span>Iskaparate Academy</span><span class="nav-new">Free</span></a>
    <a href="cart" class="cart-link"${cur('cart')}>
      <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="#1D2140" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M3 4h2l2.4 11.2a2 2 0 002 1.6h7.7a2 2 0 002-1.5L21 8H6.2"/><circle cx="10" cy="20" r="1.4"/><circle cx="17" cy="20" r="1.4"/></svg>
      <span>Cart</span><span class="cart-count" aria-label="items in cart">0</span>
    </a>
    <a href="find" class="btn btn-outline"${cur('find')}>Can’t find it?</a>
  </nav>
</div></header>`;
  }

  function footerHTML() {
    return `
<footer class="site-footer"><div class="container">
  <div class="grid" style="--min:200px;--g:28px">
    <div class="stack" style="--g:10px">
      <img src="assets/logo-iskaparate.png" alt="Iskaparate" width="176" height="55" class="brand-logo">
      <p class="small muted" style="line-height:1.55">An online mall for proud Filipino brands, helping nanays and micro-entrepreneurs sell online since 2020.</p>
    </div>
    <nav aria-label="Shop"><span>Shop</span>
      <a href="/?cat=food#featured">Food and pasalubong</a>
      <a href="/?cat=crafts#featured">Crafts and weaves</a>
      <a href="/?cat=services#featured">Services</a>
      <a href="/#wholesale">Wholesale</a>
    </nav>
    <nav aria-label="Sell"><span>Sell and partner</span>
      <a href="sell">Become a vendor</a>
      <a href="academy">Iskaparate Academy</a>
      <a href="info#how-shops-run">How we run vendors’ shops</a>
      <a href="info#partners">Partner organisations</a>
      <a href="find">Find any item for me</a>
    </nav>
    <nav aria-label="Help"><span>Help</span>
      <a href="info#payments">How payments are held</a>
      <a href="info#shipping">Delivery and returns</a>
      <a href="info#privacy">Privacy notice</a>
      <a href="info#terms">Terms</a>
    </nav>
  </div>
  <div class="footer-base"><span>Iskaparate is a marketplace: every item is sold by an independent seller.</span><span>© ${new Date().getFullYear()} Iskaparate · iskaparate.ph</span></div>
</div></footer>`;
  }

  function updateCartCount() { document.querySelectorAll('.cart-count').forEach((el) => { el.textContent = cart.count(); }); }

  /* ---------- Sending forms to Supabase ---------- */
  // Inserts one row into a Supabase table through its REST API.
  // Resolves { ok: true, sent: true } when saved in Supabase,
  // { ok: true, sent: false } when Supabase isn't set up yet (prototype mode),
  // { ok: false } when sending failed (no internet, server error).
  // Hide "saved only in this browser" notes once Supabase is connected
  document.addEventListener('DOMContentLoaded', () => {
    const cfg = window.ISK_SUPABASE || {};
    if (cfg.url && cfg.anonKey) document.querySelectorAll('[data-proto-note]').forEach((n) => { n.hidden = true; });
  });
  async function submitForm(table, row) {
    const cfg = window.ISK_SUPABASE || {};
    if (!cfg.url || !cfg.anonKey) return { ok: true, sent: false };
    try {
      const res = await fetch(cfg.url.replace(/\/+$/, '') + '/rest/v1/' + table, {
        method: 'POST',
        headers: Object.assign({ apikey: cfg.anonKey, 'Content-Type': 'application/json', Prefer: 'return=minimal' },
          // Older "anon" keys are JWTs and also go in Authorization; new sb_publishable_ keys must not.
          /^eyJ/.test(cfg.anonKey) ? { Authorization: 'Bearer ' + cfg.anonKey } : {}),
        body: JSON.stringify(row)
      });
      if (!res.ok) { console.error('Supabase', table, res.status, await res.text()); return { ok: false }; }
      return { ok: true, sent: true };
    } catch (e) { console.error('Supabase', table, e); return { ok: false }; }
  }

  function toast(msg) {
    let t = document.querySelector('.toast');
    if (!t) { t = document.createElement('div'); t.className = 'toast'; t.setAttribute('role', 'status'); document.body.appendChild(t); }
    t.textContent = msg; t.classList.add('show');
    clearTimeout(t._h); t._h = setTimeout(() => t.classList.remove('show'), 2600);
  }

  /* Product card markup shared by pages */
  /* Brand category groups: Pagkain (red), Gamit (blue), Serbisyo (yellow) */
  const CAT_GROUP = { food: 'pagkain', home: 'gamit', crafts: 'gamit', services: 'serbisyo', wholesale: 'pakyawan', bundle: 'pagkain' };
  const GROUP_LABEL = { pagkain: 'Pagkain', gamit: 'Gamit', serbisyo: 'Serbisyo', pakyawan: 'Pakyawan' };
  function catLabel(cat) { const g = CAT_GROUP[cat] || 'gamit'; return `<span class="cat-label cat-${g}">${GROUP_LABEL[g]}</span>`; }

  function productCard(p, opts) {
    opts = opts || {};
    const href = 'product?id=' + encodeURIComponent(p.id) + (opts.size ? '&size=' + opts.size : '');
    return `<a class="pcard" href="${href}">
  <div class="ph">${p.img ? `<img src="${p.img}" alt="${esc(opts.name || p.cardName || p.name)}" loading="lazy">` : ''}<span class="ph-tag">${esc(opts.tag || p.tag)}</span></div>
  <div class="pcard-body">
    ${catLabel(p.cat)}
    <span class="pcard-name">${esc(opts.name || p.cardName || p.name)}</span>
    <span class="small" style="color:var(--text-3)">${esc(opts.sub || shops[p.shop].name)}</span>
    <span class="price" style="margin-top:4px">${esc(opts.price || p.priceText || fmt(p.price))}</span>
  </div>
</a>`;
  }

  /* ---------- Boot ---------- */
  document.addEventListener('DOMContentLoaded', () => {
    const h = document.getElementById('site-header');
    if (h) h.outerHTML = headerHTML(document.body.dataset.page);
    const f = document.getElementById('site-footer');
    if (f) f.outerHTML = footerHTML();

    document.querySelectorAll('.lang button').forEach((b) => b.addEventListener('click', () => { store.set(LANG_KEY, b.dataset.lang); applyLang(); }));
    const mb = document.querySelector('.menu-btn');
    if (mb) mb.addEventListener('click', () => {
      const nav = document.getElementById('mainnav');
      const open = nav.classList.toggle('open');
      mb.setAttribute('aria-expanded', String(open));
    });
    const q = new URLSearchParams(location.search).get('q');
    const si = document.getElementById('site-search');
    if (si && q) si.value = q;

    const sh = document.querySelector('.site-header');
    if (sh) document.documentElement.style.setProperty('--header-h', sh.offsetHeight + 'px');

    updateCartCount();
    applyLang();
  });

  window.ISK = { submitForm, missingFil, catLabel, CAT_GROUP, fmt, esc, shops, products, byId, cart, store, toast, productCard, applyLang, ube1kg };
})();
