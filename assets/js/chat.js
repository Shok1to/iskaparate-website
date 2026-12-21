/* Chat box in the corner of every page. site.js loads this only when the server says chat is switched on.
   Messages go to /api/chat; the team answers from Messenger and replies come back here. */
(function () {
  const KEY = 'isk-chat';
  const state = (() => { try { return JSON.parse(localStorage.getItem(KEY)) || {}; } catch (e) { return {}; } })();
  state.token = state.token || null; state.last = state.last || 0; state.log = state.log || []; state.unread = state.unread || 0;
  const save = () => { try { localStorage.setItem(KEY, JSON.stringify(state)); } catch (e) { /* private mode */ } };

  const fab = document.createElement('button');
  fab.type = 'button'; fab.className = 'chat-fab'; fab.setAttribute('aria-expanded', 'false');
  fab.innerHTML = '<svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M21 12a8 8 0 01-11.6 7.1L4 20l1-4.6A8 8 0 1121 12z"/></svg><span>Chat with us</span><i class="chat-dot" hidden></i>';

  const box = document.createElement('section');
  box.className = 'chat-box'; box.hidden = true; box.setAttribute('aria-label', 'Chat with Iskaparate');
  box.innerHTML = '<header><span class="stack" style="--g:0"><b>Chat with Iskaparate</b><small>Usually replies in minutes</small></span><button type="button" class="chat-x" aria-label="Close chat">×</button></header>'
    + '<div class="chat-log" aria-live="polite"></div>'
    + '<form class="chat-form" autocomplete="off"><input maxlength="500" placeholder="Type your message" aria-label="Your message"><button type="submit">Send</button></form>';
  document.body.append(box, fab);

  const log = box.querySelector('.chat-log'), input = box.querySelector('input'), form = box.querySelector('form'), dot = fab.querySelector('.chat-dot');
  const retranslate = () => { if (window.ISK && ISK.applyLang) ISK.applyLang(); };

  function bubble(who, text) {
    const d = document.createElement('div');
    d.className = 'chat-b chat-' + who; d.textContent = text;
    if (who === 'team') { const s = document.createElement('small'); s.textContent = 'Iskaparate team'; d.prepend(s); }
    log.appendChild(d); log.scrollTop = log.scrollHeight; return d;
  }
  function render() {
    log.innerHTML = '';
    bubble('team-plain', 'Hi! How can we help you today?');
    state.log.forEach((m) => bubble(m.who, m.text));
    retranslate();
  }

  function open(on) {
    box.hidden = !on; fab.hidden = on; fab.setAttribute('aria-expanded', String(on));
    if (on) { state.unread = 0; dot.hidden = true; save(); render(); input.focus({ preventScroll: true }); poll(); }
  }
  fab.addEventListener('click', () => open(true));
  box.querySelector('.chat-x').addEventListener('click', () => open(false));
  document.addEventListener('keydown', (e) => { if (e.key === 'Escape' && !box.hidden) open(false); });

  async function poll() {
    if (!state.token || document.hidden) return;
    try {
      const res = await fetch('/api/chat?token=' + encodeURIComponent(state.token) + '&after=' + state.last);
      if (!res.ok) return;
      const data = await res.json();
      (data.messages || []).forEach((m) => {
        state.last = Math.max(state.last, m.id); state.log.push({ who: 'team', text: m.body });
        if (box.hidden) { state.unread += 1; dot.hidden = false; } else bubble('team', m.body);
      });
      if ((data.messages || []).length) save();
    } catch (e) { /* offline: try again next time */ }
  }
  setInterval(() => { if (!box.hidden || state.token) poll(); }, 6000);
  if (state.unread) dot.hidden = false;

  form.addEventListener('submit', async (e) => {
    e.preventDefault();
    const text = input.value.trim(); if (!text) return;
    input.value = '';
    state.log.push({ who: 'me', text }); bubble('me', text); save();
    try {
      const res = await fetch('/api/chat', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ token: state.token, text }) });
      if (res.status === 429) { bubble('sys', 'You’re sending messages very fast. Please wait a minute.'); retranslate(); return; }
      const data = await res.json().catch(() => ({}));
      if (!res.ok || !data.ok) throw new Error('send failed');
      if (data.token) { state.token = data.token; save(); }
      if (state.log.filter((m) => m.who === 'me').length === 1) { bubble('sys', 'Thanks! We’ll reply here soon.'); retranslate(); }
    } catch (err) { bubble('sys', 'Sorry, that didn’t send. Please check your internet and try again.'); retranslate(); }
  });

  // Lets another part of the page (the Can't Find It helper) send a message for the visitor
  window.iskChatSend = (text) => { open(true); input.value = text; form.requestSubmit(); };
})();
