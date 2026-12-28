'use strict';
/* כניסות וצפיות, סיכום אישי, סטטיסטיקה לאדמין ופעמון על נרשמים חדשים.
   הכול נשמר בתוך ההתקדמות של המשתמש. מי רשאי לקרוא מה נקבע ב-server/schema.sql */
const opened = new Set();
// כניסה: התחברות, או חזרה לאתר אחרי חצי שעה בלי פעילות
function visit(fresh) {
  if (!me || !D || (!fresh && Date.now() - (S.last || 0) < 18e5)) return;
  opened.clear(); S.visits[today()] = (S.visits[today()] || 0) + 1; save();
}
// שיעור נספר פעם אחת בכל כניסה
function track(id) { if (opened.has(id)) return; opened.add(id); S.views[id] = (S.views[id] || 0) + 1; save(); }
function grade(z) { S.grades[Date.now()] = { t: z.key, c: CID, ok: z.ans.filter(a => a.ok).length, n: z.items.length }; }

/* הנתונים נכתבו בידי המשתמש, ולכן מנקים אותם לפני שמציגים לאדמין */
const obj = x => x && typeof x === 'object' && !Array.isArray(x) ? x : {};
const DAY = /^\d{4}-\d\d-\d\d$/;
const count = x => Math.max(0, Math.min(1e5, Math.floor(Number(x)) || 0));
function clean(raw) {
  raw = obj(raw); const X = blank();
  for (const k of ['lesson', 'q', 'code', 'tasks', 'sims']) X[k] = obj(raw[k]);
  for (const k of ['visits', 'views']) X[k] = Object.fromEntries(Object.entries(obj(raw[k])).map(([a, v]) => [a, count(v)]));
  X.log = obj(raw.log); X.grades = obj(raw.grades); return X;
}
function as(X, fn) { const mine = S; S = X; try { return fn(); } finally { S = mine; } }
const activeDays = () => new Set([...Object.keys(S.visits), ...Object.keys(S.log).map(k => k.split(':').pop())].filter(d => DAY.test(d)));
const quizGrades = () => Object.entries(S.grades).map(([at, g]) => { g = obj(g); const n = count(g.n); return { at: Number(at), t: g.t, c: g.c || 'python', ok: Math.min(n, count(g.ok)), n }; })
  .filter(g => g.n && g.at > 0 && g.at < 4e12 && (g.t === 'review' ? g.c === CID : Object.hasOwn(T, g.t))).sort((a, b) => b.at - a.at);
// done: רשמו ניקוד לכל הסעיפים, ולכן זה ציון ולא סכום חלקי
const simGrades = () => D.exams.map(e => { const s = obj(obj(S.sims[e.id]).scores), got = e.parts.filter(p => s[p.n] !== undefined); return { e, some: got.length, done: got.length === e.parts.length, pts: Math.round(got.reduce((a, p) => a + Math.max(0, Math.min(p.pts, Number(s[p.n]) || 0)), 0) * 10) / 10 }; }).filter(x => x.some);

/* ---------- סיכום של משתמש אחד, לפי S הנוכחי ---------- */
const kpis = l => `<dl class="kpis">${l.map(([n, v, of]) => `<div><dt>${n}</dt><dd class="num">${v}${of ? ` <small>${of}</small>` : ''}</dd></div>`).join('')}</dl>`;
const tableHead = l => `<thead><tr>${l.map(h => `<th style="text-align:start">${h}</th>`).join('')}</tr></thead>`;
const courseSeg = () => Object.keys(ALL).length < 2 ? '' : `<div class="seg cseg" role="group" aria-label="קורס">${Object.keys(ALL).map(k => `<button data-cur="${k}" aria-pressed="${k === CID}">${bidi(ALL[k].M.name)}</button>`).join('')}</div>`;
document.addEventListener('click', ev => { const b = ev.target.closest('[data-cur]'); if (b) { S.cur = b.dataset.cur; quiz = null; save(); const y = scrollY; render(); scrollTo(0, y); } });
function summary() {
  const qs = Object.keys(S.q).filter(k => QS[k]), right = qs.filter(k => obj(S.q[k]).s > 0).length, cs = Object.keys(CS), solved = cs.filter(k => cVal(k) > 0).length;
  const tasks = D.plan.flatMap(d => d.tasks), g = quizGrades(), sims = simGrades(), nl = D.topics.filter(t => S.lesson[t.id]).length;
  return `<div class="map-top"><b class="num">${pct(overall())}</b><span>מתוך 100 נקודות שליטה</span></div>
  ${kpis([['שיעורים שנלמדו', nl, `מתוך ${D.topics.length}`], ['שאלות שנענו', qs.length, `מתוך ${Object.keys(QS).length}`], ['תשובות נכונות', qs.length ? pct(right / qs.length) + '%' : 'אין עדיין'], [M.work, solved, `מתוך ${cs.length}`], ['משימות שהושלמו', tasks.filter(k => S.tasks[k.id]).length, `מתוך ${tasks.length}`], ['ימי פעילות', activeDays().size]])}
  <section><h2>לפי נושא</h2><div class="scroll score"><table>${tableHead(['נושא', 'שליטה', 'שיעור', 'בוחן', M.tab])}<tbody>${D.topics.map(t => { const p = parts(t), m = pct(mastery(t)); return `<tr><th><a href="#/topic/${t.id}">${M.short[t.id]}</a></th><td><span class="meter"><span class="bar"><i style="width:${m}%"></i></span><span class="num">${m}%</span></span></td><td>${p.lesson ? 'נלמד' : '<span class="dim">לא</span>'}</td><td class="num">${pct(p.quiz)}%</td><td class="num">${pct(p.code)}%</td></tr>`; }).join('')}</tbody></table></div></section>
  <div class="cols two"><section><h2>ציוני בחנים</h2>${g.length ? `<ul class="list">${g.slice(0, 8).map(x => `<li class="gr"><span>${x.t === 'review' ? 'בוחן מעורב' : M.short[x.t]}<br><span class="dim small">${new Date(x.at).toLocaleDateString('he-IL')}, ${x.ok} נכונות מתוך ${x.n}</span></span><b class="num">${pct(x.ok / x.n)}</b></li>`).join('')}</ul>${g.length > 1 ? `<p class="dim small" style="margin-top:.5rem">ממוצע של ${g.length} בחנים: ${Math.round(avg(g.map(x => x.ok / x.n * 100)))}</p>` : ''}` : '<p class="dim">בוחן שמסיימים עד הסוף מופיע כאן עם הציון.</p>'}</section>
  <section><h2>סימולציות</h2>${sims.length ? `<ul class="list">${sims.map(x => `<li class="gr"><span>${bidi(x.e.name)}${x.done ? '' : `<br><span class="dim small">נרשם ניקוד ל-${x.some} מתוך ${x.e.parts.length} סעיפים</span>`}</span><b class="num">${x.pts}<small> מתוך ${x.e.total}</small></b></li>`).join('')}</ul>` : '<p class="dim">ניקוד שרושמים אחרי סימולציה מופיע כאן.</p>'}</section></div>`;
}

/* ---------- סטטיסטיקה לאדמין ---------- */
const columns = (l, name) => { const mx = Math.max(1, ...l.map(x => x.v)); return `<ul class="columns" aria-label="${name}">${l.map(x => `<li style="--h:${x.v / mx}" data-tip="<b>${x.n}</b>${x.tip}"><span class="v num">${x.v || ''}</span><i style="height:${x.v / mx * 100}%"></i><span class="l num">${x.l}</span><span class="sr">${x.n}: ${x.tip}</span></li>`).join('')}</ul>`; };
const people = n => n === 1 ? 'משתמש אחד' : `${n} משתמשים`;
const buckets = (vals, edges, unit) => edges.map((a, i) => { const b = i + 1 < edges.length ? edges[i + 1] - 1 : 100, v = vals.filter(x => x >= a && x <= b).length; return { v, l: `<bdi dir="ltr">${a}-${b}</bdi>`, n: `ציון ${a} עד ${b}`, tip: unit(v) }; });
async function statsPage(box) {
  box.innerHTML = '<p class="dim">טוען נתונים…</p>';
  try {
    const [ps, gs] = (await Promise.all([db.from('profiles').select('id,username,role,created_at'), db.from('progress').select('user_id,data')])).map(ok);
    if (!box.isConnected) return;
    const by = Object.fromEntries(gs.map(g => [g.user_id, g.data])), us = ps.filter(p => p.role !== 'admin').map(p => clean(by[p.id]));
    if (!us.length) { box.innerHTML = '<p class="dim">עוד אין משתמשים רשומים מלבדך. הנתונים יופיעו כאן אחרי ההרשמה הראשונה.</p>'; return; }
    const info = us.map(X => as(X, () => ({ X, days: activeDays(), m: pct(overall()), quiz: quizGrades(), sims: simGrades(), per: D.topics.map(t => { const p = parts(t); return { open: X.views[t.id] > 0 || p.lesson > 0 || t.quiz.some(q => X.q[q.id]) || t.code.some(c => X.code[c.id]), n: X.views[t.id] || 0, done: p.lesson, m: mastery(t) }; }) })));
    const last = Array.from({ length: 14 }, (_, i) => { const d = new Date(); d.setDate(d.getDate() - 13 + i); return iso(d); });
    const daily = last.map((d, i) => { const v = info.filter(u => u.days.has(d)).length, n = info.reduce((s, u) => s + (u.X.visits[d] || 0), 0); return { v, l: (13 - i) % 2 ? '' : short(d), n: `יום ${weekday(d)}, ${short(d)}`, tip: people(v) + (n ? `, ${n === 1 ? 'כניסה אחת' : n + ' כניסות'}` : '') }; });
    const week = last.slice(-7), tops = D.topics.map((t, i) => { const p = info.map(u => u.per[i]); return { t, users: p.filter(x => x.open).length, n: p.reduce((s, x) => s + x.n, 0), done: p.filter(x => x.done).length, m: avg(p.map(x => x.m)) }; }).sort((a, b) => b.users - a.users || b.n - a.n);
    const quiz = info.flatMap(u => u.quiz.map(g => Math.round(g.ok / g.n * 100))), sims = info.flatMap(u => u.sims.filter(s => s.done).map(s => Math.round(s.pts / s.e.total * 100)));
    const hard = Object.values(QS).map(q => { const a = us.filter(X => X.q[q.id]); return { q, all: a.length, bad: a.filter(X => obj(X.q[q.id]).s === 0).length }; }).filter(x => x.bad).sort((a, b) => b.bad - a.bad || b.bad / b.all - a.bad / a.all).slice(0, 5);
    const hist = (h, vals, edges, unit, none) => `<section><h2>${h}</h2>${vals.length ? `<p class="dim small">ממוצע ${Math.round(avg(vals))}</p>${columns(buckets(vals, edges, unit), h)}` : `<p class="dim">${none}</p>`}</section>`, G = [0, 56, 70, 80, 90];
    box.innerHTML = `${courseSeg()}${kpis([['משתמשים רשומים', us.length], ['נכנסו היום', info.filter(u => u.days.has(today())).length], ['פעילים בשבוע האחרון', info.filter(u => week.some(d => u.days.has(d))).length], ['כניסות בשבוע האחרון', info.reduce((s, u) => s + week.reduce((a, d) => a + (u.X.visits[d] || 0), 0), 0)]])}
    <p class="dim small" style="margin-top:.75rem">הנתונים לא כוללים את החשבון שלך. מכאן ולמטה, פרט לכניסות, הנתונים הם של הקורס שנבחר למעלה.</p>
    <section><h2>כמה משתמשים נכנסו בכל יום</h2>${columns(daily, 'משתמשים שנכנסו בכל יום בשבועיים האחרונים')}<p class="legend">בימים שלפני הפעלת ספירת הכניסות מופיע רק מי ששמר התקדמות.</p></section>
    <section><h2>השיעורים הפופולריים</h2><div class="chart">${tops.map(x => `<div class="r" data-tip="<b>${esc(x.t.name)}</b>${people(x.users)}, ${x.n} פתיחות של השיעור"><a href="#/topic/${x.t.id}">${M.short[x.t.id]}</a><div class="track"><div class="b" style="width:${x.users / us.length * 100}%${x.users ? '' : ';min-width:0'}"></div></div><span class="small num">${people(x.users)}</span></div>`).join('')}</div><p class="legend">כמה משתמשים פתחו כל נושא, מתוך ${us.length}.</p></section>
    <div class="cols three">${hist('נקודות שליטה', info.map(u => u.m), [0, 20, 40, 60, 80], people, '')}${hist('ציוני בחנים', quiz, G, n => n === 1 ? 'בוחן אחד' : `${n} בחנים`, 'עוד לא הושלם בוחן מאז שהציונים נשמרים.')}${hist('ציוני סימולציות', sims, G, n => n === 1 ? 'סימולציה אחת' : `${n} סימולציות`, 'עוד לא נרשם ציון מלא לסימולציה.')}</div>
    <section><h2>התקדמות לפי נושא</h2><div class="scroll score"><table>${tableHead(['נושא', 'שליטה ממוצעת', 'סימנו שנלמד', 'פתיחות'])}<tbody>${[...tops].sort((a, b) => b.m - a.m).map(x => `<tr><th>${M.short[x.t.id]}</th><td class="num">${pct(x.m)}%</td><td class="num">${x.done}</td><td class="num">${x.n}</td></tr>`).join('')}</tbody></table></div></section>
    <section><h2>השאלות שהכי טועים בהן</h2>${hard.length ? `<ul class="list">${hard.map(x => `<li class="gr"><span>${inline(x.q.q)}${x.q.code ? ` <code>${esc(x.q.code.split('\n')[0])}</code>` : ''}<br><a class="small" href="#/topic/${x.q.topic}">${M.short[x.q.topic]}</a></span><span class="small num">${x.bad} טעו מתוך ${x.all}</span></li>`).join('')}</ul>` : '<p class="dim">אין כרגע שאלה שהתשובה האחרונה עליה שגויה.</p>'}</section>`;
  } catch (e) { box.innerHTML = `<div class="fb no">${esc(errText(e))}</div>`; }
}

/* ---------- פעמון לאדמין ---------- */
const boss = () => !!me && me.role === 'admin';
let regs = null, toastT = null;
const newRegs = () => (regs || []).filter(r => Date.parse(r.created_at) > (S.bell ? Date.parse(S.bell) : 0));
const bellBtn = (c = '') => boss() ? `<button class="bell ${c}" type="button" popovertarget="bellbox" aria-label="נרשמים חדשים">${ico('bell')}<b class="num" hidden></b></button>` : '';
function paintBell(ring) {
  const n = boss() ? newRegs().length : 0;
  document.querySelectorAll('.bell').forEach(b => { const c = $('b', b); c.hidden = !n; c.textContent = n > 99 ? '99+' : n; b.setAttribute('aria-label', n === 1 ? 'נרשם משתמש חדש אחד' : n ? `נרשמו ${n} משתמשים חדשים` : 'אין נרשמים חדשים'); if (ring) { b.classList.remove('ring'); void b.offsetWidth; b.classList.add('ring'); } });
  document.title = (n ? `(${n}) ` : '') + document.title.replace(/^\(\d+\) /, '');
}
async function checkRegs() {
  if (!boss() || document.hidden) return;
  const id = me.id, r = await db.from('profiles').select('id,username,role,created_at');
  if (r.error || !me || me.id !== id) return;
  const known = regs && new Set(regs.map(x => x.id));
  regs = r.data.filter(x => x.role !== 'admin').sort((a, b) => Date.parse(b.created_at) - Date.parse(a.created_at));
  const add = known ? regs.filter(x => !known.has(x.id)) : [];
  paintBell(add.length || (!known && newRegs().length));
  if (add.length) toast(add.length === 1 ? `נרשם משתמש חדש: <a href="#/admin/user/${add[0].id}"><bdi>${esc(showName(add[0].username))}</bdi></a>` : `נרשמו ${add.length} משתמשים חדשים. <a href="#/admin">לרשימה</a>`);
}
document.body.insertAdjacentHTML('beforeend', '<div id="bellbox" popover aria-label="נרשמים חדשים"></div><div id="toast" role="status"></div>');
const bellbox = $('#bellbox'), toastBox = $('#toast');
function toast(html) { clearTimeout(toastT); toastBox.innerHTML = `<div>${ico('bell')}<span>${html}</span></div>`; toastT = setTimeout(() => { toastBox.innerHTML = ''; }, 9000); }
bellbox.addEventListener('beforetoggle', ev => {
  if (ev.newState !== 'open') return;
  const b = [...document.querySelectorAll('.bell')].find(x => x.offsetParent), r = b ? b.getBoundingClientRect() : { left: 16, bottom: 60 }, w = Math.min(320, innerWidth - 32), fresh = new Set(newRegs().map(x => x.id));
  bellbox.style.cssText = `width:${w}px;left:${Math.max(16, Math.min(innerWidth - w - 16, r.left))}px;top:${r.bottom + 8}px`;
  const l = regs || [];
  bellbox.innerHTML = `<h2>נרשמים אחרונים</h2>${l.length ? `<ul class="list">${l.slice(0, 8).map(x => `<li><a href="#/admin/user/${x.id}"><bdi>${esc(showName(x.username))}</bdi>${fresh.has(x.id) ? '<span class="tag now">חדש</span>' : ''}<time class="dim small">${new Date(x.created_at).toLocaleString('he-IL', { dateStyle: 'short', timeStyle: 'short' })}</time></a></li>`).join('')}</ul>` : '<p class="dim">עוד אף אחד לא נרשם.</p>'}<a class="small" href="#/admin">לכל המשתמשים</a>`;
  if (fresh.size) { S.bell = l[0].created_at; save(); paintBell(); }
});
bellbox.addEventListener('click', ev => { if (ev.target.closest('a')) bellbox.hidePopover(); });
setInterval(checkRegs, 45000);
document.addEventListener('visibilitychange', () => { if (!document.hidden) { visit(); checkRegs(); } });
