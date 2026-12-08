/* e-Parcel core — shared by the browser app (local mode) and server.js (server mode).
   Pure data rules: no DOM, no storage. */
(function (root, factory) {
  if (typeof module === 'object' && module.exports) module.exports = factory();
  else root.EP = factory();
})(typeof self !== 'undefined' ? self : this, function () {
  'use strict';
  const cryptoObj = globalThis.crypto || (typeof require === 'function' ? require('crypto').webcrypto : null);

  // ---------- reference data ----------
  const SIZES = [
    { key: 'kecil', label: 'Kecil', hint: 'Sampul / kotak kecil', fee: 1 },
    { key: 'sederhana', label: 'Sederhana', hint: 'Kotak kasut', fee: 2 },
    { key: 'besar', label: 'Besar', hint: 'Kotak besar / berat', fee: 3 }
  ];
  const SLOTS = ['9:00 – 12:00 pagi', '2:00 – 5:00 petang', '8:00 – 10:00 malam'];
  const COURIERS = ['J&T Express', 'Shopee Express', 'Pos Laju', 'Ninja Van', 'DHL eCommerce', 'Flash Express', 'City-Link', 'Lazada Logistics', 'Lain-lain'];
  const COLLEGES = { 'KOSASS': ['Raja Udang', 'Seladang', 'Rusa', 'Merpati', 'Rajawali', 'Enggang'], 'Kolej lain': [] };
  const METHODS = ['Tunai', 'QR', 'Pindahan bank'];
  const STATUS = {
    unknown: { label: 'Pemilik tak dikenali', step: 0 },
    arrived: { label: 'Sedang disemak', step: 0 },
    ready: { label: 'Sedia diambil', step: 1 },
    scheduled: { label: 'Dijadualkan', step: 2 },
    collected: { label: 'Selesai', step: 3 }
  };
  const STEPS = ['Tiba di kolej', 'Disahkan MPK', 'Dijadualkan', 'Sudah diambil'];

  // ---------- helpers ----------
  const now = () => new Date().toISOString();
  const rand = (n) => { const a = new Uint8Array(n); cryptoObj.getRandomValues(a); return a; };
  const hex = (a) => Array.from(a, (b) => b.toString(16).padStart(2, '0')).join('');
  const rid = (p = '') => p + hex(rand(6));
  const clean = (s) => String(s == null ? '' : s).trim();
  const lower = (s) => clean(s).toLowerCase();
  const upper = (s) => clean(s).toUpperCase().replace(/\s+/g, '');
  const digits = (s) => clean(s).replace(/\D/g, '');
  function fail(msg) { const e = new Error(msg); e.userFacing = true; throw e; }
  function need(v, msg) { if (!clean(v)) fail(msg); return clean(v); }
  const sizeOf = (k) => SIZES.find((s) => s.key === k) || SIZES[0];

  function emptyDb() {
    return { schema: 1, users: [], parcels: [], transactions: [], notifications: [], settings: { inviteCode: null }, rev: 0 };
  }

  function publicUser(u) {
    if (!u) return null;
    const { hash, salt, passkeys, ...rest } = u;
    return { ...rest, passkeys: (passkeys || []).map(({ id, name, createdAt, lastUsed }) => ({ id, name, createdAt, lastUsed })) };
  }

  function findByLogin(db, id) {
    const v = clean(id); if (!v) return null;
    const l = v.toLowerCase(), u = upper(v), d = digits(v);
    return db.users.find((x) => x.email === l || (x.matric && x.matric === u) || (d.length >= 9 && digits(x.phone) === d) || (x.courierId && x.courierId === u)) || null;
  }

  function notify(db, target, title, body, parcelId) {
    const ids = target.userId ? [target.userId] : db.users.filter((u) => u.role === target.role).map((u) => u.id);
    ids.forEach((userId) => db.notifications.unshift({ id: rid('N'), userId, title, body, parcelId: parcelId || null, at: now(), read: false }));
    if (db.notifications.length > 800) db.notifications.length = 800;
  }

  function newCode(db) {
    let c;
    do { c = String(100000 + (new Uint32Array(rand(4).buffer)[0] % 900000)); }
    while (db.parcels.some((p) => p.code === c && p.status !== 'collected'));
    return c;
  }

  function parcelId(db) {
    const d = new Date();
    const ymd = String(d.getFullYear()).slice(2) + String(d.getMonth() + 1).padStart(2, '0') + String(d.getDate()).padStart(2, '0');
    let id; do { id = `EP${ymd}-${hex(rand(2)).toUpperCase()}`; } while (db.parcels.some((p) => p.id === id));
    return id;
  }

  const studentFor = (db, matric) => db.users.find((u) => u.role === 'student' && u.matric === matric) || null;
  const touch = (db) => { db.rev = (db.rev || 0) + 1; };
  function role(actor, r) { if (!actor) fail('Sila log masuk semula.'); if (r && actor.role !== r) fail('Anda tiada akses untuk tindakan ini.'); }

  // ---------- label reading ----------
  const normTracking = (t) => { const v = upper(t).replace(/[^A-Z0-9]/g, ''); return v.length >= 8 ? v : ''; };
  const COURIER_HINTS = [[/J\s*&\s*T|JTE?\d|J&T/i, 'J&T Express'], [/SHOPEE|SPXMY/i, 'Shopee Express'], [/POS\s*LAJU|POSLAJU|\bE[A-Z]\d{9}MY\b/i, 'Pos Laju'], [/NINJA|NJV/i, 'Ninja Van'], [/DHL/i, 'DHL eCommerce'], [/FLASH/i, 'Flash Express'], [/CITY-?LINK/i, 'City-Link'], [/LAZADA|LEX/i, 'Lazada Logistics']];
  /** Heuristic parser for raw OCR text of a Malaysian shipping label. */
  function parseLabelText(text) {
    const raw = String(text || ''), T = raw.toUpperCase();
    const out = { tracking: '', name: '', matric: '', phone: '', courier: '' };
    const tr = T.match(/\b(JTE?\d{9,15}|SPXMY\d{9,15}|NJV[A-Z0-9]{8,14}|E[A-Z]\d{9}MY|[A-Z]{2,5}\d{9,15}[A-Z]{0,2})\b/) || T.replace(/\s+(?=\d)/g, '').match(/\b(JTE?\d{9,15})\b/);
    if (tr) out.tracking = tr[1];
    const mt = T.match(/(?:MATRI[CK]|MATRIK|NO\.?\s*MAT)[^A-Z0-9]{0,6}(GS\d{5}|\d{6})/) || T.match(/\((GS\d{5}|\d{6})\)/) || T.match(/\b(GS\d{5})\b/);
    if (mt) out.matric = mt[1];
    const ph = raw.match(/(?:\+?6)?0?1\d[\s-]?\d{3,4}[\s-]?\d{4}/);
    if (ph) out.phone = ph[0].replace(/\s+/g, ' ');
    const lines = raw.split(/\r?\n/).map((l) => l.trim()).filter(Boolean);
    for (let i = 0; i < lines.length; i++) {
      const m = lines[i].match(/^(?:TO|KEPADA|PENERIMA|RECIPIENT|RECEIVER|NAMA|NAME)\s*[:.]?\s*(.*)$/i);
      if (m) { const cand = (m[1] || lines[i + 1] || '').replace(/\(.*?\)/g, '').replace(/[^A-Za-z@'\/ .-]/g, ' ').replace(/\s+/g, ' ').trim(); if (cand.split(' ').length >= 2) { out.name = cand; break; } }
    }
    const c = COURIER_HINTS.find(([re]) => re.test(raw)); if (c) out.courier = c[1];
    return out;
  }
  const nameKey = (s) => lower(s).replace(/\b(bin|binti|bt|bte|a\/l|a\/p)\b/g, ' ').replace(/[^a-z ]/g, ' ').replace(/\s+/g, ' ').trim();
  /** Find the registered student a label belongs to: matric → phone → unique exact name. */
  function matchRecipient(db, ex) {
    if (!ex) return null;
    const studs = db.users.filter((u) => u.role === 'student');
    const m = upper(ex.matric); if (m) { const s = studs.find((u) => u.matric === m); if (s) return s; }
    const d = digits(ex.phone).replace(/^6/, ''); if (d.length >= 9) { const s = studs.filter((u) => digits(u.phone).replace(/^6/, '').slice(-9) === d.slice(-9)); if (s.length === 1) return s[0]; }
    const n = nameKey(ex.name); if (n.split(' ').length >= 2) { const s = studs.filter((u) => nameKey(u.name) === n); if (s.length === 1) return s[0]; }
    return null;
  }

  // ---------- accounts ----------
  /** p: {role,name,email,phone,matric,college,block,company,courierId,invite,hash,salt} — hash computed by caller */
  function createUser(db, p) {
    const r = p.role;
    if (!['student', 'courier', 'admin'].includes(r)) fail('Pilih jenis akaun.');
    const u = { id: rid('U'), role: r, name: need(p.name, 'Masukkan nama penuh.'), email: lower(need(p.email, 'Masukkan email.')), phone: need(p.phone, 'Masukkan nombor telefon.'), createdAt: now(), hash: p.hash, salt: p.salt, passkeys: [], photo: null };
    if (!/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(u.email)) fail('Format email tidak sah.');
    if (digits(u.phone).length < 9) fail('Nombor telefon tidak lengkap.');
    if (db.users.some((x) => x.email === u.email)) fail('Email ini sudah didaftarkan. Cuba log masuk.');
    if (r === 'student') {
      u.matric = upper(need(p.matric, 'Masukkan nombor matrik.'));
      if (db.users.some((x) => x.matric === u.matric)) fail('Nombor matrik ini sudah ada akaun.');
      u.college = need(p.college, 'Pilih kolej.');
      u.block = clean(p.block);
      if (u.college === 'KOSASS' && !u.block) fail('Pilih blok kediaman.');
    }
    if (r === 'courier') {
      u.company = need(p.company, 'Pilih syarikat courier.');
      u.courierId = upper(p.courierId) || null;
    }
    if (r === 'admin') {
      const hasAdmin = db.users.some((x) => x.role === 'admin');
      if (hasAdmin && clean(p.invite).toUpperCase() !== db.settings.inviteCode) fail('Kod jemputan MPK tidak sah. Minta kod daripada admin MPK sedia ada.');
      u.staffId = upper(p.staffId) || null;
      if (!db.settings.inviteCode) db.settings.inviteCode = hex(rand(3)).toUpperCase();
    }
    db.users.push(u);
    if (r === 'student') {
      const waiting = db.parcels.filter((x) => x.matric === u.matric && x.status !== 'collected').length;
      notify(db, { userId: u.id }, 'Selamat datang ke e-Parcel 👋', waiting ? `${waiting} parcel sudah menunggu anda.` : 'Kami akan maklumkan sebaik parcel anda tiba di kolej.');
    }
    touch(db);
    return u;
  }

  // ---------- actions (db, actor, payload) ----------
  const actions = {
    updateProfile(db, me, p) {
      role(me);
      const u = db.users.find((x) => x.id === me.id);
      u.name = need(p.name, 'Nama tidak boleh kosong.');
      u.phone = need(p.phone, 'Nombor telefon tidak boleh kosong.');
      if (u.role === 'student') { if (p.college) u.college = clean(p.college); u.block = clean(p.block); }
      if (u.role === 'courier' && p.company) u.company = clean(p.company);
      if (p.photo !== undefined) u.photo = p.photo || null;
      touch(db); return { ok: true };
    },

    /** Courier never types details: payload comes from the label scan.
        p: { tracking|null, courier, size, labelPhoto, extracted:{name,matric,phone}, source } */
    addParcel(db, me, p) {
      role(me, 'courier');
      if (!p.labelPhoto) fail('Ambil gambar label parcel dahulu.');
      const tracking = normTracking(p.tracking);
      if (tracking && db.parcels.some((x) => x.tracking === tracking)) fail('Parcel dengan tracking ini sudah didaftarkan.');
      const ex = p.extracted || {};
      const stu = matchRecipient(db, ex);
      const size = sizeOf(p.size);
      const known = !!stu;
      const parcel = {
        id: parcelId(db), tracking: tracking || null, courier: clean(p.courier) || me.company || 'Lain-lain',
        matric: stu ? stu.matric : '', recipientName: stu ? stu.name : (clean(ex.name) || 'Tidak dikenali'),
        recipientPhone: stu ? stu.phone : clean(ex.phone),
        extracted: { name: clean(ex.name), matric: upper(ex.matric), phone: clean(ex.phone) }, scanSource: clean(p.source) || 'tiada',
        size: size.key, fee: size.fee, labelPhoto: p.labelPhoto, note: '',
        status: known ? 'arrived' : 'unknown', location: '', code: '', pickup: null, payment: null,
        createdAt: now(), createdBy: me.id, courierName: me.name,
        history: [{ status: known ? 'arrived' : 'unknown', at: now(), by: me.name }]
      };
      db.parcels.unshift(parcel);
      if (known) {
        notify(db, { userId: stu.id }, 'Parcel anda tiba di kolej 📦', `${parcel.courier} · ${tracking}. MPK sedang menyemak — kami maklumkan bila sedia diambil.`, parcel.id);
        notify(db, { role: 'admin' }, 'Parcel baharu perlu disemak', `${parcel.courier} · ${tracking} untuk ${parcel.recipientName} (${parcel.matric})`, parcel.id);
      } else {
        notify(db, { role: 'admin' }, 'Parcel tanpa pemilik dikenal pasti', `${parcel.courier} · ${tracking || 'tracking tidak terbaca'} — disimpan di bahagian Tak dikenali.`, parcel.id);
      }
      touch(db); return { id: parcel.id, status: parcel.status, recipient: stu ? { name: stu.name, matric: stu.matric } : null };
    },

    /** student: look up an unclaimed parcel by its full tracking number (no changes) */
    lookupUnknown(db, me, p) {
      role(me, 'student');
      const t = normTracking(p.tracking);
      if (!t || t.length < 8) fail('Masukkan nombor tracking penuh (seperti dalam app kedai online anda).');
      const x = db.parcels.find((q) => q.status === 'unknown' && q.tracking === t);
      if (!x) return { found: false };
      return { found: true, parcel: { id: x.id, tracking: x.tracking, courier: x.courier, createdAt: x.createdAt, size: x.size, labelPhoto: x.labelPhoto } };
    },

    claimParcel(db, me, p) {
      role(me, 'student');
      const t = normTracking(p.tracking);
      const x = db.parcels.find((q) => q.status === 'unknown' && q.tracking === t && q.id === p.id);
      if (!x) fail('Parcel ini tidak lagi dalam senarai tak dikenali.');
      x.matric = me.matric; x.recipientName = me.name; x.recipientPhone = me.phone;
      x.status = 'arrived'; x.claimedBy = me.id; x.claimedAt = now();
      x.history.push({ status: 'arrived', at: now(), by: `${me.name} (dituntut)` });
      notify(db, { role: 'admin' }, 'Parcel dituntut oleh pelajar', `${x.tracking} dituntut oleh ${me.name} (${me.matric}). Semak nama pada label sebelum sahkan.`, x.id);
      notify(db, { userId: me.id }, 'Tuntutan diterima', `${x.courier} · ${x.tracking}. MPK akan semak label dan sahkan pemilikan anda.`, x.id);
      touch(db); return { id: x.id };
    },

    /** MPK: give an unknown parcel its owner after reading the label themselves */
    assignOwner(db, me, p) {
      role(me, 'admin');
      const x = db.parcels.find((q) => q.id === p.id && q.status === 'unknown'); if (!x) fail('Parcel tidak dijumpai.');
      const stu = studentFor(db, upper(p.matric)); if (!stu) fail('Tiada pelajar berdaftar dengan no. matrik ini.');
      if (!x.tracking && p.tracking) { const t = normTracking(p.tracking); if (db.parcels.some((q) => q.tracking === t)) fail('Tracking ini sudah wujud.'); x.tracking = t; }
      x.matric = stu.matric; x.recipientName = stu.name; x.recipientPhone = stu.phone; x.status = 'arrived';
      x.history.push({ status: 'arrived', at: now(), by: `${me.name} (pemilik ditetapkan)` });
      notify(db, { userId: stu.id }, 'Parcel anda tiba di kolej 📦', `${x.courier} · ${x.tracking || '-'}. MPK sedang menyemak — kami maklumkan bila sedia diambil.`, x.id);
      touch(db); return { ok: true };
    },

    shelveUnknown(db, me, p) {
      role(me, 'admin');
      const x = db.parcels.find((q) => q.id === p.id && q.status === 'unknown'); if (!x) fail('Parcel tidak dijumpai.');
      x.location = upper(need(p.location, 'Masukkan lokasi simpanan.')).replace(/^RAK(?=[A-Z0-9])/, 'RAK ');
      touch(db); return { ok: true };
    },

    verifyParcel(db, me, p) {
      role(me, 'admin');
      const x = db.parcels.find((q) => q.id === p.id); if (!x) fail('Parcel tidak dijumpai.');
      if (x.status !== 'arrived') fail('Parcel ini sudah disahkan.');
      x.location = upper(need(p.location || x.location, 'Masukkan lokasi simpanan, contoh: RAK B-04.')).replace(/^RAK(?=[A-Z0-9])/, 'RAK ');
      if (p.fee !== undefined && p.fee !== '') { const f = Number(p.fee); if (!(f >= 0)) fail('Caj tidak sah.'); x.fee = Math.round(f * 100) / 100; }
      if (p.size) { x.size = sizeOf(p.size).key; }
      x.code = newCode(db); x.status = 'ready'; x.verifiedAt = now(); x.verifiedBy = me.name;
      x.history.push({ status: 'ready', at: now(), by: me.name });
      const stu = studentFor(db, x.matric);
      if (stu) notify(db, { userId: stu.id }, 'Parcel sedia diambil ✅', `${x.courier} · ${x.tracking} di ${x.location}. Kod ambil: ${x.code}. Caj RM${x.fee.toFixed(2)}.`, x.id);
      touch(db); return { code: x.code };
    },

    schedulePickup(db, me, p) {
      role(me, 'student');
      const ids = Array.isArray(p.ids) ? p.ids : [p.ids];
      const date = need(p.date, 'Pilih tarikh.'), slot = need(p.slot, 'Pilih masa.');
      const list = ids.map((id) => db.parcels.find((x) => x.id === id && x.matric === me.matric));
      if (!list.length || list.some((x) => !x || !['ready', 'scheduled'].includes(x.status))) fail('Parcel ini belum boleh dijadualkan.');
      list.forEach((x) => { const first = x.status !== 'scheduled'; x.status = 'scheduled'; x.pickup = { date, slot, at: now() }; if (first) x.history.push({ status: 'scheduled', at: now(), by: me.name }); });
      notify(db, { role: 'admin' }, 'Pengambilan dijadualkan', `${me.name} (${me.matric}) · ${list.length} parcel · ${date}, ${slot}`, list[0].id);
      touch(db); return { ok: true };
    },

    handover(db, me, p) {
      role(me, 'admin');
      const ids = p.ids || [];
      if (!ids.length) fail('Pilih sekurang-kurangnya satu parcel.');
      const list = ids.map((id) => db.parcels.find((x) => x.id === id));
      if (list.some((x) => !x || !['ready', 'scheduled'].includes(x.status))) fail('Ada parcel yang belum sedia atau sudah diserahkan.');
      if (new Set(list.map((x) => x.matric)).size > 1) fail('Serahkan parcel untuk seorang pelajar pada satu masa.');
      const method = METHODS.includes(p.method) ? p.method : fail('Pilih kaedah bayaran.');
      const amount = Math.round(Number(p.amount) * 100) / 100;
      if (!(amount >= 0)) fail('Jumlah bayaran tidak sah.');
      if (method !== 'Tunai' && !clean(p.reference)) fail('Masukkan no. rujukan untuk bayaran QR / pindahan bank.');
      const tx = { id: 'TX' + hex(rand(4)).toUpperCase(), parcelIds: ids, trackings: list.map((x) => x.tracking), matric: list[0].matric, studentName: list[0].recipientName, method, amount, reference: clean(p.reference), at: now(), by: me.name };
      db.transactions.unshift(tx);
      list.forEach((x) => { x.status = 'collected'; x.collectedAt = now(); x.payment = { txId: tx.id, method, at: tx.at }; x.history.push({ status: 'collected', at: now(), by: me.name }); });
      const stu = studentFor(db, tx.matric);
      if (stu) notify(db, { userId: stu.id }, 'Parcel telah diambil 🎉', `${list.length} parcel diserahkan · RM${amount.toFixed(2)} (${method}). Resit: ${tx.id}.`, list[0].id);
      touch(db); return { tx };
    },

    markRead(db, me) { role(me); db.notifications.forEach((n) => { if (n.userId === me.id) n.read = true; }); touch(db); return { ok: true }; },

    regenInvite(db, me) { role(me, 'admin'); db.settings.inviteCode = hex(rand(3)).toUpperCase(); touch(db); return { code: db.settings.inviteCode }; },

    removePasskey(db, me, p) {
      role(me);
      const u = db.users.find((x) => x.id === me.id);
      u.passkeys = (u.passkeys || []).filter((k) => k.id !== p.id);
      touch(db); return { ok: true };
    },

    renamePasskey(db, me, p) {
      role(me);
      const k = (db.users.find((x) => x.id === me.id).passkeys || []).find((q) => q.id === p.id);
      if (k) k.name = clean(p.name).slice(0, 40) || k.name;
      touch(db); return { ok: true };
    }
  };

  // ---------- what each role is allowed to see ----------
  function view(db, me) {
    if (!me) return { me: null, hasAdmin: db.users.some((u) => u.role === 'admin') };
    const u = db.users.find((x) => x.id === me.id);
    if (!u) return { me: null, hasAdmin: db.users.some((x) => x.role === 'admin') };
    const out = { me: publicUser(u), rev: db.rev, notifications: db.notifications.filter((n) => n.userId === u.id).slice(0, 60) };
    if (u.role === 'student') {
      out.parcels = db.parcels.filter((p) => p.matric === u.matric);
      out.transactions = db.transactions.filter((t) => t.matric === u.matric);
    } else if (u.role === 'courier') {
      out.parcels = db.parcels.filter((p) => p.createdBy === u.id).map(({ code, ...p }) => p);
      out.students = db.users.filter((x) => x.role === 'student').map((x) => ({ name: x.name, matric: x.matric, college: x.college, block: x.block }));
    } else {
      out.parcels = db.parcels;
      out.transactions = db.transactions;
      out.students = db.users.filter((x) => x.role === 'student').map((x) => ({ name: x.name, matric: x.matric, phone: x.phone, college: x.college, block: x.block }));
      out.settings = { inviteCode: db.settings.inviteCode };
      out.counts = { students: out.students.length, couriers: db.users.filter((x) => x.role === 'courier').length, admins: db.users.filter((x) => x.role === 'admin').length };
    }
    return out;
  }

  // ---------- WebAuthn (passkeys) ----------
  const b64u = {
    enc(buf) { const a = buf instanceof Uint8Array ? buf : new Uint8Array(buf); let s = ''; a.forEach((b) => { s += String.fromCharCode(b); }); return btoa(s).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, ''); },
    dec(str) { const s = String(str).replace(/-/g, '+').replace(/_/g, '/'); const b = atob(s + '==='.slice((s.length + 3) % 4)); return Uint8Array.from(b, (c) => c.charCodeAt(0)); }
  };
  const utf8 = (a) => new TextDecoder().decode(a);
  const enc8 = (s) => new TextEncoder().encode(s);

  function cbor(bytes) {
    let i = 0; const dv = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength);
    function len(ai) {
      if (ai < 24) return ai;
      if (ai === 24) return bytes[i++];
      if (ai === 25) { const v = dv.getUint16(i); i += 2; return v; }
      if (ai === 26) { const v = dv.getUint32(i); i += 4; return v; }
      if (ai === 27) { const v = Number(dv.getBigUint64(i)); i += 8; return v; }
      throw new Error('cbor: unsupported length');
    }
    function item() {
      const b = bytes[i++], mt = b >> 5, ai = b & 31;
      if (mt === 0) return len(ai);
      if (mt === 1) return -1 - len(ai);
      if (mt === 2) { const n = len(ai); const v = bytes.slice(i, i + n); i += n; return v; }
      if (mt === 3) { const n = len(ai); const v = utf8(bytes.slice(i, i + n)); i += n; return v; }
      if (mt === 4) { const n = len(ai); const a = []; for (let k = 0; k < n; k++) a.push(item()); return a; }
      if (mt === 5) { const n = len(ai); const m = new Map(); for (let k = 0; k < n; k++) { const key = item(); m.set(key, item()); } return m; }
      if (mt === 7) { if (ai === 20) return false; if (ai === 21) return true; if (ai === 22) return null; }
      throw new Error('cbor: unsupported type');
    }
    const v = item(); return { value: v, used: i };
  }

  function parseAuthData(ad) {
    const dv = new DataView(ad.buffer, ad.byteOffset, ad.byteLength);
    const out = { rpIdHash: ad.slice(0, 32), flags: ad[32], signCount: dv.getUint32(33) };
    out.up = !!(out.flags & 1); out.uv = !!(out.flags & 4); out.at = !!(out.flags & 64);
    if (out.at) {
      const idLen = dv.getUint16(53);
      out.credId = ad.slice(55, 55 + idLen);
      out.cose = cbor(ad.slice(55 + idLen)).value;
    }
    return out;
  }

  function coseToJwk(m) {
    const kty = m.get(1), alg = m.get(3);
    if (kty === 2 && alg === -7) return { alg, jwk: { kty: 'EC', crv: 'P-256', x: b64u.enc(m.get(-2)), y: b64u.enc(m.get(-3)), ext: true } };
    if (kty === 3 && alg === -257) return { alg, jwk: { kty: 'RSA', n: b64u.enc(m.get(-1)), e: b64u.enc(m.get(-2)), alg: 'RS256', ext: true } };
    fail('Jenis passkey ini belum disokong.');
  }

  const same = (a, b) => a.length === b.length && a.every((v, k) => v === b[k]);

  function checkClient(clientDataB64, type, challenge, origins) {
    const c = JSON.parse(utf8(b64u.dec(clientDataB64)));
    if (c.type !== type) fail('Respons passkey tidak sah.');
    if (c.challenge !== challenge) fail('Sesi passkey tamat. Cuba lagi.');
    if (!origins.includes(c.origin)) fail('Passkey dicipta untuk laman lain.');
    return c;
  }

  /** adapter: { sha256(bytes) -> Promise<Uint8Array>, verify(jwk, alg, sig, data) -> Promise<bool> } */
  async function verifyRegistration(cred, { challenge, origins, rpId }, adapter) {
    checkClient(cred.response.clientDataJSON, 'webauthn.create', challenge, origins);
    const att = cbor(b64u.dec(cred.response.attestationObject)).value;
    const ad = parseAuthData(att.get('authData'));
    if (!same(ad.rpIdHash, await adapter.sha256(enc8(rpId)))) fail('Domain passkey tidak sepadan.');
    if (!ad.up || !ad.at) fail('Pengesahan pengguna tidak lengkap.');
    const { alg, jwk } = coseToJwk(ad.cose);
    return { id: b64u.enc(ad.credId), alg, jwk, signCount: ad.signCount, createdAt: now(), lastUsed: null };
  }

  async function verifyAssertion(cred, stored, { challenge, origins, rpId }, adapter) {
    checkClient(cred.response.clientDataJSON, 'webauthn.get', challenge, origins);
    const authData = b64u.dec(cred.response.authenticatorData);
    const ad = parseAuthData(authData);
    if (!same(ad.rpIdHash, await adapter.sha256(enc8(rpId)))) fail('Domain passkey tidak sepadan.');
    if (!ad.up) fail('Pengesahan pengguna tidak lengkap.');
    const cdHash = await adapter.sha256(b64u.dec(cred.response.clientDataJSON));
    const data = new Uint8Array(authData.length + cdHash.length); data.set(authData); data.set(cdHash, authData.length);
    const ok = await adapter.verify(stored.jwk, stored.alg, b64u.dec(cred.response.signature), data);
    if (!ok) fail('Tandatangan passkey tidak sah.');
    if (ad.signCount && stored.signCount && ad.signCount <= stored.signCount) fail('Passkey ini mungkin telah disalin. Sila guna kata laluan.');
    stored.signCount = ad.signCount; stored.lastUsed = now();
    return true;
  }

  function derToRaw(der) { // ECDSA DER -> raw r||s (WebCrypto wants raw)
    let i = 2; if (der[1] & 0x80) i += der[1] & 0x7f;
    const rl = der[i + 1]; let r = der.slice(i + 2, i + 2 + rl); i = i + 2 + rl;
    const sl = der[i + 1]; let s = der.slice(i + 2, i + 2 + sl);
    const fix = (v) => { while (v.length > 32 && v[0] === 0) v = v.slice(1); const o = new Uint8Array(32); o.set(v, 32 - v.length); return o; };
    const out = new Uint8Array(64); out.set(fix(r)); out.set(fix(s), 32); return out;
  }

  function passkeyCreateOptions(user, challenge, rpId) {
    return {
      challenge, rp: { name: 'e-Parcel', id: rpId },
      user: { id: b64u.enc(enc8(user.id)), name: user.email, displayName: user.name },
      pubKeyCredParams: [{ type: 'public-key', alg: -7 }, { type: 'public-key', alg: -257 }],
      authenticatorSelection: { residentKey: 'required', requireResidentKey: true, userVerification: 'preferred' },
      excludeCredentials: (user.passkeys || []).map((k) => ({ type: 'public-key', id: k.id })),
      attestation: 'none', timeout: 120000
    };
  }
  function passkeyGetOptions(challenge, rpId) { return { challenge, rpId, userVerification: 'preferred', allowCredentials: [], timeout: 120000 }; }

  function userByCredential(db, cred) {
    const uid = cred.response.userHandle ? utf8(b64u.dec(cred.response.userHandle)) : null;
    const owner = db.users.find((u) => (u.passkeys || []).some((k) => k.id === cred.id) && (!uid || u.id === uid));
    if (!owner) fail('Passkey ini tidak dikenali. Log masuk dengan kata laluan, kemudian tambah passkey di Profil.');
    return { user: owner, stored: owner.passkeys.find((k) => k.id === cred.id) };
  }

  return { parseLabelText, matchRecipient, normTracking, SIZES, SLOTS, COURIERS, COLLEGES, METHODS, STATUS, STEPS, emptyDb, createUser, actions, view, findByLogin, publicUser, sizeOf, rid, hex, rand, b64u, verifyRegistration, verifyAssertion, derToRaw, passkeyCreateOptions, passkeyGetOptions, userByCredential, fail };
});
