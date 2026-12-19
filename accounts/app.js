// ================== MAWAZEN — برنامج الحسابات (نسخة الويب من برنامج الأكسس) ==================
'use strict';
const APP_VERSION = '2026.12.19-1';
const ADMIN_USERNAME = 'khaled';
const EMAIL_DOMAIN = 'mowazen-accounts.app';
const CO_NAME = 'شركة موازن للتطوير والاستثمار والتسويق العقاري والمقاولات';
const LOGO = 'logo.png';
const ROLES = { admin: 'مدير', accountant: 'محاسب', viewer: 'مشاهد', pending: 'في انتظار الموافقة' };
const OWN_CLS = 'أصحاب الشركة';
const CLASSES = ['أصول', 'حقوق ملكية', OWN_CLS, 'عميل', 'مورد', 'مساهمين', 'ممول', 'وسيط', 'نقدية', 'تكلفة', 'إيراد'];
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
    reauth: p => AU.reauthenticateWithCredential(auth.currentUser, AU.EmailAuthProvider.credential(auth.currentUser.email, p)),
    getAll: async c => arr(await F.getDocs(col(c))),
    get: async (c, id) => { const s = await F.getDoc(d(c, id)); return s.exists() ? { id: s.id, ...s.data() } : null; },
    set: (c, id, data, merge) => F.setDoc(d(c, id), clean(data), merge ? { merge: true } : {}),
    update: (c, id, data) => F.updateDoc(d(c, id), clean(data)),
    add: async (c, data) => (await F.addDoc(col(c), clean(data))).id,
    newId: c => F.doc(col(c)).id,
    listen: (c, cb, err, o) => { let q = col(c); if (o && o.orderBy) q = F.query(q, F.orderBy(o.orderBy, 'desc'), F.limit(o.limit || 500)); return F.onSnapshot(q, s => cb(arr(s)), err); },
    listenDoc: (c, id, cb, err) => F.onSnapshot(d(c, id), s => cb(s.exists() ? { id: s.id, ...s.data() } : null), err),
    batch: async ops => { for (let i = 0; i < ops.length; i += 400) { const b = F.writeBatch(db); ops.slice(i, i + 400).forEach(o => { if (o.op === 'set') b.set(d(o.c, o.id), clean(o.data), o.merge ? { merge: true } : {}); else b.update(d(o.c, o.id), clean(o.data)); }); await b.commit(); } },
    txn: fn => F.runTransaction(db, t => fn({
      get: async (c, id) => { const s = await t.get(d(c, id)); return s.exists() ? { id: s.id, ...s.data() } : null; },
      set: (c, id, data) => t.set(d(c, id), clean(data)),
      update: (c, id, data) => t.update(d(c, id), clean(data))
    })),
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
    reauth: async p => { if (!st.cur || st.acc[st.cur.email].p !== p) { const x = new Error(); x.code = 'auth/invalid-credential'; throw x; } },
    getAll: async c => Object.entries(co(c)).map(([id, v]) => clean({ id, ...v })),
    get: async (c, id) => { const v = co(c)[id]; return v ? clean({ id, ...v }) : null; },
    set: async (c, id, data, merge) => { co(c)[id] = merge ? { ...(co(c)[id] || {}), ...clean(data) } : clean(data); save(); emit(c); },
    update: async (c, id, data) => { co(c)[id] = { ...co(c)[id], ...clean(data) }; save(); emit(c); },
    add: async (c, data) => { const id = rid(); co(c)[id] = clean(data); save(); emit(c); return id; },
    newId: () => rid(),
    listen: (c, cb, err, o) => { const f = () => { let a = Object.entries(co(c)).map(([id, v]) => clean({ id, ...v })); if (o && o.orderBy) a = a.sort((x, y) => (y[o.orderBy] || 0) - (x[o.orderBy] || 0)).slice(0, o.limit || 500); cb(a); }; (L[c] = L[c] || []).push(f); setTimeout(f, 0); return () => { L[c] = L[c].filter(x => x !== f); }; },
    listenDoc: (c, id, cb) => { const k = c + '/' + id; const f = () => { const v = co(c)[id]; cb(v ? clean({ id, ...v }) : null); }; (D[k] = D[k] || []).push(f); setTimeout(f, 0); return () => { D[k] = D[k].filter(x => x !== f); }; },
    batch: async ops => { ops.forEach(o => { co(o.c)[o.id] = o.op === 'set' && !o.merge ? clean(o.data) : { ...(co(o.c)[o.id] || {}), ...clean(o.data) }; }); save(); [...new Set(ops.map(o => o.c))].forEach(emit); },
    txn: async fn => { const r = await fn({ get: async (c, id) => { const v = co(c)[id]; return v ? clean({ id, ...v }) : null; }, set: (c, id, data) => { co(c)[id] = clean(data); }, update: (c, id, data) => { co(c)[id] = { ...co(c)[id], ...clean(data) }; } }); save(); ['entries', 'receipts', 'instPayments', 'installments', 'counters', 'plotsdb', 'priv'].forEach(emit); return r; },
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
const S = { auth: null, me: null, entries: [], accounts: [], users: [], pw: [], logs: [], meta: {}, inst: [], pays: [], recs: [], obl: [], pl: {}, of: { tx: [], emp: [], docs: [], pay: [], ph: [] }, subs: {}, view: 'home', arg: null, authTab: 'login', ready: { entries: false, accounts: false, inst: false, obl: false, of: false }, draft: null, f: {} };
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
const clsPill = c => c ? `<span class="pill ${({ [OWN_CLS]: 'own', 'عميل': 'bl', 'مورد': 'am', 'شريك': 'vi', 'مساهمين': 'vi', 'ممول': 'vi', 'نقدية': 'em', 'تكلفة': 'rd', 'إيراد': 'em', 'أصول': 'gd', 'حقوق ملكية': 'gd' })[c] || ''}">${esc(c)}</span>` : '<span class="mut">—</span>';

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
  try { const v = (await (await fetch('version.json?t=' + Date.now(), { cache: 'no-store' })).json()).v; if (v && v !== APP_VERSION && !versionToast) versionToast = toast('🆕 <b>فيه تحديث جديد للبرنامج</b><br><a class="btn sm g" style="margin-top:8px" onclick="hardReload()">تحديث الآن</a>', 'ok', 0); } catch (e) { }
}
function unsubAll() { Object.values(S.subs).forEach(u => { try { u(); } catch (e) { } }); S.subs = {}; }
async function onAuth(u) {
  unsubAll(); S.auth = u; S.me = null; S.entries = []; S.accounts = []; S.inst = []; S.pays = []; S.recs = []; S.obl = []; S.pl = {}; S.pw = []; S.of = { tx: [], emp: [], docs: [], pay: [], ph: [] }; S.ready.of = false; S.ready.inst = false; S.ready.obl = false; S.alerted = false; cacheKey = '';
  if (!u) { renderAuth(); return; }
  $('#app').innerHTML = `<div class="auth"><div class="card" style="text-align:center"><img src="${LOGO}" style="width:80px"><p>جاري التحميل…</p></div></div>`;
  try {
    let me = await DB.get('users', u.uid);
    if (!me) me = await createProfile(u, S.pendingProfile || { name: unameOf(u.email) });
    S.pendingProfile = null;
    S.me = me;
    if (S.pendingPw) { savePw(S.pendingPw); S.pendingPw = null; }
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
  ['entries', 'accounts', 'users', 'pw', 'logs', 'meta', 'inst', 'pays', 'recs', 'obl', 'pl', 'oftx', 'ofemp', 'ofdocs', 'ofpay', 'ofph', 'priv', 'metaAuto'].forEach(k => { if (S.subs[k]) { S.subs[k](); delete S.subs[k]; } });
  if (!canRead()) return;
  const err = e => toast(authErr(e), 'bad');
  S.subs.entries = DB.listen('entries', a => { S.entries = a; S.ready.entries = true; refresh(); }, err);
  S.subs.accounts = DB.listen('accounts', a => { S.accounts = a.filter(x => !x.hidden); S.ready.accounts = true; refresh(); }, err);
  S.subs.meta = DB.listenDoc('meta', 'backup', d => { S.meta.backup = d; }, () => { });
  S.subs.metaAuto = DB.listenDoc('meta', 'autobackup', d => { S.meta.auto = d; }, () => { });
  S.subs.inst = DB.listen('installments', a => { S.inst = a; S.ready.inst = true; refresh(); setTimeout(instAlert, 600); }, err);
  S.subs.pays = DB.listen('instPayments', a => { S.pays = a; refresh(); }, err);
  S.subs.recs = DB.listen('receipts', a => { S.recs = a; refresh(); }, err);
  S.subs.priv = DB.listenDoc('priv', S.auth.uid, d => { S.priv = d; S.ready.priv = true; refresh(); }, err);
  S.subs.obl = DB.listen('obligations', a => { S.obl = a; S.ready.obl = true; refresh(); }, err);
  if (isAdmin()) { // حساب المكتب — للمدير بس
    const got = new Set(); const ok = k => { got.add(k); if (got.size >= 5 && !S.ready.of) { S.ready.of = true; } refresh(); };
    S.subs.oftx = DB.listen('office_tx', a => { S.of.tx = a; ok('tx'); }, err);
    S.subs.ofemp = DB.listen('office_emp', a => { S.of.emp = a; ok('emp'); }, err);
    S.subs.ofdocs = DB.listen('office_docs', a => { S.of.docs = a; ok('docs'); }, err);
    S.subs.ofpay = DB.listen('office_pay', a => { S.of.pay = a; ok('pay'); }, err);
    S.subs.ofph = DB.listen('office_ph', a => { S.of.ph = a; ok('ph'); }, err);
  }
  if (isAdmin()) S.subs.pl = DB.listen('plotsdb', a => { const o = {}; a.forEach(x => o[x.id] = x); S.pl = o; refresh(); }, err);
  if (isAdmin()) {
    S.subs.users = DB.listen('users', a => { S.users = a; refresh(); }, err);
    S.subs.pw = DB.listen('pw', a => { S.pw = a; refresh(); }, err);
    S.subs.logs = DB.listen('logs', a => { S.logs = a; if (S.view === 'log') refresh(); }, err, { orderBy: 'at', limit: 400 });
    setTimeout(backupReminder, 4000);
  }
}
async function log(action, details, ref) { try { if (!S.auth) return; await DB.add('logs', { at: Date.now(), uid: S.auth.uid, name: (S.me && S.me.name) || unameOf(S.auth.email), action, details: details || '', ref: ref || '' }); } catch (e) { } }
function backupReminder() {
  if (!isAdmin()) return; const au = S.meta.auto && S.meta.auto.at;
  if (au) { if (Date.now() - au > 2 * 86400000 || S.meta.auto.ok === false) toast(`⚠️ <b>النسخة التلقائية اليومية واقفة</b> من ${fmtDT(au)}<br><a class="btn sm g" style="margin-top:8px" onclick="location.hash='backup'">افتح النسخ الاحتياطية</a>`, 'bad', 12000); return; }
  const last = S.meta.backup && S.meta.backup.at;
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
      <label class="f"><span>كلمة المرور</span><div class="pwbox"><input id="aPass" type="password" autocomplete="${login ? 'current-password' : 'new-password'}" required><a class="eye" title="إظهار كلمة السر" onclick="App.togglePw('aPass',this)">👁</a></div></label>
      <div id="aErr" class="err" style="min-height:22px;font-weight:600"></div>
      <button class="btn p blk" style="padding:13px;font-size:16px">${login ? 'دخول' : 'إنشاء الحساب'}</button>
     </form>
     ${login ? '<div style="text-align:center;margin-top:12px"><a class="lnk" onclick="App.forgotPw()">نسيت كلمة السر؟</a></div>' : ''}
     <div class="mut" style="margin-top:10px;font-size:12px;text-align:center;line-height:1.7">🔒 كلمة السر بتتحفظ عند مدير البرنامج علشان يقدر يرجّعهالك لو نسيتها.</div>
     ${isStandalone() ? '' : '<div style="text-align:center;margin-top:12px"><a class="btn w sm" onclick="App.install()">⬇ تثبيت البرنامج على الجهاز</a></div>'}
     <div class="mut" style="margin-top:12px;font-size:12.5px;text-align:center">نسخة ${APP_VERSION}</div>
   </div></div></div>`;
}

// ================== Routing / layout (نفس ترتيب وأسماء برنامج الأكسس) ==================
function route() { const h = (location.hash || '#home').slice(1).split('/'); S.view = h[0] || 'home'; S.arg = h.slice(1).join('/') || null; if (S.view === 'entry') S.draft = null; if (S.view === 'accounts') S.accCur = S.arg || null; render(); window.scrollTo(0, 0); }
let rT = null; function refresh() { clearTimeout(rT); rT = setTimeout(() => { if (S.view === 'entry' && S.draft && S.draft.dirty) return renderTotalsOnly(); if (S.view === 'accounts' && S.accDirty) return; render(); }, 60); }
const TITLES = { home: 'الشاشة الرئيسية', entry: 'تسجيل قيد', journal: 'اليومية', search: 'بحث', accounts: 'الحسابات', statement: 'كشف حساب', detail: 'كشف حساب تفصيلى', trial: 'ميزان مراجعة', backup: 'نسخة احتياطية', users: 'المستخدمين', log: 'سجل العمليات', me: 'حسابي', inst: 'الأقساط وكشف حساب العملاء', receipt: 'سند قبض', reports: 'التقارير', rpt: 'تقرير', oblig: 'الالتزامات اللي علينا', classify: 'تصنيف الحسابات الفرعية', plots: 'قطع الشراكة', plot: 'قطعة', plotp: 'كشف حساب شريك — قطع الشراكة', projects: 'المشاريع', project: 'المشروع', quick: 'تسجيل حركة', priv: 'حسابي الخاص', office: 'خزنة المكتب', ofemp: 'الموظفين', ofpay: 'المرتبات', ofph: 'دليل التليفون', ofrpt: 'كشف خزنة المكتب', ofsearch: 'بحث — حساب المكتب' };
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
  <nav class="bottomnav noprint"><a class="${home ? 'on' : ''}" href="#home"><i>🏠</i>الرئيسية</a><a class="${S.view === 'journal' ? 'on' : ''}" href="#journal"><i>📒</i>اليومية</a>${canAdd() ? `<a class="add" href="#quick"><i>＋</i>التسجيل</a>` : ''}<a class="${S.view === 'statement' ? 'on' : ''}" href="#statement"><i>📄</i>كشف حساب</a><a class="${S.view === 'search' ? 'on' : ''}" href="#search"><i>🔎</i>بحث</a></nav></div>`;
}
function render() {
  if (!S.auth) return renderAuth();
  if (!S.me) return;
  if (S.me.role === 'pending' || !S.me.active) { $('#app').innerHTML = `<div class="auth"><div class="orb a"></div><div class="orb b"></div><div class="card" style="text-align:center"><img src="${LOGO}" style="width:90px"><h2>أهلاً ${esc(S.me.name)}</h2><p style="line-height:1.9">حسابك اتعمل باسم المستخدم <b class="ltr">${esc(S.me.username)}</b>.<br>${S.me.active ? 'مستني المدير يوافق ويحدد صلاحيتك. أول ما يوافق هتلاقي البرنامج اتفتح لوحده.' : 'الحساب ده موقوف. كلّم مدير البرنامج.'}</p><button class="btn w" onclick="App.logout()">خروج</button></div></div>`; return; }
  const V = { home: vHome, entry: vEntry, journal: vJournal, search: vSearch, accounts: vAccounts, statement: () => vStatement(false), detail: () => vStatement(true), trial: vTrial, backup: vBackup, users: vUsers, log: vLog, me: vMe, inst: vInst, receipt: vReceipt, reports: vReports, rpt: vRpt, oblig: vOblig, classify: vClassify, plots: vPlots, plot: vPlot, plotp: vPlotPartner, projects: vProjects, project: vProject, quick: vQuick, priv: vPriv, office: vOffice, ofemp: vOfEmp, ofpay: vOfPay, ofph: vOfPh, ofrpt: vOfRpt, ofsearch: vOfSearch }[S.view] || vHome;
  if ((['backup', 'users', 'log', 'office', 'ofemp', 'ofpay', 'ofph', 'ofrpt', 'ofsearch'].includes(S.view) && !isAdmin())) { location.hash = 'home'; return; }
  const loading = (!(S.ready.entries && S.ready.accounts) && !['me', 'priv', 'users', 'log', 'office', 'ofemp', 'ofpay', 'ofph', 'ofrpt', 'ofsearch'].includes(S.view)) || (['inst', 'receipt', 'rpt', 'oblig', 'reports'].includes(S.view) && !(S.ready.inst && S.ready.obl));
  $('#app').innerHTML = shell(loading ? '<div class="empty"><div class="big">⏳</div>جاري تحميل البيانات…</div>' : V());
  if (S.view === 'entry' && !loading) renderTotalsOnly();
}

// ================== الشاشة الرئيسية (نفس أزرار الأكسس) ==================
function vHome() {
  const dateStr = new Date().toLocaleDateString('ar-EG', { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' });
  const tm = new Date().toLocaleTimeString('ar-EG', { hour: '2-digit', minute: '2-digit' });
  const pend = isAdmin() ? S.users.filter(u => u.role === 'pending' && u.active).length : 0;
  const dueN = dueList().length; setTimeout(instAlert, 300);
  const side = [
    { n: `الأقساط${dueN ? ` <span class="badge">${dueN}</span>` : ''}`, k: 'inst' }, { n: 'سند قبض', k: 'receipt' },
    { n: 'نسخة احتياطية', k: 'backup', admin: true }, { n: 'التقارير', k: 'reports' }, { n: '🏗️ المشاريع', k: 'projects', admin: true }, { n: '🔐 حسابي الخاص', k: 'priv' }, { n: '💰 خزنة المكتب والموظفين', k: 'office', admin: true }
  ].filter(b => !b.admin || isAdmin());
  const bottom = [{ n: 'اليومية', k: 'journal', i: '📒' }, { n: 'الحسابات', k: 'accounts', i: '🗂️' }, { n: 'كشف حساب', k: 'statement', i: '📄' }, { n: 'بحث', k: 'search', i: '🔎' }, canAdd() ? { n: 'التسجيل اليومي', k: 'quick', i: '✍️', main: true } : null].filter(Boolean);
  return `<div class="splash">
    <div class="sp-center"><img src="${LOGO}" alt=""><b>MAWAZEN</b><span>موازن العقارية</span><small>${CO_NAME}</small></div>
    <div class="sp-panel"><div class="sp-clock"><small>${dateStr}</small><b>${tm}</b></div>
      ${side.map(b => `<a class="pbtn ${b.soon ? 'dis' : ''}" ${b.k ? `href="#${b.k}"` : ''}>${b.n}${b.soon ? `<em>${b.soon}</em>` : ''}</a>`).join('')}
      ${isStandalone() ? '' : '<a class="pbtn inst" onclick="App.install()">⬇ تثبيت البرنامج</a>'}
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
     <label class="fl"><span>طريقة الدفع</span><select ${dis} onchange="App.dset('pay',this.value)"><option value=""></option>${OF_PAYS.map(p => `<option ${p === dr.pay ? 'selected' : ''}>${p}</option>`).join('')}${dr.pay && !OF_PAYS.includes(dr.pay) ? `<option selected>${esc(dr.pay)}</option>` : ''}</select></label>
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
      <input ${dis} class="dr" inputmode="decimal" value="${fmtAmt(l.dr)}" oninput="App.lset(${i},'dr',parseAmt(this.value))" onblur="this.value=fmtAmt(parseAmt(this.value))" placeholder="مدين">
      <input ${dis} class="cr" inputmode="decimal" value="${fmtAmt(l.cr)}" oninput="App.lset(${i},'cr',parseAmt(this.value))" onblur="this.value=fmtAmt(parseAmt(this.value))" placeholder="دائن">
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
   ${rows.map(l => { if (l.e.qn !== prevQ) { band ^= 1; prevQ = l.e.qn; } return `<tr class="${band ? 'bandA' : 'bandB'}"><td class="nw">${fmtDate(l.date)}</td><td class="nw">${esc(l.main)}</td><td class="nw"><b>${subN(l.sub)}</b></td><td class="wrap">${esc(l.memo)}</td><td class="nw">${esc(l.pay)}</td><td><a class="qn" href="#entry/${l.e.id}" title="افتح القيد">${l.e.qn}</a></td><td class="n num dr">${fmt0(l.dr)}</td><td class="n num cr">${fmt0(l.cr)}</td></tr>`; }).join('') || '<tr><td colspan="8" class="empty">مفيش حركات</td></tr>'}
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
   ${q.trim() || day ? `<div class="row" style="margin:12px 0"><span class="pill em">${res.length} نتيجة</span><a class="abtn sm" onclick="window.print()">🖨️ طباعة</a></div><div class="tw"><table class="t"><thead><tr><th>التاريخ</th><th>الرئيسى</th><th>الفرعى</th><th>بيان</th><th>رقم الشيك</th><th>رقم القيد</th><th class="n">مدين</th><th class="n">دائن</th></tr></thead><tbody>${res.map(l => `<tr><td class="nw">${fmtDate(l.date)}</td><td class="nw">${esc(l.main)}</td><td class="nw"><b>${subN(l.sub)}</b></td><td class="wrap">${esc(l.memo)}</td><td class="nw">${esc(l.pay)}</td><td><a class="qn" href="#entry/${l.e.id}">${l.e.qn}</a></td><td class="n num dr">${fmt0(l.dr)}</td><td class="n num cr">${fmt0(l.cr)}</td></tr>`).join('') || '<tr><td colspan="8" class="empty">مفيش نتايج</td></tr>'}</tbody></table></div>` : ''}`;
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
    ${list.map(x => `<tr class="${a && x.id === a.id && !isNew ? 'sel' : ''}" onclick="App.accGo('${x.id}')" style="cursor:pointer"><td class="mut">${x.code || ''}</td><td class="nw">${esc(x.main || '')}</td><td class="nw"><b>${x.sub && !x.main ? subN(x.sub) : esc(x.sub || '')}</b></td><td>${clsPill(x.cls)}</td></tr>`).join('')}</tbody></table></div></div></div>`;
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
  const body = rows.map(l => { bal = r2(bal + l.dr - l.cr); tdr += l.dr; tcr += l.cr; return `<tr><td class="nw">${fmtDate(l.date)}</td><td class="nw">${esc(l.main)}</td><td class="nw"><b>${subN(l.sub)}</b></td><td class="wrap">${esc(l.memo)}</td><td class="nw">${esc(l.pay)}</td><td><a class="qn" href="#entry/${l.e.id}">${l.e.qn}</a></td><td class="n num dr">${fmt0(l.dr)}</td><td class="n num cr">${fmt0(l.cr)}</td><td class="n num"><b class="${bal > 0 ? 'dr' : bal < 0 ? 'cr' : ''}">${fmt(bal)}</b></td></tr>`; }).join('');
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
  return `<div class="grid2"><div class="card"><h2><span class="dot"></span>نسخة احتياطية</h2><p style="line-height:1.9">بتنزّل <b>نسخة كاملة من كل البرنامج</b> في ملفين على جهازك: القيود والحسابات والأقساط والسندات والالتزامات وقطع الشراكة والمشاريع وخزنة المكتب والموظفين والمرتبات ودليل التليفون وسجل التعديلات.<br>• <b>Excel</b>: شيت لكل جزء، تقدر تفتحه وتقراه.<br>• <b>JSON</b>: يرجّع البرنامج زي ما هو بالظبط.<br>حطهم بعدها على Google Drive أو فلاشة.</p>
    <p class="mut">آخر نسخة: ${last ? fmtDT(last) : 'لسه ما اتعملتش'}</p><div class="row"><a class="btn p" onclick="App.backupNow()">💾 اعمل نسخة كاملة دلوقتي</a></div></div>
   ${isAdmin() ? autoBackupCard() : ''}
   ${isAdmin() ? `<div class="card"><h2><span class="dot" style="background:#7c3aed"></span>ملف للأكسس</h2><p style="line-height:1.9">بينزّل ملف Excel اسمه <b>Mowazen_ToAccess</b> فيه بيانات الويب بنفس جداول برنامج الأكسس (القيود، والحسابات، والأقساط، والدفعات، والسندات، والالتزامات)، والقيود الملغية مش بتتنقل. ده الملف اللي زرار «تحديث من الويب» في الأكسس هيقرا منه.</p><div class="row"><a class="btn g" onclick="App.toAccess()">⬇️ ملف للأكسس</a></div></div>` : ''}
   <div class="card"><h2><span class="dot" style="background:var(--gold)"></span>بيانات الأكسس</h2>${empty ? `<p style="line-height:1.9">البرنامج لسه فاضي. اختار ملف <b>نسخة كاملة</b> (JSON) علشان البرنامج يرجع زي ما كان، أو ملف <b>mowazen_data.json</b> اللي اتعمل من برنامج الأكسس.</p><input type="file" accept=".json,application/json" onchange="App.importFile(this.files[0])">` : `<p style="line-height:1.9">البيانات اتنقلت من الأكسس ${S.meta.import ? 'يوم ' + fmtDT(S.meta.import.at) : ''}. الاستيراد مقفول عشان البيانات ما تتكررش.</p>`}</div></div>`;
}

// ---------- المستخدمين ----------
function vUsers() {
  const list = [...S.users].sort((a, b) => ({ pending: 0, admin: 1, accountant: 2, viewer: 3 }[a.role] - { pending: 0, admin: 1, accountant: 2, viewer: 3 }[b.role]));
  return `<div class="card" style="margin-bottom:14px;line-height:1.9"><b>الصلاحيات:</b> <span class="pill gd">مدير</span> كل حاجة ومنها التعديل والإلغاء · <span class="pill em">محاسب</span> يسجّل قيود ويضيف حسابات ويطبع، ومايقدرش يعدّل أو يلغي · <span class="pill bl">مشاهد</span> يشوف ويطبع بس · <span class="pill am">في انتظار الموافقة</span> مش شايف أي أرقام.</div>
   <div class="tw"><table class="t"><thead><tr><th>الاسم</th><th>اسم المستخدم</th><th>الصلاحية</th><th>الحالة</th><th>كلمة السر</th><th>آخر دخول</th></tr></thead><tbody>
   ${list.map(u => { const self = S.auth && u.id === S.auth.uid; return `<tr><td class="nw"><b>${esc(u.name)}</b>${self ? ' <span class="pill">أنت</span>' : ''}</td><td class="ltr nw">${esc(u.username)}</td><td><select style="width:auto" ${self ? 'disabled' : ''} onchange="App.setRole('${u.id}',this.value)">${Object.entries(ROLES).map(([k, n]) => `<option value="${k}" ${u.role === k ? 'selected' : ''}>${n}</option>`).join('')}</select></td><td>${self ? '<span class="pill em">شغال</span>' : `<a class="btn sm ${u.active ? 'w' : 'd'}" onclick="App.toggleActive('${u.id}')">${u.active ? 'شغال — إيقاف' : 'موقوف — تشغيل'}</a>`}</td><td class="nw">${(() => { const w = S.pw.find(x => x.id === u.id); if (!w) return '<span class="mut sm">هتتسجل أول ما يدخل</span>'; const sh = S.pwShow && S.pwShow[u.id]; return `<span class="ltr pwv">${sh ? esc(w.pw) : '••••••••'}</span> <a class="btn sm w" onclick="App.showPw('${u.id}')">${sh ? '🙈' : '👁'}</a>${sh ? ` <a class="btn sm w" onclick="App.ofCopy('${esc(w.pw)}')">📋</a>` : ''}`; })()}</td><td class="nw mut">${u.lastLogin ? fmtDT(u.lastLogin) : ''}</td></tr>`; }).join('')}
   </tbody></table></div>`;
}
const ACT = { pl_lock: 'رقم سري للمشاريع', pl_edit: 'قطع الشراكة: إدخال/تعديل', pl_void: 'قطع الشراكة: إلغاء', of_ph_import: 'استيراد دليل التليفون', of_tx_add: 'خزنة المكتب: حركة جديدة', of_tx_edit: 'خزنة المكتب: تعديل', of_tx_void: 'خزنة المكتب: إلغاء', of_emp: 'موظفين', of_doc: 'مستند موظف', of_pay: 'صرف مرتب', of_import: 'نقل بيانات الإكسل', login: 'دخول', register: 'حساب جديد', entry_add: 'قيد جديد', entry_edit: 'تعديل قيد', entry_void: 'إلغاء قيد', entry_restore: 'رجوع قيد', acc_add: 'حساب جديد', acc_edit: 'تعديل حساب', user: 'صلاحيات', backup: 'نسخة احتياطية', import: 'استيراد', inst_pay: 'دفعة قسط', receipt_add: 'سند قبض', receipt_void: 'إلغاء سند', pay_void: 'إلغاء دفعة', plan_add: 'خطة أقساط', inst_edit: 'تعديل قسط', obl_add: 'التزام جديد', obl_done: 'التزام اتدفع', obl_edit: 'تعديل التزام', obl_void: 'إلغاء التزام', acc_cls: 'تصنيف حساب', pl_import: 'نقل قطع الشراكة' };
function vLog() {
  return `<div class="tw"><table class="t"><thead><tr><th>الوقت</th><th>المستخدم</th><th>العملية</th><th>التفاصيل</th></tr></thead><tbody>
  ${[...S.logs].sort((a, b) => b.at - a.at).map(l => `<tr><td class="nw">${fmtDT(l.at)}</td><td class="nw">${esc(l.name)}</td><td class="nw"><span class="pill em">${ACT[l.action] || esc(l.action)}</span></td><td class="wrap">${esc(l.details)}</td></tr>`).join('') || '<tr><td colspan="4" class="empty">لسه مفيش</td></tr>'}</tbody></table></div>`;
}
function vMe() {
  return `<div class="grid2"><div class="card"><h2><span class="dot"></span>حسابي</h2><div class="kv"><span>الاسم</span><b>${esc(S.me.name)}</b><span>اسم المستخدم</span><b class="ltr">${esc(S.me.username)}</b><span>الصلاحية</span><b>${ROLES[S.me.role]}</b><span>النسخة</span><span class="ltr">${APP_VERSION}</span></div><div class="row" style="margin-top:16px"><a class="btn d" onclick="App.logout()">🚪 خروج</a></div></div>
   <div class="card"><h2><span class="dot" style="background:var(--gold)"></span>تغيير كلمة المرور</h2><label class="f"><span>كلمة المرور الجديدة</span><div class="pwbox"><input id="np" type="password" autocomplete="new-password"><a class="eye" onclick="App.togglePw('np',this)">👁</a></div></label><label class="f"><span>اكتبها تاني</span><div class="pwbox"><input id="np2" type="password" autocomplete="new-password"><a class="eye" onclick="App.togglePw('np2',this)">👁</a></div></label><a class="btn p" onclick="App.changePass()">حفظ</a></div></div>`;
}

// ================== المرحلة التانية: الأقساط وسند القبض (نفس شاشات الأكسس) ==================
const ALERT_DAYS = 7;
const RC_CO = 'شركة موازن للمقاولات والتسويق العقاري';
const RC_PHONES = '٠١٠٤٠٥٣٥٣٥٣ - ٠٢٢٨٦٦٦٠٩٥';
const RC_ADDR = 'الحي ٣ - مجاورة ٢ - قطعة ٧ - مكتب ١ - تقاطع شارع الثالثة مع المشير احمد بدوي - مدينة بدر';
const RECEIVER = 'خالد عبدالراضي علي عبدالرحيم';
const CUR = 'جنيه مصري';
const RMETHODS = ['كاش', 'تحويل بنكي', 'شيك', 'انستاباي', 'فودافون كاش'];

// التفقيط (نفس دالة Tafqeet في الأكسس)
function tafqeet(v, cur) {
  let x = r2(v); if (!(x > 0)) return ''; cur = cur || CUR;
  const ones = ['', 'واحد', 'اثنان', 'ثلاثة', 'أربعة', 'خمسة', 'ستة', 'سبعة', 'ثمانية', 'تسعة', 'عشرة', 'أحد عشر', 'اثنا عشر', 'ثلاثة عشر', 'أربعة عشر', 'خمسة عشر', 'ستة عشر', 'سبعة عشر', 'ثمانية عشر', 'تسعة عشر'];
  const tens = ['', '', 'عشرون', 'ثلاثون', 'أربعون', 'خمسون', 'ستون', 'سبعون', 'ثمانون', 'تسعون'];
  const hund = ['', 'مائة', 'مائتان', 'ثلاثمائة', 'أربعمائة', 'خمسمائة', 'ستمائة', 'سبعمائة', 'ثمانمائة', 'تسعمائة'];
  const w3 = n => { const h = Math.floor(n / 100), t = n % 100; let r = hund[h]; if (t > 0) { if (r) r += ' و'; if (t < 20) r += ones[t]; else { if (t % 10) r += ones[t % 10] + ' و'; r += tens[Math.floor(t / 10)]; } } return r; };
  const grp = (n, one, two, pl) => n === 1 ? one : n === 2 ? two : (n >= 3 && n <= 10) ? w3(n) + ' ' + pl : w3(n) + ' ' + one;
  const jn = (a, b) => a ? a + ' و' + b : b;
  let ip = Math.floor(x); const fr = Math.round((x - ip) * 100);
  const b = Math.floor(ip / 1e9); ip -= b * 1e9; const m = Math.floor(ip / 1e6); ip -= m * 1e6; const th = Math.floor(ip / 1e3); const rst = ip - th * 1e3;
  let s = ''; if (b) s = grp(b, 'مليار', 'ملياران', 'مليارات'); if (m) s = jn(s, grp(m, 'مليون', 'مليونان', 'ملايين')); if (th) s = jn(s, grp(th, 'ألف', 'ألفان', 'آلاف')); if (rst) s = jn(s, w3(rst));
  if (!s) s = 'صفر'; s += ' ' + cur; if (fr) s += ' و' + w3(fr) + ' قرش';
  return s + ' فقط لا غير';
}
const daysTo = iso => Math.round((new Date(iso + 'T00:00:00') - new Date(todayISO() + 'T00:00:00')) / 86400000);
const remOf = i => r2((+i.Amount || 0) - (+i.PaidAmount || 0));
const entryIdOf = x => x ? (x.entryId || (x.HeadID ? 'e' + x.HeadID : null)) : null;
const payInst = p => p.instId || ('i' + p.InstID);
const payRec = p => p.receiptId || (p.ReceiptID ? 'r' + p.ReceiptID : null);
const isVoid = x => x && x.status === 'void';
// نفس InstStatus والألوان في الأكسس: الأحمر متأخر، البرتقالي مدفوع جزء، الأصفر خلال 7 أيام، الأخضر مدفوع
function instState(i) {
  if (i.Paid) return { t: 'مدفوع', c: 'g' };
  if (!i.DueDate) return { t: '', c: '' };
  const n = daysTo(i.DueDate), pa = +i.PaidAmount || 0;
  const t = n < 0 ? `متأخر ${-n} يوم` : n === 0 ? 'مستحق النهارده' : n <= ALERT_DAYS ? `باقي ${n} يوم` : pa > 0 ? 'مدفوع جزء' : 'لم يحن بعد';
  return { t, c: n < 0 ? 'r' : pa > 0 ? 'o' : n <= ALERT_DAYS ? 'y' : '' };
}
const instSort = (a, b) => (a.DueDate || '').localeCompare(b.DueDate || '') || (a.Customer || '').localeCompare(b.Customer || '', 'ar') || (a.InstNo || 0) - (b.InstNo || 0);
const dueList = () => S.inst.filter(i => !i.Paid && i.DueDate && daysTo(i.DueDate) <= ALERT_DAYS).sort(instSort);
const custList = () => { const cs = new Set(S.accounts.filter(a => a.cls === 'عميل' && a.sub).map(a => a.sub)); const subs = D().subs; return [...subs.filter(s => cs.has(s)), ...subs.filter(s => !cs.has(s))]; };
const subsFor = main => { const d = D(); if (!main) return d.subs; const used = new Set(d.lines.filter(l => l.main === main).map(l => l.sub)); return [...d.subs.filter(s => used.has(s)), ...d.subs.filter(s => !used.has(s))]; };
const optList = (list, v, blank = true) => (blank ? '<option value=""></option>' : '') + list.map(x => `<option ${x === v ? 'selected' : ''}>${esc(x)}</option>`).join('') + (v && !list.includes(v) ? `<option selected>${esc(v)}</option>` : '');
function addMonths(iso, k) { const [y, m, d] = iso.split('-').map(Number); const last = new Date(y, m - 1 + k + 1, 0).getDate(); const dt = new Date(y, m - 1 + k, Math.min(d, last)); return dt.getFullYear() + '-' + String(dt.getMonth() + 1).padStart(2, '0') + '-' + String(dt.getDate()).padStart(2, '0'); }
const nextQn = () => D().maxQ + 1;

// ---------- شاشة الأقساط وكشف حساب العملاء ----------
function vInst() {
  const cust = F('iCust', ''), unpaid = F('iUnpaid', false), ad = isAdmin(), add = canAdd();
  const custs = [...new Set(S.inst.map(i => i.Customer))].sort((a, b) => a.localeCompare(b, 'ar'));
  const rows = S.inst.filter(i => (!cust || i.Customer === cust) && (!unpaid || !i.Paid)).sort(instSort);
  const tot = r2(rows.reduce((s, i) => s + (+i.Amount || 0), 0)), paid = r2(rows.reduce((s, i) => s + (+i.PaidAmount || 0), 0));
  const nx = rows.filter(i => !i.Paid && i.DueDate).map(i => i.DueDate).sort()[0];
  const qnLink = i => { const eid = entryIdOf(i); const e = eid && S.entries.find(x => x.id === eid); return e ? `<a class="qn" href="#entry/${e.id}">${e.qn}</a>` : (i.qn || ''); };
  const card = i => { const st = instState(i), pa = +i.PaidAmount || 0; return `<div class="icard st-${st.c}">
     <div class="ich"><b>${cust ? 'القسط ' + i.InstNo : esc(i.Customer)}</b><span class="stp">${st.t}</span></div>
     <div class="mut sm">${cust ? '' : 'القسط ' + i.InstNo + ' · '}${esc(i.Unit || '')} - ${esc(i.MainAcc || '')}</div>
     <div class="icg"><span>الاستحقاق<b>${fmtDate(i.DueDate)}</b></span><span>المبلغ<b class="num">${fmt(i.Amount)}</b></span><span>المدفوع<b class="num">${pa ? `<a class="paidlnk" onclick="App.payList('${i.id}')">${fmt(pa)}</a>` : '—'}</b></span><span>الباقي<b class="num">${fmt(remOf(i))}</b></span>${pa ? `<span>آخر دفعة<b>${fmtDate(i.PaidDate)}</b></span><span>رقم القيد<b>${qnLink(i)}</b></span>` : ''}</div>
     ${i.Notes ? `<div class="icn">📝 ${esc(i.Notes)}</div>` : ''}
     ${add ? `<div class="ica">${i.Paid ? '' : `<a class="abtn p" onclick="App.payOpen('${i.id}')">تسجيل دفعة</a>`}<a class="abtn" onclick="App.instEdit('${i.id}')">✏️ ${ad ? 'تعديل' : 'ملاحظة'}</a></div>` : ''}</div>`; };
  return `<div class="form insthead noprint"><div class="ftitle">الأقساط وكشف حساب العملاء</div>
    <div class="fbtns">
     <label class="fl"><span>العميل</span><select onchange="App.setF('iCust',this.value)"><option value="">كل العملاء</option>${custs.map(c => `<option ${c === cust ? 'selected' : ''}>${esc(c)}</option>`).join('')}</select></label>
     <label class="chip ${unpaid ? 'on' : ''}" onclick="App.setF('iUnpaid',${!unpaid})">${unpaid ? '☑' : '☐'} غير المدفوع بس</label>
     ${ad ? '<a class="abtn g" onclick="App.planOpen()">خطة أقساط جديدة</a>' : ''}
     <a class="abtn" onclick="App.setF('iCust','');App.setF('iUnpaid',false)">عرض الكل</a>
     <a class="abtn p" href="#receipt">سند قبض</a>
     <a class="abtn" onclick="window.print()">🖨️ طباعة</a>
    </div></div>
   ${cust ? `<div class="sthead"><b>كشف حساب العميل: ${esc(cust)}</b><span>${[...new Set(rows.map(i => i.Unit + ' - ' + i.MainAcc))].map(esc).join(' · ')}</span></div>` : ''}
   <div class="itots"><div><span>الإجمالي (${rows.length} قسط)</span><b class="num">${fmt(tot)}</b></div><div class="g"><span>المدفوع</span><b class="num">${fmt(paid)}</b></div><div class="r"><span>الباقي</span><b class="num">${fmt(r2(tot - paid))}</b></div><div><span>القسط الجاي</span><b>${nx ? fmtDate(nx) : '—'}</b></div></div>
   <div class="tw instwrap"><table class="t inst"><thead><tr>${cust ? '' : '<th>العميل</th>'}<th>الوحدة</th><th>القسط</th><th>الاستحقاق</th><th class="n">المبلغ</th><th class="n">المدفوع</th><th class="n">الباقي</th><th>الحالة</th><th>آخر دفعة</th><th>رقم القيد</th><th>ملاحظات</th>${add ? '<th class="noprint"></th>' : ''}</tr></thead><tbody>
   ${rows.map(i => { const st = instState(i), pa = +i.PaidAmount || 0; return `<tr class="st-${st.c}">
     ${cust ? '' : `<td class="nw"><b>${esc(i.Customer)}</b></td>`}<td class="unit">${esc(i.Unit || '')}<div class="mut sm">${esc(i.MainAcc || '')}</div></td><td class="c">${i.InstNo || ''}</td>
     <td class="nw">${fmtDate(i.DueDate)}</td><td class="n num">${fmt(i.Amount)}</td>
     <td class="n num">${pa ? `<a class="paidlnk" onclick="App.payList('${i.id}')" title="الدفعات">${fmt(pa)}</a>` : ''}</td>
     <td class="n num"><b>${fmt0(remOf(i))}</b></td><td class="nw"><span class="stp">${st.t}</span></td>
     <td class="nw">${i.PaidDate && pa ? fmtDate(i.PaidDate) : ''}</td><td class="c">${pa ? qnLink(i) : ''}</td>
     <td class="notes">${esc(i.Notes || '')}</td>
     ${add ? `<td class="noprint nw">${i.Paid ? '' : `<a class="abtn sm p" onclick="App.payOpen('${i.id}')">تسجيل دفعة</a> `}<a class="abtn sm" onclick="App.instEdit('${i.id}')" title="${ad ? 'تعديل التاريخ والمبلغ والملاحظة' : 'ملاحظة'}">✏️</a></td>` : ''}</tr>`; }).join('') || `<tr><td colspan="12" class="empty">مفيش أقساط</td></tr>`}
   <tr class="tot"><td colspan="${cust ? 3 : 4}">الإجمالي (${rows.length} قسط)</td><td class="n num">${fmt(tot)}</td><td class="n num">${fmt(paid)}</td><td class="n num">${fmt(r2(tot - paid))}</td><td colspan="${add ? 5 : 4}">القسط الجاي: <b>${nx ? fmtDate(nx) : '—'}</b></td></tr></tbody></table></div>
   <div class="instcards">${rows.map(card).join('') || '<div class="empty">مفيش أقساط</div>'}</div>
   <div class="instlegend noprint"><span class="lg r">متأخر</span><span class="lg o">مدفوع جزء</span><span class="lg y">ميعاده خلال ${ALERT_DAYS} أيام</span><span class="lg g">مدفوع</span>
    <span class="mut">اختار العميل من فوق علشان تشوف كشف حسابه. دوس على المدفوع علشان تشوف الدفعات وتطبع سنداتها.${add ? ' زرار ✏️ لكتابة ملاحظة' + (ad ? ' أو تعديل التاريخ والمبلغ للأقساط اللي لسه ما اتدفعتش.' : '.') : ''}</span></div>`;
}

// ---------- سند قبض ----------
function vReceipt() {
  const add = canAdd();
  if (!S.rc) S.rc = { date: todayISO(), from: '', amt: '', forWhat: '', method: 'كاش', cur: CUR, recv: RECEIVER, dMain: '', dSub: WALLET, cMain: '', cSub: '' };
  const r = S.rc, d = D(), dis = add ? '' : 'disabled';
  const recs = [...S.recs].sort((a, b) => (b.RecNo || 0) - (a.RecNo || 0));
  const f = (k, lbl, inner) => `<label class="fl rcf"><span>${lbl}</span>${inner}</label>`;
  const inp = (k, extra = '') => `<input ${dis} value="${esc(r[k])}" oninput="S.rc.${k}=this.value${k === 'amt' || k === 'cur' ? ';App.rcWords()' : ''}" ${extra}>`;
  return `<div class="grid-acc rcpage"><div class="form">
   <div class="ftitle rch"><span>سند قبض جديد</span><span class="rcno">رقم السند / القيد: <b>${nextQn()}</b></span></div>
   ${add ? `<div class="rcgrid">
    ${f('date', 'التاريخ', `<input type="date" value="${esc(r.date)}" onchange="S.rc.date=this.value">`)}
    ${f('from', 'استلمنا من السيد', `<select id="rcFrom" onchange="App.rcFrom(this.value)">${optList(custList(), r.from)}</select>`)}
    ${f('amt', 'المبلغ', `<input type="number" inputmode="decimal" min="0" step="any" class="big" value="${esc(r.amt)}" oninput="S.rc.amt=this.value;App.rcWords()">`)}
    ${f('w', 'المبلغ بالحروف', `<div class="words" id="rcWords">${esc(tafqeet(r.amt, r.cur))}</div>`)}
    ${f('forWhat', 'وذلك مقابل', inp('forWhat'))}
    ${f('method', 'طريقة الدفع', `<select onchange="S.rc.method=this.value">${optList(RMETHODS, r.method, false)}</select>`)}
    ${f('cur', 'العملة', inp('cur'))}
    ${f('recv', 'اسم المستلم', inp('recv'))}
    <div class="rcacc"><div class="rcah"><span></span><span>الحساب الرئيسي</span><span>الحساب الفرعي</span></div>
     <div class="rcar"><b class="drl">الحساب المدين</b><select onchange="S.rc.dMain=this.value;render()">${optList(d.mains, r.dMain)}</select><select onchange="S.rc.dSub=this.value">${optList(subsFor(r.dMain), r.dSub)}</select></div>
     <div class="rcar"><b class="crl">الحساب الدائن</b><select onchange="S.rc.cMain=this.value;render()">${optList(d.mains, r.cMain)}</select><select onchange="App.rcCSub(this.value)">${optList(subsFor(r.cMain), r.cSub)}</select></div></div>
   </div>
   <div class="fbtns col"><a class="abtn p" onclick="App.recSave(1)">🖨️ حفظ وطباعة</a><a class="abtn g" onclick="App.recSave(0)">💾 حفظ بس</a><a class="abtn" href="#inst">الأقساط</a><a class="abtn" href="#home">إغلاق</a></div>
   <div class="hint">الحفظ بيعمل قيد في اليومية بنفس رقم السند: مدين الحساب المدين، ودائن الحساب الدائن. «استلمنا من السيد» بتختاره من أسماء الحسابات المتسجلة (العملاء الأول). ولما تختاره، الحساب الدائن الفرعي بيتملى بنفس الاسم لو كان فاضي، وتقدر تغيّره.</div>`
    : '<div class="hint">صلاحيتك للعرض بس، تقدر تطبع السندات القديمة من الجدول.</div>'}
   <div class="fbtns col"><label class="fl grow"><span>إعادة طباعة سند قديم</span><select id="rcOld"><option value=""></option>${recs.filter(x => !isVoid(x)).map(x => `<option value="${x.id}">${x.RecNo} — ${fmtDate(x.RecDate)} — ${esc(x.FromName)} — ${fmt(x.Amount)}</option>`).join('')}</select></label><a class="abtn" onclick="App.recReprint()">🖨️ طباعة</a></div>
  </div>
  <div class="card acclist"><h2><span class="dot"></span>سندات القبض</h2><div class="tw" style="max-height:560px"><table class="t"><thead><tr><th>رقم</th><th>التاريخ</th><th>استلمنا من</th><th class="n">المبلغ</th><th>مقابل</th><th></th></tr></thead><tbody>
   ${recs.map(x => `<tr class="${isVoid(x) ? 'void' : ''}"><td><b>${x.RecNo}</b></td><td class="nw">${fmtDate(x.RecDate)}</td><td class="nw">${esc(x.FromName)}</td><td class="n num">${fmt(x.Amount)}</td><td class="wrap">${esc(x.ForWhat)}${isVoid(x) ? ' <span class="pill rd">ملغي</span>' : ''}</td><td class="nw">${isVoid(x) ? '' : `<a class="abtn sm" onclick="App.printReceipt('${x.id}')">🖨️</a>${isAdmin() ? ` <a class="abtn sm d" onclick="App.recVoid('${x.id}')" title="إلغاء السند">🚫</a>` : ''}`}</td></tr>`).join('') || '<tr><td colspan="6" class="empty">لسه مفيش سندات</td></tr>'}
   </tbody></table></div></div></div>`;
}

// ---------- طباعة السند (نفس تصميم rptReceipt في الأكسس) ----------
function receiptHTML(x) {
  const logo = new URL(LOGO, location.href);
  return `<html dir="rtl"><head><meta charset="utf-8"><title>سند قبض ${x.RecNo}</title><style>
  @page{size:A4;margin:10mm 12mm}*{box-sizing:border-box}body{font-family:Arial,Tahoma;margin:0;color:#000;font-weight:bold}
  .r{width:100%;max-width:182mm;margin:0 auto}.top{display:flex;justify-content:space-between;align-items:center;margin-bottom:8px}.top .co{font-size:22px}.top .ph{font-size:17px;direction:ltr}
  .box{background:#d9e1f2;border:2px solid #000;padding:12px 14px 14px;-webkit-print-color-adjust:exact;print-color-adjust:exact}
  .h{display:grid;grid-template-columns:auto 1fr auto auto 90px;gap:8px;align-items:center;margin-bottom:12px}.h img{width:78px;justify-self:end}
  .b{border:1.5px solid #000;padding:8px 10px;font-size:18px;text-align:center;background:transparent}
  .lab{font-size:17px;text-align:center}
  .row{display:grid;grid-template-columns:165px 1fr;margin-top:-1.5px}.row .b{font-size:17px;text-align:center}.row .b.v{font-size:17px}
  .bot{display:grid;grid-template-columns:1fr 1.25fr;gap:14px;margin-top:14px;align-items:start}.mini{display:grid;grid-template-columns:110px 1fr;margin-top:-1.5px}
  .sig{display:grid;grid-template-columns:125px 1fr;gap:6px;align-items:center;font-size:16px;margin-bottom:12px}.sig .line{border-bottom:1.5px dotted #000;min-height:26px;padding:2px 4px}
  .addr{text-align:center;font-size:12.5px;margin-top:8px}.void{color:#b00;text-align:center;font-size:22px;border:3px solid #b00;padding:4px;margin-bottom:6px}
  @media print{.np{display:none}}</style></head><body><div class="r">
  ${isVoid(x) ? '<div class="void">ملغي</div>' : ''}
  <div class="top"><div class="co">${RC_CO}</div><div class="ph">${RC_PHONES}</div></div>
  <div class="box">
   <div class="h"><div class="lab">المبلغ</div><div class="b" style="direction:ltr">EGP ${fmt(x.Amount)}</div><div class="b">سند قبض رقم</div><div class="b" style="min-width:80px">${x.RecNo}</div><img src="${logo}"></div>
   <div class="row"><div class="b">استلمنا من السيد</div><div class="b v">${esc(x.FromName)}</div></div>
   <div class="row"><div class="b">مبلغ وقدره</div><div class="b v" style="font-size:15px">${esc(x.AmountWords || tafqeet(x.Amount, x.CurrencyName))}</div></div>
   <div class="row"><div class="b">وذلك مقابل</div><div class="b v">${esc(x.ForWhat)}</div></div>
   <div class="row"><div class="b">التاريخ</div><div class="b v">${fmtDate(x.RecDate)}</div></div>
   <div class="bot"><div><div class="mini"><div class="b" style="font-size:16px">العملة</div><div class="b" style="font-size:16px">${esc(x.CurrencyName || CUR)}</div></div><div class="mini"><div class="b" style="font-size:15px">طريقة الدفع</div><div class="b" style="font-size:16px">${esc(x.PayMethod || '')}</div></div></div>
    <div><div class="sig"><span>اسم المستلم /</span><span>${esc(x.Receiver || '')}</span></div><div class="sig"><span>التوقيـــع /</span><span class="line"></span></div><div class="sig"><span>الرقم القومي /</span><span class="line" style="border:1.5px solid #000"></span></div></div></div>
  </div>
  <div class="addr">${RC_ADDR}</div>
  <div class="np" style="text-align:center;margin-top:18px"><button onclick="print()" style="font-size:16px;padding:8px 22px">🖨️ طباعة</button></div>
  </div><script>onload=()=>{setTimeout(()=>print(),400)}<\/script></body></html>`;
}

// ---------- تنبيه الأقساط أول ما البرنامج يفتح ----------
function instAlert() {
  if (S.alerted || !S.ready.inst || !canRead() || S.view !== 'home') return;
  S.alerted = true; if (SS.getItem('mwa_alert_' + todayISO())) return;
  const list = dueList(); if (!list.length) return; SS.setItem('mwa_alert_' + todayISO(), '1');
  modal(`<h2>⚠️ تنبيه: أقساط مستحقة</h2><p class="mut">الأقساط المتأخرة أو اللي ميعادها خلال ${ALERT_DAYS} أيام</p>
   <div class="tw" style="max-height:50vh"><table class="t inst"><thead><tr><th>العميل</th><th>الوحدة</th><th>القسط</th><th>الاستحقاق</th><th class="n">الباقي منه</th><th>الحالة</th></tr></thead><tbody>
   ${list.map(i => { const st = instState(i); return `<tr class="st-${st.c}"><td class="nw"><b>${esc(i.Customer)}</b></td><td class="unit">${esc(i.Unit || '')}</td><td class="c">${i.InstNo}</td><td class="nw">${fmtDate(i.DueDate)}</td><td class="n num">${fmt(remOf(i))}</td><td class="nw">${st.t}</td></tr>`; }).join('')}</tbody></table></div>
   <div class="row" style="justify-content:flex-end;margin-top:14px"><a class="btn w" onclick="closeModal()">إغلاق</a><a class="btn p" onclick="closeModal();location.hash='inst'">فتح شاشة الأقساط</a></div>`);
  const m = $('#modal .modal'); if (m) m.style.maxWidth = '960px';
}

// ================== المرحلة التالتة: التقارير والالتزامات والتصنيف (نفس modReports في الأكسس) ==================
const isOwner = s => !!s && S.accounts.some(a => a.sub === s && !a.main && (a.cls === OWN_CLS || a.cls === 'شريك'));
const subN = s => isOwner(s) ? `<span class="own" title="${OWN_CLS}">👑 ${esc(s)}</span>` : esc(s);
const RCLS = [OWN_CLS, 'عميل', 'مورد', 'مساهمين', 'ممول', 'وسيط', 'نقدية', 'تكلفة', 'إيراد'];
const nf = v => fmt(r2(v)), nf0 = v => (+v ? fmt(r2(v)) : '');
const addDays = k => { const d = new Date(todayISO() + 'T00:00:00'); d.setDate(d.getDate() + k); return d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0'); };
const subsOfCls = c => S.accounts.filter(a => a.sub && !a.main && !a.hidden && (c ? a.cls === c : !a.cls)).map(a => a.sub).sort((a, b) => a.localeCompare(b, 'ar'));
const linesSorted = ls => [...ls].sort((a, b) => (a.date || '').localeCompare(b.date || '') || (a.e.qn || 0) - (b.e.qn || 0) || a.i - b.i);
const oblActive = () => S.obl.filter(o => !isVoid(o));
const RPT = {
  // 1) كشف حساب عميل بالأقساط (FillCust)
  cust() {
    const c = F('rCust', ''); if (!c) return { err: 'اختار العميل الأول.' };
    const ls = linesSorted(D().lines.filter(l => l.sub === c));
    const price = r2(ls.reduce((s, l) => s + l.dr, 0)), paid = r2(ls.reduce((s, l) => s + l.cr, 0));
    const ins = S.inst.filter(i => i.Customer === c).sort((a, b) => (a.DueDate || '').localeCompare(b.DueDate || '') || a.InstNo - b.InstNo);
    const unit = ins[0] ? ins[0].Unit || '' : '', plot = ins[0] ? ins[0].MainAcc : (ls[0] ? ls[0].main : '');
    const R = []; let tA = 0, tP = 0, tR = 0, late = 0, nextD = null; const t = todayISO();
    if (ins.length) {
      R.push({ k: 1, c: ['جدول الأقساط'] }, { k: 6, c: ['القسط', 'الاستحقاق', 'مبلغ القسط', 'المدفوع', 'تاريخ الدفع', 'الباقي', 'الحالة'] });
      ins.forEach(i => {
        const pa = +i.PaidAmount || 0, rem = r2((+i.Amount || 0) - pa); let st, k = 0;
        if (i.Paid || rem <= 0) st = 'مدفوع'; else if (i.DueDate < t) { st = 'متأخر'; k = 4; late += rem; } else if (pa > 0) st = 'مدفوع جزء منه'; else st = 'لسه';
        if (!i.Paid && rem > 0 && !nextD) nextD = i.DueDate;
        R.push({ k, c: [i.InstNo, fmtDate(i.DueDate), nf(i.Amount), nf0(pa), pa ? fmtDate(i.PaidDate) : '', nf0(rem > 0 ? rem : 0), st] });
        tA += +i.Amount || 0; tP += pa; tR += rem > 0 ? rem : 0;
      });
      R.push({ k: 2, c: ['الإجمالي', '', nf(tA), nf(tP), '', nf(tR), ''] });
    }
    R.push({ k: 1, c: ['الفلوس المسجلة في الحسابات'] }, { k: 6, c: ['رقم القيد', 'التاريخ', 'مدين (عليه)', 'دائن (دفع)', 'البيان'] });
    ls.forEach(l => R.push({ k: 0, c: [l.e.qn, fmtDate(l.date), nf0(l.dr), nf0(l.cr), l.memo], q: l.e.id }));
    R.push({ k: 2, c: ['الإجمالي', '', nf(price), nf(paid), 'الباقي عليه: ' + nf(price - paid)] });
    return { title: 'كشف حساب عميل: ' + c, sub: [(unit ? 'الوحدة: ' + unit + ' - ' : '') + (plot || ''), `سعر الوحدة: ${nf(price)}     المدفوع: ${nf(paid)}     الباقي: ${nf(price - paid)}${late > 0 ? '     متأخر: ' + nf(late) : ''}${nextD ? '     القسط الجاي: ' + fmtDate(nextD) : ''}`], rows: R };
  },
  // 2) ربح كل قطعة (FillPlot)
  plot() {
    const d1 = F('rFrom', ''), d2 = F('rTo', '');
    const ls = D().lines.filter(l => (!d1 || l.date >= d1) && (!d2 || l.date <= d2));
    const net = (p, s) => r2(ls.filter(l => l.main === p && l.sub === s).reduce((a, l) => a + l.dr - l.cr, 0));
    const plots = S.accounts.filter(a => a.main && !a.sub && !a.hidden && a.cls === 'أصول' && a.main !== WALLET).sort((a, b) => (+a.code || 0) - (+b.code || 0)).map(a => a.main);
    const R = [{ k: 6, c: ['القطعة', 'الشراء', 'المصروفات', 'إجمالي التكلفة', 'المبيعات', 'الصافي', 'النتيجة'] }]; const T = [0, 0, 0, 0, 0];
    plots.forEach(p => {
      const buy = net(p, 'شراء'), ex = r2(net(p, 'مصروفات') + net(p, 'مدفوعات')), sales = -net(p, 'مبيعات'), cost = r2(buy + ex), res = r2(sales - cost);
      R.push({ k: res < 0 ? 4 : 0, c: [p, nf(buy), nf(ex), nf(cost), nf(sales), nf(res), sales === 0 ? 'لسه ما اتباعتش' : res >= 0 ? 'ربح' : 'لسه فيها تكلفة'] });
      [buy, ex, cost, sales, res].forEach((v, i) => T[i] += v);
    });
    R.push({ k: 2, c: ['الإجمالي', ...T.map(nf), ''] });
    const per = !d1 && !d2 ? 'كل الفترات' : `الفترة: من ${d1 ? fmtDate(d1) : 'البداية'} إلى ${d2 ? fmtDate(d2) : 'النهارده'}`;
    return { title: 'تقرير ربح كل قطعة', sub: [per, 'الصافي = المبيعات - (الشراء + المصروفات). القطعة اللي لسه ما اتباعش منها كل حاجة بتطلع بالسالب لحد ما تتباع.'], rows: R };
  },
  // 3) كشف حساب الشركاء (AddPartner)
  part() {
    const p = F('rPartner', ''); const list = p ? [p] : subsOfCls(OWN_CLS); const R = [];
    list.forEach(nm => {
      let bal = 0, tin = 0, tout = 0;
      R.push({ k: 1, c: [nm] }, { k: 6, c: ['التاريخ', 'رقم القيد', 'الحساب الرئيسي', 'البيان', 'دفع', 'استلم', 'الرصيد'] });
      linesSorted(D().lines.filter(l => l.sub === nm)).forEach(l => { bal = r2(bal + l.cr - l.dr); tin += l.cr; tout += l.dr; R.push({ k: 0, c: [fmtDate(l.date), l.e.qn, l.main, l.memo, nf0(l.cr), nf0(l.dr), nf(bal)], q: l.e.id }); });
      R.push({ k: 2, c: ['الإجمالي', '', '', bal >= 0 ? 'ليه عند الشركة' : 'عليه للشركة', nf(tin), nf(tout), nf(bal)] });
    });
    return { title: 'كشف حساب الشركاء', sub: [p ? 'الشريك: ' + p : 'كل الشركاء', '«دفع» = فلوس الشريك اللي دخلت الشغل. «استلم» = اللي رجعله أو اتخصم منه. الرصيد الموجب = ليه عند الشركة.'], rows: R };
  },
  // 4) السيولة (FillLiq)
  liq() {
    const wal = r2(D().lines.filter(l => l.sub === WALLET).reduce((a, l) => a + l.dr - l.cr, 0));
    const A = [-1e9, 0, 31, 61, 91], B = [0, 31, 61, 91, 1e9], CAP = ['متأخر (ميعاده عدى)', 'خلال 30 يوم', 'من 31 لـ 60 يوم', 'من 61 لـ 90 يوم', 'بعد 90 يوم'];
    const inRange = (dd, i) => (A[i] < -1e8 || dd >= addDays(A[i])) && (B[i] > 1e8 || dd < addDays(B[i]));
    const insU = S.inst.filter(i => !i.Paid && remOf(i) > 0 && i.DueDate), obU = oblActive().filter(o => !o.Done && o.DueDate);
    const R = [{ k: 1, c: ['الفلوس الموجودة دلوقتي'] }, { k: 6, c: ['البند', 'العدد', 'المبلغ'] }, { k: 0, c: ['رصيد محفظة الشركة', '', nf(wal)] }];
    const iv = [], ov = []; let ti = 0, tob = 0;
    R.push({ k: 1, c: ['أقساط هتدخل من العملاء'] }, { k: 6, c: ['الفترة', 'عدد الأقساط', 'المبلغ'] });
    for (let i = 0; i < 5; i++) { const xs = insU.filter(x => inRange(x.DueDate, i)); iv[i] = r2(xs.reduce((a, x) => a + remOf(x), 0)); ti += iv[i]; R.push({ k: i === 0 && iv[i] > 0 ? 4 : 0, c: [CAP[i], xs.length, nf(iv[i])] }); }
    R.push({ k: 2, c: ['إجمالي الأقساط الباقية', '', nf(ti)] }, { k: 1, c: ['التزامات علينا'] }, { k: 6, c: ['الفترة', 'العدد', 'المبلغ'] });
    for (let i = 0; i < 5; i++) { const xs = obU.filter(x => inRange(x.DueDate, i)); ov[i] = r2(xs.reduce((a, x) => a + (+x.Amount || 0), 0)); tob += ov[i]; R.push({ k: i === 0 && ov[i] > 0 ? 4 : 0, c: [CAP[i], xs.length, nf(ov[i])] }); }
    R.push({ k: 2, c: ['إجمالي الالتزامات', '', nf(tob)] }, { k: 1, c: ['الصافي المتوقع (المحفظة + الأقساط - الالتزامات)'] }, { k: 6, c: ['الميعاد', 'التاريخ', 'المبلغ'] });
    let nd = wal + iv[0] + iv[1] - ov[0] - ov[1]; R.push({ k: nd < 0 ? 4 : 0, c: ['بعد 30 يوم', fmtDate(addDays(30)), nf(nd)] });
    nd += iv[2] - ov[2]; R.push({ k: nd < 0 ? 4 : 0, c: ['بعد 60 يوم', fmtDate(addDays(60)), nf(nd)] });
    nd += iv[3] - ov[3]; R.push({ k: nd < 0 ? 4 : 0, c: ['بعد 90 يوم', fmtDate(addDays(90)), nf(nd)] });
    R.push({ k: 2, c: ['لما كل الأقساط والالتزامات تخلص', '', nf(wal + ti - tob)] });
    R.push({ k: 1, c: ['التفاصيل: المتأخر واللي ميعاده خلال 90 يوم'] }, { k: 6, c: ['البيان', 'الميعاد', 'المبلغ', 'النوع'] });
    const lim = addDays(91), t = todayISO();
    insU.filter(x => x.DueDate < lim).sort(instSort).forEach(x => R.push({ k: x.DueDate < t ? 4 : 0, c: [x.Customer + ' - القسط ' + x.InstNo, fmtDate(x.DueDate), nf(remOf(x)), 'داخل (قسط)'] }));
    obU.filter(x => x.DueDate < lim).sort((a, b) => a.DueDate.localeCompare(b.DueDate)).forEach(x => R.push({ k: x.DueDate < t ? 4 : 0, c: [x.Title + (x.Party ? ' - ' + x.Party : ''), fmtDate(x.DueDate), nf(x.Amount), 'خارج (التزام)'] }));
    return { title: 'السيولة: الفلوس الموجودة واللي داخلة واللي خارجة', sub: ['محسوبة لحد النهارده ' + fmtDate(todayISO()) + '. الأقساط من جدول الأقساط، والالتزامات من شاشة «الالتزامات».'], rows: R };
  },
  // 5) أرصدة الحسابات حسب التصنيف (FillClass)
  cls() {
    const R = []; const ls = D().lines;
    [...RCLS, ''].forEach(c => {
      const subs = subsOfCls(c); if (!subs.length) return;
      R.push({ k: 1, c: [c || 'من غير تصنيف'] }, { k: 6, c: ['الحساب', 'مدين', 'دائن', 'الرصيد', 'الحالة'] }); let td = 0, tc = 0;
      subs.forEach(s => { const x = ls.filter(l => l.sub === s); const dr = r2(x.reduce((a, l) => a + l.dr, 0)), cr = r2(x.reduce((a, l) => a + l.cr, 0)), b = r2(dr - cr); R.push({ k: 0, c: [s, nf(dr), nf(cr), nf(b), b > 0 ? 'مدين (لينا)' : b < 0 ? 'دائن (علينا)' : 'مقفول'] }); td += dr; tc += cr; });
      R.push({ k: 2, c: ['الإجمالي', nf(td), nf(tc), nf(td - tc), ''] });
    });
    return { title: 'أرصدة الحسابات حسب التصنيف', sub: ['لكل حساب فرعي: إجمالي المدين والدائن والرصيد. الرصيد الموجب = مدين (لينا)، والسالب = دائن (علينا).'], rows: R };
  }
};
const isNumCell = v => typeof v === 'number' || /^-?[\d,]+(\.\d+)?$/.test(String(v));
// بيقسم الصفوف لجداول (عنوان القسم = جدول جديد) ويشيل الأعمدة الفاضية
function rptTables(rows) {
  const tabs = []; let cur = null; const nw = (title) => { cur = { title, head: null, rows: [] }; tabs.push(cur); };
  rows.forEach(r => { if (r.k === 1) nw(r.c[0]); else if (r.k === 6) { if (!cur || cur.head || cur.rows.length) nw(''); cur.head = r.c; } else { if (!cur) nw(''); cur.rows.push(r); } });
  return tabs.filter(t => t.head || t.rows.length);
}
function rptTableHTML(t) {
  const n = Math.max(t.head ? t.head.length : 0, ...t.rows.map(r => r.c.length));
  const memoCol = t.head ? t.head.findIndex(h => h === 'البيان') : -1;
  const cell = (v, i, tag) => { const s = v === null || v === undefined ? '' : String(v); const num = tag === 'td' && isNumCell(s) && s !== ''; return `<${tag} class="${num ? 'n num' : ''}${i === memoCol ? ' memo' : ''}">${esc(s)}</${tag}>`; };
  return `${t.title ? `<h3 class="rsec">${esc(t.title)}</h3>` : ''}<div class="tw ${n <= 4 ? 'narrow' : ''}"><table class="t rpt">${t.head ? `<thead><tr>${t.head.map((h, i) => cell(h, i, 'th')).join('')}</tr></thead>` : ''}<tbody>
   ${t.rows.map(r => { const cs = [...r.c]; while (cs.length < n) cs.push(''); return `<tr class="${r.k === 2 ? 'tot' : r.k === 4 ? 'red' : ''}${r.q ? ' clk' : ''}" ${r.q ? `onclick="location.hash='entry/${r.q}'" title="فتح القيد"` : ''}>${r.k === 2 && cs[0] === 'الإجمالي' && cs.slice(1).every(x => x === '') ? `<td colspan="${n}">${esc(cs[0])}</td>` : cs.map((v, i) => cell(v, i, 'td')).join('')}</tr>`; }).join('')}</tbody></table></div>`;
}
function vReports() {
  const custs = subsOfCls('عميل'), parts = subsOfCls(OWN_CLS);
  const card = (no, title, body, btn, extra = '') => `<div class="rcard"><div class="rch2"><span class="rno">${no}</span><b>${title}</b></div><div class="rcb">${body}</div><div class="rcbtn">${extra}<a class="abtn p" onclick="${btn}">عرض</a></div></div>`;
  return `<div class="form"><div class="ftitle">التقارير</div><div class="rgrid">
   ${card(1, 'كشف حساب عميل بالأقساط', `<label class="fl"><span>العميل</span><select onchange="S.f.rCust=this.value">${optList(custs, F('rCust', ''))}</select></label>`, "App.rptGo('cust')")}
   ${card(2, 'ربح كل قطعة', `<div class="row2"><label class="fl"><span>من</span><input type="date" value="${F('rFrom', '')}" onchange="S.f.rFrom=this.value"></label><label class="fl"><span>إلى</span><input type="date" value="${F('rTo', '')}" onchange="S.f.rTo=this.value"></label></div><div class="mut sm">سيبهم فاضيين = كل الفترات</div>`, "App.rptGo('plot')")}
   ${card(3, 'كشف حساب الشركاء', `<label class="fl"><span>الشريك</span><select onchange="S.f.rPartner=this.value"><option value="">كل الشركاء</option>${parts.map(p => `<option ${p === F('rPartner', '') ? 'selected' : ''}>${esc(p)}</option>`).join('')}</select></label>`, "App.rptGo('part')")}
   ${card(4, 'السيولة', '<div class="mut">رصيد المحفظة، والأقساط اللي داخلة، والالتزامات اللي علينا، والصافي المتوقع بعد 30 و60 و90 يوم.</div>', "App.rptGo('liq')", '<a class="abtn" href="#oblig">الالتزامات اللي علينا</a>')}
   ${card(5, 'أرصدة الحسابات حسب التصنيف', '<div class="mut">لكل حساب فرعي: المدين والدائن والرصيد، مجمّعين حسب التصنيف.</div>', "App.rptGo('cls')", '<a class="abtn" href="#classify">تصنيف الحسابات</a>')}
  </div><div class="hint">كل تقرير بيتفتح في صفحة، وفيه زرار طباعة (تقدر تختار منه «حفظ PDF») وزرار Excel. ودوس على أي حركة في الكشف علشان تفتح قيدها.</div></div>`;
}
function vRpt() {
  const fn = RPT[S.arg]; if (!fn) return '<div class="empty">التقرير مش موجود</div>';
  const r = fn(); if (r.err) { setTimeout(() => { toast(r.err, 'bad'); location.hash = 'reports'; }, 0); return ''; }
  S.lastRpt = r;
  return `<div class="rptpage"><div class="fbtns noprint rptbar"><a class="abtn" href="#reports">→ التقارير</a><a class="abtn p" onclick="window.print()">🖨️ طباعة / حفظ PDF</a><a class="abtn g" onclick="App.rptXls()">⬇️ Excel</a></div>
   <div class="rpthead"><img src="${LOGO}"><div><div class="rco">${esc(CO_NAME)}</div><h1>${esc(r.title)}</h1>${r.sub.map(s => `<div class="rsub">${esc(s)}</div>`).join('')}<div class="rsub mut">طُبع ${fmtDate(Date.now())}</div></div></div>
   ${rptTables(r.rows).map(rptTableHTML).join('')}</div>`;
}
// ---------- الالتزامات ----------
function oblState(o) { if (o.Done) return { t: 'اتدفع', c: 'g' }; if (!o.DueDate) return { t: '', c: '' }; const n = daysTo(o.DueDate); return n < 0 ? { t: `متأخر ${-n} يوم`, c: 'r' } : n <= 30 ? { t: `باقي ${n} يوم`, c: 'y' } : { t: `باقي ${n} يوم`, c: '' }; }
function vOblig() {
  const add = canAdd(), ad = isAdmin();
  const rows = oblActive().sort((a, b) => (a.Done ? 1 : 0) - (b.Done ? 1 : 0) || (a.DueDate || '').localeCompare(b.DueDate || ''));
  const open = rows.filter(o => !o.Done), tot = r2(open.reduce((s, o) => s + (+o.Amount || 0), 0));
  return `<div class="form noprint"><div class="ftitle">الالتزامات اللي علينا (فلوس لازم ندفعها)</div>
   ${add ? `<div class="oblform"><label class="fl"><span>البيان</span><input id="obT"></label><label class="fl"><span>لمين</span><input id="obP" list="obPl"><datalist id="obPl">${D().subs.map(s => `<option value="${esc(s)}">`).join('')}</datalist></label>
    <label class="fl"><span>المبلغ</span><input id="obA" type="number" min="0" step="any"></label><label class="fl"><span>آخر ميعاد</span><input id="obD" type="date"></label><label class="fl wide"><span>ملاحظات</span><input id="obN"></label>
    <a class="abtn p" onclick="App.oblAdd()">➕ إضافة التزام</a></div>` : ''}
   <div class="hint">اكتب أي فلوس لازم الشركة تدفعها وميعادها، وعلّم «اتدفع» لما تتدفع. تقرير السيولة بيحسب منها.</div></div>
  <div class="itots"><div><span>الالتزامات اللي لسه (${open.length})</span><b class="num">${fmt(tot)}</b></div><div class="r"><span>المتأخر</span><b class="num">${fmt(r2(open.filter(o => o.DueDate && daysTo(o.DueDate) < 0).reduce((s, o) => s + (+o.Amount || 0), 0)))}</b></div><div><span>خلال 30 يوم</span><b class="num">${fmt(r2(open.filter(o => o.DueDate && daysTo(o.DueDate) >= 0 && daysTo(o.DueDate) <= 30).reduce((s, o) => s + (+o.Amount || 0), 0)))}</b></div><div class="g"><span>اتدفع</span><b class="num">${rows.length - open.length}</b></div></div>
  <div class="tw"><table class="t inst"><thead><tr><th>البيان</th><th>لمين</th><th class="n">المبلغ</th><th>آخر ميعاد</th><th>الحالة</th><th>ملاحظات</th>${add ? '<th class="noprint"></th>' : ''}</tr></thead><tbody>
  ${rows.map(o => { const st = oblState(o); return `<tr class="st-${st.c}"><td class="unit"><b>${esc(o.Title || '')}</b></td><td class="nw">${esc(o.Party || '')}</td><td class="n num">${fmt(o.Amount)}</td><td class="nw">${fmtDate(o.DueDate)}</td><td class="nw"><span class="stp">${st.t}</span>${o.Done && o.doneAt ? `<div class="mut sm">${fmtDate(o.doneAt)}</div>` : ''}</td><td class="notes">${esc(o.Notes || '')}</td>
   ${add ? `<td class="noprint nw">${o.Done ? (ad ? `<a class="abtn sm" onclick="App.oblDone('${o.id}',false)">↩️ لسه</a>` : '') : `<a class="abtn sm p" onclick="App.oblDone('${o.id}',true)">✓ اتدفع</a>`}${ad ? ` <a class="abtn sm" onclick="App.oblEdit('${o.id}')">✏️</a> <a class="abtn sm d" onclick="App.oblVoid('${o.id}')" title="إلغاء">🚫</a>` : ''}</td>` : ''}</tr>`; }).join('') || '<tr><td colspan="7" class="empty">مفيش التزامات</td></tr>'}
  </tbody></table></div>
  <div class="fbtns noprint" style="margin-top:12px"><a class="abtn" href="#reports">→ التقارير</a><a class="abtn g" onclick="App.rptGo('liq')">عرض السيولة</a><a class="abtn" onclick="window.print()">🖨️ طباعة</a></div>`;
}
// ---------- تصنيف الحسابات الفرعية ----------
function vClassify() {
  const ad = isAdmin();
  const list = S.accounts.filter(a => a.sub && !a.main && !a.hidden).sort((a, b) => (RCLS.indexOf(a.cls) + 1 || 99) - (RCLS.indexOf(b.cls) + 1 || 99) || a.sub.localeCompare(b.sub, 'ar'));
  return `<div class="form"><div class="ftitle">تصنيف الحسابات الفرعية</div>
   <div class="tw narrow" style="margin:14px"><table class="t clstab"><thead><tr><th>الحساب</th><th>التصنيف</th></tr></thead><tbody>
   ${list.map(a => `<tr><td class="nw"><b>${subN(a.sub)}</b></td><td>${ad ? `<select onchange="App.setCls('${a.id}',this.value)">${optList(RCLS, a.cls || '')}</select>` : clsPill(a.cls)}</td></tr>`).join('')}
   </tbody></table></div>
   <div class="hint">${ad ? 'غيّر التصنيف من القايمة، وبيتحفظ على طول. تقرير «أرصدة الحسابات حسب التصنيف» بيقرا منه.' : 'تغيير التصنيف للمدير بس.'}</div>
   <div class="fbtns"><a class="abtn" href="#reports">→ التقارير</a><a class="abtn g" onclick="App.rptGo('cls')">عرض الأرصدة</a></div></div>`;
}

// ================== المرحلة الرابعة: قطع الشراكة (للمدير بس) — نفس حسابات برنامج «قطع الشراكة.accdb» ==================
const PL_TABLES = ['tblPlots', 'tblPartners', 'tblPayments', 'tblExpenses', 'tblSales', 'tblDist', 'tblUnitsLeft', 'tblRents', 'tblGroups', 'tblGroupItems', 'tblAmanat', 'tblExpSplit'];
const plf = v => fmt(Math.round(+v || 0)), plf0 = v => (Math.abs(+v || 0) < 0.5 ? '' : plf(v));
const plN = v => (v === null || v === undefined || v === '') ? 0 : +v;
const plRows = t => ((S.pl[t] && S.pl[t].rows) || []).filter(r => !r._void);
let PLK = '', PLC_ = null;
function PLC() {
  const key = PL_TABLES.map(t => (S.pl[t] && S.pl[t].at) || 0).join('|') + '|' + acKey(); if (key === PLK && PLC_) return PLC_; PLK = key;
  const P = {}; plRows('tblPlots').forEach(p => P[p.PlotID] = p);
  const PT = plRows('tblPartners'), PN = {}; PT.forEach(p => PN[p.PartnerID] = p);
  const pays = plRows('tblPayments'), exps = acMergeExps(plRows('tblExpenses')), sales = acMergeSales(plRows('tblSales')), dist = plRows('tblDist'), splits = plRows('tblExpSplit');
  // qryPayLines: الدفعة نفسها + سالب للشريك اللي استلمها (PaidTo)
  const lines = pays.map(y => ({ y, PlotID: y.PlotID, PartnerID: y.PartnerID, Amount: plN(y.Amount), PayFor: y.PayFor || '' }));
  pays.forEach(y => { if (y.PaidTo) PT.filter(r => r.PlotID === y.PlotID && r.PartnerName === y.PaidTo).forEach(r => lines.push({ y, recv: true, PlotID: y.PlotID, PartnerID: r.PartnerID, Amount: -plN(y.Amount), PayFor: y.PayFor || '' })); });
  const splitIds = new Set(splits.map(s => s.ExpID));
  const specExp = pid => splits.filter(s => s.PartnerID === pid).reduce((a, s) => { const e = exps.find(x => x.ExpID === s.ExpID); const tot = splits.filter(z => z.ExpID === s.ExpID).reduce((q, z) => q + plN((PN[z.PartnerID] || {}).Shares), 0); return a + (e && tot ? plN(e.Amount) * plN(PN[pid].Shares) / tot : 0); }, 0);
  const T = {};
  Object.values(P).forEach(pl => {
    const id = pl.PlotID, ex = exps.filter(e => e.PlotID === id), ss = sales.filter(s => s.PlotID === id);
    const t = { ExpTotal: ex.reduce((a, e) => a + plN(e.Amount), 0), ExpGeneral: ex.filter(e => !splitIds.has(e.ExpID)).reduce((a, e) => a + plN(e.Amount), 0), SalesTotal: ss.reduce((a, s) => a + plN(s.SalePrice), 0), CollTotal: ss.reduce((a, s) => a + plN(s.Collected), 0), RentTotal: plRows('tblRents').filter(r => r.PlotID === id).reduce((a, r) => a + plN(r.Amount), 0), ExpectedLeft: plRows('tblUnitsLeft').filter(u => u.PlotID === id && !(u.Sold === true || u.Sold === 'True' || u.Sold === '1')).reduce((a, u) => a + plN(u.ExpectedPrice), 0), PaidTotal: lines.filter(l => l.PlotID === id).reduce((a, l) => a + l.Amount, 0) };
    const pp = plN(pl.PurchasePrice), cm = plN(pl.Commission), mg = plN(pl.MgmtPct), sh = plN(pl.TotalShares);
    t.TotalCost = pp + t.ExpTotal; t.SaleProfit = t.SalesTotal === 0 ? 0 : t.SalesTotal - t.TotalCost - cm; t.Profit = t.SaleProfit + t.RentTotal;
    t.MgmtFee = t.Profit > 0 ? t.Profit * mg / 100 : 0; t.NetProfit = t.Profit - t.MgmtFee; t.AtBuyers = t.SalesTotal - t.CollTotal;
    const over = t.PaidTotal - t.TotalCost; t.Remain = t.TotalCost - t.PaidTotal + (t.PaidTotal > t.TotalCost ? (over <= cm ? over : cm) : 0);
    t.ExpGross = t.SalesTotal + t.ExpectedLeft + t.RentTotal - t.TotalCost - cm; t.ExpProfit = (pl.PlotStatus === 'اتباعت بالكامل' || t.ExpectedLeft === 0) ? null : t.ExpGross - (t.ExpGross > 0 ? t.ExpGross * mg / 100 : 0);
    Object.assign(t, { PurchasePrice: pp, Commission: cm, MgmtPct: mg, TotalShares: sh }); T[id] = t;
  });
  const B = {};
  PT.forEach(p => {
    const t = T[p.PlotID]; if (!t) return; const sh = plN(p.Shares), b = { p, PartnerID: p.PartnerID, PlotID: p.PlotID, PartnerName: p.PartnerName, Shares: sh, GroupID: p.GroupID || null };
    b.Pct = t.TotalShares ? sh / t.TotalShares : 0; b.SpecExp = specExp(p.PartnerID); b.PriceShare = t.PurchasePrice * b.Pct; b.ExpShare = t.ExpGeneral * b.Pct + b.SpecExp; b.CommShare = t.Commission * b.Pct;
    const L = lines.filter(l => l.PartnerID === p.PartnerID); const TP = L.filter(l => l.PayFor === 'سعر القطعة').reduce((a, l) => a + l.Amount, 0), TE = L.filter(l => l.PayFor === 'مصروفات').reduce((a, l) => a + l.Amount, 0), AU = L.filter(l => l.PayFor === '').reduce((a, l) => a + l.Amount, 0);
    const AP = AU < b.PriceShare - TP ? AU : (b.PriceShare - TP > 0 ? b.PriceShare - TP : 0), AE = AU - AP < b.ExpShare - TE ? AU - AP : (b.ExpShare - TE > 0 ? b.ExpShare - TE : 0), PC = AU - AP - AE < b.CommShare ? AU - AP - AE : b.CommShare;
    Object.assign(b, { TP, TE, AU, PaidPrice: TP + AP, PaidExp: TE + AU - AP - PC, PaidComm: PC, Paid: TP + TE + AU });
    b.RemPrice = b.PriceShare - b.PaidPrice; b.RemExp = b.ExpShare - b.PaidExp; b.CostShare = b.PriceShare + b.ExpShare; b.Balance = b.CostShare - b.PaidPrice - b.PaidExp;
    b.SalesShare = t.SalesTotal * b.Pct; b.RentShare = t.RentTotal * b.Pct; b.GrossProfit = (t.SalesTotal === 0 ? 0 : b.SalesShare - b.CostShare - b.CommShare) + b.RentShare;
    b.MgmtShare = b.GrossProfit > 0 ? b.GrossProfit * t.MgmtPct / 100 : 0; b.ProfitShare0 = b.GrossProfit - b.MgmtShare; b.Due0 = (t.SalesTotal === 0 && t.RentTotal === 0) ? b.Paid : b.Paid + b.ProfitShare0; b.Pending = b.Pct * (t.SalesTotal - t.CollTotal);
    B[p.PartnerID] = b;
  });
  // المجموعات: الربح على قد الفلوس المدفوعة (qryGroupSplit)
  const G = {}; plRows('tblGroups').forEach(g => G[g.GroupID] = g); const GT = {}, CON = {}, GS = {};
  Object.keys(G).forEach(gid => { const m = Object.values(B).filter(b => b.GroupID === gid); GT[gid] = { GProfit: m.reduce((a, b) => a + b.ProfitShare0, 0), GShares: m.reduce((a, b) => a + b.Shares, 0) }; });
  pays.forEach(y => { const p = PN[y.PartnerID]; if (!p || !p.GroupID) return; const k = p.GroupID + '|' + (y.PaidBy || p.PartnerName); CON[k] = (CON[k] || 0) + plN(y.Amount); });
  const items = []; plRows('tblGroupItems').forEach(i => { items.push({ g: i.GroupID, person: (PN[i.PartnerID] || {}).PartnerName, amt: -plN(i.Amount), i }); items.push({ g: i.GroupID, person: i.Beneficiary, amt: plN(i.Amount), i }); });
  Object.entries(CON).forEach(([k, c]) => { const [gid, person] = k.split('|'); const tot = Object.entries(CON).filter(([k2]) => k2.split('|')[0] === gid).reduce((a, [, v]) => a + v, 0); const cp = tot ? c / tot : 0; const pp = (GT[gid] ? GT[gid].GProfit : 0) * cp; const it = items.filter(x => x.g === gid && x.person === person).reduce((a, x) => a + x.amt, 0); GS[k] = { gid, person, Contrib: c, TotContrib: tot, CPct: cp, ProfitPart: pp, ItemsNet: it, PersonDue: c + pp + it }; });
  Object.values(B).forEach(b => { const g = b.GroupID && G[b.GroupID]; const gadj = g && PT.some(x => x.PlotID === b.PlotID && x.PartnerName === g.Leader); const gs = gadj ? GS[b.GroupID + '|' + b.PartnerName] : null; b.ProfitShare = gs ? gs.ProfitPart : b.ProfitShare0; b.Due = gs ? gs.PersonDue : b.Due0; b.Received = dist.filter(x => x.PartnerID === b.PartnerID).reduce((a, x) => a + plN(x.Amount), 0); b.DueRemain = b.Due - b.Received; });
  const AM = {}; plRows('tblAmanat').forEach(a => { const k = a.Holder + '|' + a.Owner; AM[k] = (AM[k] || 0) + plN(a.Amount); });
  PLC_ = { P, PT, PN, T, B, G, GS, AM, lines, items, pays, exps, sales, dist, splits }; return PLC_;
}
const plNo = id => { const p = PLC().P[id]; return p ? 'ق' + p.PlotNo : ''; };
const remTxt = v => Math.abs(v) < 1 ? '<span class="pill em">خالص</span>' : v > 0 ? `<span class="pill rd">عليه ${plf(v)}</span>` : `<span class="pill bl">ليه ${plf(-v)}</span>`;
const plStatusPill = s => `<span class="pill ${s === 'اتباعت بالكامل' ? 'em' : s === 'بتتباع' ? 'am' : 'bl'}">${esc(s || '')}</span>`;
function plEmpty() {
  return `<div class="card"><h2><span class="dot" style="background:var(--gold)"></span>قطع الشراكة</h2><p style="line-height:1.9">لسه بيانات «قطع الشراكة» ما اتنقلتش للويب. اختار ملف <b>plots_data.json</b> اللي اتعمل من برنامج «قطع الشراكة» عشان تتنقل.</p>
   <label class="btn p" style="display:inline-flex">📂 اختار الملف<input type="file" accept=".json" hidden onchange="App.plImport(this.files[0])"></label></div>`;
}
function vPlots() {
  if (!isAdmin()) return '<div class="empty">الشاشة دي للمدير بس.</div>';
  if (!S.pl.tblPlots) return plEmpty();
  if (pjLocked()) return vPjLock();
  const c = PLC(), plots = Object.values(c.P).sort((a, b) => (plN(a.PlotID) - plN(b.PlotID)));
  const imp = S.pl.tblPlots.importedAt;
  const am = Object.entries(c.AM).filter(([, v]) => Math.abs(v) >= 1);
  return `<div class="form"><div class="ftitle rch"><span>قطع الشراكة</span><span class="rcno">${plWebEdited() ? 'بيتسجل من الويب' : `آخر نقل من برنامج قطع الشراكة: <b style="font-size:14px">${imp ? fmtDT(imp) : ''}</b>`}</span></div>
   <div class="fbtns"><a class="abtn p" onclick="App.plEdit('tblPlots')">＋ قطعة جديدة</a><a class="abtn" href="#plotp">📄 كشف حساب شريك</a><a class="abtn" onclick="App.plEdit('tblAmanat')">＋ أمانة</a><a class="abtn" onclick="window.print()">🖨️ طباعة</a>${plWebEdited() ? '' : '<label class="abtn">🔄 تحديث من برنامج قطع الشراكة<input type="file" accept=".json" hidden onchange="App.plImport(this.files[0])"></label>'}</div>
   <div class="hint">الإدخال كله بقى من هنا. دوس على أي قطعة علشان تشوف تفاصيلها وتضيف دفعات ومصروفات ومبيعات وتوزيعات. الأرقام محسوبة بنفس طريقة برنامج «قطع الشراكة»، ومنفصلة تمامًا عن الحسابات.</div></div>
  <div class="tw" style="margin-top:12px"><table class="t inst"><thead><tr><th>القطعة</th><th>المكان</th><th>الحالة</th><th class="n">التكلفة</th><th class="n">المبيعات</th><th class="n">عند المشترين</th><th class="n">الربح</th><th class="n">الإدارة</th><th class="n">صافي الربح</th><th class="n">الباقي على الشركاء</th></tr></thead><tbody>
   ${plots.map(p => { const t = c.T[p.PlotID]; return `<tr class="clk" onclick="location.hash='plot/${p.PlotID}'"><td class="nw"><b>ق${esc(p.PlotNo)}</b></td><td class="unit">${esc(p.Location || '')}</td><td>${plStatusPill(p.PlotStatus)}</td><td class="n num">${plf0(t.TotalCost)}</td><td class="n num">${plf0(t.SalesTotal)}</td><td class="n num">${plf0(t.AtBuyers)}</td><td class="n num ${t.Profit < 0 ? 'neg' : ''}">${t.SalesTotal || t.RentTotal ? plf(t.Profit) : '<span class="mut sm">لسه ما اتباعتش</span>'}</td><td class="n num">${t.MgmtFee ? plf(t.MgmtFee) + ` <span class="mut sm">(${t.MgmtPct}%)</span>` : ''}</td><td class="n num"><b>${t.SalesTotal || t.RentTotal ? plf(t.NetProfit) : ''}</b></td><td class="n num">${plf0(t.Remain)}</td></tr>`; }).join('')}
   </tbody></table></div>
  ${am.length ? `<h3 class="rsec">الأمانات</h3><div class="tw narrow"><table class="t"><thead><tr><th>الأمانة مع</th><th>بتاعة</th><th class="n">المبلغ</th></tr></thead><tbody>${am.map(([k, v]) => { const [h, o] = k.split('|'); return `<tr><td class="nw">${esc(h)}</td><td class="nw">${esc(o)}</td><td class="n num"><b>${plf(v)}</b></td></tr>`; }).join('')}</tbody></table></div>` : ''}
  ${plRows('tblAmanat').length ? `<div class="noprint"><h3 class="rsec">حركات الأمانات <small class="mut">(دوس للتعديل)</small></h3><div class="tw"><table class="t"><thead><tr><th>التاريخ</th><th>الأمانة مع</th><th>بتاعة</th><th class="n">المبلغ</th><th>القطعة</th><th>ملاحظات</th></tr></thead><tbody>${plRows('tblAmanat').map(a => `<tr class="clk" onclick="App.plEdit('tblAmanat','${a.AmID}')"><td class="nw">${a.AmDate ? fmtDate(a.AmDate) : ''}</td><td class="nw">${esc(a.Holder || '')}</td><td class="nw">${esc(a.Owner || '')}</td><td class="n num">${plf(a.Amount)}</td><td class="nw">${plNo(a.PlotID)}</td><td>${esc(a.Notes || '')}</td></tr>`).join('')}</tbody></table></div></div>` : ''}`;
}
function vPlot() {
  if (!isAdmin()) return '<div class="empty">الشاشة دي للمدير بس.</div>';
  if (!S.pl.tblPlots) return plEmpty();
  if (pjLocked()) return vPjLock();
  const c = PLC(), p = c.P[S.arg]; if (!p) return '<div class="empty">القطعة مش موجودة</div>';
  const t = c.T[p.PlotID], bs = Object.values(c.B).filter(b => b.PlotID === p.PlotID).sort((a, b) => b.Shares - a.Shares);
  const sum = (k) => r2(bs.reduce((a, b) => a + b[k], 0));
  const sec = (title, head, rows, cls = '') => rows.length ? `<h3 class="rsec ${cls}">${title}</h3><div class="tw ${cls}"><table class="t rpt"><thead><tr>${head.map(h => `<th>${h}</th>`).join('')}</tr></thead><tbody>${rows.join('')}</tbody></table></div>` : '';
  const pays = c.lines.filter(l => l.PlotID === p.PlotID).sort((a, b) => (a.y.PayDate || '').localeCompare(b.y.PayDate || '') || plN(a.y.PayID) - plN(b.y.PayID));
  const groups = Object.values(c.G).filter(g => g.PlotID === p.PlotID);
  const splitTo = e => c.splits.filter(s => s.ExpID === e.ExpID).map(s => (c.PN[s.PartnerID] || {}).PartnerName).join(' + ');
  return `<div class="rptpage"><div class="fbtns noprint rptbar"><a class="abtn" href="#project/${p.PlotID}">→ المشروع</a><a class="abtn p" onclick="window.print()">🖨️ طباعة / حفظ PDF</a></div>
   <div class="rpthead"><img src="${LOGO}"><div><div class="rco">قطع الشراكة</div><h1>قطعة ${esc(p.PlotNo)} — ${esc(p.Location || '')}</h1><div class="rsub">${plStatusPill(p.PlotStatus)} &nbsp; ${t.TotalShares} سهم${t.MgmtPct ? ` · نسبة الإدارة ${t.MgmtPct}%` : ''}</div>${p.Notes ? `<div class="rsub">${esc(p.Notes)}</div>` : ''}<div class="rsub mut">طُبع ${fmtDate(Date.now())}</div></div></div>
   <div class="itots pl"><div><span>سعر الشراء</span><b class="num">${plf0(t.PurchasePrice)}</b></div><div><span>المصروفات</span><b class="num">${plf0(t.ExpTotal)}</b></div><div><span>إجمالي التكلفة</span><b class="num">${plf0(t.TotalCost)}</b></div><div><span>المبيعات</span><b class="num">${plf0(t.SalesTotal)}</b></div><div><span>المحصّل</span><b class="num">${plf0(t.CollTotal)}</b></div><div class="r"><span>عند المشترين</span><b class="num">${plf0(t.AtBuyers)}</b></div><div class="${t.Profit < 0 ? 'r' : 'g'}"><span>الربح${t.MgmtFee ? ' (قبل الإدارة)' : ''}</span><b class="num">${t.SalesTotal || t.RentTotal ? plf(t.Profit) : '—'}</b></div>${t.MgmtFee ? `<div><span>الإدارة ${t.MgmtPct}%</span><b class="num">${plf(t.MgmtFee)}</b></div>` : ''}${t.Commission ? `<div><span>عمولة موازن</span><b class="num">${plf(t.Commission)}</b></div>` : ''}${t.ExpProfit !== null ? `<div><span>الربح المتوقع</span><b class="num">${plf(t.ExpProfit)}</b></div>` : ''}</div>
   ${sec('الشركاء', ['الشريك', 'الأسهم', 'نصيبه من السعر', 'دفع للسعر', 'الباقي من السعر', 'نصيبه من المصروفات', 'دفع للمصروفات', 'الباقي من المصروفات', 'الربح', 'المستحق', 'استلم', 'الباقي له'],
    bs.map(b => `<tr class="clk" onclick="App.plEdit('tblPartners','${b.PartnerID}')"><td class="nw"><b>${esc(b.PartnerName)}</b></td><td class="c">${b.Shares}</td><td class="n num">${plf(b.PriceShare)}</td><td class="n num">${plf(b.PaidPrice)}</td><td class="nw">${remTxt(b.RemPrice)}</td><td class="n num">${plf(b.ExpShare)}</td><td class="n num">${plf(b.PaidExp)}</td><td class="nw">${remTxt(b.RemExp)}</td><td class="n num ${b.ProfitShare < 0 ? 'neg' : ''}">${t.SalesTotal || t.RentTotal ? plf(b.ProfitShare) : ''}</td><td class="n num">${plf(b.Due)}</td><td class="n num">${plf0(b.Received)}</td><td class="n num"><b>${plf(b.DueRemain)}</b></td></tr>`).concat([`<tr class="tot"><td>الإجمالي</td><td class="c">${bs.reduce((a, b) => a + b.Shares, 0)}</td><td class="n num">${plf(sum('PriceShare'))}</td><td class="n num">${plf(sum('PaidPrice'))}</td><td></td><td class="n num">${plf(sum('ExpShare'))}</td><td class="n num">${plf(sum('PaidExp'))}</td><td></td><td class="n num">${t.SalesTotal || t.RentTotal ? plf(sum('ProfitShare')) : ''}</td><td class="n num">${plf(sum('Due'))}</td><td class="n num">${plf(sum('Received'))}</td><td class="n num">${plf(sum('DueRemain'))}</td></tr>`]))}
   ${sec('المدفوعات', ['التاريخ', 'الشريك', 'المبلغ', 'النوع', 'لـ', 'دفعها', 'ملاحظات'], pays.map(l => `<tr class="clk" onclick="App.plEdit('tblPayments','${l.y.PayID}')"><td class="nw">${l.y.PayDate ? fmtDate(l.y.PayDate) : ''}</td><td class="nw">${esc((c.PN[l.PartnerID] || {}).PartnerName || '')}</td><td class="n num ${l.Amount < 0 ? 'neg' : ''}">${plf(l.Amount)}</td><td class="nw">${l.recv ? 'استلام' : esc(l.y.PayType || '')}</td><td class="nw">${esc(l.PayFor || '')}</td><td class="nw">${l.recv ? 'من ' + esc((c.PN[l.y.PartnerID] || {}).PartnerName || '') : esc(l.y.PaidBy || '') + (l.y.PaidTo ? ' → ' + esc(l.y.PaidTo) : '')}</td><td class="memo">${esc(l.y.Notes || '')}</td></tr>`))}
   ${sec('المصروفات', ['التاريخ', 'البند', 'المبلغ', 'على مين', 'ملاحظات'], c.exps.filter(e => e.PlotID === p.PlotID).map(e => `<tr class="clk" onclick="App.plEdit('tblExpenses','${e.ExpID}')"><td class="nw">${e.ExpDate ? fmtDate(e.ExpDate) : ''}</td><td class="nw">${esc(e.Item || '')}</td><td class="n num">${plf((e.Amount))}</td><td class="nw">${esc(splitTo(e) || 'كل الشركاء')}</td><td class="memo">${esc(e.Notes || '')}</td></tr>`))}
   ${sec('المبيعات', ['التاريخ', 'الوحدة', 'المشتري', 'السعر', 'المحصّل', 'الباقي', 'ملاحظات'], c.sales.filter(s => s.PlotID === p.PlotID).map(s => `<tr class="clk" onclick="App.plEdit('tblSales','${s.SaleID}')"><td class="nw">${s.SaleDate ? fmtDate(s.SaleDate) : ''}</td><td class="nw">${esc(s.Unit || '')}</td><td class="nw">${esc(s.Buyer || '')}</td><td class="n num">${plf((s.SalePrice))}</td><td class="n num">${plf((s.Collected))}</td><td class="n num">${plf0(plN(s.SalePrice) - plN(s.Collected))}</td><td class="memo">${esc(s.Notes || '')}</td></tr>`))}
   ${sec('التوزيعات (اللي الشركاء استلموه)', ['التاريخ', 'الشريك', 'المبلغ', 'من', 'اتحولت لـ', 'ملاحظات'], c.dist.filter(x => x.PlotID === p.PlotID).map(x => `<tr class="clk" onclick="App.plEdit('tblDist','${x.DistID}')"><td class="nw">${x.DistDate ? fmtDate(x.DistDate) : ''}</td><td class="nw">${esc((c.PN[x.PartnerID] || {}).PartnerName || '')}</td><td class="n num">${plf(plN(x.Amount))}</td><td class="nw">${esc(x.FromWho || '')}</td><td class="nw">${x.ToPlotID ? plNo(x.ToPlotID) : ''}</td><td class="memo">${esc(x.Notes || '')}</td></tr>`))}
   ${sec('الوحدات الباقية', ['الوحدة', 'السعر المتوقع', 'اتباعت', 'ملاحظات'], plRows('tblUnitsLeft').filter(u => u.PlotID === p.PlotID).map(u => `<tr class="clk" onclick="App.plEdit('tblUnitsLeft','${u.UnitID}')"><td>${esc(u.Unit || '')}</td><td class="n num">${plf((u.ExpectedPrice))}</td><td>${u.Sold === true || u.Sold === 'True' || u.Sold === '1' ? '✓' : ''}</td><td class="memo">${esc(u.Notes || '')}</td></tr>`))}
   ${sec('الإيجارات', ['الوحدة', 'المستأجر', 'من', 'إلى', 'المبلغ', 'ملاحظات'], plRows('tblRents').filter(r => r.PlotID === p.PlotID).map(r => `<tr class="clk" onclick="App.plEdit('tblRents','${r.RentID}')"><td>${esc(r.Unit || '')}</td><td>${esc(r.Tenant || '')}</td><td>${r.FromDate ? fmtDate(r.FromDate) : ''}</td><td>${r.ToDate ? fmtDate(r.ToDate) : ''}</td><td class="n num">${plf((r.Amount))}</td><td class="memo">${esc(r.Notes || '')}</td></tr>`))}
   ${groups.map(g => { const gs = Object.values(c.GS).filter(x => x.gid === g.GroupID); const its = c.items.filter(x => x.g === g.GroupID); return `<div class="noprint plgroup">${sec(`${esc(g.GroupName)} <span class="pill vi">داخلي — مش بيتطبع</span> <a class="lnk" onclick="App.plEdit('tblGroups','${g.GroupID}')">✏️ تعديل</a>`, ['الشخص', 'دفع', 'نسبته من المدفوع', 'نصيبه من الربح', 'بنود داخلية', 'المستحق له'], gs.map(x => `<tr><td class="nw"><b>${esc(x.person)}</b></td><td class="n num">${plf(x.Contrib)}</td><td class="c">${(x.CPct * 100).toFixed(1)}%</td><td class="n num">${plf(x.ProfitPart)}</td><td class="n num">${x.ItemsNet ? plf(x.ItemsNet) : ''}</td><td class="n num"><b>${plf(x.PersonDue)}</b></td></tr>`))}${g.Notes ? `<div class="hint">${esc(g.Notes)}</div>` : ''}${its.length ? `<div class="hint">${[...new Set(its.map(x => x.i))].map(i => `<a class="lnk" onclick="App.plEdit('tblGroupItems','${i.ItemID}')">${esc((c.PN[i.PartnerID] || {}).PartnerName || '')}: ${esc(i.Item)} ${plf((i.Amount))} لـ ${esc(i.Beneficiary)}${i.Notes ? ' (' + esc(i.Notes) + ')' : ''}</a>`).join(' · ')}</div>` : ''}</div>`; }).join('')}
  </div>`;
}
function vPlotPartner() {
  if (!isAdmin()) return '<div class="empty">الشاشة دي للمدير بس.</div>';
  if (!S.pl.tblPlots) return plEmpty();
  if (pjLocked()) return vPjLock();
  const c = PLC(), names = [...new Set(c.PT.map(p => p.PartnerName).concat(Object.values(c.GS).map(x => x.person)))].sort((a, b) => a.localeCompare(b, 'ar'));
  const nm = F('plP', '');
  const bs = Object.values(c.B).filter(b => b.PartnerName === nm).sort((a, b) => plN(a.PlotID) - plN(b.PlotID));
  const gsx = Object.values(c.GS).filter(x => x.person === nm && !bs.some(b => b.GroupID === x.gid));
  const tot = k => r2(bs.reduce((a, b) => a + b[k], 0));
  const am = Object.entries(c.AM).filter(([k, v]) => Math.abs(v) >= 1 && k.split('|').includes(nm));
  return `<div class="bar noprint stpick"><label class="f"><span>الشريك</span><select onchange="App.setF('plP',this.value)"><option value=""></option>${names.map(n => `<option ${n === nm ? 'selected' : ''}>${esc(n)}</option>`).join('')}</select></label><a class="abtn" href="#projects">→ المشاريع</a>${nm ? '<a class="abtn p" onclick="window.print()">🖨️ طباعة / حفظ PDF</a>' : ''}</div>
  ${!nm ? '<div class="empty"><div class="big">📄</div>اختار الشريك علشان يظهر كشف حسابه في كل القطع</div>' : `<div class="rptpage"><div class="rpthead"><img src="${LOGO}"><div><div class="rco">قطع الشراكة</div><h1>كشف حساب: ${esc(nm)}</h1><div class="rsub">في ${bs.length} قطعة${bs.length ? ': ' + bs.map(b => plNo(b.PlotID)).join('، ') : ''}</div><div class="rsub mut">طُبع ${fmtDate(Date.now())}</div></div></div>
   ${bs.length ? `<div class="tw"><table class="t rpt"><thead><tr><th>القطعة</th><th>الأسهم</th><th>دفع</th><th>الباقي من السعر</th><th>الباقي من المصروفات</th><th>الربح</th><th>المستحق</th><th>استلم</th><th>الباقي له</th></tr></thead><tbody>
   ${bs.map(b => { const t = c.T[b.PlotID]; return `<tr class="clk" onclick="location.hash='plot/${b.PlotID}'"><td class="nw"><b>${plNo(b.PlotID)}</b> <span class="mut sm">${esc(c.P[b.PlotID].Location || '')}</span></td><td class="c">${b.Shares}</td><td class="n num">${plf(b.Paid)}</td><td class="nw">${remTxt(b.RemPrice)}</td><td class="nw">${remTxt(b.RemExp)}</td><td class="n num ${b.ProfitShare < 0 ? 'neg' : ''}">${t.SalesTotal || t.RentTotal ? plf(b.ProfitShare) : '<span class="mut sm">لسه</span>'}</td><td class="n num">${plf(b.Due)}</td><td class="n num">${plf0(b.Received)}</td><td class="n num"><b>${plf(b.DueRemain)}</b></td></tr>`; }).join('')}
   <tr class="tot"><td>الإجمالي</td><td></td><td class="n num">${plf(tot('Paid'))}</td><td></td><td></td><td class="n num">${plf(tot('ProfitShare'))}</td><td class="n num">${plf(tot('Due'))}</td><td class="n num">${plf(tot('Received'))}</td><td class="n num">${plf(tot('DueRemain'))}</td></tr></tbody></table></div>` : ''}
   ${bs.map(b => { const L = c.lines.filter(l => l.PartnerID === b.PartnerID), D2 = c.dist.filter(x => x.PartnerID === b.PartnerID); return L.length || D2.length ? `<h3 class="rsec">${plNo(b.PlotID)}: الحركات</h3><div class="tw"><table class="t rpt"><thead><tr><th>التاريخ</th><th>الحركة</th><th>المبلغ</th><th>البيان</th></tr></thead><tbody>${L.map(l => `<tr class="clk" onclick="App.plEdit('tblPayments','${l.y.PayID}')"><td class="nw">${l.y.PayDate ? fmtDate(l.y.PayDate) : ''}</td><td class="nw">${l.recv ? 'استلم من ' + esc((c.PN[l.y.PartnerID] || {}).PartnerName || '') : 'دفع' + (l.PayFor ? ' (' + esc(l.PayFor) + ')' : '') + (l.y.PaidBy ? ' — دفعها ' + esc(l.y.PaidBy) : '')}</td><td class="n num ${l.Amount < 0 ? 'neg' : ''}">${plf(l.Amount)}</td><td class="memo">${esc(l.y.Notes || '')}</td></tr>`).join('')}${D2.map(x => `<tr><td class="nw">${x.DistDate ? fmtDate(x.DistDate) : ''}</td><td class="nw">استلم${x.FromWho ? ' من ' + esc(x.FromWho) : ''}${x.ToPlotID ? ' — اتحولت لـ ' + plNo(x.ToPlotID) : ''}</td><td class="n num">${plf(plN(x.Amount))}</td><td class="memo">${esc(x.Notes || '')}</td></tr>`).join('')}</tbody></table></div>` : ''; }).join('')}
   ${gsx.length ? `<div class="noprint plgroup"><h3 class="rsec">مجموعات بيدفع فيها عن غيره <span class="pill vi">داخلي — مش بيتطبع</span></h3><div class="tw narrow"><table class="t rpt"><thead><tr><th>المجموعة</th><th>دفع</th><th>نصيبه من الربح</th><th>بنود داخلية</th><th>المستحق له</th></tr></thead><tbody>${gsx.map(x => `<tr><td class="nw">${esc(c.G[x.gid].GroupName)} (${plNo(c.G[x.gid].PlotID)})</td><td class="n num">${plf(x.Contrib)}</td><td class="n num">${plf(x.ProfitPart)}</td><td class="n num">${x.ItemsNet ? plf(x.ItemsNet) : ''}</td><td class="n num"><b>${plf(x.PersonDue)}</b></td></tr>`).join('')}</tbody></table></div></div>` : ''}
   ${am.length ? `<h3 class="rsec">الأمانات</h3><div class="tw narrow"><table class="t rpt"><tbody>${am.map(([k, v]) => { const [h, o] = k.split('|'); return `<tr><td>${h === nm ? 'معاه أمانة لـ ' + esc(o) : 'ليه أمانة عند ' + esc(h)}</td><td class="n num"><b>${plf(v)}</b></td></tr>`; }).join('')}</tbody></table></div>` : ''}</div>`}`;
}

async function hardReload() { try { await Promise.all(['./', 'index.html', 'app.js', 'manifest.webmanifest'].map(u => fetch(u, { cache: 'reload' }))); } catch (e) { } location.reload(); }
// ================== المرحلة الخامسة: حساب المكتب (للمدير بس) — خزنة المكتب، الموظفين، المرتبات، دليل التليفون ==================
// منفصل تمامًا عن القيود والحسابات والقطع: مجموعات Firestore خاصة بيه (office_*) ومحدش يشوفها غير المدير.
const OF_IN = ['عمولة', 'إيراد'];
const OF_OUT = ['مصروف', 'مرتب', 'سلفة'];
const OF_PAYS = ['كاش', 'تحويل بنكي', 'انستاباي', 'فودافون كاش', 'شيك'];
const OF_PHCATS = ['عميل', 'مالك', 'شريك', 'مقاول', 'مورد', 'موظف', 'سمسار', 'جهة حكومية', 'أخرى'];
const OF_MONTHS = ['يناير', 'فبراير', 'مارس', 'أبريل', 'مايو', 'يونيو', 'يوليو', 'أغسطس', 'سبتمبر', 'أكتوبر', 'نوفمبر', 'ديسمبر'];
const ofYm = iso => (iso || '').slice(0, 7);
const ofYmName = ym => { if (!ym) return ''; const [y, m] = ym.split('-'); return OF_MONTHS[+m - 1] + ' ' + y; };
const ofDaysIn = ym => { const [y, m] = ym.split('-').map(Number); return new Date(y, m, 0).getDate(); };
const ofAddYm = (ym, k) => { let [y, m] = ym.split('-').map(Number); m += k; while (m > 12) { m -= 12; y++; } while (m < 1) { m += 12; y--; } return y + '-' + String(m).padStart(2, '0'); };
const ofMoney = v => fmt(Math.round(+v || 0));
const ofTxA = () => S.of.tx.filter(x => !isVoid(x));
const ofSafe = x => x.safe !== false; // false = اتدفعت/دخلت برّه خزنة المكتب
const ofSign = x => (x.kind === 'in' ? 1 : -1) * (+x.amount || 0);
const ofEmpName = id => { const e = S.of.emp.find(x => x.id === id); return e ? e.name : ''; };
const ofActiveEmps = () => S.of.emp.filter(e => !isVoid(e)).sort((a, b) => (a.status === 'left') - (b.status === 'left') || (a.hireDate || '').localeCompare(b.hireDate || ''));
const ofCatPill = x => `<span class="pill ${({ 'عمولة': 'gd', 'إيراد': 'em', 'مصروف': 'rd', 'مرتب': 'vi', 'سلفة': 'am' })[x.cat] || ''}">${esc(x.cat)}</span>`;
function OFC() {
  const a = ofTxA(); let bal = 0, tin = 0, tout = 0, outside = 0;
  a.forEach(x => { if (ofSafe(x)) { bal += ofSign(x); if (x.kind === 'in') tin += +x.amount || 0; else tout += +x.amount || 0; } else outside += +x.amount || 0; });
  const ym = ofYm(todayISO()); const m = a.filter(x => ofYm(x.date) === ym);
  return { bal, tin, tout, outside, min: m.filter(x => x.kind === 'in').reduce((s, x) => s + (+x.amount || 0), 0), mout: m.filter(x => x.kind === 'out').reduce((s, x) => s + (+x.amount || 0), 0) };
}
// السلف: الرصيد = اللي اتصرف سلفة − اللي اتخصم في مرتبات اتصرفت
function ofAdvOf(empId) {
  const advs = ofTxA().filter(x => x.cat === 'سلفة' && x.empId === empId).sort((a, b) => (a.date || '').localeCompare(b.date || ''));
  const taken = advs.reduce((s, x) => s + (+x.amount || 0), 0);
  const back = S.of.pay.filter(p => p.empId === empId && p.paid && !isVoid(p)).reduce((s, p) => s + (+p.adv || 0), 0);
  return { advs, taken, back, rem: Math.max(0, taken - back) };
}
function ofAdvSuggest(empId, ym) {
  const A = ofAdvOf(empId); if (A.rem <= 0) return 0;
  const end = ym + '-31'; let per = 0;
  A.advs.forEach(x => { if ((x.date || '') <= end) per += (+x.amount || 0) / Math.max(1, +x.months || 1); });
  return Math.round(Math.min(A.rem, per || A.rem));
}
// حساب المرتب: أجر اليوم = المرتب ÷ 30 (زي شيت الإكسل)
const ofAvatar = (e, cls = '') => e && e.photo ? `<img class="ofav ${cls}" src="${e.photo}" alt="">` : `<span class="ofav ${cls} ini">${esc(((e && e.name) || '?').trim().slice(0, 1))}</span>`;

function ofTabs(cur) {
  const t = [['office', '💰', 'الخزنة'], ['ofemp', '👥', 'الموظفين'], ['ofpay', '🧾', 'المرتبات'], ['ofph', '📇', 'دليل التليفون'], ['ofrpt', '📊', 'كشف شهري']];
  return `<div class="oftabs noprint">${t.map(([k, i, n]) => `<a class="${cur === k ? 'on' : ''}" href="#${k}"><i>${i}</i>${n}</a>`).join('')}
   <label class="ofsearch"><i>🔎</i><input id="ofQ" placeholder="بحث في الخزنة والموظفين والتليفونات…" value="${esc(F('ofQ', ''))}" onkeydown="if(event.key==='Enter'){App.setF('ofQ',this.value);location.hash='ofsearch'}"></label></div>`;
}
function ofEmptyGate() {
  if (!S.ready.of) return '<div class="empty"><div class="big">⏳</div>جاري تحميل حساب المكتب…</div>';
  return '';
}

// ---------- الخزنة ----------
function vOffice() {
  const g = ofEmptyGate(); if (g) return ofTabs('office') + g;
  const c = OFC(); const fk = F('ofK', ''), fm = F('ofM', ''), q = norm(F('ofQ2', ''));
  let list = ofTxA().filter(x => (!fk || (fk === 'in' ? x.kind === 'in' : fk === 'out' ? x.kind === 'out' : x.cat === fk)) && (!fm || ofYm(x.date) === fm) && (!q || norm([x.memo, x.notes, x.person, ofEmpName(x.empId)].join(' ')).includes(q)));
  list = list.sort((a, b) => (b.date || '').localeCompare(a.date || '') || (b.createdAt || 0) - (a.createdAt || 0));
  const months = [...new Set(ofTxA().map(x => ofYm(x.date)).filter(Boolean))].sort().reverse();
  const tin = list.filter(x => x.kind === 'in').reduce((s, x) => s + (+x.amount || 0), 0), tout = list.filter(x => x.kind === 'out').reduce((s, x) => s + (+x.amount || 0), 0);
  const chips = [['', 'الكل'], ['in', 'فلوس داخلة'], ['out', 'فلوس خارجة'], ...OF_IN.map(x => [x, x]), ...OF_OUT.map(x => [x, x])];
  return ofTabs('office') + `
  <div class="ofhero">
   <div class="ofbal"><small>رصيد خزنة المكتب</small><b class="num ${c.bal < 0 ? 'neg' : ''}">${ofMoney(c.bal)}</b><span>جنيه</span></div>
   <div class="ofkpis">
    <div><small>دخل الخزنة (كله)</small><b class="num">${ofMoney(c.tin)}</b></div>
    <div><small>خرج من الخزنة (كله)</small><b class="num">${ofMoney(c.tout)}</b></div>
    <div><small>داخل الشهر ده</small><b class="num">${ofMoney(c.min)}</b></div>
    <div><small>خارج الشهر ده</small><b class="num">${ofMoney(c.mout)}</b></div>
   </div>
   <div class="ofacts"><a class="ofbig in" onclick="App.ofTx('in')"><i>＋</i><span><b>فلوس داخلة</b><small>عمولة أو إيراد</small></span></a><a class="ofbig out" onclick="App.ofTx('out')"><i>−</i><span><b>فلوس خارجة</b><small>مصروف · مرتب · سلفة</small></span></a></div>
  </div>
  <div class="card ofcard">
   <div class="ofbar"><div class="chips">${chips.map(([k, n]) => `<a class="chip ${fk === k ? 'on' : ''}" onclick="App.setF('ofK','${k}')">${n}</a>`).join('')}</div>
    <div class="ofbar2"><select onchange="App.setF('ofM',this.value)"><option value="">كل الشهور</option>${months.map(m => `<option value="${m}" ${m === fm ? 'selected' : ''}>${ofYmName(m)}</option>`).join('')}</select>
    <input placeholder="بحث في البيان…" value="${esc(F('ofQ2', ''))}" onchange="App.setF('ofQ2',this.value)"></div></div>
   <div class="oftot"><span>داخل <b class="num pos">${ofMoney(tin)}</b></span><span>خارج <b class="num neg">${ofMoney(tout)}</b></span><span>${list.length} حركة</span></div>
   ${list.length ? `<div class="tw oftw"><table class="t oft"><thead><tr><th>التاريخ</th><th>النوع</th><th>البيان</th><th>الموظف / المسوّق</th><th>طريقة الدفع</th><th class="n">داخل</th><th class="n">خارج</th><th>ملاحظات</th><th></th></tr></thead><tbody>
    ${list.map(x => `<tr class="${ofSafe(x) ? '' : 'ofout'}"><td class="nw">${x.date ? fmtDate(x.date) : '<span class="pill rd">من غير تاريخ</span>'}</td><td>${ofCatPill(x)}</td><td class="ofmemo">${esc(x.memo)}${ofSafe(x) ? '' : ' <span class="pill">برّه الخزنة</span>'}</td><td class="nw">${esc(x.empId ? ofEmpName(x.empId) : (x.person || ''))}</td><td class="nw">${esc(x.pay || '')}</td><td class="n num pos">${x.kind === 'in' ? ofMoney(x.amount) : ''}</td><td class="n num neg">${x.kind === 'out' ? ofMoney(x.amount) : ''}</td><td class="ofnotes">${esc(x.notes || '')}</td><td class="nw"><a class="btn sm w" onclick="App.ofTx('${x.kind}','${x.id}')">✏️</a></td></tr>`).join('')}
   </tbody></table></div>
   <div class="ofcards">${list.map(x => `<div class="ofc ${x.kind}" onclick="App.ofTx('${x.kind}','${x.id}')"><div class="t1"><span>${ofCatPill(x)} ${x.date ? fmtDate(x.date) : '<span class="pill rd">من غير تاريخ</span>'}</span><b class="num">${x.kind === 'in' ? '+' : '−'}${ofMoney(x.amount)}</b></div><div class="t2">${esc(x.memo)}</div>${x.empId || x.person || x.notes || !ofSafe(x) ? `<div class="t3">${esc(x.empId ? ofEmpName(x.empId) : (x.person || ''))}${x.notes ? ' · ' + esc(x.notes) : ''}${ofSafe(x) ? '' : ' · برّه الخزنة'}</div>` : ''}</div>`).join('')}</div>`
    : '<div class="empty"><div class="big">📭</div>مفيش حركات</div>'}
  </div>`;
}

// ---------- الموظفين ----------
function vOfEmp() {
  const g = ofEmptyGate(); if (g) return ofTabs('ofemp') + g;
  if (S.arg) return vOfEmpOne(S.arg);
  const emps = ofActiveEmps();
  return ofTabs('ofemp') + `<div class="ofhead"><h2>الموظفين <span class="mut">(${emps.filter(e => e.status !== 'left').length} على رأس العمل)</span></h2><a class="btn p" onclick="App.ofEmp()">＋ موظف جديد</a></div>
  ${emps.length ? `<div class="ofemps">${emps.map(e => { const A = ofAdvOf(e.id); return `<a class="ofemp ${e.status === 'left' ? 'left' : ''}" href="#ofemp/${e.id}">${ofAvatar(e)}<div><b>${esc(e.name)}</b><small>${esc(e.job || '')}${e.status === 'left' ? ' · ساب الشغل' : ''}</small><div class="ofmeta"><span>المرتب <b class="num">${ofMoney(e.salary)}</b></span><span>من ${fmtDate(e.hireDate)}</span>${A.rem ? `<span class="pill am">سلفة ${ofMoney(A.rem)}</span>` : ''}</div></div></a>`; }).join('')}</div>`
    : '<div class="card"><div class="empty"><div class="big">👥</div>لسه مفيش موظفين. دوس «موظف جديد».</div></div>'}`;
}

// ---------- المرتبات ----------

// ---------- دليل التليفون ----------

// ---------- كشف شهري ----------
function vOfRpt() {
  const g = ofEmptyGate(); if (g) return ofTabs('ofrpt') + g;
  const a = ofTxA(); const months = [...new Set(a.map(x => ofYm(x.date)).filter(Boolean))].sort();
  let run = 0; const rows = months.map(m => { const L = a.filter(x => ofYm(x.date) === m && ofSafe(x)); const r = { m }; [...OF_IN, ...OF_OUT].forEach(c => r[c] = L.filter(x => x.cat === c).reduce((s, x) => s + (+x.amount || 0), 0)); r.in = OF_IN.reduce((s, c) => s + r[c], 0); r.out = OF_OUT.reduce((s, c) => s + r[c], 0); r.net = r.in - r.out; run += r.net; r.bal = run; return r; });
  const nod = a.filter(x => !x.date && ofSafe(x)); const nodNet = nod.reduce((s, x) => s + ofSign(x), 0);
  const T = k => rows.reduce((s, r) => s + r[k], 0);
  return ofTabs('ofrpt') + `<div class="ofhead"><h2>كشف خزنة المكتب شهر بشهر</h2><a class="btn w noprint" onclick="window.print()">🖨️ طباعة / حفظ PDF</a></div>
  <div class="card"><div class="tw"><table class="t"><thead><tr><th>الشهر</th><th class="n">عمولات</th><th class="n">إيرادات</th><th class="n">مصروفات</th><th class="n">مرتبات</th><th class="n">سلف</th><th class="n">صافي الشهر</th><th class="n">رصيد الخزنة آخر الشهر</th></tr></thead><tbody>
  ${rows.map(r => `<tr><td class="nw"><b>${ofYmName(r.m)}</b></td><td class="n num">${nf0(r['عمولة'])}</td><td class="n num">${nf0(r['إيراد'])}</td><td class="n num">${nf0(r['مصروف'])}</td><td class="n num">${nf0(r['مرتب'])}</td><td class="n num">${nf0(r['سلفة'])}</td><td class="n num ${r.net < 0 ? 'neg' : 'pos'}">${ofMoney(r.net)}</td><td class="n num"><b>${ofMoney(r.bal)}</b></td></tr>`).join('')}
  ${nod.length ? `<tr><td class="nw"><span class="pill rd">من غير تاريخ (${nod.length})</span></td><td colspan="5"></td><td class="n num">${ofMoney(nodNet)}</td><td class="n num"><b>${ofMoney(run + nodNet)}</b></td></tr>` : ''}
  <tr class="tot"><td>الإجمالي</td><td class="n num">${ofMoney(T('عمولة'))}</td><td class="n num">${ofMoney(T('إيراد'))}</td><td class="n num">${ofMoney(T('مصروف'))}</td><td class="n num">${ofMoney(T('مرتب'))}</td><td class="n num">${ofMoney(T('سلفة'))}</td><td class="n num">${ofMoney(T('net') + nodNet)}</td><td class="n num"><b>${ofMoney(OFC().bal)}</b></td></tr>
  </tbody></table></div><p class="mut sm" style="margin:10px 2px 0">الكشف ده للحركات اللي دخلت أو خرجت من خزنة المكتب بس. الحركات المعلّمة «برّه الخزنة» ظاهرة في شاشة الخزنة ومش داخلة في الرصيد.</p></div>`;
}

// ---------- بحث شامل ----------

// ضغط الصور قبل الحفظ (صورة الموظف صغيرة، والمستند أوضح)
function ofImg(file, max, q) {
  return new Promise((res, rej) => {
    if (!file) return rej(new Error('no file'));
    const fr = new FileReader(); fr.onerror = rej;
    fr.onload = () => { const im = new Image(); im.onerror = () => rej(new Error('الصورة دي مش مدعومة')); im.onload = () => { const k = Math.min(1, max / Math.max(im.width, im.height)); const c = document.createElement('canvas'); c.width = Math.round(im.width * k); c.height = Math.round(im.height * k); const x = c.getContext('2d'); x.fillStyle = '#fff'; x.fillRect(0, 0, c.width, c.height); x.drawImage(im, 0, 0, c.width, c.height); let d = c.toDataURL('image/jpeg', q); let qq = q; while (d.length > 900000 && qq > 0.3) { qq -= 0.1; d = c.toDataURL('image/jpeg', qq); } res(d); }; im.src = fr.result; };
    fr.readAsDataURL(file);
  });
}

// ---- حساب المرتب: أجر اليوم = المرتب ÷ 30 · الجمعة إجازة · أول/آخر شهر بيتحسب على أيام الشغل ----
const ofIsFri = iso => new Date(iso + 'T12:00:00').getDay() === 5;
const ofDayISO = (ym, d) => ym + '-' + String(d).padStart(2, '0');
function ofRange(emp, ym) {
  const n = ofDaysIn(ym), first = ym + '-01', last = ofDayISO(ym, n);
  const from = emp.hireDate && emp.hireDate > first ? emp.hireDate : first;
  const to = emp.leftDate && emp.leftDate < last ? emp.leftDate : last;
  const days = to >= from ? (Math.round((new Date(to + 'T12:00:00') - new Date(from + 'T12:00:00')) / 864e5) + 1) : 0;
  return { from, to, days, full: from === first && to === last, n };
}
const ofShortDates = list => list.map(d => +d.slice(8)).join('، ');
function ofPayRow(emp, ym) {
  const p = S.of.pay.find(x => x.id === ym + '_' + emp.id && !isVoid(x)) || {};
  const R = ofRange(emp, ym);
  const salary = p.salary != null ? +p.salary : (+emp.salary || 0);
  const daysMap = p.days || {};
  const inR = d => d >= R.from && d <= R.to && !ofIsFri(d);
  const absDates = Object.keys(daysMap).filter(d => daysMap[d] === 'a' && inR(d)).sort();
  const vacDates = Object.keys(daysMap).filter(d => daysMap[d] === 'v' && inR(d)).sort();
  const absent = p.days ? absDates.length : (+p.absent || 0);
  const add = +p.add || 0, ded = +p.ded || 0;
  const adv = p.adv != null ? +p.adv : ofAdvSuggest(emp.id, ym);
  const daily = salary / 30;
  const base = R.full ? salary : Math.round(Math.min(salary, R.days * daily));
  const absAmt = Math.round(absent * daily);
  const net = Math.round(base + add - absAmt - ded - adv);
  return { p, emp, ym, salary, base, R, absent, absDates, vacDates, add, ded, adv, daily, absAmt, net, paid: !!p.paid, addNote: p.addNote || '', dedNote: p.dedNote || '' };
}
const ofEmpsForMonth = ym => ofActiveEmps().filter(e => (!e.hireDate || e.hireDate <= ym + '-31') && (e.leftDate ? e.leftDate >= ym + '-01' : e.status !== 'left'));
const ofAbsTxt = (n, dates, ym) => n ? `${n} يوم${dates && dates.length ? ` <small class="mut">(${ofShortDates(dates)} ${OF_MONTHS[+ym.slice(5) - 1]})</small>` : ''}` : '';

function vOfEmpOne(id) {
  const e = S.of.emp.find(x => x.id === id); if (!e) return ofTabs('ofemp') + '<div class="empty">الموظف ده مش موجود</div>';
  const A = ofAdvOf(id); const docs = S.of.docs.filter(d => d.empId === id && !isVoid(d));
  const pays = S.of.pay.filter(p => p.empId === id && p.paid && !isVoid(p)).sort((a, b) => b.ym.localeCompare(a.ym));
  const left = !!e.leftDate || e.status === 'left';
  return ofTabs('ofemp') + `<div class="ofprof">
  <div class="card ofpcard">${ofAvatar(e, 'xl')}<h2>${esc(e.name)}</h2><div class="mut">${esc(e.job || '')}</div>${left ? '<span class="pill rd">انتهى عمله ' + fmtDate(e.leftDate) + '</span>' : '<span class="pill em">على رأس العمل</span>'}
   <div class="ofpbtns"><a class="btn p" onclick="App.ofEmp('${id}')">✏️ تعديل البيانات</a>${left ? '' : `<a class="btn g" onclick="App.ofAdv('${id}')">💵 سلفة</a><a class="btn w" onclick="App.ofAtt('${id}','${ofYm(todayISO())}')">📅 الحضور</a>`}${e.phone ? `<a class="btn w" href="tel:${esc(e.phone.split(/[\s,/]+/)[0])}">📞 اتصال</a>` : ''}</div></div>
  <div class="card"><h2><span class="dot"></span>البيانات</h2><div class="kv ofkv">
   <span>تاريخ التعيين</span><b>${fmtDate(e.hireDate)}</b><span>تاريخ انتهاء العمل</span><b>${e.leftDate ? fmtDate(e.leftDate) : '—'}</b><span>المرتب الشهري</span><b class="num">${ofMoney(e.salary)} جنيه</b><span>أجر اليوم</span><b class="num">${fmt(r2((+e.salary || 0) / 30))}</b>
   <span>الرقم القومي</span><b class="ltr">${esc(e.nid || '')}</b><span>التليفون</span><b class="ltr">${esc(e.phone || '')}</b><span>العنوان</span><b>${esc(e.address || '')}</b><span>المؤهل</span><b>${esc(e.qual || '')}</b><span>تاريخ الميلاد</span><b>${fmtDate(e.birth)}</b><span>ملاحظات</span><b>${esc(e.notes || '')}</b></div></div>
  <div class="card"><h2><span class="dot" style="background:var(--gold)"></span>المستندات</h2>
   <div class="ofdocs">${docs.map(d => `<div class="ofdoc"><img src="${d.img}" onclick="App.ofDocView('${d.id}')"><span>${esc(d.title || '')}</span></div>`).join('')}
   <label class="ofdoc add"><input type="file" accept="image/*" hidden onchange="App.ofDocAdd('${id}',this.files[0])"><i>＋</i><span>ضيف صورة مستند</span></label></div></div>
  <div class="card"><h2><span class="dot" style="background:var(--c3)"></span>السلف</h2>
   <div class="oftot"><span>اتصرف <b class="num">${ofMoney(A.taken)}</b></span><span>اتخصم <b class="num">${ofMoney(A.back)}</b></span><span>الباقي عليه <b class="num neg">${ofMoney(A.rem)}</b></span></div>
   ${A.advs.length ? `<div class="tw"><table class="t"><thead><tr><th>التاريخ</th><th class="n">المبلغ</th><th>تتخصم على</th><th>ملاحظات</th></tr></thead><tbody>${A.advs.map(x => `<tr><td class="nw">${fmtDate(x.date)}</td><td class="n num">${ofMoney(x.amount)}</td><td class="nw">${+x.months > 1 ? x.months + ' شهور' : 'أول مرتب'}</td><td>${esc(x.notes || '')}</td></tr>`).join('')}</tbody></table></div>` : '<div class="mut">مفيش سلف</div>'}</div>
  <div class="card"><h2><span class="dot" style="background:var(--c5)"></span>المرتبات اللي اتصرفت</h2>
   ${pays.length ? `<div class="tw"><table class="t"><thead><tr><th>الشهر</th><th class="n">المرتب</th><th>الغياب</th><th class="n">خصم الغياب</th><th class="n">خصومات</th><th class="n">سلفة</th><th class="n">إضافات</th><th class="n">الصافي</th></tr></thead><tbody>${pays.map(p => `<tr><td class="nw">${ofYmName(p.ym)}</td><td class="n num">${ofMoney(p.base != null ? p.base : p.salary)}${p.workDays && p.base != null && p.base !== p.salary ? ` <small class="mut">(${p.workDays} يوم)</small>` : ''}</td><td class="nw">${ofAbsTxt(p.absent, p.absDates, p.ym) || '—'}</td><td class="n num">${nf0(p.absAmt)}</td><td class="n num">${nf0(p.ded)}</td><td class="n num">${nf0(p.adv)}</td><td class="n num">${nf0(p.add)}</td><td class="n num"><b>${ofMoney(p.net)}</b></td></tr>`).join('')}</tbody></table></div>` : '<div class="mut">لسه مفيش مرتبات اتصرفت من البرنامج</div>'}</div>
  </div>`;
}

function vOfPay() {
  const g = ofEmptyGate(); if (g) return ofTabs('ofpay') + g;
  const ym = F('ofPayYm', ofYm(todayISO())); const emps = ofEmpsForMonth(ym); const rows = emps.map(e => ofPayRow(e, ym));
  const tot = k => rows.reduce((s, r) => s + (+r[k] || 0), 0);
  return ofTabs('ofpay') + `<div class="ofhead"><h2>مرتبات ${ofYmName(ym)} <span class="mut">(${ofDaysIn(ym)} يوم — أجر اليوم = المرتب ÷ 30 — الجمعة إجازة)</span></h2>
   <div class="row"><a class="btn w sm" onclick="App.setF('ofPayYm','${ofAddYm(ym, -1)}')">→ الشهر اللي فات</a><input type="month" value="${ym}" onchange="App.setF('ofPayYm',this.value)" style="width:auto"><a class="btn w sm" onclick="App.setF('ofPayYm','${ofAddYm(ym, 1)}')">الشهر الجاي ←</a><a class="btn w sm noprint" onclick="window.print()">🖨️ طباعة</a></div></div>
  ${rows.length ? `<div class="card"><div class="tw"><table class="t ofpay"><thead><tr><th>الموظف</th><th class="n">المرتب</th><th>أيام الغياب</th><th class="n">خصم الغياب</th><th class="n">خصومات</th><th class="n">قسط السلفة</th><th class="n">إضافات / عمولة</th><th class="n">الصافي</th><th class="noprint"></th></tr></thead><tbody>
   ${rows.map(r => `<tr><td class="nw"><div class="ofwho">${ofAvatar(r.emp, 'sm')}<div><b>${esc(r.emp.name)}</b>${r.R.full ? '' : `<small class="mut" style="display:block">اشتغل ${r.R.days} يوم: من ${+r.R.from.slice(8)} لـ ${+r.R.to.slice(8)}</small>`}</div></div></td><td class="n num">${ofMoney(r.base)}</td><td class="ofabs">${ofAbsTxt(r.absent, r.absDates, ym) || '<span class="mut">—</span>'}${r.vacDates.length ? `<small class="mut" style="display:block">إجازة: ${ofShortDates(r.vacDates)}</small>` : ''}</td><td class="n num neg">${nf0(r.absAmt)}</td><td class="n num neg" title="${esc(r.dedNote)}">${nf0(r.ded)}${r.dedNote ? `<small class="mut" style="display:block">${esc(r.dedNote)}</small>` : ''}</td><td class="n num neg">${nf0(r.adv)}</td><td class="n num pos" title="${esc(r.addNote)}">${nf0(r.add)}${r.addNote ? `<small class="mut" style="display:block">${esc(r.addNote)}</small>` : ''}</td><td class="n num"><b>${ofMoney(r.net)}</b></td><td class="nw noprint">${r.paid ? `<span class="pill em">✓ اتصرف</span> <a class="btn sm w" onclick="App.ofAtt('${r.emp.id}','${ym}')">📅</a>` : `<a class="btn sm w" onclick="App.ofAtt('${r.emp.id}','${ym}')">📅 الحضور</a> <a class="btn sm w" onclick="App.ofPayEdit('${r.emp.id}','${ym}')">✏️ تعديل</a> <a class="btn sm p" onclick="App.ofPayDo('${r.emp.id}','${ym}')">💵 صرف</a>`}</td></tr>`).join('')}
   <tr class="tot"><td>الإجمالي</td><td class="n num">${ofMoney(tot('base'))}</td><td>${tot('absent') ? tot('absent') + ' يوم' : ''}</td><td class="n num">${nf0(tot('absAmt'))}</td><td class="n num">${nf0(tot('ded'))}</td><td class="n num">${nf0(tot('adv'))}</td><td class="n num">${nf0(tot('add'))}</td><td class="n num"><b>${ofMoney(tot('net'))}</b></td><td class="noprint"></td></tr>
  </tbody></table></div><p class="mut sm noprint" style="margin:10px 2px 0">«📅 الحضور» بيفتح تقويم الشهر: دوس على اليوم يبقى <b>غياب</b> (بيتخصم)، ودوسة تانية <b>إجازة</b> (مش بتتخصم)، والتالتة بترجّعه عادي. «صرف» بيطلّع الصافي من خزنة المكتب.</p></div>`
    : '<div class="card"><div class="empty"><div class="big">🧾</div>مفيش موظفين في الشهر ده</div></div>'}`;
}

// ---------- دليل التليفون: كارت لكل شخص، فيه كل أرقامه وحساباته البنكية ----------
const OF_PHLABELS = ['موبايل', 'واتساب', 'أرضي', 'الشغل', 'رقم تاني'];
const ofPhones = p => (p.phones && p.phones.length) ? p.phones : [p.phone, p.phone2].filter(Boolean).map(n => ({ n, l: '' }));
const ofDigits = s => String(s || '').replace(/[٠-٩]/g, d => '٠١٢٣٤٥٦٧٨٩'.indexOf(d)).replace(/\D/g, '');
const ofWa = n => { let d = ofDigits(n); if (d.startsWith('0')) d = '2' + d; return d; };
const ofNameKey = s => norm(String(s || '').replace(/\s*\d+\s*$/, '')).replace(/\s+/g, '');
function vOfPh() {
  const g = ofEmptyGate(); if (g) return ofTabs('ofph') + g;
  const q = norm(F('ofPhQ', '')), qd = ofDigits(F('ofPhQ', '')), fc = F('ofPhC', '');
  const all = S.of.ph.filter(p => !isVoid(p));
  const list = all.filter(p => (!fc || p.cat === fc) && (!q || norm([p.name, p.title, p.address, p.notes, p.cat, ...(p.banks || []).map(b => b.bank + ' ' + (b.holder || ''))].join(' ')).includes(q) || (qd.length >= 3 && ofPhones(p).some(x => ofDigits(x.n).includes(qd))))).sort((a, b) => (a.name || '').localeCompare(b.name || '', 'ar'));
  S.phOpen = S.phOpen || {};
  return ofTabs('ofph') + `<div class="ofhead"><h2>دليل التليفون <span class="mut">(${all.length} شخص)</span></h2><div class="row"><a class="btn w" onclick="App.ofPhImport()">📥 استيراد من إكسل</a><a class="btn p" onclick="App.ofPh()">＋ شخص جديد</a></div></div>
  <div class="card"><div class="ofbar"><input class="grow" placeholder="ابحث بالاسم أو الرقم أو الصفة أو البنك…" value="${esc(F('ofPhQ', ''))}" oninput="App.setF('ofPhQ',this.value,1)"><div class="chips"><a class="chip ${!fc ? 'on' : ''}" onclick="App.setF('ofPhC','')">الكل</a>${OF_PHCATS.map(c => `<a class="chip ${fc === c ? 'on' : ''}" onclick="App.setF('ofPhC','${c}')">${c}</a>`).join('')}</div></div>
  ${list.length ? `<div class="ofphl">${list.map(p => { const ph = ofPhones(p), bk = p.banks || [], open = !!S.phOpen[p.id], first = ph[0]; return `<div class="ofpc ${open ? 'open' : ''}">
    <div class="ofpch" onclick="App.ofPhToggle('${p.id}')"><span class="ofav ini">${esc((p.name || '?').trim().slice(0, 1))}</span><div class="info"><b>${esc(p.name)}</b><small>${[p.title, p.address].filter(Boolean).map(esc).join(' · ')}${p.cat ? ` <span class="pill">${esc(p.cat)}</span>` : ''}</small><small class="ltr ofnum">${first ? esc(first.n) : ''}${ph.length > 1 ? ` <span class="pill">+${ph.length - 1} رقم</span>` : ''}${bk.length ? ` <span class="pill gd">🏦 ${bk.length}</span>` : ''}</small></div>
     <div class="acts" onclick="event.stopPropagation()">${first ? `<a class="ic call" href="tel:${esc(ofDigits(first.n) || first.n)}" title="اتصال">📞</a><a class="ic wa" href="https://wa.me/${ofWa(first.n)}" target="_blank" rel="noopener" title="واتساب">💬</a>` : ''}</div><i class="car">${open ? '▴' : '▾'}</i></div>
    ${open ? `<div class="ofpcb">
     ${ph.map(x => `<div class="ofpr"><span>📱 <b class="ltr">${esc(x.n)}</b>${x.l ? ` <small class="mut">${esc(x.l)}</small>` : ''}</span><span class="acts"><a class="ic call" href="tel:${esc(ofDigits(x.n) || x.n)}">📞</a><a class="ic wa" href="https://wa.me/${ofWa(x.n)}" target="_blank" rel="noopener">💬</a><a class="ic" onclick="App.ofCopy('${esc(x.n)}')">📋</a></span></div>`).join('') || '<div class="mut">مفيش أرقام</div>'}
     ${bk.map(b => `<div class="ofpr bank"><span>🏦 <b>${esc(b.bank || '')}</b>${b.branch ? ` · فرع ${esc(b.branch)}` : ''}${b.holder ? `<small class="mut" style="display:block">باسم: ${esc(b.holder)}</small>` : ''}${b.acct ? `<small style="display:block">رقم الحساب: <b class="ltr">${esc(b.acct)}</b> <a class="cp" onclick="App.ofCopy('${esc(b.acct)}')">📋</a></small>` : ''}${b.iban ? `<small style="display:block">IBAN: <b class="ltr">${esc(b.iban)}</b> <a class="cp" onclick="App.ofCopy('${esc(b.iban)}')">📋</a></small>` : ''}</span></div>`).join('')}
     ${p.notes ? `<div class="ofpr"><span class="mut">📝 ${esc(p.notes)}</span></div>` : ''}
     <div class="row" style="justify-content:flex-end;margin-top:6px"><a class="btn sm w" onclick="App.ofPh('${p.id}')">✏️ تعديل</a></div></div>` : ''}</div>`; }).join('')}</div>` : '<div class="empty"><div class="big">📇</div>مفيش أرقام</div>'}</div>`;
}

function vOfSearch() {
  const g = ofEmptyGate(); if (g) return ofTabs('') + g;
  const q = norm(F('ofQ', '')), qd = ofDigits(F('ofQ', '')); if (!q) return ofTabs('') + '<div class="card"><div class="empty">اكتب كلمة في خانة البحث ودوس Enter</div></div>';
  const tx = ofTxA().filter(x => norm([x.memo, x.notes, x.person, ofEmpName(x.empId), x.cat, String(x.amount)].join(' ')).includes(q)).sort((a, b) => (b.date || '').localeCompare(a.date || ''));
  const em = ofActiveEmps().filter(e => norm([e.name, e.job, e.phone, e.nid, e.address].join(' ')).includes(q));
  const ph = S.of.ph.filter(p => !isVoid(p) && (norm([p.name, p.title, p.address, p.notes, p.cat].join(' ')).includes(q) || (qd.length >= 3 && ofPhones(p).some(x => ofDigits(x.n).includes(qd)))));
  return ofTabs('') + `<div class="ofhead"><h2>نتايج البحث عن «${esc(F('ofQ', ''))}»</h2></div>
  ${em.length ? `<div class="card"><h2><span class="dot"></span>موظفين (${em.length})</h2><div class="ofemps">${em.map(e => `<a class="ofemp" href="#ofemp/${e.id}">${ofAvatar(e)}<div><b>${esc(e.name)}</b><small>${esc(e.job || '')}</small></div></a>`).join('')}</div></div>` : ''}
  ${ph.length ? `<div class="card"><h2><span class="dot" style="background:var(--c4)"></span>دليل التليفون (${ph.length})</h2><div class="ofphs">${ph.map(p => { const f = ofPhones(p)[0]; return `<div class="ofph"><span class="ofav ini">${esc((p.name || '?').slice(0, 1))}</span><div class="info" onclick="S.phOpen=S.phOpen||{};S.phOpen['${p.id}']=1;location.hash='ofph'"><b>${esc(p.name)}</b><small class="ltr">${f ? esc(f.n) : ''}</small></div><div class="acts">${f ? `<a class="ic call" href="tel:${esc(ofDigits(f.n))}">📞</a>` : ''}</div></div>`; }).join('')}</div></div>` : ''}
  <div class="card"><h2><span class="dot" style="background:var(--gold)"></span>حركات الخزنة (${tx.length})</h2>${tx.length ? `<div class="tw"><table class="t oft"><thead><tr><th>التاريخ</th><th>النوع</th><th>البيان</th><th class="n">المبلغ</th><th>ملاحظات</th></tr></thead><tbody>${tx.map(x => `<tr class="clk" onclick="App.ofTx('${x.kind}','${x.id}')"><td class="nw">${fmtDate(x.date)}</td><td>${ofCatPill(x)}</td><td class="ofmemo">${esc(x.memo)}</td><td class="n num ${x.kind === 'in' ? 'pos' : 'neg'}">${x.kind === 'in' ? '+' : '−'}${ofMoney(x.amount)}</td><td class="ofnotes">${esc(x.notes || '')}</td></tr>`).join('')}</tbody></table></div>` : '<div class="mut">مفيش</div>'}</div>`;
}

// ---- تثبيت البرنامج ----
const isStandalone = () => (window.matchMedia && matchMedia('(display-mode: standalone)').matches) || navigator.standalone === true;
window.addEventListener('beforeinstallprompt', e => { e.preventDefault(); window._installEvt = e; });
window.addEventListener('appinstalled', () => { window._installEvt = null; try { toast('✅ البرنامج اتثبت — هتلاقي أيقونة «موازن» على سطح المكتب', 'ok', 6000); } catch (e) { } });

// ================== المرحلة السابعة: إدخال قطع الشراكة من الويب (منفصل تمامًا عن الحسابات) ==================
// كل جدول من جداول برنامج «قطع الشراكة» محفوظ كمستند واحد في plotsdb فيه rows. التعديل بيتم في معاملة (transaction)،
// ومفيش مسح نهائي: السطر الملغي بياخد _void ومش بيدخل في الحسابات.
const PL_STATUS = ['شغالة', 'بتتباع', 'اتباعت بالكامل'];
const PL_PAYTYPES = ['دفعة', 'تكملة', 'تسوية', 'رد'];
const PLF = {
  tblPlots: { id: 'PlotID', t: 'بيانات القطعة', i: '🏗️', f: [['PlotNo', 'رقم القطعة', 'text', 1], ['Location', 'المكان', 'text'], ['TotalShares', 'عدد الأسهم', 'num', 1], ['PurchasePrice', 'سعر الشراء', 'num', 1], ['Commission', 'عمولة موازن', 'num'], ['MgmtPct', 'نسبة الإدارة %', 'num'], ['PlotStatus', 'الحالة', 'sel', 1, PL_STATUS], ['Notes', 'ملاحظات', 'area']] },
  tblPartners: { id: 'PartnerID', t: 'شريك', i: '👤', f: [['PartnerName', 'اسم الشريك', 'name', 1], ['Shares', 'عدد الأسهم', 'num', 1], ['GroupID', 'المجموعة (لو داخل في مجموعة)', 'group']] },
  tblPayments: { id: 'PayID', t: 'دفعة شريك', i: '💵', f: [['PartnerID', 'الشريك', 'partner', 1], ['PayDate', 'التاريخ', 'date'], ['Amount', 'المبلغ', 'num', 1], ['PayType', 'النوع', 'sel', 1, PL_PAYTYPES], ['PayFor', 'الدفعة دي لـ', 'sel', 0, ['', 'سعر القطعة', 'مصروفات'], 'فاضي = بتتوزع لوحدها على السعر وبعدين المصروفات'], ['PaidTo', 'اتدفعت لشريك (لو اللي استلمها شريك)', 'partnerName'], ['PaidBy', 'دفعها (لو حد دفع عن غيره في مجموعة)', 'name'], ['Notes', 'ملاحظات', 'area']] },
  tblExpenses: { id: 'ExpID', t: 'مصروف على القطعة', i: '🧾', f: [['ExpDate', 'التاريخ', 'date'], ['Item', 'البند', 'text', 1], ['Amount', 'المبلغ', 'num', 1], ['_split', 'المصروف ده على مين؟', 'split'], ['Notes', 'ملاحظات', 'area']] },
  tblSales: { id: 'SaleID', t: 'بيع وحدة', i: '🏷️', f: [['SaleDate', 'التاريخ', 'date'], ['Unit', 'الوحدة', 'text', 1], ['Buyer', 'المشتري', 'text'], ['SalePrice', 'سعر البيع', 'num', 1], ['Collected', 'المحصّل لحد دلوقتي', 'num'], ['Notes', 'ملاحظات', 'area']] },
  tblDist: { id: 'DistID', t: 'توزيع / استلام شريك', i: '📤', f: [['PartnerID', 'الشريك اللي استلم', 'partner', 1], ['DistDate', 'التاريخ', 'date'], ['Amount', 'المبلغ', 'num', 1], ['FromWho', 'استلمها من', 'name'], ['ToPlotID', 'اتحولت دخول في قطعة تانية؟', 'plot'], ['_toPartner', 'اسمه في القطعة التانية', 'toPartner'], ['Notes', 'ملاحظات', 'area']] },
  tblUnitsLeft: { id: 'UnitID', t: 'وحدة لسه ما اتباعتش', i: '🏠', f: [['Unit', 'الوحدة', 'text', 1], ['ExpectedPrice', 'السعر المتوقع', 'num'], ['Sold', 'اتباعت', 'bool'], ['Notes', 'ملاحظات', 'area']] },
  tblRents: { id: 'RentID', t: 'إيجار', i: '🔑', f: [['Unit', 'الوحدة', 'text', 1], ['Tenant', 'المستأجر', 'text'], ['FromDate', 'من', 'date'], ['ToDate', 'إلى', 'date'], ['Amount', 'المبلغ', 'num', 1], ['Notes', 'ملاحظات', 'area']] },
  tblGroups: { id: 'GroupID', t: 'مجموعة', i: '👥', f: [['GroupName', 'اسم المجموعة', 'text', 1], ['Leader', 'المسؤول عن المجموعة', 'name', 1], ['Notes', 'ملاحظات', 'area']] },
  tblGroupItems: { id: 'ItemID', t: 'بند داخلي في مجموعة', i: '📎', f: [['GroupID', 'المجموعة', 'group', 1], ['PartnerID', 'على الشريك', 'partner', 1], ['Item', 'البند', 'text', 1], ['Amount', 'المبلغ', 'num', 1], ['Beneficiary', 'لصالح', 'name', 1], ['Notes', 'ملاحظات', 'area']] },
  tblAmanat: { id: 'AmID', t: 'أمانة', i: '🤝', f: [['AmDate', 'التاريخ', 'date'], ['Holder', 'الأمانة مع', 'name', 1], ['Owner', 'بتاعة', 'name', 1], ['Amount', 'المبلغ', 'num', 1], ['PlotID', 'القطعة', 'plot'], ['Notes', 'ملاحظات', 'area']] }
};
const plAll = t => (S.pl[t] && S.pl[t].rows) || []; // كل السطور ومنها الملغي
const plWebEdited = () => PL_TABLES.some(t => S.pl[t] && S.pl[t].webAt);
const plNames = () => { const c = PLC(); return [...new Set([...c.PT.map(p => p.PartnerName), ...plRows('tblGroups').map(g => g.Leader), ...plRows('tblAmanat').flatMap(a => [a.Holder, a.Owner]), ...plRows('tblPayments').map(y => y.PaidBy), ...plRows('tblDist').map(x => x.FromWho)].filter(Boolean))].sort((a, b) => a.localeCompare(b, 'ar')); };
const plNextId = (t, k) => String(Math.max(0, ...plAll(t).map(r => +r[k] || 0)) + 1);
const plPlotOpts = (sel, blank) => (blank ? '<option value="">—</option>' : '') + Object.values(PLC().P).sort((a, b) => plN(a.PlotID) - plN(b.PlotID)).map(p => `<option value="${p.PlotID}" ${p.PlotID === sel ? 'selected' : ''}>ق${esc(p.PlotNo)} — ${esc(p.Location || '')}</option>`).join('');

function plActionBar(pid) {
  const b = (t, n) => `<a class="plact" onclick="App.plEdit('${t}',null,{PlotID:'${pid}'})"><i>${PLF[t].i}</i>${n}</a>`;
  return `<div class="plbar noprint"><a class="plact main" onclick="App.plEdit('tblPlots','${pid}')"><i>✏️</i>بيانات القطعة</a>${b('tblPayments', '＋ دفعة شريك')}${b('tblExpenses', '＋ مصروف')}${b('tblSales', '＋ بيع وحدة')}${b('tblDist', '＋ توزيع / استلام')}${b('tblPartners', '＋ شريك')}${b('tblUnitsLeft', '＋ وحدة باقية')}${b('tblRents', '＋ إيجار')}${b('tblGroups', '＋ مجموعة')}${plRows('tblGroups').some(g => g.PlotID === pid) ? b('tblGroupItems', '＋ بند مجموعة') : ''}</div>
   <div class="hint noprint">دوس على أي سطر في الجداول اللي تحت علشان تعدّله أو تلغيه. قطع الشراكة منفصلة تمامًا عن الحسابات: مفيش رقم منها بيدخل في القيود أو المحفظة.</div>`;
}


// ================== المرحلة الثامنة: «المشاريع» — واجهة قطع الشراكة الجديدة (للمدير بس، ومقفولة برقم سري) ==================
const PJ_TABS = [['over', 'نظرة عامة'], ['partners', 'الشركاء'], ['pays', 'المدفوعات'], ['exps', 'المصروفات'], ['sales', 'المبيعات'], ['dist', 'التوزيعات'], ['units', 'الوحدات والإيجار'], ['groups', 'المجموعات']];
const PJ_STATUS_CLS = s => s === 'اتباعت بالكامل' ? 'done' : s === 'بتتباع' ? 'sell' : 'act';
const pjN = v => `<span class="ltrn">${v}</span>`;
const pjM = v => pjN(plf(v));
const pjShort = v => pjN(plf(Math.round(+v || 0)));
const pjProfitLbl = (p, t) => !(t.SalesTotal || t.RentTotal) ? 'الربح المتوقع' : p.PlotStatus === 'اتباعت بالكامل' ? 'الربح' : 'الربح لحد دلوقتي';
const pjIni = n => esc(String(n || '?').trim().replace(/^(ال|م\/|د\/)/, '').slice(0, 1));
// ---- القفل: رقم سري للمشاريع ----
const PJ_IDLE = 15 * 60000;
const pjLockDoc = () => S.pl.zLock || null;
function pjLocked() { const d = pjLockDoc(); if (!d || !d.hash) return false; let t = 0; try { t = +sessionStorage.getItem('pjUnlock') || 0; } catch (e) { } if (Date.now() - t > PJ_IDLE) return true; try { sessionStorage.setItem('pjUnlock', Date.now()); } catch (e) { } return false; }
async function pjHash(pin, salt) { const b = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(salt + '|' + pin)); return [...new Uint8Array(b)].map(x => x.toString(16).padStart(2, '0')).join(''); }
function vPjLock() {
  return `<div class="pjlock"><div class="pjlock-card"><div class="pjlock-ic">🔒</div><h2>المشاريع محمية</h2><p>اكتب الرقم السري علشان تفتح المشاريع وقطع الشراكة</p>
   <div class="pjdots" id="pjDots">${'<i></i>'.repeat(4)}</div><input id="pjPin" type="password" inputmode="numeric" autocomplete="off" maxlength="8" placeholder="••••" onkeydown="if(event.key==='Enter')App.pjUnlock()" oninput="App._pjDots(this.value)">
   <div class="pjkeys">${[1, 2, 3, 4, 5, 6, 7, 8, 9, '⌫', 0, '✓'].map(k => `<a onclick="App._pjKey('${k}')" class="${k === '✓' ? 'ok' : ''}">${k}</a>`).join('')}</div>
   <div id="pjErr" class="err" style="min-height:22px;margin-top:8px">${tryBlockedMsg('pj')}</div><small class="mut">بتتقفل لوحدها بعد 15 دقيقة من غير استخدام</small>${forgotPinHtml('pj')}</div></div>`;
}

// ---- صفحة المشاريع ----
function vProjects() {
  if (!isAdmin()) return '<div class="empty">الشاشة دي للمدير بس.</div>';
  if (!S.pl.tblPlots) return plEmpty();
  if (pjLocked()) return vPjLock();
  const c = PLC(), all = Object.values(c.P).sort((a, b) => plN(b.PlotID) - plN(a.PlotID));
  const f = F('pjF', ''), q = norm(F('pjQ', ''));
  const list = all.filter(p => (!f || p.PlotStatus === f) && (!q || norm([p.PlotNo, p.Location, p.Notes, ...c.PT.filter(x => x.PlotID === p.PlotID).map(x => x.PartnerName)].join(' ')).includes(q)));
  const VA = acVirtual(), V = VA.filter(v => (!f || v.s.status === f) && (!q || norm(v.main).includes(q)));
  const vk = { TotalCost: 'cost', SalesTotal: 'sales', AtBuyers: 'atBuyers', Profit: 'profit', NetProfit: 'profit' };
  const sum = k => all.reduce((a, p) => a + (c.T[p.PlotID][k] || 0), 0) + VA.reduce((a, v) => a + (v.s[vk[k]] || 0), 0);
  const cnt = s => all.filter(p => p.PlotStatus === s).length + VA.filter(v => v.s.status === s).length;
  const partners = new Set(c.PT.map(p => p.PartnerName)).size;
  return `<div class="pj">
  <section class="pjhero"><div class="pjhero-in">
    <div class="pjhero-t"><span class="pjkick">MAWAZEN · PROJECTS</span><h1>المشاريع</h1><p>قطع الشراكة والعماير، ومعاها كل القطع اللي في برنامج الحسابات (📒) — المشاريع بتقرا من الحسابات بس ومش بتغيّر فيها حاجة.</p>
     <div class="pjhero-b"><a class="pjbtn gold" onclick="App.plEdit('tblPlots')">＋ مشروع جديد</a><a class="pjbtn ghost" href="#plotp">📄 كشف حساب شريك</a><a class="pjbtn ghost" href="#plots">📋 جدول كل القطع</a><a class="pjbtn ghost" onclick="App.plEdit('tblAmanat')">🤝 أمانة</a><a class="pjbtn ghost" onclick="App.pjLockSettings()">${pjLockDoc() && pjLockDoc().hash ? '🔒 الرقم السري' : '🔓 اعمل رقم سري'}</a>${pjLockDoc() && pjLockDoc().hash ? '<a class="pjbtn ghost" onclick="App.pjLockNow()">قفل الآن</a>' : ''}</div></div>
    <div class="pjstats"><div><small>مشاريع</small><b>${all.length + VA.length}</b><span>${cnt('شغالة')} شغالة · ${cnt('بتتباع')} بتتباع · ${cnt('اتباعت بالكامل')} اتباعت</span></div>
     <div><small>إجمالي الاستثمار</small><b>${pjShort(sum('TotalCost'))}</b><span>${partners} شريك</span></div>
     <div><small>المبيعات</small><b>${pjShort(sum('SalesTotal'))}</b><span>عند المشترين ${pjShort(sum('AtBuyers'))}</span></div>
     <div class="g"><small>الأرباح</small><b>${pjShort(sum('Profit'))}</b><span>بعد الإدارة ${pjShort(sum('NetProfit'))}</span></div></div>
  </div></section>
  <div class="pjbar"><div class="pjchips">${[['', 'الكل', all.length + VA.length], ...PL_STATUS.map(s => [s, s, cnt(s)])].map(([k, n, x]) => `<a class="${f === k ? 'on' : ''}" onclick="App.setF('pjF','${k}')">${n} <em>${x}</em></a>`).join('')}</div>
   <label class="pjsearch"><i>🔎</i><input placeholder="دوّر برقم القطعة أو المكان أو اسم شريك…" value="${esc(F('pjQ', ''))}" oninput="App.setF('pjQ',this.value,1)"></label></div>
  <div class="pjgrid">${list.map(p => pjCard(c, p)).join('')}${V.map(acCard).join('')}<a class="pjcard add" onclick="App.plEdit('tblPlots')"><i>＋</i><b>مشروع جديد</b><span>ضيف قطعة أو عمارة جديدة</span></a></div>
  </div>`;
}
function pjCard(c, p) {
  const t = c.T[p.PlotID], ps = c.PT.filter(x => x.PlotID === p.PlotID);
  const selling = t.SalesTotal > 0;
  const prog = selling ? (t.SalesTotal ? t.CollTotal / t.SalesTotal : 0) : (t.TotalCost ? Math.min(1, t.PaidTotal / t.TotalCost) : 0);
  const cls = PJ_STATUS_CLS(p.PlotStatus);
  return `<a class="pjcard ${cls}" href="#project/${p.PlotID}">
   <div class="pjc-top"><div class="pjc-no"><small>قطعة</small><b>${esc(p.PlotNo)}</b></div><span class="pjst ${cls}">${esc(p.PlotStatus || '')}</span></div>
   <div class="pjc-loc">📍 ${esc(p.Location || '')}</div>
   <div class="pjc-nums"><div><small>التكلفة</small><b>${pjShort(t.TotalCost)}</b></div><div><small>المبيعات</small><b>${selling ? pjShort(t.SalesTotal) : '—'}</b></div><div class="${t.Profit < 0 ? 'r' : 'g'}"><small>${pjProfitLbl(p, t)}</small><b>${selling ? pjShort(t.Profit) : t.ExpProfit != null ? pjShort(t.ExpProfit) : '—'}</b></div></div>
   <div class="pjc-prog"><div class="lbl"><span>${selling ? 'المحصّل من المبيعات' : 'اللي اتدفع من التكلفة'}</span><b>${Math.round(prog * 100)}%</b></div><div class="bar"><i style="width:${Math.max(2, Math.min(100, prog * 100))}%"></i></div></div>
   <div class="pjc-foot"><div class="pjav">${ps.slice(0, 5).map(x => `<span title="${esc(x.PartnerName)}">${pjIni(x.PartnerName)}</span>`).join('')}${ps.length > 5 ? `<span class="more">+${ps.length - 5}</span>` : ''}</div><span class="mut">${ps.length} شريك · ${plN(p.TotalShares)} سهم</span><span class="go">افتح ←</span></div>
  </a>`;
}

// ---- صفحة المشروع ----
function vProject() {
  if (!isAdmin()) return '<div class="empty">الشاشة دي للمدير بس.</div>';
  if (!S.pl.tblPlots) return plEmpty();
  if (pjLocked()) return vPjLock();
  if (/^a/.test(String(S.arg || ''))) { const [ac, tb] = String(S.arg).slice(1).split('/'); return vAcctProject(ac, tb); }
  const [pid, tab0] = String(S.arg || '').split('/'); const c = PLC(), p = c.P[pid]; if (!p) return '<div class="empty">المشروع مش موجود</div>';
  const tab = tab0 || 'over', t = c.T[pid], cls = PJ_STATUS_CLS(p.PlotStatus);
  const bs = Object.values(c.B).filter(b => b.PlotID === pid).sort((a, b) => b.Shares - a.Shares);
  const LK = acLinkOf(p);
  const add = (tb, n) => LK && (tb === 'tblSales' || tb === 'tblExpenses') ? `<span class="actag">📒 بتتسجل من الحسابات</span>` : `<a class="pjbtn sm" onclick="App.plEdit('${tb}',null,{PlotID:'${pid}'})">＋ ${n}</a>`;
  const body = { over: pjOver, partners: pjPartners, pays: pjPays, exps: pjExps, sales: pjSales, dist: pjDist, units: pjUnits, groups: pjGroups, acct: pjAcctTab }[tab] || pjOver;
  return `<div class="pj">
  <section class="pjhero sm ${cls}"><div class="pjhero-in">
   <div class="pjhero-t"><a class="pjback" href="#projects">→ كل المشاريع</a><span class="pjkick">قطعة ${esc(p.PlotNo)}</span><h1>${esc(p.Location || 'قطعة ' + p.PlotNo)}</h1>
    <div class="pjmeta"><span class="pjst ${cls}">${esc(p.PlotStatus || '')}</span><span>${plN(p.TotalShares)} سهم</span><span>${bs.length} شريك</span>${t.MgmtPct ? `<span>إدارة ${t.MgmtPct}%</span>` : ''}</div>
    <div class="pjhero-b"><a class="pjbtn gold" onclick="App.plEdit('tblPayments',null,{PlotID:'${pid}'})">＋ دفعة شريك</a>${LK ? `<a class="pjbtn ghost" href="#project/${pid}/acct">📒 من الحسابات</a>` : `<a class="pjbtn ghost" onclick="App.plEdit('tblExpenses',null,{PlotID:'${pid}'})">＋ مصروف</a><a class="pjbtn ghost" onclick="App.plEdit('tblSales',null,{PlotID:'${pid}'})">＋ بيع وحدة</a>`}<a class="pjbtn ghost" onclick="App.plEdit('tblDist',null,{PlotID:'${pid}'})">＋ توزيع</a><a class="pjbtn ghost" onclick="App.plEdit('tblPlots','${pid}')">✏️ بيانات المشروع</a><a class="pjbtn ghost" href="#plot/${pid}">🖨️ تقرير للطباعة</a></div></div>
   <div class="pjstats"><div><small>إجمالي التكلفة</small><b>${pjShort(t.TotalCost)}</b><span>شراء ${pjShort(t.PurchasePrice)} + مصروفات ${pjShort(t.ExpTotal)}</span></div>
    <div><small>اتدفع من الشركاء</small><b>${pjShort(t.PaidTotal)}</b><span>${t.TotalCost ? Math.round(t.PaidTotal / t.TotalCost * 100) : 0}% من التكلفة</span></div>
    <div><small>المبيعات</small><b>${t.SalesTotal ? pjShort(t.SalesTotal) : '—'}</b><span>${t.SalesTotal ? 'عند المشترين ' + pjShort(t.AtBuyers) : 'لسه ما اتباعش'}</span></div>
    <div class="${t.Profit < 0 ? 'r' : 'g'}"><small>${pjProfitLbl(p, t)}</small><b>${t.SalesTotal || t.RentTotal ? pjShort(t.Profit) : t.ExpProfit != null ? pjShort(t.ExpProfit) : '—'}</b><span>${t.MgmtFee ? 'بعد الإدارة ' + pjShort(t.NetProfit) : t.Commission ? 'عمولة موازن ' + pjShort(t.Commission) : '&nbsp;'}</span></div></div>
  </div></section>
  <nav class="pjtabs">${(LK ? [...PJ_TABS, ['acct', '📒 من الحسابات']] : PJ_TABS).map(([k, n]) => `<a class="${tab === k ? 'on' : ''}" href="#project/${pid}/${k}">${n}</a>`).join('')}</nav>
  <div class="pjbody">${LK && tab === 'over' ? acBanner(LK) : ''}${body(c, p, t, bs, add)}</div></div>`;
}
const pjTable = (head, rows, empty) => rows.length ? `<div class="pjtw"><table class="pjt"><thead><tr>${head.map(h => `<th class="${h[1] || ''}">${h[0]}</th>`).join('')}</tr></thead><tbody>${rows.join('')}</tbody></table></div>` : `<div class="pjempty">${empty}</div>`;
const pjSec = (title, btn, inner) => `<div class="pjsec"><div class="pjsec-h"><h3>${title}</h3>${btn || ''}</div>${inner}</div>`;
const pjD = d => d ? fmtDate(d) : '<span class="mut">—</span>';
function pjOver(c, p, t, bs) {
  const pid = p.PlotID;
  const ev = [...plRows('tblPayments').filter(y => y.PlotID === pid).map(y => ({ d: y.PayDate, i: '💵', k: 'tblPayments', id: y.PayID, t: `دفعة من ${esc((c.PN[y.PartnerID] || {}).PartnerName || '')}`, a: plN(y.Amount), s: plN(y.Amount) < 0 ? '−' : '+' })),
    ...plRows('tblExpenses').filter(e => e.PlotID === pid).map(e => ({ d: e.ExpDate, i: '🧾', k: 'tblExpenses', id: e.ExpID, t: esc(e.Item || 'مصروف'), a: plN(e.Amount), s: '−' })),
    ...plRows('tblSales').filter(s => s.PlotID === pid).map(s => ({ d: s.SaleDate, i: '🏷️', k: 'tblSales', id: s.SaleID, t: `بيع ${esc(s.Unit || '')}${s.Buyer ? ' — ' + esc(s.Buyer) : ''}`, a: plN(s.SalePrice), s: '' })),
    ...plRows('tblDist').filter(x => x.PlotID === pid).map(x => ({ d: x.DistDate, i: '📤', k: 'tblDist', id: x.DistID, t: `${esc((c.PN[x.PartnerID] || {}).PartnerName || '')} استلم`, a: plN(x.Amount), s: '−' }))]
    .sort((a, b) => (b.d || '').localeCompare(a.d || '')).slice(0, 8);
  const costW = t.TotalCost ? t.PurchasePrice / t.TotalCost * 100 : 0;
  return `<div class="pjover">
   <div class="pjsec"><div class="pjsec-h"><h3>الأرقام</h3></div><div class="pjkv">
    ${[['سعر الشراء', t.PurchasePrice], ['المصروفات', t.ExpTotal], ['إجمالي التكلفة', t.TotalCost, 'b'], ['اتدفع من الشركاء', t.PaidTotal], ['المبيعات', t.SalesTotal], ['المحصّل', t.CollTotal], ['عند المشترين', t.AtBuyers, t.AtBuyers ? 'r' : ''], ['الإيجارات', t.RentTotal], [pjProfitLbl(p, t) === 'الربح المتوقع' ? 'الربح' : pjProfitLbl(p, t), t.Profit, t.Profit < 0 ? 'r' : 'g'], ['أتعاب الإدارة', t.MgmtFee], ['صافي الربح', t.NetProfit, 'b'], ['عمولة موازن', t.Commission]].filter(x => x[1] || ['إجمالي التكلفة', 'سعر الشراء'].includes(x[0])).map(([n, v, k]) => `<div class="${k || ''}"><small>${n}</small><b>${pjM(v)}</b></div>`).join('')}</div>
    <div class="pjsplit"><div class="lbl"><span>تكوين التكلفة</span></div><div class="bar2"><i class="a" style="width:${costW}%"></i><i class="b" style="width:${100 - costW}%"></i></div><div class="leg"><span><i class="a"></i>الشراء ${Math.round(costW)}%</span><span><i class="b"></i>المصروفات ${Math.round(100 - costW)}%</span></div></div>
    ${p.Notes ? `<div class="pjnote">📝 ${esc(p.Notes)}</div>` : ''}</div>
   <div class="pjsec"><div class="pjsec-h"><h3>الشركاء</h3><a class="pjlink" href="#project/${pid}/partners">الكل ←</a></div>
    <div class="pjpl">${bs.map(b => `<div class="pjpr"><span class="pjavb">${pjIni(b.PartnerName)}</span><div><b>${esc(b.PartnerName)}</b><small>${b.Shares} سهم · ${(b.Pct * 100).toFixed(1)}%</small></div><div class="pjbarm"><i style="width:${b.Pct * 100}%"></i></div></div>`).join('') || '<div class="pjempty">لسه مفيش شركاء</div>'}</div></div>
   <div class="pjsec wide"><div class="pjsec-h"><h3>آخر الحركات</h3></div>
    ${ev.length ? `<div class="pjtl">${ev.map(e => `<a class="pjev" onclick="App.plEdit('${e.k}','${e.id}')"><i>${e.i}</i><div><b>${e.t}</b><small>${pjD(e.d)}</small></div><span class="${e.s === '+' ? 'g' : e.s === '−' ? 'r' : ''}">${e.s}${pjM(Math.abs(e.a))}</span></a>`).join('')}</div>` : '<div class="pjempty">لسه مفيش حركات</div>'}</div>
  </div>`;
}
function pjPartners(c, p, t, bs, add) {
  const tot = k => bs.reduce((a, b) => a + b[k], 0);
  return pjSec('الشركاء', add('tblPartners', 'شريك'), bs.length ? `<div class="pjpartners">${bs.map(b => `<a class="pjpc" onclick="App.plEdit('tblPartners','${b.PartnerID}')">
    <div class="h"><span class="pjavb lg">${pjIni(b.PartnerName)}</span><div><b>${esc(b.PartnerName)}</b><small>${b.Shares} سهم · ${(b.Pct * 100).toFixed(1)}% من المشروع</small></div></div>
    <div class="g4"><div><small>نصيبه من التكلفة</small><b>${pjM(b.CostShare)}</b></div><div><small>دفع</small><b>${pjM(b.Paid)}</b></div><div><small>الربح</small><b class="${b.ProfitShare < 0 ? 'r' : 'g'}">${pjM(b.ProfitShare)}</b></div><div><small>استلم</small><b>${pjM(b.Received)}</b></div></div>
    <div class="f"><span>الحساب: ${remTxt(b.Balance)}</span><span>الباقي له: <b>${pjM(b.DueRemain)}</b></span></div></a>`).join('')}</div>
    <div class="pjtotrow"><span>${bs.length} شريك · ${tot('Shares')} سهم</span><span>اتدفع <b>${pjM(tot('Paid'))}</b></span><span>الأرباح <b>${pjM(tot('ProfitShare'))}</b></span><span>استلموا <b>${pjM(tot('Received'))}</b></span><span>الباقي لهم <b>${pjM(tot('DueRemain'))}</b></span></div>` : '<div class="pjempty">لسه مفيش شركاء — دوس «＋ شريك»</div>');
}
function pjPays(c, p, t, bs, add) {
  const L = c.lines.filter(l => l.PlotID === p.PlotID).sort((a, b) => (b.y.PayDate || '').localeCompare(a.y.PayDate || '') || plN(b.y.PayID) - plN(a.y.PayID));
  return pjSec(`المدفوعات <em>${pjM(t.PaidTotal)}</em>`, add('tblPayments', 'دفعة'), pjTable([['التاريخ'], ['الشريك'], ['المبلغ', 'n'], ['النوع'], ['لـ'], ['دفعها / استلمها'], ['ملاحظات', 'w']], L.map(l => `<tr onclick="App.plEdit('tblPayments','${l.y.PayID}')"><td class="nw">${pjD(l.y.PayDate)}</td><td class="nw"><b>${esc((c.PN[l.PartnerID] || {}).PartnerName || '')}</b></td><td class="n ${l.Amount < 0 ? 'r' : ''}">${pjM(l.Amount)}</td><td class="nw">${l.recv ? '<span class="pjtag">استلم</span>' : `<span class="pjtag">${esc(l.y.PayType || '')}</span>`}</td><td class="nw">${esc(l.PayFor || '')}</td><td class="nw">${l.recv ? 'من ' + esc((c.PN[l.y.PartnerID] || {}).PartnerName || '') : esc(l.y.PaidBy || l.y.PaidTo || '')}</td><td class="w">${esc(l.y.Notes || '')}</td></tr>`), 'لسه مفيش مدفوعات'));
}
function pjExps(c, p, t, bs, add) {
  const E = c.exps.filter(e => e.PlotID === p.PlotID).sort((a, b) => (b.ExpDate || '').localeCompare(a.ExpDate || ''));
  const to = e => c.splits.filter(s => s.ExpID === e.ExpID).map(s => (c.PN[s.PartnerID] || {}).PartnerName).join(' + ');
  return pjSec(`المصروفات <em>${pjM(t.ExpTotal)}</em>`, add('tblExpenses', 'مصروف'), pjTable([['التاريخ'], ['البند'], ['المبلغ', 'n'], ['على مين'], ['ملاحظات', 'w']], E.map(e => `<tr ${e._acct ? acRow(e._acct, e._eid) : `onclick="App.plEdit('tblExpenses','${e.ExpID}')"`}><td class="nw">${pjD(e.ExpDate)}</td><td><b>${esc(e.Item || '')}</b></td><td class="n">${pjM(e.Amount)}</td><td class="nw">${to(e) ? `<span class="pjtag gold">${esc(to(e))}</span>` : '<span class="mut">كل الشركاء</span>'}</td><td class="w">${esc(e.Notes || '')}</td></tr>`), 'لسه مفيش مصروفات'));
}
function pjSales(c, p, t, bs, add) {
  const L = c.sales.filter(s => s.PlotID === p.PlotID).sort((a, b) => (b.SaleDate || '').localeCompare(a.SaleDate || ''));
  return pjSec(`المبيعات <em>${pjM(t.SalesTotal)}</em>`, add('tblSales', 'بيع وحدة'), pjTable([['التاريخ'], ['الوحدة'], ['المشتري'], ['السعر', 'n'], ['المحصّل', 'n'], ['الباقي', 'n'], ['ملاحظات', 'w']], L.map(s => `<tr ${s._acct ? acRow(s._acct, s._eid) : `onclick="App.plEdit('tblSales','${s.SaleID}')"`}><td class="nw">${pjD(s.SaleDate)}</td><td><b>${esc(s.Unit || '')}</b></td><td>${esc(s.Buyer || '')}</td><td class="n">${pjM(s.SalePrice)}</td><td class="n g">${pjM(s.Collected)}</td><td class="n ${plN(s.SalePrice) - plN(s.Collected) > 0 ? 'r' : ''}">${pjM(plN(s.SalePrice) - plN(s.Collected))}</td><td class="w">${esc(s.Notes || '')}</td></tr>`), 'لسه ما اتباعش حاجة'));
}
function pjDist(c, p, t, bs, add) {
  const L = c.dist.filter(x => x.PlotID === p.PlotID).sort((a, b) => (b.DistDate || '').localeCompare(a.DistDate || ''));
  const tot = L.reduce((a, x) => a + plN(x.Amount), 0);
  return pjSec(`التوزيعات <em>${pjM(tot)}</em>`, add('tblDist', 'توزيع / استلام'), pjTable([['التاريخ'], ['الشريك'], ['المبلغ', 'n'], ['من'], ['اتحولت لـ'], ['ملاحظات', 'w']], L.map(x => `<tr onclick="App.plEdit('tblDist','${x.DistID}')"><td class="nw">${pjD(x.DistDate)}</td><td class="nw"><b>${esc((c.PN[x.PartnerID] || {}).PartnerName || '')}</b></td><td class="n">${pjM(x.Amount)}</td><td class="nw">${esc(x.FromWho || '')}</td><td class="nw">${x.ToPlotID ? `<span class="pjtag gold">${plNo(x.ToPlotID)}</span>` : ''}</td><td class="w">${esc(x.Notes || '')}</td></tr>`), 'لسه مفيش توزيعات'));
}
function pjUnits(c, p, t, bs, add) {
  const U = plRows('tblUnitsLeft').filter(u => u.PlotID === p.PlotID), R = plRows('tblRents').filter(r => r.PlotID === p.PlotID);
  const sold = u => u.Sold === true || u.Sold === 'True' || u.Sold === '1';
  return pjSec('الوحدات اللي لسه ما اتباعتش', add('tblUnitsLeft', 'وحدة'), pjTable([['الوحدة'], ['السعر المتوقع', 'n'], ['الحالة'], ['ملاحظات', 'w']], U.map(u => `<tr onclick="App.plEdit('tblUnitsLeft','${u.UnitID}')"><td><b>${esc(u.Unit || '')}</b></td><td class="n">${pjM(u.ExpectedPrice)}</td><td>${sold(u) ? '<span class="pjtag">اتباعت</span>' : '<span class="pjtag gold">متاحة</span>'}</td><td class="w">${esc(u.Notes || '')}</td></tr>`), 'مفيش وحدات متسجلة'))
    + pjSec('الإيجارات', add('tblRents', 'إيجار'), pjTable([['الوحدة'], ['المستأجر'], ['من'], ['إلى'], ['المبلغ', 'n'], ['ملاحظات', 'w']], R.map(r => `<tr onclick="App.plEdit('tblRents','${r.RentID}')"><td><b>${esc(r.Unit || '')}</b></td><td>${esc(r.Tenant || '')}</td><td class="nw">${pjD(r.FromDate)}</td><td class="nw">${pjD(r.ToDate)}</td><td class="n">${pjM(r.Amount)}</td><td class="w">${esc(r.Notes || '')}</td></tr>`), 'مفيش إيجارات'));
}
function pjGroups(c, p, t, bs, add) {
  const G = Object.values(c.G).filter(g => g.PlotID === p.PlotID);
  return pjSec('المجموعات <small class="mut">(داخلي — مش بيظهر في التقرير المطبوع)</small>', add('tblGroups', 'مجموعة') + (G.length ? ' ' + add('tblGroupItems', 'بند') : ''), G.length ? G.map(g => { const gs = Object.values(c.GS).filter(x => x.gid === g.GroupID); const its = plRows('tblGroupItems').filter(i => i.GroupID === g.GroupID); return `<div class="pjgrp"><div class="pjgrp-h"><b>${esc(g.GroupName)}</b><span class="mut">المسؤول: ${esc(g.Leader || '')}</span><a class="pjlink" onclick="App.plEdit('tblGroups','${g.GroupID}')">✏️ تعديل</a></div>${g.Notes ? `<div class="pjnote">${esc(g.Notes)}</div>` : ''}
    ${pjTable([['الشخص'], ['دفع', 'n'], ['نسبته', 'n'], ['نصيبه من الربح', 'n'], ['بنود داخلية', 'n'], ['المستحق له', 'n']], gs.map(x => `<tr class="nc"><td><b>${esc(x.person)}</b></td><td class="n">${pjM(x.Contrib)}</td><td class="n">${(x.CPct * 100).toFixed(1)}%</td><td class="n">${pjM(x.ProfitPart)}</td><td class="n">${x.ItemsNet ? pjM(x.ItemsNet) : ''}</td><td class="n"><b>${pjM(x.PersonDue)}</b></td></tr>`), 'مفيش حد دفع في المجموعة')}
    ${its.length ? `<div class="pjchipsx">${its.map(i => `<a class="pjtag gold" onclick="App.plEdit('tblGroupItems','${i.ItemID}')">${esc((c.PN[i.PartnerID] || {}).PartnerName || '')}: ${esc(i.Item)} ${pjM(i.Amount)} لـ ${esc(i.Beneficiary)}</a>`).join('')}</div>` : ''}</div>`; }).join('') : '<div class="pjempty">مفيش مجموعات في المشروع ده</div>');
}


// ================== المرحلة التاسعة: «تسجيل حركة» — تسجيل سريع بخطوة واحدة، والبرنامج بيعمل المدين والدائن لوحده ==================
// فلوس داخلة: مدين [نفس الرئيسي] / محفظة الشركة — دائن الطرف التاني
// فلوس خارجة: مدين الطرف التاني — دائن [نفس الرئيسي] / محفظة الشركة
// قيد من غير فلوس: مدين «إلى حساب» — دائن «من حساب»
const QK_WALLET = 'محفظة الشركة';
const fmtAmt = v => { const n = +String(v == null ? '' : v).replace(/,/g, ''); return v === '' || v == null || !isFinite(n) || !n ? '' : n.toLocaleString('en-US', { maximumFractionDigits: 2 }); };
const parseAmt = s => { const t = String(s || '').replace(/[٠-٩]/g, d => '٠١٢٣٤٥٦٧٨٩'.indexOf(d)).replace(/[٫]/g, '.').replace(/[^\d.]/g, ''); return t === '' ? '' : +t; };
const qkKey = (m, s) => m + '|' + s;
function qkPairs() { // الحسابات اللي اتسجل عليها قبل كده، الأكتر استخدامًا الأول
  const cnt = {}, last = {};
  S.entries.filter(e => !isVoid(e)).forEach(e => e.lines.forEach(l => { if (!l.main || !l.sub || l.sub === QK_WALLET) return; const k = qkKey(l.main, l.sub); cnt[k] = (cnt[k] || 0) + 1; if (!last[k] || (e.date || '') > last[k]) last[k] = e.date || ''; }));
  return Object.keys(cnt).map(k => { const [m, s] = k.split('|'); return { k, m, s, n: cnt[k], last: last[k] }; }).sort((a, b) => (b.last || '').localeCompare(a.last || '') || b.n - a.n);
}
function qkPersons() { // كل الأسماء (الحسابات الفرعية) ومعاها المشاريع اللي اتسجلت عليها
  const P = {};
  qkPairs().forEach(p => { const x = P[p.s] = P[p.s] || { s: p.s, n: 0, last: '', mains: [] }; x.n += p.n; if ((p.last || '') > x.last) x.last = p.last || ''; x.mains.push({ m: p.m, n: p.n, last: p.last }); });
  Object.values(P).forEach(x => x.mains.sort((a, b) => (b.last || '').localeCompare(a.last || '') || b.n - a.n));
  D().subs.filter(s => s !== QK_WALLET && !P[s]).forEach(s => P[s] = { s, n: 0, last: '', mains: [] });
  return Object.values(P).sort((a, b) => (b.last || '').localeCompare(a.last || '') || b.n - a.n);
}
const qkPerson = s => qkPersons().find(p => p.s === s);
const qkWalletBal = () => D().lines.filter(l => l.sub === QK_WALLET).reduce((a, l) => a + (+l.dr || 0) - (+l.cr || 0), 0);
function qkLines(q) {
  const a = +q.amount || 0; if (!a) return [];
  const P = q.party, F = q.from, T = q.to;
  if ((P && !P.m) || (F && !F.m) || (T && !T.m)) return [];
  if (q.kind === 'in' && P) return [{ main: P.m, sub: QK_WALLET, dr: a, cr: 0 }, { main: P.m, sub: P.s, dr: 0, cr: a }];
  if (q.kind === 'out' && P) return [{ main: P.m, sub: P.s, dr: a, cr: 0 }, { main: P.m, sub: QK_WALLET, dr: 0, cr: a }];
  if (q.kind === 'move' && F && T) return [{ main: T.m, sub: T.s, dr: a, cr: 0 }, { main: F.m, sub: F.s, dr: 0, cr: a }];
  return [];
}
function qkPicker(slot, label, hint) {
  const q = S.qk, v = q[slot];
  if (v) {
    const per = qkPerson(v.s) || { mains: [] }, used = per.mains.map(x => x.m), d = D();
    const shown = used.slice(0, 6); if (v.m && !shown.includes(v.m)) shown.unshift(v.m);
    const chips = shown.map(m => `<a class="${m === v.m ? 'on' : ''}" onclick="App.qkMain('${slot}','${esc(m)}')">${m === v.m ? '✓ ' : ''}${esc(m)}</a>`).join('');
    return `<div class="qkf"><span class="qkl">${label}</span><div class="qkchosen"><span class="pjavb">${esc(String(v.s).trim().slice(0, 1))}</span><div><b>${esc(v.s)}</b><small>${per.n ? `اتسجل عليه ${per.n} مرة` : 'أول مرة يتسجل'}</small></div><a onclick="App.qkSet('${slot}',null)">تغيير</a></div></div>
    <div class="qkf"><span class="qkl">على حساب أنهي مشروع / قطعة؟</span>
     <div class="qkproj">${chips}<select onchange="if(this.value)App.qkMain('${slot}',this.value)"><option value="">${used.length ? 'مشروع تاني…' : 'اختار المشروع…'}</option>${d.mains.filter(m => !shown.includes(m)).map(m => `<option ${m === v.m ? 'selected' : ''}>${esc(m)}</option>`).join('')}</select></div>
     <small class="qkhint">${used.length ? 'اتحط لوحده آخر مشروع اتسجل عليه الاسم ده — دوس على غيره لو الحركة تخص مشروع تاني.' : 'الاسم ده ما اتسجلش على أي مشروع قبل كده — اختار المشروع.'}</small></div>`;
  }
  const recent = qkPersons().filter(p => p.n).slice(0, 7);
  return `<div class="qkf"><span class="qkl">${label}</span>
   <div class="qkpick"><i>🔎</i><input id="qkS_${slot}" placeholder="${hint}" autocomplete="off" oninput="App.qkFilter('${slot}',this.value)" onfocus="App.qkFilter('${slot}',this.value)"></div>
   <div class="qklist" id="qkL_${slot}"></div>
   <div class="qkrecent">${recent.map(p => `<a onclick="App.qkSet('${slot}','${esc(p.s)}')">${subN(p.s)}</a>`).join('')}</div></div>`;
}
function vQuick() {
  if (!canAdd()) return '<div class="empty">مش مسموح لك تسجل قيود.</div>';
  const q = S.qk = S.qk || { kind: 'in', date: todayISO(), amount: '', pay: 'كاش', chk: '', memo: '', notes: '', party: null, from: null, to: null };
  const d = D(), L = qkLines(q), wb = qkWalletBal(), a = +q.amount || 0;
  const delta = q.kind === 'in' ? a : q.kind === 'out' ? -a : 0;
  const kinds = [['in', '💰', 'فلوس داخلة المحفظة', 'حد دفع لنا · إيداع · تحصيل قسط'], ['out', '💸', 'فلوس خارجة من المحفظة', 'دفعنا لحد · مصروف · شراء'], ['move', '🔁', 'قيد من غير فلوس', 'بيع بالأجل · تسوية بين حسابين']];
  const sentence = !a ? 'اكتب المبلغ واختار الحساب…' : q.kind === 'in' ? (q.party ? (q.party.m ? `دخل <b>${fmt(a)}</b> محفظة الشركة من <b>${esc(q.party.s)}</b>، على حساب <b>${esc(q.party.m)}</b>.` : 'اختار المشروع…') : 'اختار الفلوس جاية من مين…') : q.kind === 'out' ? (q.party ? (q.party.m ? `خرج <b>${fmt(a)}</b> من محفظة الشركة لـ <b>${esc(q.party.s)}</b>، على حساب <b>${esc(q.party.m)}</b>.` : 'اختار المشروع…') : 'اختار الفلوس رايحة لمين أو على إيه…') : (q.from && q.to && q.from.m && q.to.m ? `اتنقل <b>${fmt(a)}</b> من حساب <b>${esc(q.from.s)}</b> لحساب <b>${esc(q.to.s)}</b>، من غير ما المحفظة تتأثر.` : 'اختار الحسابين…');
  return `<div class="qk">
  <section class="qkhero"><div><span class="pjkick">MAWAZEN · تسجيل حركة</span><h1>سجّل الحركة مرة واحدة</h1><p>اكتب البيان والمبلغ واختار الحساب، والبرنامج بيعمل المدين والدائن لوحده.</p></div>
   <div class="qkhs"><div><small>رقم القيد الجاي</small><b>${d.maxQ + 1}</b></div><div><small>رصيد محفظة الشركة</small><b>${pjN(fmt(wb))}</b></div><a class="pjbtn ghost" href="#entry">قيد متقدم (مدين/دائن) ←</a></div></section>
  <div class="qkkinds">${kinds.map(([k, i, t, s]) => `<a class="${q.kind === k ? 'on ' + k : ''}" onclick="App.qkSet('kind','${k}')"><i>${i}</i><b>${t}</b><small>${s}</small></a>`).join('')}</div>
  <div class="qkgrid"><div class="qkcard">
   <div class="qkrow2"><div class="qkf"><span class="qkl">المبلغ</span><div class="qkamt"><input id="qkA" inputmode="decimal" placeholder="0" value="${esc(fmtAmt(q.amount))}" oninput="App.qkAmt(this)"><em>جنيه</em></div></div>
    <div class="qkf"><span class="qkl">التاريخ</span><input type="date" value="${esc(q.date)}" onchange="App.qkSet('date',this.value)"></div></div>
   ${q.kind === 'move' ? qkPicker('from', 'من حساب مين؟', 'اكتب أول حروف الاسم…') + qkPicker('to', 'إلى حساب مين؟', 'اكتب أول حروف الاسم… مثلاً: شراء') : qkPicker('party', q.kind === 'in' ? 'الفلوس جاية من مين؟' : 'الفلوس رايحة لمين / على إيه؟', 'اكتب أول حروف الاسم… مثلاً: هاني')}
   <div class="qkf"><span class="qkl">البيان</span><textarea rows="2" placeholder="مثال: واصل تحويل بنكي من ابوبولا" oninput="App.qkSet('memo',this.value,1)">${esc(q.memo)}</textarea></div>
   <div class="qkrow2"><div class="qkf"><span class="qkl">طريقة الدفع</span><select onchange="App.qkSet('pay',this.value)">${OF_PAYS.map(p => `<option ${p === q.pay ? 'selected' : ''}>${p}</option>`).join('')}</select></div>
    ${q.pay === 'شيك' ? `<div class="qkf"><span class="qkl">رقم الشيك</span><input value="${esc(q.chk)}" oninput="App.qkSet('chk',this.value,1)"></div>` : `<div class="qkf"><span class="qkl">ملاحظات <small class="mut">(اختياري)</small></span><input value="${esc(q.notes)}" oninput="App.qkSet('notes',this.value,1)"></div>`}</div>
   <div class="qkact"><a class="pjbtn gold big" id="qkSave" onclick="App.qkSave()">💾 حفظ الحركة</a><a class="pjbtn sm" onclick="App.qkReset()">مسح</a></div>
  </div>
  <aside class="qkside"><div class="qkprev"><h3>هيتسجل إزاي؟</h3><p class="qksent">${sentence}</p>
    ${L.length ? `<table class="qkt"><thead><tr><th>الحساب</th><th class="n">مدين</th><th class="n">دائن</th></tr></thead><tbody>${L.map(l => `<tr><td><b>${subN(l.sub)}</b><small>${esc(l.main)}</small></td><td class="n">${l.dr ? pjN(fmt(l.dr)) : ''}</td><td class="n">${l.cr ? pjN(fmt(l.cr)) : ''}</td></tr>`).join('')}</tbody></table><div class="qkok">✓ القيد متوازن</div>` : ''}
    ${delta ? `<div class="qkwal"><span>رصيد المحفظة</span><b>${pjN(fmt(wb))}</b><i>←</i><b class="${delta > 0 ? 'g' : 'r'}">${pjN(fmt(wb + delta))}</b></div>` : ''}</div>
   <div class="qktip">💡 <b>مش محتاج تفكر في المدين والدائن.</b> «فلوس داخلة» يعني المحفظة زادت، و«فلوس خارجة» يعني المحفظة نقصت. والمشروع اللي تختاره هو اللي الحركة بتتسجل تحته في الكشوفات.</div></aside></div>
  </div>`;
}

// ================== المرحلة العاشرة: ربط قطع الحسابات بالمشاريع (قراية بس — المشاريع ما بتكتبش في الحسابات أبدًا) ==================
const AC_EXP = ['مصروفات', 'مدفوعات'];
const acPlotMains = () => (S.accounts || []).filter(a => a.main && !a.sub && a.cls === 'أصول');
const acNum = s => { const m = String(s || '').match(/\d+/); return m ? m[0] : null; };
function acLinkOf(p) {
  if (!p) return null; if (p.AcctMain) return p.AcctMain;
  const no = String(p.PlotNo || '').trim(); const hit = acPlotMains().find(a => acNum(a.main) === no);
  return hit ? hit.main : null;
}
const acKey = () => (S.entries || []).length + ':' + (S.entries || []).reduce((m, e) => Math.max(m, +e.updatedAt || +e.createdAt || 0), 0) + ':' + (S.accounts || []).length;
let ACK_ = '', ACC_ = {};
function ACS(main) {
  const k = acKey(); if (k !== ACK_) { ACK_ = k; ACC_ = {}; }
  if (ACC_[main]) return ACC_[main];
  const W = 'محفظة الشركة';
  const ents = (S.entries || []).filter(e => !isVoid(e) && e.lines.some(l => l.main === main)).sort((a, b) => (a.date || '').localeCompare(b.date || '') || a.qn - b.qn);
  const L = []; ents.forEach(e => e.lines.forEach(l => { if (l.main === main) L.push({ e, l, dr: +l.dr || 0, cr: +l.cr || 0 }); }));
  const sumBy = (f, k) => L.filter(f).reduce((a, x) => a + x[k], 0);
  const purchase = sumBy(x => x.l.sub === 'شراء', 'dr') - sumBy(x => x.l.sub === 'شراء', 'cr');
  const expenses = sumBy(x => AC_EXP.includes(x.l.sub), 'dr') - sumBy(x => AC_EXP.includes(x.l.sub), 'cr');
  // المبيعات: كل سطر دائن على «مبيعات»، والمشتري هو الطرف المدين في نفس القيد
  const saleRows = [];
  ents.forEach(e => e.lines.forEach((l, i) => { if (l.main === main && l.sub === 'مبيعات' && (+l.cr || 0) > 0) { const b = e.lines.find(x => x.main === main && x.sub !== 'مبيعات' && (+x.dr || 0) > 0); saleRows.push({ e, q: e.qn, eid: e.id, date: l.date || e.date, unit: (l.memo || e.memo || '').trim(), buyer: b ? b.sub : '', price: +l.cr, collected: 0, i }); } }));
  // المحصّل من كل مشتري = كل اللي اتسجل دائن على حسابه تحت القطعة، ويتوزع على وحداته بالترتيب
  const paid = {}; L.forEach(x => { if (saleRows.some(s => s.buyer === x.l.sub) && x.cr > 0) paid[x.l.sub] = (paid[x.l.sub] || 0) + x.cr; });
  saleRows.forEach(s => { const left = paid[s.buyer] || 0; s.collected = Math.min(s.price, left); paid[s.buyer] = left - s.collected; });
  const sales = saleRows.reduce((a, s) => a + s.price, 0), collected = saleRows.reduce((a, s) => a + s.collected, 0);
  const expRows = [], buyRows = [];
  ents.forEach(e => { const ex = e.lines.filter(l => l.main === main && AC_EXP.includes(l.sub)).reduce((a, l) => a + (+l.dr || 0) - (+l.cr || 0), 0); if (ex) expRows.push({ e, q: e.qn, eid: e.id, date: e.date, item: (e.memo || '').trim(), amount: ex });
    const by = e.lines.filter(l => l.main === main && l.sub === 'شراء').reduce((a, l) => a + (+l.dr || 0) - (+l.cr || 0), 0); if (by) buyRows.push({ e, q: e.qn, eid: e.id, date: e.date, item: (e.memo || '').trim(), amount: by }); });
  const wIn = sumBy(x => x.l.sub === W, 'dr'), wOut = sumBy(x => x.l.sub === W, 'cr');
  const cost = purchase + expenses, profit = sales ? sales - cost : 0;
  const status = !sales ? 'شغالة' : (sales - collected < 1 ? 'اتباعت بالكامل' : 'بتتباع');
  return ACC_[main] = { main, ents, L, purchase, expenses, cost, sales, collected, atBuyers: sales - collected, profit, saleRows, expRows, buyRows, wIn, wOut, status };
}
// القطع المربوطة: مبيعاتها ومصروفاتها بتيجي من الحسابات (واللي متسجل يدوي ليها في المشاريع بيستخبى علشان ما يتحسبش مرتين)
function acLinkedMap() { const m = {}; plRows('tblPlots').forEach(p => { const a = acLinkOf(p); if (a) m[p.PlotID] = a; }); return m; }
function acMergeSales(rows) {
  const M = acLinkedMap(); const out = rows.filter(r => !M[r.PlotID]);
  Object.entries(M).forEach(([pid, main]) => ACS(main).saleRows.forEach(s => out.push({ SaleID: 'a' + s.q + '_' + s.i, PlotID: pid, SaleDate: s.date, Unit: s.unit, Buyer: s.buyer, SalePrice: s.price, Collected: s.collected, Notes: 'من الحسابات — قيد ' + s.q, _acct: s.q, _eid: s.eid })));
  return out;
}
function acMergeExps(rows) {
  const M = acLinkedMap(); const out = rows.filter(r => !M[r.PlotID]);
  Object.entries(M).forEach(([pid, main]) => ACS(main).expRows.forEach(x => out.push({ ExpID: 'a' + x.q, PlotID: pid, ExpDate: x.date, Item: x.item, Amount: x.amount, Notes: 'من الحسابات — قيد ' + x.q, _acct: x.q, _eid: x.eid })));
  return out;
}
// القطع اللي في الحسابات ومش مربوطة بمشروع شراكة: بتظهر ككروت «من الحسابات» لوحدها
function acVirtual() {
  const linked = new Set(Object.values(acLinkedMap()));
  return acPlotMains().filter(a => !linked.has(a.main)).map(a => ({ code: String(a.code || a.id), main: a.main, s: ACS(a.main) }));
}
const acByCode = code => acPlotMains().find(a => String(a.code || a.id) === String(code));
function acCard(v) {
  const s = v.s, cls = PJ_STATUS_CLS(s.status), selling = s.sales > 0;
  const prog = selling ? (s.sales ? s.collected / s.sales : 0) : 0;
  return `<a class="pjcard ${cls} acc" href="#project/a${esc(v.code)}">
   <div class="pjc-top"><div class="pjc-no"><small>قطعة</small><b>${esc(acNum(v.main) || v.main)}</b></div><span class="pjst ${cls}">${esc(s.status)}</span></div>
   <div class="pjc-loc">📒 ${esc(v.main)}</div>
   <div class="pjc-nums"><div><small>التكلفة</small><b>${pjShort(s.cost)}</b></div><div><small>المبيعات</small><b>${selling ? pjShort(s.sales) : '—'}</b></div><div class="${s.profit < 0 ? 'r' : 'g'}"><small>الربح</small><b>${selling ? pjShort(s.profit) : '—'}</b></div></div>
   <div class="pjc-prog"><div class="lbl"><span>${selling ? 'المحصّل من المبيعات' : 'لسه ما اتباعش'}</span><b>${selling ? Math.round(prog * 100) + '%' : ''}</b></div><div class="bar"><i style="width:${Math.max(2, Math.min(100, prog * 100))}%"></i></div></div>
   <div class="pjc-foot"><span class="actag">من برنامج الحسابات</span><span class="mut">${s.ents.length} قيد</span></div></a>`;
}
// ---- جداول «من الحسابات» ----
const acRow = (q, eid) => `onclick="location.hash='entry/${esc(eid)}'" class="acrow" title="افتح القيد ${q}"`;
function acSections(s, only) {
  const T = (h, r, em) => pjTable(h, r, em);
  const secs = {
    buy: () => pjSec(`الشراء <em>${pjM(s.purchase)}</em>`, '', T([['التاريخ'], ['القيد', 'n'], ['البيان'], ['المبلغ', 'n']], s.buyRows.map(x => `<tr ${acRow(x.q, x.eid)}><td class="nw">${pjD(x.date)}</td><td class="n">${x.q}</td><td class="w"><b>${esc(x.item)}</b></td><td class="n">${pjM(x.amount)}</td></tr>`), 'مفيش قيود شراء')),
    sales: () => pjSec(`المبيعات <em>${pjM(s.sales)}</em>`, '', T([['التاريخ'], ['القيد', 'n'], ['الوحدة'], ['المشتري'], ['السعر', 'n'], ['المحصّل', 'n'], ['الباقي', 'n']], s.saleRows.map(x => `<tr ${acRow(x.q, x.eid)}><td class="nw">${pjD(x.date)}</td><td class="n">${x.q}</td><td class="w"><b>${esc(x.unit)}</b></td><td class="nw">${esc(x.buyer)}</td><td class="n">${pjM(x.price)}</td><td class="n g">${pjM(x.collected)}</td><td class="n ${x.price - x.collected > 0 ? 'r' : ''}">${pjM(x.price - x.collected)}</td></tr>`), 'لسه ما اتباعش حاجة')),
    exps: () => pjSec(`المصروفات <em>${pjM(s.expenses)}</em>`, '', T([['التاريخ'], ['القيد', 'n'], ['البيان'], ['المبلغ', 'n']], [...s.expRows].reverse().map(x => `<tr ${acRow(x.q, x.eid)}><td class="nw">${pjD(x.date)}</td><td class="n">${x.q}</td><td class="w"><b>${esc(x.item)}</b></td><td class="n">${pjM(x.amount)}</td></tr>`), 'مفيش مصروفات')),
    moves: () => pjSec(`كل القيود <em>${s.ents.length} قيد</em>`, '', T([['التاريخ'], ['القيد', 'n'], ['البيان'], ['الحساب الفرعي'], ['مدين', 'n'], ['دائن', 'n']], [...s.L].reverse().map(x => `<tr ${acRow(x.e.qn, x.e.id)}><td class="nw">${pjD(x.l.date || x.e.date)}</td><td class="n">${x.e.qn}</td><td class="w">${esc((x.l.memo || x.e.memo || '').trim())}</td><td class="nw"><b>${subN(x.l.sub)}</b></td><td class="n">${x.dr ? pjM(x.dr) : ''}</td><td class="n">${x.cr ? pjM(x.cr) : ''}</td></tr>`), 'مفيش قيود'))
  };
  return (only || ['buy', 'sales', 'exps']).map(k => secs[k]()).join('');
}
function acSummary(s) {
  return `<div class="pjsec"><div class="pjsec-h"><h3>الملخص من برنامج الحسابات</h3></div><div class="acsum">
   <div><small>الشراء</small><b>${pjM(s.purchase)}</b></div><div><small>المصروفات</small><b>${pjM(s.expenses)}</b></div><div><small>إجمالي التكلفة</small><b>${pjM(s.cost)}</b></div>
   <div><small>المبيعات</small><b>${s.sales ? pjM(s.sales) : '—'}</b></div><div><small>المحصّل</small><b class="g">${s.sales ? pjM(s.collected) : '—'}</b></div><div><small>عند المشترين</small><b class="${s.atBuyers > 0 ? 'r' : ''}">${s.sales ? pjM(s.atBuyers) : '—'}</b></div>
   <div><small>دخل الخزنة من القطعة</small><b>${pjM(s.wIn)}</b></div><div><small>خرج من الخزنة على القطعة</small><b>${pjM(s.wOut)}</b></div><div class="${s.profit < 0 ? 'r' : 'g'}"><small>الربح</small><b>${s.sales ? pjM(s.profit) : '—'}</b></div></div></div>`;
}
function acBanner(main) { return `<div class="acbanner">📒 المشروع ده مربوط بحساب «<b>${esc(main)}</b>» في برنامج الحسابات — المبيعات والمصروفات بتيجي من هناك لوحدها، وأي قيد جديد بيظهر هنا على طول.</div>`; }
function pjAcctTab(c, p) { const m = acLinkOf(p); return m ? acBanner(m) + acSummary(ACS(m)) + acSections(ACS(m), ['buy', 'sales', 'exps', 'moves']) : '<div class="pjempty">المشروع ده مش مربوط بحساب في برنامج الحسابات</div>'; }
// ---- صفحة قطعة «من الحسابات» بس (مش شراكة) ----
function vAcctProject(code, tab) {
  const a = acByCode(code); if (!a) return '<div class="empty">القطعة دي مش موجودة في الحسابات</div>';
  const s = ACS(a.main), cls = PJ_STATUS_CLS(s.status); tab = tab || 'over';
  const tabs = [['over', 'نظرة عامة'], ['sales', 'المبيعات'], ['exps', 'المصروفات'], ['buy', 'الشراء'], ['moves', 'كل القيود']];
  const body = tab === 'over' ? acSummary(s) + acSections(s, ['sales']) : acSections(s, [tab]);
  return `<div class="pj">
  <section class="pjhero sm ${cls}"><div class="pjhero-in">
   <div class="pjhero-t"><a class="pjback" href="#projects">→ كل المشاريع</a><span class="pjkick">قطعة ${esc(acNum(a.main) || '')} · من الحسابات</span><h1>${esc(a.main)}</h1>
    <div class="pjmeta"><span class="pjst ${cls}">${esc(s.status)}</span><span>${s.ents.length} قيد</span><span>كل الأرقام من برنامج الحسابات</span></div>
    <div class="pjhero-b"><a class="pjbtn gold" href="#quick">＋ تسجيل حركة</a><a class="pjbtn ghost" href="#entry">قيد متقدم</a></div></div>
   <div class="pjstats"><div><small>إجمالي التكلفة</small><b>${pjShort(s.cost)}</b><span>شراء ${pjShort(s.purchase)} + مصروفات ${pjShort(s.expenses)}</span></div>
    <div><small>المبيعات</small><b>${s.sales ? pjShort(s.sales) : '—'}</b><span>${s.sales ? 'عند المشترين ' + pjShort(s.atBuyers) : 'لسه ما اتباعش'}</span></div>
    <div><small>المحصّل</small><b>${s.sales ? pjShort(s.collected) : '—'}</b><span>${s.sales ? Math.round(s.collected / s.sales * 100) + '% من المبيعات' : '&nbsp;'}</span></div>
    <div class="${s.profit < 0 ? 'r' : 'g'}"><small>الربح</small><b>${s.sales ? pjShort(s.profit) : '—'}</b><span>المبيعات − التكلفة</span></div></div>
  </div></section>
  <nav class="pjtabs">${tabs.map(([k, n]) => `<a class="${tab === k ? 'on' : ''}" href="#project/a${esc(code)}/${k}">${n}</a>`).join('')}</nav>
  <div class="pjbody">${acBanner(a.main)}${body}</div></div>`;
}

// ================== المرحلة 11: «حسابي الخاص» — مصروفاتي والفلوس اللي معايا والسلف اللي ليا عند الناس ==================
// مستند واحد لكل مستخدم في priv/{uid} — محدش يقدر يقراه غير صاحبه، ومالوش أي علاقة بالحسابات
const ME_CATS = ['أكل وشرب', 'مواصلات وبنزين', 'البيت', 'فواتير وتليفون', 'علاج', 'لبس', 'تحويلات للأهل', 'أخرى'];
const ME_T = { in: ['💵', 'فلوس دخلت', 'g'], exp: ['🧾', 'مصروف', 'r'], lend: ['🤝', 'سلفة لحد', 'o'], back: ['↩️', 'رجعلي من سلفة', 'b'], dep: ['📥', 'أمانة سابها حد عندي', 'p'], ret: ['📤', 'رجّعت أمانة', 'v'], open: ['🏁', 'رصيد بداية', 'g'] };
const ME_IDLE = 10 * 60000;
const meRows = () => ((S.priv && S.priv.rows) || []).filter(r => !r._void);
const meCur = () => (S.priv && S.priv.cur) || 'جنيه';
const meF3 = v => (+v || 0).toLocaleString('en-US', { maximumFractionDigits: 3 });
const meM = v => pjN(meF3(v)) + ' <span class="mecur">' + esc(meCur()) + '</span>';
function meCalc() {
  const R = meRows(); let cash = 0; const ppl = {}, dpl = {};
  R.forEach(r => { const a = +r.amount || 0;
    if (r.t === 'in' || r.t === 'back' || r.t === 'open' || r.t === 'dep') cash += a; else cash -= a;
    if (r.t === 'dep' || r.t === 'ret') { const p = dpl[r.person] = dpl[r.person] || { name: r.person, lent: 0, back: 0, last: '' }; if (r.t === 'dep') p.lent += a; else p.back += a; if ((r.date || '') > p.last) p.last = r.date || ''; }
    if (r.t === 'lend' || r.t === 'back') { const p = ppl[r.person] = ppl[r.person] || { name: r.person, lent: 0, back: 0, last: '' }; if (r.t === 'lend') p.lent += a; else p.back += a; if ((r.date || '') > p.last) p.last = r.date || ''; } });
  const people = Object.values(ppl).map(p => ({ ...p, rest: p.lent - p.back })).sort((a, b) => b.rest - a.rest || (b.last || '').localeCompare(a.last || ''));
  const m = todayISO().slice(0, 7);
  const monthExp = R.filter(r => r.t === 'exp' && (r.date || '').slice(0, 7) === m).reduce((a, r) => a + (+r.amount || 0), 0);
  const deps = Object.values(dpl).map(p => ({ ...p, rest: p.lent - p.back })).sort((a, b) => b.rest - a.rest || (b.last || '').localeCompare(a.last || ''));
  const held = deps.reduce((a, p) => a + Math.max(0, p.rest), 0);
  return { R, cash, people, owed: people.reduce((a, p) => a + Math.max(0, p.rest), 0), monthExp, deps, held, mine: cash - held };
}
const meOpen = () => S.meUntil && Date.now() < S.meUntil;
function vPriv() {
  if (!S.ready.priv) return '<div class="empty">جاري التحميل…</div>';
  if (!S.priv || !S.priv.pin) return vMeSetup();
  if (!meOpen()) return vMeLock();
  S.meUntil = Date.now() + ME_IDLE;
  const c = meCalc(), f = S.meF = S.meF || { t: '', q: '', m: '' };
  const q = norm(f.q || '');
  const list = [...c.R].filter(r => (!f.t || r.t === f.t) && (!f.m || (r.date || '').slice(0, 7) === f.m) && (!q || norm([r.person, r.cat, r.note].join(' ')).includes(q)))
    .sort((a, b) => (b.date || '').localeCompare(a.date || '') || (b.at || 0) - (a.at || 0));
  const months = [...new Set(c.R.map(r => (r.date || '').slice(0, 7)).filter(Boolean))].sort().reverse();
  return `<div class="me">
  <section class="mehero"><div class="mehero-t"><span class="pjkick">🔐 خاص بيك بس</span><h1>حسابي الخاص</h1><p>مصروفاتك، والفلوس اللي معاك، والسلف اللي ليك عند الناس، والأمانات اللي الناس سايباها عندك. ومالوش أي علاقة بحسابات الشركة.</p>
    <div class="mebtns">${Object.entries(ME_T).filter(([k]) => k !== 'open').map(([k, [i, n]]) => `<a class="mebtn ${k}" onclick="App.meNew('${k}')"><i>${i}</i>${n}</a>`).join('')}</div></div>
   <div class="mestats"><div class="big"><small>الفلوس اللي معايا دلوقتي</small><b class="${c.cash < 0 ? 'r' : ''}">${meM(c.cash)}</b>${c.held ? `<span>منها أمانات لناس ${pjN(meF3(c.held))} — والباقي بتاعك ${pjN(meF3(c.mine))}</span>` : ''}</div>
    <div><small>سلف ليا عند الناس</small><b class="o">${meM(c.owed)}</b><span>${c.people.filter(p => p.rest > 0).length} شخص</span></div>
    <div><small>أمانات عندي لناس</small><b class="p">${meM(c.held)}</b><span>${c.deps.filter(p => p.rest > 0).length} شخص</span></div>
    <div><small>مصروفات الشهر ده</small><b class="r">${meM(c.monthExp)}</b></div>
    <a class="pjbtn ghost sm melock" onclick="App.meLock()">🔒 قفل</a><a class="pjbtn ghost sm" onclick="App.meSettings()">⚙️ الإعدادات</a></div></section>
  <div class="pjsec"><div class="pjsec-h"><h3>🤝 السلف اللي ليا عند الناس</h3><em>${meM(c.owed)}</em></div>
   ${c.people.length ? `<div class="meppl">${c.people.map(p => `<a class="meper ${p.rest <= 0 ? 'done' : ''}" onclick="App.mePerson('${esc(p.name)}')"><span class="pjavb">${esc(String(p.name).trim().slice(0, 1))}</span><div><b>${esc(p.name)}</b><small>اتسلف ${pjN(meF3(p.lent))} · رجّع ${pjN(meF3(p.back))}</small></div><em>${p.rest > 0 ? meM(p.rest) : '✓ خالص'}</em></a>`).join('')}</div>` : '<div class="pjempty">مفيش سلف متسجلة — دوس «🤝 سلفة لحد»</div>'}</div>
  <div class="pjsec"><div class="pjsec-h"><h3>📥 أمانات عندي لناس</h3><em>${meM(c.held)}</em></div>
   ${c.deps.length ? `<div class="meppl">${c.deps.map(p => `<a class="meper dep ${p.rest <= 0 ? 'done' : ''}" onclick="App.mePerson('${esc(p.name)}','dep')"><span class="pjavb">${esc(String(p.name).trim().slice(0, 1))}</span><div><b>${esc(p.name)}</b><small>ساب ${pjN(meF3(p.lent))} · رجّعتله ${pjN(meF3(p.back))}</small></div><em>${p.rest > 0 ? meM(p.rest) : '✓ اترجعت'}</em></a>`).join('')}</div>` : '<div class="pjempty">مفيش أمانات متسجلة — دوس «📥 أمانة سابها حد عندي»</div>'}</div>
  <div class="pjsec"><div class="pjsec-h"><h3>📋 كل الحركات</h3><em>${list.length} حركة</em></div>
   <div class="mefil"><select onchange="App.meF('t',this.value)"><option value="">كل الأنواع</option>${Object.entries(ME_T).map(([k, [i, n]]) => `<option value="${k}" ${f.t === k ? 'selected' : ''}>${i} ${n}</option>`).join('')}</select>
    <select onchange="App.meF('m',this.value)"><option value="">كل الشهور</option>${months.map(m => `<option value="${m}" ${f.m === m ? 'selected' : ''}>${m.slice(5)}/${m.slice(0, 4)}</option>`).join('')}</select>
    <div class="qkpick"><i>🔎</i><input placeholder="دوّر باسم أو بند أو ملاحظة…" value="${esc(f.q)}" oninput="App.meF('q',this.value,1)"></div></div>
   ${list.length ? `<div class="pjtbl"><table><thead><tr><th>التاريخ</th><th>النوع</th><th>التفاصيل</th><th class="n">المبلغ</th></tr></thead><tbody>${list.map(r => { const [i, n, cl] = ME_T[r.t] || ['', r.t, '']; const plus = ['in', 'back', 'open', 'dep'].includes(r.t);
     return `<tr onclick="App.meEdit('${r.id}')"><td class="nw">${pjD(r.date)}</td><td class="nw"><span class="metag ${cl}">${i} ${n}</span></td><td class="w"><b>${esc(r.person || r.cat || '')}</b>${r.note ? `<small class="mut"> — ${esc(r.note)}</small>` : ''}</td><td class="n ${plus ? 'g' : 'r'}">${plus ? '+' : '−'} ${meM(r.amount)}</td></tr>`; }).join('')}</tbody></table></div>` : '<div class="pjempty">مفيش حركات</div>'}</div></div>`;
}
function vMeSetup() {
  return `<div class="pjlock"><div class="pjlock-card"><div class="pjlock-ic">🔐</div><h2>حسابي الخاص</h2><p>اعمل رقم سري لحسابك الخاص. الحساب ده بيبان ليك انت بس، ومالوش أي علاقة بحسابات الشركة.</p>
   <input id="mePin1" type="password" inputmode="numeric" maxlength="8" placeholder="الرقم السري (4 أرقام أو أكتر)">
   <input id="mePin2" type="password" inputmode="numeric" maxlength="8" placeholder="اكتبه تاني للتأكيد">
   <label class="f"><span>العملة</span><select id="meCur"><option>جنيه</option><option>دينار</option><option>ريال</option><option>دولار</option></select></label>
   <a class="pjbtn gold" onclick="App.meSetPin()">حفظ وافتح الحساب</a></div></div>`;
}
function vMeLock() {
  return `<div class="pjlock"><div class="pjlock-card"><div class="pjlock-ic">🔒</div><h2>حسابي الخاص</h2><p>اكتب الرقم السري</p>
   <input id="mePin" type="password" inputmode="numeric" maxlength="8" placeholder="••••" onkeydown="if(event.key==='Enter')App.meUnlock()" autofocus>
   <a class="pjbtn gold" onclick="App.meUnlock()">فتح</a>${forgotPinHtml('me')}</div></div>`;
}
async function meSave(fn) {
  const uid = S.auth.uid, now = Date.now();
  await DB.txn(async t => { const x = await t.get('priv', uid); const d = x ? { ...x } : { rows: [] }; delete d.id; d.rows = [...(d.rows || [])]; fn(d); t.set('priv', uid, { ...d, at: now }); });
}

// ================== التأمين: محاولات غلط + نسيت الرقم السري + نسخة كاملة ==================
const BK_COLS = ['entries', 'accounts', 'installments', 'instPayments', 'receipts', 'obligations', 'plotsdb', 'office_tx', 'office_emp', 'office_docs', 'office_pay', 'office_ph', 'entries_hist', 'counters', 'meta'];
const BK_NAMES = { entries: 'القيود', accounts: 'الحسابات', installments: 'الأقساط', instPayments: 'دفعات الأقساط', receipts: 'سندات القبض', obligations: 'الالتزامات', plotsdb: 'قطع الشراكة والمشاريع', office_tx: 'خزنة المكتب', office_emp: 'الموظفين', office_docs: 'مستندات الموظفين', office_pay: 'المرتبات', office_ph: 'دليل التليفون', entries_hist: 'سجل التعديلات', counters: 'العدادات', meta: 'إعدادات' };
Object.assign(ACT, { pin_lock: 'رقم سري اتكتب غلط 5 مرات', pin_reset: 'رقم سري جديد (نسيت الرقم)', restore: 'استرجاع نسخة كاملة' });
const TRY_MAX = 5, TRY_WAIT = 5 * 60000;
function tryState(k) { try { return JSON.parse(LS.getItem('tries_' + k) || 'null') || { n: 0, until: 0 }; } catch (e) { return { n: 0, until: 0 }; } }
function tryBlockedMsg(k) { const s = tryState(k); if (s.until && Date.now() < s.until) { const m = Math.ceil((s.until - Date.now()) / 60000); return `الرقم السري اتكتب غلط ${TRY_MAX} مرات. استنى ${m} دقيقة وجرّب تاني`; } return ''; }
function tryFail(k, label) {
  const s = tryState(k); if (s.until && Date.now() >= s.until) { s.n = 0; s.until = 0; }
  s.n++; let msg;
  if (s.n >= TRY_MAX) { s.until = Date.now() + TRY_WAIT; s.n = 0; msg = `اتكتب غلط ${TRY_MAX} مرات، فاتقفل 5 دقايق`; if (label) log('pin_lock', label); }
  else msg = `الرقم السري غلط، فاضل ${TRY_MAX - s.n} ${TRY_MAX - s.n > 2 ? 'محاولات' : 'محاولة'}`;
  try { LS.setItem('tries_' + k, JSON.stringify(s)); } catch (e) { } return msg;
}
function tryOk(k) { try { LS.removeItem('tries_' + k); } catch (e) { } }
const meTryKey = () => 'me_' + (S.auth ? S.auth.uid : '');

function bkSheet(wb, name, rows, used) {
  if (!rows || !rows.length) return;
  const flat = rows.map(r => { const o = {}; Object.entries(r).forEach(([k, v]) => { if (v == null || k === '_void') return; if (typeof v === 'object') v = JSON.stringify(v); if (typeof v === 'string' && v.length > 500) v = v.slice(0, 40) + '… (صورة أو ملف — موجود كامل في ملف JSON)'; o[k] = v; }); return o; });
  const keys = Object.keys(flat.reduce((a, o) => Object.assign(a, o), {}));
  const ws = XLSX.utils.json_to_sheet(flat, { header: keys });
  ws['!cols'] = keys.map(k => ({ wch: Math.min(60, Math.max(10, k.length + 2, ...flat.slice(0, 300).map(o => String(o[k] == null ? '' : o[k]).length + 2))) }));
  let n = name.replace(/[\[\]:*?\/\\]/g, ' ').slice(0, 31), i = 2; while (used.has(n)) n = (name.slice(0, 27) + ' ' + i++).slice(0, 31); used.add(n);
  XLSX.utils.book_append_sheet(wb, ws, n);
}
function forgotPinHtml(kind) { return `<a class="pjforgot" onclick="App.forgotPin('${kind}')">نسيت الرقم السري؟</a>`; }
function autoBackupCard() {
  const a = S.meta.auto;
  if (!a || !a.at) return `<div class="card"><h2><span class="dot" style="background:#0ea5e9"></span>النسخة التلقائية اليومية</h2><p style="line-height:1.9">لسه ما اتفعلتش. أول ما تتفعل، هتتعمل نسخة كاملة كل يوم لوحدها وتتحفظ في مستودع خاص على GitHub.</p></div>`;
  const age = Date.now() - a.at, ok = a.ok !== false && age < 2 * 86400000;
  return `<div class="card"><h2><span class="dot" style="background:${ok ? '#16a34a' : '#dc2626'}"></span>النسخة التلقائية اليومية</h2>
   <div class="kv"><span>آخر نسخة</span><b>${fmtDT(a.at)}</b><span>الحالة</span><b style="color:${ok ? '#16a34a' : '#dc2626'}">${ok ? '✅ شغالة' : '⚠️ واقفة — لازم تتراجع'}</b>${a.docs ? `<span>اتحفظ</span><b>${plf(a.docs)} سجل</b>` : ''}</div>
   <p class="mut sm" style="margin-top:8px">بتتعمل لوحدها كل يوم الفجر، وبتتحفظ في مستودع خاص على GitHub اسمه mawazen-backup. كل يوم بيتحفظ لوحده.</p></div>`;
}


// ================== Actions ==================
const App = {
  async login() {
    const u = normUser($('#aUser').value), p = $('#aPass').value; $('#aErr').textContent = '';
    S.pendingPw = p;
    try { await DB.signIn(userEmail(u), p); } catch (e) { $('#aErr').textContent = authErr(e); }
  },
  async register() {
    const name = $('#aName').value.trim(), u = normUser($('#aUser').value), p = $('#aPass').value; $('#aErr').textContent = '';
    if (!/^[a-z0-9._-]{3,30}$/.test(u)) { $('#aErr').textContent = 'اسم المستخدم بالإنجليزي أو أرقام، من 3 حروف على الأقل ومن غير مسافات'; return; }
    S.pendingProfile = { name }; S.pendingPw = p;
    try { await DB.signUp(userEmail(u), p); } catch (e) { $('#aErr').textContent = authErr(e); }
  },
  async logout() { unsubAll(); try { await DB.signOut(); } catch (e) { } location.hash = ''; },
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
  async voidEntry(id) { const lp = S.pays.find(p => entryIdOf(p) === id && !isVoid(p)); if (lp) return App.payVoid(lp.id); const lr = S.recs.find(r => entryIdOf(r) === id && !isVoid(r)); if (lr) return App.recVoid(lr.id); const e = S.entries.find(x => x.id === id); if (!await confirmD(`تلغي القيد رقم <b>${e.qn}</b>؟<br>القيد مش هيتمسح، هيتعلّم «ملغي» ومش هيتحسب في الأرصدة، وتقدر ترجّعه بعدين.`, 'إلغاء القيد', true)) return; try { await DB.update('entries', id, { status: 'void', voidAt: Date.now(), voidBy: S.auth.uid, updatedAt: Date.now() }); log('entry_void', `قيد ${e.qn} — ${e.memo}`, id); toast('اتلغى القيد ' + e.qn, 'ok'); } catch (x) { toast(authErr(x), 'bad'); } },
  async restoreEntry(id) { if (S.pays.some(p => entryIdOf(p) === id) || S.recs.some(r => entryIdOf(r) === id)) return toast('القيد ده مربوط بسند قبض ملغي. سجّل الدفعة أو السند من جديد بدل ما ترجّعه.', 'bad', 7000); const e = S.entries.find(x => x.id === id); try { await DB.update('entries', id, { status: 'active', updatedAt: Date.now() }); log('entry_restore', `قيد ${e.qn}`, id); toast('رجع القيد ' + e.qn, 'ok'); } catch (x) { toast(authErr(x), 'bad'); } },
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
  // ---- الأقساط وسند القبض ----
  instEdit(id) {
    const i = S.inst.find(x => x.id === id); if (!i) return; const ad = isAdmin() && !i.Paid;
    modal(`<div class="ftitle" style="margin:-26px -26px 16px;border-radius:22px 22px 0 0">${ad ? 'تعديل القسط' : 'ملاحظة على القسط'}</div><p class="mut">${esc(i.Customer)} - القسط رقم ${i.InstNo} - ${esc(i.Unit || '')} - ${esc(i.MainAcc)}</p><div class="pyform">
     ${ad ? `<div class="pyr"><span>تاريخ الاستحقاق</span><input id="ieD" type="date" value="${esc(i.DueDate || '')}"></div><div class="pyr"><span>مبلغ القسط</span><input id="ieA" type="number" min="0" step="any" value="${+i.Amount || 0}"></div>${+i.PaidAmount ? `<div class="pyr"><span>المدفوع منه</span><div class="ro num">${fmt(i.PaidAmount)}</div></div>` : ''}` : ''}
     <div class="pyr"><span>ملاحظات</span><textarea id="ieN" rows="3" maxlength="255">${esc(i.Notes || '')}</textarea></div>
    </div><div class="row" style="justify-content:flex-end;margin-top:16px"><a class="btn w" onclick="closeModal()">إغلاق</a><a class="btn p" onclick="App.instEditSave('${id}')">حفظ</a></div>`);
  },
  async instEditSave(id) {
    const i = S.inst.find(x => x.id === id); if (!i) return; const upd = {}; const ch = [];
    const n = ($('#ieN').value || '').trim().slice(0, 255); if (n !== (i.Notes || '')) { upd.Notes = n; ch.push('الملاحظة'); }
    if ($('#ieD')) {
      const dd = $('#ieD').value, a = r2($('#ieA').value), pa = +i.PaidAmount || 0;
      if (!/^\d{4}-\d{2}-\d{2}$/.test(dd)) return toast('اكتب التاريخ صح', 'bad');
      if (!(a > 0)) return toast('المبلغ لازم يكون أكبر من صفر', 'bad');
      if (a < pa) return toast(`المبلغ مينفعش يقل عن المدفوع (${fmt(pa)})`, 'bad');
      if (dd !== i.DueDate) { upd.DueDate = dd; ch.push('الاستحقاق ' + fmtDate(i.DueDate) + ' ← ' + fmtDate(dd)); }
      if (a !== r2(i.Amount)) { upd.Amount = a; if (a === r2(pa)) upd.Paid = true; ch.push('المبلغ ' + fmt(i.Amount) + ' ← ' + fmt(a)); }
    }
    if (!ch.length) return closeModal();
    upd.updatedAt = Date.now();
    try { await DB.update('installments', id, upd); closeModal(); log('inst_edit', `${i.Customer} — القسط ${i.InstNo}: ${ch.join('، ')}`, id); toast('✅ اتحفظ', 'ok', 2000); } catch (e) { toast(authErr(e), 'bad'); }
  },
  // تسجيل دفعة قسط (frmInstPay)
  payOpen(id) {
    const i = S.inst.find(x => x.id === id); if (!i) return; if (i.Paid) return toast('القسط ده مدفوع بالكامل.', 'bad');
    const rem = remOf(i);
    const row = (l, v) => `<div class="pyr"><span>${l}</span>${v}</div>`;
    modal(`<div class="ftitle" style="margin:-26px -26px 16px;border-radius:22px 22px 0 0">تسجيل دفعة قسط</div><div class="pyform">
     ${row('العميل / القسط', `<div class="ro">${esc(i.Customer)} - القسط رقم ${i.InstNo} - ${esc(i.Unit || '')} - ${esc(i.MainAcc)}</div>`)}
     ${row('تاريخ الاستحقاق', `<div class="ro">${fmtDate(i.DueDate)}</div>`)}
     ${row('مبلغ القسط', `<div class="ro num">${fmt(i.Amount)}</div>`)}
     ${row('المدفوع قبل كده', `<div class="ro num">${fmt(+i.PaidAmount || 0)}</div>`)}
     ${row('الباقي من القسط', `<div class="ro num"><b>${fmt(rem)}</b></div>`)}
     ${row('المبلغ المدفوع دلوقتي', `<input id="pyAmt" type="number" inputmode="decimal" min="0" step="any" value="${rem}" class="big">`)}
     ${row('تاريخ الدفع', `<input id="pyDate" type="date" value="${todayISO()}">`)}
     ${row('الحساب المدين (اتحط فين)', `<select id="pyDeb">${optList(subsFor(i.MainAcc), WALLET, false)}</select>`)}
     ${row('طريقة الدفع', `<select id="pyMeth">${optList(RMETHODS, 'كاش', false)}</select>`)}
     ${row('ملاحظة', `<input id="pyNote">`)}
     ${row('طباعة سند قبض', `<label class="chk"><input id="pyPrt" type="checkbox" checked> اطبع السند بعد التسجيل</label>`)}
    </div><div class="row" style="justify-content:flex-end;margin-top:16px"><a class="btn w" onclick="closeModal()">إغلاق</a><a class="btn p" id="pyGo" onclick="App.payDo('${id}')">تسجيل الدفعة</a></div>`);
    const m = $('#modal .modal'); if (m) m.style.maxWidth = '640px';
  },
  async payDo(id) {
    const i = S.inst.find(x => x.id === id); if (!i) return;
    const amt = r2($('#pyAmt').value), date = $('#pyDate').value, dSub = $('#pyDeb').value || WALLET, method = $('#pyMeth').value, note = ($('#pyNote').value || '').trim(), prt = $('#pyPrt').checked;
    if (!(amt > 0)) return toast('اكتب المبلغ المدفوع (أكبر من صفر).', 'bad');
    if (!/^\d{4}-\d{2}-\d{2}$/.test(date)) return toast('اكتب تاريخ الدفع صح.', 'bad');
    const rem = remOf(i);
    if (amt > rem) return toast(`المبلغ (${fmt(amt)}) أكبر من الباقي من القسط (${fmt(rem)}).<br>لو العميل دفع أكتر، سجّل الباقي دفعة لوحدها على القسط اللي بعده.`, 'bad', 8000);
    const full = amt === rem, prev = +i.PaidAmount || 0;
    const forWhat = (full && !prev ? 'سداد القسط رقم ' : full ? 'سداد باقي القسط رقم ' : 'دفعة من القسط رقم ') + i.InstNo + ' - ' + (i.Unit || '') + ' - ' + i.MainAcc;
    const memo = forWhat + ' - ' + i.Customer;
    if (!await confirmD(`هيتسجل قيد جديد رقم <b>${nextQn()}</b> بتاريخ <b>${fmtDate(date)}</b><br><br>مدين: ${esc(i.MainAcc)} / ${esc(dSub)} <b class="num">${fmt(amt)}</b><br>دائن: ${esc(i.MainAcc)} / ${esc(i.Customer)} <b class="num">${fmt(amt)}</b><br><br>البيان: ${esc(forWhat)}<br>${full ? 'القسط هيبقى <b>مدفوع بالكامل</b>.' : 'الباقي من القسط بعد الدفعة: <b class="num">' + fmt(r2(rem - amt)) + '</b>'}<br><br>موافق؟`, 'تسجيل الدفعة')) return App.payOpen(id);
    const t0 = toast('⏳ جاري التسجيل…', '', 0);
    try {
      const now = Date.now(), by = S.auth.uid, byName = S.me.name;
      const res = await DB.txn(async t => {
        const cs = await t.get('counters', 'entries'); const cur = await t.get('installments', id);
        const remNow = remOf(cur); if (cur.Paid || amt > remNow + 0.001) throw new Error('rem');
        const qn = (cs && cs.next) || nextQn(); const eid = DB.newId('entries'), rid = DB.newId('receipts'), pid = DB.newId('instPayments');
        const lines = [{ date, main: cur.MainAcc, sub: dSub, memo, pay: method, dr: amt, cr: 0 }, { date, main: cur.MainAcc, sub: cur.Customer, memo, pay: method, dr: 0, cr: amt }];
        t.set('counters', 'entries', { next: qn + 1 });
        t.set('entries', eid, { qn, date, memo, pay: method, lines, status: 'active', kind: 'inst', receiptId: rid, createdAt: now, createdBy: by, createdByName: byName });
        t.set('receipts', rid, { RecNo: qn, qn, entryId: eid, RecDate: date, FromName: cur.Customer, Amount: amt, AmountWords: tafqeet(amt, CUR), ForWhat: forWhat, CurrencyName: CUR, PayMethod: method, Receiver: RECEIVER, instId: id, DebitMain: cur.MainAcc, DebitSub: dSub, CreditMain: cur.MainAcc, CreditSub: cur.Customer, status: 'active', createdAt: now, createdBy: by });
        t.set('instPayments', pid, { instId: id, PayDate: date, Amount: amt, entryId: eid, receiptId: rid, Notes: note, qn, status: 'active', createdAt: now, createdBy: by });
        const newPaid = r2((+cur.PaidAmount || 0) + amt); const upd = { PaidAmount: newPaid, PaidDate: date, entryId: eid, qn, updatedAt: now };
        if (r2(newPaid) >= r2(cur.Amount)) upd.Paid = true;
        if (note) upd.Notes = ((cur.Notes ? cur.Notes + ' | ' : '') + note).slice(0, 255);
        t.update('installments', id, upd);
        return { qn, rid };
      });
      t0.remove(); closeModal(); log('inst_pay', `قيد وسند ${res.qn} — ${forWhat} — ${i.Customer} — ${fmt(amt)}`, res.rid);
      toast(`✅ اتسجل القيد رقم ${res.qn} واتعمل سند القبض بنفس الرقم.`, 'ok', 6000);
      if (prt) setTimeout(() => App.printReceipt(res.rid), 400);
    } catch (e) { t0.remove(); toast(e.message === 'rem' ? 'القسط اتغير من جهاز تاني. افتح الدفعة تاني.' : authErr(e), 'bad', 7000); }
  },
  payList(id) {
    const i = S.inst.find(x => x.id === id); if (!i) return;
    const ps = S.pays.filter(p => payInst(p) === id).sort((a, b) => (a.PayDate || '').localeCompare(b.PayDate || ''));
    modal(`<h2>دفعات القسط ${i.InstNo} — ${esc(i.Customer)}</h2><p class="mut">${esc(i.Unit || '')} - ${esc(i.MainAcc)} · مبلغ القسط ${fmt(i.Amount)} · المدفوع ${fmt(+i.PaidAmount || 0)} · الباقي ${fmt(remOf(i))}</p>
     <div class="tw"><table class="t"><thead><tr><th>التاريخ</th><th class="n">المبلغ</th><th>رقم القيد/السند</th><th>ملاحظة</th><th></th></tr></thead><tbody>
     ${ps.map(p => { const rid = payRec(p); const rc = rid && S.recs.find(x => x.id === rid); const v = isVoid(p); return `<tr class="${v ? 'void' : ''}"><td class="nw">${fmtDate(p.PayDate)}</td><td class="n num">${fmt(p.Amount)}</td><td>${p.qn || ''}${v ? ' <span class="pill rd">ملغي</span>' : ''}</td><td class="wrap">${esc(p.Notes || '')}</td><td class="nw">${!v && rc ? `<a class="abtn sm" onclick="App.printReceipt('${rc.id}')">🖨️ السند</a>` : ''}${!v && !rc ? '<span class="mut sm">من غير سند</span>' : ''}${!v && isAdmin() ? ` <a class="abtn sm d" onclick="App.payVoid('${p.id}')">🚫 إلغاء الدفعة</a>` : ''}</td></tr>`; }).join('') || '<tr><td colspan="5" class="empty">مفيش دفعات متسجلة</td></tr>'}
     </tbody></table></div><div class="row" style="justify-content:flex-end;margin-top:14px"><a class="btn w" onclick="closeModal()">إغلاق</a></div>`);
    const m = $('#modal .modal'); if (m) m.style.maxWidth = '760px';
  },
  // إلغاء دفعة: بيلغي القيد والسند ويرجّع القسط زي ما كان (المدير بس)
  async payVoid(pid) {
    const p = S.pays.find(x => x.id === pid); if (!p || isVoid(p)) return; const iid = payInst(p), i = S.inst.find(x => x.id === iid); const eid = entryIdOf(p), rid = payRec(p);
    const e = eid && S.entries.find(x => x.id === eid);
    if (!await confirmD(`تلغي دفعة <b class="num">${fmt(p.Amount)}</b> بتاريخ ${fmtDate(p.PayDate)} من القسط ${i ? i.InstNo : ''} — ${esc(i ? i.Customer : '')}؟<br><br>• القيد رقم ${p.qn || (e && e.qn) || ''} هيتعلّم «ملغي» ومش هيتحسب في الأرصدة.<br>• ${rid ? 'سند القبض هيتعلّم «ملغي».' : 'الدفعة دي مالهاش سند.'}<br>• المبلغ هيرجع باقي على القسط.<br><br>مفيش حاجة بتتمسح نهائي.`, 'إلغاء الدفعة', true)) return;
    try {
      const now = Date.now(), by = S.auth.uid;
      await DB.txn(async t => {
        const cur = await t.get('installments', iid); const pp = await t.get('instPayments', pid); if (!pp || isVoid(pp)) throw new Error('done');
        const others = S.pays.filter(x => payInst(x) === iid && x.id !== pid && !isVoid(x)).map(x => x.PayDate).sort();
        const newPaid = r2(Math.max(0, (+cur.PaidAmount || 0) - (+pp.Amount || 0)));
        t.update('instPayments', pid, { status: 'void', voidAt: now, voidBy: by });
        if (rid) t.update('receipts', rid, { status: 'void', voidAt: now, voidBy: by });
        if (eid && e) t.update('entries', eid, { status: 'void', voidAt: now, voidBy: by, updatedAt: now });
        t.update('installments', iid, { PaidAmount: newPaid, Paid: false, PaidDate: others.length ? others[others.length - 1] : null, updatedAt: now });
      });
      closeModal(); log('pay_void', `قيد ${p.qn || ''} — ${i ? i.Customer + ' القسط ' + i.InstNo : ''} — ${fmt(p.Amount)}`, pid); toast('✅ اتلغت الدفعة ورجع المبلغ على القسط', 'ok');
    } catch (x) { toast(x.message === 'done' ? 'الدفعة دي اتلغت قبل كده' : authErr(x), 'bad'); }
  },
  // خطة أقساط جديدة (frmInstPlan)
  planOpen() {
    const d = D();
    modal(`<div class="ftitle" style="margin:-26px -26px 16px;border-radius:22px 22px 0 0">خطة أقساط جديدة</div><div class="pyform">
     <div class="pyr"><span>العميل</span><select id="plC">${optList(custList(), '')}</select></div>
     <div class="pyr"><span>القطعة (الحساب الرئيسي)</span><select id="plM">${optList(d.mains, '')}</select></div>
     <div class="pyr"><span>الوحدة</span><input id="plU" placeholder="مثال: دوبلكس 3"></div>
     <div class="pyr"><span>عدد الأقساط</span><input id="plN" type="number" min="1" step="1"></div>
     <div class="pyr"><span>مبلغ القسط</span><input id="plA" type="number" min="0" step="any"></div>
     <div class="pyr"><span>مبلغ آخر قسط (لو مختلف)</span><input id="plL" type="number" min="0" step="any"></div>
     <div class="pyr"><span>تاريخ أول قسط</span><input id="plF" type="date"></div>
     <div class="pyr"><span>كل كام شهر</span><input id="plE" type="number" min="1" step="1"></div>
    </div><div class="row" style="justify-content:flex-end;margin-top:16px"><a class="btn w" onclick="closeModal()">إغلاق</a><a class="btn p" onclick="App.planSave()">عمل الخطة</a></div>`);
  },
  async planSave() {
    const cust = $('#plC').value, main = $('#plM').value, unit = $('#plU').value.trim(), n = parseInt($('#plN').value, 10), amt = r2($('#plA').value), lastRaw = $('#plL').value, d0 = $('#plF').value, m = parseInt($('#plE').value, 10);
    if (!cust || !main || !n || !amt || !d0 || !m) return toast('لازم تكمل الخانات: العميل والقطعة وعدد الأقساط ومبلغ القسط وتاريخ أول قسط وكل كام شهر.', 'bad', 6000);
    if (n < 1 || amt <= 0 || m < 1) return toast('عدد الأقساط ومبلغ القسط وعدد الشهور لازم يكونوا أكبر من صفر.', 'bad');
    const last = lastRaw ? r2(lastRaw) : amt; if (!(last > 0)) return toast('مبلغ آخر قسط لازم يكون أكبر من صفر.', 'bad');
    if (S.inst.some(i => i.Customer === cust && (i.Unit || '') === unit)) return toast('فيه خطة أقساط متسجلة قبل كده للعميل ده على نفس الوحدة.', 'bad');
    const lastDate = addMonths(d0, (n - 1) * m);
    if (!await confirmD(`هيتعمل <b>${n}</b> قسط للعميل: <b>${esc(cust)}</b><br>أول قسط: ${fmtDate(d0)} &nbsp; آخر قسط: ${fmtDate(lastDate)}<br>الإجمالي: <b class="num">${fmt((n - 1) * amt + last)}</b><br><br>موافق؟`, 'عمل الخطة')) return;
    try {
      const now = Date.now(), ops = [];
      for (let k = 1; k <= n; k++) ops.push({ op: 'set', c: 'installments', id: DB.newId('installments'), data: { Customer: cust, MainAcc: main, Unit: unit, InstNo: k, DueDate: addMonths(d0, (k - 1) * m), Amount: k === n ? last : amt, Paid: false, PaidAmount: 0, PaidDate: null, Notes: '', createdAt: now, createdBy: S.auth.uid } });
      await DB.batch(ops); closeModal(); log('plan_add', `${cust} — ${unit} — ${main}: ${n} قسط بإجمالي ${fmt((n - 1) * amt + last)}`); toast('✅ اتعملت خطة الأقساط.', 'ok'); S.f.iCust = cust; render();
    } catch (e) { toast(authErr(e), 'bad'); }
  },
  // سند قبض حر (frmReceipt)
  rcWords() { const w = $('#rcWords'); if (w) w.textContent = tafqeet(S.rc.amt, S.rc.cur); },
  rcFrom(v) { S.rc.from = v; if (v && !S.rc.cSub) { S.rc.cSub = v; render(); } },
  rcCSub(v) { S.rc.cSub = v; if (!S.rc.from.trim()) { S.rc.from = v; const f = $('#rcFrom'); if (f) f.value = v; } },
  async recSave(prt) {
    const r = S.rc, d = D(); const from = (r.from || '').trim(), forWhat = (r.forWhat || '').trim(), amt = r2(r.amt);
    if (!/^\d{4}-\d{2}-\d{2}$/.test(r.date || '')) return toast('اكتب التاريخ صح.', 'bad');
    if (!from || !forWhat) return toast('لازم تختار «استلمنا من السيد» وتكتب «وذلك مقابل».', 'bad');
    if (!d.subs.includes(from)) return toast('«استلمنا من السيد» لازم يتختار من القايمة. لو الاسم مش موجود، ضيفه الأول من شاشة «الحسابات».', 'bad', 7000);
    if (!(amt > 0)) return toast('اكتب المبلغ (أكبر من صفر).', 'bad');
    if (!r.dMain || !r.dSub || !r.cMain || !r.cSub) return toast('لازم تختار الحساب المدين والحساب الدائن (الرئيسي والفرعي).', 'bad');
    if (!d.mains.includes(r.dMain) || !d.mains.includes(r.cMain) || !d.subs.includes(r.dSub) || !d.subs.includes(r.cSub)) return toast('الحسابات لازم تتختار من القائمة.', 'bad');
    if (r.dMain === r.cMain && r.dSub === r.cSub) return toast('الحساب المدين والدائن مينفعش يبقوا نفس الحساب.', 'bad');
    if (!await confirmD(`هيتحفظ سند قبض وقيد رقم <b>${nextQn()}</b> بتاريخ <b>${fmtDate(r.date)}</b><br><br>من: ${esc(from)}<br>المبلغ: <b class="num">${fmt(amt)}</b><br>مقابل: ${esc(forWhat)}<br><br>مدين: ${esc(r.dMain)} / ${esc(r.dSub)}<br>دائن: ${esc(r.cMain)} / ${esc(r.cSub)}<br><br>موافق؟`, 'حفظ السند')) return;
    const t0 = toast('⏳ جاري الحفظ…', '', 0);
    try {
      const now = Date.now(), by = S.auth.uid, memo = 'سند قبض - ' + forWhat + ' - ' + from, cur = (r.cur || CUR).trim(), recv = (r.recv || '').trim();
      const res = await DB.txn(async t => {
        const cs = await t.get('counters', 'entries'); const qn = (cs && cs.next) || nextQn(); const eid = DB.newId('entries'), rid = DB.newId('receipts');
        t.set('counters', 'entries', { next: qn + 1 });
        t.set('entries', eid, { qn, date: r.date, memo, pay: r.method, lines: [{ date: r.date, main: r.dMain, sub: r.dSub, memo, pay: r.method, dr: amt, cr: 0 }, { date: r.date, main: r.cMain, sub: r.cSub, memo, pay: r.method, dr: 0, cr: amt }], status: 'active', kind: 'receipt', receiptId: rid, createdAt: now, createdBy: by, createdByName: S.me.name });
        t.set('receipts', rid, { RecNo: qn, qn, entryId: eid, RecDate: r.date, FromName: from, Amount: amt, AmountWords: tafqeet(amt, cur), ForWhat: forWhat, CurrencyName: cur, PayMethod: r.method, Receiver: recv, DebitMain: r.dMain, DebitSub: r.dSub, CreditMain: r.cMain, CreditSub: r.cSub, status: 'active', createdAt: now, createdBy: by });
        return { qn, rid };
      });
      t0.remove(); log('receipt_add', `سند ${res.qn} — ${from} — ${fmt(amt)} — ${forWhat}`, res.rid);
      Object.assign(S.rc, { from: '', amt: '', forWhat: '', cMain: '', cSub: '' }); render();
      toast(`✅ اتحفظ سند القبض رقم ${res.qn} واتسجل القيد في اليومية بنفس الرقم.`, 'ok', 6000);
      if (prt) setTimeout(() => App.printReceipt(res.rid), 400);
    } catch (e) { t0.remove(); toast(authErr(e), 'bad'); }
  },
  recReprint() { const v = $('#rcOld') && $('#rcOld').value; if (!v) return toast('اختار السند من القايمة الأول.', 'bad'); App.printReceipt(v); },
  printReceipt(rid) { const x = S.recs.find(r => r.id === rid); if (!x) return toast('السند مش موجود', 'bad'); const w = window.open('', '_blank'); if (!w) return toast('المتصفح منع فتح نافذة الطباعة. اسمح بالنوافذ المنبثقة للموقع.', 'bad', 7000); w.document.write(receiptHTML(x)); w.document.close(); },
  async recVoid(rid) {
    const x = S.recs.find(r => r.id === rid); if (!x || isVoid(x)) return;
    const p = S.pays.find(pp => payRec(pp) === rid && !isVoid(pp)); if (p) return App.payVoid(p.id);
    const eid = entryIdOf(x), e = eid && S.entries.find(q => q.id === eid);
    if (!await confirmD(`تلغي سند القبض رقم <b>${x.RecNo}</b> (${esc(x.FromName)} — <b class="num">${fmt(x.Amount)}</b>)؟<br><br>السند والقيد رقم ${e ? e.qn : x.RecNo} هيتعلّموا «ملغي» ومش هيتحسبوا في الأرصدة. مفيش حاجة بتتمسح نهائي.`, 'إلغاء السند', true)) return;
    try { const now = Date.now(), by = S.auth.uid; await DB.txn(async t => { t.update('receipts', rid, { status: 'void', voidAt: now, voidBy: by }); if (e) t.update('entries', eid, { status: 'void', voidAt: now, voidBy: by, updatedAt: now }); }); log('receipt_void', `سند ${x.RecNo} — ${x.FromName} — ${fmt(x.Amount)}`, rid); toast('✅ اتلغى السند والقيد', 'ok'); } catch (z) { toast(authErr(z), 'bad'); }
  },
  // ---- التقارير والالتزامات والتصنيف ----
  rptGo(k) { if (k === 'cust' && !F('rCust', '')) return toast('اختار العميل الأول.', 'bad'); if (k === 'plot') { const a = F('rFrom', ''), b = F('rTo', ''); if (a && b && a > b) return toast('تاريخ «من» لازم يكون قبل «إلى».', 'bad'); } location.hash = 'rpt/' + k; },
  rptXls() {
    const r = S.lastRpt; if (!r) return; if (typeof XLSX === 'undefined') return toast('مكتبة Excel لسه ما اتحملتش، جرّب تاني بعد ثانية.', 'bad');
    const aoa = [[CO_NAME], [r.title], ...r.sub.map(s => [s]), ['طُبع ' + fmtDate(Date.now())], []];
    rptTables(r.rows).forEach(t => { if (t.title) aoa.push([t.title]); if (t.head) aoa.push(t.head); t.rows.forEach(x => aoa.push(x.c.map(v => { const s = String(v ?? ''); return s !== '' && /^-?[\d,]+(\.\d+)?$/.test(s) ? +s.replace(/,/g, '') : s; }))); aoa.push([]); });
    const ws = XLSX.utils.aoa_to_sheet(aoa); const n = Math.max(...aoa.map(r => r.length));
    ws['!cols'] = Array.from({ length: n }, (_, i) => ({ wch: Math.min(70, Math.max(10, ...aoa.slice(5).map(r => String(r[i] ?? '').length + 2))) }));
    const wb = XLSX.utils.book_new(); wb.Workbook = { Views: [{ RTL: true }] }; XLSX.utils.book_append_sheet(wb, ws, 'التقرير');
    XLSX.writeFile(wb, r.title.replace(/[\\/:*?"<>|]/g, '-').slice(0, 60) + ' ' + todayISO() + '.xlsx');
  },
  async oblAdd() {
    const T = $('#obT').value.trim(), P = $('#obP').value.trim(), A = r2($('#obA').value), Dd = $('#obD').value, N = $('#obN').value.trim();
    if (!T) return toast('اكتب البيان (الالتزام ده إيه).', 'bad'); if (!(A > 0)) return toast('اكتب المبلغ (أكبر من صفر).', 'bad'); if (!/^\d{4}-\d{2}-\d{2}$/.test(Dd)) return toast('اكتب آخر ميعاد.', 'bad');
    try { await DB.set('obligations', DB.newId('obligations'), { Title: T, Party: P, Amount: A, DueDate: Dd, Done: false, Notes: N, status: 'active', createdAt: Date.now(), createdBy: S.auth.uid }); log('obl_add', `${T}${P ? ' - ' + P : ''} — ${fmt(A)} — ${fmtDate(Dd)}`); toast('✅ اتضاف الالتزام', 'ok'); render(); } catch (e) { toast(authErr(e), 'bad'); }
  },
  async oblDone(id, v) {
    const o = S.obl.find(x => x.id === id); if (!o) return;
    if (!await confirmD(v ? `تعلّم الالتزام «${esc(o.Title)}» (<b class="num">${fmt(o.Amount)}</b>) إنه <b>اتدفع</b>؟<br><span class="mut">ده مجرد علامة، مش بيعمل قيد. سجّل الدفع نفسه في «التسجيل اليومي».</span>` : `ترجّع الالتزام «${esc(o.Title)}» إنه لسه ما اتدفعش؟`, v ? 'اتدفع' : 'رجّعه')) return;
    try { await DB.update('obligations', id, v ? { Done: true, doneAt: todayISO(), doneBy: S.auth.uid, updatedAt: Date.now() } : { Done: false, doneAt: null, doneBy: null, updatedAt: Date.now() }); log('obl_done', `${o.Title} — ${fmt(o.Amount)}: ${v ? 'اتدفع' : 'رجع لسه'}`, id); toast('✅ اتحفظ', 'ok'); } catch (e) { toast(authErr(e), 'bad'); }
  },
  oblEdit(id) {
    const o = S.obl.find(x => x.id === id); if (!o) return;
    modal(`<div class="ftitle" style="margin:-26px -26px 16px;border-radius:22px 22px 0 0">تعديل الالتزام</div><div class="pyform">
     <div class="pyr"><span>البيان</span><input id="oeT" value="${esc(o.Title || '')}"></div><div class="pyr"><span>لمين</span><input id="oeP" value="${esc(o.Party || '')}"></div>
     <div class="pyr"><span>المبلغ</span><input id="oeA" type="number" min="0" step="any" value="${+o.Amount || 0}"></div><div class="pyr"><span>آخر ميعاد</span><input id="oeD" type="date" value="${esc(o.DueDate || '')}"></div>
     <div class="pyr"><span>ملاحظات</span><textarea id="oeN" rows="3">${esc(o.Notes || '')}</textarea></div></div>
     <div class="row" style="justify-content:flex-end;margin-top:16px"><a class="btn w" onclick="closeModal()">إغلاق</a><a class="btn p" onclick="App.oblEditSave('${id}')">حفظ</a></div>`);
  },
  async oblEditSave(id) {
    const o = S.obl.find(x => x.id === id); const T = $('#oeT').value.trim(), P = $('#oeP').value.trim(), A = r2($('#oeA').value), Dd = $('#oeD').value, N = $('#oeN').value.trim();
    if (!T || !(A > 0) || !/^\d{4}-\d{2}-\d{2}$/.test(Dd)) return toast('البيان والمبلغ وآخر ميعاد لازم يتكتبوا صح.', 'bad');
    try { await DB.update('obligations', id, { Title: T, Party: P, Amount: A, DueDate: Dd, Notes: N, updatedAt: Date.now() }); closeModal(); log('obl_edit', `${o.Title} — ${fmt(o.Amount)} ${fmtDate(o.DueDate)} ← ${T} — ${fmt(A)} ${fmtDate(Dd)}`, id); toast('✅ اتحفظ', 'ok'); } catch (e) { toast(authErr(e), 'bad'); }
  },
  async oblVoid(id) {
    const o = S.obl.find(x => x.id === id); if (!o) return;
    if (!await confirmD(`تلغي الالتزام «${esc(o.Title)}» (<b class="num">${fmt(o.Amount)}</b>)؟<br>مش هيظهر تاني ولا هيتحسب في السيولة. مفيش حاجة بتتمسح نهائي.`, 'إلغاء الالتزام', true)) return;
    try { await DB.update('obligations', id, { status: 'void', voidAt: Date.now(), voidBy: S.auth.uid, updatedAt: Date.now() }); log('obl_void', `${o.Title} — ${fmt(o.Amount)}`, id); toast('✅ اتلغى', 'ok'); } catch (e) { toast(authErr(e), 'bad'); }
  },
  async setCls(id, v) {
    const a = S.accounts.find(x => x.id === id); if (!a) return;
    try { await DB.update('accounts', id, { cls: v, updatedAt: Date.now() }); log('acc_cls', `${a.sub}: ${a.cls || 'من غير'} ← ${v || 'من غير'}`, id); toast('✅ اتحفظ التصنيف', 'ok', 1500); } catch (e) { toast(authErr(e), 'bad'); render(); }
  },
  // ملف للأكسس: نفس جداول وأعمدة موازن العقاريه.accdb
  toAccess() {
    if (typeof XLSX === 'undefined') return toast('مكتبة Excel لسه ما اتحملتش، جرّب تاني بعد ثانية.', 'bad');
    const dt = s => s ? new Date(s + 'T00:00:00') : null, d = D();
    const ents = [...d.active].sort((a, b) => (a.qn || 0) - (b.qn || 0));
    let nx = Math.max(0, ...S.entries.map(e => /^e\d+$/.test(e.id) ? +e.id.slice(1) : 0)) + 1;
    const eId = {}; ents.forEach(e => { eId[e.id] = /^e\d+$/.test(e.id) ? +e.id.slice(1) : nx++; });
    const ac1 = ents.map(e => ({ 'ID': eId[e.id], 'date': dt(e.date), 'qead num': String(e.qn), 'sheek num': e.pay || '', 'memo': e.memo || '' }));
    let lid = 1; const ac2 = []; ents.forEach(e => (e.lines || []).forEach(l => ac2.push({ 'ID': lid++, 'التاريخ': dt(l.date || e.date), 'ac manager': l.main || '', 'ac sub': l.sub || '', 'memo': l.memo || e.memo || '', 'sheek number': l.pay || '', 'sanad num': String(e.qn), 'debit': r2(l.dr) || null, 'credit': r2(l.cr) || null, 'head_id': eId[e.id] })));
    const acc = S.accounts.filter(a => !a.hidden).sort((a, b) => (+a.code || 0) - (+b.code || 0)).map(a => ({ 'الكود': +a.code || null, 'ac manager': a.main || '', 'ac sub': a.sub || '', 'hous number': a.plot || '', 'block': a.block || '', 'manteka': a.area || '', 'mohafza': a.gov || '', 'street': a.street || '', 'gadda': '', 'notes': a.notes || '', 'التصنيف': a.cls || '' }));
    const idn = (x, p) => new RegExp('^' + p + '\\d+$').test(x.id) ? +x.id.slice(p.length) : null;
    const seq = (arr, p) => { let n = Math.max(0, ...arr.map(x => idn(x, p) || 0)) + 1; const m = {}; arr.forEach(x => { m[x.id] = idn(x, p) || n++; }); return m; };
    const iId = seq(S.inst, 'i'), pays = S.pays.filter(x => !isVoid(x)), pId = seq(pays, 'i'), recs = S.recs.filter(x => !isVoid(x)), rId = seq(recs, 'r'), obls = oblActive(), oId = seq(obls, 'o');
    const hid = x => { const e = entryIdOf(x); return e && eId[e] ? eId[e] : null; };
    const tI = [...S.inst].sort(instSort).map(i => ({ 'ID': iId[i.id], 'Customer': i.Customer, 'MainAcc': i.MainAcc, 'Unit': i.Unit || '', 'InstNo': i.InstNo, 'DueDate': dt(i.DueDate), 'Amount': +i.Amount || 0, 'Paid': !!i.Paid, 'PaidDate': dt(i.PaidDate), 'HeadID': hid(i), 'Notes': i.Notes || '', 'PaidAmount': +i.PaidAmount || 0 }));
    const tP = pays.map(x => ({ 'ID': pId[x.id], 'InstID': iId[payInst(x)] || null, 'PayDate': dt(x.PayDate), 'Amount': +x.Amount || 0, 'HeadID': hid(x), 'ReceiptID': payRec(x) && rId[payRec(x)] ? rId[payRec(x)] : null, 'Notes': x.Notes || '' }));
    const tR = recs.sort((a, b) => (a.RecNo || 0) - (b.RecNo || 0)).map(x => ({ 'ID': rId[x.id], 'RecNo': x.RecNo, 'HeadID': hid(x), 'RecDate': dt(x.RecDate), 'FromName': x.FromName || '', 'Amount': +x.Amount || 0, 'AmountWords': x.AmountWords || '', 'ForWhat': x.ForWhat || '', 'CurrencyName': x.CurrencyName || '', 'PayMethod': x.PayMethod || '', 'Receiver': x.Receiver || '', 'InstID': x.instId ? iId[x.instId] || null : (x.InstID ? +x.InstID : null), 'DebitMain': x.DebitMain || '', 'DebitSub': x.DebitSub || '', 'CreditMain': x.CreditMain || '', 'CreditSub': x.CreditSub || '', 'CreatedAt': x.createdAt ? new Date(x.createdAt) : (x.CreatedAt ? new Date(x.CreatedAt) : null) }));
    const tO = obls.map(o => ({ 'ID': oId[o.id], 'Title': o.Title || '', 'Party': o.Party || '', 'Amount': +o.Amount || 0, 'DueDate': dt(o.DueDate), 'Done': !!o.Done, 'Notes': o.Notes || '' }));
    const wal = r2(d.lines.filter(l => l.sub === WALLET).reduce((a, l) => a + l.dr - l.cr, 0));
    const info = [{ 'البند': 'تاريخ الملف', 'القيمة': fmtDT(Date.now()) }, { 'البند': 'نسخة البرنامج', 'القيمة': APP_VERSION }, { 'البند': 'عدد القيود', 'القيمة': ac1.length }, { 'البند': 'عدد السطور', 'القيمة': ac2.length }, { 'البند': 'إجمالي المدين', 'القيمة': d.tdr }, { 'البند': 'إجمالي الدائن', 'القيمة': d.tcr }, { 'البند': 'رصيد محفظة الشركة', 'القيمة': wal }];
    const wb = XLSX.utils.book_new();
    [['info', info], ['ac1', ac1], ['ac2', ac2], ['account', acc], ['tblInstallments', tI], ['tblInstPayments', tP], ['tblReceipts', tR], ['tblObligations', tO]].forEach(([n, rows]) => { const ws = XLSX.utils.json_to_sheet(rows, { cellDates: true, dateNF: 'dd/mm/yyyy' }); XLSX.utils.book_append_sheet(wb, ws, n); });
    XLSX.writeFile(wb, 'Mowazen_ToAccess_' + todayISO() + '.xlsx', { cellDates: true });
    log('backup', 'ملف للأكسس: ' + ac1.length + ' قيد'); toast(`✅ اتنزل «ملف للأكسس»: ${ac1.length} قيد، والمدين = الدائن = ${fmt(d.tdr)}`, 'ok', 6000);
  },
  async plImport(file) {
    if (!isAdmin() || !file) return; let j; try { j = JSON.parse(await file.text()); } catch (e) { return toast('الملف ده مش ملف بيانات قطع الشراكة.', 'bad'); }
    if (j.app !== 'mowazen-plots' || !j.tables || !j.tables.tblPlots) return toast('الملف ده مش ملف بيانات قطع الشراكة.', 'bad');
    if (plWebEdited()) return toast('قطع الشراكة بقت بتتسجل من الويب — النقل من برنامج الأكسس اتقفل علشان ما يمسحش اللي اتسجل هنا.', 'bad', 7000);
    const n = k => (j.tables[k] || []).length;
    if (!await confirmD(`هيتنقل من برنامج قطع الشراكة: <b>${n('tblPlots')}</b> قطعة، و${n('tblPartners')} شريك، و${n('tblPayments')} دفعة، و${n('tblExpenses')} مصروف، و${n('tblSales')} بيعة، و${n('tblDist')} توزيع.<br>الملف اتعمل ${esc(j.exportedAt || '')}.<br><br>${S.pl.tblPlots ? 'البيانات القديمة لقطع الشراكة على الويب هتتبدّل بالجديدة.' : ''} موافق؟`, 'نقل البيانات')) return;
    try { const now = Date.now(); await DB.batch(PL_TABLES.map(t => ({ op: 'set', c: 'plotsdb', id: t, data: { rows: j.tables[t] || [], at: now, importedAt: now, exportedAt: j.exportedAt || '', by: S.auth.uid } }))); log('pl_import', `${n('tblPlots')} قطعة — ${n('tblPartners')} شريك`); toast('✅ اتنقلت بيانات قطع الشراكة', 'ok'); } catch (e) { toast(authErr(e), 'bad'); }
  },
  // ---- backup / import ----
  async backupNowOld() {
    const d = D(); const stamp = fmtDate(Date.now()).replace(/\//g, '-');
    const all = { app: 'mowazen-accounts', version: APP_VERSION, at: Date.now(), entries: S.entries, accounts: S.accounts, installments: S.inst, instPayments: S.pays, receipts: S.recs, obligations: S.obl };
    download(`نسخة موازن الحسابات ${stamp}.json`, JSON.stringify(all), 'application/json');
    if (window.XLSX) {
      const wb = XLSX.utils.book_new();
      const rows = []; [...S.entries].sort((a, b) => (a.date || '').localeCompare(b.date || '') || a.qn - b.qn).forEach(e => (e.lines || []).forEach(l => rows.push({ 'رقم القيد': e.qn, 'التاريخ': fmtDate(l.date || e.date), 'الحساب الرئيسي': l.main, 'الحساب الفرعي': l.sub, 'البيان': l.memo || e.memo, 'طريقة الدفع': l.pay || e.pay, 'مدين': l.dr || 0, 'دائن': l.cr || 0, 'الحالة': e.status === 'void' ? 'ملغي' : '' })));
      const ws = XLSX.utils.json_to_sheet(rows); ws['!cols'] = [{ wch: 9 }, { wch: 12 }, { wch: 24 }, { wch: 28 }, { wch: 60 }, { wch: 14 }, { wch: 14 }, { wch: 14 }, { wch: 8 }]; XLSX.utils.book_append_sheet(wb, ws, 'القيود');
      const ws2 = XLSX.utils.json_to_sheet(S.accounts.map(a => ({ 'الكود': a.code, 'الحساب الرئيسي': a.main || '', 'الحساب الفرعي': a.sub || '', 'التصنيف': a.cls || '', 'المنطقة': a.area || '' }))); ws2['!cols'] = [{ wch: 8 }, { wch: 28 }, { wch: 30 }, { wch: 14 }, { wch: 20 }]; XLSX.utils.book_append_sheet(wb, ws2, 'الحسابات');
      const ws3 = XLSX.utils.json_to_sheet([...S.inst].sort(instSort).map(i => ({ 'العميل': i.Customer, 'القطعة': i.MainAcc, 'الوحدة': i.Unit || '', 'القسط': i.InstNo, 'الاستحقاق': fmtDate(i.DueDate), 'المبلغ': +i.Amount || 0, 'المدفوع': +i.PaidAmount || 0, 'الباقي': remOf(i), 'الحالة': instState(i).t, 'آخر دفعة': i.PaidDate ? fmtDate(i.PaidDate) : '', 'ملاحظات': i.Notes || '' }))); ws3['!cols'] = [{ wch: 30 }, { wch: 20 }, { wch: 36 }, { wch: 7 }, { wch: 12 }, { wch: 12 }, { wch: 12 }, { wch: 12 }, { wch: 16 }, { wch: 12 }, { wch: 60 }]; XLSX.utils.book_append_sheet(wb, ws3, 'الأقساط');
      const ws4 = XLSX.utils.json_to_sheet([...S.recs].sort((a, b) => (a.RecNo || 0) - (b.RecNo || 0)).map(x => ({ 'رقم السند': x.RecNo, 'التاريخ': fmtDate(x.RecDate), 'استلمنا من': x.FromName, 'المبلغ': +x.Amount || 0, 'وذلك مقابل': x.ForWhat, 'طريقة الدفع': x.PayMethod || '', 'المدين': (x.DebitMain || '') + ' / ' + (x.DebitSub || ''), 'الدائن': (x.CreditMain || '') + ' / ' + (x.CreditSub || ''), 'الحالة': isVoid(x) ? 'ملغي' : '' }))); ws4['!cols'] = [{ wch: 9 }, { wch: 12 }, { wch: 30 }, { wch: 12 }, { wch: 50 }, { wch: 13 }, { wch: 40 }, { wch: 46 }, { wch: 8 }]; XLSX.utils.book_append_sheet(wb, ws4, 'سندات القبض');
      const ws5 = XLSX.utils.json_to_sheet(oblActive().map(o => ({ 'البيان': o.Title, 'لمين': o.Party || '', 'المبلغ': +o.Amount || 0, 'آخر ميعاد': fmtDate(o.DueDate), 'اتدفع': o.Done ? 'نعم' : 'لا', 'ملاحظات': o.Notes || '' }))); ws5['!cols'] = [{ wch: 40 }, { wch: 22 }, { wch: 13 }, { wch: 12 }, { wch: 7 }, { wch: 50 }]; XLSX.utils.book_append_sheet(wb, ws5, 'الالتزامات');
      wb.Workbook = { Views: [{ RTL: true }] };
      XLSX.writeFile(wb, `نسخة موازن الحسابات ${stamp}.xlsx`);
    }
    try { await DB.set('meta', 'backup', { at: Date.now(), by: S.auth.uid, entries: d.active.length }); log('backup', `${d.active.length} قيد`); } catch (e) { }
    toast('✅ نزلت النسخة الاحتياطية. حطها على Google Drive أو فلاشة.', 'ok', 6000);
  },
  async importFile(file) {
    if (!file) return; if (S.entries.length) return toast('البرنامج فيه بيانات، الاستيراد مقفول', 'bad');
    let data; try { data = JSON.parse(await file.text()); } catch (e) { return toast('الملف ده مش ملف بيانات صحيح', 'bad'); }
    if (data.format === 2 && data.collections) return App.restoreFull(data);
    if (!data.entries || !data.accounts) return toast('الملف ده مش ملف بيانات الأكسس', 'bad');
    const dr = r2(data.entries.reduce((s, e) => s + e.lines.reduce((a, l) => a + l.dr, 0), 0)), cr = r2(data.entries.reduce((s, e) => s + e.lines.reduce((a, l) => a + l.cr, 0), 0));
    if (!await confirmD(`هيتنقل: <b>${data.entries.length}</b> قيد، و<b>${data.accounts.length}</b> حساب، و<b>${(data.installments || []).length}</b> قسط.<br>إجمالي المدين <b class="num">${fmt(dr)}</b> والدائن <b class="num">${fmt(cr)}</b>.<br>أكمل؟`, 'انقل البيانات')) return;
    const t = toast('⏳ جاري نقل البيانات…', '', 0);
    try { await DB.batch(seedFromData(data)); t.remove(); log('import', `${data.entries.length} قيد من الأكسس`); toast('✅ اتنقلت كل البيانات. راجع ميزان المراجعة.', 'ok', 8000); location.hash = 'trial'; } catch (e) { t.remove(); toast(authErr(e), 'bad', 8000); }
  }
};
// ================== حساب المكتب — الأوامر ==================
const OFA = {
  // ---- حركة خزنة: فلوس داخلة / خارجة ----
  ofTx(kind, id, preset) {
    if (!isAdmin()) return;
    const x = id ? S.of.tx.find(t => t.id === id) : null;
    window._ofd = x ? { ...x } : { kind, cat: kind === 'in' ? 'عمولة' : 'مصروف', date: todayISO(), amount: '', memo: '', pay: 'كاش', person: '', empId: '', months: 1, notes: '', safe: true, ...(preset || {}) };
    OFA._txForm();
  },
  _txForm() {
    const d = window._ofd, inn = d.kind === 'in', cats = inn ? OF_IN : OF_OUT, emps = ofActiveEmps().filter(e => e.status !== 'left' || e.id === d.empId);
    const persons = [...new Set([...S.of.emp.map(e => e.name), ...S.of.tx.map(t => t.person).filter(Boolean)])];
    const needEmp = d.cat === 'مرتب' || d.cat === 'سلفة';
    modal(`<div class="ofm ${inn ? 'in' : 'out'}"><div class="ofmh"><i>${inn ? '＋' : '−'}</i><div><b>${d.id ? 'تعديل حركة' : inn ? 'فلوس داخلة الخزنة' : 'فلوس خارجة من الخزنة'}</b><small>${inn ? 'اختار: عمولة ولا إيراد' : 'اختار: مصروف أو مرتب أو سلفة'}</small></div></div>
     ${d.status === 'void' ? '<div class="pill rd" style="margin-bottom:10px">الحركة دي ملغية</div>' : ''}
     <div class="ofseg">${cats.map(c => `<a class="${d.cat === c ? 'on' : ''}" onclick="App._ofSet('cat','${c}',1)">${c}</a>`).join('')}</div>
     <div class="ofgrid">
      <label class="f ofamt"><span>المبلغ</span><input id="ofA" type="number" inputmode="decimal" min="0" value="${esc(d.amount)}" oninput="App._ofSet('amount',this.value)" placeholder="0"></label>
      <label class="f"><span>التاريخ</span><input type="date" value="${esc(d.date || '')}" onchange="App._ofSet('date',this.value)"></label>
      <label class="f full"><span>البيان</span><input value="${esc(d.memo)}" oninput="App._ofSet('memo',this.value)" placeholder="${inn ? 'مثال: عمولة بيع شقة المتميز' : 'مثال: شحن كارت كهرباء المكتب'}"></label>
      <label class="f"><span>طريقة الدفع</span><select onchange="App._ofSet('pay',this.value)">${optList(OF_PAYS, d.pay, false)}${d.pay && !OF_PAYS.includes(d.pay) ? `<option selected>${esc(d.pay)}</option>` : ''}</select></label>
      ${needEmp ? `<label class="f"><span>الموظف</span><select onchange="App._ofSet('empId',this.value)"><option value=""></option>${emps.map(e => `<option value="${e.id}" ${e.id === d.empId ? 'selected' : ''}>${esc(e.name)}</option>`).join('')}</select></label>`
        : `<label class="f"><span>${inn ? 'الموظف / المسوّق اللي جابها' : 'بإيد مين'}</span><input list="ofPL" value="${esc(d.person || '')}" oninput="App._ofSet('person',this.value)"><datalist id="ofPL">${persons.map(p => `<option>${esc(p)}</option>`).join('')}</datalist></label>`}
      ${d.cat === 'سلفة' ? `<label class="f"><span>تتخصم من المرتب على</span><select onchange="App._ofSet('months',+this.value)">${[1, 2, 3, 4, 5, 6, 8, 10, 12].map(n => `<option value="${n}" ${+d.months === n ? 'selected' : ''}>${n === 1 ? 'أول مرتب' : n + ' شهور'}</option>`).join('')}</select></label>` : ''}
      <label class="f full"><span>ملاحظات</span><input value="${esc(d.notes || '')}" oninput="App._ofSet('notes',this.value)"></label>
      <label class="ofchk full"><input type="checkbox" ${d.safe !== false ? 'checked' : ''} onchange="App._ofSet('safe',this.checked)"><span>${inn ? 'الفلوس دي دخلت خزنة المكتب' : 'اتدفعت من خزنة المكتب'}</span><small>شيل العلامة لو ${inn ? 'الفلوس ما دخلتش الخزنة' : 'حد دفعها من جيبه'} — هتتسجل بس مش هتأثر على رصيد الخزنة</small></label>
     </div>
     <div class="row ofmf">${d.id && d.status !== 'void' ? `<a class="btn d sm" onclick="App.ofTxVoid('${d.id}')">إلغاء الحركة</a>` : ''}<span class="grow"></span><a class="btn w" onclick="closeModal()">رجوع</a>${d.status !== 'void' ? `<a class="btn ${inn ? 'p' : 'd'}" onclick="App.ofTxSave()">💾 حفظ</a>` : ''}</div></div>`);
    setTimeout(() => { const a = $('#ofA'); if (a && !d.id) a.focus(); }, 50);
  },
  _ofSet(k, v, re) { window._ofd[k] = v; if (k === 'cat' && (v === 'عمولة' || v === 'إيراد' || v === 'مصروف')) window._ofd.empId = ''; if (re) OFA._txForm(); },
  async ofTxSave() {
    const d = window._ofd; const amount = r2(+d.amount || 0);
    if (!(amount > 0)) return toast('اكتب المبلغ', 'bad');
    if (!d.date) return toast('اختار التاريخ', 'bad');
    if (!String(d.memo || '').trim() && !(d.cat === 'مرتب' || d.cat === 'سلفة')) return toast('اكتب البيان', 'bad');
    if ((d.cat === 'مرتب' || d.cat === 'سلفة') && !d.empId) return toast('اختار الموظف', 'bad');
    const memo = String(d.memo || '').trim() || (d.cat + ' ' + ofEmpName(d.empId));
    const data = { kind: d.kind, cat: d.cat, date: d.date, amount, memo, pay: d.pay || '', person: d.empId ? '' : String(d.person || '').trim(), empId: d.empId || '', months: d.cat === 'سلفة' ? (+d.months || 1) : null, notes: String(d.notes || '').trim(), safe: d.safe !== false };
    try {
      if (d.id) { await DB.update('office_tx', d.id, { ...data, updatedAt: Date.now(), updatedBy: S.auth.uid }); log('of_tx_edit', `${data.cat}: ${memo} — ${ofMoney(amount)}`); }
      else { await DB.add('office_tx', { ...data, status: 'active', src: 'web', createdAt: Date.now(), createdBy: S.auth.uid }); log('of_tx_add', `${data.cat}: ${memo} — ${ofMoney(amount)}`); }
      closeModal(); toast(`✅ اتسجلت: ${esc(data.cat)} ${ofMoney(amount)} — رصيد الخزنة دلوقتي <b class="num">${ofMoney(OFC().bal)}</b>`, 'ok', 5000);
    } catch (e) { toast(authErr(e), 'bad'); }
  },
  async ofTxVoid(id) {
    const x = S.of.tx.find(t => t.id === id); if (!x) return;
    if (!await confirmD(`تلغي الحركة دي؟<br><b>${esc(x.cat)}: ${esc(x.memo)}</b> — <b class="num">${ofMoney(x.amount)}</b><br>مش هتتمسح، هتتعلّم «ملغية» ومش هتدخل في الرصيد.${x.payId ? '<br>ودي مرتب متصرف، هيرجع «لسه ما اتصرفش».' : ''}`, 'إلغاء الحركة', true)) return;
    try {
      const ops = [{ op: 'update', c: 'office_tx', id, data: { status: 'void', voidAt: Date.now(), voidBy: S.auth.uid } }];
      if (x.payId) ops.push({ op: 'update', c: 'office_pay', id: x.payId, data: { paid: false, txId: null, updatedAt: Date.now() } });
      await DB.batch(ops); log('of_tx_void', `${x.cat}: ${x.memo} — ${ofMoney(x.amount)}`); toast('اتلغت الحركة', 'ok');
    } catch (e) { toast(authErr(e), 'bad'); }
  },

  // ---- الموظفين ----
  async ofEmpPhoto(file) { try { window._ofe.photo = await ofImg(file, 420, 0.8); App._empForm(); } catch (e) { toast(esc(e.message), 'bad'); } },
  async ofDocAdd(empId, file) {
    if (!file) return; let img; try { img = await ofImg(file, 1600, 0.75); } catch (e) { return toast(esc(e.message), 'bad'); }
    window._ofdoc = { empId, img, title: '' };
    modal(`<div class="ofm"><div class="ofmh"><i>📄</i><div><b>مستند جديد — ${esc(ofEmpName(empId))}</b><small>اكتب اسم المستند</small></div></div><img src="${img}" class="ofdocprev">
     <label class="f"><span>اسم المستند</span><input list="ofDL" oninput="window._ofdoc.title=this.value" placeholder="مثال: البطاقة وش"><datalist id="ofDL">${['البطاقة وش', 'البطاقة ضهر', 'عقد العمل', 'شهادة المؤهل', 'فيش جنائي', 'شهادة ميلاد'].map(x => `<option>${x}</option>`).join('')}</datalist></label>
     <div class="row ofmf"><span class="grow"></span><a class="btn w" onclick="closeModal()">رجوع</a><a class="btn p" onclick="App.ofDocSave()">💾 حفظ</a></div></div>`);
  },
  async ofDocSave() { const d = window._ofdoc; try { await DB.add('office_docs', { empId: d.empId, title: (d.title || '').trim() || 'مستند', img: d.img, status: 'active', createdAt: Date.now(), createdBy: S.auth.uid }); log('of_doc', ofEmpName(d.empId) + ': ' + (d.title || 'مستند')); closeModal(); toast('✅ اتحفظ المستند', 'ok'); } catch (e) { toast(authErr(e), 'bad'); } },
  ofDocView(id) { const d = S.of.docs.find(x => x.id === id); if (!d) return; modal(`<div class="ofm"><div class="ofmh"><i>📄</i><div><b>${esc(d.title)}</b><small>${esc(ofEmpName(d.empId))} — ${fmtDate(d.createdAt)}</small></div></div><img src="${d.img}" class="ofdocbig"><div class="row ofmf"><a class="btn d sm" onclick="App.ofDocVoid('${id}')">شيل المستند</a><span class="grow"></span><a class="btn w" href="${d.img}" download="${esc(d.title)}.jpg">⬇️ تنزيل</a><a class="btn p" onclick="closeModal()">تمام</a></div></div>`); },
  async ofDocVoid(id) { if (!await confirmD('تشيل المستند ده من صفحة الموظف؟', 'شيله', true)) return; try { await DB.update('office_docs', id, { status: 'void', voidAt: Date.now() }); toast('اتشال', 'ok'); } catch (e) { toast(authErr(e), 'bad'); } },
  ofAdv(empId) { OFA.ofTx('out', null, { cat: 'سلفة', empId, memo: 'سلفة ' + ofEmpName(empId) }); },

  // ---- المرتبات ----
  // ---- دليل التليفون ----
  async ofPhVoid(id) { if (!await confirmD('تشيل الرقم ده من الدليل؟', 'شيله', true)) return; try { await DB.update('office_ph', id, { status: 'void', voidAt: Date.now() }); closeModal(); toast('اتشال', 'ok'); } catch (e) { toast(authErr(e), 'bad'); } },

  // ---- نقل بيانات الإكسل (مرة واحدة) ----
  async ofImport(rows) {
    if (!isAdmin() || !Array.isArray(rows)) return;
    if (S.of.tx.some(x => x.src === 'excel')) return toast('بيانات الإكسل اتنقلت قبل كده', 'bad');
    const now = Date.now();
    const ops = rows.map(r => ({ op: 'set', c: 'office_tx', id: 'x' + (r.sheet === 'المصروفات' ? 'E' : r.sheet === 'العمولات' ? 'C' : 'R') + r.row, data: { kind: r.kind, cat: r.cat, date: r.date || '', amount: r2(+r.amount || 0), memo: r.memo || '', pay: r.pay || '', person: r.person || '', empId: '', months: null, notes: r.notes || '', safe: r.safe !== false, status: 'active', src: 'excel', xsheet: r.sheet, xrow: r.row, xdate: r.rawdate == null ? '' : String(r.rawdate), createdAt: now, createdBy: S.auth.uid } }));
    await DB.batch(ops); log('of_import', `${rows.length} حركة من ملف الإكسل`); toast(`✅ اتنقلت ${rows.length} حركة`, 'ok'); return ops.length;
  }
};
Object.assign(App, OFA);
// ================== المرحلة السادسة: دليل التليفون الجديد، الحضور، انتهاء العمل، كلمات السر، التثبيت ==================
const OFB = {
  // ---- الموظف: تاريخ انتهاء العمل خانة ظاهرة على طول ----
  ofEmp(id) {
    const e = id ? S.of.emp.find(x => x.id === id) : null;
    window._ofe = e ? { ...e } : { name: '', job: '', phone: '', nid: '', address: '', qual: '', birth: '', hireDate: todayISO(), salary: '', leftDate: '', notes: '', photo: '' };
    OFB._empForm();
  },
  _empForm() {
    const e = window._ofe; const f = (k, n, t = 'text', cls = '') => `<label class="f ${cls}"><span>${n}</span><input type="${t}" ${t === 'number' ? 'inputmode="decimal"' : ''} value="${esc(e[k] || '')}" oninput="window._ofe.${k}=this.value"></label>`;
    modal(`<div class="ofm emp"><div class="ofmh"><i>👤</i><div><b>${e.id ? 'تعديل بيانات موظف' : 'موظف جديد'}</b><small>الخانات اللي عليها * لازم تتملي</small></div></div>
     <div class="ofempf"><label class="ofphoto">${e.photo ? `<img src="${e.photo}">` : '<i>📷</i>'}<span>${e.photo ? 'غيّر الصورة' : 'صورة الموظف'}</span><input type="file" accept="image/*" hidden onchange="App.ofEmpPhoto(this.files[0])"></label>
     <div class="ofgrid">${f('name', 'الاسم بالكامل *', 'text', 'full')}${f('job', 'الوظيفة')}${f('phone', 'التليفون')}${f('hireDate', 'تاريخ التعيين *', 'date')}${f('leftDate', 'تاريخ انتهاء العمل <small class="mut">(لو ساب الشغل)</small>', 'date')}${f('salary', 'المرتب الشهري *', 'number')}${f('nid', 'الرقم القومي')}${f('birth', 'تاريخ الميلاد', 'date')}${f('qual', 'المؤهل')}${f('address', 'العنوان', 'text', 'full')}${f('notes', 'ملاحظات', 'text', 'full')}</div></div>
     <p class="mut sm">أول ما تكتب «تاريخ انتهاء العمل» الموظف بيتعلّم إنه ساب الشغل، ومرتب آخر شهر بيتحسب على الأيام اللي اشتغلها بس. صور المستندات بتتضاف من صفحة الموظف.</p>
     <div class="row ofmf"><span class="grow"></span><a class="btn w" onclick="closeModal()">رجوع</a><a class="btn p" onclick="App.ofEmpSave()">💾 حفظ</a></div></div>`);
  },
  async ofEmpSave() {
    const e = window._ofe; if (!String(e.name || '').trim()) return toast('اكتب اسم الموظف', 'bad'); if (!e.hireDate) return toast('اختار تاريخ التعيين', 'bad'); if (!(+e.salary > 0)) return toast('اكتب المرتب', 'bad');
    if (e.leftDate && e.leftDate < e.hireDate) return toast('تاريخ انتهاء العمل قبل تاريخ التعيين', 'bad');
    const data = { name: e.name.trim(), job: (e.job || '').trim(), phone: (e.phone || '').trim(), nid: (e.nid || '').trim(), address: (e.address || '').trim(), qual: (e.qual || '').trim(), birth: e.birth || '', hireDate: e.hireDate, salary: r2(+e.salary), status: e.leftDate ? 'left' : 'active', leftDate: e.leftDate || '', notes: (e.notes || '').trim(), photo: e.photo || '' };
    try {
      if (e.id) { await DB.update('office_emp', e.id, { ...data, updatedAt: Date.now() }); log('of_emp', 'تعديل: ' + data.name + (data.leftDate ? ' — انتهى عمله ' + fmtDate(data.leftDate) : '')); closeModal(); toast('✅ اتحفظت البيانات', 'ok'); }
      else { const id = await DB.add('office_emp', { ...data, createdAt: Date.now(), createdBy: S.auth.uid }); log('of_emp', 'موظف جديد: ' + data.name); closeModal(); toast('✅ اتضاف ' + esc(data.name), 'ok'); location.hash = 'ofemp/' + id; }
    } catch (err) { toast(authErr(err), 'bad'); }
  },

  // ---- الحضور: تقويم الشهر ----
  ofAtt(empId, ym) {
    const e = S.of.emp.find(x => x.id === empId); if (!e) return;
    const p = S.of.pay.find(x => x.id === ym + '_' + empId && !isVoid(x)) || {};
    window._ofatt = { empId, ym, days: { ...(p.days || {}) }, paid: !!p.paid, legacy: !p.days && +p.absent ? +p.absent : 0 };
    OFB._attForm();
  },
  _attForm() {
    const A = window._ofatt, e = S.of.emp.find(x => x.id === A.empId), R = ofRange(e, A.ym), n = ofDaysIn(A.ym);
    const wd = ['السبت', 'الأحد', 'الاتنين', 'التلات', 'الأربع', 'الخميس', 'الجمعة'];
    const firstDow = (new Date(A.ym + '-01T12:00:00').getDay() + 1) % 7; // السبت = 0
    let cells = ''; for (let i = 0; i < firstDow; i++) cells += '<span class="e"></span>';
    for (let d = 1; d <= n; d++) {
      const iso = ofDayISO(A.ym, d), fri = ofIsFri(iso), out = iso < R.from || iso > R.to, st = A.days[iso] || '';
      if (fri) cells += `<span class="fri">${d}<small>جمعة</small></span>`;
      else if (out) cells += `<span class="out">${d}<small>—</small></span>`;
      else cells += `<a class="${st}" ${A.paid ? '' : `onclick="App._attTap('${iso}')"`}>${d}<small>${st === 'a' ? 'غياب' : st === 'v' ? 'إجازة' : ''}</small></a>`;
    }
    const inR = d => d >= R.from && d <= R.to && !ofIsFri(d);
    const ab = Object.keys(A.days).filter(d => A.days[d] === 'a' && inR(d)).sort(), vc = Object.keys(A.days).filter(d => A.days[d] === 'v' && inR(d)).sort();
    modal(`<div class="ofm"><div class="ofmh"><i>📅</i><div><b>حضور ${esc(e.name)}</b><small>${ofYmName(A.ym)}${R.full ? '' : ` — شغال من ${+R.from.slice(8)} لـ ${+R.to.slice(8)}`}</small></div></div>
     ${A.paid ? '<div class="pill em" style="margin-bottom:10px">مرتب الشهر ده اتصرف — التقويم للعرض بس</div>' : '<p class="mut sm" style="margin:0 0 10px">دوس على اليوم: <b>غياب</b> ← <b>إجازة</b> ← يرجع عادي. الجمعة إجازة أسبوعية.</p>'}
     <div class="ofcal">${wd.map(w => `<b>${w}</b>`).join('')}${cells}</div>
     <div class="oftot" style="margin-top:12px"><span>غياب: <b class="neg">${ab.length} يوم</b>${ab.length ? ` <small class="mut">(${ofShortDates(ab)})</small>` : ''}</span><span>إجازة: <b>${vc.length} يوم</b>${vc.length ? ` <small class="mut">(${ofShortDates(vc)})</small>` : ''}</span><span>خصم الغياب: <b class="num neg">${ofMoney(ab.length * (+e.salary || 0) / 30)}</b></span></div>
     ${A.legacy ? `<p class="mut sm">كان متسجل قبل كده ${A.legacy} يوم غياب من غير تواريخ. أول ما تحفظ هنا، الغياب هيتحسب من التقويم.</p>` : ''}
     <div class="row ofmf"><span class="grow"></span><a class="btn w" onclick="closeModal()">${A.paid ? 'تمام' : 'رجوع'}</a>${A.paid ? '' : '<a class="btn p" onclick="App.ofAttSave()">💾 حفظ</a>'}</div></div>`);
  },
  _attTap(iso) { const A = window._ofatt; const cur = A.days[iso] || ''; const nx = cur === '' ? 'a' : cur === 'a' ? 'v' : ''; if (nx) A.days[iso] = nx; else delete A.days[iso]; OFB._attForm(); },
  async ofAttSave() {
    const A = window._ofatt; const e = S.of.emp.find(x => x.id === A.empId);
    try { await DB.set('office_pay', A.ym + '_' + A.empId, { ym: A.ym, empId: A.empId, days: A.days, status: 'active', updatedAt: Date.now() }, true); closeModal(); const r = ofPayRow(e, A.ym); toast(`✅ اتحفظ: غياب ${r.absent} يوم`, 'ok'); } catch (err) { toast(authErr(err), 'bad'); }
  },

  // ---- تعديل المرتب (الغياب بقى من التقويم) ----
  ofPayEdit(empId, ym) {
    const e = S.of.emp.find(x => x.id === empId); const r = ofPayRow(e, ym); const A = ofAdvOf(empId);
    window._ofp = { empId, ym, salary: r.salary, ded: r.ded || '', dedNote: r.dedNote, adv: r.adv || '', add: r.add || '', addNote: r.addNote };
    const calc = () => { const p = window._ofp; const s = +p.salary || 0; const R = r.R; const base = R.full ? s : Math.round(Math.min(s, R.days * s / 30)); const ab = Math.round(r.absent * s / 30); return { ab, base, net: Math.round(base + (+p.add || 0) - ab - (+p.ded || 0) - (+p.adv || 0)) }; };
    window._ofpCalc = () => { const c = calc(); $('#ofpAb').textContent = ofMoney(c.ab); $('#ofpBase').textContent = ofMoney(c.base); $('#ofpNet').textContent = ofMoney(c.net); };
    const f = (k, n) => `<label class="f"><span>${n}</span><input type="${k.endsWith('Note') ? 'text' : 'number'}" inputmode="decimal" value="${esc(window._ofp[k])}" oninput="window._ofp.${k}=this.value;_ofpCalc()"></label>`;
    const c = calc();
    modal(`<div class="ofm"><div class="ofmh"><i>🧾</i><div><b>مرتب ${esc(e.name)}</b><small>${ofYmName(ym)} — أجر اليوم = المرتب ÷ 30</small></div></div>
     <div class="ofgrid">${f('salary', 'المرتب الأساسي')}<div class="f"><span>المستحق ${r.R.full ? '(الشهر كامل)' : `(${r.R.days} يوم شغل)`}</span><b class="num ofro" id="ofpBase">${ofMoney(c.base)}</b></div>
      <div class="f full"><span>أيام الغياب (من تقويم الحضور)</span><div class="row" style="align-items:center"><b>${r.absent} يوم</b>${r.absDates.length ? `<small class="mut">(${ofShortDates(r.absDates)})</small>` : ''}<span class="grow"></span><a class="btn sm w" onclick="App.ofAtt('${empId}','${ym}')">📅 افتح الحضور</a></div></div>
      <div class="f"><span>خصم الغياب</span><b class="num neg ofro" id="ofpAb">${ofMoney(c.ab)}</b></div>${f('ded', 'خصومات تانية')}${f('dedNote', 'سبب الخصم')}${f('adv', `قسط السلفة <small class="mut">(الباقي عليه ${ofMoney(A.rem)})</small>`)}${f('add', 'إضافات / عمولة')}${f('addNote', 'سبب الإضافة')}</div>
     <div class="ofnet"><span>صافي المرتب</span><b class="num" id="ofpNet">${ofMoney(c.net)}</b></div>
     <div class="row ofmf"><span class="grow"></span><a class="btn w" onclick="closeModal()">رجوع</a><a class="btn p" onclick="App.ofPaySave()">💾 حفظ</a></div></div>`);
  },
  async ofPaySave(silent) {
    const p = window._ofp; const A = ofAdvOf(p.empId);
    if (+p.adv > A.rem + 0.5) return toast(`قسط السلفة أكبر من الباقي عليه (${ofMoney(A.rem)})`, 'bad');
    const data = { ym: p.ym, empId: p.empId, salary: r2(+p.salary || 0), ded: r2(+p.ded || 0), dedNote: (p.dedNote || '').trim(), adv: r2(+p.adv || 0), add: r2(+p.add || 0), addNote: (p.addNote || '').trim(), paid: false, status: 'active', updatedAt: Date.now() };
    try { await DB.set('office_pay', p.ym + '_' + p.empId, data, true); if (!silent) { closeModal(); toast('✅ اتحفظ', 'ok'); } return true; } catch (e) { toast(authErr(e), 'bad'); return false; }
  },
  async ofPayDo(empId, ym) {
    const e = S.of.emp.find(x => x.id === empId); const r = ofPayRow(e, ym); const A = ofAdvOf(empId);
    if (r.net < 0) return toast('الصافي بالسالب — عدّل الخصومات أو قسط السلفة الأول', 'bad');
    if (r.adv > A.rem + 0.5) return toast(`قسط السلفة أكبر من الباقي عليه (${ofMoney(A.rem)})`, 'bad');
    const c = OFC();
    if (!await confirmD(`صرف مرتب <b>${esc(e.name)}</b> — ${ofYmName(ym)}<div class="kv" style="margin:12px 0"><span>${r.R.full ? 'المرتب' : `المستحق (${r.R.days} يوم)`}</span><b class="num">${ofMoney(r.base)}</b>${r.absAmt ? `<span>غياب ${r.absent} يوم${r.absDates.length ? ' (' + ofShortDates(r.absDates) + ')' : ''}</span><b class="num neg">− ${ofMoney(r.absAmt)}</b>` : ''}${r.ded ? `<span>خصومات</span><b class="num neg">− ${ofMoney(r.ded)}</b>` : ''}${r.adv ? `<span>قسط سلفة</span><b class="num neg">− ${ofMoney(r.adv)}</b>` : ''}${r.add ? `<span>إضافات</span><b class="num pos">+ ${ofMoney(r.add)}</b>` : ''}<span><b>الصافي</b></span><b class="num">${ofMoney(r.net)}</b></div>هيطلع <b>${ofMoney(r.net)}</b> من خزنة المكتب (الرصيد دلوقتي ${ofMoney(c.bal)}).`, '💵 صرف')) return;
    const pid = ym + '_' + empId; const now = Date.now();
    const pay = { ym, empId, salary: r.salary, base: r.base, workDays: r.R.days, absent: r.absent, absDates: r.absDates, absAmt: r.absAmt, ded: r.ded, dedNote: r.dedNote, adv: r.adv, add: r.add, addNote: r.addNote, net: r.net, paid: true, paidAt: now, status: 'active', updatedAt: now };
    try {
      const txId = r.net > 0 ? DB.newId('office_tx') : null; const ops = [];
      if (txId) ops.push({ op: 'set', c: 'office_tx', id: txId, data: { kind: 'out', cat: 'مرتب', date: todayISO(), amount: r.net, memo: `مرتب ${e.name} — ${ofYmName(ym)}`, pay: 'كاش', person: '', empId, payId: pid, ym, notes: [r.R.full ? '' : `${r.R.days} يوم شغل`, r.absent ? `غياب ${r.absent} يوم${r.absDates.length ? ' (' + ofShortDates(r.absDates) + ')' : ''}` : '', r.ded ? `خصم ${ofMoney(r.ded)}${r.dedNote ? ' (' + r.dedNote + ')' : ''}` : '', r.adv ? `قسط سلفة ${ofMoney(r.adv)}` : '', r.add ? `إضافات ${ofMoney(r.add)}${r.addNote ? ' (' + r.addNote + ')' : ''}` : ''].filter(Boolean).join(' · '), safe: true, status: 'active', src: 'web', createdAt: now, createdBy: S.auth.uid } });
      ops.push({ op: 'set', c: 'office_pay', id: pid, data: { ...pay, txId }, merge: true });
      await DB.batch(ops); log('of_pay', `مرتب ${e.name} ${ofYmName(ym)}: ${ofMoney(r.net)}`); toast(`✅ اتصرف مرتب ${esc(e.name)}: ${ofMoney(r.net)}`, 'ok');
    } catch (err) { toast(authErr(err), 'bad'); }
  },

  // ---- دليل التليفون ----
  ofPhToggle(id) { S.phOpen = S.phOpen || {}; S.phOpen[id] = !S.phOpen[id]; render(); },
  async ofCopy(t) { try { await navigator.clipboard.writeText(t); toast('📋 اتنسخ', 'ok', 1500); } catch (e) { toast('مقدرتش أنسخ — حدده بإيدك', 'bad'); } },
  ofPh(id) {
    const p = id ? S.of.ph.find(x => x.id === id) : null;
    window._ofh = p ? { ...p, phones: ofPhones(p).map(x => ({ ...x })), banks: (p.banks || []).map(b => ({ ...b })) } : { name: '', title: '', address: '', cat: '', notes: '', phones: [{ n: '', l: 'موبايل' }], banks: [] };
    OFB._phForm();
  },
  _phForm() {
    const h = window._ofh; const f = (k, n, cls = '') => `<label class="f ${cls}"><span>${n}</span><input value="${esc(h[k] || '')}" oninput="window._ofh.${k}=this.value"></label>`;
    modal(`<div class="ofm"><div class="ofmh"><i>📇</i><div><b>${h.id ? 'تعديل' : 'شخص جديد'}</b><small>تقدر تضيف له أكتر من رقم وأكتر من حساب بنك</small></div></div>
     <div class="ofgrid">${f('name', 'الاسم *', 'full')}${f('title', 'الصفة / الشغلانة')}<label class="f"><span>التصنيف</span><select onchange="window._ofh.cat=this.value">${optList(OF_PHCATS, h.cat)}</select></label>${f('address', 'العنوان', 'full')}</div>
     <div class="ofsub"><b>📱 الأرقام</b>${h.phones.map((x, i) => `<div class="ofline"><input class="ltr" inputmode="tel" placeholder="رقم التليفون" value="${esc(x.n)}" oninput="window._ofh.phones[${i}].n=this.value"><select onchange="window._ofh.phones[${i}].l=this.value">${OF_PHLABELS.map(l => `<option ${l === x.l ? 'selected' : ''}>${l}</option>`).join('')}${x.l && !OF_PHLABELS.includes(x.l) ? `<option selected>${esc(x.l)}</option>` : ''}${!x.l ? '<option selected value=""></option>' : ''}</select><a class="btn sm w" onclick="window._ofh.phones.splice(${i},1);App._phForm()">✕</a></div>`).join('')}<a class="btn sm w" onclick="window._ofh.phones.push({n:'',l:'موبايل'});App._phForm()">＋ رقم</a></div>
     <div class="ofsub"><b>🏦 الحسابات البنكية</b>${h.banks.map((b, i) => `<div class="ofbank"><div class="ofgrid"><label class="f"><span>البنك</span><input value="${esc(b.bank || '')}" oninput="window._ofh.banks[${i}].bank=this.value"></label><label class="f"><span>الفرع</span><input value="${esc(b.branch || '')}" oninput="window._ofh.banks[${i}].branch=this.value"></label><label class="f"><span>رقم الحساب</span><input class="ltr" value="${esc(b.acct || '')}" oninput="window._ofh.banks[${i}].acct=this.value"></label><label class="f"><span>IBAN</span><input class="ltr" value="${esc(b.iban || '')}" oninput="window._ofh.banks[${i}].iban=this.value"></label><label class="f full"><span>اسم صاحب الحساب</span><input value="${esc(b.holder || '')}" oninput="window._ofh.banks[${i}].holder=this.value"></label></div><a class="btn sm w" onclick="window._ofh.banks.splice(${i},1);App._phForm()">✕ شيل الحساب</a></div>`).join('')}<a class="btn sm w" onclick="window._ofh.banks.push({bank:'',branch:'',acct:'',iban:'',holder:''});App._phForm()">＋ حساب بنك</a></div>
     <div class="ofgrid" style="margin-top:12px">${f('notes', 'ملاحظات', 'full')}</div>
     <div class="row ofmf">${h.id ? `<a class="btn d sm" onclick="App.ofPhVoid('${h.id}')">شيل من الدليل</a>` : ''}<span class="grow"></span><a class="btn w" onclick="closeModal()">رجوع</a><a class="btn p" onclick="App.ofPhSave()">💾 حفظ</a></div></div>`);
  },
  async ofPhSave() {
    const h = window._ofh; if (!String(h.name || '').trim()) return toast('اكتب الاسم', 'bad');
    const phones = h.phones.map(x => ({ n: String(x.n || '').trim(), l: x.l || '' })).filter(x => x.n);
    const banks = h.banks.map(b => ({ bank: (b.bank || '').trim(), branch: (b.branch || '').trim(), acct: (b.acct || '').trim(), iban: (b.iban || '').trim(), holder: (b.holder || '').trim() })).filter(b => b.acct || b.iban);
    if (!phones.length && !banks.length) return toast('اكتب رقم واحد على الأقل', 'bad');
    const data = { name: h.name.trim(), title: (h.title || '').trim(), address: (h.address || '').trim(), cat: h.cat || '', notes: (h.notes || '').trim(), phones, banks, phone: phones[0] ? phones[0].n : '', phone2: phones[1] ? phones[1].n : '' };
    const mine = new Set(phones.map(x => ofDigits(x.n)).filter(d => d.length >= 5));
    const dup = S.of.ph.find(x => !isVoid(x) && x.id !== h.id && ofPhones(x).some(y => mine.has(ofDigits(y.n))));
    if (dup && !await confirmD(`فيه رقم من دول متسجل باسم <b>${esc(dup.name)}</b>. تحفظ برضه؟`)) return;
    try { if (h.id) await DB.update('office_ph', h.id, { ...data, updatedAt: Date.now() }); else await DB.add('office_ph', { ...data, status: 'active', createdAt: Date.now(), createdBy: S.auth.uid }); closeModal(); toast('✅ اتحفظ', 'ok'); } catch (e) { toast(authErr(e), 'bad'); }
  },

  // ---- استيراد دليل التليفون والبنوك من ملف إكسل ----
  ofPhImport() {
    if (typeof XLSX === 'undefined') return toast('مكتبة Excel لسه ما اتحملتش، جرّب تاني بعد ثانية.', 'bad');
    const inp = document.createElement('input'); inp.type = 'file'; inp.accept = '.xlsx,.xls,.xlsm';
    inp.onchange = () => { const file = inp.files[0]; if (!file) return; toast('جاري قراية الملف…', 'ok', 2500); const fr = new FileReader(); fr.onload = () => { try { const nm = XLSX.read(fr.result, { type: 'array', bookSheets: true }).SheetNames.filter(n => /دليل|هاتف|تليفون|[بي]نوك|بنك/.test(n)); OFB._phParse(XLSX.read(fr.result, { type: 'array', sheets: nm })); } catch (e) { toast('مقدرتش أقرا الملف: ' + esc(e.message), 'bad'); } }; fr.readAsArrayBuffer(file); };
    inp.click();
  },
  _phRows(ws) { // بيدوّر على صف العناوين ويرجّع الصفوف كـ {عنوان: قيمة}
    const a = XLSX.utils.sheet_to_json(ws, { header: 1, raw: false, defval: '' });
    const T = c => String(c).replace(/\u0640/g, '');
    const hi = a.findIndex(r => r.some(c => /الاسم/.test(T(c)))); if (hi < 0) return { rows: [], col: () => -1 };
    const hd = a[hi].map(c => T(c).replace(/\s+/g, ''));
    const col = re => hd.findIndex(h => re.test(h));
    return { rows: a.slice(hi + 1), col };
  },
  _phParse(wb) {
    const sh = n => wb.SheetNames.find(x => n.test(x));
    const phN = sh(/دليل|هاتف|تليفون/), bkN = sh(/[بي]نوك|بنك/);
    if (!phN && !bkN) return toast('الملف مفيهوش شيت «دليل الهاتف» ولا «بنوك»', 'bad');
    const people = new Map(); // key -> person
    const keyOf = nm => ofNameKey(nm);
    const existing = S.of.ph.filter(p => !isVoid(p));
    if (phN) {
      const { rows, col } = OFB._phRows(wb.Sheets[phN]);
      const cN = col(/الاسم/), cP = col(/رقم|هاتف|تليفون/), cT = col(/الصف/), cA = col(/العنوان/), cR = col(/ملاحظ/);
      (rows || []).forEach(r => {
        const nm = String(r[cN] || '').trim(), raw = String(r[cP] || '').trim(); if (!nm && !raw) return;
        const name = nm.replace(/\s*\d+\s*$/, '').trim() || raw; const k = keyOf(name);
        const P = people.get(k) || { name, title: '', address: '', notes: '', phones: [], banks: [] };
        raw.split(/[\/،,]|\s{2,}/).map(x => x.trim()).filter(Boolean).forEach(n => { if (!P.phones.some(y => ofDigits(y.n) === ofDigits(n) && ofDigits(n))) P.phones.push({ n, l: P.phones.length ? 'رقم تاني' : 'موبايل' }); });
        if (!P.title && cT >= 0) P.title = String(r[cT] || '').trim(); if (!P.address && cA >= 0) P.address = String(r[cA] || '').trim(); if (cR >= 0 && r[cR]) P.notes = [P.notes, String(r[cR]).trim()].filter(Boolean).join(' · ');
        people.set(k, P);
      });
    }
    const banks = [];
    if (bkN) {
      const { rows, col } = OFB._phRows(wb.Sheets[bkN]);
      const cN = col(/الاسم/), cA = col(/الحساب|الأيبان|الايبان/), cB = col(/البنك/), cF = col(/الفرع/), cR = col(/ملاحظ/);
      (rows || []).forEach(r => {
        const holder = String(r[cN] || '').trim(), num = String(r[cA] || '').replace(/\s+/g, '').trim(); if (!holder || !num) return;
        const bank = String(r[cB] || '').trim(), branch = String(r[cF] || '').trim(); const isIban = /^EG/i.test(num);
        let B = banks.find(b => keyOf(b.holder) === keyOf(holder) && norm(b.bank) === norm(bank) && norm(b.branch) === norm(branch));
        if (!B) { B = { holder, bank, branch, acct: '', iban: '' }; banks.push(B); }
        if (isIban) B.iban = B.iban || num; else B.acct = B.acct || num;
      });
    }
    // مطابقة مع الموجود في الدليل: بالاسم أو بأي رقم
    const plan = [...people.values()].map(P => {
      const ds = new Set(P.phones.map(x => ofDigits(x.n)).filter(d => d.length >= 5));
      const ex = existing.find(x => ofNameKey(x.name) === ofNameKey(P.name)) || existing.find(x => ofPhones(x).some(y => ds.has(ofDigits(y.n))));
      return { P, ex };
    });
    const targets = () => [...plan.map((x, i) => ({ v: 'n' + i, t: x.ex ? x.ex.name : x.P.name })), ...existing.filter(x => !plan.some(y => y.ex && y.ex.id === x.id)).map(x => ({ v: 'e' + x.id, t: x.name }))].sort((a, b) => a.t.localeCompare(b.t, 'ar'));
    banks.forEach(B => { const i = plan.findIndex(x => ofNameKey(x.P.name) === ofNameKey(B.holder) || (x.ex && ofNameKey(x.ex.name) === ofNameKey(B.holder))); const e = existing.find(x => ofNameKey(x.name) === ofNameKey(B.holder)); B.to = i >= 0 ? 'n' + i : e ? 'e' + e.id : 'new'; });
    window._phImp = { plan, banks };
    const newN = plan.filter(x => !x.ex).length, mrg = plan.filter(x => x.ex).length, phN2 = plan.reduce((s, x) => s + x.P.phones.length, 0);
    const T = targets();
    modal(`<div class="ofm"><div class="ofmh"><i>📥</i><div><b>استيراد دليل التليفون</b><small>راجع قبل ما تحفظ — مفيش حاجة اتحفظت لسه</small></div></div>
     <div class="oftot"><span>أشخاص جداد <b>${newN}</b></span><span>هيتضافوا على ناس موجودين <b>${mrg}</b></span><span>أرقام <b>${phN2}</b></span><span>حسابات بنك <b>${banks.length}</b></span></div>
     ${plan.filter(x => x.P.phones.length > 1).length ? `<p class="sm"><b>اتجمعوا في كارت واحد:</b> ${plan.filter(x => x.P.phones.length > 1).map(x => `${esc(x.P.name)} (${x.P.phones.length} أرقام)`).join('، ')}</p>` : ''}
     ${banks.length ? `<div class="ofsub"><b>🏦 كل حساب يتحط على مين؟</b>${banks.map((B, i) => `<div class="ofline"><span class="grow"><b>${esc(B.holder)}</b><small class="mut" style="display:block">${esc(B.bank)}${B.branch ? ' · ' + esc(B.branch) : ''}${B.acct ? ' · حساب ••••' + esc(B.acct.slice(-4)) : ''}${B.iban ? ' · IBAN ••••' + esc(B.iban.slice(-4)) : ''}</small></span><select onchange="window._phImp.banks[${i}].to=this.value"><option value="new" ${B.to === 'new' ? 'selected' : ''}>شخص جديد باسم «${esc(B.holder)}»</option>${T.map(t => `<option value="${t.v}" ${B.to === t.v ? 'selected' : ''}>${esc(t.t)}</option>`).join('')}</select></div>`).join('')}</div>` : ''}
     <div class="row ofmf"><span class="grow"></span><a class="btn w" onclick="closeModal()">إلغاء</a><a class="btn p" onclick="App.ofPhImportSave()">💾 استيراد</a></div></div>`);
  },
  async ofPhImportSave() {
    const { plan, banks } = window._phImp; const now = Date.now(); const ops = []; const ids = plan.map(x => x.ex ? x.ex.id : DB.newId('office_ph'));
    const docs = plan.map(x => x.ex ? { ...x.ex, phones: ofPhones(x.ex).map(y => ({ ...y })), banks: (x.ex.banks || []).map(b => ({ ...b })) } : { name: x.P.name, title: x.P.title, address: x.P.address, cat: '', notes: x.P.notes, phones: [], banks: [] });
    plan.forEach((x, i) => { const d = docs[i]; x.P.phones.forEach(p => { if (!d.phones.some(y => ofDigits(y.n) === ofDigits(p.n))) d.phones.push(p); }); if (!d.title) d.title = x.P.title; if (!d.address) d.address = x.P.address; if (!d.notes) d.notes = x.P.notes; });
    const extra = {};
    banks.forEach(B => {
      let d; if (B.to === 'new') { const id = DB.newId('office_ph'); d = { name: B.holder, title: '', address: '', cat: '', notes: '', phones: [], banks: [] }; extra[id] = d; }
      else if (B.to[0] === 'n') d = docs[+B.to.slice(1)];
      else { const id = B.to.slice(1); d = extra[id] || (extra[id] = (() => { const e = S.of.ph.find(x => x.id === id); return { ...e, phones: ofPhones(e).map(y => ({ ...y })), banks: (e.banks || []).map(b => ({ ...b })) }; })()); }
      if (!d.banks.some(b => (B.acct && b.acct === B.acct) || (B.iban && b.iban === B.iban))) d.banks.push({ bank: B.bank, branch: B.branch, acct: B.acct, iban: B.iban, holder: B.holder });
    });
    const put = (id, d, isNew) => { const data = { name: d.name, title: d.title || '', address: d.address || '', cat: d.cat || '', notes: d.notes || '', phones: d.phones, banks: d.banks, phone: d.phones[0] ? d.phones[0].n : '', phone2: d.phones[1] ? d.phones[1].n : '' }; ops.push(isNew ? { op: 'set', c: 'office_ph', id, data: { ...data, status: 'active', src: 'excel', createdAt: now, createdBy: S.auth.uid } } : { op: 'update', c: 'office_ph', id, data: { ...data, updatedAt: now } }); };
    plan.forEach((x, i) => put(ids[i], docs[i], !x.ex));
    Object.entries(extra).forEach(([id, d]) => put(id, d, !S.of.ph.some(x => x.id === id)));
    try { for (let i = 0; i < ops.length; i += 400) await DB.batch(ops.slice(i, i + 400)); log('of_ph_import', `${plan.length} شخص و ${banks.length} حساب بنك من ملف إكسل`); closeModal(); toast(`✅ اتستورد ${plan.length} شخص و ${banks.length} حساب بنك`, 'ok', 5000); } catch (e) { toast(authErr(e), 'bad'); }
  },

  // ---- شاشة الدخول وكلمات السر ----
  togglePw(id, a) { const i = document.getElementById(id); if (!i) return; i.type = i.type === 'password' ? 'text' : 'password'; if (a) a.textContent = i.type === 'password' ? '👁' : '🙈'; },
  forgotPw() { modal(`<h2>نسيت كلمة السر؟</h2><p>كلّم مدير البرنامج، وهو يقدر يقولك عليها.</p><p class="mut sm">لو مش فاكر اسم المستخدم كمان، المدير بيشوفه في شاشة «المستخدمين».</p><div class="row" style="justify-content:flex-end"><a class="btn p" onclick="closeModal()">تمام</a></div>`); },
  showPw(uid) { S.pwShow = S.pwShow || {}; S.pwShow[uid] = !S.pwShow[uid]; render(); },
  async changePass() {
    const a = $('#np').value, b = $('#np2').value; if (a.length < 6) return toast('كلمة المرور لازم 6 حروف على الأقل', 'bad'); if (a !== b) return toast('الكلمتين مش زي بعض', 'bad');
    try { await DB.changePassword(a); savePw(a); toast('✅ اتغيرت كلمة المرور', 'ok'); $('#np').value = ''; $('#np2').value = ''; }
    catch (e) { toast(e && e.code === 'auth/requires-recent-login' ? 'لازم تخرج وتدخل تاني الأول، وبعدين غيّر كلمة السر' : authErr(e), 'bad'); }
  },
  async install() {
    if (isStandalone()) return toast('البرنامج متثبت بالفعل ✅', 'ok');
    const ev = window._installEvt;
    if (ev) { ev.prompt(); try { const r = await ev.userChoice; if (r && r.outcome === 'accepted') window._installEvt = null; } catch (e) { } return; }
    const ios = /iphone|ipad|ipod/i.test(navigator.userAgent);
    modal(`<h2>⬇ تثبيت البرنامج</h2>${ios ? `<p>على الآيفون من <b>Safari</b>: دوس زرار <b>المشاركة</b> (المربع اللي طالع منه سهم) ← <b>إضافة إلى الشاشة الرئيسية</b>.</p>` : `<p><b>على الكمبيوتر (كروم أو إيدج):</b> في آخر خانة العنوان فوق هتلاقي أيقونة تثبيت 🖥️⬇، دوس عليها ← <b>تثبيت</b>. أو من قايمة كروم <b>⋮</b> ← <b>حفظ ومشاركة</b> ← <b>تثبيت الصفحة كتطبيق</b>.</p><p><b>على الموبايل (كروم):</b> قايمة <b>⋮</b> ← <b>إضافة إلى الشاشة الرئيسية</b> ← <b>تثبيت</b>.</p>`}<p class="mut sm">بعد التثبيت هتلاقي أيقونة «موازن» على سطح المكتب وفي قايمة ابدأ، والبرنامج بيفتح في شباك لوحده.</p><div class="row" style="justify-content:flex-end"><a class="btn p" onclick="closeModal()">تمام</a></div>`);
  }
};
// كلمة السر بتتحفظ عند المدير بس (قاعدة Firestore: صاحبها يكتب، والمدير بس يقرا)
function savePw(p) { if (!S.auth || !p) return; DB.set('pw', S.auth.uid, { pw: p, username: unameOf(S.auth.email), at: Date.now() }).catch(() => { }); }
Object.assign(App, OFB);
const OFP = {
  plEdit(table, id, preset) {
    if (!isAdmin()) return; const cfg = PLF[table]; const c = PLC();
    const row = id ? plAll(table).find(r => r[cfg.id] === id) : null;
    const d = row ? { ...row } : { ...(preset || {}) };
    if (!row) { if (table === 'tblPayments') d.PayType = d.PayType || 'دفعة'; if (table === 'tblPlots') { d.TotalShares = d.TotalShares || 24; d.PlotStatus = d.PlotStatus || 'شغالة'; d.MgmtPct = d.MgmtPct || 0; d.Commission = d.Commission || 0; } if (/Date$/.test((cfg.f.find(f => f[2] === 'date') || [])[0] || '')) d[cfg.f.find(f => f[2] === 'date')[0]] = todayISO(); if (table === 'tblUnitsLeft') d.Sold = false; }
    if (table === 'tblExpenses') d._split = row ? c.splits.filter(s => s.ExpID === id).map(s => s.PartnerID) : [];
    if (table === 'tblDist' && row && row.ToPlotID && row.PayID) { const y = plAll('tblPayments').find(p => p.PayID === row.PayID); d._toPartner = y ? y.PartnerID : ''; }
    if (table === 'tblGroupItems' && !d.PlotID && d.GroupID) { const g = plRows('tblGroups').find(x => x.GroupID === d.GroupID); if (g) d.PlotID = g.PlotID; }
    window._ple = { table, id, d, isNew: !row };
    OFP._plForm();
  },
  _plForm() {
    const E = window._ple, cfg = PLF[E.table], d = E.d, c = PLC();
    const pid = E.table === 'tblPlots' ? d.PlotID : d.PlotID; const plot = pid && c.P[pid];
    const partnersOf = p => c.PT.filter(x => x.PlotID === p).sort((a, b) => a.PartnerName.localeCompare(b.PartnerName, 'ar'));
    const names = plNames();
    const fld = ([k, n, type, req, opts, hint]) => {
      const v = d[k] == null ? '' : d[k]; const lab = `<span>${n}${req ? ' *' : ''}</span>`; const on = `oninput="window._ple.d.${k}=this.value"`;
      if (type === 'num') return `<label class="f"><span>${n}${req ? ' *' : ''}</span><input type="number" inputmode="decimal" step="any" value="${esc(v)}" ${on}></label>`;
      if (type === 'date') return `<label class="f">${lab}<input type="date" value="${esc(v)}" ${on}></label>`;
      if (type === 'area') return `<label class="f full">${lab}<input value="${esc(v)}" ${on}></label>`;
      if (type === 'bool') return `<label class="ofchk full"><input type="checkbox" ${v === true || v === 'True' || v === '1' ? 'checked' : ''} onchange="window._ple.d.${k}=this.checked"><span>${n}</span><small></small></label>`;
      if (type === 'sel') return `<label class="f">${lab}<select onchange="window._ple.d.${k}=this.value">${opts.map(o => `<option value="${o}" ${o === (v || '') ? 'selected' : ''}>${o || '—'}</option>`).join('')}${v && !opts.includes(v) ? `<option selected>${esc(v)}</option>` : ''}</select>${hint ? `<small class="mut">${hint}</small>` : ''}</label>`;
      if (type === 'name') return `<label class="f">${lab}<input list="plNL" value="${esc(v)}" ${on}></label>`;
      if (type === 'partner') return `<label class="f">${lab}<select onchange="window._ple.d.${k}=this.value"><option value=""></option>${partnersOf(pid).map(p => `<option value="${p.PartnerID}" ${p.PartnerID === v ? 'selected' : ''}>${esc(p.PartnerName)} (${plN(p.Shares)} سهم)</option>`).join('')}</select></label>`;
      if (type === 'partnerName') return `<label class="f">${lab}<select onchange="window._ple.d.${k}=this.value||null"><option value="">— الشركة / الحساب العام —</option>${partnersOf(pid).map(p => `<option ${p.PartnerName === v ? 'selected' : ''}>${esc(p.PartnerName)}</option>`).join('')}</select></label>`;
      if (type === 'group') return `<label class="f">${lab}<select onchange="window._ple.d.${k}=this.value||null"><option value="">—</option>${plRows('tblGroups').filter(g => g.PlotID === pid).map(g => `<option value="${g.GroupID}" ${g.GroupID === v ? 'selected' : ''}>${esc(g.GroupName)}</option>`).join('')}</select></label>`;
      if (type === 'plot') return `<label class="f">${lab}<select onchange="window._ple.d.${k}=this.value||null;${k === 'ToPlotID' ? 'window._ple.d._toPartner=\'\';App._plForm()' : ''}">${plPlotOpts(v, true)}</select></label>`;
      if (type === 'toPartner') { if (!d.ToPlotID) return ''; return `<label class="f"><span>${n} *</span><select onchange="window._ple.d._toPartner=this.value"><option value=""></option>${partnersOf(d.ToPlotID).map(p => `<option value="${p.PartnerID}" ${p.PartnerID === d._toPartner ? 'selected' : ''}>${esc(p.PartnerName)}</option>`).join('')}</select><small class="mut">هتتسجل له دفعة في القطعة التانية بنفس المبلغ</small></label>`; }
      if (type === 'split') return `<div class="f full"><span>${n}</span><div class="plsplit">${partnersOf(pid).map(p => `<label><input type="checkbox" ${d._split.includes(p.PartnerID) ? 'checked' : ''} onchange="App._plSplit('${p.PartnerID}',this.checked)"> ${esc(p.PartnerName)}</label>`).join('')}</div><small class="mut">ما تعلّمش على حد = على كل الشركاء بالأسهم. علّم على ناس معينين = المصروف عليهم هما بس.</small></div>`;
      return `<label class="f">${lab}<input value="${esc(v)}" ${on}></label>`;
    };
    const head = E.table === 'tblPlots' ? (E.isNew ? 'قطعة جديدة' : `بيانات قطعة ${esc(d.PlotNo || '')}`) : `${E.isNew ? '' : 'تعديل '}${cfg.t}`;
    const plotSel = E.table !== 'tblPlots' && E.table !== 'tblAmanat' ? `<label class="f full"><span>القطعة *</span><select onchange="window._ple.d.PlotID=this.value;App._plForm()" ${E.isNew ? '' : 'disabled'}><option value=""></option>${plPlotOpts(pid)}</select></label>` : '';
    modal(`<div class="ofm"><div class="ofmh"><i>${cfg.i}</i><div><b>${head}</b><small>قطع الشراكة${plot ? ` — ق${esc(plot.PlotNo)} ${esc(plot.Location || '')}` : ''}</small></div></div>
     ${E.d._void ? '<div class="pill rd" style="margin-bottom:10px">السطر ده ملغي</div>' : ''}
     <datalist id="plNL">${names.map(n => `<option>${esc(n)}</option>`).join('')}</datalist>
     <div class="ofgrid">${plotSel}${(pid || E.table === 'tblPlots' || E.table === 'tblAmanat') ? cfg.f.map(fld).join('') : '<p class="mut full">اختار القطعة الأول</p>'}</div>
     <div class="row ofmf">${!E.isNew && !E.d._void ? `<a class="btn d sm" onclick="App.plVoid()">إلغاء السطر</a>` : ''}<span class="grow"></span><a class="btn w" onclick="closeModal()">رجوع</a>${E.d._void ? '' : '<a class="btn p" onclick="App.plSave()">💾 حفظ</a>'}</div></div>`);
  },
  _plSplit(pid, on) { const s = window._ple.d._split; const i = s.indexOf(pid); if (on && i < 0) s.push(pid); if (!on && i >= 0) s.splice(i, 1); },
  async plSave() {
    const E = window._ple, cfg = PLF[E.table], d = E.d, c = PLC();
    if (E.table !== 'tblPlots' && E.table !== 'tblAmanat' && !d.PlotID) return toast('اختار القطعة', 'bad');
    for (const [k, n, type, req] of cfg.f) { if (req && (d[k] === undefined || d[k] === null || String(d[k]).trim() === '')) return toast('اكتب: ' + n, 'bad'); }
    cfg.f.filter(f => f[2] === 'num').forEach(([k]) => { if (d[k] !== '' && d[k] != null) d[k] = +d[k]; else d[k] = null; });
    if (E.table === 'tblDist' && d.ToPlotID && !d._toPartner) return toast('اختار اسمه في القطعة التانية', 'bad');
    if (E.table === 'tblDist' && d.ToPlotID === d.PlotID) return toast('القطعة التانية لازم تكون غير القطعة دي', 'bad');
    if (E.table === 'tblPartners') { const dup = c.PT.find(p => p.PlotID === d.PlotID && p.PartnerName.trim() === String(d.PartnerName).trim() && p.PartnerID !== E.id); if (dup) return toast('الشريك ده موجود في القطعة دي', 'bad'); const tot = c.PT.filter(p => p.PlotID === d.PlotID && p.PartnerID !== E.id).reduce((a, p) => a + plN(p.Shares), 0) + plN(d.Shares); const all = plN((c.P[d.PlotID] || {}).TotalShares); if (all && tot > all + 1e-9 && !await confirmD(`مجموع أسهم الشركاء هيبقى ${tot} وعدد أسهم القطعة ${all}. تكمل؟`)) return; }
    const now = Date.now(), by = S.auth.uid;
    const clean = o => { const r = {}; Object.keys(o).forEach(k => { if (k[0] !== '_' || k === '_void') r[k] = o[k] === undefined ? null : o[k]; }); return r; };
    try {
      let newId = E.id;
      await DB.txn(async t => {
        const need = [E.table]; if (E.table === 'tblExpenses') need.push('tblExpSplit'); if (E.table === 'tblDist') need.push('tblPayments');
        const docs = {}; for (const tb of need) { const x = await t.get('plotsdb', tb); docs[tb] = x ? { ...x } : { rows: [] }; delete docs[tb].id; docs[tb].rows = [...(docs[tb].rows || [])]; }
        const rows = docs[E.table].rows; const nid = () => String(Math.max(0, ...rows.map(r => +r[cfg.id] || 0)) + 1);
        const rec = clean(d); rec.webAt = now; rec.webBy = by;
        if (E.isNew) { newId = nid(); rec[cfg.id] = newId; rows.push(rec); } else { const i = rows.findIndex(r => r[cfg.id] === E.id); if (i < 0) throw new Error('السطر اتغير أو اتلغى من جهاز تاني'); rows[i] = { ...rows[i], ...rec }; }
        if (E.table === 'tblExpenses') { const sp = docs.tblExpSplit.rows; sp.forEach(s => { if (s.ExpID === newId && !s._void && !d._split.includes(s.PartnerID)) s._void = true; }); const has = new Set(sp.filter(s => s.ExpID === newId && !s._void).map(s => s.PartnerID)); let mx = Math.max(0, ...sp.map(s => +s.SplitID || 0)); d._split.forEach(p => { if (!has.has(p)) sp.push({ SplitID: String(++mx), ExpID: newId, PartnerID: p, webAt: now }); }); }
        if (E.table === 'tblDist') {
          const pr = docs.tblPayments.rows; const me = rows.find(r => r[cfg.id] === newId); const link = me.PayID ? pr.find(y => y.PayID === me.PayID) : null; const plotNo = (c.P[d.PlotID] || {}).PlotNo;
          if (d.ToPlotID) { const pay = { PlotID: d.ToPlotID, PartnerID: d._toPartner, PayDate: d.DistDate || null, Amount: +d.Amount, PayType: 'دفعة', PayFor: null, PaidBy: null, PaidTo: null, Notes: `دخول من نصيبه في ق${plotNo}${d.Notes ? ' — ' + d.Notes : ''}`, webAt: now, webBy: by };
            if (link) Object.assign(link, pay, { _void: false }); else { const pid2 = String(Math.max(0, ...pr.map(y => +y.PayID || 0)) + 1); pr.push({ PayID: pid2, ...pay }); me.PayID = pid2; } }
          else if (link) { link._void = true; link.webAt = now; me.PayID = null; }
        }
        Object.entries(docs).forEach(([tb, doc]) => t.set('plotsdb', tb, { ...doc, at: now, webAt: now }));
      });
      log('pl_edit', `${cfg.t}${E.isNew ? ' جديد' : ' — تعديل'}: ${plNo(d.PlotID) || ''} ${d.PartnerName || d.Item || d.Unit || d.GroupName || d.Holder || ''} ${d.Amount != null ? fmt(+d.Amount) : ''}`.trim());
      closeModal(); toast('✅ اتحفظ', 'ok');
      if (E.table === 'tblPlots' && E.isNew) location.hash = 'project/' + newId;
    } catch (e) { toast(esc(e.message || authErr(e)), 'bad'); }
  },
  async plVoid() {
    const E = window._ple, cfg = PLF[E.table], d = E.d, c = PLC();
    // ما ينفعش نلغي حاجة عليها حركات
    const used = { tblPlots: () => c.PT.some(p => p.PlotID === E.id) || plRows('tblPayments').some(y => y.PlotID === E.id), tblPartners: () => plRows('tblPayments').some(y => y.PartnerID === E.id) || plRows('tblDist').some(x => x.PartnerID === E.id) || plRows('tblGroupItems').some(x => x.PartnerID === E.id), tblGroups: () => c.PT.some(p => p.GroupID === E.id) || plRows('tblGroupItems').some(x => x.GroupID === E.id) }[E.table];
    if (used && used()) return toast('ما ينفعش يتلغي: عليه حركات أو شركاء. ألغي الحركات الأول.', 'bad', 6000);
    if (E.table === 'tblPayments' && plRows('tblDist').some(x => x.PayID === E.id)) return toast('الدفعة دي جاية من توزيع في قطعة تانية — ألغي التوزيع من هناك.', 'bad', 6000);
    if (!await confirmD(`تلغي ${cfg.t} ده؟<br>مش هيتمسح، هيتعلّم «ملغي» ومش هيدخل في الحسابات.`, 'إلغاء', true)) return;
    const now = Date.now();
    try {
      await DB.txn(async t => {
        const need = [E.table]; if (E.table === 'tblDist' && d.PayID) need.push('tblPayments'); if (E.table === 'tblExpenses') need.push('tblExpSplit');
        const docs = {}; for (const tb of need) { const x = await t.get('plotsdb', tb); docs[tb] = x ? { ...x } : { rows: [] }; delete docs[tb].id; docs[tb].rows = [...(docs[tb].rows || [])]; }
        const r = docs[E.table].rows.find(x => x[cfg.id] === E.id); if (r) { r._void = true; r.webAt = now; }
        if (docs.tblPayments) { const y = docs.tblPayments.rows.find(x => x.PayID === d.PayID); if (y) { y._void = true; y.webAt = now; } }
        if (docs.tblExpSplit) docs.tblExpSplit.rows.forEach(s => { if (s.ExpID === E.id) s._void = true; });
        Object.entries(docs).forEach(([tb, doc]) => t.set('plotsdb', tb, { ...doc, at: now, webAt: now }));
      });
      log('pl_void', `${cfg.t}: ${plNo(d.PlotID) || ''} ${d.PartnerName || d.Item || d.Unit || ''} ${d.Amount != null ? fmt(+d.Amount) : ''}`.trim()); closeModal(); toast('اتلغى', 'ok');
    } catch (e) { toast(esc(e.message || authErr(e)), 'bad'); }
  }
};
Object.assign(App, OFP);
const OFQ = {
  _pjDots(v) { const d = $('#pjDots'); if (!d) return; const n = Math.max(4, v.length); d.innerHTML = Array.from({ length: n }, (_, i) => `<i class="${i < v.length ? 'on' : ''}"></i>`).join(''); },
  _pjKey(k) { const i = $('#pjPin'); if (!i) return; if (k === '⌫') i.value = i.value.slice(0, -1); else if (k === '✓') return App.pjUnlock(); else if (i.value.length < 8) i.value += k; OFQ._pjDots(i.value); if (i.value.length >= 4 && pjLockDoc() && i.value.length === (pjLockDoc().len || 4)) App.pjUnlock(); },
  async pjUnlock() {
    const i = $('#pjPin'), d = pjLockDoc(); if (!i || !d) return;
    const bl = tryBlockedMsg('pj'); if (bl) { $('#pjErr').textContent = bl; i.value = ''; OFQ._pjDots(''); return; }
    const h = await pjHash(i.value, d.salt);
    if (h === d.hash) { tryOk('pj'); try { sessionStorage.setItem('pjUnlock', Date.now()); } catch (e) { } render(); }
    else { $('#pjErr').textContent = tryFail('pj', 'المشاريع'); i.value = ''; OFQ._pjDots(''); const c = $('.pjlock-card'); if (c) { c.classList.remove('shake'); void c.offsetWidth; c.classList.add('shake'); } }
  },
  pjLockNow() { try { sessionStorage.removeItem('pjUnlock'); } catch (e) { } render(); },
  pjLockSettings() {
    const has = pjLockDoc() && pjLockDoc().hash;
    modal(`<div class="ofm"><div class="ofmh"><i>🔒</i><div><b>${has ? 'الرقم السري للمشاريع' : 'اعمل رقم سري للمشاريع'}</b><small>بيتطلب كل ما تفتح المشاريع — وبيتقفل لوحده بعد 15 دقيقة من غير استخدام</small></div></div>
     <div class="ofgrid"><label class="f"><span>الرقم السري الجديد (4 لـ 8 أرقام)</span><input id="pjN1" type="password" inputmode="numeric" maxlength="8"></label><label class="f"><span>اكتبه تاني</span><input id="pjN2" type="password" inputmode="numeric" maxlength="8"></label></div>
     <p class="mut sm">ده قفل إضافي للخصوصية فوق حساب المدير. لو نسيته، أي مدير يقدر يغيّره من هنا وهو فاتح المشاريع.</p>
     <div class="row ofmf">${has ? '<a class="btn d sm" onclick="App.pjLockSave(true)">شيل الرقم السري</a>' : ''}<span class="grow"></span><a class="btn w" onclick="closeModal()">رجوع</a><a class="btn p" onclick="App.pjLockSave()">💾 حفظ</a></div></div>`);
  },
  async pjLockSave(remove) {
    try {
      if (remove) { if (!await confirmD('تشيل الرقم السري؟ المشاريع هتفتح من غير رقم.', 'شيله', true)) return; await DB.set('plotsdb', 'zLock', { hash: '', salt: '', len: 0, at: Date.now(), by: S.auth.uid }); closeModal(); toast('اتشال الرقم السري', 'ok'); return; }
      const a = $('#pjN1').value, b = $('#pjN2').value;
      if (!/^\d{4,8}$/.test(a)) return toast('الرقم السري لازم يكون من 4 لـ 8 أرقام', 'bad'); if (a !== b) return toast('الرقمين مش زي بعض', 'bad');
      const salt = Math.random().toString(36).slice(2) + Date.now().toString(36);
      await DB.set('plotsdb', 'zLock', { hash: await pjHash(a, salt), salt, len: a.length, at: Date.now(), by: S.auth.uid });
      try { sessionStorage.setItem('pjUnlock', Date.now()); } catch (e) { } closeModal(); toast('✅ اتحفظ الرقم السري', 'ok'); log('pl_lock', 'رقم سري للمشاريع');
    } catch (e) { toast(authErr(e), 'bad'); }
  }
};
Object.assign(App, OFQ);
const OFR = {
  qkSet(k, v, quiet) {
    const q = S.qk;
    if (['party', 'from', 'to'].includes(k)) { if (v) { const per = qkPerson(v); const other = k === 'to' ? q.from : k === 'from' ? q.to : null; q[k] = { s: v, m: other && other.m ? other.m : per && per.mains[0] ? per.mains[0].m : '' }; } else q[k] = null; }
    else q[k] = v;
    if (k === 'kind') { q.party = null; q.from = null; q.to = null; }
    if (!quiet) render();
  },
  qkMain(slot, m) { if (S.qk[slot]) { S.qk[slot].m = m; render(); } },
  qkAmt(el) { const raw = parseAmt(el.value); S.qk.amount = raw; const pos = el.value.length - el.selectionStart; el.value = fmtAmt(raw) || (el.value.endsWith('.') ? el.value : ''); try { const p = Math.max(0, el.value.length - pos); el.setSelectionRange(p, p); } catch (e) { } clearTimeout(window._qkT); window._qkT = setTimeout(() => { const f = document.activeElement === el; render(); if (f) { const n = $('#qkA'); if (n) { n.focus(); const p = n.value.length; n.setSelectionRange(p, p); } } }, 600); },
  qkFilter(slot, txt) {
    const box = $('#qkL_' + slot); if (!box) return; const t = norm(txt || '');
    if (!t) { box.innerHTML = ''; return; }
    const hits = qkPersons().filter(p => norm(p.s).includes(t)).slice(0, 8);
    box.innerHTML = hits.map(p => `<a onclick="App.qkSet('${slot}','${esc(p.s)}')"><b>${subN(p.s)}</b><small>${p.n ? esc(p.mains.slice(0, 2).map(x => x.m).join(' · ')) + ` · ${p.n} مرة` : 'ما اتسجلش عليه قبل كده'}</small></a>`).join('') || `<div class="mut sm" style="padding:10px 14px">الاسم ده مش موجود — ضيفه الأول من شاشة <a class="lnk" href="#accounts">الحسابات</a></div>`;
  },
  qkReset() { S.qk = null; render(); },
  async qkSave() {
    const q = S.qk, d = D(), a = +q.amount || 0;
    if (!q.date) return toast('اختار التاريخ', 'bad'); if (!(a > 0)) return toast('اكتب المبلغ', 'bad');
    if (q.kind === 'move' ? !(q.from && q.to) : !q.party) return toast('اختار الاسم', 'bad');
    if ([q.party, q.from, q.to].some(x => x && !x.m)) return toast('اختار المشروع / القطعة', 'bad');
    if (q.kind === 'move' && qkKey(q.from.m, q.from.s) === qkKey(q.to.m, q.to.s)) return toast('الحسابين لازم يكونوا مختلفين', 'bad');
    const memo = [String(q.memo || '').trim(), String(q.notes || '').trim()].filter(Boolean).join(' — ');
    if (!memo) return toast('اكتب البيان', 'bad');
    const L = qkLines(q); for (const l of L) { if (!d.mains.includes(l.main) || !d.subs.includes(l.sub)) return toast(`الحساب «${esc(l.main)} / ${esc(l.sub)}» مش موجود في الحسابات`, 'bad'); }
    const pay = q.pay + (q.pay === 'شيك' && q.chk ? ' رقم ' + q.chk.trim() : '');
    const cl = L.map(l => ({ date: q.date, main: l.main, sub: l.sub, memo, pay, dr: r2(l.dr), cr: r2(l.cr) }));
    const wb0 = qkWalletBal(), wb1 = wb0 + (q.kind === 'in' ? a : q.kind === 'out' ? -a : 0);
    const btn = $('#qkSave'); if (btn) btn.style.pointerEvents = 'none';
    try {
      const r = await DB.createEntry({ date: q.date, memo, pay, lines: cl, status: 'active', quick: q.kind, createdAt: Date.now(), createdBy: S.auth.uid, createdByName: S.me.name }, d.maxQ + 1);
      log('entry_add', `قيد ${r.qn} — ${memo} — ${fmt(a)}`, r.id);
      S.qk = { kind: q.kind, date: q.date, amount: '', pay: q.pay, chk: '', memo: '', notes: '', party: null, from: null, to: null }; render();
      modal(`<div class="qkdone"><div class="ic">✓</div><h2>اتسجل القيد رقم ${r.qn}</h2><p>${q.kind === 'in' ? 'دخل' : q.kind === 'out' ? 'خرج' : 'اتنقل'} <b>${fmt(a)}</b> جنيه${q.kind !== 'move' ? ` — رصيد المحفظة دلوقتي <b>${fmt(wb1)}</b>` : ''}</p><div class="row" style="justify-content:center;gap:8px"><a class="btn w" onclick="closeModal();location.hash='entry/${r.id}'">افتح القيد</a><a class="btn p" onclick="closeModal()">سجّل حركة تانية</a></div></div>`);
    } catch (e) { toast(authErr(e), 'bad'); if (btn) btn.style.pointerEvents = ''; }
  }
};
Object.assign(App, OFR);
const OFS = {
  forgotPin(kind) {
    if (kind === 'pj' && !isAdmin()) return toast('ده للمدير بس', 'bad');
    modal(`<div class="ofm"><div class="ofmh"><i>🔑</i><div><b>نسيت الرقم السري؟</b><small>اكتب باسوورد دخولك للبرنامج، وبعدين اعمل رقم سري جديد</small></div></div>
     <label class="f"><span>باسوورد الدخول بتاعك (اللي بتدخل بيه البرنامج)</span><div class="pwbox"><input id="fpPw" type="password" autocomplete="current-password"><a class="eye" onclick="App.togglePw('fpPw',this)">👁</a></div></label>
     <div class="ofgrid"><label class="f"><span>الرقم السري الجديد (4 لـ 8 أرقام)</span><input id="fpN1" type="password" inputmode="numeric" maxlength="8"></label><label class="f"><span>اكتبه تاني</span><input id="fpN2" type="password" inputmode="numeric" maxlength="8"></label></div>
     <p class="mut sm">${kind === 'me' ? 'كل حركاتك وأرصدتك هتفضل زي ما هي، والرقم السري بس هو اللي هيتغير.' : 'المشاريع وبياناتها هتفضل زي ما هي، والرقم السري بس هو اللي هيتغير.'}</p>
     <div class="row ofmf"><span class="grow"></span><a class="btn w" onclick="closeModal()">رجوع</a><a class="btn p" id="fpGo" onclick="App.fpSave('${kind}')">💾 حفظ الرقم الجديد</a></div></div>`);
    setTimeout(() => { const i = $('#fpPw'); if (i) i.focus(); }, 50);
  },
  async fpSave(kind) {
    const pw = $('#fpPw').value, a = ($('#fpN1').value || '').trim(), b = ($('#fpN2').value || '').trim();
    if (!pw) return toast('اكتب باسوورد الدخول بتاعك', 'bad');
    if (!/^\d{4,8}$/.test(a)) return toast('الرقم السري لازم يكون من 4 لـ 8 أرقام', 'bad'); if (a !== b) return toast('الرقمين مش زي بعض', 'bad');
    if (kind === 'pj' && !isAdmin()) return toast('ده للمدير بس', 'bad');
    const btn = $('#fpGo'); if (btn) btn.style.pointerEvents = 'none';
    try { await DB.reauth(pw); }
    catch (e) { if (btn) btn.style.pointerEvents = ''; const c = (e && e.code) || ''; return toast(/invalid-credential|wrong-password|invalid-login|user-mismatch/.test(c) ? 'باسوورد الدخول غلط' : /too-many/.test(c) ? 'محاولات كتير غلط، استنى شوية وجرّب تاني' : authErr(e), 'bad'); }
    const salt = Math.random().toString(36).slice(2) + Date.now().toString(36), h = await pjHash(a, salt);
    try {
      if (kind === 'pj') { await DB.set('plotsdb', 'zLock', { hash: h, salt, len: a.length, at: Date.now(), by: S.auth.uid }); tryOk('pj'); try { sessionStorage.setItem('pjUnlock', Date.now()); } catch (e) { } log('pin_reset', 'المشاريع'); }
      else { await meSave(d => { d.pin = { h, salt }; }); tryOk(meTryKey()); S.meUntil = Date.now() + ME_IDLE; }
      closeModal(); toast('✅ اتعمل رقم سري جديد', 'ok'); render();
    } catch (e) { if (btn) btn.style.pointerEvents = ''; toast(authErr(e), 'bad'); }
  },
  async backupNow() {
    if (!isAdmin()) return toast('النسخة الكاملة للمدير بس', 'bad');
    const t = toast('⏳ جاري تجهيز نسخة كاملة من كل البرنامج…', '', 0); const cols = {}; let n = 0; const miss = [];
    try { for (const c of BK_COLS) { try { cols[c] = await DB.getAll(c); n += cols[c].length; } catch (e) { miss.push(BK_NAMES[c] || c); } } } finally { t.remove(); }
    const stamp = fmtDate(Date.now()).replace(/\//g, '-');
    download(`نسخة كاملة موازن الحسابات ${stamp}.json`, JSON.stringify({ app: 'mowazen-accounts', format: 2, version: APP_VERSION, at: Date.now(), by: S.me && S.me.username, collections: cols }), 'application/json');
    if (window.XLSX) {
      const wb = XLSX.utils.book_new(), used = new Set();
      const acts = (cols.entries || S.entries).filter(e => e.status !== 'void' && !e._void);
      const rows = []; [...acts].sort((a, b) => (a.date || '').localeCompare(b.date || '') || a.qn - b.qn).forEach(e => (e.lines || []).forEach(l => rows.push({ 'رقم القيد': e.qn, 'التاريخ': fmtDate(l.date || e.date), 'الحساب الرئيسي': l.main, 'الحساب الفرعي': l.sub, 'البيان': l.memo || e.memo || '', 'مدين': +l.dr || 0, 'دائن': +l.cr || 0, 'طريقة الدفع': l.pay || e.pay || '' })));
      bkSheet(wb, 'القيود', rows, used);
      bkSheet(wb, 'الحسابات', (cols.accounts || S.accounts).map(a => ({ 'الكود': a.code, 'الحساب الرئيسي': a.main || '', 'الحساب الفرعي': a.sub || '', 'التصنيف': a.cls || '', 'المنطقة': a.area || '' })), used);
      ['installments', 'instPayments', 'receipts', 'obligations'].forEach(c => bkSheet(wb, BK_NAMES[c], (cols[c] || []).filter(x => !x._void), used));
      (cols.plotsdb || []).forEach(d => { if (Array.isArray(d.rows)) bkSheet(wb, 'قطع ' + d.id, d.rows.filter(r => !r._void), used); });
      ['office_tx', 'office_emp', 'office_pay', 'office_ph'].forEach(c => bkSheet(wb, BK_NAMES[c], (cols[c] || []).filter(x => !x._void), used));
      bkSheet(wb, 'سجل التعديلات', (cols.entries_hist || []).map(h => ({ 'رقم القيد': h.qn, 'الوقت': fmtDT(h.at), 'مين': h.name || '', 'السبب': h.why || '' })), used);
      wb.Workbook = { Views: [{ RTL: true }] }; XLSX.writeFile(wb, `نسخة كاملة موازن الحسابات ${stamp}.xlsx`);
    }
    try { await DB.set('meta', 'backup', { at: Date.now(), by: S.auth.uid, entries: (cols.entries || []).length, docs: n }); log('backup', `نسخة كاملة: ${n} سجل`); } catch (e) { }
    toast(`✅ نزلت نسخة كاملة (${plf(n)} سجل) في ملفين: JSON وExcel. حطهم على Google Drive أو فلاشة.${miss.length ? '<br>⚠️ ما اتنزلش: ' + miss.join('، ') : ''}`, miss.length ? 'bad' : 'ok', 9000);
  },
  async restoreFull(data) {
    if (!isAdmin()) return toast('للمدير بس', 'bad');
    if (S.entries.length) return toast('البرنامج فيه بيانات، والاسترجاع بيشتغل على برنامج فاضي بس', 'bad');
    const cols = data.collections || {}; const list = Object.entries(cols).filter(([c, a]) => Array.isArray(a) && a.length);
    if (!await confirmD(`هيترجع البرنامج من نسخة يوم <b>${fmtDT(data.at)}</b>:<br>${list.map(([c, a]) => `${BK_NAMES[c] || c}: <b>${plf(a.length)}</b>`).join('<br>')}`, 'رجّع النسخة')) return;
    const ops = []; list.forEach(([c, a]) => a.forEach(x => { const { id, ...d } = x; if (id) ops.push({ op: 'set', c, id, data: d }); }));
    const t = toast('⏳ جاري الاسترجاع…', '', 0);
    try { await DB.batch(ops); t.remove(); log('restore', `${ops.length} سجل من نسخة ${fmtDT(data.at)}`); toast(`✅ اترجع ${plf(ops.length)} سجل. راجع ميزان المراجعة.`, 'ok', 9000); location.hash = 'trial'; }
    catch (e) { t.remove(); toast(authErr(e), 'bad'); }
  }
};
Object.assign(App, OFS);

const OFM = {
  async meSetPin() {
    const a = ($('#mePin1').value || '').trim(), b = ($('#mePin2').value || '').trim();
    if (!/^\d{4,8}$/.test(a)) return toast('الرقم السري لازم يكون من 4 لـ 8 أرقام', 'bad'); if (a !== b) return toast('الرقمين مش زي بعض', 'bad');
    const salt = Math.random().toString(36).slice(2), h = await pjHash(a, salt), cur = $('#meCur').value;
    try { await meSave(d => { d.pin = { h, salt }; d.cur = cur; }); S.meUntil = Date.now() + ME_IDLE; toast('اتعمل الرقم السري ✓'); render(); } catch (e) { toast(authErr(e), 'bad'); }
  },
  async meUnlock() {
    const v = ($('#mePin').value || '').trim(), p = S.priv && S.priv.pin; if (!p) return;
    const bl = tryBlockedMsg(meTryKey()); if (bl) { $('#mePin').value = ''; return toast(bl, 'bad'); }
    if (await pjHash(v, p.salt) === p.h) { tryOk(meTryKey()); S.meUntil = Date.now() + ME_IDLE; render(); } else { toast(tryFail(meTryKey()), 'bad'); const i = $('#mePin'); if (i) { i.value = ''; i.focus(); } }
  },
  meLock() { S.meUntil = 0; render(); },
  meF(k, v, quiet) { S.meF = S.meF || {}; S.meF[k] = v; if (quiet) { clearTimeout(window._meT); window._meT = setTimeout(() => { const f = document.activeElement && document.activeElement.selectionStart; render(); const i = document.querySelector('.mefil input'); if (i) { i.focus(); try { i.setSelectionRange(f, f); } catch (e) { } } }, 350); } else render(); },
  meNew(t, pre) { if (!meOpen()) return render(); S.meD = { id: null, t, amount: '', date: todayISO(), person: '', cat: '', note: '', ...(pre || {}) }; meForm(); },
  meEdit(id) { const r = meRows().find(x => x.id === id); if (!r) return; S.meD = { ...r }; meForm(); },
  meT(t) { S.meD.t = t; meForm(); },
  async meSaveRow() {
    const d = S.meD, a = +parseAmt($('#meA').value) || 0;
    d.date = $('#meDt').value; d.note = ($('#meN').value || '').trim();
    if ($('#meP')) d.person = ($('#meP').value || '').trim(); if ($('#meC')) d.cat = $('#meC').value;
    if (!(a > 0)) return toast('اكتب المبلغ', 'bad'); if (!d.date) return toast('اختار التاريخ', 'bad');
    const isPer = ['lend', 'back', 'dep', 'ret'].includes(d.t);
    if (isPer && !d.person) return toast('اكتب اسم الشخص', 'bad');
    if (d.t === 'exp' && !d.cat) return toast('اختار البند', 'bad');
    const row = { id: d.id || ('m' + Date.now().toString(36) + Math.random().toString(36).slice(2, 5)), t: d.t, amount: a, date: d.date, person: isPer ? d.person : '', cat: d.t === 'exp' ? d.cat : '', note: d.note, at: d.at || Date.now() };
    try { await meSave(x => { const i = x.rows.findIndex(z => z.id === row.id); if (i >= 0) x.rows[i] = { ...x.rows[i], ...row, edAt: Date.now() }; else x.rows.push(row); }); closeModal(); toast('اتحفظ ✓'); } catch (e) { toast(authErr(e), 'bad'); }
  },
  async meDel(id) { if (!confirm('تمسح الحركة دي؟')) return; try { await meSave(x => { const r = x.rows.find(z => z.id === id); if (r) r._void = Date.now(); }); closeModal(); toast('اتمسحت'); } catch (e) { toast(authErr(e), 'bad'); } },
  mePerson(name, kind) {
    const dep = kind === 'dep', A = dep ? 'dep' : 'lend', Bk = dep ? 'ret' : 'back';
    const R = meRows().filter(r => r.person === name && (r.t === A || r.t === Bk)).sort((a, b) => (a.date || '').localeCompare(b.date || ''));
    let bal = 0; const rows = R.map(r => { bal += r.t === A ? +r.amount : -r.amount; return `<tr onclick="App.meEdit('${r.id}')"><td class="nw">${pjD(r.date)}</td><td>${r.t === A ? (dep ? '📥 ساب عندي' : '🤝 اتسلف') : (dep ? '📤 رجّعتله' : '↩️ رجّع')}${r.note ? ` <small class="mut">— ${esc(r.note)}</small>` : ''}</td><td class="n ${(r.t === A) !== dep ? 'r' : 'g'}">${pjN(meF3(r.amount))}</td><td class="n"><b>${pjN(meF3(bal))}</b></td></tr>`; }).join('');
    modal(`<div class="ofm"><div class="ofmh"><i>${dep ? '📥' : '🤝'}</i><div><b>${esc(name)}</b><small>${dep ? 'كشف الأمانات — الباقي عندي ليه' : 'كشف السلف — الباقي عنده'} ${meM(bal)}</small></div></div>
     <div class="pjtbl"><table><thead><tr><th>التاريخ</th><th>الحركة</th><th class="n">المبلغ</th><th class="n">${dep ? 'الباقي عندي ليه' : 'الباقي عنده'}</th></tr></thead><tbody>${rows}</tbody></table></div>
     <div class="row ofmf"><a class="btn w" onclick="closeModal()">رجوع</a><span class="grow"></span>${dep ? `<a class="btn" onclick="App.meNew('dep',{person:'${esc(name)}'})">📥 أمانة تانية</a><a class="btn p" onclick="App.meNew('ret',{person:'${esc(name)}'})">📤 رجّعتله</a>` : `<a class="btn" onclick="App.meNew('lend',{person:'${esc(name)}'})">🤝 سلفة تانية</a><a class="btn p" onclick="App.meNew('back',{person:'${esc(name)}'})">↩️ رجعلي</a>`}</div></div>`);
  },
  meSettings() {
    modal(`<div class="ofm"><div class="ofmh"><i>⚙️</i><div><b>إعدادات حسابي الخاص</b><small>الرقم السري والعملة ورصيد البداية</small></div></div>
     <div class="ofgrid"><label class="f"><span>العملة</span><select id="meCur2">${['جنيه', 'دينار', 'ريال', 'دولار'].map(c => `<option ${c === meCur() ? 'selected' : ''}>${c}</option>`).join('')}</select></label>
     <label class="f"><span>رقم سري جديد (اختياري)</span><input id="mePinN" type="password" inputmode="numeric" maxlength="8" placeholder="سيبه فاضي لو مش عاوز تغيّره"></label></div>
     <p class="mut sm">لو معاك فلوس قبل ما تبدأ تسجل، سجلها كـ«رصيد بداية».</p>
     <div class="row ofmf"><a class="btn w" onclick="closeModal()">رجوع</a><a class="btn" onclick="closeModal();App.meNew('open')">🏁 رصيد بداية</a><span class="grow"></span><a class="btn p" onclick="App.meSaveSet()">حفظ</a></div></div>`);
  },
  async meSaveSet() {
    const cur = $('#meCur2').value, np = ($('#mePinN').value || '').trim();
    if (np && !/^\d{4,8}$/.test(np)) return toast('الرقم السري لازم يكون من 4 لـ 8 أرقام', 'bad');
    let pin = null; if (np) { const salt = Math.random().toString(36).slice(2); pin = { h: await pjHash(np, salt), salt }; }
    try { await meSave(d => { d.cur = cur; if (pin) d.pin = pin; }); closeModal(); toast('اتحفظ ✓'); } catch (e) { toast(authErr(e), 'bad'); }
  }
};
function meForm() {
  const d = S.meD, people = [...new Set(meRows().map(r => r.person).filter(Boolean))];
  const isP = ['lend', 'back', 'dep', 'ret'].includes(d.t);
  modal(`<div class="ofm me-f"><div class="ofmh"><i>${ME_T[d.t][0]}</i><div><b>${d.id ? 'تعديل حركة' : ME_T[d.t][1]}</b><small>حسابي الخاص — مالوش علاقة بحسابات الشركة</small></div></div>
   <div class="metypes">${Object.entries(ME_T).map(([k, [i, n]]) => `<a class="${d.t === k ? 'on ' + k : ''}" onclick="App.meD_keep();App.meT('${k}')">${i} ${n}</a>`).join('')}</div>
   <div class="qkf"><span class="qkl">المبلغ</span><div class="qkamt"><input id="meA" inputmode="decimal" placeholder="0" value="${esc(fmtAmt(d.amount))}" oninput="this.value=fmtAmt(parseAmt(this.value))||(this.value.endsWith('.')?this.value:'')"><em>${esc(meCur())}</em></div></div>
   <div class="ofgrid"><label class="f"><span>التاريخ</span><input id="meDt" type="date" value="${esc(d.date)}"></label>
   ${isP ? `<label class="f"><span>${{ lend: 'اتسلف مين؟', back: 'رجّع مين؟', dep: 'مين ساب الأمانة؟', ret: 'رجّعت الأمانة لمين؟' }[d.t]}</span><input id="meP" list="meDL" value="${esc(d.person)}" placeholder="اسم الشخص"><datalist id="meDL">${people.map(p => `<option value="${esc(p)}">`).join('')}</datalist></label>` : ''}
   ${d.t === 'exp' ? `<label class="f"><span>البند</span><select id="meC"><option value="">اختار…</option>${ME_CATS.map(c => `<option ${c === d.cat ? 'selected' : ''}>${c}</option>`).join('')}</select></label>` : ''}</div>
   <label class="f"><span>ملاحظة <small class="mut">(اختياري)</small></span><input id="meN" value="${esc(d.note)}"></label>
   <div class="row ofmf">${d.id ? `<a class="btn w" style="color:#c0392b" onclick="App.meDel('${d.id}')">🗑 مسح</a>` : ''}<span class="grow"></span><a class="btn w" onclick="closeModal()">رجوع</a><a class="btn p" onclick="App.meSaveRow()">💾 حفظ</a></div></div>`);
  setTimeout(() => { const i = $('#meA'); if (i && !d.amount) i.focus(); }, 50);
}
OFM.meD_keep = function () { const d = S.meD; if (!d) return; const a = $('#meA'); if (a) d.amount = parseAmt(a.value); const dt = $('#meDt'); if (dt) d.date = dt.value; const n = $('#meN'); if (n) d.note = n.value; const p = $('#meP'); if (p) d.person = p.value; const c = $('#meC'); if (c) d.cat = c.value; };
Object.assign(App, OFM);
setInterval(() => { if (S.meUntil && Date.now() > S.meUntil && S.view === 'priv') { S.meUntil = 0; render(); } }, 30000);

{ const _plE = App.plEdit; App.plEdit = function (table, id, pre) { if (id && /^a\d/.test(String(id)) && (table === 'tblSales' || table === 'tblExpenses')) { const c = PLC(), r = (table === 'tblSales' ? c.sales : c.exps).find(x => (x.SaleID || x.ExpID) === id); if (r && r._eid) { location.hash = 'entry/' + r._eid; return; } } return _plE.apply(this, arguments); }; }





window.App = App; window.S = S; window.closeModal = closeModal; window.render = render; window.renderAuth = renderAuth; window.openDrawer = openDrawer; window.closeDrawer = closeDrawer;
boot();
