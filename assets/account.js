'use strict';
/* התחברות, סנכרון ועמוד ניהול. ההרשאות עצמן נאכפות ב-server/schema.sql */
const CFG = window.APP_CONFIG || {};
const DOMAIN = 'users.amalachovsky.github.io';
const db = CFG.url && CFG.key ? supabase.createClient(CFG.url, CFG.key) : null;
let me = null, authMode = 'in', dirty = false, syncT = null, syncMsg = '', seenAt = null;

/* מזדהים בשם פרטי. במסד הנתונים מותרים רק תווים באנגלית, ולכן שם בעברית נשמר בקידוד הפיך:
   x0. ואחריו תו אחד לכל אות. שם באנגלית נשמר כמו שהוא, ולכן חשבונות ישנים ממשיכים לעבוד. */
const HE = "אבגדהוזחטיךכלםמןנסעףפץצקרשת -'\"", EN = 'abcdefghijklmnopqrstuvwxyz0_123';
function toLogin(name) {
  const n = name.normalize('NFKD').replace(/[\u0591-\u05BD\u05BF-\u05C7]/g, '').replace(/[׳’‘`´]/g, "'").replace(/[״“”]/g, '"').replace(/[־–]/g, '-').trim().replace(/\s+/g, ' ').toLowerCase();
  if (HEB.test(n)) { if (n.length < 2 || n.length > 17 || [...n].some(c => !HE.includes(c))) throw Error('bad_name'); return 'x0.' + [...n].map(c => EN[HE.indexOf(c)]).join(''); }
  const u = n.replace(/ /g, '_'); if (!/^[a-z0-9_.]{3,20}$/.test(u)) throw Error('bad_name'); return u;
}
const showName = u => /^x0\.[a-z0-3_]+$/.test(u) ? [...u.slice(3)].map(c => HE[EN.indexOf(c)]).join('') : String(u);

/* תמונת פרופיל. נשמרת בפרופיל עצמו ככתובת data קטנה, ולכן רק בעל החשבון והאדמין יכולים לקרוא אותה */
const AVA = /^data:image\/(jpeg|png|webp);base64,[A-Za-z0-9+/]+=*$/;
const avatar = (src, name, c = '') => `<span class="ava ${c}" aria-hidden="true">${AVA.test(src || '') ? `<img src="${src}" alt="">` : esc([...name][0] || '')}</span>`;
async function shrink(file) {
  const url = URL.createObjectURL(file), im = new Image();
  try {
    im.src = url; await im.decode();
    const n = Math.min(im.naturalWidth, im.naturalHeight), c = document.createElement('canvas'), x = c.getContext('2d'); c.width = c.height = 256;
    if (!n) throw 0;
    x.fillStyle = '#fff'; x.fillRect(0, 0, 256, 256); x.imageSmoothingQuality = 'high';
    x.drawImage(im, (im.naturalWidth - n) / 2, (im.naturalHeight - n) / 2, n, n, 0, 0, 256, 256);
    for (const q of [.85, .7, .5, .3]) { const d = c.toDataURL('image/jpeg', q); if (d.length <= 60000) return d; }
    throw 0;
  } catch (e) { throw Error('bad_image'); } finally { URL.revokeObjectURL(url); }
}

const ERR = [[/^bad_image$/, 'לא הצלחתי לפתוח את התמונה. נסו קובץ JPG או PNG.'], [/name_taken/, 'כבר רשום מישהו בשם הזה. הוסיפו את האות הראשונה של שם המשפחה, למשל: נועה כ'], [/Could not find the function|does not exist/i, 'האפשרות הזו עוד לא הופעלה בשרת. פנו למנהל האתר.'], [/^bad_name$/, 'כתבו שם בעברית, 2 עד 17 אותיות, או באנגלית, 3 עד 20 אותיות. בלי לערבב שפות.'], [/bad_invite_code/, 'קוד ההרשמה שגוי. בקשו את הקוד ממי שמנהל את האתר.'], [/Invalid login credentials/i, 'השם או הסיסמה שגויים. כתבו את השם בדיוק כמו בהרשמה.'], [/already registered|already exists/i, 'כבר רשום מישהו בשם הזה. הוסיפו את האות הראשונה של שם המשפחה, למשל: נועה כ'],
  [/weak|at least \d+ char|Password should/i, 'הסיסמה חלשה מדי. בחרו סיסמה ארוכה יותר, לפחות 8 תווים.'], [/rate limit|too many/i, 'יותר מדי ניסיונות. נסו שוב בעוד כמה דקות.'], [/not_allowed|row-level security|permission denied/i, 'אין לך הרשאה לפעולה הזו.'],
  [/Failed to fetch|NetworkError|Load failed/i, 'אין חיבור לשרת. בדקו את האינטרנט ונסו שוב.'], [/bad_target/, 'אי אפשר לבצע את הפעולה על האדמין.'], [/different from the old/i, 'הסיסמה החדשה זהה לישנה.']];
const errText = e => { const m = String(e && e.message || e), h = ERR.find(([r]) => r.test(m)); return h ? h[1] : /Database error saving new user/i.test(m) ? 'ההרשמה נכשלה. בדקו שקוד ההרשמה נכון ונסו שוב.' : 'הפעולה נכשלה: ' + m; };
const ok = r => { if (r.error) throw r.error; return r.data; };

/* ---------- התחברות ---------- */
function authPage(msg = '') {
  const up = authMode === 'up';
  document.body.classList.add('out'); document.body.classList.remove('solo'); $('#nav').innerHTML = ''; clearInterval(timer);
  main.innerHTML = `<div class="arts">${COURSES.map(c => art(c.id)).join('')}</div><form class="auth" id="auth"><h1>הכנה למבחנים</h1><p class="dim">${up ? 'הרשמה. את הקוד מקבלים ממי שמנהל את האתר.' : 'התחברות'}</p>
  <label>שם פרטי<input name="u" dir="auto" required minlength="2" maxlength="20" autocomplete="username" autocapitalize="off" spellcheck="false">${up ? '<small class="dim">השם האמיתי שלך, כדי שמנהל האתר יזהה אותך. איתו גם נכנסים בפעם הבאה.</small>' : ''}</label>
  <label>סיסמה<input name="p" type="password" dir="ltr" required ${up ? 'minlength="8"' : ''} autocomplete="${up ? 'new-password' : 'current-password'}">${up ? '<small class="dim">לפחות 8 תווים. אל תשתמשו בסיסמה מאתר אחר.</small>' : ''}</label>
  ${up ? '<label>קוד הרשמה<input name="c" dir="ltr" required autocomplete="off" autocapitalize="off" spellcheck="false"></label>' : ''}
  <div role="alert">${msg ? `<div class="fb no" style="margin:0">${esc(msg)}</div>` : ''}</div>
  <button class="btn">${up ? 'יצירת חשבון' : 'כניסה'}</button>
  <button type="button" class="link" data-acc="mode">${up ? 'יש לי כבר חשבון' : 'אין לי חשבון, להרשמה'}</button>
  <p class="dim small">${up ? 'האתר שומר את השם, את ההתקדמות ואת תמונת הפרופיל, אם תוסיפו. מנהל האתר יכול לראות את כל מה שנשמר: תשובות, קוד שכתבת, ציונים, משימות, מתי נכנסת ואילו שיעורים פתחת. את הסיסמה הוא לא רואה.' : 'שכחת סיסמה? מנהל האתר יכול לאפס אותה.'}</p></form>`;
}
async function submitAuth(f) {
  const b = $('.btn', f), cred = { password: f.p.value };
  b.disabled = true;
  try {
    cred.email = `${toLogin(f.u.value)}@${DOMAIN}`;
    const d = ok(authMode === 'up' ? await db.auth.signUp({ ...cred, options: { data: { code: f.c.value.trim() } } }) : await db.auth.signInWithPassword(cred));
    if (!d.session) throw Error(authMode === 'up' ? 'החשבון נוצר, אבל האתר עדיין דורש אישור במייל. פנו למנהל האתר.' : 'no session');
    await enter(d.session.user, true);
  } catch (e) { b.disabled = false; $('[role=alert]', f).innerHTML = `<div class="fb no" style="margin:0">${esc(errText(e))}</div>`; }
}
const cacheKey = id => 'pyexam.v1.' + id;
const merge = (a, b) => { const o = Object.assign(blank(), a); for (const k of ['lesson', 'q', 'code', 'tasks', 'sims', 'log', 'grades']) o[k] = { ...(a[k] || {}), ...(b[k] || {}) }; if (b.cur) o.cur = b.cur; for (const k of ['visits', 'views']) { o[k] = { ...(a[k] || {}) }; for (const [x, n] of Object.entries(b[k] || {})) o[k][x] = Math.max(o[k][x] || 0, n); }
  o.last = Math.max(a.last || 0, b.last || 0); o.bell = [a.bell, b.bell].filter(Boolean).sort((x, y) => Date.parse(x) - Date.parse(y)).pop(); o.theme = b.theme || a.theme || null; return o; };
async function enter(user, fresh) {
  let prof, rows, prog, pic, cached = null;
  try { cached = JSON.parse(localStorage.getItem(cacheKey(user.id))); } catch (e) { /* מטמון פגום */ }
  try {
    // התמונה בבקשה נפרדת, כדי שתקלה בה לא תחסום כניסה
    pic = db.from('profiles').select('avatar').eq('id', user.id).maybeSingle().then(r => r.data && r.data.avatar, () => null);
    [prof, rows, prog] = (await Promise.all([db.from('profiles').select('id,username,role,blocked').eq('id', user.id).maybeSingle(), db.from('content').select('key,value'), db.from('progress').select('data,updated_at').eq('user_id', user.id).maybeSingle()])).map(ok);
    pic = await pic;
  } catch (e) {
    // בלי רשת ממשיכים עם מה ששמור במכשיר
    if (!cached || !cached.me || !/fetch|network|load failed/i.test(e.message)) throw e;
    prof = cached.me; pic = cached.me.avatar; rows = cached.rows; prog = null; dirty = true; syncMsg = 'אין חיבור';
  }
  if (!prof || prof.blocked) { await db.auth.signOut({ scope: 'local' }); throw Error('החשבון חסום או נמחק. פנו למנהל האתר.'); }
  me = { ...prof, avatar: pic, rows };
  const remote = prog && prog.data; seenAt = prog && prog.updated_at;
  S = remote ? (cached && cached.dirty ? merge(remote, cached.S) : Object.assign(blank(), remote)) : cached ? Object.assign(blank(), cached.S) : blank();
  if (!remote && !cached) {
    const old = localStorage.getItem(KEY);
    if (old && confirm('נמצאה במחשב הזה התקדמות מלפני שהיו חשבונות. להעביר אותה לחשבון שלך?')) { try { S = Object.assign(blank(), JSON.parse(old)); localStorage.removeItem(KEY); dirty = true; } catch (e) { /* מתעלמים */ } }
  }
  if (cached && cached.dirty) dirty = true;
  applyContent(rows);
  if (S.theme) document.documentElement.dataset.theme = S.theme;
  document.body.classList.remove('out'); quiz = null; regs = null; opened.clear(); visit(fresh);
  keep(); if (dirty) queueSync(0);
  // אחרי התחברות או הרשמה בוחרים קורס. ברענון נשארים איפה שהיינו
  if (fresh || !location.hash) history.replaceState(null, '', '#/courses');
  go(() => render(true)); checkRegs();
}
function keep() { try { localStorage.setItem(cacheKey(me.id), JSON.stringify({ S, dirty, me: { id: me.id, username: me.username, role: me.role, avatar: me.avatar }, rows: me.rows })); saveOk = true; } catch (e) { saveOk = false; } }
function cloudSave() { S.last = Date.now(); dirty = true; keep(); queueSync(1500); }
function queueSync(ms) { clearTimeout(syncT); syncT = setTimeout(sync, ms); }
async function sync() {
  if (!me || !dirty) return true;
  const id = me.id; dirty = false; setSync('שומר…');
  // אם נשמרה התקדמות ממכשיר אחר בינתיים, ממזגים ולא דורסים
  const cur = await db.from('progress').select('updated_at').eq('user_id', id).maybeSingle();
  if (!cur.error && cur.data && cur.data.updated_at !== seenAt) {
    const full = await db.from('progress').select('data').eq('user_id', id).maybeSingle();
    if (me && me.id === id && full.data) S = merge(full.data.data, S);
  }
  if (!me || me.id !== id) return true;
  const r = await db.rpc('save_progress', { p_data: S, p_mastery: D ? Math.min(100, Math.round(avg(Object.keys(ALL).map(k => within(k, overall))) * 1000) / 10) : 0 });
  if (!me || me.id !== id) return true;
  if (r.error) { dirty = true; keep(); setSync('לא נשמר בענן'); queueSync(15000); return false; }
  seenAt = r.data; keep(); setSync('נשמר'); return true;
}
function setSync(t) { syncMsg = t; const e = $('#sync'); if (e) e.textContent = t; }
async function logout() {
  if (!await sync() && !confirm('חלק מההתקדמות עוד לא נשמר בענן. היא תישאר במכשיר הזה עד הכניסה הבאה. לצאת?')) return;
  clearTimeout(syncT); const id = me.id, clean = !dirty; me = null; regs = null; bellbox.hidePopover(); toastBox.innerHTML = '';
  if (clean) localStorage.removeItem(cacheKey(id));
  await db.auth.signOut({ scope: 'local' }); S = blank(); dirty = false; syncMsg = ''; authMode = 'in'; history.replaceState(null, '', '#/'); authPage();
}

/* ---------- תוכן הקורס מהענן ---------- */
function applyContent(rows) {
  // חדו"א יושב תחת lesson:calculus, כי זה מפתח שכבר מותר ב-server/schema.sql
  const get = k => (rows.find(r => r.key === k) || {}).value;
  loadAll([['python', get('course') || window.COURSE], ['calc', get('lesson:calculus') || window.CALC]]);
  pick(S.cur || CID);
}
async function putContent(key, value) {
  ok(await db.from('content').upsert({ key, value, updated_at: new Date().toISOString() }));
  me.rows = me.rows.filter(r => r.key !== key).concat([{ key, value }]);
  applyContent(me.rows); keep(); quiz = null;
}

/* ---------- הקורס עוד לא נטען ----------
   התוכן מגיע מהענן לכל משתמש מחובר. אם הוא לא הגיע, מנסים שוב לבד. אף אחד לא מעלה קבצים. */
async function noCourse(tries = 3) {
  const say = (h, p, b = '') => { main.innerHTML = `<div class="head"><div><h1>${h}</h1><p>${p}</p></div></div><div class="row">${b}<button class="btn alt" data-acc="out">יציאה</button></div>`; };
  say('טוען את הקורס', 'זה לוקח רגע.');
  const id = me && me.id;
  for (let i = 0; i < tries && me && me.id === id; i++) {
    const r = await db.from('content').select('key,value');
    if (!me || me.id !== id) return;
    if (!r.error && r.data.length) { me.rows = r.data; applyContent(me.rows); visit(); keep(); return render(true); }
    await new Promise(f => setTimeout(f, 1200));
  }
  if (me && me.id === id) say('הקורס לא נטען', 'בדקו את החיבור לאינטרנט ונסו שוב.', '<button class="btn" data-acc="retry">ניסיון נוסף</button>');
}

/* ---------- החשבון שלי ---------- */
function accountPage() {
  if (!me) return homePage();
  const name = showName(me.username);
  main.innerHTML = `<div class="head"><div class="who">${avatar(me.avatar, name, 'big')}<div><h1>החשבון שלי</h1><p>מחובר/ת בשם <bdi>${esc(name)}</bdi>. <span id="sync">${esc(syncMsg)}</span></p></div></div><div class="row"><button class="btn alt" data-acc="edit">תמונה ושם</button><button class="btn alt" data-acc="out">יציאה</button></div></div>
  ${courseSeg()}${summary()}
  <p class="dim small" style="margin-top:2rem">מנהל האתר רואה את הנתונים האלה, וגם מתי נכנסת ואילו שיעורים פתחת.</p>
  <section id="pic"><h2>תמונת פרופיל</h2><div class="row">${avatar(me.avatar, name, 'big')}<label class="btn alt file">${me.avatar ? 'החלפת התמונה' : 'בחירת תמונה'}<input type="file" accept="image/*" data-pic></label>${me.avatar ? '<button class="btn alt" data-acc="nopic">הסרת התמונה</button>' : ''}</div><p class="dim small" style="margin-top:.75rem">רק את/ה ומנהל האתר רואים את התמונה.</p><div role="alert"></div></section>
  <form class="auth flat" id="rename" style="margin-top:3rem"><h2>שינוי שם</h2><label>שם פרטי<input name="u" dir="auto" value="${esc(name)}" required minlength="2" maxlength="20" autocomplete="username" autocapitalize="off" spellcheck="false"><small class="dim">מהפעם הבאה נכנסים עם השם החדש. הסיסמה וההתקדמות לא משתנות.</small></label><div role="alert"></div><button class="btn">שמירת השם</button></form>
  <form class="auth flat" id="pw" style="margin-top:3rem"><h2>שינוי סיסמה</h2><label>סיסמה חדשה<input name="p" type="password" dir="ltr" minlength="8" required autocomplete="new-password"></label><div role="alert"></div><button class="btn">שמירת הסיסמה</button></form>
  <section><h2>תצוגה</h2><div class="row">${themeBtn().replace('<button', '<button class="btn alt"')}</div></section>
  <section><h2>העברת התקדמות בקובץ</h2><p class="dim" style="margin-bottom:1rem">לא חובה. ההתקדמות נשמרת לבד בחשבון. שימושי רק למי שצבר התקדמות לפני שהיו חשבונות.</p><div class="row">${backup().replace(/<button/g, '<button class="btn alt"')}</div></section>`;
}

async function savePic(src) {
  const box = $('#pic'); box.inert = true;
  try {
    const d = src ? await shrink(src) : null;
    ok(await db.rpc('save_avatar', { p_avatar: d })); me.avatar = d; keep(); render(); alertIn($('#pic'), d ? 'התמונה נשמרה' : 'התמונה הוסרה', true);
    $('#pic input').focus();
  } catch (e) { box.inert = false; $('input', box).value = ''; alertIn(box, errText(e)); }
}
async function rename(f) {
  const b = $('.btn', f); b.disabled = true;
  try {
    const u = toLogin(f.u.value);
    if (u !== me.username) { ok(await db.rpc('rename_me', { p_username: u })); me.username = u; keep(); render(); }
    alertIn($('#rename'), `השם נשמר. בכניסה הבאה כתבו: ${showName(u)}`, true); $('#rename .btn').disabled = false;
  } catch (e) { b.disabled = false; alertIn(f, errText(e)); }
}

/* ---------- ניהול ---------- */
const field = (l, n, v, a = '') => `<label>${l}<input name="${n}" value="${esc(v ?? '')}" ${a}></label>`;
const alertIn = (el, t, good) => { const b = $('[role=alert]', el); if (b) b.innerHTML = `<div class="fb ${good ? 'ok' : 'no'}" style="margin:0">${esc(t)}</div>`; };
async function adminPage(tab = 'users', arg) {
  if (!me || me.role !== 'admin') { main.innerHTML = '<h1>העמוד הזה פתוח רק למנהל האתר</h1>'; return; }
  main.innerHTML = `<div class="head"><div><h1>ניהול משתמשים</h1><p>לחיצה על שם מציגה את כל מה ששמור עליו.</p></div></div><nav class="tabs" aria-label="חלקי הניהול">${[['users', 'משתמשים', '#/admin'], ['stats', 'סטטיסטיקה', '#/admin/stats']].map(([k, n, h]) => `<a href="${h}" ${k === (tab === 'stats' ? 'stats' : 'users') ? 'aria-current="page"><i></i' : ''}>${n}</a>`).join('')}</nav><div id="tab"></div>`;
  if (tab === 'user') return userPage(arg);
  const box = $('#tab');
  if (tab === 'stats') return statsPage(box);
  box.innerHTML = '<p class="dim">טוען משתמשים…</p>';
  try {
    const pics = db.from('profiles').select('id,avatar').then(r => Object.fromEntries((r.data || []).map(x => [x.id, x.avatar])), () => ({}));
    const [us, st, gs] = (await Promise.all([db.rpc('admin_users'), db.from('settings').select('invite_code').single(), db.from('progress').select('user_id,data')])).map(ok);
    const pic = await pics;
    if (!$('#tab')) return;
    const by = Object.fromEntries(gs.map(g => [g.user_id, g.data])), ks = Object.keys(ALL);
    const mast = u => as(clean(by[u.id]), () => ks.map(k => `<td>${within(k, () => pct(overall()))}%</td>`).join(''));
    const when = d => d ? new Date(d).toLocaleDateString('he-IL') : 'עוד לא';
    box.innerHTML = `<form class="auth flat" data-save="code"><h2>קוד הרשמה</h2>${field('הקוד שנותנים לחברים', 'code', st.invite_code, 'dir="ltr" minlength="6" required autocomplete="off"')}<small class="dim">החלפת הקוד לא משפיעה על מי שכבר נרשם.</small><div role="alert"></div><button class="btn">שמירת הקוד</button></form>
    <section><h2>${us.length === 1 ? 'משתמש אחד' : us.length + ' משתמשים'}</h2><div id="umsg" role="alert"></div><div class="scroll score"><table><thead><tr>${['שם', ...ks.map(k => 'שליטה ' + ALL[k].M.of), 'פעילות אחרונה', 'הצטרפות', 'פעולות'].map(h => `<th style="text-align:start">${h}</th>`).join('')}</tr></thead><tbody>${us.map(u => `<tr><th><a class="who" href="#/admin/user/${u.id}">${avatar(pic[u.id], showName(u.username))}<bdi>${esc(showName(u.username))}</bdi></a>${u.role === 'admin' ? ' <span class="tag">אדמין</span>' : u.blocked ? ' <span class="tag now">חסום</span>' : ''}</th>${mast(u)}<td>${when(u.last_active)}</td><td>${when(u.created_at)}</td><td>${u.role === 'admin' ? '' : `<span class="row" data-u="${u.id}" data-n="${esc(showName(u.username))}"><button class="link" data-user="reset">איפוס סיסמה</button><button class="link" data-user="${u.blocked ? 'unblock' : 'block'}">${u.blocked ? 'ביטול חסימה' : 'חסימה'}</button><button class="link" data-user="delete">מחיקה</button></span>`}</td></tr>`).join('')}</tbody></table></div></section>`;
  } catch (e) { box.innerHTML = `<div class="fb no">${esc(errText(e))}</div>`; }
}
/* כל מה ששמור על משתמש אחד. הנתונים נכתבו בידי המשתמש, ולכן כל ערך עובר esc או המרה למספר */
async function userPage(id) {
  const box = $('#tab'); box.innerHTML = '<p class="dim">טוען…</p>';
  try {
    const pic = db.from('profiles').select('avatar').eq('id', id).maybeSingle().then(r => r.data && r.data.avatar, () => null);
    const [u, p] = (await Promise.all([db.from('profiles').select('username,role,blocked,created_at').eq('id', id).maybeSingle(), db.from('progress').select('data,updated_at').eq('user_id', id).maybeSingle()])).map(ok);
    const src = await pic;
    if (!box.isConnected) return;
    if (!u) { box.innerHTML = '<p>המשתמש לא נמצא.</p>'; return; }
    const X = clean(p && p.data), wrong = Object.keys(X.q).filter(k => QS[k] && obj(X.q[k]).s === 0), codes = Object.keys(X.code).filter(k => CS[k] && (obj(X.code[k]).draft || obj(X.code[k]).pass));
    box.innerHTML = `<a class="crumb" href="#/admin">${ico('right')}כל המשתמשים</a><h2 class="who">${avatar(src, showName(u.username), 'big')}<bdi>${esc(showName(u.username))}</bdi></h2><p class="dim" style="margin-bottom:1.25rem">${p ? 'פעילות אחרונה: ' + new Date(p.updated_at).toLocaleString('he-IL', { dateStyle: 'short', timeStyle: 'short' }) : 'עוד לא נשמרה פעילות'}</p>${courseSeg()}${as(X, summary)}
    <section><h2>שאלות שהתשובה האחרונה עליהן שגויה</h2>${wrong.length ? `<ul class="list">${wrong.map(k => `<li style="padding:.625rem 0">${inline(QS[k].q)} <span class="dim small">${bidi(T[QS[k].topic].name)}</span>${QS[k].code ? `<br><code>${esc(QS[k].code.split('\n')[0])}</code>` : ''}</li>`).join('')}</ul>` : '<p class="dim">אין.</p>'}</section>
    <section><h2>${M.math ? 'תשובות לתרגילים' : 'קוד שנכתב'}</h2>${codes.length ? codes.map(k => { const c = obj(X.code[k]); return `<details class="ex"><summary>${ico('left', 'ch')}${bidi(CS[k].title)}${c.pass ? `<span class="tag good end">${c.pass === 'help' ? 'נפתר אחרי הצצה' : 'נפתר'}</span>` : ''}</summary>${c.draft ? (M.math ? `<bdi dir="ltr"><code>${esc(c.draft)}</code></bdi>` : pre(String(c.draft))) : '<p class="dim">אין טיוטה שמורה.</p>'}</details>`; }).join('') : `<p class="dim">${M.math ? 'עוד לא נפתרו תרגילים.' : 'עוד לא נכתב קוד.'}</p>`}</section>`;
  } catch (e) { box.innerHTML = `<div class="fb no">${esc(errText(e))}</div>`; }
}
async function saveCode(f) {
  const b = $('.btn', f); b.disabled = true;
  try { ok(await db.from('settings').update({ invite_code: f.code.value.trim() }).eq('id', 1).select().single()); alertIn(f, 'נשמר', true); }
  catch (e) { alertIn(f, errText(e)); }
  b.disabled = false;
}
const tempPw = () => { const a = 'abcdefghjkmnpqrstuvwxyz23456789'; return [...crypto.getRandomValues(new Uint32Array(12))].map(n => a[n % a.length]).join(''); };
async function userAction(b) {
  const r = b.closest('[data-u]'), id = r.dataset.u, n = r.dataset.n, a = b.dataset.user, say = (t, g) => { const m = $('#umsg'); if (m) m.innerHTML = `<div class="fb ${g ? 'ok' : 'no'}">${t}</div>`; };
  const q = { reset: `לאפס את הסיסמה של ${n}? הסיסמה הנוכחית תפסיק לעבוד.`, block: `לחסום את ${n}?`, delete: `למחוק את ${n} ואת כל ההתקדמות שלו? אי אפשר לשחזר.` }[a];
  if (q && !confirm(q)) return;
  b.disabled = true;
  try {
    if (a === 'reset') { const p = tempPw(); ok(await db.rpc('admin_reset_password', { target: id, new_password: p })); say(`הסיסמה הזמנית של <bdi>${esc(n)}</bdi>: <code>${p}</code> היא מוצגת רק עכשיו. בקשו להחליף אותה בעמוד החשבון.`, true); b.disabled = false; return; }
    ok(await (a === 'delete' ? db.rpc('admin_delete_user', { target: id }) : db.rpc('admin_set_blocked', { target: id, value: a === 'block' })));
    await adminPage('users');
  } catch (e) { b.disabled = false; say(esc(errText(e))); }
}

document.addEventListener('submit', async ev => {
  const f = ev.target; ev.preventDefault();
  if (f.dataset.ans) return;
  if (f.id === 'auth') submitAuth(f);
  else if (f.id === 'pw') { try { ok(await db.auth.updateUser({ password: f.p.value })); f.reset(); alertIn(f, 'הסיסמה הוחלפה', true); } catch (e) { alertIn(f, errText(e)); } }
  else if (f.id === 'rename') rename(f);
  else if (f.dataset.save) saveCode(f);
});
document.addEventListener('change', ev => { const i = ev.target; if (i.matches('[data-pic]') && i.files[0]) savePic(i.files[0]); });
document.addEventListener('click', ev => {
  const b = ev.target.closest('button'); if (!b) return;
  const a = b.dataset.acc;
  if (b.dataset.user) return userAction(b);
  if (a === 'mode') { authMode = authMode === 'in' ? 'up' : 'in'; authPage(); $('[name=u]').focus(); }
  else if (a === 'out') logout();
  else if (a === 'edit') { $('#pic').scrollIntoView({ block: 'start' }); $('#pic input').focus({ preventScroll: true }); }
  else if (a === 'nopic') savePic(null);
  else if (a === 'retry') noCourse();
});
addEventListener('online', () => sync());
document.addEventListener('visibilitychange', () => { if (document.hidden) sync(); });

async function boot() {
  if (!db) return render();
  document.body.classList.add('out'); main.innerHTML = `<div class="boot">${art('calc')}<p class="dim">טוען…</p></div>`;
  try { const { data } = await db.auth.getSession(); if (data.session) await enter(data.session.user); else authPage(); }
  catch (e) { authPage(/[\u0590-\u05FF]/.test(e.message) ? e.message : errText(e)); }
}
boot();
