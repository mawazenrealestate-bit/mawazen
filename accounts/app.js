// ================== MAWAZEN — برنامج الحسابات (نسخة الويب من برنامج الأكسس) ==================
'use strict';
const APP_VERSION = '2026.12.03-1';
const ADMIN_USERNAME = 'khaled';
const EMAIL_DOMAIN = 'mowazen-accounts.app';
const CO_NAME = 'شركة موازن للتطوير والاستثمار والتسويق العقاري والمقاولات';
const LOGO = 'logo.png';
const ROLES = { admin: 'مدير', accountant: 'محاسب', viewer: 'مشاهد', pending: 'في انتظار الموافقة' };
const CLASSES = ['أصول', 'حقوق ملكية', 'عميل', 'مورد', 'شريك', 'مساهمين', 'ممول', 'وسيط', 'نقدية', 'تكلفة', 'إيراد'];
const PAYS = ['كاش', 'تحويل', 'تحويل بنكي', 'تحويل انستا', 'شيك'];
const WALLET = 'محفظة الشركة';
const LS = window.localStorage, SS = window.sessionStorage;

// ================== helpers ==================
const $ = s => document.querySelector(s);
const esc = s => String(s == null ? '' : s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const r2 = n => Math.round((+n || 0) * 100) / 100;
const fmt = n => { n = r2(n); return n.toLocaleString('en-US', { maximumFractionDigits: 2 }); };
const fmt0 = n => (r2(n) === 0 ? '' : fmt(n));
const todayISO = () => { const d = new Date(); return d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0'); };
const fmtDate = iso => { if (!iso) return ''; if (typeof iso === 'number') { const d = new Date(iso); return String(d.getDate()).padStart(2, '0') + '/' + String(d.getMonth() + 1).padStart(2, '0') + '/' + d.getFullYear(); } const [y, m, d] = String(iso).slice(0, 10).split('-'); return `${d}/${m}/${y}`; };
const fmtDT = ts => { const d = new Date(ts); return fmtDate(ts) + ' ' + String(d.getHours()).padStart(2, '0') + ':' + String(d.getMinutes()).padStart(2, '0'); };
const clean = o => JSON.parse(JSON.stringify(o, (k, v) => v === undefined ? null : v));
const normUser = u => String(u || '').trim().toLowerCase().replace(/\s+/g, '');
const userEmail = u => normUser(u) + '@' + EMAIL_DOMAIN;
const unameOf = email => String(email || '').split('@')[0];
const norm = s => String(s || '').replace(/[إأآا]/g, 'ا').replace(/[ىي]/g, 'ي').replace(/[ةه]/g, 'ه').replace(/\s+/g, ' ').trim().toLowerCase();
const device = () => /Mobi|Android|iPhone/i.test(navigator.userAgent) ? 'موبايل' : 'كمبيوتر';
function toast(text, cls = '', ms = 4200) { const t = document.createElement('div'); t.className = 'toast ' + cls; t.innerHTML = text; $('#toasts').appendChild(t); if (ms) setTimeout(() => t.remove(), ms); return t; }
function modal(html) { closeModal(); const b = document.createElement('div'); b.className = 'modal-bg'; b.id = 'modal'; b.innerHTML = `<div class="modal">${html}</div>`; b.addEventListener('click', e => { if (e.target === b) closeModal(); }); document.body.appendChild(b); }
function closeModal() { const m = $('#modal'); if (m) m.remove(); }
function confirmD(text, okText = 'تمام', danger) { return new Promise(res => { modal(`<h2>تأكيد</h2><p style="line-height:1.9">${text}</p><div class="row" style="justify-content:flex-end;margin-top:18px"><a class="btn w" id="cN">رجوع</a><a class="btn ${danger ? 'd' : 'p'}" id="cY">${okText}</a></div>`); $('#cY').onclick = () => { closeModal(); res(true); }; $('#cN').onclick = () => { closeModal(); res(false); }; }); }
function authErr(e) {
  const c = e && (e.code || e.message) || '';
  if (/invalid-credential|wrong-password|user-not-found|invalid-login/.test(c)) return 'اسم المستخدم أو كلمة المرور غلط';
  if (/email-already-in-use/.test(c)) return 'اسم المستخدم ده موجود قبل كده، اختار اسم تاني';
  if (/weak-password/.test(c)) return 'كلمة المرور لازم تكون 6 حروف أو أرقام على الأقل';
  if (/too-many-requests/.test(c)) return 'محاولات كتير، استنى شوية وجرب تاني';
  if (/network|unavailable/.test(c)) return 'مفيش اتصال بالإنترنت';
  if (/requires-recent-login/.test(c)) return 'لأسباب أمان: اعمل خروج ودخول تاني وبعدين غيّر كلمة المرور';
  if (/permission/.test(c)) return 'مالكش صلاحية للعملية دي';
  return 'حصل خطأ: ' + c;
}
function download(name, data, type) { const b = new Blob([data], { type }); const a = document.createElement('a'); a.href = URL.createObjectURL(b); a.download = name; document.body.appendChild(a); a.click(); setTimeout(() => { URL.revokeObjectURL(a.href); a.remove(); }, 1000); }

// ================== Data layer: Firebase ==================
async function makeFirebaseDB(cfg) {
  const B = 'https://www.gstatic.com/firebasejs/10.12.2/';
  const [A, AU, F] = await Promise.all([import(B + 'firebase-app.js'), import(B + 'firebase-auth.js'), import(B + 'firebase-firestore.js')]);
  const app = A.initializeApp(cfg); const auth = AU.getAuth(app); auth.languageCode = 'ar';
  let db; try { db = F.initializeFirestore(app, { localCache: F.memoryLocalCache(), experimentalForceLongPolling: true }); } catch (e) { db = F.getFirestore(app); }
  const d = (c, id) => F.doc(db, c, id), col = c => F.collection(db, c);
  const arr = s => s.docs.map(x => ({ id: x.id, ...x.data() }));
  return {
    kind: 'firebase',
    onAuth: cb => AU.onAuthStateChanged(auth, u => cb(u ? { uid: u.uid, email: u.email } : null)),
    signIn: (e, p) => AU.signInWithEmailAndPassword(auth, e, p),
    signUp: async (e, p) => { const r = await AU.createUserWithEmailAndPassword(auth, e, p); return { uid: r.user.uid, email: r.user.email }; },
    signOut: () => AU.signOut(auth),
    changePassword: p => AU.updatePassword(auth.currentUser, p),
    get: async (c, id) => { const s = await F.getDoc(d(c, id)); return s.exists() ? { id: s.id, ...s.data() } : null; },
    set: (c, id, data, merge) => F.setDoc(d(c, id), clean(data), merge ? { merge: true } : {}),
    update: (c, id, data) => F.updateDoc(d(c, id), clean(data)),
    add: async (c, data) => (await F.addDoc(col(c), clean(data))).id,
    newId: c => F.doc(col(c)).id,
    listen: (c, cb, err, o) => { let q = col(c); if (o && o.orderBy) q = F.query(q, F.orderBy(o.orderBy, 'desc'), F.limit(o.limit || 500)); return F.onSnapshot(q, s => cb(arr(s)), err); },
    listenDoc: (c, id, cb, err) => F.onSnapshot(d(c, id), s => cb(s.exists() ? { id: s.id, ...s.data() } : null), err),
    batch: async ops => { for (let i = 0; i < ops.length; i += 400) { const b = F.writeBatch(db); ops.slice(i, i + 400).forEach(o => { if (o.op === 'set') b.set(d(o.c, o.id), clean(o.data), o.merge ? { merge: true } : {}); else b.update(d(o.c, o.id), clean(o.data)); }); await b.commit(); } },
    createEntry: (data, fallbackNext) => F.runTransaction(db, async t => {
      const cr = d('counters', 'entries'); const cs = await t.get(cr);
      const n = cs.exists() ? (cs.data().next || fallbackNext) : fallbackNext;
      const id = F.doc(col('entries')).id;
      t.set(cr, { next: n + 1 }); t.set(d('entries', id), clean({ ...data, qn: n }));
      return { id, qn: n };
    })
  };
}

// ================== Data layer: local preview ==================
function makeLocalDB() {
  const KEY = 'mwz_acc_demo';
  let st = JSON.parse(LS.getItem(KEY) || 'null') || { c: {}, acc: {}, cur: null };
  const save = () => { try { LS.setItem(KEY, JSON.stringify(st)); } catch (e) { } };
  const L = {}, D = {}, authCbs = [];
  const co = c => st.c[c] || (st.c[c] = {});
  const rid = () => Math.random().toString(36).slice(2, 10) + Date.now().toString(36).slice(-4);
  const emit = c => setTimeout(() => { (L[c] || []).forEach(f => f()); Object.keys(D).filter(k => k.startsWith(c + '/')).forEach(k => D[k].forEach(f => f())); }, 0);
  const fireAuth = () => setTimeout(() => authCbs.forEach(cb => cb(st.cur)), 0);
  const api = {
    kind: 'local',
    onAuth: cb => { authCbs.push(cb); setTimeout(() => cb(st.cur), 0); return () => { }; },
    signIn: async (e, p) => { const a = st.acc[e]; if (!a || a.p !== p) { const x = new Error(); x.code = 'auth/invalid-credential'; throw x; } st.cur = { uid: a.uid, email: e }; save(); fireAuth(); },
    signUp: async (e, p) => { if (st.acc[e]) { const x = new Error(); x.code = 'auth/email-already-in-use'; throw x; } if (p.length < 6) { const x = new Error(); x.code = 'auth/weak-password'; throw x; } const uid = rid(); st.acc[e] = { uid, p }; st.cur = { uid, email: e }; save(); fireAuth(); return st.cur; },
    signOut: async () => { st.cur = null; save(); fireAuth(); },
    changePassword: async p => { st.acc[st.cur.email].p = p; save(); },
    get: async (c, id) => { const v = co(c)[id]; return v ? clean({ id, ...v }) : null; },
    set: async (c, id, data, merge) => { co(c)[id] = merge ? { ...(co(c)[id] || {}), ...clean(data) } : clean(data); save(); emit(c); },
    update: async (c, id, data) => { co(c)[id] = { ...co(c)[id], ...clean(data) }; save(); emit(c); },
    add: async (c, data) => { const id = rid(); co(c)[id] = clean(data); save(); emit(c); return id; },
    newId: () => rid(),
    listen: (c, cb, err, o) => { const f = () => { let a = Object.entries(co(c)).map(([id, v]) => clean({ id, ...v })); if (o && o.orderBy) a = a.sort((x, y) => (y[o.orderBy] || 0) - (x[o.orderBy] || 0)).slice(0, o.limit || 500); cb(a); }; (L[c] = L[c] || []).push(f); setTimeout(f, 0); return () => { L[c] = L[c].filter(x => x !== f); }; },
    listenDoc: (c, id, cb) => { const k = c + '/' + id; const f = () => { const v = co(c)[id]; cb(v ? clean({ id, ...v }) : null); }; (D[k] = D[k] || []).push(f); setTimeout(f, 0); return () => { D[k] = D[k].filter(x => x !== f); }; },
    batch: async ops => { ops.forEach(o => { co(o.c)[o.id] = o.op === 'set' && !o.merge ? clean(o.data) : { ...(co(o.c)[o.id] || {}), ...clean(o.data) }; }); save(); [...new Set(ops.map(o => o.c))].forEach(emit); },
    createEntry: async (data, fb) => { const cr = co('counters'); const n = (cr.entries && cr.entries.next) || fb; cr.entries = { next: n + 1 }; const id = rid(); co('entries')[id] = clean({ ...data, qn: n }); save(); emit('entries'); return { id, qn: n }; }
  };
  // تجهيز نسخة المعاينة ببيانات الأكسس (للتجربة على الجهاز فقط)
  if (window.DEMO_DATA && !st.seeded) {
    st.seeded = true; const uid = 'u_admin'; st.acc[userEmail('khaled')] = { uid, p: '123456' };
    co('users')[uid] = { username: 'khaled', name: 'khaled hadawy', role: 'admin', active: true, createdAt: Date.now() };
    seedFromData(window.DEMO_DATA).forEach(o => { co(o.c)[o.id] = clean(o.data); });
    save();
  }
  return api;
}

// تحويل ملف بيانات الأكسس لعمليات كتابة
function seedFromData(data) {
  const ops = []; const now = Date.now(); const by = S.auth ? S.auth.uid : 'import';
  let code = 0;
  (data.accounts || []).forEach((a, i) => { const id = 'a' + (a.code || ('x' + i)); code = Math.max(code, a.code || 0); ops.push({ op: 'set', c: 'accounts', id, data: { ...a, createdAt: now, createdBy: by, src: 'access' } }); });
  let maxq = 0;
  (data.entries || []).forEach(e => { maxq = Math.max(maxq, e.qn || 0); ops.push({ op: 'set', c: 'entries', id: 'e' + e.src, data: { qn: e.qn, date: e.date, memo: e.memo || '', pay: e.pay || '', lines: e.lines, status: 'active', src: 'access', createdAt: now, createdBy: by } }); });
  ops.push({ op: 'set', c: 'counters', id: 'entries', data: { next: maxq + 1 } });
  ops.push({ op: 'set', c: 'counters', id: 'accounts', data: { next: code + 1 } });
  ['installments', 'instPayments', 'receipts', 'obligations'].forEach(c => (data[c] || []).forEach(r => ops.push({ op: 'set', c, id: c[0] + r.ID, data: { ...r, src: 'access' } })));
  ops.push({ op: 'set', c: 'meta', id: 'import', data: { at: now, by, entries: (data.entries || []).length, exportedAt: data.exportedAt || '' } });
  return ops;
}

// ================== State ==================
let DB = null;
const S = { auth: null, me: null, entries: [], accounts: [], users: [], logs: [], meta: {}, subs: {}, view: 'home', arg: null, authTab: 'login', ready: { entries: false, accounts: false }, draft: null, f: {} };
const isAdmin = () => S.me && S.me.role === 'admin' && S.me.active;
const canRead = () => S.me && S.me.active && ['admin', 'accountant', 'viewer'].includes(S.me.role);
const canAdd = () => S.me && S.me.active && ['admin', 'accountant'].includes(S.me.role);
const F = (k, def) => (S.f[k] === undefined ? def : S.f[k]);

// ================== derived data ==================
let cacheKey = '', C = {};
function D() {
  const key = S.entries.length + '|' + S.accounts.length + '|' + (S.entries.reduce((a, e) => a + (e.updatedAt || e.createdAt || 0), 0)) + '|' + S.accounts.reduce((a, x) => a + (x.updatedAt || x.createdAt || 0), 0);
  if (key === cacheKey) return C;
  cacheKey = key;
  const active = S.entries.filter(e => e.status !== 'void').sort((a, b) => (a.date || '').localeCompare(b.date || '') || (a.qn || 0) - (b.qn || 0));
  const lines = []; active.forEach(e => (e.lines || []).forEach((l, i) => lines.push({ e, i, date: l.date || e.date, main: l.main || '', sub: l.sub || '', memo: l.memo || e.memo || '', pay: l.pay || e.pay || '', dr: r2(l.dr), cr: r2(l.cr) })));
  const mains = [...new Set(S.accounts.filter(a => a.main && !a.sub).map(a => a.main))].sort((a, b) => a.localeCompare(b, 'ar'));
  const subs = [...new Set(S.accounts.filter(a => a.sub && !a.main).map(a => a.sub))].sort((a, b) => a.localeCompare(b, 'ar'));
  const tdr = r2(lines.reduce((s, l) => s + l.dr, 0)), tcr = r2(lines.reduce((s, l) => s + l.cr, 0));
  const maxQ = S.entries.reduce((m, e) => Math.max(m, e.qn || 0), 0);
  C = { active, lines, mains, subs, tdr, tcr, maxQ };
  return C;
}
const accOf = (name, kind) => S.accounts.find(a => kind === 'main' ? (a.main === name && !a.sub) : (a.sub === name && !a.main));
const clsPill = c => c ? `<span class="pill ${({ 'عميل': 'bl', 'مورد': 'am', 'شريك': 'vi', 'مساهمين': 'vi', 'ممول': 'vi', 'نقدية': 'em', 'تكلفة': 'rd', 'إيراد': 'em', 'أصول': 'gd', 'حقوق ملكية': 'gd' })[c] || ''}">${esc(c)}</span>` : '<span class="mut">—</span>';

// ================== Boot ==================
async function loadTxtConfig() {
  try {
    const t = await (await fetch('firebase-config.txt', { cache: 'no-store' })).text();
    const o = {}; ['apiKey', 'authDomain', 'projectId', 'storageBucket', 'messagingSenderId', 'appId'].forEach(k => { const m = new RegExp(k + '["\']?\\s*:\\s*["\']([^"\']+)["\']').exec(t); if (m) o[k] = m[1]; });
    return o.apiKey ? o : null;
  } catch (e) { return null; }
}
async function boot() {
  const demo = window.MWZ_DEMO === true || /[?&]demo=1/.test(location.search) || location.protocol === 'file:';
  try {
    let cfg = null;
    if (!demo) cfg = await loadTxtConfig();
    if (demo || !cfg) {
      if (!demo) { $('#app').innerHTML = `<div class="auth"><div class="card" style="text-align:center"><img src="${LOGO}" style="width:80px"><h2>البرنامج لسه مش مربوط بقاعدة البيانات</h2><p>ملف <b>firebase-config.txt</b> فاضي. لازم يتلصق فيه كود الربط بتاع Firebase.</p></div></div>`; return; }
      DB = makeLocalDB(); $('#demo').classList.remove('hidden');
    } else DB = await makeFirebaseDB(cfg);
  } catch (e) { $('#app').innerHTML = `<div class="auth"><div class="card"><h2>تعذر تشغيل البرنامج</h2><p>اتأكد من الإنترنت وحدّث الصفحة.</p><p class="mut">${esc(e.message)}</p></div></div>`; return; }
  window.addEventListener('hashchange', route);
  DB.onAuth(onAuth);
  if ('serviceWorker' in navigator && location.protocol === 'https:') navigator.serviceWorker.register('sw.js').catch(() => { });
  setInterval(checkVersion, 5 * 60000); setTimeout(checkVersion, 20000);
}
let versionToast = null;
async function checkVersion() {
  if (!DB || DB.kind !== 'firebase') return;
  try { const v = (await (await fetch('version.json?t=' + Date.now(), { cache: 'no-store' })).json()).v; if (v && v !== APP_VERSION && !versionToast) versionToast = toast('🆕 <b>فيه تحديث جديد للبرنامج</b><br><a class="btn sm g" style="margin-top:8px" onclick="location.reload()">تحديث الآن</a>', 'ok', 0); } catch (e) { }
}
function unsubAll() { Object.values(S.subs).forEach(u => { try { u(); } catch (e) { } }); S.subs = {}; }
async function onAuth(u) {
  unsubAll(); S.auth = u; S.me = null; S.entries = []; S.accounts = []; cacheKey = '';
  if (!u) { renderAuth(); return; }
  $('#app').innerHTML = `<div class="auth"><div class="card" style="text-align:center"><img src="${LOGO}" style="width:80px"><p>جاري التحميل…</p></div></div>`;
  try {
    let me = await DB.get('users', u.uid);
    if (!me) me = await createProfile(u, S.pendingProfile || { name: unameOf(u.email) });
    S.pendingProfile = null;
    S.me = me;
    if (!SS.getItem('mwa_logged_' + u.uid)) { SS.setItem('mwa_logged_' + u.uid, '1'); DB.update('users', u.uid, { lastLogin: Date.now() }).catch(() => { }); log('login', 'دخول من ' + device()); }
    S.subs.me = DB.listenDoc('users', u.uid, d => { if (!d) return; const prev = S.me; S.me = d; if (prev && prev.active && !d.active) { toast('تم إيقاف حسابك من المدير', 'bad'); App.logout(); return; } if (!prev || prev.role !== d.role) subscribe(); render(); });
    subscribe();
    if (!location.hash || location.hash === '#') location.hash = 'home'; else route();
  } catch (e) { $('#app').innerHTML = `<div class="auth"><div class="card"><h2>تعذر التحميل</h2><p class="err">${esc(authErr(e))}</p><button class="btn" onclick="App.logout()">خروج</button></div></div>`; }
}
async function createProfile(u, extra) {
  const uname = unameOf(u.email);
  const role = uname === ADMIN_USERNAME ? 'admin' : 'pending';
  const me = { username: uname, name: extra.name || uname, phone: extra.phone || '', role, active: true, createdAt: Date.now(), lastLogin: Date.now() };
  await DB.set('users', u.uid, me);
  S.me = me; await log('register', `${me.name} (${uname}) — ${ROLES[role]}`);
  return me;
}
function subscribe() {
  ['entries', 'accounts', 'users', 'logs', 'meta'].forEach(k => { if (S.subs[k]) { S.subs[k](); delete S.subs[k]; } });
  if (!canRead()) return;
  const err = e => toast(authErr(e), 'bad');
  S.subs.entries = DB.listen('entries', a => { S.entries = a; S.ready.entries = true; refresh(); }, err);
  S.subs.accounts = DB.listen('accounts', a => { S.accounts = a.filter(x => !x.hidden); S.ready.accounts = true; refresh(); }, err);
  S.subs.meta = DB.listenDoc('meta', 'backup', d => { S.meta.backup = d; }, () => { });
  if (isAdmin()) {
    S.subs.users = DB.listen('users', a => { S.users = a; refresh(); }, err);
    S.subs.logs = DB.listen('logs', a => { S.logs = a; if (S.view === 'log') refresh(); }, err, { orderBy: 'at', limit: 400 });
    setTimeout(backupReminder, 4000);
  }
}
async function log(action, details, ref) { try { if (!S.auth) return; await DB.add('logs', { at: Date.now(), uid: S.auth.uid, name: (S.me && S.me.name) || unameOf(S.auth.email), action, details: details || '', ref: ref || '' }); } catch (e) { } }
function backupReminder() {
  if (!isAdmin()) return; const last = S.meta.backup && S.meta.backup.at;
  if (!last || Date.now() - last > 7 * 86400000) toast(`💾 <b>${last ? 'عدى أكتر من أسبوع من غير نسخة احتياطية' : 'لسه ما اتعملتش نسخة احتياطية'}</b><br><a class="btn sm g" style="margin-top:8px" onclick="location.hash='backup'">اعمل نسخة دلوقتي</a>`, '', 12000);
}

// ================== Auth screens ==================
function renderAuth() {
  const login = S.authTab === 'login';
  $('#app').innerHTML = `<div class="auth"><div class="orb a"></div><div class="orb b"></div>
  <div class="auth-wrap">
   <div class="auth-hero"><div><div class="lg"><img src="${LOGO}" alt=""><div><b>MAWAZEN</b><span>موازن العقارية</span></div></div>
     <h1>نظام <em>الحسابات</em><br>والقيود اليومية</h1><p>${CO_NAME}</p>
     <div class="feats"><div><i>◆</i>قيود يومية متوازنة</div><div><i>◆</i>كشوف حساب فورية</div><div><i>◆</i>ميزان مراجعة لحظي</div><div><i>◆</i>صلاحيات وسجل لكل عملية</div></div></div>
     <small>بياناتك محفوظة على سيرفرات آمنة ومتاحة من أي جهاز</small></div>
   <div class="auth-card">
     <h2>${login ? 'تسجيل الدخول' : 'حساب جديد'}</h2><div class="mut">${login ? 'ادخل باسم المستخدم وكلمة المرور' : 'الحساب الجديد بيستنى موافقة المدير قبل ما يشوف أي بيانات'}</div>
     <div class="tabs"><a class="${login ? 'on' : ''}" onclick="S.authTab='login';renderAuth()">دخول</a><a class="${login ? '' : 'on'}" onclick="S.authTab='reg';renderAuth()">حساب جديد</a></div>
     <form onsubmit="event.preventDefault();App.${login ? 'login' : 'register'}()">
      ${login ? '' : '<label class="f"><span>الاسم بالكامل</span><input id="aName" required></label>'}
      <label class="f"><span>اسم المستخدم</span><input id="aUser" class="ltr" autocomplete="username" required placeholder="مثال: khaled"></label>
      <label class="f"><span>كلمة المرور</span><input id="aPass" type="password" autocomplete="${login ? 'current-password' : 'new-password'}" required></label>
      <div id="aErr" class="err" style="min-height:22px;font-weight:600"></div>
      <button class="btn p blk" style="padding:13px;font-size:16px">${login ? 'دخول' : 'إنشاء الحساب'}</button>
     </form>
     <div class="mut" style="margin-top:16px;font-size:12.5px;text-align:center">نسخة ${APP_VERSION}</div>
   </div></div></div>`;
}

// ================== Routing / layout (نفس ترتيب وأسماء برنامج الأكسس) ==================
function route() { const h = (location.hash || '#home').slice(1).split('/'); S.view = h[0] || 'home'; S.arg = h.slice(1).join('/') || null; if (S.view === 'entry') S.draft = null; if (S.view === 'accounts') S.accCur = S.arg || null; render(); window.scrollTo(0, 0); }
let rT = null; function refresh() { clearTimeout(rT); rT = setTimeout(() => { if (S.view === 'entry' && S.draft && S.draft.dirty) return renderTotalsOnly(); if (S.view === 'accounts' && S.accDirty) return; render(); }, 60); }
const TITLES = { home: 'الشاشة الرئيسية', entry: 'تسجيل قيد', journal: 'اليومية', search: 'بحث', accounts: 'الحسابات', statement: 'كشف حساب', detail: 'كشف حساب تفصيلى', trial: 'ميزان مراجعة', backup: 'نسخة احتياطية', users: 'المستخدمين', log: 'سجل العمليات', me: 'حسابي' };
function closeDrawer() { }
function openDrawer() { location.hash = 'home'; }
function shell(body) {
  const t = TITLES[S.view] || '';
  const ini = (S.me.name || '?').trim().slice(0, 1).toUpperCase();
  const home = S.view === 'home';
  return `<div class="win">
  <header class="wbar noprint"><a class="wbrand" href="#home"><img src="${LOGO}" alt=""><span><b>MAWAZEN</b><small>موازن العقارية · الحسابات</small></span></a>
   <div class="wtitle">${home ? '' : `<h1>${t}</h1>`}</div>
   <div class="wact">${home ? `<a class="uchip" href="#me"><span class="av">${esc(ini)}</span><span><b>${esc(S.me.name)}</b><small>${ROLES[S.me.role] || ''}</small></span></a>` : `<a class="wbtn" onclick="history.length>1?history.back():location.hash='home'" title="رجوع">→ رجوع</a><a class="wbtn home" href="#home" title="الشاشة الرئيسية">🏠 الرئيسية</a><a class="wx" href="#home" title="قفل الشاشة">✕</a>`}</div></header>
  <div class="page ${home ? 'homepage' : ''}"><div class="printhead"><img src="${LOGO}"><div><b>MAWAZEN موازن العقارية</b><small>${CO_NAME}</small><small>${t} — طُبع ${fmtDate(Date.now())}</small></div></div>${body}</div>
  <nav class="bottomnav noprint"><a class="${home ? 'on' : ''}" href="#home"><i>🏠</i>الرئيسية</a><a class="${S.view === 'journal' ? 'on' : ''}" href="#journal"><i>📒</i>اليومية</a>${canAdd() ? `<a class="add" href="#entry"><i>＋</i>التسجيل</a>` : ''}<a class="${S.view === 'statement' ? 'on' : ''}" href="#statement"><i>📄</i>كشف حساب</a><a class="${S.view === 'search' ? 'on' : ''}" href="#search"><i>🔎</i>بحث</a></nav></div>`;
}
function render() {
  if (!S.auth) return renderAuth();
  if (!S.me) return;
  if (S.me.role === 'pending' || !S.me.active) { $('#app').innerHTML = `<div class="auth"><div class="orb a"></div><div class="orb b"></div><div class="card" style="text-align:center"><img src="${LOGO}" style="width:90px"><h2>أهلاً ${esc(S.me.name)}</h2><p style="line-height:1.9">حسابك اتعمل باسم المستخدم <b class="ltr">${esc(S.me.username)}</b>.<br>${S.me.active ? 'مستني المدير يوافق ويحدد صلاحيتك. أول ما يوافق هتلاقي البرنامج اتفتح لوحده.' : 'الحساب ده موقوف. كلّم مدير البرنامج.'}</p><button class="btn w" onclick="App.logout()">خروج</button></div></div>`; return; }
  const V = { home: vHome, entry: vEntry, journal: vJournal, search: vSearch, accounts: vAccounts, statement: () => vStatement(false), detail: () => vStatement(true), trial: vTrial, backup: vBackup, users: vUsers, log: vLog, me: vMe }[S.view] || vHome;
  if ((['backup', 'users', 'log'].includes(S.view) && !isAdmin())) { location.hash = 'home'; return; }
  const loading = !(S.ready.entries && S.ready.accounts) && !['me', 'users', 'log'].includes(S.view);
  $('#app').innerHTML = shell(loading ? '<div class="empty"><div class="big">⏳</div>جاري تحميل البيانات…</div>' : V());
  if (S.view === 'entry' && !loading) renderTotalsOnly();
}

// ================== الشاشة الرئيسية (نفس أزرار الأكسس) ==================
function vHome() {
  const dateStr = new Date().toLocaleDateString('ar-EG', { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' });
  const tm = new Date().toLocaleTimeString('ar-EG', { hour: '2-digit', minute: '2-digit' });
  const pend = isAdmin() ? S.users.filter(u => u.role === 'pending' && u.active).length : 0;
  const side = [
    { n: 'الأقساط', soon: 'المرحلة الجاية' }, { n: 'سند قبض', soon: 'المرحلة الجاية' },
    { n: 'نسخة احتياطية', k: 'backup', admin: true }, { n: 'التقارير', soon: 'المرحلة الجاية' }, { n: 'قطع الشراكة', soon: 'المرحلة الرابعة' }
  ].filter(b => !b.admin || isAdmin());
  const bottom = [{ n: 'اليومية', k: 'journal', i: '📒' }, { n: 'الحسابات', k: 'accounts', i: '🗂️' }, { n: 'كشف حساب', k: 'statement', i: '📄' }, { n: 'بحث', k: 'search', i: '🔎' }, canAdd() ? { n: 'التسجيل اليومي', k: 'entry', i: '✍️', main: true } : null].filter(Boolean);
  return `<div class="splash">
    <div class="sp-center"><img src="${LOGO}" alt=""><b>MAWAZEN</b><span>موازن العقارية</span><small>${CO_NAME}</small></div>
    <div class="sp-panel"><div class="sp-clock"><small>${dateStr}</small><b>${tm}</b></div>
      ${side.map(b => `<a class="pbtn ${b.soon ? 'dis' : ''}" ${b.k ? `href="#${b.k}"` : ''}>${b.n}${b.soon ? `<em>${b.soon}</em>` : ''}</a>`).join('')}
      ${isAdmin() ? `<div class="sp-admin"><a href="#users">👥 المستخدمين${pend ? ` <span class="badge">${pend}</span>` : ''}</a><a href="#log">🕘 سجل العمليات</a></div>` : ''}
    </div>
    <div class="sp-bottom">${bottom.map(b => `<a class="bbtn ${b.main ? 'main' : ''}" href="#${b.k}"><i>${b.i}</i>${b.n}</a>`).join('')}</div>
  </div>
  ${pend ? `<div class="card" style="margin-top:14px;background:var(--gold-l)"><b>👥 فيه ${pend} مستخدم جديد مستني موافقتك.</b> <a class="btn sm g" href="#users" style="margin-right:8px">افتح المستخدمين</a></div>` : ''}`;
}

// ================== تسجيل قيد (نفس شاشة الأكسس) ==================
function entryOrder() { return [...S.entries].filter(e => e.status !== 'void' || isAdmin()).sort((a, b) => (a.date || '').localeCompare(b.date || '') || (a.qn || 0) - (b.qn || 0)); }
const emptyLine = (dr) => ({ main: '', sub: '', date: dr ? dr.date : todayISO(), memo: '', pay: dr ? dr.pay : '', dr: '', cr: '' });
function newDraft() { const d = D(); const dr = { id: null, qn: null, date: todayISO(), memo: '', pay: '', lines: [], nextHint: d.maxQ + 1 }; dr.lines = [emptyLine(dr)]; return dr; }
function loadDraft(e) { const dr = { id: e.id, qn: e.qn, date: e.date, memo: e.memo || '', pay: e.pay || '', status: e.status, lines: (e.lines || []).map(l => ({ main: l.main || '', sub: l.sub || '', date: l.date || e.date, memo: l.memo || '', pay: l.pay || '', dr: l.dr || '', cr: l.cr || '' })) }; if (canEditDraft(dr)) dr.lines.push(emptyLine(dr)); return dr; }
const canEditDraft = dr => !dr.id ? canAdd() : (isAdmin() && dr.status !== 'void');
function vEntry() {
  if (S.draft && S.arg && S.draft.id !== S.arg && !S.draft.dirty) S.draft = null;
  if (!S.draft) { const e = S.arg && S.entries.find(x => x.id === S.arg); S.draft = e ? loadDraft(e) : (canAdd() ? newDraft() : null); if (!S.draft) { const last = entryOrder().slice(-1)[0]; if (!last) return '<div class="empty">مفيش قيود</div>'; S.draft = loadDraft(last); } }
  const dr = S.draft, d = D(), ed = canEditDraft(dr), dis = ed ? '' : 'disabled';
  const ord = entryOrder(); const pos = dr.id ? ord.findIndex(e => e.id === dr.id) + 1 : 0;
  const opts = (list, v) => `<option value=""></option>` + list.map(m => `<option ${m === v ? 'selected' : ''}>${esc(m)}</option>`).join('') + (v && !list.includes(v) ? `<option selected>${esc(v)}</option>` : '');
  return `<div class="form">
   <div class="fhead">
    <div class="fcol">
     <label class="fl big"><span>رقم القيد</span><input value="${dr.id ? dr.qn : dr.nextHint}" disabled class="qnin"></label>
     <label class="fl"><span>التاريخ</span><input type="date" value="${esc(dr.date)}" ${dis} onchange="App.dset('date',this.value)"></label>
     <label class="fl"><span>طريقة الدفع</span><input list="payL" value="${esc(dr.pay)}" ${dis} oninput="App.dset('pay',this.value)"><datalist id="payL">${PAYS.map(p => `<option>${p}</option>`).join('')}</datalist></label>
    </div>
    <label class="fl memo"><span>بيان</span><textarea ${dis} oninput="App.dset('memo',this.value)" placeholder="بيان القيد">${esc(dr.memo)}</textarea></label>
    <div class="tots" id="totbar"></div>
   </div>
   <div class="fbtns noprint">
    ${canAdd() ? '<a class="abtn g" onclick="App.newRec()">سجل جديد</a>' : ''}
    <a class="abtn" onclick="App.goRec('last')">السجل الأخير</a>
    <a class="abtn" onclick="App.goRec(-1)">◀ السابق</a><a class="abtn" onclick="App.goRec(1)">التالي ▶</a>
    ${ed ? `<a class="abtn p" id="saveBtn" onclick="App.saveEntry()">💾 حفظ البيانات</a>` : ''}
    ${dr.id ? `<a class="abtn" onclick="App.printEntry('${dr.id}')">🖨️ طباعة القيد</a>` : ''}
    ${dr.id && isAdmin() && dr.status !== 'void' ? `<a class="abtn d" onclick="App.voidEntry('${dr.id}')">🚫 إلغاء القيد</a>` : ''}
    ${dr.id && isAdmin() && dr.status === 'void' ? `<a class="abtn" onclick="App.restoreEntry('${dr.id}')">↩️ رجّع القيد</a>` : ''}
    <span class="recpos">${dr.id ? `قيد ${pos} من ${ord.length}${dr.status === 'void' ? ' · <b class="cr">ملغي</b>' : ''}${!ed && !isAdmin() ? ' · للعرض بس' : ''}` : '<b class="ok">قيد جديد</b>'}</span>
   </div>
   <div class="sheet"><div class="srow shead"><span>الرئيسى</span><span>الفرعى</span><span>التاريخ</span><span>بيان</span><span>رقم الشيك</span><span>رقم القيد</span><span>مدين</span><span>دائن</span><span></span></div>
    <div id="lines">${dr.lines.map((l, i) => `<div class="srow ${i === dr.lines.length - 1 && ed && !l.main && !l.sub && !+l.dr && !+l.cr ? 'newrow' : ''}">
      <select ${dis} onchange="App.lset(${i},'main',this.value)">${opts(d.mains, l.main)}</select>
      <select ${dis} onchange="App.lset(${i},'sub',this.value)">${opts(d.subs, l.sub)}</select>
      <input type="date" ${dis} value="${esc(l.date)}" onchange="App.lset(${i},'date',this.value)">
      <input ${dis} class="lm" value="${esc(l.memo)}" placeholder="${esc(dr.memo)}" oninput="App.lset(${i},'memo',this.value)">
      <input ${dis} value="${esc(l.pay)}" placeholder="${esc(dr.pay)}" oninput="App.lset(${i},'pay',this.value)">
      <span class="sq">${dr.id ? dr.qn : (dr.nextHint || '')}</span>
      <input ${dis} class="dr" type="number" inputmode="decimal" min="0" step="any" value="${l.dr === '' || l.dr == null || +l.dr === 0 ? '' : l.dr}" oninput="App.lset(${i},'dr',this.value)" placeholder="مدين">
      <input ${dis} class="cr" type="number" inputmode="decimal" min="0" step="any" value="${l.cr === '' || l.cr == null || +l.cr === 0 ? '' : l.cr}" oninput="App.lset(${i},'cr',this.value)" placeholder="دائن">
      ${ed ? `<button class="x" title="امسح السطر" onclick="App.ldel(${i})">✕</button>` : '<span></span>'}</div>`).join('')}</div>
   </div>
   ${ed ? '<div class="hint">السطر الأخير فاضي دايمًا زي الأكسس: أول ما تكتب فيه، سطر جديد بيظهر تحته. الحساب لازم يتختار من القائمة، والقيد ما بيتحفظش غير لو متوازن.</div>' : ''}
  </div>`;
}
function draftTotals() { const dr = S.draft; const a = r2(dr.lines.reduce((s, l) => s + (+l.dr || 0), 0)), b = r2(dr.lines.reduce((s, l) => s + (+l.cr || 0), 0)); return { a, b, diff: r2(a - b) }; }
function renderTotalsOnly() { const t = $('#totbar'); if (!t || !S.draft) return render(); const { a, b, diff } = draftTotals(); t.innerHTML = `<div class="a"><span>إجمالي المدين</span><b class="num">${fmt(a)}</b></div><div class="b"><span>إجمالي الدائن</span><b class="num">${fmt(b)}</b></div><div class="c ${diff ? 'bad' : ''}"><span>${diff ? 'الفرق (مش متوازن)' : 'الفرق — متوازن ✓'}</span><b class="num">${fmt(Math.abs(diff))}</b></div>`; }

// ================== اليومية (نفس أعمدة الأكسس) ==================
function vJournal() {
  const from = F('jFrom', ''), to = F('jTo', ''), q = F('jQ', '');
  let rows = D().lines.filter(l => (!from || l.date >= from) && (!to || l.date <= to));
  if (q) { const n = norm(q); rows = rows.filter(l => String(l.e.qn) === q.trim() || norm(l.main + ' ' + l.sub + ' ' + l.memo + ' ' + l.pay).includes(n)); }
  const tdr = r2(rows.reduce((s, l) => s + l.dr, 0)), tcr = r2(rows.reduce((s, l) => s + l.cr, 0));
  let prevQ = null, band = 0;
  return `<div class="bar noprint"><label class="f"><span>من تاريخ</span><input type="date" value="${from}" onchange="App.setF('jFrom',this.value)"></label><label class="f"><span>إلى تاريخ</span><input type="date" value="${to}" onchange="App.setF('jTo',this.value)"></label>
   <label class="f grow"><span>بحث</span><input value="${esc(q)}" placeholder="رقم قيد، بيان، اسم حساب…" oninput="App.setF('jQ',this.value,1)"></label>
   <a class="abtn" onclick="App.setF('jFrom','');App.setF('jTo','');App.setF('jQ','')">الكل</a><a class="abtn p" onclick="window.print()">🖨️ معاينة وطباعة</a></div>
   <div class="tw"><table class="t"><thead><tr><th>التاريخ</th><th>الرئيسى</th><th>الفرعى</th><th>بيان</th><th>رقم الشيك</th><th>رقم القيد</th><th class="n">المبلغ المدين</th><th class="n">المبلغ الدائن</th></tr></thead><tbody>
   ${rows.map(l => { if (l.e.qn !== prevQ) { band ^= 1; prevQ = l.e.qn; } return `<tr class="${band ? 'bandA' : 'bandB'}"><td class="nw">${fmtDate(l.date)}</td><td class="nw">${esc(l.main)}</td><td class="nw"><b>${esc(l.sub)}</b></td><td class="wrap">${esc(l.memo)}</td><td class="nw">${esc(l.pay)}</td><td><a class="qn" href="#entry/${l.e.id}" title="افتح القيد">${l.e.qn}</a></td><td class="n num dr">${fmt0(l.dr)}</td><td class="n num cr">${fmt0(l.cr)}</td></tr>`; }).join('') || '<tr><td colspan="8" class="empty">مفيش حركات</td></tr>'}
   <tr class="tot"><td colspan="6">الإجمالي (${rows.length} سطر)</td><td class="n num">${fmt(tdr)}</td><td class="n num">${fmt(tcr)}</td></tr></tbody></table></div>`;
}

// ================== بحث (نموزج بحث — عمليات البحث) ==================
function vSearch() {
  const q = F('sQ', ''), day = F('sDay', '');
  let res = [];
  if (q.trim()) { const n = norm(q), num = parseFloat(q.replace(/,/g, '')); res = D().lines.filter(l => String(l.e.qn) === q.trim() || norm(l.main + ' ' + l.sub + ' ' + l.memo + ' ' + l.pay).includes(n) || (!isNaN(num) && (r2(l.dr) === r2(num) || r2(l.cr) === r2(num)))); }
  else if (day) res = D().lines.filter(l => l.date === day);
  return `<div class="ops noprint"><div class="opsh">عمليات البحث</div>
    <div class="opsgrid"><a class="obtn" href="#detail"><i>📑</i>كشف حساب تفصيلى<small>حساب من تاريخ لتاريخ</small></a><a class="obtn" href="#trial"><i>⚖️</i>ميزان مراجعة<small>أرصدة كل الحسابات</small></a><a class="obtn" href="#statement"><i>📄</i>كشف حساب<small>حساب رئيسي أو فرعي</small></a><a class="obtn" href="#journal"><i>📒</i>اليومية<small>كل الحركات</small></a></div></div>
   <div class="card noprint" style="margin-top:14px"><div class="grid2"><label class="f" style="margin:0"><span>بحث عام بالتاريخ</span><input type="date" value="${day}" onchange="App.setF('sQ','');App.setF('sDay',this.value)"></label>
    <label class="f" style="margin:0"><span>أو اكتب: رقم قيد، جزء من البيان، اسم حساب، أو مبلغ</span><input value="${esc(q)}" placeholder="مثال: 1068 أو حجازي أو 165000" oninput="App.setF('sQ',this.value,1)"></label></div></div>
   ${q.trim() || day ? `<div class="row" style="margin:12px 0"><span class="pill em">${res.length} نتيجة</span><a class="abtn sm" onclick="window.print()">🖨️ طباعة</a></div><div class="tw"><table class="t"><thead><tr><th>التاريخ</th><th>الرئيسى</th><th>الفرعى</th><th>بيان</th><th>رقم الشيك</th><th>رقم القيد</th><th class="n">مدين</th><th class="n">دائن</th></tr></thead><tbody>${res.map(l => `<tr><td class="nw">${fmtDate(l.date)}</td><td class="nw">${esc(l.main)}</td><td class="nw"><b>${esc(l.sub)}</b></td><td class="wrap">${esc(l.memo)}</td><td class="nw">${esc(l.pay)}</td><td><a class="qn" href="#entry/${l.e.id}">${l.e.qn}</a></td><td class="n num dr">${fmt0(l.dr)}</td><td class="n num cr">${fmt0(l.cr)}</td></tr>`).join('') || '<tr><td colspan="8" class="empty">مفيش نتايج</td></tr>'}</tbody></table></div>` : ''}`;
}

// ================== الحسابات (اضافة حساب — نفس شاشة الأكسس) ==================
function accOrder() { return [...S.accounts].sort((a, b) => (a.code || 0) - (b.code || 0)); }
function vAccounts() {
  const ord = accOrder(); let a = S.accCur === 'new' ? null : (S.accCur ? ord.find(x => x.id === S.accCur) : ord[ord.length - 1]);
  if (S.accCur !== 'new' && a) S.accCur = a.id;
  const isNew = S.accCur === 'new' || !a; const ed = isNew ? canAdd() : isAdmin(); const dis = ed ? '' : 'disabled';
  const used = a && D().lines.some(l => (a.main && l.main === a.main) || (a.sub && l.sub === a.sub));
  const pos = a && !isNew ? ord.findIndex(x => x.id === a.id) + 1 : 0;
  const nextCode = ord.reduce((m, x) => Math.max(m, x.code || 0), 0) + 1;
  const v = k => esc(a && !isNew ? (a[k] || '') : '');
  const q = F('aQ', ''); let list = ord; if (q) list = ord.filter(x => norm((x.main || '') + ' ' + (x.sub || '') + ' ' + (x.cls || '')).includes(norm(q)));
  return `<div class="grid-acc"><div class="form accform">
   <div class="ftitle">اضافة حساب</div>
   <div class="accfields">
    <label class="fl"><span>الكود</span><input value="${isNew ? nextCode : (a.code || '')}" disabled class="qnin"></label>
    <label class="fl"><span>حساب الرئيسي</span><input id="afMain" value="${v('main')}" ${dis} ${used && a.main ? 'disabled' : ''} oninput="S.accDirty=1"></label>
    <label class="fl"><span>الحساب الفرعي</span><input id="afSub" value="${v('sub')}" ${dis} ${used && a.sub ? 'disabled' : ''} oninput="S.accDirty=1"></label>
    <label class="fl"><span>التصنيف</span><select id="afCls" ${dis} onchange="S.accDirty=1"><option value=""></option>${CLASSES.map(c => `<option ${a && !isNew && a.cls === c ? 'selected' : ''}>${c}</option>`).join('')}</select></label>
    <label class="fl"><span>رقم القسيمة</span><input id="afPlot" value="${v('plot')}" ${dis} oninput="S.accDirty=1"></label>
    <label class="fl"><span>رقم القطعة</span><input id="afBlock" value="${v('block')}" ${dis} oninput="S.accDirty=1"></label>
    <label class="fl"><span>المنطقة</span><input id="afArea" value="${v('area')}" ${dis} oninput="S.accDirty=1"></label>
    <label class="fl"><span>المحافظة</span><input id="afGov" value="${v('gov')}" ${dis} oninput="S.accDirty=1"></label>
    <label class="fl"><span>شارع</span><input id="afStreet" value="${v('street')}" ${dis} oninput="S.accDirty=1"></label>
    <label class="fl"><span>جادة</span><input id="afNotes" value="${v('notes')}" ${dis} oninput="S.accDirty=1"></label>
   </div>
   ${used ? '<div class="hint">اسم الحساب مش بيتغير لأن عليه حركات في القيود.</div>' : ''}
   <div class="fbtns col noprint">
    ${canAdd() ? '<a class="abtn g" onclick="App.accGo(\'new\')">صفحة جديدة</a>' : ''}
    ${ed ? '<a class="abtn p" onclick="App.accSave()">💾 حفظ البيانات</a>' : ''}
    <a class="abtn" onclick="App.accGo('first')">السجل الأول</a><a class="abtn" onclick="App.accGo('last')">السجل الأخير</a>
    <a class="abtn" onclick="App.accGo(1)">السجل التالي</a><a class="abtn" onclick="App.accGo(-1)">السجل السابق</a>
    ${isAdmin() && !isNew && !used ? `<a class="abtn d" onclick="App.accDel('${a.id}')">حذف سجل</a>` : ''}
    <span class="recpos">${isNew ? '<b class="ok">حساب جديد</b>' : `حساب ${pos} من ${ord.length}`}</span>
   </div></div>
   <div class="card acclist"><label class="f"><span>كل الحسابات — دوس على حساب يفتحه فوق</span><input value="${esc(q)}" placeholder="بحث" oninput="App.setF('aQ',this.value,1)"></label>
    <div class="tw" style="max-height:520px"><table class="t"><thead><tr><th>الكود</th><th>الرئيسي</th><th>الفرعي</th><th>التصنيف</th></tr></thead><tbody>
    ${list.map(x => `<tr class="${a && x.id === a.id && !isNew ? 'sel' : ''}" onclick="App.accGo('${x.id}')" style="cursor:pointer"><td class="mut">${x.code || ''}</td><td class="nw">${esc(x.main || '')}</td><td class="nw"><b>${esc(x.sub || '')}</b></td><td>${clsPill(x.cls)}</td></tr>`).join('')}</tbody></table></div></div></div>`;
}

// ================== كشف حساب / كشف حساب تفصيلى ==================
function vStatement(detail) {
  const d = D(); const m = F('stMain', ''), s = F('stSub', ''), from = detail ? F('stFrom', '') : '', to = detail ? F('stTo', '') : '';
  const pick = `<div class="bar noprint stpick"><label class="f"><span>الرئيسى</span><select onchange="App.setF('stMain',this.value)"><option value=""></option>${d.mains.map(x => `<option ${x === m ? 'selected' : ''}>${esc(x)}</option>`).join('')}</select></label>
   <label class="f"><span>الفرعى</span><select onchange="App.setF('stSub',this.value)"><option value=""></option>${d.subs.map(x => `<option ${x === s ? 'selected' : ''}>${esc(x)}</option>`).join('')}</select></label>
   ${detail ? `<label class="f"><span>من تاريخ</span><input type="date" value="${from}" onchange="App.setF('stFrom',this.value)"></label><label class="f"><span>الى تاريخ</span><input type="date" value="${to}" onchange="App.setF('stTo',this.value)"></label>` : ''}
   <a class="abtn" onclick="App.clearSt()">مسح</a><a class="abtn p" onclick="window.print()">🖨️ معاينة وطباعة</a>${detail ? '' : '<a class="abtn" href="#detail">كشف حساب تفصيلى ←</a>'}</div>`;
  if (!m && !s) return pick + `<div class="empty"><div class="big">📄</div>اختار الحساب الرئيسى أو الفرعى (أو الاتنين) عشان يظهر الكشف${detail ? '، وحدد من تاريخ والى تاريخ' : ''}</div>`;
  const all = d.lines.filter(l => (!m || l.main === m) && (!s || l.sub === s));
  const open = from ? r2(all.filter(l => l.date < from).reduce((a, l) => a + l.dr - l.cr, 0)) : 0;
  const rows = all.filter(l => (!from || l.date >= from) && (!to || l.date <= to));
  let bal = open, tdr = 0, tcr = 0;
  const body = rows.map(l => { bal = r2(bal + l.dr - l.cr); tdr += l.dr; tcr += l.cr; return `<tr><td class="nw">${fmtDate(l.date)}</td><td class="nw">${esc(l.main)}</td><td class="nw"><b>${esc(l.sub)}</b></td><td class="wrap">${esc(l.memo)}</td><td class="nw">${esc(l.pay)}</td><td><a class="qn" href="#entry/${l.e.id}">${l.e.qn}</a></td><td class="n num dr">${fmt0(l.dr)}</td><td class="n num cr">${fmt0(l.cr)}</td><td class="n num"><b class="${bal > 0 ? 'dr' : bal < 0 ? 'cr' : ''}">${fmt(bal)}</b></td></tr>`; }).join('');
  return pick + `<div class="sthead"><b>كشف حساب: ${esc([m, s].filter(Boolean).join(' / '))}</b><span>${detail && (from || to) ? `من ${from ? fmtDate(from) : 'البداية'} الى ${to ? fmtDate(to) : 'النهارده'}` : 'كل الفترات'}</span><span class="pill em">الرصيد <b class="num">${fmt(bal)}</b> ${bal > 0 ? 'مدين' : bal < 0 ? 'دائن' : ''}</span></div>
   <div class="tw"><table class="t"><thead><tr><th>التاريخ</th><th>الرئيسى</th><th>الفرعى</th><th>بيان</th><th>رقم الشيك</th><th>رقم القيد</th><th class="n">مدين</th><th class="n">دائن</th><th class="n">الرصيد</th></tr></thead><tbody>
   ${from ? `<tr class="open"><td colspan="8">رصيد أول المدة (قبل ${fmtDate(from)})</td><td class="n num">${fmt(open)}</td></tr>` : ''}${body || '<tr><td colspan="9" class="empty">مفيش حركات</td></tr>'}
   <tr class="tot"><td colspan="6">Total — الإجمالي (${rows.length} حركة)</td><td class="n num">${fmt(tdr)}</td><td class="n num">${fmt(tcr)}</td><td class="n num">${fmt(bal)}</td></tr></tbody></table></div>`;
}

// ================== Views ==================
// ---------- ميزان المراجعة ----------
function vTrial() {
  const d = D(); const by = F('tbBy', 'sub'), plot = F('tbPlot', ''), from = F('tbFrom', ''), to = F('tbTo', ''), hideZero = F('tbZero', false);
  const rows = {}; d.lines.filter(l => (!plot || l.main === plot) && (!from || l.date >= from) && (!to || l.date <= to)).forEach(l => { const k = by === 'main' ? l.main : l.sub; if (!rows[k]) rows[k] = { dr: 0, cr: 0 }; rows[k].dr += l.dr; rows[k].cr += l.cr; });
  let list = Object.entries(rows).map(([k, v]) => ({ k, dr: r2(v.dr), cr: r2(v.cr), bal: r2(v.dr - v.cr), acc: accOf(k, by) }));
  if (hideZero) list = list.filter(x => x.bal !== 0);
  list.sort((a, b) => ((a.acc && a.acc.cls) || 'ي').localeCompare((b.acc && b.acc.cls) || 'ي', 'ar') || a.k.localeCompare(b.k, 'ar'));
  const tdr = r2(list.reduce((s, x) => s + x.dr, 0)), tcr = r2(list.reduce((s, x) => s + x.cr, 0));
  const balanced = Math.abs(tdr - tcr) < 0.01;
  return `<div class="bar"><div class="seg"><a class="${by === 'sub' ? 'on' : ''}" onclick="App.setF('tbBy','sub')">بالحساب الفرعي</a><a class="${by === 'main' ? 'on' : ''}" onclick="App.setF('tbBy','main')">بالحساب الرئيسي</a></div>
   <label class="f"><span>القطعة / الحساب الرئيسي</span><select onchange="App.setF('tbPlot',this.value)"><option value="">الكل</option>${d.mains.map(x => `<option ${x === plot ? 'selected' : ''}>${esc(x)}</option>`).join('')}</select></label>
   <label class="f"><span>من تاريخ</span><input type="date" value="${from}" onchange="App.setF('tbFrom',this.value)"></label><label class="f"><span>إلى تاريخ</span><input type="date" value="${to}" onchange="App.setF('tbTo',this.value)"></label>
   <label class="chip ${hideZero ? 'on' : ''}" onclick="App.setF('tbZero',${!hideZero})">إخفاء الصفري</label><a class="btn p" onclick="window.print()">🖨️ طباعة</a></div>
   <div class="kpis" style="margin-top:0"><div class="kpi"><div class="ic bg1">⬆️</div><div><b class="num">${fmt(tdr)}</b><span>إجمالي المدين</span></div></div><div class="kpi"><div class="ic bg6">⬇️</div><div><b class="num">${fmt(tcr)}</b><span>إجمالي الدائن</span></div></div><div class="kpi"><div class="ic ${balanced ? 'bg7' : 'bg6'}">${balanced ? '✓' : '!'}</div><div><b>${balanced ? 'متوازن' : fmt(tdr - tcr)}</b><span>${balanced ? 'المدين = الدائن' : 'فرق'}</span></div></div><div class="kpi"><div class="ic bg5">🗂️</div><div><b>${list.length}</b><span>حساب</span></div></div></div>
   <div class="tw"><table class="t"><thead><tr><th>الحساب</th><th>التصنيف</th><th class="n">مدين</th><th class="n">دائن</th><th class="n">الرصيد</th><th>الحالة</th></tr></thead><tbody>
   ${list.map(x => `<tr><td class="nw"><a onclick="App.openSt('${by}',${JSON.stringify(x.k).replace(/"/g, '&quot;')})"><b>${esc(x.k)}</b></a>${x.acc ? '' : ' <span class="pill rd">غير مسجل في الدليل</span>'}</td><td>${clsPill(x.acc && x.acc.cls)}</td><td class="n num dr">${fmt0(x.dr)}</td><td class="n num cr">${fmt0(x.cr)}</td><td class="n num"><b>${fmt(x.bal)}</b></td><td class="nw">${x.bal > 0 ? '<span class="pill em">مدين</span>' : x.bal < 0 ? '<span class="pill rd">دائن</span>' : '<span class="pill">مقفول</span>'}</td></tr>`).join('')}
   <tr class="tot"><td colspan="2">الإجمالي</td><td class="n num">${fmt(tdr)}</td><td class="n num">${fmt(tcr)}</td><td class="n num">${fmt(tdr - tcr)}</td><td></td></tr></tbody></table></div>`;
}

// ---------- النسخ الاحتياطي ----------
function vBackup() {
  const last = S.meta.backup && S.meta.backup.at; const empty = S.entries.length === 0;
  return `<div class="grid2"><div class="card"><h2><span class="dot"></span>نسخة احتياطية</h2><p style="line-height:1.9">بتنزّل ملفين على جهازك: <b>Excel</b> فيه كل القيود والحسابات تقدر تفتحه وتقراه، وملف <b>JSON</b> يقدر يرجّع البرنامج زي ما هو. حطهم بعدها على Google Drive أو فلاشة.</p>
    <p class="mut">آخر نسخة: ${last ? fmtDT(last) : 'لسه ما اتعملتش'}</p><div class="row"><a class="btn p" onclick="App.backupNow()">💾 اعمل نسخة دلوقتي</a></div></div>
   <div class="card"><h2><span class="dot" style="background:var(--gold)"></span>بيانات الأكسس</h2>${empty ? `<p style="line-height:1.9">البرنامج لسه فاضي. اختار ملف <b>mowazen_data.json</b> اللي اتعمل من برنامج الأكسس عشان كل القيود والحسابات تتنقل.</p><input type="file" accept=".json,application/json" onchange="App.importFile(this.files[0])">` : `<p style="line-height:1.9">البيانات اتنقلت من الأكسس ${S.meta.import ? 'يوم ' + fmtDT(S.meta.import.at) : ''}. الاستيراد مقفول عشان البيانات ما تتكررش.</p>`}</div></div>`;
}

// ---------- المستخدمين ----------
function vUsers() {
  const list = [...S.users].sort((a, b) => ({ pending: 0, admin: 1, accountant: 2, viewer: 3 }[a.role] - { pending: 0, admin: 1, accountant: 2, viewer: 3 }[b.role]));
  return `<div class="card" style="margin-bottom:14px;line-height:1.9"><b>الصلاحيات:</b> <span class="pill gd">مدير</span> كل حاجة ومنها التعديل والإلغاء · <span class="pill em">محاسب</span> يسجّل قيود ويضيف حسابات ويطبع، ومايقدرش يعدّل أو يلغي · <span class="pill bl">مشاهد</span> يشوف ويطبع بس · <span class="pill am">في انتظار الموافقة</span> مش شايف أي أرقام.</div>
   <div class="tw"><table class="t"><thead><tr><th>الاسم</th><th>اسم المستخدم</th><th>الصلاحية</th><th>الحالة</th><th>آخر دخول</th></tr></thead><tbody>
   ${list.map(u => { const self = S.auth && u.id === S.auth.uid; return `<tr><td class="nw"><b>${esc(u.name)}</b>${self ? ' <span class="pill">أنت</span>' : ''}</td><td class="ltr nw">${esc(u.username)}</td><td><select style="width:auto" ${self ? 'disabled' : ''} onchange="App.setRole('${u.id}',this.value)">${Object.entries(ROLES).map(([k, n]) => `<option value="${k}" ${u.role === k ? 'selected' : ''}>${n}</option>`).join('')}</select></td><td>${self ? '<span class="pill em">شغال</span>' : `<a class="btn sm ${u.active ? 'w' : 'd'}" onclick="App.toggleActive('${u.id}')">${u.active ? 'شغال — إيقاف' : 'موقوف — تشغيل'}</a>`}</td><td class="nw mut">${u.lastLogin ? fmtDT(u.lastLogin) : ''}</td></tr>`; }).join('')}
   </tbody></table></div>`;
}
const ACT = { login: 'دخول', register: 'حساب جديد', entry_add: 'قيد جديد', entry_edit: 'تعديل قيد', entry_void: 'إلغاء قيد', entry_restore: 'رجوع قيد', acc_add: 'حساب جديد', acc_edit: 'تعديل حساب', user: 'صلاحيات', backup: 'نسخة احتياطية', import: 'استيراد' };
function vLog() {
  return `<div class="tw"><table class="t"><thead><tr><th>الوقت</th><th>المستخدم</th><th>العملية</th><th>التفاصيل</th></tr></thead><tbody>
  ${[...S.logs].sort((a, b) => b.at - a.at).map(l => `<tr><td class="nw">${fmtDT(l.at)}</td><td class="nw">${esc(l.name)}</td><td class="nw"><span class="pill em">${ACT[l.action] || esc(l.action)}</span></td><td class="wrap">${esc(l.details)}</td></tr>`).join('') || '<tr><td colspan="4" class="empty">لسه مفيش</td></tr>'}</tbody></table></div>`;
}
function vMe() {
  return `<div class="grid2"><div class="card"><h2><span class="dot"></span>حسابي</h2><div class="kv"><span>الاسم</span><b>${esc(S.me.name)}</b><span>اسم المستخدم</span><b class="ltr">${esc(S.me.username)}</b><span>الصلاحية</span><b>${ROLES[S.me.role]}</b><span>النسخة</span><span class="ltr">${APP_VERSION}</span></div><div class="row" style="margin-top:16px"><a class="btn d" onclick="App.logout()">🚪 خروج</a></div></div>
   <div class="card"><h2><span class="dot" style="background:var(--gold)"></span>تغيير كلمة المرور</h2><label class="f"><span>كلمة المرور الجديدة</span><input id="np" type="password"></label><label class="f"><span>اكتبها تاني</span><input id="np2" type="password"></label><a class="btn p" onclick="App.changePass()">حفظ</a></div></div>`;
}

// ================== Actions ==================
const App = {
  async login() {
    const u = normUser($('#aUser').value), p = $('#aPass').value; $('#aErr').textContent = '';
    try { await DB.signIn(userEmail(u), p); } catch (e) { $('#aErr').textContent = authErr(e); }
  },
  async register() {
    const name = $('#aName').value.trim(), u = normUser($('#aUser').value), p = $('#aPass').value; $('#aErr').textContent = '';
    if (!/^[a-z0-9._-]{3,30}$/.test(u)) { $('#aErr').textContent = 'اسم المستخدم بالإنجليزي أو أرقام، من 3 حروف على الأقل ومن غير مسافات'; return; }
    S.pendingProfile = { name };
    try { await DB.signUp(userEmail(u), p); } catch (e) { $('#aErr').textContent = authErr(e); }
  },
  async logout() { unsubAll(); try { await DB.signOut(); } catch (e) { } location.hash = ''; },
  async changePass() { const a = $('#np').value, b = $('#np2').value; if (a.length < 6) return toast('كلمة المرور لازم 6 حروف على الأقل', 'bad'); if (a !== b) return toast('الكلمتين مش زي بعض', 'bad'); try { await DB.changePassword(a); toast('✅ اتغيرت كلمة المرور', 'ok'); } catch (e) { toast(authErr(e), 'bad'); } },
  setF(k, v, keepFocus) {
    S.f[k] = v;
    if (keepFocus) { const el = document.activeElement; const pos = el && el.selectionStart; render(); const nel = [...document.querySelectorAll('input')].find(i => i.getAttribute('oninput') && i.getAttribute('oninput').includes(`'${k}'`)); if (nel) { nel.focus(); try { nel.setSelectionRange(pos, pos); } catch (e) { } } }
    else render();
  },
  clearSt() { S.f.stMain = S.f.stSub = S.f.stFrom = S.f.stTo = ''; render(); },
  openSt(by, k) { S.f.stMain = by === 'main' ? k : ''; S.f.stSub = by === 'sub' ? k : ''; location.hash = 'statement'; },
  toggle(id) { S.open = S.open || {}; S.open[id] = !S.open[id]; render(); },
  expandAll(ids) { S.open = S.open || {}; const all = ids.every(i => S.open[i]); ids.forEach(i => { S.open[i] = !all; }); render(); },
  // ---- entry draft (زي شاشة الأكسس) ----
  dset(k, v) { S.draft[k] = v; S.draft.dirty = 1; if (k === 'memo') document.querySelectorAll('#lines input.lm').forEach(i => i.placeholder = v); if (k === 'date') { S.draft.lines.forEach(l => { if (!l.main && !l.sub && !+l.dr && !+l.cr) l.date = v; }); } },
  lset(i, k, v) {
    const dr = S.draft, l = dr.lines[i]; l[k] = v; dr.dirty = 1;
    const rowEl = document.querySelectorAll('#lines .srow')[i];
    if (k === 'dr' && +v) { l.cr = ''; const c = rowEl && rowEl.querySelector('input.cr'); if (c) c.value = ''; }
    if (k === 'cr' && +v) { l.dr = ''; const c = rowEl && rowEl.querySelector('input.dr'); if (c) c.value = ''; }
    if (i === dr.lines.length - 1 && (l.main || l.sub || +l.dr || +l.cr)) {
      const nl = emptyLine(dr); nl.main = l.main; dr.lines.push(nl);
      const tot = draftTotals(); const ae = document.activeElement; const tag = ae && ae.className; render();
      const rows = document.querySelectorAll('#lines .srow'); const r = rows[i]; if (r) { const el = r.querySelector(k === 'main' || k === 'sub' ? 'select:nth-of-type(' + (k === 'main' ? 1 : 2) + ')' : (k === 'dr' ? 'input.dr' : k === 'cr' ? 'input.cr' : k === 'memo' ? 'input.lm' : 'input')); if (el) { el.focus(); if (el.setSelectionRange && el.type !== 'number' && el.type !== 'date') try { el.setSelectionRange(99, 99); } catch (e) { } } }
      return;
    }
    if (k === 'dr' || k === 'cr') renderTotalsOnly();
  },
  ldel(i) { const dr = S.draft; dr.lines.splice(i, 1); if (!dr.lines.length || (dr.lines[dr.lines.length - 1].main || +dr.lines[dr.lines.length - 1].dr || +dr.lines[dr.lines.length - 1].cr)) dr.lines.push(emptyLine(dr)); dr.dirty = 1; render(); },
  async leaveDraft() { const dr = S.draft; if (dr && dr.dirty && canEditDraft(dr) && !await confirmD('فيه تغييرات ما اتحفظتش. تسيبها وتكمل؟', 'أيوه، سيبها', true)) return false; return true; },
  async newRec() { if (!await App.leaveDraft()) return; S.draft = newDraft(); if (S.arg) { history.replaceState(null, '', '#entry'); S.arg = null; } render(); },
  async goRec(step) {
    if (!await App.leaveDraft()) return;
    const ord = entryOrder(); if (!ord.length) return;
    let idx = S.draft && S.draft.id ? ord.findIndex(e => e.id === S.draft.id) : ord.length;
    if (step === 'last') idx = ord.length - 1; else if (step === 'first') idx = 0; else idx = Math.max(0, Math.min(ord.length - 1, idx + step));
    S.draft = loadDraft(ord[idx]); history.replaceState(null, '', '#entry/' + ord[idx].id); S.arg = ord[idx].id; render();
  },
  async saveEntry() {
    const dr = S.draft, d = D();
    if (!dr.date) return toast('اكتب تاريخ القيد', 'bad');
    const lines = dr.lines.filter(l => l.main || l.sub || +l.dr || +l.cr);
    if (lines.length < 2) return toast('القيد لازم يكون فيه سطرين على الأقل', 'bad');
    for (let i = 0; i < lines.length; i++) {
      const l = lines[i], n = i + 1;
      if (!l.main || !d.mains.includes(l.main)) return toast(`السطر ${n}: اختار الحساب الرئيسى من القائمة`, 'bad');
      if (!l.sub || !d.subs.includes(l.sub)) return toast(`السطر ${n}: اختار الحساب الفرعى من القائمة`, 'bad');
      const a = +l.dr || 0, b = +l.cr || 0;
      if (a < 0 || b < 0) return toast(`السطر ${n}: المبلغ مايبقاش بالسالب`, 'bad');
      if (!a && !b) return toast(`السطر ${n}: اكتب المبلغ في المدين أو الدائن`, 'bad');
      if (a && b) return toast(`السطر ${n}: المبلغ يبقى مدين أو دائن، مش الاتنين`, 'bad');
    }
    const ta = r2(lines.reduce((s, l) => s + (+l.dr || 0), 0)), tb = r2(lines.reduce((s, l) => s + (+l.cr || 0), 0));
    if (ta !== tb) return toast(`⚠️ <b>القيد مش متوازن</b><br>إجمالي المدين ${fmt(ta)} والدائن ${fmt(tb)} — الفرق ${fmt(Math.abs(ta - tb))}. صلّح المبالغ قبل الحفظ.`, 'bad', 7000);
    const memo = (dr.memo || '').trim();
    const cl = lines.map(l => ({ date: l.date || dr.date, main: l.main, sub: l.sub, memo: (l.memo || '').trim() || memo, pay: (l.pay || '').trim() || dr.pay || '', dr: r2(+l.dr || 0), cr: r2(+l.cr || 0) }));
    const btn = $('#saveBtn'); if (btn) btn.setAttribute('disabled', '');
    try {
      if (dr.id) {
        const before = S.entries.find(e => e.id === dr.id);
        await DB.add('entries_hist', { entryId: dr.id, qn: before.qn, before: { date: before.date, memo: before.memo, pay: before.pay, lines: before.lines }, at: Date.now(), by: S.auth.uid, name: S.me.name });
        await DB.update('entries', dr.id, { date: dr.date, memo, pay: dr.pay || '', lines: cl, updatedAt: Date.now(), updatedBy: S.auth.uid });
        log('entry_edit', `قيد ${before.qn} — ${memo} — ${fmt(ta)}`, dr.id);
        toast(`✅ اتحفظ تعديل القيد ${before.qn}`, 'ok'); dr.dirty = 0; S.draft = null; render();
      } else {
        const r = await DB.createEntry({ date: dr.date, memo, pay: dr.pay || '', lines: cl, status: 'active', createdAt: Date.now(), createdBy: S.auth.uid, createdByName: S.me.name }, d.maxQ + 1);
        log('entry_add', `قيد ${r.qn} — ${memo} — ${fmt(ta)}`, r.id);
        S.draft = null; history.replaceState(null, '', '#entry/' + r.id); S.arg = r.id; setTimeout(render, 150);
        toast(`✅ اتحفظ القيد رقم <b>${r.qn}</b> بإجمالي <b class="num">${fmt(ta)}</b>. دوس «سجل جديد» للقيد اللي بعده.`, 'ok', 6000);
      }
    } catch (e) { toast(authErr(e), 'bad'); if (btn) btn.removeAttribute('disabled'); }
  },
  // ---- الحسابات (اضافة حساب) ----
  async accGo(x) {
    if (S.accDirty && !await confirmD('فيه تغييرات ما اتحفظتش في الحساب. تسيبها؟', 'أيوه، سيبها', true)) return;
    S.accDirty = 0; const ord = accOrder(); let idx = ord.findIndex(a => a.id === S.accCur);
    if (x === 'new') S.accCur = 'new'; else if (x === 'first') S.accCur = ord[0] && ord[0].id; else if (x === 'last') S.accCur = ord[ord.length - 1] && ord[ord.length - 1].id;
    else if (typeof x === 'number') { if (idx < 0) idx = ord.length; S.accCur = ord[Math.max(0, Math.min(ord.length - 1, idx + x))].id; } else S.accCur = x;
    render(); window.scrollTo(0, 0);
  },
  async accSave() {
    const g = id => ($('#' + id) || {}).value; const main = (g('afMain') || '').trim(), sub = (g('afSub') || '').trim();
    if (!main && !sub) return toast('اكتب اسم الحساب الرئيسي أو الفرعي', 'bad');
    if (main && sub && S.accCur === 'new') return toast('الحساب يبقى رئيسي أو فرعي، مش الاتنين في نفس السجل', 'bad');
    const f = { cls: g('afCls') || null, plot: (g('afPlot') || '').trim() || null, block: (g('afBlock') || '').trim() || null, area: (g('afArea') || '').trim() || null, gov: (g('afGov') || '').trim() || null, street: (g('afStreet') || '').trim() || null, notes: (g('afNotes') || '').trim() || null };
    try {
      if (S.accCur === 'new') {
        if (S.accounts.some(a => (main ? a.main === main && !a.sub : a.sub === sub && !a.main))) return toast('الحساب ده موجود قبل كده', 'bad');
        const code = S.accounts.reduce((m, a) => Math.max(m, a.code || 0), 0) + 1;
        const id = await DB.add('accounts', { code, main: main || null, sub: main ? null : sub, ...f, createdAt: Date.now(), createdBy: S.auth.uid });
        log('acc_add', `${main ? 'رئيسي' : 'فرعي'}: ${main || sub}`, id); S.accCur = id;
      } else {
        const a = S.accounts.find(x => x.id === S.accCur); const upd = { ...f, updatedAt: Date.now(), updatedBy: S.auth.uid };
        if (a.main && !$('#afMain').disabled) upd.main = main; if (a.sub && !$('#afSub').disabled) upd.sub = sub;
        await DB.update('accounts', a.id, upd); log('acc_edit', `${a.main || a.sub}`, a.id);
      }
      S.accDirty = 0; toast('✅ اتحفظ الحساب', 'ok'); render();
    } catch (e) { toast(authErr(e), 'bad'); }
  },
  async accDel(id) { const a = S.accounts.find(x => x.id === id); if (!await confirmD(`تحذف الحساب <b>${esc(a.main || a.sub)}</b>؟ مفيش عليه أي حركات.`, 'حذف', true)) return; try { await DB.update('accounts', id, { hidden: true, updatedAt: Date.now() }); log('acc_edit', `حذف: ${a.main || a.sub}`, id); S.accCur = null; toast('اتحذف الحساب', 'ok'); } catch (e) { toast(authErr(e), 'bad'); } },
  async voidEntry(id) { const e = S.entries.find(x => x.id === id); if (!await confirmD(`تلغي القيد رقم <b>${e.qn}</b>؟<br>القيد مش هيتمسح، هيتعلّم «ملغي» ومش هيتحسب في الأرصدة، وتقدر ترجّعه بعدين.`, 'إلغاء القيد', true)) return; try { await DB.update('entries', id, { status: 'void', voidAt: Date.now(), voidBy: S.auth.uid, updatedAt: Date.now() }); log('entry_void', `قيد ${e.qn} — ${e.memo}`, id); toast('اتلغى القيد ' + e.qn, 'ok'); } catch (x) { toast(authErr(x), 'bad'); } },
  async restoreEntry(id) { const e = S.entries.find(x => x.id === id); try { await DB.update('entries', id, { status: 'active', updatedAt: Date.now() }); log('entry_restore', `قيد ${e.qn}`, id); toast('رجع القيد ' + e.qn, 'ok'); } catch (x) { toast(authErr(x), 'bad'); } },
  printEntry(id) {
    const e = S.entries.find(x => x.id === id); if (!e) return; const ta = r2((e.lines || []).reduce((s, l) => s + (+l.dr || 0), 0));
    const w = window.open('', '_blank'); if (!w) return toast('المتصفح منع فتح نافذة الطباعة', 'bad');
    w.document.write(`<html dir="rtl"><head><meta charset="utf-8"><title>قيد ${e.qn}</title><style>body{font-family:Tahoma,Arial;padding:24px;color:#0f1b2a}.h{display:flex;gap:14px;align-items:center;border-bottom:3px solid #c9a227;padding-bottom:10px}.h img{width:64px}h2{margin:16px 0 6px}table{width:100%;border-collapse:collapse;margin-top:12px}th{background:#0b5a4f;color:#fff;padding:8px;-webkit-print-color-adjust:exact;print-color-adjust:exact}td{border-bottom:1px solid #ddd;padding:8px}.n{text-align:left;direction:ltr}.t td{font-weight:bold;background:#fbf4dc;-webkit-print-color-adjust:exact;print-color-adjust:exact}.s{display:flex;justify-content:space-around;margin-top:60px}</style></head><body><div class="h"><img src="${new URL(LOGO, location.href)}"><div><b style="font-size:18px">MAWAZEN موازن العقارية</b><div>${CO_NAME}</div></div></div><h2>قيد يومية رقم ${e.qn}</h2><div>التاريخ: <b>${fmtDate(e.date)}</b> — طريقة الدفع: <b>${esc(e.pay || '')}</b></div><div>البيان: <b>${esc(e.memo || '')}</b></div><table><tr><th>الحساب الرئيسي</th><th>الحساب الفرعي</th><th>البيان</th><th>مدين</th><th>دائن</th></tr>${(e.lines || []).map(l => `<tr><td>${esc(l.main)}</td><td>${esc(l.sub)}</td><td>${esc(l.memo || e.memo)}</td><td class="n">${fmt0(l.dr)}</td><td class="n">${fmt0(l.cr)}</td></tr>`).join('')}<tr class="t"><td colspan="3">الإجمالي</td><td class="n">${fmt(ta)}</td><td class="n">${fmt(ta)}</td></tr></table><div class="s"><div>المحاسب: ________</div><div>المدير: ________</div></div><script>onload=()=>{setTimeout(()=>print(),300)}<\/script></body></html>`); w.document.close();
  },
  // ---- accounts ----
  accForm(id) {
    const a = id ? S.accounts.find(x => x.id === id) : null; const used = a && D().lines.some(l => l.main === (a.main || '@') || l.sub === (a.sub || '@'));
    modal(`<h2>${a ? 'تعديل حساب' : 'حساب جديد'}</h2>
     ${a ? '' : `<label class="f"><span>نوع الحساب</span><select id="acT"><option value="sub">فرعي (عميل، مورد، شريك، مصروفات…)</option><option value="main">رئيسي (قطعة أو مشروع)</option></select></label>`}
     <label class="f"><span>اسم الحساب</span><input id="acN" value="${esc(a ? (a.main || a.sub) : '')}" ${used ? 'disabled' : ''}>${used ? '<small class="mut">الاسم مش بيتغير لأن عليه حركات</small>' : ''}</label>
     <label class="f"><span>التصنيف</span><select id="acC"><option value="">—</option>${CLASSES.map(c => `<option ${a && a.cls === c ? 'selected' : ''}>${c}</option>`).join('')}</select></label>
     <div class="grid2"><label class="f"><span>المنطقة</span><input id="acA" value="${esc(a ? a.area || '' : '')}"></label><label class="f"><span>ملاحظات</span><input id="acNo" value="${esc(a ? a.notes || '' : '')}"></label></div>
     <div class="row" style="justify-content:flex-end"><a class="btn w" onclick="closeModal()">رجوع</a><a class="btn p" onclick="App.saveAcc('${id || ''}')">حفظ</a></div>`);
  },
  async saveAcc(id) {
    const name = ($('#acN').value || '').trim(), cls = $('#acC').value || null, area = $('#acA').value.trim() || null, notes = $('#acNo').value.trim() || null;
    if (!name) return toast('اكتب اسم الحساب', 'bad');
    try {
      if (id) {
        const a = S.accounts.find(x => x.id === id); const upd = { cls, area, notes, updatedAt: Date.now(), updatedBy: S.auth.uid };
        if (!$('#acN').disabled) { if (a.main) upd.main = name; else upd.sub = name; }
        await DB.update('accounts', id, upd); log('acc_edit', `${name} — ${cls || ''}`, id);
      } else {
        const t = $('#acT').value;
        if (S.accounts.some(a => (t === 'main' ? a.main === name && !a.sub : a.sub === name && !a.main))) return toast('الحساب ده موجود قبل كده', 'bad');
        const code = S.accounts.reduce((m, a) => Math.max(m, a.code || 0), 0) + 1;
        await DB.add('accounts', { code, main: t === 'main' ? name : null, sub: t === 'sub' ? name : null, cls, area, notes, createdAt: Date.now(), createdBy: S.auth.uid });
        log('acc_add', `${t === 'main' ? 'رئيسي' : 'فرعي'}: ${name}`);
      }
      closeModal(); toast('✅ اتحفظ الحساب', 'ok');
    } catch (e) { toast(authErr(e), 'bad'); }
  },
  // ---- users ----
  async setRole(uid, role) { const u = S.users.find(x => x.id === uid); if (role === 'admin' && !await confirmD(`تخلّي ${esc(u.name)} مدير؟ المدير يقدر يعدّل ويلغي القيود ويغيّر صلاحيات الكل.`)) return render(); try { await DB.update('users', uid, { role }); log('user', `${u.name}: ${ROLES[u.role]} ← ${ROLES[role]}`); toast(`✅ ${esc(u.name)} بقى ${ROLES[role]}`, 'ok'); } catch (e) { toast(authErr(e), 'bad'); } },
  async toggleActive(uid) { const u = S.users.find(x => x.id === uid); try { await DB.update('users', uid, { active: !u.active }); log('user', `${u.name}: ${u.active ? 'إيقاف' : 'تشغيل'}`); } catch (e) { toast(authErr(e), 'bad'); } },
  // ---- backup / import ----
  async backupNow() {
    const d = D(); const stamp = fmtDate(Date.now()).replace(/\//g, '-');
    const all = { app: 'mowazen-accounts', version: APP_VERSION, at: Date.now(), entries: S.entries, accounts: S.accounts };
    download(`نسخة موازن الحسابات ${stamp}.json`, JSON.stringify(all), 'application/json');
    if (window.XLSX) {
      const wb = XLSX.utils.book_new();
      const rows = []; [...S.entries].sort((a, b) => (a.date || '').localeCompare(b.date || '') || a.qn - b.qn).forEach(e => (e.lines || []).forEach(l => rows.push({ 'رقم القيد': e.qn, 'التاريخ': fmtDate(l.date || e.date), 'الحساب الرئيسي': l.main, 'الحساب الفرعي': l.sub, 'البيان': l.memo || e.memo, 'طريقة الدفع': l.pay || e.pay, 'مدين': l.dr || 0, 'دائن': l.cr || 0, 'الحالة': e.status === 'void' ? 'ملغي' : '' })));
      const ws = XLSX.utils.json_to_sheet(rows); ws['!cols'] = [{ wch: 9 }, { wch: 12 }, { wch: 24 }, { wch: 28 }, { wch: 60 }, { wch: 14 }, { wch: 14 }, { wch: 14 }, { wch: 8 }]; XLSX.utils.book_append_sheet(wb, ws, 'القيود');
      const ws2 = XLSX.utils.json_to_sheet(S.accounts.map(a => ({ 'الكود': a.code, 'الحساب الرئيسي': a.main || '', 'الحساب الفرعي': a.sub || '', 'التصنيف': a.cls || '', 'المنطقة': a.area || '' }))); ws2['!cols'] = [{ wch: 8 }, { wch: 28 }, { wch: 30 }, { wch: 14 }, { wch: 20 }]; XLSX.utils.book_append_sheet(wb, ws2, 'الحسابات');
      wb.Workbook = { Views: [{ RTL: true }] };
      XLSX.writeFile(wb, `نسخة موازن الحسابات ${stamp}.xlsx`);
    }
    try { await DB.set('meta', 'backup', { at: Date.now(), by: S.auth.uid, entries: d.active.length }); log('backup', `${d.active.length} قيد`); } catch (e) { }
    toast('✅ نزلت النسخة الاحتياطية. حطها على Google Drive أو فلاشة.', 'ok', 6000);
  },
  async importFile(file) {
    if (!file) return; if (S.entries.length) return toast('البرنامج فيه بيانات، الاستيراد مقفول', 'bad');
    let data; try { data = JSON.parse(await file.text()); } catch (e) { return toast('الملف ده مش ملف بيانات صحيح', 'bad'); }
    if (!data.entries || !data.accounts) return toast('الملف ده مش ملف بيانات الأكسس', 'bad');
    const dr = r2(data.entries.reduce((s, e) => s + e.lines.reduce((a, l) => a + l.dr, 0), 0)), cr = r2(data.entries.reduce((s, e) => s + e.lines.reduce((a, l) => a + l.cr, 0), 0));
    if (!await confirmD(`هيتنقل: <b>${data.entries.length}</b> قيد، و<b>${data.accounts.length}</b> حساب، و<b>${(data.installments || []).length}</b> قسط.<br>إجمالي المدين <b class="num">${fmt(dr)}</b> والدائن <b class="num">${fmt(cr)}</b>.<br>أكمل؟`, 'انقل البيانات')) return;
    const t = toast('⏳ جاري نقل البيانات…', '', 0);
    try { await DB.batch(seedFromData(data)); t.remove(); log('import', `${data.entries.length} قيد من الأكسس`); toast('✅ اتنقلت كل البيانات. راجع ميزان المراجعة.', 'ok', 8000); location.hash = 'trial'; } catch (e) { t.remove(); toast(authErr(e), 'bad', 8000); }
  }
};
window.App = App; window.S = S; window.closeModal = closeModal; window.render = render; window.renderAuth = renderAuth; window.openDrawer = openDrawer; window.closeDrawer = closeDrawer;
boot();
