/* e-Parcel — app UI. Works in two modes:
   • server mode  — when opened from `node server.js` (data shared by all devices)
   • local mode   — when opened as static files (data kept in this browser) */
'use strict';
const $app = document.getElementById('app');
const $sheet = document.getElementById('sheet-root');
const $toast = document.getElementById('toast');
const DBK = 'eparcel.db.v1', SK = 'eparcel.session.v1', PK = 'eparcel.prefs.v1';

// ---------------------------------------------------------------- utils
const esc = (s) => String(s == null ? '' : s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const money = (v) => 'RM' + Number(v || 0).toFixed(2);
const initials = (s) => (s || '?').split(/\s+/).filter(Boolean).map((w) => w[0]).slice(0, 2).join('').toUpperCase();
const first = (s) => (s || '').split(/\s+/)[0];
const fmtDate = (d, o = { day: 'numeric', month: 'short', year: 'numeric' }) => new Date(d).toLocaleDateString(I18N.locale(), o);
const fmtTime = (d) => new Date(d).toLocaleTimeString(I18N.locale(), { hour: 'numeric', minute: '2-digit' });
const isoDay = (d) => { const x = new Date(d); x.setMinutes(x.getMinutes() - x.getTimezoneOffset()); return x.toISOString().slice(0, 10); };
function ago(d) {
  const s = (Date.now() - new Date(d)) / 1000;
  if (s < 60) return 'baru sahaja'; if (s < 3600) return Math.floor(s / 60) + ' min lalu'; if (s < 86400) return Math.floor(s / 3600) + ' jam lalu';
  return fmtDate(d);
}
function dayLabel(iso) {
  const t = isoDay(new Date()), tm = isoDay(new Date(Date.now() + 864e5));
  if (iso === t) return 'Hari ini'; if (iso === tm) return 'Esok';
  return new Date(iso + 'T00:00').toLocaleDateString(I18N.locale(), { weekday: 'long', day: 'numeric', month: 'short' });
}
let toastTimer;
function toast(msg, ok = true) {
  $toast.innerHTML = (ok ? I('check', 'sm') : I('alert', 'sm')) + `<span>${esc(msg)}</span>`;
  $toast.classList.add('show'); clearTimeout(toastTimer); toastTimer = setTimeout(() => $toast.classList.remove('show'), 3200);
}
const prefs = Object.assign({ theme: 'light', push: false }, (() => { try { return JSON.parse(localStorage.getItem(PK)) || {}; } catch { return {}; } })());
const savePrefs = () => { try { localStorage.setItem(PK, JSON.stringify(prefs)); } catch {} };
document.documentElement.dataset.theme = prefs.theme;
function deviceName() {
  const u = navigator.userAgent;
  if (/iPhone/.test(u)) return 'iPhone'; if (/iPad/.test(u)) return 'iPad'; if (/Android/.test(u)) return /Mobile/.test(u) ? 'Telefon Android' : 'Tablet Android';
  if (/Mac OS X/.test(u)) return 'Mac'; if (/Windows/.test(u)) return 'PC Windows'; if (/CrOS/.test(u)) return 'Chromebook'; if (/Linux/.test(u)) return 'Komputer Linux';
  return 'Peranti ini';
}

// ---------------------------------------------------------------- icons
const ICONS = {
  home: '<path d="M3 10.5 12 3l9 7.5"/><path d="M5 9.5V21h14V9.5"/><path d="M9.5 21v-6h5v6"/>',
  box: '<path d="M21 8 12 3 3 8v8l9 5 9-5z"/><path d="m3 8 9 5 9-5M12 13v8"/>',
  scan: '<path d="M3 7V5a2 2 0 0 1 2-2h2M17 3h2a2 2 0 0 1 2 2v2M21 17v2a2 2 0 0 1-2 2h-2M7 21H5a2 2 0 0 1-2-2v-2"/><path d="M7 8v8M10 8v8M13 8v8M17 8v8"/>',
  check: '<path d="m5 12.5 4.5 4.5L19 7.5"/>',
  checkc: '<circle cx="12" cy="12" r="9"/><path d="m8 12.3 2.8 2.7L16 9.6"/>',
  cal: '<rect x="3" y="4.5" width="18" height="16.5" rx="2.5"/><path d="M3 9.5h18M8 2.5v4M16 2.5v4"/>',
  user: '<circle cx="12" cy="8" r="4"/><path d="M4 21a8 8 0 0 1 16 0"/>',
  users: '<circle cx="9" cy="8" r="3.5"/><path d="M2.5 20a6.5 6.5 0 0 1 13 0M16 4.6a3.5 3.5 0 0 1 0 6.8M18.5 20a6.5 6.5 0 0 0-2.6-5.2"/>',
  bell: '<path d="M6 16V11a6 6 0 1 1 12 0v5l2 2H4z"/><path d="M10 21h4"/>',
  search: '<circle cx="11" cy="11" r="7"/><path d="m20 20-4-4"/>',
  camera: '<path d="M4 8h3l2-3h6l2 3h3v11H4z"/><circle cx="12" cy="13" r="3.5"/>',
  wallet: '<rect x="3" y="6" width="18" height="14" rx="2.5"/><path d="M3 10h18M16 15h2"/>',
  truck: '<path d="M2 6h12v10H2zM14 9h4l4 4v3h-8"/><circle cx="6.5" cy="17.5" r="2"/><circle cx="17.5" cy="17.5" r="2"/>',
  help: '<circle cx="12" cy="12" r="9"/><path d="M9.5 9.5a2.5 2.5 0 1 1 3.5 2.3c-.6.3-1 .9-1 1.6v.6M12 17h.01"/>',
  logout: '<path d="M15 4h3a2 2 0 0 1 2 2v12a2 2 0 0 1-2 2h-3M10 16l-4-4 4-4M6 12h10"/>',
  right: '<path d="m9 5 7 7-7 7"/>', left: '<path d="m15 5-7 7 7 7"/>',
  x: '<path d="M6 6l12 12M18 6 6 18"/>',
  clock: '<circle cx="12" cy="12" r="9"/><path d="M12 7v5l3 2"/>',
  pin: '<path d="M12 21s7-6.2 7-11.5a7 7 0 1 0-14 0C5 14.8 12 21 12 21z"/><circle cx="12" cy="9.5" r="2.5"/>',
  chart: '<path d="M4 20V10M10 20V4M16 20v-7M22 20H2"/>',
  list: '<path d="M8 6h13M8 12h13M8 18h13M3.5 6h.01M3.5 12h.01M3.5 18h.01"/>',
  moon: '<path d="M20 14.5A8 8 0 0 1 9.5 4a8 8 0 1 0 10.5 10.5z"/>',
  sun: '<circle cx="12" cy="12" r="4"/><path d="M12 2v2M12 20v2M4.9 4.9l1.4 1.4M17.7 17.7l1.4 1.4M2 12h2M20 12h2M4.9 19.1l1.4-1.4M17.7 6.3l1.4-1.4"/>',
  plus: '<path d="M12 5v14M5 12h14"/>',
  download: '<path d="M12 4v11M7 10l5 5 5-5M4 20h16"/>',
  print: '<path d="M7 9V3h10v6M7 17H4v-6a2 2 0 0 1 2-2h12a2 2 0 0 1 2 2v6h-3"/><path d="M7 14h10v7H7z"/>',
  key: '<circle cx="8" cy="15" r="4"/><path d="m11 12 9-9M17 6l3 3M14.5 8.5l2 2"/>',
  finger: '<path d="M12 11v3a8 8 0 0 1-1 4M8.5 7.6A5 5 0 0 1 17 11v1.5M7 11a5 5 0 0 1 .4-2M17 16.5a14 14 0 0 1-.6 3M5 16a11 11 0 0 0 1-5 6 6 0 0 1 1-3.4M14.5 11.5v1a12 12 0 0 1-1.6 6.5M9.5 11v1.5a9.6 9.6 0 0 1-1.5 5"/>',
  phone: '<rect x="6" y="2.5" width="12" height="19" rx="2.5"/><path d="M11 18.5h2"/>',
  trash: '<path d="M4 7h16M9 7V4h6v3M6 7l1 13h10l1-13"/>',
  alert: '<circle cx="12" cy="12" r="9"/><path d="M12 7.5v5M12 16h.01"/>',
  shield: '<path d="M12 3 4.5 6v5.5c0 4.6 3.2 8.1 7.5 9.5 4.3-1.4 7.5-4.9 7.5-9.5V6z"/><path d="m9 12 2 2 4-4"/>',
  flash: '<path d="M13 2 4 14h7l-1 8 9-12h-7z"/>',
  image: '<rect x="3" y="4" width="18" height="16" rx="2.5"/><circle cx="9" cy="10" r="2"/><path d="m21 16-5-5-9 9"/>',
  keyboard: '<rect x="2.5" y="6" width="19" height="12" rx="2"/><path d="M6 10h.01M10 10h.01M14 10h.01M18 10h.01M7 14h10"/>',
  edit: '<path d="M4 20h4L19 9l-4-4L4 16z"/><path d="m14 6 4 4"/>',
  copy: '<rect x="8" y="8" width="12" height="12" rx="2"/><path d="M16 8V5a1 1 0 0 0-1-1H5a1 1 0 0 0-1 1v10a1 1 0 0 0 1 1h3"/>',
  refresh: '<path d="M20 11a8 8 0 1 0-2.3 5.7M20 4v7h-7"/>'
};
const I = (n, cls = '') => `<svg class="ico ${cls}" viewBox="0 0 24 24" aria-hidden="true">${ICONS[n] || ''}</svg>`;

// ---------------------------------------------------------------- data store
const webcrypto = window.crypto.subtle;
const localAdapter = {
  sha256: async (b) => new Uint8Array(await webcrypto.digest('SHA-256', b)),
  verify: async (jwk, alg, sig, data) => {
    if (alg === -7) {
      const k = await webcrypto.importKey('jwk', jwk, { name: 'ECDSA', namedCurve: 'P-256' }, false, ['verify']);
      return webcrypto.verify({ name: 'ECDSA', hash: 'SHA-256' }, k, EP.derToRaw(sig), data);
    }
    const k = await webcrypto.importKey('jwk', jwk, { name: 'RSASSA-PKCS1-v1_5', hash: 'SHA-256' }, false, ['verify']);
    return webcrypto.verify('RSASSA-PKCS1-v1_5', k, sig, data);
  }
};
async function pbkdf2(pw, saltHex) {
  const key = await webcrypto.importKey('raw', new TextEncoder().encode(String(pw)), 'PBKDF2', false, ['deriveBits']);
  const salt = Uint8Array.from(saltHex.match(/../g).map((h) => parseInt(h, 16)));
  return EP.hex(new Uint8Array(await webcrypto.deriveBits({ name: 'PBKDF2', hash: 'SHA-256', salt, iterations: 150000 }, key, 256)));
}
async function api(method, url, data) {
  const r = await fetch(url, { method, credentials: 'same-origin', headers: data ? { 'Content-Type': 'application/json' } : {}, body: data ? JSON.stringify(data) : undefined });
  const j = await r.json().catch(() => ({}));
  if (!r.ok) { const e = new Error(j.error || 'Tidak dapat menghubungi pelayan.'); e.userFacing = true; throw e; }
  return j;
}
// WebAuthn JSON <-> binary
const toCreate = (o) => ({ ...o, challenge: EP.b64u.dec(o.challenge), user: { ...o.user, id: EP.b64u.dec(o.user.id) }, excludeCredentials: (o.excludeCredentials || []).map((c) => ({ ...c, id: EP.b64u.dec(c.id) })) });
const toGet = (o) => ({ ...o, challenge: EP.b64u.dec(o.challenge), allowCredentials: (o.allowCredentials || []).map((c) => ({ ...c, id: EP.b64u.dec(c.id) })) });
function credJSON(c) {
  const r = c.response, e = (b) => (b ? EP.b64u.enc(new Uint8Array(b)) : null);
  return { id: c.id, rawId: e(c.rawId), type: c.type, response: { clientDataJSON: e(r.clientDataJSON), attestationObject: e(r.attestationObject), authenticatorData: e(r.authenticatorData), signature: e(r.signature), userHandle: e(r.userHandle) } };
}
const passkeySupported = () => !!(window.PublicKeyCredential && window.isSecureContext && location.protocol !== 'file:');

const Store = {
  mode: 'local', ai: null, v: { me: null },
  async init() {
    if (location.protocol.startsWith('http')) {
      try { const r = await fetch('api/health', { cache: 'no-store' }); if (r.ok) { const h = await r.json(); if (h.mode === 'server') { this.mode = 'server'; this.ai = h.ai || null; } } } catch {}
    }
    await this.refresh(); this.listen();
  },
  load() { try { const d = JSON.parse(localStorage.getItem(DBK)); return d && d.users ? d : EP.emptyDb(); } catch { return EP.emptyDb(); } },
  persist(db) {
    try { localStorage.setItem(DBK, JSON.stringify(db)); }
    catch { const e = new Error('Storan browser penuh. Padam gambar lama atau guna mod pelayan.'); e.userFacing = true; throw e; }
  },
  meIn(db) { const id = localStorage.getItem(SK); return db.users.find((u) => u.id === id) || null; },
  async refresh() {
    if (this.mode === 'server') this.v = await api('GET', 'api/state');
    else { const db = this.load(); this.v = EP.view(db, this.meIn(db)); }
    Notifier.check(this.v);
  },
  async act(action, payload = {}) {
    if (this.mode === 'server') { const r = await api('POST', 'api/action', { action, payload }); this.v = r.view; Notifier.check(this.v); return r.result; }
    const db = this.load(); const me = this.meIn(db);
    const res = EP.actions[action](db, me, payload); this.persist(db); await this.refresh(); return res;
  },
  async signup(p) {
    if (String(p.password || '').length < 6) EP.fail('Kata laluan sekurang-kurangnya 6 aksara.');
    if (this.mode === 'server') { this.v = await api('POST', 'api/signup', p); return; }
    const db = this.load(); const salt = EP.hex(EP.rand(16));
    const { password, ...rest } = p;
    const u = EP.createUser(db, { ...rest, salt, hash: await pbkdf2(password, salt) });
    this.persist(db); localStorage.setItem(SK, u.id); await this.refresh();
  },
  async googleLogin(credential, role) {
    if (this.mode !== 'server') EP.fail('Log masuk Google perlukan pelayan e-Parcel. Jalankan `node server.js` dahulu.');
    const result = await api('POST', 'api/google/login', { credential, role });
    if (result.newAccount) return result;
    this.v = result; Notifier.prime(this.v); return result;
  },
  async googleSignup(credential, profile, role) {
    if (this.mode !== 'server') EP.fail('Pendaftaran Google perlukan pelayan e-Parcel. Jalankan `node server.js` dahulu.');
    this.v = await api('POST', 'api/google/signup', { credential, profile, role });
    Notifier.prime(this.v); return this.v;
  },
  async login(id, pw) {
    if (this.mode === 'server') { this.v = await api('POST', 'api/login', { id, password: pw }); Notifier.prime(this.v); return; }
    const db = this.load(); const u = EP.findByLogin(db, id);
    if (!u || (await pbkdf2(pw || '', u.salt)) !== u.hash) EP.fail('Email/no. matrik atau kata laluan salah.');
    localStorage.setItem(SK, u.id); await this.refresh(); Notifier.prime(this.v);
  },
  async logout() {
    if (this.mode === 'server') await api('POST', 'api/logout', {}); else localStorage.removeItem(SK);
    this.v = { me: null }; await this.refresh();
  },
  async addPasskey(name) {
    if (!passkeySupported()) EP.fail('Passkey perlukan sambungan HTTPS dan browser yang menyokong passkey.');
    if (this.mode === 'server') {
      const o = await api('POST', 'api/passkey/register/options', {});
      const c = await navigator.credentials.create({ publicKey: toCreate(o.publicKey) });
      this.v = await api('POST', 'api/passkey/register/verify', { challengeId: o.challengeId, credential: credJSON(c), name });
      return;
    }
    const db = this.load(); const me = this.meIn(db);
    const challenge = EP.b64u.enc(EP.rand(32)), rpId = location.hostname;
    const c = await navigator.credentials.create({ publicKey: toCreate(EP.passkeyCreateOptions(me, challenge, rpId)) });
    const key = await EP.verifyRegistration(credJSON(c), { challenge, origins: [location.origin], rpId }, localAdapter);
    key.name = name; me.passkeys = me.passkeys || []; me.passkeys.push(key); db.rev++;
    this.persist(db); await this.refresh();
  },
  async passkeyLogin() {
    if (this.mode === 'server') {
      const o = await api('POST', 'api/passkey/login/options', {});
      const c = await navigator.credentials.get({ publicKey: toGet(o.publicKey) });
      this.v = await api('POST', 'api/passkey/login/verify', { challengeId: o.challengeId, credential: credJSON(c) }); Notifier.prime(this.v); return;
    }
    const challenge = EP.b64u.enc(EP.rand(32)), rpId = location.hostname;
    const c = await navigator.credentials.get({ publicKey: toGet(EP.passkeyGetOptions(challenge, rpId)) });
    const db = this.load(); const cred = credJSON(c);
    const { user, stored } = EP.userByCredential(db, cred);
    await EP.verifyAssertion(cred, stored, { challenge, origins: [location.origin], rpId }, localAdapter);
    this.persist(db); localStorage.setItem(SK, user.id); await this.refresh(); Notifier.prime(this.v);
  },
  listen() {
    if (this.mode === 'server') {
      try {
        const es = new EventSource('api/events');
        es.onmessage = async (e) => { if (this.v.me && Number(e.data) !== this.v.rev) { await this.refresh().catch(() => {}); render(); } };
      } catch {}
      document.addEventListener('visibilitychange', async () => { if (!document.hidden) { await this.refresh().catch(() => {}); render(); } });
    } else {
      window.addEventListener('storage', async (e) => { if (e.key === DBK || e.key === SK) { await this.refresh(); render(); } });
    }
  }
};

// browser notifications for new in-app notifications
const Notifier = {
  seen: new Set(), primed: false,
  prime(v) { (v.notifications || []).forEach((n) => this.seen.add(n.id)); this.primed = true; },
  check(v) {
    if (!v || !v.me) return;
    if (!this.primed) return this.prime(v);
    (v.notifications || []).forEach((n) => {
      if (this.seen.has(n.id)) return; this.seen.add(n.id);
      if (prefs.push && 'Notification' in window && Notification.permission === 'granted') { try { new Notification(I18N.tr(n.title), { body: I18N.tr(n.body), tag: n.id }); } catch {} }
    });
  }
};

// ---------------------------------------------------------------- UI state
const ui = { authView: 'login', authRole: 'student', signupRole: null, googleCredential: '', googleIdentity: null, college: '', parcelTab: 'active', search: '', reg: null, counter: { q: '', sel: new Set(), method: 'Tunai', ref: '' }, period: 'today', busy: false };
const freshReg = () => ({ photo: null, result: null, reading: false, step: '', size: 'kecil', courier: (Store.v.me && Store.v.me.company) || '', done: null });
const route = () => (location.hash.replace(/^#\/?/, '') || 'home').split('/');
const go = (r) => { if (location.hash !== '#/' + r) location.hash = '#/' + r; else render(); };
window.addEventListener('hashchange', () => { closeSheet(); render(); window.scrollTo(0, 0); });

const NAV = {
  student: [['home', 'Utama', 'home'], ['parcels', 'Parcel saya', 'box'], ['help', 'Bantuan', 'help'], ['profile', 'Profil', 'user']],
  courier: [['home', 'Utama', 'home'], ['register', 'Daftar parcel', 'camera'], ['history', 'Rekod', 'list'], ['help', 'Bantuan', 'help'], ['profile', 'Profil', 'user']],
  admin: [['home', 'Utama', 'home'], ['verify', 'Semak parcel', 'checkc'], ['unknown', 'Tak dikenali', 'alert'], ['counter', 'Kaunter', 'wallet'], ['schedule', 'Jadual ambil', 'cal'], ['parcels', 'Semua parcel', 'box'], ['reports', 'Laporan', 'chart'], ['help', 'Bantuan', 'help'], ['profile', 'Profil', 'user']]
};
const TABS = {
  student: [['home', 'Utama', 'home'], ['parcels', 'Parcel', 'box'], ['help', 'Bantuan', 'help'], ['profile', 'Profil', 'user']],
  courier: [['home', 'Utama', 'home'], ['register', 'Daftar', 'camera', true], ['history', 'Rekod', 'list']],
  admin: [['home', 'Utama', 'home'], ['verify', 'Semak', 'checkc'], ['counter', 'Kaunter', 'wallet'], ['reports', 'Laporan', 'chart'], ['profile', 'Lagi', 'user']]
};
const ROLE_NAME = { student: 'Pelajar', courier: 'Courier', admin: 'Staf MPK' };

// ---------------------------------------------------------------- render root
function render() {
  const v = Store.v;
  if (!v.me) return renderAuth();
  const me = v.me, [page] = route();
  const allowed = NAV[me.role].map((n) => n[0]).concat(['notifications']);
  if (!allowed.includes(page)) return go('home');
  const unread = (v.notifications || []).filter((n) => !n.read).length;
  const pending = me.role === 'admin' ? v.parcels.filter((p) => p.status === 'arrived').length : 0;
  const unknownN = me.role === 'admin' ? v.parcels.filter((p) => p.status === 'unknown').length : 0;
  const title = (NAV[me.role].find((n) => n[0] === page) || [0, 'Notifikasi'])[1];
  $app.innerHTML = `<div class="shell">
    <aside class="side">
      <div class="brand"><div class="brand-mark">${I('box')}</div><div><div class="brand-name">e-Parcel</div><div class="brand-sub muted">Kolej UPM</div></div></div>
      <nav class="nav">${NAV[me.role].map(([k, l, ic]) => `<button class="nav-btn ${page === k ? 'on' : ''}" data-go="${k}">${I(ic)}<span>${l}</span>${k === 'verify' && pending ? `<b class="badge">${pending}</b>` : ''}${k === 'unknown' && unknownN ? `<b class="badge" style="background:var(--amber)">${unknownN}</b>` : ''}</button>`).join('')}</nav>
      <button class="side-user" data-go="profile">${avatar(me)}<div><b>${esc(me.name)}</b><small>${ROLE_NAME[me.role]}${me.role === 'courier' ? ' · ' + esc(me.company) : ''}</small></div></button>
    </aside>
    <section class="main">
      <header class="top">
        <div class="mobile-brand brand"><div class="brand-mark">${I('box', 'sm')}</div><div class="brand-name">e-Parcel</div></div>
        <div class="top-title">${esc(title)}</div>
        <div class="top-actions">
          <button class="icon-btn lang-btn" data-act="set-lang" data-l="${I18N.lang === 'en' ? 'ms' : 'en'}" aria-label="Tukar bahasa" data-notr>${I18N.lang === 'en' ? 'BM' : 'EN'}</button>
          <button class="icon-btn" data-act="theme" aria-label="Tukar tema">${I(prefs.theme === 'dark' ? 'sun' : 'moon')}</button>
          <button class="icon-btn" data-act="notifs" aria-label="Notifikasi (${unread} baharu)">${I('bell')}${unread ? `<span class="dot">${unread > 9 ? '9+' : unread}</span>` : ''}</button>
        </div>
      </header>
      <div class="content" id="page">${renderPage(page, me, v)}</div>
    </section>
    <nav class="tabbar">${TABS[me.role].map(([k, l, ic, fab]) => fab
      ? `<button data-go="${k}" class="${page === k ? 'on' : ''}"><span class="fab">${I(ic)}</span>${l}</button>`
      : `<button data-go="${k}" class="${page === k ? 'on' : ''}">${I(ic)}<span>${l}</span>${k === 'verify' && pending ? `<b class="badge">${pending}</b>` : ''}</button>`).join('')}</nav>
  </div>`;
  afterRender(page);
}
function renderPage(page, me, v) {
  const r = me.role;
  if (page === 'profile') return profilePage(me);
  if (page === 'help') return helpPage(r);
  if (r === 'student') return page === 'parcels' ? studentParcels(v) : studentHome(me, v);
  if (r === 'courier') return page === 'register' ? courierRegister(me, v) : page === 'history' ? courierHistory(v) : courierHome(me, v);
  return ({ unknown: adminUnknown, verify: adminVerify, counter: adminCounter, schedule: adminSchedule, parcels: adminParcels, reports: adminReports }[page] || adminHome)(me, v);
}
const avatar = (u, cls = '') => `<div class="avatar ${cls}">${u.photo ? `<img src="${esc(u.photo)}" alt="">` : esc(initials(u.name))}</div>`;
const trk = (p) => p.tracking || 'Tracking tak terbaca';
const pill = (p) => `<span class="pill ${p.status}">${EP.STATUS[p.status].label}</span>`;
const sizeIcon = (k) => ({ kecil: '✉️', sederhana: '📦', besar: '🧳' }[k] || '📦');
const greet = () => { const h = new Date().getHours(); return h < 12 ? 'Selamat pagi' : h < 15 ? 'Selamat tengah hari' : h < 19 ? 'Selamat petang' : 'Selamat malam'; };
const today = () => new Date().toLocaleDateString(I18N.locale(), { weekday: 'long', day: 'numeric', month: 'long' });
const hello = (title, sub, btn = '') => `<div class="hello"><div><small>${today()}</small><h1>${title}</h1><p>${sub}</p></div>${btn}</div>`;
const empty = (ic, t, s, btn = '') => `<div class="empty">${`<div class="em">${I(ic, 'lg')}</div>`}<b>${t}</b><p>${s}</p>${btn ? `<div style="margin-top:16px">${btn}</div>` : ''}</div>`;
const tile = (ic, color, n, label, goTo, alert) => `<button class="tile ${alert ? 'alert' : ''}" ${goTo ? `data-go="${goTo}"` : ''}><div class="ti ${color}">${I(ic)}</div><div><b>${n}</b><span>${label}</span></div></button>`;

// ---------------------------------------------------------------- auth screens
const langSwitch = (cls = '') => `<div class="lang-switch ${cls}" data-notr role="group" aria-label="Language"><button class="${I18N.lang === 'ms' ? 'on' : ''}" data-act="set-lang" data-l="ms">BM</button><button class="${I18N.lang === 'en' ? 'on' : ''}" data-act="set-lang" data-l="en">EN</button></div>`;
let googleIdentityInitialized = false, googleRetryTimer = null;
function initGoogleSignIn(attempt = 0) {
  const slot = document.querySelector('#google-button-slot');
  if (!slot) return;
  if (!window.google?.accounts?.id) {
    if (attempt < 30 && !googleRetryTimer) googleRetryTimer = setTimeout(() => { googleRetryTimer = null; initGoogleSignIn(attempt + 1); }, 200);
    else if (attempt >= 30) slot.textContent = 'Google Sign-In tidak dapat dimuatkan. Semak sambungan internet.';
    return;
  }
  const clientId = window.EPARCEL_CONFIG?.googleClientId;
  if (!clientId) { slot.textContent = 'Google Client ID belum dikonfigurasi.'; return; }
  if (!googleIdentityInitialized) {
    window.google.accounts.id.initialize({ client_id: clientId, callback: handleGoogleCredential, auto_select: false });
    googleIdentityInitialized = true;
  }
  slot.replaceChildren();
  window.google.accounts.id.renderButton(slot, { type: 'standard', theme: 'outline', size: 'large', text: 'signin_with', shape: 'rectangular', width: 320, logo_alignment: 'left' });
}
window.initGoogleSignIn = initGoogleSignIn;
async function handleGoogleCredential(response) {
  if (!response?.credential) return showErr('auth-err', 'Google tidak memulangkan token log masuk. Cuba lagi.');
  try {
    const result = await Store.googleLogin(response.credential, ui.authRole);
    if (result.newAccount) {
      ui.googleCredential = response.credential; ui.googleIdentity = result.identity;
      ui.signupRole = ui.authRole; ui.authView = 'signup'; ui.college = ''; render(); return;
    }
    ui.googleCredential = ''; ui.googleIdentity = null;
    go('home'); toast(`Selamat datang, ${first(Store.v.me.name)}!`);
  } catch (err) {
    showErr('auth-err', err);
    window.google?.accounts?.id?.disableAutoSelect();
  }
}
function renderAuth() {
  const v = Store.v, view = ui.authView;
  const art = `<section class="auth-art"><div class="brand"><div class="brand-mark">${I('box')}</div><div><div class="brand-name">e-Parcel</div><div class="brand-sub">Parcel kolej UPM</div></div></div>
    <div class="auth-hero"><h1>Parcel sampai.<br>Ambil tanpa beratur.</h1><p>Dapat notifikasi bila parcel tiba, pilih masa ambil, dan tunjuk kod di kaunter. Itu sahaja.</p>
    <div class="how"><div><i>1</i>Courier daftar parcel di kolej</div><div><i>2</i>MPK sahkan &amp; simpan di rak</div><div><i>3</i>Anda ambil dengan kod 6 digit</div></div></div>
    <div class="auth-foot">Untuk pelajar, courier dan staf MPK kolej UPM</div></section>`;
  let card;
  if (view === 'signup') card = signupCard(v);
  else card = `<div class="auth-card">
      <h2>Log masuk</h2><p class="lead">Pilih jenis akaun dan teruskan dengan Google.</p>
      ${!v.hasAdmin ? `<div class="setup-banner">${I('alert')}<div><b>Sistem baharu.</b> Akaun Google staf UPM pertama boleh digunakan untuk menyediakan MPK.</div></div>` : ''}
      <div class="role-pick" aria-label="Pilih jenis akaun">
        <button class="role-opt ${ui.authRole === 'student' ? 'on' : ''}" data-act="google-role" data-role="student"><span class="ri">${I('user')}</span><span><b>Student</b><small>Akaun @student.upm.edu.my</small></span></button>
        <button class="role-opt ${ui.authRole === 'admin' ? 'on' : ''}" data-act="google-role" data-role="admin"><span class="ri">${I('shield')}</span><span><b>MPK</b><small>Akaun @upm.edu.my</small></span></button>
        <button class="role-opt ${ui.authRole === 'courier' ? 'on' : ''}" data-act="google-role" data-role="courier"><span class="ri">${I('truck')}</span><span><b>Courier</b><small>Akaun Gmail biasa</small></span></button>
      </div>
      <div id="google-button-slot" style="display:flex;justify-content:center;min-height:44px;margin-top:16px"></div>
      <p class="err" id="auth-err" role="alert"></p>
      <p class="auth-switch">Student/MPK perlukan akaun UPM sebenar. Courier boleh guna akaun Gmail biasa.</p>
    </div>`;
  $app.innerHTML = `<main class="auth">${langSwitch('auth-lang')}${art}<section class="auth-panel">${card}</section></main>`;
  if (view !== 'signup') initGoogleSignIn();
}
function signupCard(v) {
  const r = ui.signupRole;
  if (!r) return `<div class="auth-card"><button class="back" data-act="auth-view" data-view="login">${I('left', 'sm')} Kembali</button>
    <h2>Cipta akaun</h2><p class="lead">Siapa anda? Pilih satu untuk teruskan.</p>
    <div class="role-pick">
      <button class="role-opt" data-act="signup-as" data-role="student"><span class="ri">${I('user')}</span><span><b>Saya pelajar</b><small>Terima & ambil parcel di kolej</small></span></button>
      <button class="role-opt" data-act="signup-as" data-role="courier"><span class="ri">${I('truck')}</span><span><b>Saya courier</b><small>Hantar & daftar parcel ke kolej</small></span></button>
      <button class="role-opt" data-act="signup-as" data-role="admin"><span class="ri">${I('shield')}</span><span><b>Saya staf MPK</b><small>Urus kaunter parcel kolej</small></span></button>
    </div>
    <p class="auth-switch">Sudah ada akaun? <button class="link" data-act="auth-view" data-view="login">Log masuk</button></p></div>`;
  const blocks = EP.COLLEGES[ui.college] || [];
  const identity = ui.googleIdentity || {}, googleEmail = identity.email || '', googleName = identity.name || '';
  const fields = {
    student: `<div class="field"><label>Nama penuh</label><input class="input" name="name" autocomplete="name" value="${esc(googleName)}" placeholder="Seperti dalam kad matrik" required></div>
      <div class="grid2"><div class="field"><label>No. matrik · daripada email UPM</label><input class="input" name="matric" value="${esc(googleEmail.split('@')[0].toUpperCase())}" readonly required></div>
      <div class="field"><label>No. telefon</label><input class="input" name="phone" type="tel" autocomplete="tel" placeholder="01X-XXX XXXX" required></div></div>
      <div class="field"><label>Email Google</label><input class="input" name="email" type="email" value="${esc(googleEmail)}" readonly required></div>
      <div class="grid2"><div class="field"><label>Kolej</label><select class="select" name="college" data-change="college" required><option value="">Pilih</option>${Object.keys(EP.COLLEGES).map((c) => `<option value="${esc(c)}" ${ui.college === c ? 'selected' : ''}>${c}</option>`).join('')}</select></div>
      <div class="field"><label>Blok</label>${blocks.length ? `<select class="select" name="block" required><option value="">Pilih blok</option>${blocks.map((b) => `<option value="${esc(b)}">${b}</option>`).join('')}</select>` : `<input class="input" name="block" placeholder="${ui.college ? 'Nama kolej / blok' : 'Pilih kolej dahulu'}" ${ui.college ? '' : 'disabled'}>`}</div></div>`,
    courier: `<div class="field"><label>Nama penuh</label><input class="input" name="name" autocomplete="name" value="${esc(googleName)}" required></div>
      <div class="field"><label>Syarikat courier</label><select class="select" name="company" required><option value="">Pilih syarikat</option>${EP.COURIERS.map((c) => `<option value="${esc(c)}">${c}</option>`).join('')}</select></div>
      <div class="grid2"><div class="field"><label>No. telefon</label><input class="input" name="phone" type="tel" autocomplete="tel" required></div>
      <div class="field"><label>ID courier <span class="muted">(pilihan)</span></label><input class="input" name="courierId"></div></div>
      <div class="field"><label>Email Google</label><input class="input" name="email" type="email" value="${esc(googleEmail)}" readonly required></div>`,
    admin: `${v.hasAdmin ? `<div class="field"><label>Kod jemputan MPK</label><input class="input" name="invite" placeholder="6 aksara, daripada admin sedia ada" required><span class="hint">Minta kod ini daripada staf MPK yang sudah berdaftar (Profil → Kod jemputan).</span></div>` : `<div class="setup-banner">${I('shield')}<div>Anda akan jadi <b>admin MPK pertama</b>. Selepas ini, staf lain perlukan kod jemputan anda.</div></div>`}
      <div class="field"><label>Nama penuh</label><input class="input" name="name" autocomplete="name" value="${esc(googleName)}" required></div>
      <div class="grid2"><div class="field"><label>No. telefon</label><input class="input" name="phone" type="tel" autocomplete="tel" required></div>
      <div class="field"><label>ID staf <span class="muted">(pilihan)</span></label><input class="input" name="staffId"></div></div>
      <div class="field"><label>Email Google</label><input class="input" name="email" type="email" value="${esc(googleEmail)}" readonly required></div>`
  }[r];
  return `<div class="auth-card"><button class="back" data-act="google-back">${I('left', 'sm')} Kembali ke log masuk</button>
    <h2>${{ student: 'Akaun pelajar', courier: 'Akaun courier', admin: 'Akaun staf MPK' }[r]}</h2><p class="lead">Google disahkan: ${esc(googleEmail)}. Lengkapkan maklumat profil untuk daftar.</p>
    <form class="form" data-form="signup">${fields}
      <p class="err" id="auth-err"></p>
      <button class="btn btn-primary btn-lg btn-block" type="submit">Cipta akaun ${I('right', 'sm')}</button>
    </form></div>`;
}

// ---------------------------------------------------------------- shared parcel parts
function timeline(p) {
  const s = EP.STATUS[p.status].step;
  return `<div class="timeline">${EP.STEPS.map((l, i) => `<div class="step ${i < s || p.status === 'collected' ? 'done' : i === s ? 'now' : ''}"><i>${i < s || p.status === 'collected' ? I('check') : ''}</i>${l}</div>`).join('')}</div>`;
}
function parcelRow(p, extra = '') {
  const sub = extra || `${esc(p.courier)} · ${fmtDate(p.createdAt)}`;
  return `<button class="row" data-act="parcel" data-id="${p.id}"><div class="ri">${p.labelPhoto ? `<img src="${esc(p.labelPhoto)}" alt="">` : sizeIcon(p.size)}</div><div class="rm"><b>${esc(trk(p))}</b><small>${sub}</small></div><div class="rx">${pill(p)}${I('right', 'sm')}</div></button>`;
}
function parcelSheet(id) {
  const v = Store.v, me = v.me, p = v.parcels.find((x) => x.id === id); if (!p) return;
  const rows = [['Courier', esc(p.courier)], ['Saiz', EP.sizeOf(p.size).label], ['Penerima', `${esc(p.recipientName)} · ${esc(p.matric)}`], ['Tiba', `${fmtDate(p.createdAt)}, ${fmtTime(p.createdAt)}`]];
  if (p.location) rows.push(['Lokasi', `<span class="loc" style="font-size:16px">${esc(p.location)}</span>`]);
  if (p.status !== 'arrived') rows.push(['Caj', money(p.fee)]);
  if (p.pickup && p.status === 'scheduled') rows.push(['Masa ambil', `${dayLabel(p.pickup.date)} · ${esc(p.pickup.slot)}`]);
  if (p.payment) rows.push(['Bayaran', `${esc(p.payment.method)} · ${esc(p.payment.txId)}`]);
  if (me.role !== 'student') rows.push(['Didaftar oleh', esc(p.courierName || '-')]);
  const hist = p.history.map((h) => `<div class="notif"><div class="ni">${I(h.status === 'collected' ? 'checkc' : h.status === 'scheduled' ? 'cal' : h.status === 'ready' ? 'shield' : 'truck', 'sm')}</div><div><b>${EP.STATUS[h.status].label}</b><p>${esc(h.by)} · ${fmtDate(h.at)}, ${fmtTime(h.at)}</p></div></div>`).reverse().join('');
  let actions = '';
  if (me.role === 'student' && ['ready', 'scheduled'].includes(p.status)) actions = `<button class="btn btn-primary" data-act="book" data-id="${p.id}">${I('cal', 'sm')} ${p.status === 'scheduled' ? 'Tukar masa ambil' : 'Pilih masa ambil'}</button>`;
  if (me.role === 'admin' && p.status === 'arrived') actions = `<button class="btn btn-primary" data-act="verify" data-id="${p.id}">${I('checkc', 'sm')} Sahkan parcel</button>`;
  if (me.role === 'admin' && ['ready', 'scheduled'].includes(p.status)) actions = `<button class="btn btn-primary" data-act="to-counter" data-code="${p.code}">${I('wallet', 'sm')} Serah di kaunter</button>`;
  openSheet(`<div class="sheet-head"><div><h2>${esc(trk(p))}</h2><p>${pill(p)}</p></div><button class="x" data-act="close">${I('x')}</button></div>
    <div class="sheet-body">${timeline(p)}
      ${me.role === 'student' && ['ready', 'scheduled'].includes(p.status) ? `<div class="banner green">${I('key')}<div>Kod ambil anda <b class="code" style="font-size:26px;display:block;margin-top:4px">${p.code}</b></div></div>` : ''}
      <div class="kv">${rows.map(([k, val]) => `<div class="${k === 'Penerima' ? 'full' : ''}"><small>${k}</small><b>${val}</b></div>`).join('')}</div>
      ${p.labelPhoto ? `<img src="${esc(p.labelPhoto)}" alt="Gambar label" style="width:100%;border-radius:14px;border:1px solid var(--line)">` : ''}
      <div><div class="label" style="margin-bottom:4px">Sejarah</div>${hist}</div>
    </div>${actions ? `<div class="sheet-foot">${actions}</div>` : ''}`);
}

// ---------------------------------------------------------------- student
function studentHome(me, v) {
  const active = v.parcels.filter((p) => p.status !== 'collected').sort((a, b) => EP.STATUS[b.status].step - EP.STATUS[a.status].step);
  const done = v.parcels.filter((p) => p.status === 'collected');
  const readyN = active.filter((p) => p.status !== 'arrived').length;
  const sub = active.length ? (readyN ? `${readyN} parcel sedia untuk diambil.` : 'Parcel anda sedang disemak oleh MPK.') : 'Tiada parcel menunggu buat masa ini.';
  return `${hello(`${greet()}, ${esc(first(me.name))} 👋`, sub)}
    ${active.length ? `<div class="list" style="gap:16px">${active.map(studentCard).join('')}</div>` : `<div class="card">${empty('box', 'Belum ada parcel', 'Kami akan hantar notifikasi sebaik courier daftar parcel untuk no. matrik <b>' + esc(me.matric) + '</b>.')}</div>`}
    ${done.length ? `<div class="section-title"><h2>Baru diambil</h2><button class="link" data-go="parcels">Lihat semua</button></div><div class="list">${done.slice(0, 3).map((p) => parcelRow(p, `Diambil ${fmtDate(p.collectedAt)} · ${money(p.fee)}`)).join('')}</div>` : ''}
    <div style="margin-top:18px">${findCard()}</div>
    <div class="section-title"><h2>Cara ambil parcel</h2></div>
    <div class="tiles">${tile('bell', 'violet', '1', 'Tunggu notifikasi “sedia diambil”')}${tile('cal', 'amber', '2', 'Pilih tarikh & masa ambil')}${tile('key', 'green', '3', 'Tunjuk kod 6 digit di kaunter')}</div>`;
}
function studentCard(p) {
  let next;
  if (p.status === 'arrived') next = `<div class="next"><p>${I('clock', 'sm')} Parcel dah sampai di kolej. <b>MPK sedang menyemak</b> — kami akan maklumkan bila sedia.</p></div>`;
  else if (p.status === 'ready') next = `<div class="next"><p>Sedia di <b>${esc(p.location)}</b>. Pilih masa supaya MPK sediakan parcel anda.</p><button class="btn btn-primary" data-act="book" data-id="${p.id}">${I('cal', 'sm')} Pilih masa ambil</button></div>`;
  else next = `<div class="next"><p>${I('cal', 'sm')} <b>${dayLabel(p.pickup.date)}, ${esc(p.pickup.slot)}</b> · ${esc(p.location)}</p><button class="btn btn-soft btn-sm" data-act="book" data-id="${p.id}">Tukar masa</button></div>`;
  const code = p.status === 'arrived' ? '' : `<div class="code-box"><div style="flex:1"><small>Kod ambil</small><div class="code">${p.code}</div></div><div style="text-align:right"><small>Bayar di kaunter</small><b style="font-size:20px;font-family:var(--display)">${money(p.fee)}</b><div class="muted" style="font-size:12px">Tunai · QR · Pindahan bank</div></div></div>`;
  return `<article class="pcard"><button class="pcard-head" data-act="parcel" data-id="${p.id}" style="border:0;background:none;width:100%;text-align:left"><div class="ri">${sizeIcon(p.size)}</div><div class="rm"><b>${esc(p.courier)} · ${esc(trk(p))}</b><small>Tiba ${ago(p.createdAt)} · ${EP.sizeOf(p.size).label}</small></div>${pill(p)}</button>${timeline(p)}${code}${next}</article>`;
}
const findCard = () => `<form class="card pad" data-form="find" style="display:grid;gap:10px"><div style="display:flex;gap:12px;align-items:center"><div class="ti amber" style="width:42px;height:42px;border-radius:13px;display:grid;place-items:center;flex:none">${I('search')}</div><div><b>Tak jumpa parcel anda?</b><p class="muted" style="font-size:13px">Jika label tak dapat dibaca, parcel disimpan sebagai “tak dikenali”. Cari dengan nombor tracking dari app kedai online.</p></div></div>
  <div class="input-wrap"><input class="input" name="tracking" placeholder="Nombor tracking penuh" autocapitalize="characters" autocomplete="off" required><button class="btn btn-primary in-btn" type="submit">Cari</button></div><p class="err" id="find-err"></p></form>`;
function findSheet(tracking, r) {
  if (!r.found) return openSheet(`<div class="sheet-head"><div><h2>Tiada padanan</h2><p>${esc(String(tracking).toUpperCase())}</p></div><button class="x" data-act="close">${I('x')}</button></div><div class="sheet-body">${empty('search', 'Tiada parcel tak dikenali dengan tracking ini', 'Parcel mungkin belum tiba, atau sudah didaftarkan terus atas nama anda (lihat Parcel saya). Semak semula nombor tracking.')}</div>`);
  const p = r.parcel;
  openSheet(`<div class="sheet-head"><div><h2>Parcel dijumpai</h2><p>${esc(p.courier)} · tiba ${fmtDate(p.createdAt)}</p></div><button class="x" data-act="close">${I('x')}</button></div>
    <div class="sheet-body">${p.labelPhoto ? `<img src="${esc(p.labelPhoto)}" alt="Gambar label" style="width:100%;max-height:260px;object-fit:contain;background:var(--wash);border-radius:14px">` : ''}
      <div class="kv"><div><small>Tracking</small><b>${esc(p.tracking)}</b></div><div><small>Saiz</small><b>${EP.sizeOf(p.size).label}</b></div></div>
      <div class="banner">${I('shield')}<div>Dengan menuntut, anda sahkan parcel ini milik anda. MPK akan semak nama pada label dengan kad matrik anda semasa pengambilan.</div></div>
      <p class="err" id="sheet-err"></p></div>
    <div class="sheet-foot"><button class="btn btn-ghost" data-act="close">Bukan saya</button><button class="btn btn-primary" data-act="claim" data-id="${p.id}" data-tracking="${esc(p.tracking)}">${I('check', 'sm')} Ini parcel saya</button></div>`);
}
function studentParcels(v) {
  const list = v.parcels.filter((p) => (ui.parcelTab === 'active' ? p.status !== 'collected' : p.status === 'collected'));
  return `${hello('Parcel saya', 'Semua parcel yang didaftarkan atas no. matrik anda.')}
    <div class="tabs"><button class="tab ${ui.parcelTab === 'active' ? 'on' : ''}" data-act="ptab" data-tab="active">Aktif (${v.parcels.filter((p) => p.status !== 'collected').length})</button><button class="tab ${ui.parcelTab === 'done' ? 'on' : ''}" data-act="ptab" data-tab="done">Selesai (${v.parcels.filter((p) => p.status === 'collected').length})</button></div>
    ${ui.parcelTab === 'active' ? `<div style="margin-bottom:14px">${findCard()}</div>` : ''}
    ${list.length ? `<div class="list">${list.map((p) => parcelRow(p, p.status === 'collected' ? `Diambil ${fmtDate(p.collectedAt)} · ${money(p.fee)} · ${esc(p.payment ? p.payment.method : '')}` : `${esc(p.courier)} · ${EP.STATUS[p.status].label}${p.location ? ' · ' + esc(p.location) : ''}`)).join('')}</div>` : `<div class="card">${empty('box', ui.parcelTab === 'active' ? 'Tiada parcel aktif' : 'Belum ada sejarah', 'Parcel akan muncul di sini secara automatik.')}</div>`}`;
}
function bookSheet(id) {
  const v = Store.v; const p = v.parcels.find((x) => x.id === id);
  const others = v.parcels.filter((x) => ['ready', 'scheduled'].includes(x.status));
  const days = Array.from({ length: 5 }, (_, i) => isoDay(new Date(Date.now() + i * 864e5)));
  const sel = { date: p.pickup ? p.pickup.date : days[0], slot: p.pickup ? p.pickup.slot : '' };
  openSheet(`<div class="sheet-head"><div><h2>Pilih masa ambil</h2><p>MPK akan sediakan parcel anda di kaunter.</p></div><button class="x" data-act="close">${I('x')}</button></div>
    <form class="sheet-body" data-form="book" id="book-form">
      ${others.length > 1 ? `<div class="field"><label>Parcel</label>${others.map((x) => `<label class="result ${x.id === id ? 'on' : ''}"><input type="checkbox" name="ids" value="${x.id}" ${x.id === id ? 'checked' : ''}><div class="rm"><b>${esc(trk(x))}</b><small>${esc(x.courier)} · ${money(x.fee)}</small></div></label>`).join('')}</div>` : `<input type="hidden" name="ids" value="${id}">`}
      <div class="field"><label>Tarikh</label><div class="choice-row">${days.map((d) => `<label class="chip ${sel.date === d ? 'on' : ''}"><input class="sr" type="radio" name="date" value="${d}" ${sel.date === d ? 'checked' : ''}>${dayLabel(d)}</label>`).join('')}</div></div>
      <div class="field"><label>Masa</label><div class="choice-row">${EP.SLOTS.map((s) => `<label class="chip ${sel.slot === s ? 'on' : ''}"><input class="sr" type="radio" name="slot" value="${esc(s)}" ${sel.slot === s ? 'checked' : ''}>${I('clock', 'sm')} ${s}</label>`).join('')}</div></div>
      <div class="banner">${I('wallet')}<div>Bayar <b>di kaunter</b> semasa ambil — tunai, QR atau pindahan bank. Tunjuk kod ambil kepada staf MPK.</div></div>
      <p class="err" id="sheet-err"></p>
      <button class="btn btn-primary btn-lg btn-block" type="submit">Sahkan masa ambil</button>
    </form>`);
}

// ---------------------------------------------------------------- courier
function courierHome(me, v) {
  const t = isoDay(new Date());
  const todayList = v.parcels.filter((p) => isoDay(p.createdAt) === t);
  return `${hello(`${greet()}, ${esc(first(me.name))}`, `${esc(me.company)} · daftar setiap parcel yang anda hantar ke kolej.`, `<button class="btn btn-primary btn-lg" data-go="register">${I('camera')} Daftar parcel</button>`)}
    <button class="card pad" data-go="register" style="width:100%;display:flex;gap:16px;align-items:center;text-align:left;border:0;background:linear-gradient(140deg,#1458d4,#3b85f7);color:#fff;margin-bottom:16px"><div style="width:58px;height:58px;border-radius:18px;background:#ffffff26;display:grid;place-items:center">${I('scan', 'lg')}</div><div style="flex:1"><b style="font-size:18px;font-family:var(--display)">Ambil gambar label</b><p style="color:#dbe7ff;font-size:14px">AI baca tracking &amp; penerima. Tak perlu taip apa-apa.</p></div>${I('right')}</button>
    <div class="tiles">${tile('box', 'blue', todayList.length, 'Didaftar hari ini', 'history')}${tile('clock', 'violet', v.parcels.filter((p) => p.status === 'arrived').length, 'Menunggu semakan MPK', 'history')}${tile('alert', 'amber', v.parcels.filter((p) => p.status === 'unknown').length, 'Penerima tak dikenali', 'history')}</div>
    <div class="section-title"><h2>Hari ini</h2><button class="link" data-go="history">Semua rekod</button></div>
    ${todayList.length ? `<div class="list">${todayList.slice(0, 6).map((p) => parcelRow(p, `${esc(p.recipientName)} · ${fmtTime(p.createdAt)}`)).join('')}</div>` : `<div class="card">${empty('truck', 'Belum ada parcel hari ini', 'Tekan “Daftar parcel” bila tiba di kolej.')}</div>`}`;
}
function courierHistory(v) {
  const q = ui.search.toLowerCase();
  const list = v.parcels.filter((p) => !q || `${p.tracking} ${p.recipientName} ${p.matric}`.toLowerCase().includes(q));
  return `${hello('Rekod parcel', 'Semua parcel yang anda daftarkan.')}
    <div class="toolbar"><div class="search">${I('search')}<input class="input" data-input="search" value="${esc(ui.search)}" placeholder="Cari tracking, nama atau no. matrik"></div></div>
    ${list.length ? `<div class="list">${list.map((p) => parcelRow(p, `${esc(p.recipientName)} · ${fmtDate(p.createdAt)}, ${fmtTime(p.createdAt)}`)).join('')}</div>` : `<div class="card">${empty('list', 'Tiada rekod', 'Parcel yang anda daftar akan disenaraikan di sini.')}</div>`}`;
}
function courierRegister(me, v) {
  const r = ui.reg || (ui.reg = freshReg());
  if (r.done) {
    const known = r.done.status !== 'unknown';
    return `<div class="reg"><div class="card success"><div class="ok" style="${known ? '' : 'background:var(--amber-50);color:var(--amber)'}">${I(known ? 'check' : 'alert')}</div><h2>${known ? 'Parcel didaftarkan' : 'Disimpan sebagai tak dikenali'}</h2>
      <p class="muted" style="margin:8px 0 18px">${esc(r.done.tracking || 'Tracking tak terbaca')}${known ? ` untuk <b>${esc(r.done.name)}</b>.<br>Penerima telah dimaklumkan. MPK akan sahkan sebentar lagi.` : `.<br>Butiran penerima tidak dapat dikenal pasti. Parcel diletak di bahagian <b>Tak dikenali</b> — pelajar boleh tuntut dengan nombor tracking.`}</p>
      <div class="list"><button class="btn btn-primary btn-lg btn-block" data-act="reg-next">${I('camera')} Daftar parcel seterusnya</button><button class="btn btn-ghost btn-block" data-go="home">Kembali ke utama</button></div></div></div>`;
  }
  const res = r.result, engine = Store.mode === 'server' && Store.ai ? `AI ${Store.ai === 'claude' ? 'Claude' : 'Gemini'}` : 'OCR dalam peranti';
  let body;
  if (!r.photo) {
    body = `<label class="photo-drop big-drop"><span class="pi">${I('camera', 'lg')}</span><span><b style="display:block;color:var(--ink);font-size:17px">Ambil gambar label</b><small class="muted">AI akan baca tracking, nama &amp; no. matrik penerima</small></span><input class="sr" type="file" accept="image/*" capture="environment" data-change="reg-photo"></label>`;
  } else {
    const rows = !res ? '' : `
      <div class="scan-res ${res.tracking ? 'ok' : 'bad'}">${I(res.tracking ? 'checkc' : 'alert')}<div class="rm"><small>Nombor tracking</small><b>${esc(res.tracking || 'Tidak terbaca')}</b>${res.bc ? '<span class="tag">barcode</span>' : ''}</div>${res.tracking ? '' : `<button type="button" class="btn btn-soft btn-sm" data-act="scan">${I('scan', 'sm')} Imbas barcode</button>`}</div>
      <div class="scan-res ${res.match ? 'ok' : 'bad'}">${I(res.match ? 'checkc' : 'alert')}<div class="rm"><small>Penerima</small>${res.match ? `<b>${esc(res.match.name)}</b><span class="muted" style="font-size:13px">${esc(res.match.matric)} · ${esc(res.match.college || '')}${res.match.block ? ', ' + esc(res.match.block) : ''}</span>` : `<b>Tidak dikenali</b><span class="muted" style="font-size:13px">${res.extracted.name ? `Label: “${esc(res.extracted.name)}” — tiada akaun sepadan. ` : ''}Parcel akan masuk bahagian <b>Tak dikenali</b>; pelajar boleh tuntut dengan nombor tracking.</span>`}</div></div>
      <p class="muted" style="font-size:12px">Dibaca oleh ${esc(res.source === 'claude' ? 'AI Claude' : res.source === 'gemini' ? 'AI Gemini' : res.source === 'ocr' ? 'OCR dalam peranti' : 'barcode sahaja')}</p>`;
    body = `<div class="label-shot"><img src="${r.photo}" alt="Gambar label">${r.reading ? `<div class="reading"><span class="spin"></span>${esc(r.step || 'Membaca label…')}</div>` : ''}</div>
      ${rows}
      <label class="btn btn-ghost btn-sm" style="justify-self:start;cursor:pointer">${I('camera', 'sm')} Ambil semula<input class="sr" type="file" accept="image/*" capture="environment" data-change="reg-photo"></label>`;
  }
  const ready = res && !r.reading;
  return `<div class="reg">${hello('Daftar parcel', `Ambil gambar label — ${engine} isi butiran untuk anda.`)}
    <form class="list" style="gap:14px" data-form="reg">
      <div class="card list" style="gap:12px"><h3 style="margin:0"><span class="num">1</span> Gambar label</h3>${body}</div>
      <div class="card"><h3><span class="num">2</span> Saiz parcel</h3>
        <div class="choice-cards">${EP.SIZES.map((s) => `<button type="button" class="choice-card ${r.size === s.key ? 'on' : ''}" data-act="reg-size" data-size="${s.key}"><span class="box-ico">${sizeIcon(s.key)}</span><b>${s.label}</b><small>${s.hint}</small></button>`).join('')}</div>
      </div>
      <p class="err" id="reg-err"></p>
      <button class="btn btn-primary btn-lg btn-block" type="submit" ${ready ? '' : 'disabled'}>${I('check')} ${!ready ? 'Ambil gambar label dahulu' : res.match ? 'Daftar &amp; maklumkan penerima' : 'Daftar sebagai tak dikenali'}</button>
    </form></div>`;
}
async function readLabel(file) {
  const r = ui.reg; r.reading = true; r.result = null; r.step = 'Menyediakan gambar…'; render();
  const step = (t) => { r.step = t; const el = document.querySelector('.reading'); if (el) el.innerHTML = `<span class="spin"></span>${esc(t)}`; };
  try {
    r.photo = await compressImage(file, 1400, 0.8); render();
    r.result = await LabelReader.read(r.photo, file, step);
    if (r.result.courier && EP.COURIERS.includes(r.result.courier)) r.courier = r.result.courier;
  } catch (e) { r.result = { tracking: '', extracted: { name: '', matric: '', phone: '' }, match: null, source: null }; toast(errMsg(e), false); }
  r.reading = false; render();
}
const TESS_SRC = ['vendor/tesseract.min.js', 'https://cdn.jsdelivr.net/npm/tesseract.js@5/dist/tesseract.min.js'];
const LabelReader = {
  async ocr(file) {
    if (!window.Tesseract) { for (const src of TESS_SRC) { try { await loadScript(src); if (window.Tesseract) break; } catch {} } }
    if (!window.Tesseract) throw new Error('OCR tidak dapat dimuatkan');
    const job = window.Tesseract.recognize(file, 'eng');
    const out = await Promise.race([job, new Promise((_, bad) => setTimeout(() => bad(new Error('OCR mengambil masa terlalu lama')), 60000))]);
    return out.data.text;
  },
  async read(dataUrl, file, step) {
    const res = { tracking: '', courier: '', extracted: { name: '', matric: '', phone: '' }, match: null, source: null, bc: false };
    step('Mencari barcode…');
    try { const eng = await Scanner.getEngine(); const bmp = await createImageBitmap(file); const t = (await eng.detect(bmp)).map(EP.normTracking).find(Boolean); if (t) { res.tracking = t; res.bc = true; } } catch {}
    let f = null;
    if (Store.mode === 'server' && Store.ai) {
      step('AI sedang membaca label…');
      try { const r = await api('POST', 'api/label/read', { image: dataUrl }); if (r.source) { f = r.fields; res.match = r.match; res.source = r.source; } } catch {}
    }
    if (!f) {
      step('Membaca teks label dalam peranti…');
      try { f = EP.parseLabelText(await this.ocr(file)); res.source = 'ocr'; } catch {}
      if (f) res.match = Store.mode === 'server' ? (await api('POST', 'api/label/match', { extracted: f }).catch(() => ({ match: null }))).match : (() => { const s = EP.matchRecipient(Store.load(), f); return s ? { name: s.name, matric: s.matric, college: s.college, block: s.block } : null; })();
    }
    if (f) { if (!res.tracking) res.tracking = EP.normTracking(f.tracking); res.courier = f.courier || ''; res.extracted = { name: f.name || '', matric: f.matric || '', phone: f.phone || '' }; }
    return res;
  }
};

// ---------------------------------------------------------------- admin
function adminHome(me, v) {
  const t = isoDay(new Date());
  const arrived = v.parcels.filter((p) => p.status === 'arrived');
  const todayPick = v.parcels.filter((p) => p.status === 'scheduled' && p.pickup.date === t);
  const waiting = v.parcels.filter((p) => ['ready', 'scheduled'].includes(p.status));
  const todayTx = v.transactions.filter((x) => isoDay(x.at) === t);
  return `${hello(`${greet()}, ${esc(first(me.name))}`, 'Ini tugasan kaunter parcel hari ini.', `<button class="btn btn-primary btn-lg" data-go="counter">${I('wallet')} Buka kaunter</button>`)}
    <div class="tiles">${tile('checkc', 'violet', arrived.length, 'Perlu disemak', 'verify', arrived.length > 0)}${tile('cal', 'amber', todayPick.length, 'Akan diambil hari ini', 'schedule')}${tile('wallet', 'green', money(todayTx.reduce((s, x) => s + x.amount, 0)), `Kutipan hari ini · ${todayTx.length} transaksi`, 'reports')}</div>
    ${v.parcels.some((p) => p.status === 'unknown') ? `<button class="banner" data-go="unknown" style="width:100%;border:0;text-align:left;margin-top:14px;background:var(--amber-50)">${I('alert')}<div><b>${v.parcels.filter((p) => p.status === 'unknown').length} parcel tak dikenali</b> — simpan di rak khas sementara menunggu tuntutan pelajar.</div>${I('right', 'sm')}</button>` : ''}
    <div class="cols" style="margin-top:22px">
      <div><div class="section-title" style="margin-top:0"><h2>Perlu disemak</h2><button class="link" data-go="verify">Semua</button></div>
        ${arrived.length ? `<div class="list">${arrived.slice(0, 4).map((p) => verifyRow(p)).join('')}</div>` : `<div class="card">${empty('checkc', 'Semua sudah disemak 🎉', 'Parcel baharu daripada courier akan muncul di sini.')}</div>`}</div>
      <div><div class="section-title" style="margin-top:0"><h2>Kaunter pantas</h2></div>
        <form class="card pad form" data-form="quick-counter"><div class="field"><label>Kod ambil pelajar</label><input class="input big" name="q" inputmode="numeric" placeholder="6 digit" autocomplete="off"></div><button class="btn btn-primary btn-block" type="submit">Cari parcel</button></form>
        <div class="banner" style="margin-top:12px">${I('box')}<div><b>${waiting.length} parcel</b> di rak menunggu pelajar.</div></div></div>
    </div>`;
}
function adminUnknown(me, v) {
  const list = v.parcels.filter((p) => p.status === 'unknown');
  return `${hello('Parcel tak dikenali', 'Label tidak dapat dipadankan dengan mana-mana pelajar. Simpan di rak khas — pelajar boleh tuntut dengan nombor tracking.')}
    <div class="banner" style="margin-bottom:16px">${I('search')}<div>Pelajar cari nombor tracking dalam app &amp; tekan <b>Tuntut</b>. Tuntutan masuk ke <b>Semak parcel</b> untuk anda sahkan dengan nama pada label.</div></div>
    ${list.length ? `<div class="list">${list.map((p) => `<div class="row"><div class="ri">${p.labelPhoto ? `<img src="${esc(p.labelPhoto)}" alt="">` : sizeIcon(p.size)}</div><div class="rm"><b>${esc(trk(p))}</b><small>${esc(p.courier)} · ${ago(p.createdAt)}${p.extracted && p.extracted.name ? ' · Label: “' + esc(p.extracted.name) + '”' : ''}${p.location ? ' · <b>' + esc(p.location) + '</b>' : ' · belum di rak'}</small></div><div class="rx"><button class="btn btn-ghost btn-sm" data-act="parcel" data-id="${p.id}">Lihat</button><button class="btn btn-primary btn-sm" data-act="manage-unknown" data-id="${p.id}">Urus</button></div></div>`).join('')}</div>` : `<div class="card">${empty('checkc', 'Tiada parcel tak dikenali', 'Semua label berjaya dipadankan dengan pelajar.')}</div>`}`;
}
function unknownSheet(id) {
  const p = Store.v.parcels.find((x) => x.id === id); if (!p) return;
  openSheet(`<div class="sheet-head"><div><h2>Urus parcel tak dikenali</h2><p>${esc(p.courier)} · ${esc(trk(p))}</p></div><button class="x" data-act="close">${I('x')}</button></div>
    <form class="sheet-body" data-form="unknown"><input type="hidden" name="id" value="${p.id}">
      ${p.labelPhoto ? `<img src="${esc(p.labelPhoto)}" alt="Gambar label" style="width:100%;max-height:240px;object-fit:contain;background:var(--wash);border-radius:14px">` : ''}
      <div class="field"><label>Lokasi simpanan</label><input class="input big" name="location" value="${esc(p.location || '')}" placeholder="cth: RAK X-01" autocomplete="off" required><span class="hint">Simpan parcel tak dikenali di rak berasingan.</span></div>
      <div class="field"><label>No. matrik pemilik <span class="muted">(jika anda dapat baca dari label)</span></label><input class="input" name="matric" placeholder="Biarkan kosong jika tidak pasti" autocomplete="off"></div>
      ${p.tracking ? '' : `<div class="field"><label>Nombor tracking <span class="muted">(dari label)</span></label><input class="input" name="tracking" autocomplete="off"></div>`}
      <p class="err" id="sheet-err"></p>
      <button class="btn btn-primary btn-lg btn-block" type="submit">Simpan</button></form>`);
}
function verifyRow(p) {
  return `<div class="row"><div class="ri">${p.labelPhoto ? `<img src="${esc(p.labelPhoto)}" alt="">` : sizeIcon(p.size)}</div><div class="rm"><b>${esc(p.recipientName)} · ${esc(p.matric)}</b><small>${esc(p.courier)} · ${esc(trk(p))} · ${ago(p.createdAt)}</small></div><div class="rx"><button class="btn btn-ghost btn-sm" data-act="parcel" data-id="${p.id}">Lihat</button><button class="btn btn-primary btn-sm" data-act="verify" data-id="${p.id}">Sahkan</button></div></div>`;
}
function adminVerify(me, v) {
  const list = v.parcels.filter((p) => p.status === 'arrived');
  return `${hello('Semak parcel', 'Pastikan nama &amp; no. matrik sama dengan label, simpan di rak, kemudian sahkan.')}
    ${list.length ? `<div class="list">${list.map(verifyRow).join('')}</div>` : `<div class="card">${empty('checkc', 'Tiada parcel untuk disemak', 'Kerja bagus! Parcel baharu akan muncul secara automatik.')}</div>`}`;
}
function verifySheet(id) {
  const p = Store.v.parcels.find((x) => x.id === id); if (!p) return;
  const stu = (Store.v.students || []).find((s) => s.matric === p.matric);
  const recent = [...new Set(Store.v.parcels.filter((x) => x.location).map((x) => x.location))].slice(0, 4);
  openSheet(`<div class="sheet-head"><div><h2>Sahkan parcel</h2><p>${esc(p.courier)} · ${esc(trk(p))}</p></div><button class="x" data-act="close">${I('x')}</button></div>
    <form class="sheet-body" data-form="verify"><input type="hidden" name="id" value="${p.id}">
      ${p.labelPhoto ? `<img src="${esc(p.labelPhoto)}" alt="Gambar label" style="width:100%;max-height:220px;object-fit:contain;background:var(--wash);border-radius:14px">` : ''}
      ${p.claimedBy ? `<div class="setup-banner" style="margin:0">${I('alert')}<div><b>Dituntut oleh pelajar.</b> Pastikan nama pada label sepadan sebelum sahkan.</div></div>` : ''}
      <div class="kv"><div class="full"><small>Penerima</small><b>${esc(p.recipientName)} · ${esc(p.matric)}</b>${stu ? `<div class="muted" style="font-size:13px">${esc(stu.college)}${stu.block ? ', ' + esc(stu.block) : ''} · ${esc(stu.phone)} ✓ akaun berdaftar</div>` : `<div style="color:var(--amber);font-size:13px">Belum ada akaun e-Parcel — hubungi ${esc(p.recipientPhone || 'penerima')}</div>`}</div></div>
      <div class="field"><label>Lokasi simpanan</label><input class="input big" name="location" value="${esc(p.location || '')}" placeholder="cth: RAK B-04" autocomplete="off" required>${recent.length ? `<div class="choice-row" style="margin-top:4px">${recent.map((l) => `<button type="button" class="chip" data-act="fill" data-target="location" data-value="${esc(l)}">${esc(l)}</button>`).join('')}</div>` : ''}</div>
      <div class="field"><label>Saiz &amp; caj</label><div class="choice-cards">${EP.SIZES.map((s) => `<label class="choice-card ${p.size === s.key ? 'on' : ''}"><input class="sr" type="radio" name="size" value="${s.key}" data-fee="${s.fee}" ${p.size === s.key ? 'checked' : ''}><span class="box-ico">${sizeIcon(s.key)}</span><b>${s.label}</b><small>${money(s.fee)}</small></label>`).join('')}</div></div>
      <p class="err" id="sheet-err"></p>
      <button class="btn btn-primary btn-lg btn-block" type="submit">${I('check')} Sahkan &amp; maklumkan pelajar</button>
    </form>`);
}
function adminCounter(me, v) {
  const c = ui.counter, q = c.q.trim().toUpperCase();
  let found = [];
  if (q) {
    const byCode = v.parcels.find((p) => p.code === q && ['ready', 'scheduled'].includes(p.status));
    const matric = byCode ? byCode.matric : q;
    found = v.parcels.filter((p) => ['ready', 'scheduled'].includes(p.status) && (p.matric === matric || p.tracking === q));
    if (!found.length) { const k = q.toLowerCase(); found = v.parcels.filter((p) => ['ready', 'scheduled'].includes(p.status) && p.recipientName.toLowerCase().includes(k)); }
    if (!c.sel.size || [...c.sel].some((id) => !found.find((p) => p.id === id))) { c.sel = new Set(byCode ? found.map((p) => p.id) : found.length === 1 ? [found[0].id] : []); }
  }
  const sel = found.filter((p) => c.sel.has(p.id));
  const total = sel.reduce((s, p) => s + p.fee, 0);
  const results = !q ? `<div class="card">${empty('key', 'Minta kod ambil daripada pelajar', 'Masukkan kod 6 digit, no. matrik atau nama untuk cari parcel.')}</div>`
    : !found.length ? `<div class="card">${empty('search', 'Tiada parcel sedia', 'Semak semula kod. Parcel mungkin belum disahkan atau sudah diambil.')}</div>`
      : `<div class="card pad list"><div class="label">${esc(found[0].recipientName)} · ${esc(found[0].matric)}</div>
        ${found.map((p) => `<label class="result ${c.sel.has(p.id) ? 'on' : ''}"><input type="checkbox" data-change="counter-sel" value="${p.id}" ${c.sel.has(p.id) ? 'checked' : ''}><div class="rm"><b>${esc(trk(p))}</b><small>${esc(p.courier)} · ${EP.sizeOf(p.size).label} · ${money(p.fee)}${p.pickup && p.status === 'scheduled' ? ' · ' + dayLabel(p.pickup.date) : ''}</small></div><div class="loc">${esc(p.location)}</div></label>`).join('')}
        <div class="field" style="margin-top:6px"><label>Kaedah bayaran</label><div class="choice-row">${EP.METHODS.map((m) => `<button type="button" class="chip ${c.method === m ? 'on' : ''}" data-act="method" data-m="${m}">${I(m === 'Tunai' ? 'wallet' : m === 'QR' ? 'scan' : 'refresh', 'sm')} ${m}</button>`).join('')}</div></div>
        ${c.method !== 'Tunai' ? `<div class="field"><label>No. rujukan</label><input class="input" data-input="ref" value="${esc(c.ref)}" placeholder="cth: rujukan resit QR / bank"></div>` : ''}
        <div class="total-bar"><span>Jumlah (${sel.length} parcel)</span><b>${money(total)}</b></div>
        <p class="err" id="counter-err"></p>
        <button class="btn btn-primary btn-lg btn-block" data-act="handover" ${sel.length ? '' : 'disabled'}>${I('check')} Terima bayaran &amp; serah parcel</button></div>`;
  return `${hello('Kaunter', 'Cari dengan kod ambil, sahkan bayaran, serahkan parcel.')}
    <div class="cols"><div>
      <form class="card counter-hero" data-form="counter"><label class="label" for="cq">Kod ambil / no. matrik / nama</label><div class="input-wrap"><input class="input big" id="cq" name="q" value="${esc(c.q)}" placeholder="cth: 482913" autocomplete="off"><button class="btn btn-primary in-btn" type="submit">${I('search', 'sm')} Cari</button></div></form>
      <div style="margin-top:14px">${results}</div></div>
      <div><div class="banner">${I('shield')}<div><b>Tips kaunter</b><br>Padankan nama pada label dengan kad matrik. Untuk QR / pindahan bank, rekod no. rujukan dari resit pelajar.</div></div></div></div>`;
}
function adminSchedule(me, v) {
  const list = v.parcels.filter((p) => p.status === 'scheduled').sort((a, b) => (a.pickup.date + a.pickup.slot).localeCompare(b.pickup.date + b.pickup.slot));
  const groups = {}; list.forEach((p) => { (groups[p.pickup.date] = groups[p.pickup.date] || []).push(p); });
  return `${hello('Jadual ambil', 'Sediakan parcel di kaunter mengikut masa pilihan pelajar.')}
    ${list.length ? Object.entries(groups).map(([d, ps]) => `<div class="section-title"><h2>${dayLabel(d)}</h2><span class="muted">${ps.length} parcel</span></div><div class="list">${ps.map((p) => parcelRow(p, `${esc(p.recipientName)} · ${esc(p.pickup.slot)} · <b>${esc(p.location)}</b>`)).join('')}</div>`).join('') : `<div class="card">${empty('cal', 'Tiada pengambilan dijadualkan', 'Bila pelajar pilih masa ambil, senarai akan muncul di sini.')}</div>`}`;
}
function adminParcels(me, v) {
  const q = ui.search.toLowerCase(), f = ui.parcelTab;
  const list = v.parcels.filter((p) => (f === 'all' || f === 'active' || f === 'done' ? (f === 'all' ? true : f === 'active' ? p.status !== 'collected' : p.status === 'collected') : p.status === f) && (!q || `${p.tracking} ${p.recipientName} ${p.matric} ${p.location}`.toLowerCase().includes(q)));
  const tabs = [['all', 'Semua'], ['arrived', 'Disemak'], ['ready', 'Sedia'], ['scheduled', 'Dijadual'], ['collected', 'Selesai']];
  return `${hello('Semua parcel', `${v.parcels.length} parcel direkodkan.`)}
    <div class="toolbar"><div class="search">${I('search')}<input class="input" data-input="search" value="${esc(ui.search)}" placeholder="Cari tracking, nama, matrik atau rak"></div></div>
    <div class="tabs" style="overflow:auto;max-width:100%">${tabs.map(([k, l]) => `<button class="tab ${f === k ? 'on' : ''}" data-act="ptab" data-tab="${k}">${l}</button>`).join('')}</div>
    ${list.length ? `<div class="list">${list.map((p) => parcelRow(p, `${esc(p.recipientName)} · ${esc(p.matric)}${p.location ? ' · ' + esc(p.location) : ''}`)).join('')}</div>` : `<div class="card">${empty('box', 'Tiada parcel', 'Cuba carian atau tapisan lain.')}</div>`}`;
}
function periodRange(k) {
  const s = new Date(); s.setHours(0, 0, 0, 0);
  if (k === 'week') s.setDate(s.getDate() - ((s.getDay() + 6) % 7));
  if (k === 'month') s.setDate(1);
  return s;
}
function periodTx(v) { const s = periodRange(ui.period); return v.transactions.filter((x) => new Date(x.at) >= s); }
function adminReports(me, v) {
  const rows = periodTx(v), sum = (m) => rows.filter((x) => !m || x.method === m).reduce((s, x) => s + x.amount, 0);
  const pname = { today: 'Hari ini', week: 'Minggu ini', month: 'Bulan ini' }[ui.period];
  return `${hello('Laporan kutipan', 'Semua bayaran yang direkod di kaunter.', `<div class="no-print" style="display:flex;gap:8px"><button class="btn btn-ghost" data-act="print">${I('print', 'sm')} Cetak / PDF</button><button class="btn btn-primary" data-act="csv">${I('download', 'sm')} CSV</button></div>`)}
    <div class="tabs no-print">${[['today', 'Hari ini'], ['week', 'Minggu ini'], ['month', 'Bulan ini']].map(([k, l]) => `<button class="tab ${ui.period === k ? 'on' : ''}" data-act="period" data-p="${k}">${l}</button>`).join('')}</div>
    <div class="money-tiles"><div class="mt main"><small>Jumlah · ${pname}</small><b>${money(sum())}</b></div><div class="mt"><small>Tunai</small><b>${money(sum('Tunai'))}</b></div><div class="mt"><small>QR</small><b>${money(sum('QR'))}</b></div><div class="mt"><small>Pindahan bank</small><b>${money(sum('Pindahan bank'))}</b></div></div>
    <div class="card" style="overflow:auto">${rows.length ? `<table class="table"><thead><tr><th>Masa</th><th>Pelajar</th><th>Parcel</th><th>Kaedah</th><th class="right">Jumlah</th></tr></thead><tbody>${rows.map((x) => `<tr><td>${fmtDate(x.at, { day: 'numeric', month: 'short' })}, ${fmtTime(x.at)}</td><td><b>${esc(x.studentName)}</b><div class="muted" style="font-size:12px">${esc(x.matric)}</div></td><td>${x.trackings.map(esc).join('<br>')}</td><td>${esc(x.method)}${x.reference ? `<div class="muted" style="font-size:12px">${esc(x.reference)}</div>` : ''}</td><td class="right"><b>${money(x.amount)}</b></td></tr>`).join('')}</tbody></table>` : empty('chart', 'Belum ada kutipan', `Tiada bayaran direkod untuk ${pname.toLowerCase()}.`)}</div>`;
}
function exportCSV() {
  const rows = periodTx(Store.v);
  const head = ['No transaksi', 'Tarikh', 'Masa', 'Nama pelajar', 'No matrik', 'Tracking', 'Kaedah', 'Rujukan', 'Jumlah (RM)', 'Direkod oleh'];
  const cell = (s) => `"${String(s == null ? '' : s).replace(/"/g, '""')}"`;
  const lines = [head, ...rows.map((x) => [x.id, fmtDate(x.at), fmtTime(x.at), x.studentName, x.matric, x.trackings.join(' / '), x.method, x.reference, x.amount.toFixed(2), x.by])].map((r) => r.map(cell).join(',')).join('\r\n');
  const a = document.createElement('a'); a.href = URL.createObjectURL(new Blob(['﻿' + lines], { type: 'text/csv;charset=utf-8' }));
  a.download = `eparcel-kutipan-${ui.period}-${isoDay(new Date())}.csv`; document.body.appendChild(a); a.click(); a.remove();
  setTimeout(() => URL.revokeObjectURL(a.href), 2000); toast('Penyata CSV dimuat turun.');
}

// ---------------------------------------------------------------- profile, help, notifications
function profilePage(me) {
  const v = Store.v;
  const info = [['Email', me.email], ['Telefon', me.phone]];
  if (me.role === 'student') info.push(['No. matrik', me.matric], ['Kolej', `${me.college}${me.block ? ', ' + me.block : ''}`]);
  if (me.role === 'courier') info.push(['Syarikat', me.company], ['ID courier', me.courierId || '—']);
  if (me.role === 'admin') info.push(['ID staf', me.staffId || '—']);
  const keys = me.passkeys || [];
  return `${hello('Profil', 'Urus akaun, keselamatan dan tetapan.')}
    <div class="cols"><div class="list" style="gap:16px">
      <div class="card pad"><div style="display:flex;gap:16px;align-items:center;margin-bottom:16px"><label style="cursor:pointer;position:relative">${avatar(me, 'xl')}<input class="sr" type="file" accept="image/*" data-change="photo"><span class="icon-btn" style="position:absolute;right:-6px;bottom:-6px;width:30px;height:30px;border-radius:10px">${I('camera', 'sm')}</span></label><div style="flex:1"><h2 style="font-size:20px">${esc(me.name)}</h2><span class="muted">${ROLE_NAME[me.role]}</span></div><button class="btn btn-ghost btn-sm" data-act="edit-profile">${I('edit', 'sm')} Edit</button></div>
        <div class="kv">${info.map(([k, val]) => `<div><small>${k}</small><b>${esc(val)}</b></div>`).join('')}</div></div>
      <div class="card pad"><div style="display:flex;justify-content:space-between;align-items:center;gap:10px;margin-bottom:6px"><div><h2 style="font-size:17px">Passkey</h2><p class="muted" style="font-size:13px">Log masuk dengan cap jari, Face ID atau PIN peranti — tanpa kata laluan.</p></div></div>
        ${keys.length ? keys.map((k) => `<div class="setting"><div style="display:flex;gap:12px;align-items:center"><div class="ti blue" style="width:40px;height:40px;border-radius:12px;display:grid;place-items:center">${I('finger', 'sm')}</div><div><b>${esc(k.name)}</b><small>Ditambah ${fmtDate(k.createdAt)}${k.lastUsed ? ' · guna ' + ago(k.lastUsed) : ''}</small></div></div><button class="btn btn-danger btn-sm" data-act="rm-passkey" data-id="${esc(k.id)}" aria-label="Buang passkey">${I('trash', 'sm')}</button></div>`).join('') : `<p class="muted" style="padding:10px 0">Belum ada passkey.</p>`}
        ${passkeySupported() ? `<button class="btn btn-soft btn-block" style="margin-top:10px" data-act="add-passkey">${I('plus', 'sm')} Tambah passkey untuk peranti ini</button>
        <p class="muted" style="font-size:12px;margin-top:10px">Passkey yang disimpan dalam iCloud Keychain, Google Password Manager atau Windows Hello akan disync ke peranti anda yang lain. Di komputer lain, pilih “Guna telefon” untuk log masuk dengan imbas QR.${Store.mode === 'local' ? ' <b>Nota:</b> mod storan browser — akaun hanya wujud dalam browser ini. Jalankan server.js untuk guna di semua peranti.' : ''}</p>` : `<p class="banner" style="margin-top:10px">${I('alert')}<span>Passkey perlukan sambungan HTTPS (atau localhost) dan browser yang menyokongnya.</span></p>`}
      </div></div>
      <div class="list" style="gap:16px">
        <div class="card pad"><h2 style="font-size:17px">Tetapan</h2>
          <div class="setting"><div><b>Bahasa</b><small>Bahasa Melayu atau English</small></div>${langSwitch()}</div>
          <div class="setting"><div><b>Mod gelap</b><small>Selesa di waktu malam</small></div><button class="switch ${prefs.theme === 'dark' ? 'on' : ''}" data-act="theme" role="switch" aria-checked="${prefs.theme === 'dark'}"><span></span></button></div>
          <div class="setting"><div><b>Notifikasi browser</b><small>Makluman walaupun tab tidak dibuka</small></div><button class="switch ${prefs.push ? 'on' : ''}" data-act="push" role="switch" aria-checked="${prefs.push}"><span></span></button></div>
        </div>
        ${me.role === 'admin' ? `<div class="card pad"><h2 style="font-size:17px">Kod jemputan staf MPK</h2><p class="muted" style="font-size:13px;margin:4px 0 12px">Beri kod ini kepada staf baharu untuk daftar akaun MPK.</p><div style="display:flex;gap:10px;align-items:center"><div class="code" style="font-size:26px;flex:1">${esc(v.settings.inviteCode || '—')}</div><button class="btn btn-ghost btn-sm" data-act="copy" data-value="${esc(v.settings.inviteCode || '')}">${I('copy', 'sm')}</button><button class="btn btn-ghost btn-sm" data-act="regen">${I('refresh', 'sm')} Baharu</button></div>
          <div class="kv" style="margin-top:14px"><div><small>Pelajar berdaftar</small><b>${v.counts.students}</b></div><div><small>Courier</small><b>${v.counts.couriers}</b></div></div></div>
          <div class="card pad list"><button class="row" data-go="unknown">${I('alert')}<div class="rm"><b>Parcel tak dikenali</b></div>${I('right', 'sm')}</button><button class="row" data-go="schedule">${I('cal')}<div class="rm"><b>Jadual ambil</b></div>${I('right', 'sm')}</button><button class="row" data-go="parcels">${I('box')}<div class="rm"><b>Semua parcel</b></div>${I('right', 'sm')}</button><button class="row" data-go="help">${I('help')}<div class="rm"><b>Bantuan</b></div>${I('right', 'sm')}</button></div>` : ''}
        <button class="btn btn-danger btn-block btn-lg" data-act="logout">${I('logout')} Log keluar</button>
      </div></div>`;
}
const FAQ = {
  student: [['Bagaimana saya tahu parcel sudah sampai?', 'Anda akan dapat notifikasi sebaik courier mendaftar parcel atas no. matrik anda, dan sekali lagi bila MPK sahkan parcel sedia diambil.'], ['Apa itu kod ambil?', 'Kod 6 digit yang unik untuk parcel anda. Tunjuk kod ini di kaunter MPK — staf akan cari parcel dan serahkan kepada anda.'], ['Perlu ke saya pilih masa ambil?', 'Digalakkan. MPK akan sediakan parcel di kaunter mengikut masa pilihan anda, jadi anda tak perlu menunggu lama.'], ['Berapa caj dan macam mana bayar?', 'Kecil RM1, sederhana RM2, besar RM3. Bayar di kaunter semasa ambil — tunai, QR atau pindahan bank.'], ['Parcel saya tak muncul?', 'Jika label rosak atau tak dapat dibaca, parcel disimpan sebagai “tak dikenali”. Masukkan nombor tracking penuh dalam kotak “Tak jumpa parcel anda?” dan tekan Tuntut. MPK akan sahkan dengan nama pada label.'], ['Kawan boleh ambilkan parcel saya?', 'Boleh — beri kod ambil anda kepada kawan dan pastikan dia bawa salinan kad matrik anda.']],
  courier: [['Macam mana nak daftar parcel?', 'Tekan Daftar, ambil gambar label dengan jelas (seluruh label dalam gambar, tiada silau). AI akan baca nombor tracking, nama dan no. matrik penerima. Pilih saiz dan tekan Daftar.'], ['AI tak dapat baca label?', 'Ambil semula gambar dengan cahaya lebih baik. Jika tracking tak terbaca, tekan Imbas barcode. Jika penerima masih tak dikenali, daftar sahaja — parcel akan disimpan di bahagian Tak dikenali dan pelajar boleh menuntutnya.'], ['Perlu tulis lokasi rak?', 'Tidak. Staf MPK akan tetapkan lokasi simpanan semasa mengesahkan parcel.']],
  admin: [['Langkah semak parcel?', 'Buka Semak parcel, bandingkan nama & no. matrik dengan label, letak parcel di rak dan masukkan lokasi, kemudian tekan Sahkan. Pelajar akan terima kod ambil.'], ['Pelajar datang tanpa kod?', 'Di Kaunter, cari dengan no. matrik atau nama. Sahkan identiti dengan kad matrik sebelum serah.'], ['Tambah staf MPK lain?', 'Kongsi kod jemputan di halaman Profil. Staf baharu pilih “Saya staf MPK” semasa daftar.'], ['Simpan penyata?', 'Buka Laporan, pilih tempoh, kemudian muat turun CSV atau cetak / simpan sebagai PDF.']]
};
function helpPage(r) {
  return `${hello('Bantuan', 'Jawapan pantas untuk soalan biasa.')}<div class="list" style="max-width:760px">${FAQ[r].map(([q, a], i) => `<details class="faq" ${i === 0 ? 'open' : ''}><summary>${q}</summary><p>${a}</p></details>`).join('')}
    <div class="banner" style="margin-top:8px">${I('phone')}<div><b>Masih perlukan bantuan?</b><br>Hubungi kaunter MPK kolej semasa waktu pejabat.</div></div></div>`;
}
function notifSheet() {
  const list = Store.v.notifications || [];
  openSheet(`<div class="sheet-head"><div><h2>Notifikasi</h2><p>${list.filter((n) => !n.read).length} belum dibaca</p></div><button class="x" data-act="close">${I('x')}</button></div>
    <div class="sheet-body" style="gap:0">${list.length ? list.map((n) => `<div class="notif ${n.read ? '' : 'unread'}" ${n.parcelId ? `data-act="parcel" data-id="${n.parcelId}" style="cursor:pointer"` : ''}><div class="ni">${I('bell', 'sm')}</div><div style="flex:1"><b>${esc(n.title)}</b><p>${esc(n.body)}</p><time>${ago(n.at)}</time></div></div>`).join('') : empty('bell', 'Tiada notifikasi', 'Kemas kini parcel akan muncul di sini.')}</div>`);
  if (list.some((n) => !n.read)) Store.act('markRead').then(() => { const d = document.querySelector('.icon-btn .dot'); if (d) d.remove(); }).catch(() => {});
}
function editProfileSheet() {
  const me = Store.v.me;
  openSheet(`<div class="sheet-head"><div><h2>Edit profil</h2></div><button class="x" data-act="close">${I('x')}</button></div>
    <form class="sheet-body" data-form="profile">
      <div class="field"><label>Nama penuh</label><input class="input" name="name" value="${esc(me.name)}" required></div>
      <div class="field"><label>No. telefon</label><input class="input" name="phone" type="tel" value="${esc(me.phone)}" required></div>
      ${me.role === 'student' ? `<div class="grid2"><div class="field"><label>Kolej</label><select class="select" name="college">${Object.keys(EP.COLLEGES).map((c) => `<option value="${esc(c)}" ${me.college === c ? 'selected' : ''}>${c}</option>`).join('')}</select></div><div class="field"><label>Blok</label><input class="input" name="block" value="${esc(me.block || '')}"></div></div>` : ''}
      ${me.role === 'courier' ? `<div class="field"><label>Syarikat</label><select class="select" name="company">${EP.COURIERS.map((c) => `<option value="${esc(c)}" ${me.company === c ? 'selected' : ''}>${c}</option>`).join('')}</select></div>` : ''}
      <p class="err" id="sheet-err"></p><button class="btn btn-primary btn-lg btn-block" type="submit">Simpan</button></form>`);
}
function passkeyPromptSheet() {
  openSheet(`<div class="sheet-head"><div><h2>Log masuk lebih pantas?</h2></div><button class="x" data-act="close">${I('x')}</button></div>
    <div class="sheet-body"><div class="empty" style="padding:10px"><div class="em">${I('finger', 'lg')}</div><b>Aktifkan passkey</b><p>Guna cap jari, Face ID atau PIN peranti untuk log masuk lain kali. Lebih selamat daripada kata laluan, dan boleh disync ke peranti anda yang lain.</p></div></div>
    <div class="sheet-foot"><button class="btn btn-ghost" data-act="close">Nanti</button><button class="btn btn-primary" data-act="add-passkey">${I('finger', 'sm')} Aktifkan</button></div>`);
}

// ---------------------------------------------------------------- sheets
function openSheet(html) {
  $sheet.innerHTML = `<div class="backdrop" data-act="backdrop"><div class="sheet" role="dialog" aria-modal="true">${html}</div></div>`;
  const f = $sheet.querySelector('input:not([type=hidden]):not(.sr), select'); if (f && window.matchMedia('(min-width:821px)').matches) setTimeout(() => f.focus(), 60);
}
function closeSheet() { Scanner.stop(); $sheet.innerHTML = ''; }
document.addEventListener('keydown', (e) => { if (e.key === 'Escape' && $sheet.innerHTML) closeSheet(); });

// ---------------------------------------------------------------- barcode scanner
const ZXING_SRC = ['vendor/zxing.min.js', 'https://cdn.jsdelivr.net/npm/@zxing/library@0.21.3/umd/index.min.js', 'https://unpkg.com/@zxing/library@0.21.3/umd/index.min.js'];
const WANT = ['code_128', 'code_39', 'code_93', 'ean_13', 'ean_8', 'upc_a', 'upc_e', 'itf', 'codabar', 'qr_code', 'data_matrix', 'pdf417'];
function loadScript(src) { return new Promise((ok, bad) => { const s = document.createElement('script'); s.src = src; s.async = true; s.onload = ok; s.onerror = () => { s.remove(); bad(); }; document.head.appendChild(s); }); }
const Scanner = {
  stream: null, timer: null, engine: null, busy: false,
  async getEngine() {
    if (this.engine) return this.engine;
    if ('BarcodeDetector' in window) {
      try {
        const sup = await window.BarcodeDetector.getSupportedFormats();
        const formats = WANT.filter((f) => sup.includes(f));
        if (formats.length) { const d = new window.BarcodeDetector({ formats }); return (this.engine = { name: 'native', detect: async (src) => (await d.detect(src)).map((b) => b.rawValue) }); }
      } catch {}
    }
    if (!window.ZXing) { for (const src of ZXING_SRC) { try { await loadScript(src); if (window.ZXing) break; } catch {} } }
    if (!window.ZXing) throw new Error('Pengimbas tidak dapat dimuatkan. Semak sambungan internet atau taip nombor tracking.');
    const Z = window.ZXing, hints = new Map();
    hints.set(Z.DecodeHintType.POSSIBLE_FORMATS, [Z.BarcodeFormat.CODE_128, Z.BarcodeFormat.CODE_39, Z.BarcodeFormat.CODE_93, Z.BarcodeFormat.EAN_13, Z.BarcodeFormat.EAN_8, Z.BarcodeFormat.UPC_A, Z.BarcodeFormat.ITF, Z.BarcodeFormat.CODABAR, Z.BarcodeFormat.QR_CODE, Z.BarcodeFormat.DATA_MATRIX, Z.BarcodeFormat.PDF_417]);
    hints.set(Z.DecodeHintType.TRY_HARDER, true);
    const reader = new Z.MultiFormatReader(); reader.setHints(hints);
    const canvas = document.createElement('canvas'), ctx = canvas.getContext('2d', { willReadFrequently: true });
    return (this.engine = {
      name: 'zxing',
      detect: async (src) => {
        const w = src.videoWidth || src.naturalWidth || src.width, h = src.videoHeight || src.naturalHeight || src.height;
        const crop = src.videoWidth ? { x: w * 0.08, y: h * 0.25, w: w * 0.84, h: h * 0.5 } : { x: 0, y: 0, w, h };
        const s = Math.min(1, 1100 / crop.w); canvas.width = Math.round(crop.w * s); canvas.height = Math.round(crop.h * s);
        ctx.drawImage(src, crop.x, crop.y, crop.w, crop.h, 0, 0, canvas.width, canvas.height);
        try { const lum = new Z.HTMLCanvasElementLuminanceSource(canvas); return [reader.decode(new Z.BinaryBitmap(new Z.HybridBinarizer(lum))).getText()]; }
        catch { return []; } finally { reader.reset(); }
      }
    });
  },
  async open(onCode) {
    this.onCode = onCode;
    openSheet(`<div class="sheet-head"><div><h2>Imbas barcode</h2><p>Letakkan barcode atau QR dalam kotak.</p></div><button class="x" data-act="close">${I('x')}</button></div>
      <div class="sheet-body scanner"><div style="position:relative"><video id="scan-video" playsinline muted></video>
        <div style="position:absolute;left:8%;right:8%;top:25%;bottom:25%;border:3px solid #fff;border-radius:14px;box-shadow:0 0 0 999px #0006"></div>
        <div id="scan-line" style="position:absolute;left:10%;right:10%;top:50%;height:2px;background:#ff4d5e;box-shadow:0 0 12px #ff4d5e"></div></div>
        <p class="muted" id="scan-status" style="text-align:center;font-size:14px">Menghidupkan kamera…</p>
        <div class="choice-row" style="justify-content:center"><button class="chip hidden" id="torch" data-act="torch">${I('flash', 'sm')} Lampu</button>
        <label class="chip">${I('image', 'sm')} Ambil gambar barcode<input class="sr" type="file" accept="image/*" capture="environment" data-change="scan-photo"></label>
        <button class="chip" data-act="close">${I('keyboard', 'sm')} Taip manual</button></div></div>`);
    const status = (t) => { const el = document.getElementById('scan-status'); if (el) el.textContent = t; };
    try {
      if (!navigator.mediaDevices || !navigator.mediaDevices.getUserMedia) throw Object.assign(new Error(), { name: 'NoCamera' });
      const engineP = this.getEngine(); engineP.catch(() => {});
      this.stream = await navigator.mediaDevices.getUserMedia({ audio: false, video: { facingMode: { ideal: 'environment' }, width: { ideal: 1920 }, height: { ideal: 1080 } } });
      const video = document.getElementById('scan-video'); if (!video) return this.stop();
      video.srcObject = this.stream; await video.play();
      const track = this.stream.getVideoTracks()[0];
      try { const cap = track.getCapabilities ? track.getCapabilities() : {}; if (cap.torch) document.getElementById('torch').classList.remove('hidden'); if (cap.focusMode && cap.focusMode.includes('continuous')) await track.applyConstraints({ advanced: [{ focusMode: 'continuous' }] }); } catch {}
      const engine = await engineP;
      status('Mengimbas… pastikan cahaya mencukupi');
      const tick = async () => {
        if (!this.stream) return;
        if (!this.busy && video.readyState >= 2) {
          this.busy = true;
          try { const codes = await engine.detect(video); if (codes.length && codes[0]) return this.found(codes[0]); } catch {}
          this.busy = false;
        }
        this.timer = setTimeout(tick, engine.name === 'native' ? 120 : 200);
      };
      tick();
    } catch (e) {
      this.stop(false);
      const msg = e.name === 'NotAllowedError' ? 'Akses kamera ditolak. Benarkan kamera dalam tetapan browser, atau ambil gambar barcode.'
        : e.name === 'NotFoundError' || e.name === 'NoCamera' ? 'Kamera tidak dijumpai. Ambil gambar barcode atau taip manual.'
          : !window.isSecureContext ? 'Kamera perlukan HTTPS. Buka e-Parcel melalui https:// atau ambil gambar barcode.'
            : e.message || 'Kamera tidak dapat dibuka.';
      status(msg);
    }
  },
  async fromPhoto(file) {
    const status = (t) => { const el = document.getElementById('scan-status'); if (el) el.textContent = t; };
    try {
      status('Membaca gambar…');
      const engine = await this.getEngine();
      const img = await createImageBitmap(file);
      let codes = await engine.detect(img).catch(() => []);
      if (codes.length) this.found(codes[0]); else status('Barcode tidak dikesan. Cuba gambar lebih dekat & jelas, atau taip manual.');
    } catch (e) { status(e.message || 'Gambar tidak dapat dibaca.'); }
  },
  found(code) {
    if (navigator.vibrate) navigator.vibrate(80);
    try { const a = new (window.AudioContext || window.webkitAudioContext)(), o = a.createOscillator(), g = a.createGain(); o.frequency.value = 1150; g.gain.value = 0.08; o.connect(g); g.connect(a.destination); o.start(); o.stop(a.currentTime + 0.09); } catch {}
    const cb = this.onCode; this.onCode = null; closeSheet(); if (cb) cb(String(code).trim());
  },
  torch() { try { const t = this.stream.getVideoTracks()[0]; this.torchOn = !this.torchOn; t.applyConstraints({ advanced: [{ torch: this.torchOn }] }); } catch {} },
  stop() { clearTimeout(this.timer); this.busy = false; if (this.stream) { this.stream.getTracks().forEach((t) => t.stop()); this.stream = null; } }
};
function compressImage(file, max = 1000, q = 0.72) {
  return new Promise((ok, bad) => {
    const url = URL.createObjectURL(file), img = new Image();
    img.onload = () => { const s = Math.min(1, max / Math.max(img.width, img.height)), c = document.createElement('canvas'); c.width = Math.round(img.width * s); c.height = Math.round(img.height * s); c.getContext('2d').drawImage(img, 0, 0, c.width, c.height); URL.revokeObjectURL(url); ok(c.toDataURL('image/jpeg', q)); };
    img.onerror = () => { URL.revokeObjectURL(url); bad(new Error('Gambar tidak dapat dibaca.')); };
    img.src = url;
  });
}

// ---------------------------------------------------------------- events
const errMsg = (e) => (e && (e.userFacing || e.name === 'Error') && e.message) || 'Sesuatu tidak kena. Cuba lagi.';
function showErr(id, e) { const el = document.getElementById(id); if (el) el.textContent = typeof e === 'string' ? e : errMsg(e); else toast(errMsg(e), false); }
async function busy(btn, fn) {
  if (ui.busy) return; ui.busy = true; const old = btn && btn.innerHTML; if (btn) { btn.disabled = true; btn.innerHTML = 'Sila tunggu…'; }
  try { await fn(); } finally { ui.busy = false; if (btn && btn.isConnected) { btn.disabled = false; btn.innerHTML = old; } }
}
function passkeyError(e) {
  if (e && (e.name === 'NotAllowedError' || e.name === 'AbortError')) return 'Passkey dibatalkan.';
  if (e && e.name === 'InvalidStateError') return 'Peranti ini sudah ada passkey untuk akaun anda.';
  if (e && e.name === 'SecurityError') return 'Passkey perlukan HTTPS dan domain yang sah.';
  return errMsg(e);
}

document.addEventListener('click', async (e) => {
  const g = e.target.closest('[data-go]'); if (g) { e.preventDefault(); return go(g.dataset.go); }
  const el = e.target.closest('[data-act]'); if (!el) return;
  const a = el.dataset.act, d = el.dataset;
  if (a === 'backdrop') { if (e.target === el) closeSheet(); return; }
  if (a === 'close') return closeSheet();
  if (a === 'google-role') { ui.authRole = d.role; return render(); }
  if (a === 'google-back') { ui.authView = 'login'; ui.signupRole = null; ui.googleCredential = ''; ui.googleIdentity = null; return render(); }
  if (a === 'auth-view') { ui.authView = d.view; ui.signupRole = null; return render(); }
  if (a === 'signup-as') { ui.authView = 'signup'; ui.signupRole = d.role || null; ui.college = ''; return render(); }
  if (a === 'passkey-login') return busy(el, async () => { try { await Store.passkeyLogin(); go('home'); toast(`Selamat datang, ${first(Store.v.me.name)}!`); } catch (err) { showErr('auth-err', passkeyError(err)); } });
  if (a === 'set-lang') { I18N.set(d.l); closeSheet(); render(); return toast(d.l === 'en' ? 'Language set to English.' : 'Bahasa ditukar kepada Bahasa Melayu.'); }
  if (a === 'theme') { prefs.theme = prefs.theme === 'dark' ? 'light' : 'dark'; document.documentElement.dataset.theme = prefs.theme; savePrefs(); return render(); }
  if (a === 'push') {
    if (!prefs.push) { if (!('Notification' in window)) return toast('Browser ini tidak menyokong notifikasi.', false); const p = await Notification.requestPermission(); if (p !== 'granted') return toast('Notifikasi tidak dibenarkan oleh browser.', false); }
    prefs.push = !prefs.push; savePrefs(); render(); return toast(prefs.push ? 'Notifikasi browser dihidupkan.' : 'Notifikasi browser dimatikan.');
  }
  if (a === 'notifs') return notifSheet();
  if (a === 'parcel') return parcelSheet(d.id);
  if (a === 'book') return bookSheet(d.id);
  if (a === 'verify') return verifySheet(d.id);
  if (a === 'manage-unknown') return unknownSheet(d.id);
  if (a === 'claim') return busy(el, async () => { try { await Store.act('claimParcel', { id: d.id, tracking: d.tracking }); closeSheet(); render(); toast('Tuntutan dihantar. MPK akan sahkan.'); } catch (err) { showErr('sheet-err', err); } });
  if (a === 'fill') { const i = el.closest('form').querySelector(`[name=${d.target}]`); i.value = d.value; return i.focus(); }
  if (a === 'ptab') { ui.parcelTab = d.tab; return render(); }
  if (a === 'period') { ui.period = d.p; return render(); }
  if (a === 'csv') return exportCSV();
  if (a === 'print') return window.print();
  if (a === 'edit-profile') return editProfileSheet();
  if (a === 'logout') { await Store.logout(); ui.reg = null; location.hash = ''; render(); return toast('Anda telah log keluar.'); }
  if (a === 'copy') { try { await navigator.clipboard.writeText(d.value); toast('Kod disalin.'); } catch { toast('Salin secara manual: ' + d.value); } return; }
  if (a === 'regen') { await Store.act('regenInvite'); render(); return toast('Kod jemputan baharu dijana.'); }
  if (a === 'add-passkey') return busy(el, async () => { try { await Store.addPasskey(deviceName()); closeSheet(); render(); toast('Passkey diaktifkan untuk ' + deviceName() + '.'); } catch (err) { toast(passkeyError(err), false); } });
  if (a === 'rm-passkey') { if (!confirm(I18N.tr('Buang passkey ini? Anda masih boleh log masuk dengan kata laluan.'))) return; await Store.act('removePasskey', { id: d.id }); render(); return toast('Passkey dibuang.'); }
  if (a === 'to-counter') { ui.counter = { q: d.code, sel: new Set(), method: 'Tunai', ref: '' }; closeSheet(); return go('counter'); }
  if (a === 'method') { ui.counter.method = d.m; return render(); }
  if (a === 'handover') {
    const ids = [...ui.counter.sel], total = Store.v.parcels.filter((p) => ui.counter.sel.has(p.id)).reduce((s, p) => s + p.fee, 0);
    return busy(el, async () => { try { const r = await Store.act('handover', { ids, method: ui.counter.method, amount: total, reference: ui.counter.ref }); ui.counter = { q: '', sel: new Set(), method: 'Tunai', ref: '' }; render(); toast(`Selesai! ${ids.length} parcel diserahkan · ${money(r.tx.amount)} (${r.tx.method}).`); } catch (err) { showErr('counter-err', err); } });
  }
  if (a === 'scan') return Scanner.open((code) => { const t = EP.normTracking(code); if (!t) return toast('Kod diimbas bukan nombor tracking. Cuba barcode lain pada label.', false); if (ui.reg.result) { ui.reg.result.tracking = t; ui.reg.result.bc = true; } render(); toast('Barcode diimbas: ' + t); });
  if (a === 'torch') return Scanner.torch();
  if (a === 'reg-size') { ui.reg.size = d.size; return render(); }
  if (a === 'reg-next') { ui.reg = freshReg(); return render(); }
});

document.addEventListener('input', (e) => {
  const t = e.target;
  if (t.dataset.reg) {
    ui.reg[t.dataset.reg] = t.value;
    return;
  }
  if (t.dataset.input === 'search') { ui.search = t.value; const pos = t.selectionStart; render(); const n = document.querySelector('[data-input=search]'); if (n) { n.focus(); n.setSelectionRange(pos, pos); } return; }
  if (t.dataset.input === 'ref') ui.counter.ref = t.value;
});

document.addEventListener('change', async (e) => {
  const t = e.target, c = t.dataset.change;
  if (t.closest('.sheet') && (t.type === 'radio' || t.type === 'checkbox')) {
    t.closest('.field, .sheet-body').querySelectorAll(`input[name="${t.name}"]`).forEach((i) => { const l = i.closest('.chip, .choice-card, .result'); if (l) l.classList.toggle('on', i.checked); });
  }
  if (c === 'college') { ui.college = t.value; const f = t.form, keep = Object.fromEntries(new FormData(f)); render(); const nf = document.querySelector('[data-form=signup]'); Object.entries(keep).forEach(([k, val]) => { const i = nf.elements[k]; if (i && k !== 'block') i.value = val; }); return; }
  if (c === 'counter-sel') { t.checked ? ui.counter.sel.add(t.value) : ui.counter.sel.delete(t.value); return render(); }
  if (c === 'reg-photo' && t.files[0]) return readLabel(t.files[0]);
  if (c === 'photo' && t.files[0]) { try { const photo = await compressImage(t.files[0], 320, 0.8); const me = Store.v.me; await Store.act('updateProfile', { name: me.name, phone: me.phone, photo }); render(); toast('Gambar profil dikemas kini.'); } catch (err) { toast(errMsg(err), false); } return; }
  if (c === 'scan-photo' && t.files[0]) return Scanner.fromPhoto(t.files[0]);
});

document.addEventListener('submit', async (e) => {
  const f = e.target, k = f.dataset.form; if (!k) return; e.preventDefault();
  const data = Object.fromEntries(new FormData(f)), btn = f.querySelector('[type=submit]');
  if (k === 'login') return busy(btn, async () => { try { await Store.login(data.id, data.password); go('home'); toast(`Selamat datang, ${first(Store.v.me.name)}!`); } catch (err) { showErr('auth-err', err); } });
  if (k === 'signup') return busy(btn, async () => {
    try {
      if (!ui.googleCredential || !ui.signupRole) EP.fail('Sahkan akaun Google dahulu.');
      await Store.googleSignup(ui.googleCredential, data, ui.signupRole);
      ui.googleCredential = ''; ui.googleIdentity = null; ui.authView = 'login'; ui.signupRole = null;
      go('home'); toast('Akaun Google berjaya didaftarkan!');
      if (passkeySupported()) setTimeout(passkeyPromptSheet, 500);
    }
    catch (err) { showErr('auth-err', err); }
  });
  if (k === 'book') return busy(btn, async () => {
    const ids = new FormData(f).getAll('ids');
    try { if (!ids.length) throw Object.assign(new Error('Pilih sekurang-kurangnya satu parcel.'), { userFacing: true }); await Store.act('schedulePickup', { ids, date: data.date, slot: data.slot }); closeSheet(); render(); toast(`Masa ambil disahkan: ${dayLabel(data.date)}, ${data.slot}.`); } catch (err) { showErr('sheet-err', err); }
  });
  if (k === 'verify') return busy(btn, async () => {
    const size = data.size, fee = EP.sizeOf(size).fee;
    try { const r = await Store.act('verifyParcel', { id: data.id, location: data.location, size, fee }); closeSheet(); render(); toast(`Disahkan. Kod ambil ${r.code} dihantar kepada pelajar.`); } catch (err) { showErr('sheet-err', err); }
  });
  if (k === 'unknown') return busy(btn, async () => {
    try { await Store.act('shelveUnknown', { id: data.id, location: data.location }); if (data.matric) await Store.act('assignOwner', { id: data.id, matric: data.matric, tracking: data.tracking }); closeSheet(); render(); toast(data.matric ? 'Pemilik ditetapkan — parcel dipindah ke Semak parcel.' : 'Lokasi disimpan.'); } catch (err) { showErr('sheet-err', err); }
  });
  if (k === 'find') return busy(btn, async () => {
    try { const r = await Store.act('lookupUnknown', { tracking: data.tracking }); findSheet(data.tracking, r); } catch (err) { showErr('find-err', err); }
  });
  if (k === 'profile') return busy(btn, async () => { try { await Store.act('updateProfile', data); closeSheet(); render(); toast('Profil disimpan.'); } catch (err) { showErr('sheet-err', err); } });
  if (k === 'counter' || k === 'quick-counter') { ui.counter = { q: data.q || '', sel: new Set(), method: 'Tunai', ref: '' }; if (k === 'quick-counter') return go('counter'); return render(); }
  if (k === 'reg') return busy(btn, async () => {
    const r = ui.reg, res = r.result || {};
    const p = { tracking: res.tracking || null, courier: r.courier || Store.v.me.company, size: r.size, labelPhoto: r.photo, extracted: res.match ? { ...res.extracted, matric: res.match.matric } : res.extracted, source: res.source || (res.bc ? 'barcode' : 'tiada') };
    try { const out = await Store.act('addParcel', p); r.done = { tracking: p.tracking, name: out.recipient ? out.recipient.name : '', status: out.status }; render(); window.scrollTo(0, 0); } catch (err) { showErr('reg-err', err); }
  });
});

function afterRender(page) {
  if (page === 'counter') { const i = document.getElementById('cq'); if (i && !ui.counter.q && window.matchMedia('(min-width:821px)').matches) i.focus(); }
}

// ---------------------------------------------------------------- boot
(async function boot() {
  try { await Store.init(); } catch (e) { console.error(e); }
  render();
  if ('serviceWorker' in navigator && location.protocol === 'https:') { /* offline shell could be added here */ }
})();
