/* Iskaparate.ph admin: recording orders and Iskaparate's fee.
   admin.js draws the order cards like its other lists; this file adds the form, the fee setting
   and the totals. The database works out the fee and total; the form only previews them. */
window.ISK_ADMIN_ORDERS = ({ call, el, say, signOut, reload, showEditor }) => {
  const peso = (n) => '₱' + Number(n).toLocaleString('en-PH', { maximumFractionDigits: 2 });
  const $ = (id) => document.getElementById(id);
  const SOURCES = { find: 'Can’t find it?', chat: 'Chat', other: 'Other' };
  let percent = 10;

  async function request(path, options) {
    const res = await call('/rest/v1/' + path, options);
    if (res.status === 401) { signOut('Your sign-in has ended. Please sign in again.'); throw new Error(401); }
    if (!res.ok) throw new Error(res.status);
    return res.json();
  }

  const send = async (path, method, body) => {
    const rows = await request(path, { method, headers: { Prefer: 'return=representation' }, body: JSON.stringify(body) });
    if (!rows.length) throw new Error('nothing saved');
    return rows[0];
  };

  async function prepare() {
    const rows = await request('admin_settings?select=fee_percent');
    if (rows.length) percent = Number(rows[0].fee_percent);
    $('fee-percent').value = percent;
  }

  // Money counts as earned once the buyer has paid.
  function summary(rows) {
    const sum = (statuses) => rows.filter((r) => statuses.includes(r.status)).reduce((n, r) => n + Number(r.fee), 0);
    $('fee-summary').textContent = 'Fees earned: ' + peso(sum(['paid', 'delivered'])) + ' · waiting for payment: ' + peso(sum(['agreed']));
  }

  async function saveFee(e) {
    e.preventDefault();
    const value = Number($('fee-percent').value);
    if (!$('fee-percent').reportValidity()) return;
    say('Saving…');
    try {
      await send('admin_settings?id=eq.true', 'PATCH', { fee_percent: value });
      percent = value;
      say('Fee saved: ' + value + '%. New orders use it; old orders keep theirs.');
    } catch (err) { say('Not saved. Please try again.'); }
  }

  const feeOf = (price, rate) => Math.round(price * rate + Number.EPSILON) / 100;

  function field(form, label, control) {
    const id = 'o-' + form.childElementCount;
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

  const mobileDigits = (text) => text.replace(/\D/g, '').replace(/^63/, '').replace(/^0/, '');

  // `old` is an order being edited; `start` pre-fills a new one from a buyer request.
  function openForm(old, start) {
    const r = old || start || {};
    const rate = old ? Number(old.fee_percent) : percent;
    const form = el('form', { class: 'stack adm-item' });
    form.appendChild(el('h2', {}, old ? 'Edit order #' + old.number : 'Add an order'));
    const source = field(form, 'Came from', el('select'));
    Object.entries(SOURCES).forEach(([v, t]) => source.appendChild(el('option', { value: v }, t)));
    source.value = r.source || 'chat';
    const buyer = field(form, 'Buyer’s name', input(r.buyer_name, { type: 'text', maxlength: '80' }));
    const mobile = field(form, 'Buyer’s mobile', input(r.mobile ? '0' + r.mobile : '', { type: 'tel', required: '', placeholder: '0917 123 4567' }));
    const item = field(form, 'What they’re buying', input(r.item, { type: 'text', maxlength: '300', required: '' }));
    const price = field(form, 'Item price (₱), before our fee', input(r.item_price, { type: 'number', min: '1', max: '9999999', step: '0.01', inputmode: 'decimal', required: '' }));
    const delivery = field(form, 'Delivery fee (₱)', input(r.delivery_fee == null ? 0 : r.delivery_fee, { type: 'number', min: '0', max: '999999', step: '0.01', inputmode: 'decimal', required: '' }));
    const note = field(form, 'Note', input(r.note, { type: 'text', maxlength: '500' }));

    const preview = el('p', { class: 'note note-warm', style: 'margin:0', 'aria-live': 'polite' });
    const update = () => {
      const p = Number(price.value) || 0;
      const fee = feeOf(p, rate);
      preview.textContent = 'Our fee (' + rate + '%): ' + peso(fee) + ' · Buyer pays: ' + peso(p + fee + (Number(delivery.value) || 0));
    };
    price.addEventListener('input', update);
    delivery.addEventListener('input', update);
    update();
    form.appendChild(preview);

    const buttons = el('div', { class: 'row' });
    const save = el('button', { type: 'submit', class: 'btn btn-primary' }, 'Save');
    const cancel = el('button', { type: 'button', class: 'btn btn-outline' }, 'Cancel');
    cancel.addEventListener('click', () => { say(''); showEditor(null); });
    buttons.append(save, cancel);
    form.appendChild(buttons);

    form.addEventListener('submit', async (e) => {
      e.preventDefault();
      const digits = mobileDigits(mobile.value);
      if (!/^9\d{9}$/.test(digits)) { say('Please type a mobile number like 0917 123 4567.'); mobile.focus(); return; }
      if (!item.value.trim()) { say('Please type what they’re buying.'); item.focus(); return; }
      save.disabled = true;
      say('Saving…');
      const data = {
        source: source.value, buyer_name: buyer.value.trim() || null, mobile: digits, item: item.value.trim(),
        item_price: Number(price.value), delivery_fee: Number(delivery.value), note: note.value.trim() || null
      };
      try {
        const saved = old
          ? await send('staff_orders?id=eq.' + encodeURIComponent(old.id), 'PATCH', data)
          : await send('staff_orders', 'POST', Object.assign(data, { fee_percent: rate, status: 'agreed', find_request_id: r.find_request_id || null }));
        showEditor(null);
        await reload();
        say('Saved order #' + saved.number + '. Buyer pays ' + peso(saved.total) + '.');
      } catch (err) {
        save.disabled = false;
        say('Not saved. Please check the details and try again.');
      }
    });

    say('');
    showEditor(form);
    (r.item ? mobile : buyer).focus();
  }

  $('fee-form').addEventListener('submit', saveFee);

  return { SOURCES, peso, prepare, summary, add: (start) => openForm(null, start), edit: (row) => openForm(row) };
};
