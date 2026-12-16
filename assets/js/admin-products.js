/* Iskaparate.ph admin: the Products tab (add, edit, hide).
   admin.js owns sign-in and the lists, and hands this file the helpers it needs. */
window.ISK_ADMIN_PRODUCTS = ({ BASE, call, el, say, signOut, reload, showEditor }) => {
  const BUCKET = 'product-photos';
  const KINDS = { made_to_order: 'Made to order', in_stock: 'In stock', service: 'Service' };
  const peso = (n) => '₱' + Number(n).toLocaleString('en-PH');
  let shops = [];
  let categories = [];
  const nameOf = (list, id) => (list.find((x) => x.id === id) || {}).name || id;

  async function getJson(path) {
    const res = await call('/rest/v1/' + path);
    if (res.status === 401) { signOut('Your sign-in has ended. Please sign in again.'); throw new Error(401); }
    if (!res.ok) throw new Error(res.status);
    return res.json();
  }

  async function prepare() {
    [shops, categories] = await Promise.all([
      getJson('shops?select=id,name,status&order=name'),
      getJson('categories?select=id,name&order=sort')
    ]);
  }

  const searchText = (r) => [r.name, r.description, r.tag, nameOf(shops, r.shop_id), nameOf(categories, r.category_id)];

  // Only our own pictures and https links are ever shown.
  const safeImage = (path) => (/^(assets\/|https:\/\/)/.test(path || '') || (path || '').startsWith(BASE + '/') || (window.ISK_DEMO && /^blob:/.test(path || '')) ? path : '');

  async function send(path, method, body) {
    const res = await call('/rest/v1/' + path, { method, headers: { Prefer: 'return=representation' }, body: JSON.stringify(body) });
    if (res.status === 401) { signOut('Your sign-in has ended. Please sign in again.'); throw new Error(401); }
    const rows = res.ok ? await res.json() : [];
    if (!rows.length) throw new Error(res.status);
    return rows[0];
  }

  function card(r) {
    const item = el('article', { class: 'adm-item adm-product' });
    const picture = safeImage(r.image_path);
    item.appendChild(picture ? el('img', { src: picture, alt: '' }) : el('div', { class: 'adm-nophoto' }, 'No photo'));
    const body = el('div', { class: 'adm-product-body' });
    const shop = shops.find((s) => s.id === r.shop_id);
    body.append(
      el('h2', {}, r.name),
      el('p', {}, [(r.price_is_from ? 'From ' : '') + peso(r.price), nameOf(shops, r.shop_id), nameOf(categories, r.category_id)].join(' · ')),
      el('p', { class: 'small' }, (r.status === 'hidden' ? 'Hidden' : 'Showing') + (shop && shop.status !== 'live' ? ' · shop isn’t live, so buyers can’t see it' : ''))
    );
    const actions = el('div', { class: 'row' });
    const edit = el('button', { type: 'button', class: 'btn btn-outline btn-sm', 'aria-label': 'Edit ' + r.name }, 'Edit');
    edit.addEventListener('click', () => openForm(r));
    const toggle = el('button', { type: 'button', class: 'btn btn-quiet btn-sm', 'aria-label': (r.status === 'hidden' ? 'Show ' : 'Hide ') + r.name }, r.status === 'hidden' ? 'Show' : 'Hide');
    toggle.addEventListener('click', async () => {
      toggle.disabled = true;
      const status = r.status === 'hidden' ? 'active' : 'hidden';
      try {
        await send('products?id=eq.' + encodeURIComponent(r.id), 'PATCH', { status });
        await reload();
        say(r.name + (status === 'hidden' ? ' is now hidden.' : ' is showing again.'));
      } catch (e) { toggle.disabled = false; say('Not saved. Please try again.'); }
    });
    actions.append(edit, toggle);
    body.appendChild(actions);
    item.appendChild(body);
    return item;
  }

  /* ---------- the add / edit form ---------- */

  function field(form, label, control) {
    const id = 'p-' + form.childElementCount;
    control.id = id;
    control.classList.add('input');
    const box = el('div', { class: 'field' });
    box.append(el('label', { for: id }, label), control);
    form.appendChild(box);
    return control;
  }

  function input(value, attrs) {
    const node = el('input', attrs);
    node.value = value == null ? '' : value;
    return node;
  }

  function textarea(value, max) {
    const node = el('textarea', { rows: '3', maxlength: String(max) });
    node.value = value || '';
    return node;
  }

  function choose(value, options, placeholder) {
    const node = el('select', { required: '' });
    node.appendChild(el('option', { value: '' }, placeholder));
    options.forEach(([v, t]) => node.appendChild(el('option', { value: v }, t)));
    node.value = value || '';
    return node;
  }

  const priceInput = (value) => input(value, { type: 'number', min: '1', max: '999999', step: '0.01', inputmode: 'decimal', required: '' });

  // Shrink the photo before uploading, so pages stay quick on a phone.
  async function shrink(file) {
    const image = await createImageBitmap(file, { imageOrientation: 'from-image' });
    const scale = Math.min(1, 1200 / Math.max(image.width, image.height));
    const canvas = el('canvas', { width: String(Math.round(image.width * scale)), height: String(Math.round(image.height * scale)) });
    const ctx = canvas.getContext('2d');
    ctx.fillStyle = '#fff';
    ctx.fillRect(0, 0, canvas.width, canvas.height);
    ctx.drawImage(image, 0, 0, canvas.width, canvas.height);
    return new Promise((done, fail) => canvas.toBlob((b) => (b ? done(b) : fail(new Error('photo'))), 'image/jpeg', 0.85));
  }

  async function upload(file, id) {
    const name = id + '-' + Date.now() + '.jpg';
    const res = await call('/storage/v1/object/' + BUCKET + '/' + encodeURIComponent(name), {
      method: 'POST', headers: { 'Content-Type': 'image/jpeg' }, body: await shrink(file)
    });
    if (!res.ok) throw new Error('photo');
    return BASE + '/storage/v1/object/public/' + BUCKET + '/' + encodeURIComponent(name);
  }

  const slug = (name) => (name.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '').slice(0, 30) || 'item')
    + '-' + Math.random().toString(36).slice(2, 8);

  function openForm(r) {
    const old = r || {};
    const sizes = [...(old.product_sizes || [])].sort((a, b) => a.sort - b.sort);
    const form = el('form', { class: 'stack adm-item' });
    form.appendChild(el('h2', {}, r ? 'Edit ' + r.name : 'Add a product'));
    const name = field(form, 'Name', input(old.name, { type: 'text', maxlength: '100', required: '' }));
    const price = sizes.length ? null : field(form, 'Price (₱)', priceInput(old.price));
    const sizePrices = sizes.map((s) => [s, field(form, 'Price of ' + s.label + ' (₱)', priceInput(s.price))]);
    const shop = field(form, 'Shop', choose(old.shop_id || (shops.length === 1 ? shops[0].id : ''), shops.map((s) => [s.id, s.name + (s.status === 'live' ? '' : ' (not live)')]), 'Choose a shop'));
    const category = field(form, 'Category', choose(old.category_id, categories.map((c) => [c.id, c.name]), 'Choose a category'));
    const kind = field(form, 'Type', choose(old.kind || 'made_to_order', Object.entries(KINDS), 'Choose a type'));
    const description = field(form, 'Description', textarea(old.description, 400));
    const ingredients = field(form, 'Ingredients (food only)', textarea(old.ingredients, 400));
    const allergens = field(form, 'Allergens (food only)', input(old.allergens, { type: 'text', maxlength: '200' }));
    const lead = field(form, 'Ready in (for example: ready in 2 days)', input(old.lead_text, { type: 'text', maxlength: '80' }));
    const photo = field(form, r && old.image_path ? 'New photo (leave empty to keep the current one)' : 'Photo', el('input', { type: 'file', accept: 'image/jpeg,image/png,image/webp' }));

    const homeLabel = el('label', { class: 'row', style: '--g:10px' });
    const home = el('input', { type: 'checkbox' });
    home.checked = r ? !!old.show_on_home : true;
    homeLabel.append(home, el('span', {}, 'Show on the home page'));
    form.appendChild(homeLabel);

    const buttons = el('div', { class: 'row' });
    const save = el('button', { type: 'submit', class: 'btn btn-primary' }, 'Save');
    const cancel = el('button', { type: 'button', class: 'btn btn-outline' }, 'Cancel');
    cancel.addEventListener('click', () => { say(''); showEditor(null); });
    buttons.append(save, cancel);
    form.appendChild(buttons);

    let madeId = null;
    form.addEventListener('submit', async (e) => {
      e.preventDefault();
      if (!name.value.trim()) { say('Please type a name.'); name.focus(); return; }
      save.disabled = true;
      say('Saving…');
      const main = sizes.length ? sizePrices[Math.max(0, sizes.findIndex((s) => s.is_default))][1] : price;
      const data = {
        name: name.value.trim(), price: Number(main.value), shop_id: shop.value, category_id: category.value, kind: kind.value,
        description: description.value.trim() || null, ingredients: ingredients.value.trim() || null,
        allergens: allergens.value.trim() || null, lead_text: lead.value.trim() || null, show_on_home: home.checked
      };
      const id = old.id || madeId || (madeId = slug(data.name));
      try {
        if (photo.files[0]) data.image_path = await upload(photo.files[0], id);
        if (r) await send('products?id=eq.' + encodeURIComponent(id), 'PATCH', data);
        else await send('products', 'POST', Object.assign({ id }, data));
        for (const [size, control] of sizePrices) {
          await send('product_sizes?product_id=eq.' + encodeURIComponent(id) + '&code=eq.' + encodeURIComponent(size.code), 'PATCH', { price: Number(control.value) });
        }
        showEditor(null);
        await reload();
        say('Saved: ' + data.name + '.');
      } catch (err) {
        save.disabled = false;
        say(err.message === 'photo'
          ? 'The photo could not be saved, so nothing changed. Photo storage may not be set up yet. You can save without a photo.'
          : 'Not saved. Please check the details and try again.');
      }
    });

    say('');
    showEditor(form);
    name.focus();
  }

  return { prepare, card, searchText, add: () => openForm(null) };
};
