/* Iskaparate.ph — shared site script: catalogue, cart, header/footer, language. */
(function () {
  'use strict';

  const fmt = (n) => '₱' + Number(n).toLocaleString('en-US');
  const esc = (s) => String(s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));

  /* ---------- Catalogue ----------
     Read from the database (see loadCatalogue below). This built-in copy is what shows if the
     database can't be reached or has no products yet. */
  // deliver: 'seller' = the vendor delivers herself in her area; 'courier' = booked courier
  const shops = {
    rosa: { name: 'Kusina ni Aling Rosa', short: 'Aling Rosa', area: 'Cubao, Quezon City', deliver: 'seller', deliverNote: 'Aling Rosa delivers herself within Quezon City and nearby cities', fee: 100, url: 'shop' }
  };

  const products = [
    { id: 'ube', img: 'assets/img/ube.jpg', name: 'Ube halaya', cardName: 'Ube halaya, 500 g jar', shop: 'rosa', cat: 'food', type: 'mto', price: 280, tag: 'Made to order · 2 days', lead: 'ready in 2 days',
      sizes: [{ id: '250', label: '250 g', price: 150 }, { id: '500', label: '500 g', price: 280 }, { id: '1000', label: '1 kg', price: 520 }], defaultSize: '500',
      desc: 'Purple yam slow-cooked with milk and butter, stirred by hand for two hours. Sold in glass jars.',
      ingredients: 'Ube, condensed milk, evaporated milk, butter, sugar.', allergens: 'Contains milk.',
      resale: 'Approved resellers pay <strong>₱250 a jar</strong> for 12 or more.' },
    { id: 'adobo', img: 'assets/img/adobo.jpg', name: 'Chicken adobo party tray', shop: 'rosa', cat: 'food', type: 'mto', price: 1450, tag: 'Delivered by the seller', lead: 'serves 10 to 12 · 2 days notice', shopTag: 'Party tray', kind: 'tray',
      desc: 'Classic soy-and-vinegar chicken adobo with garlic rice on the side. Serves 10 to 12.', ingredients: 'Chicken, soy sauce, cane vinegar, garlic, bay leaf, pepper, rice.', allergens: 'Contains soy and wheat.' },
    { id: 'flan', img: 'assets/img/flan.jpg', name: 'Leche flan, 2 llaneras', shop: 'rosa', cat: 'food', type: 'mto', price: 360, tag: 'Made to order', lead: 'ready in 1 day', kind: 'mto',
      desc: 'Silky egg-yolk custard with dark caramel, steamed in two llaneras.', ingredients: 'Egg yolks, condensed milk, evaporated milk, sugar.', allergens: 'Contains egg and milk.' },
    { id: 'pancit', img: 'assets/img/pancit.jpg', name: 'Pancit bihon party tray', shop: 'rosa', cat: 'food', type: 'mto', price: 1100, tag: 'Party tray', lead: 'serves 10 to 12 · 2 days notice', kind: 'tray',
      desc: 'Rice noodles with chicken, pork, cabbage and carrots. Serves 10 to 12.', ingredients: 'Rice noodles, chicken, pork, vegetables, soy sauce.', allergens: 'Contains soy and wheat.' },
    { id: 'ube-case', img: 'assets/img/ube-case.jpg', name: 'Ube halaya, case of 12 jars', shop: 'rosa', cat: 'wholesale', type: 'mto', price: 3000, tag: 'Wholesale', lead: 'for approved resellers', kind: 'wholesale', hideHome: true,
      desc: 'Twelve 500 g jars of ube halaya for approved resellers.', ingredients: 'Ube, condensed milk, evaporated milk, butter, sugar.', allergens: 'Contains milk.' }
  ];
  const byId = (id) => products.find((p) => p.id === id);

  /* ---------- Cart (localStorage) ---------- */
  const CART_KEY = 'isk-cart-v2';
  const DEFAULT_CART = { items: [{ id: 'ube', size: '500', qty: 2 }], shops: {} };
  const store = {
    get(k, d) { try { const v = localStorage.getItem(k); return v ? JSON.parse(v) : d; } catch (e) { return d; } },
    set(k, v) { try { localStorage.setItem(k, JSON.stringify(v)); } catch (e) { /* private mode */ } }
  };

  const cart = {
    read() {
      const c = store.get(CART_KEY, JSON.parse(JSON.stringify(DEFAULT_CART)));
      c.items = (c.items || []).filter((i) => byId(i.id)); // items no longer sold
      return c;
    },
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
      const t = lookup('@' + normText(raw)) ?? lookup(normText(raw)); if (t == null || t === raw) continue; // never rewrite an attribute with the same value: that re-triggers the observer forever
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
    <input id="site-search" name="q" type="search" placeholder="Search ube halaya, leche flan, adobo…">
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
      <a href="onboard">Set up your shop</a>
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
      <div class="row" style="--g:14px;margin-top:4px">
        <a href="https://www.youtube.com/@iskaparate3132" target="_blank" rel="noopener" aria-label="Iskaparate on YouTube"><svg width="28" height="28" viewBox="0 0 24 24" aria-hidden="true" fill="currentColor"><path fill-rule="evenodd" d="M5 4.5h14a4 4 0 0 1 4 4v7a4 4 0 0 1-4 4H5a4 4 0 0 1-4-4v-7a4 4 0 0 1 4-4zm5 4.3v6.4l5.6-3.2z"/></svg></a>
        <a href="https://www.facebook.com/IskaparateFB" target="_blank" rel="noopener" aria-label="Iskaparate on Facebook"><svg width="28" height="28" viewBox="0 0 24 24" aria-hidden="true" fill="currentColor"><path fill-rule="evenodd" d="M10.5 22.9A11 11 0 1 1 13.3 22.9V15h2.6l.5-3h-3.1V9.9c0-.9.4-1.6 1.7-1.6h1.5V5.7c-.3 0-1.2-.2-2.2-.2-2.3 0-3.8 1.4-3.8 3.9V12H7.9v3h2.6z"/></svg></a>
      </div>
    </nav>
  </div>
  <div class="footer-base"><span>Iskaparate is a marketplace: every item is sold by an independent seller.</span><span>© ${new Date().getFullYear()} Iskaparate · iskaparate.ph</span></div>
</div></footer>`;
  }

  // The chat box appears only when the server says chat is switched on
  function loadChat() {
    if (/\/(demo|chat-demo)(\.html)?\/?$/.test(location.pathname)) return;
    fetch('/api/chat').then((r) => (r.ok ? r.json() : null)).then((d) => {
      if (!d || !d.enabled) return;
      const s = document.createElement('script'); s.src = 'assets/js/chat.js'; document.body.appendChild(s);
    }).catch(() => { /* no server here (for example a local preview): no chat box */ });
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
  <div class="ph">${p.img ? `<img src="${esc(p.img)}" alt="${esc(opts.name || p.cardName || p.name)}" loading="lazy">` : ''}<span class="ph-tag">${esc(opts.tag || p.tag)}</span></div>
  <div class="pcard-body">
    ${catLabel(p.cat)}
    <span class="pcard-name">${esc(opts.name || p.cardName || p.name)}</span>
    <span class="small" style="color:var(--text-3)">${esc(opts.sub || shops[p.shop].name)}</span>
    <span class="price" style="margin-top:4px">${esc(opts.price || p.priceText || fmt(p.price))}</span>
  </div>
</a>`;
  }

  /* ---------- Products from the database ---------- */
  // Staff manage products on /admin. The database only returns ones that are showing, in a live shop.
  const DEFAULT_TAG = { made_to_order: 'Made to order', in_stock: 'In stock', service: 'Service' };
  // These end up inside the page's HTML, so anything unexpected is dropped.
  const SAFE_ID = /^[\w.-]+$/;
  const SAFE_IMAGE = /^(assets\/img\/[\w.-]+|https:\/\/[^\s"'<>]+)$/;

  // Photos uploaded from the Admin page live in our own database's storage.
  const ownPhoto = (path) => path.startsWith(String((window.ISK_SUPABASE || {}).url).replace(/\/+$/, '') + '/storage/') && !/[\s"'<>]/.test(path);

  function fromRow(r, built) {
    const sizes = (r.product_sizes || []).filter((s) => SAFE_ID.test(s.code)).sort((a, b) => a.sort - b.sort)
      .map((s) => ({ id: s.code, label: s.label, price: Number(s.price), main: s.is_default }));
    const tag = r.tag || DEFAULT_TAG[r.kind] || '';
    return {
      id: r.id, img: SAFE_IMAGE.test(r.image_path || '') || ownPhoto(r.image_path || '') ? r.image_path : '', name: r.name, cardName: r.card_name || undefined,
      shop: r.shop_id, cat: SAFE_ID.test(r.category_id) ? r.category_id : 'home', type: r.kind === 'made_to_order' ? 'mto' : r.kind,
      price: Number(r.price), priceText: r.price_is_from ? 'From ' + fmt(r.price) : undefined,
      tag, lead: r.lead_text || '', desc: r.description || '', ingredients: r.ingredients || '', allergens: r.allergens || '',
      sizes: sizes.length ? sizes : undefined, defaultSize: sizes.length ? (sizes.find((s) => s.main) || sizes[0]).id : undefined,
      bundle: !!r.is_bundle, hideHome: !r.show_on_home,
      kind: r.category_id === 'wholesale' ? 'wholesale' : (built && built.kind) || (/tray/i.test(tag) ? 'tray' : 'mto'),
      shopTag: built && built.shopTag, resale: built && built.resale
    };
  }

  function useCatalogue(rows, shopRows) {
    if (!rows.length) return;
    shopRows.filter((s) => SAFE_ID.test(s.id)).forEach((s) => {
      shops[s.id] = { name: s.name, short: s.short_name || undefined, area: s.area, deliver: s.delivery_mode, deliverNote: s.delivery_note || '', fee: Number(s.delivery_fee), url: s.id === 'rosa' ? 'shop' : undefined };
    });
    const builtIn = products.map((p) => p.id);
    const place = (id) => (builtIn.indexOf(id) + 1) || builtIn.length + 1; // known items keep their order, new ones follow
    const next = rows.filter((r) => SAFE_ID.test(r.id) && shops[r.shop_id])
      .sort((a, b) => place(a.id) - place(b.id))
      .map((r) => fromRow(r, byId(r.id)));
    products.splice(0, products.length, ...next);
  }

  function loadCatalogue() {
    const cfg = window.ISK_SUPABASE || {};
    if (!cfg.url || !cfg.anonKey) return Promise.resolve();
    const stop = new AbortController();
    const timer = setTimeout(() => stop.abort(), 4000);
    const get = (path) => fetch(cfg.url.replace(/\/+$/, '') + '/rest/v1/' + path, {
      headers: Object.assign({ apikey: cfg.anonKey }, /^eyJ/.test(cfg.anonKey) ? { Authorization: 'Bearer ' + cfg.anonKey } : {}),
      signal: stop.signal, cache: 'no-store'
    }).then((r) => { if (!r.ok) throw new Error(r.status); return r.json(); });
    return Promise.all([get('products?select=*,product_sizes(code,label,price,is_default,sort)&order=created_at'), get('shops?select=*')])
      .then(([rows, shopRows]) => useCatalogue(rows, shopRows))
      .catch((e) => console.warn('Showing the built-in product list', e))
      .finally(() => clearTimeout(timer));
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
    loadChat();
  });

  // Pages that show products wait for this before drawing them.
  const ready = loadCatalogue().then(updateCartCount);

  window.ISK = { ready, submitForm, missingFil, catLabel, CAT_GROUP, fmt, esc, shops, products, byId, cart, store, toast, productCard, applyLang };
})();
