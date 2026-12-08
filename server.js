#!/usr/bin/env node
/* e-Parcel server — zero dependencies (Node 18+).
   Serves the app and shares one database between every device:
     node server.js            → http://localhost:3000
   Env: PORT, DATA_FILE (default ./data/eparcel.json)
   Passkeys need HTTPS on real domains (localhost is allowed for testing). */
'use strict';
const http = require('http');
const fs = require('fs');
const path = require('path');
const crypto = require('crypto');
const EP = require('./core.js');

const ROOT = __dirname;
const PORT = Number(process.env.PORT) || 3000;
const DATA_FILE = process.env.DATA_FILE || path.join(ROOT, 'data', 'eparcel.json');
const MAX_BODY = 4 * 1024 * 1024;

// ---------- storage ----------
let db;
try { db = JSON.parse(fs.readFileSync(DATA_FILE, 'utf8')); } catch { db = EP.emptyDb(); }
db.sessions = db.sessions || {};
let saveTimer = null;
function save() {
  clearTimeout(saveTimer);
  saveTimer = setTimeout(() => {
    fs.mkdirSync(path.dirname(DATA_FILE), { recursive: true });
    const tmp = DATA_FILE + '.tmp';
    fs.writeFileSync(tmp, JSON.stringify(db));
    fs.renameSync(tmp, DATA_FILE);
  }, 120);
}

// ---------- helpers ----------
const hashPw = (pw, salt) => crypto.pbkdf2Sync(String(pw), Buffer.from(salt, 'hex'), 150000, 32, 'sha256').toString('hex');
const challenges = new Map(); // id -> {challenge, userId, exp}
function newChallenge(userId) {
  const id = crypto.randomBytes(12).toString('hex');
  const challenge = EP.b64u.enc(crypto.randomBytes(32));
  challenges.set(id, { challenge, userId, exp: Date.now() + 5 * 60e3 });
  for (const [k, v] of challenges) if (v.exp < Date.now()) challenges.delete(k);
  return { id, challenge };
}
function takeChallenge(id) { const c = challenges.get(id); challenges.delete(id); if (!c || c.exp < Date.now()) EP.fail('Sesi passkey tamat. Cuba lagi.'); return c; }
const adapter = {
  sha256: async (b) => new Uint8Array(crypto.createHash('sha256').update(b).digest()),
  verify: async (jwk, alg, sig, data) => {
    const key = crypto.createPublicKey({ key: jwk, format: 'jwk' });
    return crypto.verify('sha256', Buffer.from(data), alg === -7 ? { key, dsaEncoding: 'der' } : key, Buffer.from(sig));
  }
};
function originOf(req) {
  const proto = (req.headers['x-forwarded-proto'] || (req.socket.encrypted ? 'https' : 'http')).split(',')[0].trim();
  const host = req.headers['x-forwarded-host'] || req.headers.host;
  return { origin: `${proto}://${host}`, rpId: String(host).split(':')[0] };
}
function cookies(req) { const o = {}; (req.headers.cookie || '').split(';').forEach((c) => { const i = c.indexOf('='); if (i > 0) o[c.slice(0, i).trim()] = decodeURIComponent(c.slice(i + 1).trim()); }); return o; }
function currentUser(req) {
  const t = cookies(req).ep_session; const s = t && db.sessions[t];
  if (!s || s.exp < Date.now()) return null;
  return db.users.find((u) => u.id === s.userId) || null;
}
function startSession(res, req, user) {
  const t = crypto.randomBytes(24).toString('hex');
  db.sessions[t] = { userId: user.id, exp: Date.now() + 30 * 864e5 };
  const secure = originOf(req).origin.startsWith('https') ? '; Secure' : '';
  res.setHeader('Set-Cookie', `ep_session=${t}; Path=/; HttpOnly; SameSite=Lax; Max-Age=${30 * 86400}${secure}`);
}
function send(res, code, obj) { const b = JSON.stringify(obj); res.writeHead(code, { 'Content-Type': 'application/json; charset=utf-8', 'Cache-Control': 'no-store' }); res.end(b); }
function body(req) {
  return new Promise((ok, bad) => {
    let size = 0; const parts = [];
    req.on('data', (c) => { size += c.length; if (size > MAX_BODY) { bad(Object.assign(new Error('Fail terlalu besar.'), { userFacing: true })); req.destroy(); } else parts.push(c); });
    req.on('end', () => { try { ok(parts.length ? JSON.parse(Buffer.concat(parts).toString('utf8')) : {}); } catch { bad(new Error('Bad JSON')); } });
  });
}
// ---------- AI label reading ----------
const AI = process.env.ANTHROPIC_API_KEY ? 'claude' : process.env.GEMINI_API_KEY ? 'gemini' : null;
const AI_PROMPT = 'You read photos of Malaysian parcel shipping labels for a university college mailroom. ' +
  'Return ONLY a JSON object: {"tracking": string|null, "recipient_name": string|null, "matric": string|null, "phone": string|null, "courier": string|null}. ' +
  'tracking = the consignment/AWB number (letters+digits, no spaces). recipient_name = the RECEIVER (not the sender). ' +
  'matric = UPM student number if printed (6 digits, or GS + 5 digits). phone = receiver phone. courier = company name. ' +
  'Use null for anything you cannot read clearly. Never guess.';
async function aiReadLabel(dataUrl) {
  const m = /^data:(image\/[a-z+]+);base64,(.+)$/.exec(dataUrl || ''); if (!m) EP.fail('Gambar tidak sah.');
  const [, mime, b64] = m; let text;
  if (AI === 'claude') {
    const r = await fetch((process.env.ANTHROPIC_BASE_URL || 'https://api.anthropic.com') + '/v1/messages', {
      method: 'POST', signal: AbortSignal.timeout(30000),
      headers: { 'content-type': 'application/json', 'x-api-key': process.env.ANTHROPIC_API_KEY, 'anthropic-version': '2023-06-01' },
      body: JSON.stringify({ model: process.env.AI_MODEL || 'claude-haiku-5-5', max_tokens: 400, messages: [{ role: 'user', content: [{ type: 'image', source: { type: 'base64', media_type: mime, data: b64 } }, { type: 'text', text: AI_PROMPT }] }] })
    });
    if (!r.ok) throw new Error('Claude API ' + r.status + ': ' + (await r.text()).slice(0, 200));
    const j = await r.json(); text = (j.content || []).map((c) => c.text || '').join('');
  } else {
    const model = process.env.AI_MODEL || 'gemini-2.5-flash';
    const r = await fetch(`${process.env.GEMINI_BASE_URL || 'https://generativelanguage.googleapis.com'}/v1beta/models/${model}:generateContent?key=${encodeURIComponent(process.env.GEMINI_API_KEY)}`, {
      method: 'POST', signal: AbortSignal.timeout(30000), headers: { 'content-type': 'application/json' },
      body: JSON.stringify({ contents: [{ parts: [{ inline_data: { mime_type: mime, data: b64 } }, { text: AI_PROMPT }] }], generationConfig: { responseMimeType: 'application/json', temperature: 0 } })
    });
    if (!r.ok) throw new Error('Gemini API ' + r.status + ': ' + (await r.text()).slice(0, 200));
    const j = await r.json(); text = ((((j.candidates || [])[0] || {}).content || {}).parts || []).map((p) => p.text || '').join('');
  }
  const js = JSON.parse((text.match(/\{[\s\S]*\}/) || ['{}'])[0]);
  return { tracking: js.tracking || '', name: js.recipient_name || '', matric: js.matric || '', phone: js.phone || '', courier: js.courier || '' };
}
const pubStudent = (s) => (s ? { name: s.name, matric: s.matric, college: s.college, block: s.block } : null);

function googleClientId() {
  if (process.env.GOOGLE_CLIENT_ID) return process.env.GOOGLE_CLIENT_ID;
  const config = fs.readFileSync(path.join(ROOT, 'auth-config.js'), 'utf8');
  const match = config.match(/googleClientId\s*:\s*['"]([^'"]+)['"]/);
  if (!match) EP.fail('Google Client ID belum dikonfigurasi pada auth-config.js.');
  return match[1];
}
async function verifyGoogleCredential(credential, role) {
  const domains = { student: 'student.upm.edu.my', admin: 'upm.edu.my', courier: 'gmail.com' };
  if (!domains[role]) EP.fail('Jenis akaun tidak sah.');
  if (!credential) EP.fail('Token Google tiada. Log masuk sekali lagi.');
  let response;
  try {
    response = await fetch(`https://oauth2.googleapis.com/tokeninfo?id_token=${encodeURIComponent(credential)}`);
  } catch { EP.fail('Pelayan tidak dapat menghubungi Google. Cuba lagi.'); }
  if (!response.ok) EP.fail('Google tidak dapat mengesahkan akaun ini. Log masuk semula.');
  const claims = await response.json();
  const issuerOk = claims.iss === 'accounts.google.com' || claims.iss === 'https://accounts.google.com';
  if (claims.aud !== googleClientId() || !issuerOk || Number(claims.exp) <= Date.now() / 1000 || claims.email_verified !== 'true' || !claims.sub) {
    EP.fail('Token Google tidak sah atau sudah tamat. Log masuk semula.');
  }
  const email = String(claims.email || '').trim().toLowerCase();
  if (email.split('@')[1] !== domains[role]) {
    EP.fail(role === 'student' ? 'Student perlu guna email @student.upm.edu.my.' : role === 'admin' ? 'MPK perlu guna email @upm.edu.my.' : 'Courier perlu guna akaun Gmail biasa (@gmail.com).');
  }
  claims.email = email;
  return claims;
}

// live updates: long-lived event stream, pings clients when data changes
const streams = new Set();
function broadcast() { for (const r of streams) r.write(`data: ${db.rev}\n\n`); }

// ---------- API ----------
const routes = {
  'GET /api/health': () => ({ ok: true, mode: 'server', ai: AI }),
  'POST /api/label/read': async (req, res, p) => {
    const me = currentUser(req); if (!me || me.role !== 'courier') EP.fail('Hanya courier boleh mengimbas label.');
    if (!AI) return { source: null };
    try { const f = await aiReadLabel(p.image); return { source: AI, fields: f, match: pubStudent(EP.matchRecipient(db, f)) }; }
    catch (e) { console.error('AI label read failed:', e.message); return { source: null, aiError: true }; }
  },
  'POST /api/label/match': async (req, res, p) => {
    const me = currentUser(req); if (!me || me.role !== 'courier') EP.fail('Hanya courier boleh mengimbas label.');
    return { match: pubStudent(EP.matchRecipient(db, p.extracted || {})) };
  },
  'GET /api/state': (req) => EP.view(db, currentUser(req)),
  'POST /api/google/login': async (req, res, p) => {
    const claims = await verifyGoogleCredential(p.credential, p.role);
    const u = db.users.find((x) => x.googleSub === claims.sub || x.email === claims.email);
    if (!u) return { newAccount: true, identity: { name: claims.name || claims.email.split('@')[0], email: claims.email, picture: claims.picture || '' } };
    if (u.role !== p.role) EP.fail('Akaun Google ini sudah didaftarkan untuk bahagian lain. Pilih jenis akaun yang betul.');
    if (u.googleSub && u.googleSub !== claims.sub) EP.fail('Akaun Google ini tidak sepadan dengan profil yang didaftarkan.');
    u.googleSub = claims.sub;
    if (claims.picture) u.photo = claims.picture;
    startSession(res, req, u); return EP.view(db, u);
  },
  'POST /api/google/signup': async (req, res, p) => {
    const claims = await verifyGoogleCredential(p.credential, p.role), profile = p.profile || {};
    if (db.users.some((x) => x.email === claims.email || x.googleSub === claims.sub)) EP.fail('Email ini sudah ada akaun. Kembali dan log masuk.');
    const salt = crypto.randomBytes(16).toString('hex'), password = crypto.randomBytes(32).toString('hex');
    const account = { ...profile, role: p.role, email: claims.email, name: String(profile.name || claims.name || claims.email.split('@')[0]).trim(), salt, hash: hashPw(password, salt) };
    if (p.role === 'student') account.matric = claims.email.split('@')[0].toUpperCase();
    const u = EP.createUser(db, account);
    u.googleSub = claims.sub; u.photo = claims.picture || null;
    startSession(res, req, u); return EP.view(db, u);
  },
  'POST /api/signup': async () => EP.fail('Gunakan log masuk dengan Google untuk mencipta akaun.'),
  'POST /api/login': async () => EP.fail('Gunakan log masuk dengan Google.'),
  'POST /api/logout': async (req, res) => {
    const t = cookies(req).ep_session; if (t) delete db.sessions[t];
    res.setHeader('Set-Cookie', 'ep_session=; Path=/; Max-Age=0'); return { me: null };
  },
  'POST /api/action': async (req, res, p) => {
    const me = currentUser(req); if (!me) EP.fail('Sesi tamat. Sila log masuk semula.');
    const fn = EP.actions[p.action]; if (!fn) EP.fail('Tindakan tidak dikenali.');
    const result = fn(db, me, p.payload || {});
    return { result, view: EP.view(db, me) };
  },
  'POST /api/passkey/register/options': async (req) => {
    const me = currentUser(req); if (!me) EP.fail('Log masuk dahulu untuk tambah passkey.');
    const { rpId } = originOf(req); const c = newChallenge(me.id);
    return { challengeId: c.id, publicKey: EP.passkeyCreateOptions(me, c.challenge, rpId) };
  },
  'POST /api/passkey/register/verify': async (req, res, p) => {
    const me = currentUser(req); if (!me) EP.fail('Log masuk dahulu.');
    const c = takeChallenge(p.challengeId); if (c.userId !== me.id) EP.fail('Sesi passkey tidak sepadan.');
    const { origin, rpId } = originOf(req);
    const key = await EP.verifyRegistration(p.credential, { challenge: c.challenge, origins: [origin], rpId }, adapter);
    key.name = String(p.name || 'Peranti').slice(0, 40);
    if (db.users.some((u) => (u.passkeys || []).some((k) => k.id === key.id))) EP.fail('Passkey ini sudah didaftarkan.');
    me.passkeys = me.passkeys || []; me.passkeys.push(key); db.rev++;
    return EP.view(db, me);
  },
  'POST /api/passkey/login/options': async (req) => {
    const { rpId } = originOf(req); const c = newChallenge(null);
    return { challengeId: c.id, publicKey: EP.passkeyGetOptions(c.challenge, rpId) };
  },
  'POST /api/passkey/login/verify': async (req, res, p) => {
    const c = takeChallenge(p.challengeId);
    const { origin, rpId } = originOf(req);
    const { user, stored } = EP.userByCredential(db, p.credential);
    await EP.verifyAssertion(p.credential, stored, { challenge: c.challenge, origins: [origin], rpId }, adapter);
    startSession(res, req, user); return EP.view(db, user);
  }
};

// ---------- static files ----------
const TYPES = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript; charset=utf-8', '.css': 'text/css; charset=utf-8', '.svg': 'image/svg+xml', '.png': 'image/png', '.jpg': 'image/jpeg', '.ico': 'image/x-icon', '.json': 'application/json', '.webmanifest': 'application/manifest+json' };
const PUBLIC = new Set(['index.html', 'app.js', 'core.js', 'i18n.js', 'styles.css', 'enhancements.css', 'auth-config.js', 'manifest.webmanifest', 'icon.svg']);
function serveStatic(req, res) {
  let rel = decodeURIComponent(new URL(req.url, 'http://x').pathname).replace(/^\/+/, '') || 'index.html';
  if (!PUBLIC.has(rel) && !rel.startsWith('vendor/')) rel = 'index.html';
  const file = path.join(ROOT, rel);
  if (!file.startsWith(ROOT)) { res.writeHead(403); return res.end(); }
  fs.readFile(file, (err, data) => {
    if (err) { res.writeHead(404); return res.end('Not found'); }
    res.writeHead(200, { 'Content-Type': TYPES[path.extname(file)] || 'application/octet-stream', 'Cache-Control': 'no-cache' });
    res.end(data);
  });
}

http.createServer(async (req, res) => {
  res.setHeader('X-Content-Type-Options', 'nosniff');
  res.setHeader('Referrer-Policy', 'same-origin');
  const url = new URL(req.url, 'http://x');
  if (url.pathname === '/api/events') {
    res.writeHead(200, { 'Content-Type': 'text/event-stream', 'Cache-Control': 'no-store', Connection: 'keep-alive' });
    res.write(`data: ${db.rev}\n\n`); streams.add(res);
    const ping = setInterval(() => res.write(': ping\n\n'), 25000);
    req.on('close', () => { clearInterval(ping); streams.delete(res); });
    return;
  }
  const handler = routes[`${req.method} ${url.pathname}`];
  if (!handler) {
    if (url.pathname.startsWith('/api/')) return send(res, 404, { error: 'Not found' });
    return serveStatic(req, res);
  }
  try {
    const before = db.rev;
    const p = req.method === 'POST' ? await body(req) : {};
    const out = await handler(req, res, p);
    if (req.method === 'POST') save();
    send(res, 200, out);
    if (db.rev !== before) broadcast();
  } catch (e) {
    if (!e.userFacing) console.error(e);
    send(res, e.userFacing ? 400 : 500, { error: e.userFacing ? e.message : 'Ralat pelayan. Cuba lagi.' });
  }
}).listen(PORT, () => console.log(`e-Parcel berjalan di http://localhost:${PORT}  (data: ${DATA_FILE})  AI label: ${AI || 'tiada kunci API — guna OCR dalam peranti'}`));
