'use strict';
/* התחברות, סנכרון ועמוד ניהול. ההרשאות עצמן נאכפות ב-server/schema.sql */
const CFG = window.APP_CONFIG || {};
const DOMAIN = 'users.amalachovsky.github.io';
const db = CFG.url && CFG.key ? supabase.createClient(CFG.url, CFG.key) : null;
let me = null, authMode = 'in', dirty = false, syncT = null, syncMsg = '', seenAt = null;

const ERR = [[/bad_invite_code/, 'קוד ההרשמה שגוי. בקשו את הקוד ממי שמנהל את האתר.'], [/Invalid login credentials/i, 'שם המשתמש או הסיסמה שגויים.'], [/already registered|already exists/i, 'שם המשתמש תפוס. בחרו שם אחר.'],
  [/weak|at least \d+ char|Password should/i, 'הסיסמה חלשה מדי. בחרו סיסמה ארוכה יותר, לפחות 8 תווים.'], [/rate limit|too many/i, 'יותר מדי ניסיונות. נסו שוב בעוד כמה דקות.'], [/not_allowed|row-level security|permission denied/i, 'אין לך הרשאה לפעולה הזו.'],
  [/Failed to fetch|NetworkError|Load failed/i, 'אין חיבור לשרת. בדקו את האינטרנט ונסו שוב.'], [/bad_target/, 'אי אפשר לבצע את הפעולה על האדמין.'], [/different from the old/i, 'הסיסמה החדשה זהה לישנה.']];
const errText = e => { const m = String(e && e.message || e), h = ERR.find(([r]) => r.test(m)); return h ? h[1] : /Database error saving new user/i.test(m) ? 'ההרשמה נכשלה. בדקו שקוד ההרשמה נכון ונסו שוב.' : 'הפעולה נכשלה: ' + m; };
const ok = r => { if (r.error) throw r.error; return r.data; };

/* ---------- התחברות ---------- */
function authPage(msg = '') {
  const up = authMode === 'up';
  document.body.classList.add('out'); document.body.classList.remove('solo'); $('#nav').innerHTML = ''; clearInterval(timer);
  main.innerHTML = `<div class="arts">${COURSES.map(c => art(c.id)).join('')}</div><form class="auth" id="auth"><h1>הכנה למבחנים</h1><p class="dim">${up ? 'הרשמה. את הקוד מקבלים ממי שמנהל את האתר.' : 'התחברות'}</p>
  <label>שם משתמש<input name="u" dir="ltr" required minlength="3" maxlength="20" pattern="[A-Za-z0-9_.]{3,20}" title="3 עד 20 תווים: אותיות באנגלית, ספרות, נקודה או קו תחתון" autocomplete="username" autocapitalize="off" spellcheck="false">${up ? '<small class="dim">אותיות באנגלית, ספרות, נקודה או קו תחתון. לא חייבים שם אמיתי.</small>' : ''}</label>
  <label>סיסמה<input name="p" type="password" dir="ltr" required ${up ? 'minlength="8"' : ''} autocomplete="${up ? 'new-password' : 'current-password'}">${up ? '<small class="dim">לפחות 8 תווים. אל תשתמשו בסיסמה מאתר אחר.</small>' : ''}</label>
  ${up ? '<label>קוד הרשמה<input name="c" dir="ltr" required autocomplete="off" autocapitalize="off" spellcheck="false"></label>' : ''}
  <div role="alert">${msg ? `<div class="fb no" style="margin:0">${esc(msg)}</div>` : ''}</div>
  <button class="btn">${up ? 'יצירת חשבון' : 'כניסה'}</button>
  <button type="button" class="link" data-acc="mode">${up ? 'יש לי כבר חשבון' : 'אין לי חשבון, להרשמה'}</button>
  <p class="dim small">${up ? 'האתר שומר את שם המשתמש ואת ההתקדמות שלך. מנהל האתר יכול לראות את כל מה שנשמר: תשובות, קוד שכתבת, ציוני סימולציות ומשימות. את הסיסמה הוא לא רואה.' : 'שכחת סיסמה? מנהל האתר יכול לאפס אותה.'}</p></form>`;
}
async function submitAuth(f) {
  const b = $('.btn', f), u = f.u.value.trim().toLowerCase(), cred = { email: `${u}@${DOMAIN}`, password: f.p.value };
  b.disabled = true;
  try {
    const d = ok(authMode === 'up' ? await db.auth.signUp({ ...cred, options: { data: { code: f.c.value.trim() } } }) : await db.auth.signInWithPassword(cred));
    if (!d.session) throw Error(authMode === 'up' ? 'החשבון נוצר, אבל האתר עדיין דורש אישור במייל. פנו למנהל האתר.' : 'no session');
    await enter(d.session.user, true);
  } catch (e) { b.disabled = false; $('[role=alert]', f).innerHTML = `<div class="fb no" style="margin:0">${esc(errText(e))}</div>`; }
}
const cacheKey = id => 'pyexam.v1.' + id;
const merge = (a, b) => { const o = Object.assign(blank(), a); for (const k of ['lesson', 'q', 'code', 'tasks', 'sims', 'log']) o[k] = { ...(a[k] || {}), ...(b[k] || {}) }; o.theme = b.theme || a.theme || null; return o; };
async function enter(user, fresh) {
  let prof, rows, prog, cached = null;
  try { cached = JSON.parse(localStorage.getItem(cacheKey(user.id))); } catch (e) { /* מטמון פגום */ }
  try {
    [prof, rows, prog] = (await Promise.all([db.from('profiles').select('id,username,role,blocked').eq('id', user.id).maybeSingle(), db.from('content').select('key,value'), db.from('progress').select('data,updated_at').eq('user_id', user.id).maybeSingle()])).map(ok);
  } catch (e) {
    // בלי רשת ממשיכים עם מה ששמור במכשיר
    if (!cached || !cached.me || !/fetch|network|load failed/i.test(e.message)) throw e;
    prof = cached.me; rows = cached.rows; prog = null; dirty = true; syncMsg = 'אין חיבור';
  }
  if (!prof || prof.blocked) { await db.auth.signOut({ scope: 'local' }); throw Error('החשבון חסום או נמחק. פנו למנהל האתר.'); }
  me = { ...prof, rows };
  const remote = prog && prog.data; seenAt = prog && prog.updated_at;
  S = remote ? (cached && cached.dirty ? merge(remote, cached.S) : Object.assign(blank(), remote)) : cached ? Object.assign(blank(), cached.S) : blank();
  if (!remote && !cached) {
    const old = localStorage.getItem(KEY);
    if (old && confirm('נמצאה במחשב הזה התקדמות מלפני שהיו חשבונות. להעביר אותה לחשבון שלך?')) { try { S = Object.assign(blank(), JSON.parse(old)); localStorage.removeItem(KEY); dirty = true; } catch (e) { /* מתעלמים */ } }
  }
  if (cached && cached.dirty) dirty = true;
  applyContent(rows);
  if (S.theme) document.documentElement.dataset.theme = S.theme;
  document.body.classList.remove('out'); quiz = null;
  keep(); if (dirty) queueSync(0);
  // אחרי התחברות תמיד בוחרים קורס. ברענון נשארים איפה שהיינו
  if (fresh || !location.hash) history.replaceState(null, '', '#/courses');
  go(() => render(true));
}
function keep() { try { localStorage.setItem(cacheKey(me.id), JSON.stringify({ S, dirty, me: { id: me.id, username: me.username, role: me.role }, rows: me.rows })); saveOk = true; } catch (e) { saveOk = false; } }
function cloudSave() { dirty = true; keep(); queueSync(1500); }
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
  const r = await db.rpc('save_progress', { p_data: S, p_mastery: D ? Math.min(100, Math.round(overall() * 1000) / 10) : 0 });
  if (!me || me.id !== id) return true;
  if (r.error) { dirty = true; keep(); setSync('לא נשמר בענן'); queueSync(15000); return false; }
  seenAt = r.data; keep(); setSync('נשמר'); return true;
}
function setSync(t) { syncMsg = t; const e = $('#sync'); if (e) e.textContent = t; }
async function logout() {
  if (!await sync() && !confirm('חלק מההתקדמות עוד לא נשמר בענן. היא תישאר במכשיר הזה עד הכניסה הבאה. לצאת?')) return;
  clearTimeout(syncT); const id = me.id, clean = !dirty; me = null;
  if (clean) localStorage.removeItem(cacheKey(id));
  await db.auth.signOut({ scope: 'local' }); S = blank(); dirty = false; syncMsg = ''; authMode = 'in'; history.replaceState(null, '', '#/'); authPage();
}

/* ---------- תוכן הקורס מהענן ---------- */
function applyContent(rows) {
  const c = (rows.find(r => r.key === 'course') || {}).value || window.COURSE;
  if (c) loadCourse(JSON.parse(JSON.stringify(c))); else D = null;
}
async function putContent(key, value) {
  ok(await db.from('content').upsert({ key, value, updated_at: new Date().toISOString() }));
  me.rows = me.rows.filter(r => r.key !== key).concat([{ key, value }]);
  applyContent(me.rows); keep(); quiz = null;
}

/* ---------- קובץ הקורס ---------- */
function noCourse() {
  const adm = me && me.role === 'admin';
  main.innerHTML = `<div class="head"><div><h1>${adm ? 'נשאר להעלות את תוכן הקורס' : 'התוכן עוד לא הועלה'}</h1><p>${adm ? 'בחרו את הקובץ data.js מתיקיית assets במחשב שלכם. הוא יישמר במסד הנתונים, וייפתח רק למי שמחובר.' : 'נסו שוב מאוחר יותר.'}</p></div></div>${adm ? courseForm() : ''}<button class="btn alt" style="margin-top:1.5rem" data-acc="out">יציאה</button>`;
}
const courseForm = () => `<div class="auth flat"><button class="btn alt" data-acc="course">העלאת קובץ הקורס</button><div role="alert" id="cmsg"></div></div>`;
function uploadCourse() {
  const f = document.createElement('input'); f.type = 'file'; f.accept = '.js,.json';
  f.onchange = async () => {
    const say = (t, g) => { $('#cmsg').innerHTML = `<div class="fb ${g ? 'ok' : 'no'}" style="margin:0">${esc(t)}</div>`; };
    try {
      let c; try { c = JSON.parse((await f.files[0].text()).replace(/^\s*window\.COURSE\s*=\s*/, '').replace(/;\s*$/, '')); } catch (e) { c = null; }
      if (!c || !['topics', 'exams', 'plan', 'events', 'phases'].every(k => Array.isArray(c[k])) || !c.harness) return say('זה לא קובץ קורס תקין. בחרו את data.js מתיקיית assets.');
      await putContent('course', c); render(true);
      if ($('#cmsg')) say('קובץ הקורס עודכן', true);
    } catch (e) { say(errText(e)); }
  };
  f.click();
}

/* ---------- החשבון שלי ---------- */
function accountPage() {
  if (!me) return homePage();
  main.innerHTML = `<div class="head"><div><h1>החשבון שלי</h1><p>מחובר/ת בשם <bdi>${esc(me.username)}</bdi>. <span id="sync">${esc(syncMsg)}</span></p></div><button class="btn alt" data-acc="out">יציאה</button></div>
  <form class="auth flat" id="pw"><h2>שינוי סיסמה</h2><label>סיסמה חדשה<input name="p" type="password" dir="ltr" minlength="8" required autocomplete="new-password"></label><div role="alert"></div><button class="btn">שמירת הסיסמה</button></form>
  <section><h2>תצוגה</h2><div class="row">${themeBtn().replace('<button', '<button class="btn alt"')}</div></section>
  <section><h2>העברת התקדמות בקובץ</h2><p class="dim" style="margin-bottom:1rem">לא חובה. ההתקדמות נשמרת לבד בחשבון. שימושי רק למי שצבר התקדמות לפני שהיו חשבונות.</p><div class="row">${backup().replace(/<button/g, '<button class="btn alt"')}</div></section>`;
}

/* ---------- ניהול ---------- */
const field = (l, n, v, a = '') => `<label>${l}<input name="${n}" value="${esc(v ?? '')}" ${a}></label>`;
const alertIn = (el, t, good) => { const b = $('[role=alert]', el); if (b) b.innerHTML = `<div class="fb ${good ? 'ok' : 'no'}" style="margin:0">${esc(t)}</div>`; };
async function adminPage(tab = 'users', arg) {
  if (!me || me.role !== 'admin') { main.innerHTML = '<h1>העמוד הזה פתוח רק למנהל האתר</h1>'; return; }
  main.innerHTML = `<div class="head"><div><h1>ניהול משתמשים</h1><p>לחיצה על שם משתמש מציגה את כל מה ששמור עליו.</p></div></div><div id="tab"></div>`;
  if (tab === 'user') return userPage(arg);
  const box = $('#tab');
  box.innerHTML = '<p class="dim">טוען משתמשים…</p>';
  try {
    const [us, st] = (await Promise.all([db.rpc('admin_users'), db.from('settings').select('invite_code').single()])).map(ok);
    if (!$('#tab')) return;
    const when = d => d ? new Date(d).toLocaleDateString('he-IL') : 'עוד לא';
    box.innerHTML = `<form class="auth flat" data-save="code"><h2>קוד הרשמה</h2>${field('הקוד שנותנים לחברים', 'code', st.invite_code, 'dir="ltr" minlength="6" required autocomplete="off"')}<small class="dim">החלפת הקוד לא משפיעה על מי שכבר נרשם.</small><div role="alert"></div><button class="btn">שמירת הקוד</button></form>
    <section><h2>${us.length === 1 ? 'משתמש אחד' : us.length + ' משתמשים'}</h2><div id="umsg" role="alert"></div><div class="scroll score"><table><thead><tr>${['שם משתמש', 'שליטה', 'פעילות אחרונה', 'הצטרפות', 'פעולות'].map(h => `<th style="text-align:start">${h}</th>`).join('')}</tr></thead><tbody>${us.map(u => `<tr><th><a href="#/admin/user/${u.id}"><bdi>${esc(u.username)}</bdi></a>${u.role === 'admin' ? ' <span class="tag">אדמין</span>' : u.blocked ? ' <span class="tag now">חסום</span>' : ''}</th><td>${Math.round(u.mastery)}%</td><td>${when(u.last_active)}</td><td>${when(u.created_at)}</td><td>${u.role === 'admin' ? '' : `<span class="row" data-u="${u.id}" data-n="${esc(u.username)}"><button class="link" data-user="reset">איפוס סיסמה</button><button class="link" data-user="${u.blocked ? 'unblock' : 'block'}">${u.blocked ? 'ביטול חסימה' : 'חסימה'}</button><button class="link" data-user="delete">מחיקה</button></span>`}</td></tr>`).join('')}</tbody></table></div></section>`;
  } catch (e) { box.innerHTML = `<div class="fb no">${esc(errText(e))}</div>`; }
}
/* כל מה ששמור על משתמש אחד. הנתונים נכתבו בידי המשתמש, ולכן כל ערך עובר esc או המרה למספר */
async function userPage(id) {
  const box = $('#tab'); box.innerHTML = '<p class="dim">טוען…</p>';
  try {
    const [u, p] = (await Promise.all([db.from('profiles').select('username,role,blocked,created_at').eq('id', id).maybeSingle(), db.from('progress').select('data,updated_at').eq('user_id', id).maybeSingle()])).map(ok);
    if (!box.isConnected) return;
    if (!u) { box.innerHTML = '<p>המשתמש לא נמצא.</p>'; return; }
    const obj = x => x && typeof x === 'object' && !Array.isArray(x) ? x : {}, raw = obj(p && p.data), X = blank();
    for (const k of ['lesson', 'q', 'code', 'tasks', 'sims']) X[k] = obj(raw[k]);
    const mine = S; let per, tot; S = X;
    try { per = D.topics.map(t => [t, mastery(t), parts(t)]); tot = overall(); } finally { S = mine; }
    const wrong = Object.keys(X.q).filter(k => QS[k] && obj(X.q[k]).s === 0), codes = Object.keys(X.code).filter(k => CS[k] && (obj(X.code[k]).draft || obj(X.code[k]).pass)), all = D.plan.flatMap(d => d.tasks), sims = D.exams.map(e => [e, obj(obj(X.sims[e.id]).scores)]).filter(([, s]) => Object.keys(s).length);
    const num = s => sum(Object.fromEntries(Object.entries(s).map(([k, v]) => [k, Number(v) || 0])));
    box.innerHTML = `<a class="crumb" href="#/admin">${ico('right')}כל המשתמשים</a><div class="map-top"><h2><bdi>${esc(u.username)}</bdi></h2><b class="num">${pct(tot)}</b><span>נקודות שליטה, ${Object.keys(X.q).filter(k => QS[k]).length} שאלות נענו, ${all.filter(k => X.tasks[k.id]).length} מתוך ${all.length} משימות. ${p ? 'פעילות אחרונה: ' + new Date(p.updated_at).toLocaleString('he-IL', { dateStyle: 'short', timeStyle: 'short' }) : 'עוד לא נשמרה פעילות'}</span></div>
    <section><h2>לפי נושא</h2><div class="scroll score"><table><thead><tr>${['נושא', 'שליטה', 'שיעור', 'בוחן', 'קוד'].map(h => `<th style="text-align:start">${h}</th>`).join('')}</tr></thead><tbody>${per.map(([t, m, q]) => `<tr><th>${bidi(t.name)}</th><td>${pct(m)}%</td><td>${q.lesson ? 'נלמד' : ''}</td><td>${pct(q.quiz)}%</td><td>${pct(q.code)}%</td></tr>`).join('')}</tbody></table></div></section>
    <section><h2>שאלות שהתשובה האחרונה עליהן שגויה</h2>${wrong.length ? `<ul class="list">${wrong.map(k => `<li style="padding:.625rem 0">${inline(QS[k].q)} <span class="dim small">${bidi(T[QS[k].topic].name)}</span>${QS[k].code ? `<br><code>${esc(QS[k].code.split('\n')[0])}</code>` : ''}</li>`).join('')}</ul>` : '<p class="dim">אין.</p>'}</section>
    <section><h2>סימולציות</h2>${sims.length ? `<ul class="list">${sims.map(([e, s]) => `<li style="padding:.625rem 0">${bidi(e.name)}: ${num(s)} מתוך ${e.total}</li>`).join('')}</ul>` : '<p class="dim">אין ציונים.</p>'}</section>
    <section><h2>קוד שנכתב</h2>${codes.length ? codes.map(k => { const c = obj(X.code[k]); return `<details class="ex"><summary>${ico('left', 'ch')}${bidi(CS[k].title)}${c.pass ? `<span class="tag good end">${c.pass === 'help' ? 'נפתר אחרי הצצה' : 'נפתר'}</span>` : ''}</summary>${c.draft ? pre(String(c.draft)) : '<p class="dim">אין טיוטה שמורה.</p>'}</details>`; }).join('') : '<p class="dim">עוד לא נכתב קוד.</p>'}</section>`;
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
  if (f.id === 'auth') submitAuth(f);
  else if (f.id === 'pw') { try { ok(await db.auth.updateUser({ password: f.p.value })); f.reset(); alertIn(f, 'הסיסמה הוחלפה', true); } catch (e) { alertIn(f, errText(e)); } }
  else if (f.dataset.save) saveCode(f);
});
document.addEventListener('click', ev => {
  const b = ev.target.closest('button'); if (!b) return;
  const a = b.dataset.acc;
  if (b.dataset.user) return userAction(b);
  if (a === 'mode') { authMode = authMode === 'in' ? 'up' : 'in'; authPage(); $('[name=u]').focus(); }
  else if (a === 'out') logout();
  else if (a === 'course') uploadCourse();
});
addEventListener('online', () => sync());
document.addEventListener('visibilitychange', () => { if (document.hidden) sync(); });

async function boot() {
  if (!db) return render();
  document.body.classList.add('out'); main.innerHTML = `<div class="boot">${art('python')}<p class="dim">טוען…</p></div>`;
  try { const { data } = await db.auth.getSession(); if (data.session) await enter(data.session.user); else authPage(); }
  catch (e) { authPage(/[\u0590-\u05FF]/.test(e.message) ? e.message : errText(e)); }
}
boot();
