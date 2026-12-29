'use strict';
// התוכן מגיע מ-data.js בעבודה מקומית, או ממסד הנתונים אחרי התחברות
// הנתונים של פייתון עצמם בלי meta, ולכן הטקסטים שלו כאן. לקורסים אחרים ה-meta מגיע עם התוכן (build/calculus.py)
const PY = {
  id: 'python', name: 'פייתון', of: 'בפייתון', exam: '2027-01-31T13:30', second: '2027-02-21', when: 'יום ראשון, 31.1.2027, שעה 13:30. התאריך מופיע גם במודל, ואת השעה כדאי לאמת מול לוח הבחינות.', after: 'מועד ב\' ביום ראשון, 21.2.2027, שעה 9:00.',
  short: { basics: 'תחביר', memory: 'זיכרון', dicts: 'מילונים', binary: 'בינארי', recursion: 'רקורסיה', sorting: 'מיון וסיבוכיות', memo: 'Memoization', oop: 'מחלקות', hof: 'פונקציות גבוהות', iter: 'גנרטורים', adt: 'מחסנית ורשימות', trees: 'עצים וגרפים', images: 'תמונות', games: 'משחקים' },
  tab: 'קוד', work: 'תרגילי קוד שנפתרו', none: 'בלי פייתון', topics: 'כל נושאי הסילבוס. לכל נושא יש שיעור, בוחן ותרגילי קוד עם בדיקה אוטומטית.', why: 'תרגילי קוד: 50%, כי המבחן הוא כתיבת קוד.',
  plan: 'בנוי סביב בוחן המעבדה, המבחנים בחדו"א ובאלגברה, וארבעת הימים האחרונים לפייתון בלבד.', planEnd: "מועד ב': 21.2.2027, 9:00. תאריך מועד א' מופיע גם במודל, בלי שעה. בדקו שוב שעה וחדר ביום שלפני.",
  years: 'ניתוח של {n} מבחנים מהשנים 2019 עד 2022 של אותו מרצה, לפי ניקוד הסעיפים. מבחנים חדשים יותר לא נמצאו בדרייב.', filter: ['כל המבחנים', 'בלי מבחני הדוגמה'], open: 'פתחו את המבחן, הפעילו את השעון ופתרו בלי עזרה. אחר כך רשמו ניקוד לכל סעיף.',
  facts: ['3 עד 4 שאלות גדולות עם סיפור, 25 עד 40 נקודות כל אחת, מחולקות לסעיפים שנבנים זה על זה.', 'מותר להשתמש בסעיף קודם גם אם לא פתרתם אותו. אל תעצרו על סעיף אחד.', 'כמעט בכל שנה יש סעיף רקורסיה של 14 עד 25 נקודות מסוג "לקחת או לא לקחת".', 'מגבלות כמו "בלי לולאות", "במקום" או "בזמן O(n)" שוות נקודות. פתרון שעובד אבל מפר אותן מקבל חלק.', 'NumPy הופיע רק ב-2019. גרפים, closures וגנרטורים בולטים יותר מ-2020 ואילך.', 'השערות מרובות מופיעות בסילבוס אבל לא באף מבחן כאן. ייתכן שזה נושא חדש, אז אל תוותרו עליו.', 'לפי הסילבוס: 3 שעות, ממוחשב, 75% מהציון הסופי, וחובה לקבל 56 לפחות.', 'בחלק מהמבחנים "לא יודע/ת" על סעיף שלם זיכה ב-20%, והותר דף A4 בכתב יד. בדקו מה תקף השנה.'],
};
/* כל קורס נשמר ב-ALL. D, M, T, CS, QS מצביעים תמיד על הקורס הנוכחי.
   מזהי נושאים, שאלות, תרגילים, משימות ומבחנים שונים בין קורסים, ולכן ההתקדמות של כולם יושבת באותו S. */
let ALL = {}, CID = 'python', D = null, M = PY, T, CS, QS;
const $ = (s, r = document) => r.querySelector(s);
function addCourse(id, c) {
  if (!c) return;
  const t = c.topics;
  ALL[id] = { D: c, M: id === 'python' ? PY : c.meta, T: Object.fromEntries(t.map(x => [x.id, x])), CS: Object.fromEntries(t.flatMap(x => x.code.map(y => [y.id, { ...y, topic: x.id }]))), QS: Object.fromEntries(t.flatMap(x => x.quiz.map(q => [q.id, { ...q, topic: x.id }]))) };
}
function pick(id) { if (!ALL[id]) id = Object.keys(ALL)[0]; if (!id) { D = null; return; } CID = id; ({ D, M, T, CS, QS } = ALL[id]); }
function loadAll(list) { ALL = {}; list.forEach(([id, c]) => addCourse(id, c)); pick(CID); }
// חישוב על קורס אחר בלי לעבור אליו
function within(id, fn) { const k = CID; pick(id); try { return fn(); } finally { pick(k); } }
loadAll([['python', window.COURSE], ['calc', window.CALC]]);
const PYODIDE = 'https://cdn.jsdelivr.net/pyodide/v0.28.3/full/';

/* ---------- שמירה ---------- */
const KEY = 'pyexam.v1';
const blank = () => ({ lesson: {}, q: {}, code: {}, tasks: {}, sims: {}, log: {}, visits: {}, views: {}, grades: {}, theme: null, cur: null });
let S = blank(), saveOk = true;
try { S = Object.assign(blank(), JSON.parse(localStorage.getItem(KEY) || '{}')); } catch (e) { saveOk = false; }
function save() {
  if (D) S.log[logKey(today())] = Math.round(overall() * 1000) / 10;
  if (me) return cloudSave();
  try { localStorage.setItem(KEY, JSON.stringify(S)); saveOk = true; } catch (e) { saveOk = false; }
}

/* ---------- תאריכים ---------- */
const iso = d => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
const today = () => iso(new Date());
// ההתקדמות היומית של פייתון נשמרת לפי תאריך בלבד, ושל שאר הקורסים עם שם הקורס לפני התאריך
const logKey = d => CID === 'python' ? d : `${CID}:${d}`;
const logDays = () => Object.keys(S.log).map(k => CID === 'python' ? k : k.startsWith(CID + ':') ? k.slice(CID.length + 1) : '').filter(d => /^\d{4}-/.test(d)).sort();
const parse = s => { const [y, m, d] = s.split('-').map(Number); return new Date(y, m - 1, d); };
const short = s => { const d = parse(s); return `${d.getDate()}.${d.getMonth() + 1}`; };
const weekday = s => ['ראשון', 'שני', 'שלישי', 'רביעי', 'חמישי', 'שישי', 'שבת'][parse(s).getDay()];
const daysTo = s => Math.round((parse(s) - parse(today())) / 864e5);
const mins = m => m < 60 ? `${m} דק'` : `${Math.floor(m / 60)}:${String(m % 60).padStart(2, '0')} שע'`;

/* ---------- שליטה ----------
   שיעור 10%, בוחן 40%, קוד 50%.
   שאלה שהתשובה האחרונה עליה נכונה ותרגיל שנפתר נספרים במלואם, גם אם נפתח פתרון.
   s=1/2 ו-pass=help/solo משמשים רק לתזמון חזרות ולתגית, ולא מורידים אחוזים. */
const qVal = id => { const r = S.q[id]; return r && r.s ? 1 : 0; };
const cVal = id => { const r = S.code[id]; return r && r.pass ? 1 : 0; };
const avg = a => a.length ? a.reduce((x, y) => x + y, 0) / a.length : 0;
const parts = t => ({ lesson: S.lesson[t.id] ? 1 : 0, quiz: avg(t.quiz.map(q => qVal(q.id))), code: avg(t.code.map(c => cVal(c.id))) });
const mastery = t => { const p = parts(t); return .1 * p.lesson + .4 * p.quiz + .5 * p.code; };
const overall = () => D.topics.reduce((s, t) => s + t.weight * mastery(t), 0);
const pct = x => Math.round(x * 100);
const gap = t => t.weight * (1 - mastery(t));

/* ---------- טקסט ---------- */
const esc = s => String(s).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
const HEB = /[\u0590-\u05FF]/;
// בידוד קטעים באנגלית, במספרים ובסימנים בתוך משפט עברי
function bidi(s) {
  return esc(s.replace(/(?:(?<![\u0590-\u05FF])['"\-(\[{]|[A-Za-z0-9])[^\u0590-\u05FF\n\u0001\u0002]*[A-Za-z0-9_)\]}%]/g, m => {
    const n = (t, c) => t.split(c).length - 1;
    // פסיק או נקודה בין פריטים שייכים למשפט העברי, אלא אם הם בתוך סוגריים
    return m.split(/([,.:;] +)(?![^([{]*[)\]}])/).map((x, i) => {
      if (i % 2 || !/[A-Za-z0-9]/.test(x)) return x;
      let a = '', b = '';
      while (n(x, '(') > n(x, ')') && x.startsWith('(')) { a += '('; x = x.slice(1); }
      while (n(x, ')') > n(x, '(') && x.endsWith(')')) { b += ')'; x = x.slice(0, -1); }
      return `${a}\u0001${x}\u0002${b}`;
    }).join('');
  })).replace(/\u0001/g, '<bdi dir="ltr">').replace(/\u0002/g, '</bdi>');
}
function inline(s) {
  return s.split(/(`[^`]+`|\*\*[^*]+\*\*)/).map(p =>
    p[0] === '`' && p.length > 2 ? `<code>${esc(p.slice(1, -1))}</code>` :
    p.startsWith('**') && p.length > 4 ? `<strong>${inline(p.slice(2, -2))}</strong>` : M.math ? mathText(p) : bidi(p)).join('');
}
const KW = /^(def|class|return|if|elif|else|for|while|in|not|and|or|is|None|True|False|import|from|try|except|raise|yield|lambda|break|continue|pass|del|global|with|as)$/;
function hl(code) {
  return code.replace(/(#[^\n]*)|(f?'(?:\\.|[^'\\\n])*'|f?"(?:\\.|[^"\\\n])*")|(\b\d+(?:\.\d+)?\b)|([A-Za-z_]\w*)(?=(\()?)|([\s\S])/g,
    (m, c, s, n, w, call) => c ? `<span class="c">${esc(c)}</span>` : s ? `<span class="s">${esc(s)}</span>` : n ? `<span class="n">${n}</span>` :
      w ? (KW.test(w) ? `<span class="k">${w}</span>` : call ? `<span class="f">${w}</span>` : w) : esc(m));
}
const pre = c => `<pre tabindex="0"><code style="all:unset">${hl(c)}</code></pre>`;
function md(src) {
  let out = '', list = [], para = [], rows = [], toc = [], sol = false, m;
  const flush = () => {
    if (list.length) out += `<ul>${list.map(l => `<li>${inline(l)}</li>`).join('')}</ul>`;
    if (para.length) out += `<p>${inline(para.join(' '))}</p>`;
    if (rows.length) out += `<div class="scroll mt"><table><tbody>${rows.map(r => `<tr>${r.map(c => `<td>${inline(c)}</td>`).join('')}</tr>`).join('')}</tbody></table></div>`;
    list = []; para = []; rows = [];
  };
  const lines = src.split('\n');
  for (let i = 0; i < lines.length; i++) {
    const l = lines[i];
    if (l.startsWith('```')) { flush(); const b = [], res = l === '```out', plt = l === '```plot'; while (++i < lines.length && !lines[i].startsWith('```')) b.push(lines[i]); out += plt ? plot(b.join('\n')) : res ? `<pre class="out" aria-label="פלט">${esc(b.join('\n'))}</pre>` : pre(b.join('\n')); }
    else if ((m = l.match(/^## (.*)/))) {
      flush(); if (sol) out += '</details>';
      // פתרון נשאר סגור עד שמבקשים לראות אותו
      sol = m[1].startsWith('פתרון'); const h = `<h2 id="s${toc.length}">${inline(m[1])}</h2>`; toc.push(m[1]);
      out += sol ? `<details class="ex solved"><summary>${ico('left', 'ch')}${h}</summary>` : h;
    }
    else if (l.startsWith('! ')) { flush(); out += `<div class="warn">${ico('alert')}<div>${inline(l.slice(2))}</div></div>`; }
    else if (l.startsWith('> ')) { flush(); out += `<p class="formula">${inline(l.slice(2))}</p>`; }
    else if (M.math && /^\$\$.+\$\$$/.test(l.trim())) { flush(); out += `<div class="mathd" dir="ltr" tabindex="0">${tex(l.trim().slice(2, -2), true)}</div>`; }
    else if (l.startsWith('| ')) { if (!rows.length) flush(); rows.push(l.trim().slice(2, -2).split(' | ')); }
    else if (l.startsWith('- ')) { if (para.length) flush(); list.push(l.slice(2)); }
    else if (!l.trim()) flush();
    else { if (list.length || rows.length || (M.math && /^\([א-ה]\) /.test(l))) flush(); para.push(l); }
  }
  flush(); if (sol) out += '</details>';
  return toc.length < 6 ? out : `<details class="toc" ${innerWidth > 900 ? 'open' : ''}><summary>${ico('left', 'ch')}מה בשיעור <span class="num dim">${toc.length} חלקים</span></summary><ol>${toc.map((t, i) => `<li><button class="link" data-toc="s${i}">${inline(t)}</button></li>`).join('')}</ol></details>${out}`;
}
const ICO = {
  home: 'M4 11l8-7 8 7v9h-5v-6H9v6H4z', book: 'M4 5c3-1 6-1 8 1 2-2 5-2 8-1v14c-3-1-6-1-8 1-2-2-5-2-8-1zM12 6v14', cal: 'M4 6h16v14H4zM4 10h16M8 3v4M16 3v4',
  chart: 'M5 20V11M12 20V4M19 20v-6', left: 'M14 6l-6 6 6 6', right: 'M10 6l6 6-6 6', ok: 'M5 13l4 4L19 7', no: 'M6 6l12 12M18 6L6 18', alert: 'M12 4l9 16H3zM12 10v4M12 17v.01',
  grid: 'M4 4h6v6H4zM14 4h6v6h-6zM4 14h6v6H4zM14 14h6v6h-6z', out: 'M14 4h5v16h-5M10 8l-4 4 4 4M6 12h9', sun: 'M12 8a4 4 0 100 8 4 4 0 000-8zM12 2v2M12 20v2M2 12h2M20 12h2M5 5l1.5 1.5M17.5 17.5L19 19M5 19l1.5-1.5M17.5 6.5L19 5', down: 'M12 4v11M7 11l5 5 5-5M5 20h14', user: 'M12 4a4 4 0 100 8 4 4 0 000-8zM4 21c0-4 4-6 8-6s8 2 8 6', bell: 'M6 16v-5a6 6 0 0112 0v5l2 2H4zM10 21h4M12 3v2', gear: 'M4 7h9M17 7h3M4 17h3M11 17h9M15 5v4M9 15v4', up: 'M12 16V5M7 9l5-5 5 5M5 20h14', shuffle: 'M4 7h4l8 10h4M4 17h4l2.5-3M13.5 10L16 7h4M18 5l2 2-2 2M18 15l2 2-2 2',
};
const ico = (n, c = '') => `<svg class="ico ${c}" viewBox="0 0 24 24" aria-hidden="true"><path pathLength="1" d="${ICO[n]}"/></svg>`;

/* ---------- ניתוב ---------- */
const NAV = [['', 'היום', 'home'], ['topics', 'נושאים', 'book'], ['plan', 'ציר זמן', 'cal'], ['exams', 'מבחנים', 'chart']];
const main = $('#main');
let quiz = null, timer = null;
const calm = () => matchMedia('(prefers-reduced-motion: reduce)').matches;
// מעבר בין עמודים. בדפדפן בלי תמיכה, או כשביקשו פחות תנועה, מחליפים מיד
function go(fn) {
  if (!document.startViewTransition || document.hidden || calm()) return fn();
  const v = document.startViewTransition(fn); v.ready.catch(() => {}); v.finished.catch(() => {});
}
function render(focus) {
  clearInterval(timer); main.classList.toggle('in', !!focus);
  const [page = '', id, tab] = location.hash.replace(/^#\/?/, '').split('/');
  if (db && !me) return authPage();
  if (!D) return noCourse();
  if (page === 'c' && ALL[id]) { S.cur = id; save(); quiz = null; history.replaceState(null, '', '#/'); return render(focus); }
  // קישור לנושא או למבחן עובר לבד לקורס שלו
  const own = page === 'topic' ? Object.keys(ALL).find(k => ALL[k].T[id]) : page === 'exams' && id ? Object.keys(ALL).find(k => ALL[k].D.exams.some(e => e.id === id)) : null;
  pick(own || S.cur || 'python');
  if (S.cur !== CID && own) { S.cur = CID; save(); }
  if (M.math && !window.katex) {
    if (/^(topic|review|admin)$/.test(page) && !mathFail) { main.innerHTML = '<p class="dim">טוען נוסחאות…</p>'; loadMath().then(() => render(focus)); return; }
    if (!mathFail) loadMath();
  }
  document.body.classList.toggle('solo', page === 'courses');
  const cur = page === 'topic' || page === 'review' ? (page === 'review' ? '' : 'topics') : page;
  $('#nav').innerHTML = `<div class="brow"><a class="brand" href="#/courses">${art(CID)}<span><b>${bidi(M.name)}</b><small>החלפת קורס</small></span></a>${bellBtn()}</div>` + [...NAV, ...(me ? [['account', 'החשבון', 'user']] : []), ...(me && me.role === 'admin' ? [['admin', 'ניהול', 'gear']] : [])].map(([h, n, i]) => `<a href="#/${h}" ${h === cur ? 'aria-current="page"><i></i' : ''}>${h === 'account' && me.avatar ? avatar(me.avatar, '') : ico(i)}${n}</a>`).join('') + `<div class="foot">${settings()}</div>`;
  if (page === 'courses') coursesPage();
  else if (page === 'topics') topicsPage();
  else if (page === 'topic' && T[id]) topicPage(T[id], tab || 'learn');
  else if (page === 'plan') planPage();
  else if (page === 'exams') id && D.exams.some(e => e.id === id) ? examPage(D.exams.find(e => e.id === id)) : examsPage();
  else if (page === 'review') reviewPage();
  else if (page === 'account') accountPage();
  else if (page === 'admin') adminPage(id, tab);
  else homePage();
  if (M.math && mathFail && !window.katex && /^(topic|review|admin)$/.test(page)) { mathFail = false; $('h1', main).closest('.head').insertAdjacentHTML('afterend', '<div class="fb no" role="alert"><strong>הנוסחאות לא נטענו</strong>בדקו את החיבור לאינטרנט ורעננו את הדף.</div>'); }
  if (page !== 'courses') main.insertAdjacentHTML('beforeend', bellBtn('float'));
  const h = $('h1', main);
  document.title = (h ? h.textContent + ' · ' : '') + 'הכנה למבחנים'; paintBell();
  if (focus) { scrollTo(0, 0); main.focus({ preventScroll: true }); if (page === 'plan') { const d = $('.day.today'); if (d && d.getBoundingClientRect().top > innerHeight) d.scrollIntoView({ block: 'center' }); } }
}
const themeBtn = () => `<button data-act="theme">${ico('sun')}החלפת תצוגה</button>`;
const backup = () => `<button data-act="export">${ico('down')}שמירת גיבוי</button><button data-act="import">${ico('up')}טעינת גיבוי</button>`;
// מי שמחובר נשמר בענן ולא צריך קובצי גיבוי בתפריט
const settings = () => themeBtn() + (me ? '' : backup());

/* ---------- בחירת קורס ----------
   קורס חדש: מוסיפים שורה כאן ומפתח ב-applyContent. קורס שאין לו תוכן מוצג רק עם תאריך המבחן. exam מוצא את המבחן שלו ברשימת האירועים. */
const COURSES = [{ id: 'calc', name: 'חדו"א 1', exam: /חדו/ }, { id: 'python', name: 'פייתון' }, { id: 'linear', name: 'אלגברה ליניארית', exam: /ליני?ארית|אלגברה/ }, { id: 'data', name: 'מבוא להנדסת נתונים', exam: /הנדסת נתונים/ }];
const isOpen = c => !!ALL[c.id];
const line = (d, i = 0, c = '') => `<path class="dr ${c}" style="--i:${i}" pathLength="1" d="${d}"/>`;
const ART = {
  python: [['28', 8, 34], ['28', 46, 72], ['46', 8, 24], ['46', 34, 78], ['64', 26, 62], ['82', 26, 44], ['82', 54, 90], ['100', 44, 76]].map(([y, a, b], i) => line(`M${a} ${y - 4}H${b}`, i, i % 3 === 1 ? 'hi' : '')).join(''),
  linear: [0, 1, 2, 3].map(i => line(`M${10 + i * 20} 104L${34 + i * 20} 20`, i) + line(`M${10 + i * 8} ${104 - i * 28}H${70 + i * 8}`, i)).join('') + line('M10 104L74 48M74 48l-13 3M74 48l-6 12', 5, 'hi'),
  data: [[14, 30], [14, 60], [14, 90], [54, 45], [54, 75], [94, 60]].map(([x, y], i) => `<circle class="pt" style="--i:${i}" cx="${x}" cy="${y}" r="6"/>`).join('') + line('M20 32L48 43M20 58L48 47M20 62L48 73M20 88L48 77', 2) + line('M60 47L88 58M60 73L88 62', 4, 'hi'),
  calc: [18, 34, 50, 66, 82].map((x, i) => line(`M${x} 104V${[84, 62, 48, 42, 30][i]}H${x + 16}V104`, i)).join('') + line('M8 96C30 84 38 44 62 44S88 30 104 14', 4, 'hi'),
};
const art = id => `<svg class="art" viewBox="0 0 108 112" aria-hidden="true">${ART[id]}</svg>`;
function coursesPage() {
  const now = today(), ev = Object.values(ALL).flatMap(a => a.D.events);
  main.innerHTML = `<header class="top">${me ? `<a class="who dim" href="#/account">${avatar(me.avatar, showName(me.username))}<span>מחובר/ת בשם <bdi>${esc(showName(me.username))}</bdi></span></a>` : ''}<span class="acts">${bellBtn()}${themeBtn()}${me ? `<button data-acc="out">${ico('out')}יציאה</button>` : ''}</span></header>
  <h1>באיזה קורס לומדים עכשיו?</h1>
  <div class="courses">${COURSES.map(c => {
    if (isOpen(c)) return within(c.id, () => { const left = daysTo(M.exam.slice(0, 10)), started = overall() > 0; return `<a class="course open ${c.id === (S.cur || 'python') ? 'cur' : ''}" href="#/c/${c.id}">${art(c.id)}<span class="in-t"><b class="cn">${bidi(c.name)}</b><span>${left > 1 ? `עוד ${left} ימים למבחן` : left === 1 ? 'המבחן מחר' : left === 0 ? 'המבחן היום' : 'מועד א\' עבר'}</span></span><span class="prog"><span class="bar"><i style="width:${pct(overall())}%"></i></span><span class="num">${pct(overall())} מתוך 100 נקודות שליטה</span></span><span class="btn">${started ? 'המשך לימוד' : 'התחלת לימוד'}${ico('left')}</span></a>`; });
    const e = ev.find(e => e.kind === 'exam' && e.date >= now && c.exam.test(e.name));
    return `<div class="course soon">${art(c.id)}<span class="in-t"><b class="cn">${bidi(c.name)}</b>${e ? `<span class="dim">מבחן ב-<bdi class="num">${short(e.date)}</bdi></span>` : ''}</span></div>`;
  }).join('')}</div>`;
}

/* ---------- היום ---------- */
function taskHref(k) {
  if (k.exam) return `#/exams/${k.exam}`;
  if (k.kind === 'review') return '#/review';
  if (k.topic) return `#/topic/${k.topic}/${k.kind === 'code' ? 'code' : 'learn'}`;
  return k.kind === 'fix' ? '#/topics' : null;
}
function taskRow(k, date) {
  const href = taskHref(k), done = !!S.tasks[k.id];
  return `<li class="task ${done ? 'done' : ''}"><input type="checkbox" id="k-${k.id}" data-task="${k.id}" ${done ? 'checked' : ''}><label for="k-${k.id}">${bidi(k.text)}</label><time>${date ? short(date) + ', ' : ''}${mins(k.min)}</time>${href ? `<a href="${href}" aria-label="פתיחה: ${esc(k.text)}">פתיחה</a>` : ''}</li>`;
}
function homePage() {
  const now = today(), left = daysTo(M.exam.slice(0, 10)), o = overall();
  const day = D.plan.find(d => d.date === now);
  const late = D.plan.filter(d => d.date < now).flatMap(d => d.tasks.filter(k => !S.tasks[k.id]).map(k => [k, d.date]));
  const next = D.plan.find(d => d.date > now);
  const ev = D.events.filter(e => e.date >= now && e.kind !== 'other').slice(0, 5);
  const focus = [...D.topics].sort((a, b) => gap(b) - gap(a)).slice(0, 4);
  const days = logDays().filter(d => d < now), prev = days.length ? S.log[logKey(days.at(-1))] : null;
  const diff = prev === null ? null : Math.round(o * 100 - prev);
  main.innerHTML = `<a class="crumb only-m" href="#/courses">${ico('right')}כל הקורסים</a>${saveOk ? '' : '<p class="fb no" role="alert"><strong>ההתקדמות לא נשמרת בדפדפן הזה.</strong>פתחו את הקובץ בחלון רגיל, לא במצב פרטי.</p>'}
  <div class="hero"><div class="head"><div><h1>${left > 1 ? `עוד ${left} ימים למבחן ${bidi(M.of)}` : left === 1 ? `המבחן ${bidi(M.of)} מחר` : left === 0 ? `המבחן ${bidi(M.of)} היום ב-${M.exam.slice(11).replace(/^0/, '')}` : 'מועד א\' עבר'}</h1>
  <p>${left >= 0 ? M.when : M.after}</p></div>
  <a class="btn" href="#/review">${ico('shuffle')}בוחן מעורב</a></div>
  <div class="map-top"><b class="num" id="pts">${pct(o)}</b><span>מתוך 100 נקודות שליטה${diff ? `, ${diff > 0 ? 'עלייה' : 'ירידה'} של ${Math.abs(diff)} מאז ${short(days.at(-1))}` : ''}</span></div>
  <div class="map">${D.topics.map((t, i) => { const m = pct(mastery(t)); return `<a href="#/topic/${t.id}" style="flex:${t.weight * 100} 1 0;--m:${m}%;--i:${i}" aria-label="${esc(t.name)}: שליטה ${m}%, משקל ${pct(t.weight)}%" data-tip="<b>${esc(t.name)}</b>שליטה ${m}%, משקל ${pct(t.weight)}%"><i style="height:${m}%"></i><span>${M.short[t.id]}<em class="num">${m}%</em></span></a>`; }).join('')}</div>
  <p class="legend"><span class="only-d">רוחב העמודה הוא משקל הנושא במבחני העבר, והמילוי הוא השליטה שלך.</span><span class="only-m">המילוי הוא השליטה שלך בכל נושא.</span></p></div>
  <div class="cols"><section class="panel"><div class="sec-h"><h2>המשימות להיום</h2><a href="#/plan">לציר הזמן המלא</a></div>
    ${day ? `<ul class="list">${day.tasks.map(k => taskRow(k)).join('')}</ul>` : `<p class="dim">אין משימות מתוכננות להיום.${next ? ` המשימה הבאה ב-${short(next.date)}: ${bidi(next.tasks[0].text)}.` : ''}</p>`}
    ${late.length ? `<h3 style="margin:2rem 0 .75rem">נשאר מימים קודמים</h3><ul class="list">${late.slice(-6).map(([k, d]) => taskRow(k, d)).join('')}</ul>${late.length > 6 ? `<p class="dim small" style="margin-top:.5rem">ועוד ${late.length - 6} בציר הזמן.</p>` : ''}` : ''}
  </section><section class="panel"><h2>בקרוב</h2><ul class="list">${ev.map(e => `<li class="ev"><span class="d num">${short(e.date)}</span><span>${bidi(e.name)}<br><span class="dim small">יום ${weekday(e.date)}${e.time ? `, <span class="num">${e.time}</span>` : ''}</span></span></li>`).join('')}</ul></section></div>
  <section><h2>איפה הכי משתלם להשקיע עכשיו</h2><ul class="list topics panel">${focus.map(topicRow).join('')}</ul></section>
  <div class="row" id="settings-m" style="display:none;margin-top:2.5rem">${settings().replace(/<button/g, '<button class="btn alt"')}</div>`;
  if (o && main.classList.contains('in') && !calm() && !document.hidden) countUp($('#pts'), pct(o));
}
function countUp(el, to) {
  const t0 = performance.now(), f = t => { const k = Math.min(1, (t - t0) / 900); el.textContent = Math.round(to * (1 - (1 - k) ** 4)); if (k < 1 && el.isConnected) requestAnimationFrame(f); };
  requestAnimationFrame(f);
}

/* ---------- נושאים ---------- */
const topicRow = t => { const m = pct(mastery(t)); return `<li><a href="#/topic/${t.id}"><span><span class="nm">${bidi(t.name)}</span><br><span class="dim small">שבוע ${t.week} בסילבוס</span></span><span class="sh small">${(t.share * 100).toFixed(1)}% מהנקודות<br><span class="dim">ב-${t.seen} מתוך ${D.exams.length} מבחנים</span></span><span class="meter"><span class="bar"><i style="width:${m}%"></i></span><span class="num">${m}%</span></span>${ico('left')}</a></li>`; };
let sortBy = 'week';
function topicsPage() {
  const list = [...D.topics];
  if (sortBy === 'share') list.sort((a, b) => b.share - a.share);
  if (sortBy === 'gap') list.sort((a, b) => gap(b) - gap(a));
  main.innerHTML = `<div class="head"><div><h1>נושאי הקורס</h1><p>${bidi(M.topics)}</p></div>
  <div class="seg" role="group" aria-label="סדר">${[['week', 'לפי הסילבוס'], ['share', 'לפי שכיחות'], ['gap', 'לפי מה שחסר']].map(([k, n]) => `<button data-sort="${k}" aria-pressed="${k === sortBy}">${n}</button>`).join('')}</div></div>
  <ul class="list topics panel">${list.map(topicRow).join('')}</ul>
  <section><h2>איך מחושבת השליטה</h2><ul class="prose" style="padding-inline-start:1.25rem"><li>שיעור שסומן כנלמד: 10%. בוחן: 40%. ${bidi(M.why)}</li><li>בבוחן נספרת התשובה האחרונה על כל שאלה. מי שענה נכון על כולן מגיע ל-100%. טעות מורידה את השאלה עד שעונים עליה נכון שוב.</li><li>תרגיל שנפתר נספר במלואו, גם אם נעזרתם בפתרון. במקרה כזה תופיע לידו תגית, כדי שתדעו לחזור עליו.</li><li>המדד מראה כמה מהחומר תרגלת בהצלחה. הוא לא תחזית ציון; לזה יש סימולציות בעמוד המבחנים.</li></ul></section>`;
}
function topicPage(t, tab) {
  const p = parts(t), appear = D.exams.filter(e => e.by[t.id]);
  main.innerHTML = `<a class="crumb" href="#/topics">${ico('right')}כל הנושאים</a>
  <div class="head"><div><h1>${bidi(t.name)}</h1><p>${t.points ? `${t.points} נקודות ב-${t.seen} מתוך ${D.exams.length} מבחנים${D.exams.length < 10 ? ': ' + bidi(appear.map(e => e.name).join(', ')) : ''}.` : 'לא הופיע במבחני העבר.'}</p></div><div class="meter" style="width:14rem"><span class="bar"><i style="width:${pct(mastery(t))}%"></i></span><b class="num">${pct(mastery(t))}%</b></div></div>
  <nav class="tabs" aria-label="חלקי הנושא">${[['learn', 'לימוד', p.lesson], ['quiz', 'בוחן', p.quiz], ['code', M.tab, p.code]].map(([k, n, v]) => `<a href="#/topic/${t.id}/${k}" ${k === tab ? 'aria-current="page"><i></i' : ''}>${n} <span class="num small">${pct(v)}%</span></a>`).join('')}</nav><div id="tab"></div>`;
  const box = $('#tab');
  if (tab === 'quiz') { if (!quiz || quiz.key !== t.id) quiz = startQuiz(t.id, t.quiz.map(q => q.id)); drawQuiz(box); }
  else if (tab === 'code' && M.math) box.innerHTML = t.code.map(mathEx).join('') + mathBook(t);
  else if (tab === 'code') box.innerHTML = t.code.map((c, i) => exercise(c, i)).join('') + `<p class="dim small">הקוד רץ בדפדפן שלך. בהרצה הראשונה צריך אינטרנט, והטעינה אורכת כמה שניות.</p>`;
  else track(t.id), box.innerHTML = `<article class="prose">${md(t.lesson)}</article><div class="row" style="margin-top:2.5rem"><button class="btn ${S.lesson[t.id] ? 'alt' : ''}" data-lesson="${t.id}">${S.lesson[t.id] ? ico('ok') + 'סומן כנלמד' : 'סימון כנלמד ומעבר לבוחן'}</button>${S.lesson[t.id] ? `<a class="btn" href="#/topic/${t.id}/quiz">לבוחן</a>` : ''}</div>`;
}

/* ---------- בוחן ---------- */
const shuffle = a => { a = [...a]; for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; } return a; };
const startQuiz = (key, ids) => ({ key, i: 0, ans: [], items: shuffle(ids).map(id => ({ id, opts: shuffle([QS[id].right, ...QS[id].wrong]) })) });
function reviewIds(n = 12) {
  // קודם טעויות, אחר כך שאלות שמחכות לחזרה, ואז חדשות לפי משקל הנושא במבחן
  const now = today();
  const score = q => { const r = S.q[q.id], w = T[q.topic].weight; return Math.random() * .4 + w * 4 + (!r ? 1 : r.s === 0 ? 3 : r.s === 1 && r.d !== now ? 2 : 0); };
  const picked = [], per = {};
  for (const [q] of Object.values(QS).map(q => [q, score(q)]).sort((a, b) => b[1] - a[1])) {
    if ((per[q.topic] || 0) >= 2) continue;
    per[q.topic] = (per[q.topic] || 0) + 1; picked.push(q.id);
    if (picked.length === n) break;
  }
  return picked;
}
function reviewPage() {
  if (!quiz || quiz.key !== 'review') quiz = startQuiz('review', reviewIds());
  main.innerHTML = `<div class="head"><div><h1>בוחן מעורב</h1><p>12 שאלות מכל הנושאים. קודם שאלות שטעית בהן, אחר כך כאלה שהגיע זמן לחזור עליהן.</p></div></div><div id="tab"></div>`;
  drawQuiz($('#tab'));
}
const optHtml = (o, mono) => mono ? `<code style="background:none;padding:0">${esc(o)}</code>` : M.math && o.includes('$') ? inline(o) : HEB.test(o) ? bidi(o) : `<bdi dir="ltr">${esc(o)}</bdi>`;
function drawQuiz(box) {
  const z = quiz;
  if (z.i >= z.items.length) {
    const good = z.ans.filter(a => a.ok).length, bad = z.ans.filter(a => !a.ok), topics = [...new Set(bad.map(a => QS[a.id].topic))];
    box.innerHTML = `<div class="quiz"><h2>${good} נכונות מתוך ${z.items.length}</h2>${bad.length ? `<p class="dim">השאלות שטעית בהן יחזרו בבוחן המעורב הבא.</p>${bad.map(a => { const q = QS[a.id]; return `<div style="margin-top:1.75rem"><h3>${inline(q.q)}</h3>${q.code ? pre(q.code) : ''}<p>התשובה: <strong>${optHtml(q.right, q.mono)}</strong></p><p class="dim">${inline(q.why)}</p></div>`; }).join('')}` : '<p class="dim">בלי טעויות. כדאי לחזור על השאלות ביום אחר כדי לזכור אותן.</p>'}
    <div class="row" style="margin-top:2rem"><button class="btn" data-act="again">בוחן נוסף</button>${z.key !== 'review' ? `<a class="btn alt" href="#/topic/${z.key}/code">${M.math ? 'לתרגילים' : 'לתרגילי הקוד'}</a>` : topics.length ? `<a class="btn alt" href="#/topic/${topics[0]}">חזרה על ${bidi(M.short[topics[0]])}</a>` : '<a class="btn alt" href="#/">לעמוד הראשי</a>'}</div></div>`;
    return;
  }
  const it = z.items[z.i], q = QS[it.id], a = z.ans[z.i];
  box.innerHTML = `<div class="quiz ${a ? 'done' : 'fresh'}"><div class="steps" aria-hidden="true">${z.items.map((_, i) => `<i class="${z.ans[i] ? (z.ans[i].ok ? 'ok' : 'no') : i === z.i ? 'cur' : ''}"></i>`).join('')}</div>
  <p class="dim small" style="margin-top:.75rem">שאלה ${z.i + 1} מתוך ${z.items.length}${z.key === 'review' ? `, ${bidi(T[q.topic].name)}` : ''}</p>
  <h2>${inline(q.q)}</h2>${q.code ? pre(q.code) : ''}
  <div class="opts">${it.opts.map((o, i) => { const c = !a ? '' : o === q.right ? 'ok' : i === a.pick ? 'no' : ''; return `<button class="opt ${c}" data-opt="${i}" ${a ? 'disabled' : ''}><kbd>${i + 1}</kbd><span class="t">${optHtml(o, q.mono)}</span>${c ? ico(c) : ''}</button>`; }).join('')}</div>
  <div aria-live="polite">${a ? `<div class="fb ${a.ok ? 'ok' : 'no'}"><strong>${a.ok ? 'נכון' : 'לא נכון'}</strong>${inline(q.why)}</div>` : ''}</div>
  ${a ? `<button class="btn" data-act="next">${z.i + 1 < z.items.length ? 'לשאלה הבאה' : 'לסיכום'}</button>` : ''}</div>`;
}
function answer(i) {
  const it = quiz.items[quiz.i], q = QS[it.id];
  if (quiz.ans[quiz.i]) return;
  const ok = it.opts[i] === q.right, r = S.q[q.id], now = today();
  quiz.ans[quiz.i] = { id: q.id, pick: i, ok };
  S.q[q.id] = ok ? { s: !r || !r.s ? 1 : r.d === now ? r.s : 2, d: !r || !r.s || r.d !== now ? now : r.d } : { s: 0, d: now };
  if (quiz.ans.length === quiz.items.length) grade(quiz);
  save(); refreshHead(); drawQuiz($('#tab'));
  $('[data-act=next]').focus();
}

/* ---------- קוד ---------- */
const LEVEL = ['', 'בסיס', 'רמת מבחן', 'סעיף קשה'];
function exercise(c, i) {
  const r = S.code[c.id] || {};
  return `<details class="ex" data-ex="${c.id}" ${i === 0 ? 'open' : ''}><summary>${ico('left', 'ch')}${bidi(c.title)}<span class="tag">${LEVEL[c.level]}</span>${r.pass ? `<span class="tag good end">${r.pass === 'help' ? 'נפתר אחרי הצצה' : 'נפתר'}</span>` : ''}</summary>
  <div class="prose">${md(c.desc)}</div>
  <label class="sr" for="ed-${c.id}">הקוד שלך</label><textarea class="editor" id="ed-${c.id}" data-ed="${c.id}" spellcheck="false" autocapitalize="off" autocomplete="off" rows="${Math.min(26, Math.max(10, (r.draft || c.starter).split('\n').length + 5))}">${esc(r.draft || c.starter)}</textarea>
  <div class="row"><button class="btn" data-run="${c.id}">הרצת הבדיקות</button><button class="btn alt" data-sol="${c.id}">הצגת פתרון</button><button class="btn alt" data-reset="${c.id}">איפוס הקוד</button></div>
  <div class="res" aria-live="polite"></div><div class="sol"></div></details>`;
}
/* Pyodide בתוך Worker, כדי שלולאה אינסופית לא תתקע את הדף */
let py = null;
function pyWorker() {
  if (py) return py;
  const src = `importScripts(${JSON.stringify(PYODIDE + 'pyodide.js')});
  const H = ${JSON.stringify(D.harness)};
  let ready = loadPyodide({ indexURL: ${JSON.stringify(PYODIDE)}, stdout: () => {} }).then(p => { p.runPython('import sys; sys.setrecursionlimit(900)\\n' + H + '\\n' + ${JSON.stringify(`
import traceback as _tb
def _check(user, solution, cases):
    out = []
    for run, exp in cases:
        try:
            if exp is None:
                exp = repr(_run_case(solution, run))
            got = _run_case(user, run)
            out.append([bool(_same(got, exp)), repr(got)[:400], exp, ''])
        except BaseException as e:
            line = [f.lineno for f in _tb.extract_tb(e.__traceback__) if f.filename == 'your_code.py']
            ln = line[-1] if line else getattr(e, 'lineno', None)
            out.append([False, '', exp or '', type(e).__name__ + ': ' + str(e)[:300] + (f' (line {ln})' if ln else '')])
    return out
`)}); return p; });
  ready.then(() => postMessage({ ready: 1 }), e => postMessage({ fail: String(e) }));
  onmessage = async e => { const p = await ready, m = e.data; try { if (m.numpy) await p.loadPackage('numpy'); postMessage({ start: m.n }); const f = p.globals.get('_check'); const c = p.toPy(m.cases.map(x => [x.run, x.exp === null ? undefined : x.exp])); const r = f(m.user, m.solution, c); postMessage({ n: m.n, out: r.toJs() }); } catch (x) { postMessage({ n: m.n, err: String(x) }); } };`;
  const w = new Worker(URL.createObjectURL(new Blob([src], { type: 'text/javascript' })));
  py = { w, wait: {}, n: 0 };
  const dead = msg => { Object.values(py.wait).forEach(f => f({ err: msg })); w.terminate(); py = null; };
  w.onerror = () => dead('load');
  w.onmessage = ({ data }) => {
    if (data.fail) return dead('load');
    if (data.start !== undefined) { const n = data.start; py.wait[n].t = setTimeout(() => dead('timeout'), 8000); return; }
    if (data.n !== undefined) { const f = py.wait[data.n]; clearTimeout(f.t); delete py.wait[data.n]; f(data); }
  };
  return py;
}
const runPy = (c, user) => new Promise(res => { let p; try { p = pyWorker(); } catch (e) { return res({ err: 'load' }); } const n = ++p.n; p.wait[n] = res; p.w.postMessage({ n, user, solution: c.solution, cases: c.tests, numpy: c.numpy }); });
async function runEx(id) {
  const c = CS[id], el = $(`[data-ex="${id}"]`), box = $('.res', el), btn = $('[data-run]', el), code = $('.editor', el).value;
  btn.disabled = true; btn.textContent = 'מריץ…'; box.innerHTML = py ? '' : '<p class="dim">טוען את פייתון לדפדפן. בפעם הראשונה זה לוקח כמה שניות.</p>';
  const r = await runPy(c, code);
  btn.disabled = false; btn.textContent = 'הרצת הבדיקות';
  if (r.err) {
    box.innerHTML = r.err === 'timeout' ? '<div class="fb no"><strong>ההרצה נעצרה אחרי 8 שניות</strong>כנראה לולאה אינסופית, רקורסיה בלי תנאי עצירה או פתרון אקספוננציאלי על קלט גדול.</div>'
      : r.err === 'load' ? `<div class="fb no"><strong>לא הצלחתי לטעון את פייתון</strong>בדקו את החיבור לאינטרנט ונסו שוב. אפשר גם להריץ ב-IDE ולסמן כאן ידנית.<div class="row" style="margin-top:.75rem"><button class="btn alt" data-manual="${id}">בדקתי ב-IDE והקוד עובד</button></div></div>`
      : `<div class="fb no"><strong>שגיאה בהרצה</strong><pre>${esc(r.err)}</pre></div>`;
    return;
  }
  const good = r.out.filter(x => x[0]).length, all = good === r.out.length;
  if (all) passEx(id);
  box.innerHTML = `<div class="fb ${all ? 'ok' : 'no'}"><strong>${good} מתוך ${r.out.length} בדיקות עברו</strong>${all ? 'עכשיו השוו לפתרון: האם שלכם קצר וברור יותר?' : ''}</div><ul>${r.out.map((x, i) => `<li class="${x[0] ? 'ok' : 'no'}">${ico(x[0] ? 'ok' : 'no')}<div>${pre(c.tests[i].run)}${x[0] ? '' : `<p class="small">${x[3] ? `שגיאה: <code>${esc(x[3])}</code>` : `התקבל: <code>${esc(x[1])}</code>`}</p><p class="small">מצופה: <code>${esc(x[2])}</code></p>`}</div></li>`).join('')}</ul>`;
}
function passEx(id) {
  const r = S.code[id] = S.code[id] || {}, now = today();
  // הצצה בפתרון באותו יום משנה רק את התגית, לא את האחוזים
  if (r.pass !== 'solo') r.pass = r.seen === now ? 'help' : 'solo';
  save(); refreshHead();
}
// מעדכן אחוזים ותגיות בלי לאבד את הקוד הפתוח
function refreshHead() {
  const m = location.hash.match(/^#\/topic\/(\w+)/); if (!m) return;
  const t = T[m[1]], p = parts(t), v = [p.lesson, p.quiz, p.code];
  document.querySelectorAll('.tabs .num').forEach((e, i) => e.textContent = pct(v[i]) + '%');
  $('.head .bar i').style.width = pct(mastery(t)) + '%'; $('.head .meter b').textContent = pct(mastery(t)) + '%';
  t.code.forEach(c => { const r = S.code[c.id], s = $(`[data-ex="${c.id}"] summary`); if (!s || !r || !r.pass) return; const g = $('.good', s); if (g) g.remove(); s.insertAdjacentHTML('beforeend', `<span class="tag good end">${r.pass === 'help' ? (M.math ? 'נפתר בעזרת הפתרון' : 'נפתר אחרי הצצה') : 'נפתר'}</span>`); });
}

/* ---------- ציר זמן ---------- */
function planPage() {
  const now = today(), all = D.plan.flatMap(d => d.tasks), done = all.filter(k => S.tasks[k.id]).length;
  const due = D.plan.filter(d => d.date <= now).flatMap(d => d.tasks), dueDone = due.filter(k => S.tasks[k.id]).length;
  const dates = []; for (let d = parse(D.phases[0].start); iso(d) <= M.exam.slice(0, 10); d.setDate(d.getDate() + 1)) dates.push(iso(d));
  const P = Object.fromEntries(D.plan.map(d => [d.date, d.tasks]));
  main.innerHTML = `<div class="head"><div><h1>ציר הזמן עד המבחן</h1><p>${bidi(M.plan)}</p></div><div><b class="num">${dueDone} מתוך ${due.length}</b> <span class="dim">משימות עד היום</span><br><span class="dim small num">${done} מתוך ${all.length} בכל התוכנית</span></div></div>
  <div class="strip">${dates.map(d => { const ks = P[d], ex = D.events.find(e => e.date === d && /exam|main|quiz/.test(e.kind)), full = ks && ks.every(k => S.tasks[k.id]); return `<a href="#d-${d}" data-jump="${d}" class="${ex ? 'evd' : d === now ? 'tod' : full ? 'full' : ''}" aria-label="${short(d)}${ex ? ', ' + esc(ex.name) : ''}" data-tip="<b>יום ${weekday(d)} ${short(d)}</b>${ex ? bidi(ex.name).replace(/"/g, '&quot;') + '<br>' : ''}${ks ? mins(ks.reduce((s, k) => s + k.min, 0)) + ' לימוד' : esc(M.none)}"><span class="num">${parse(d).getDate()}</span></a>`; }).join('')}</div>
  <div class="legend"><span><i style="background:var(--now)"></i>היום</span><span><i style="background:var(--ink)"></i>בוחן או מבחן</span><span><i style="background:var(--fill)"></i>יום שהושלם</span></div>
  ${D.phases.map(ph => `<section class="phase"><h2>${bidi(ph.name)} <span class="dim small num" style="font-weight:400"><bdi>${short(ph.start)}</bdi> עד <bdi>${short(ph.end)}</bdi></span></h2><p>${bidi(ph.why)}</p>
  ${dates.filter(d => d >= ph.start && d <= ph.end && (P[d] || D.events.some(e => e.date === d))).map(d => { const ks = P[d] || [], ev = D.events.filter(e => e.date === d), late = d < now && ks.some(k => !S.tasks[k.id]);
    return `<div class="day ${d === now ? 'today' : d < now ? 'past' : ''} ${late ? 'late' : ''}" id="d-${d}"><div class="date"><span class="num">${short(d)}</span> <small>${weekday(d)}</small>${d === now ? ' <span class="tag now">היום</span>' : ''}</div><div>${ev.map(e => `<div class="evline ${e.kind}">${ico('cal')}<span>${bidi(e.name)}${e.time ? `, <span class="num">${e.time}</span>` : ''}</span></div>`).join('')}${ks.length ? `<ul class="list">${ks.map(k => taskRow(k)).join('')}</ul>` : ''}</div><div class="tot">${ks.length > 1 ? mins(ks.reduce((s, k) => s + k.min, 0)) : ''}</div></div>`; }).join('')}</section>`).join('')}
  <p class="note" style="margin-top:3rem">${bidi(M.planEnd)}</p>`;
}

/* ---------- מבחנים ---------- */
let onlyReal = false;
function examsPage() {
  const ex = D.exams.filter(e => !onlyReal || !(CID === 'python' ? e.id.startsWith('s') : e.old)), tot = ex.reduce((s, e) => s + e.total, 0);
  const st = D.topics.map(t => ({ t, pts: ex.reduce((s, e) => s + (e.by[t.id] || 0), 0), n: ex.filter(e => e.by[t.id]).length })).sort((a, b) => b.pts - a.pts), mx = st[0].pts;
  const heat = v => !v ? '' : v < 10 ? 'h1' : v < 20 ? 'h2' : v < 30 ? 'h3' : 'h4';
  main.innerHTML = `<div class="head"><div><h1>מה שואלים במבחנים</h1><p>${bidi(M.years.replace('{n}', ex.length))}</p></div>
  <div class="seg" role="group" aria-label="אילו מבחנים">${[[false, M.filter[0]], [true, M.filter[1]]].map(([k, n]) => `<button data-real="${k}" aria-pressed="${k === onlyReal}">${n}</button>`).join('')}</div></div>
  <h2 class="sec-h">חלק הנקודות לכל נושא</h2>
  <div class="chart">${st.map(({ t, pts, n }) => `<div class="r" data-tip="<b>${esc(t.name)}</b>${pts} נקודות מתוך ${tot}, ב-${n} מתוך ${ex.length} מבחנים"><a href="#/topic/${t.id}">${M.short[t.id]}</a><div class="track"><div class="b" style="width:${pts / mx * 100}%"></div></div><span class="small num">${(pts / tot * 100).toFixed(1)}% <span class="dim">${n === 1 ? 'במבחן אחד' : `ב-${n} מבחנים`}</span></span></div>`).join('')}</div>
  <section><h2>מתי כל נושא הופיע</h2><div class="scroll" tabindex="0" role="region" aria-label="טבלת נקודות לפי נושא ומבחן"><table><thead><tr><th>נושא</th>${ex.map(e => `<th>${bidi(e.name.replace('מבחן לדוגמה', 'דוגמה').replace('מועד ', ''))}</th>`).join('')}</tr></thead><tbody>${st.map(({ t }) => `<tr><th>${M.short[t.id]}</th>${ex.map(e => { const v = e.by[t.id] || 0; return `<td class="${heat(v)}">${v || '<span class="sr">0</span>'}</td>`; }).join('')}</tr>`).join('')}</tbody></table></div><p class="legend"><span>המספר הוא נקודות. כל סעיף שויך לנושא העיקרי שלו, ולכן סעיף שמשלב כמה נושאים נספר פעם אחת.${M.note ? ' ' + bidi(M.note) : ''}</span></p></section>
  <section><h2>האופי של המבחן</h2><ul class="facts">${M.facts.map(f => `<li>${bidi(f)}</li>`).join('')}</ul></section>
  <section><h2>סימולציות</h2><ul class="list exams">${D.exams.map(e => { const s = S.sims[e.id], sc = s && s.scores && Object.keys(s.scores).length ? sum(s.scores) : null; return `<li><a class="x" href="#/exams/${e.id}"><b>${bidi(e.name)}</b><span class="pt dim small">${e.parts.length} סעיפים, ${e.total} נקודות</span>${sc !== null ? `<span class="tag ${sc >= 90 ? 'good' : ''}">הציון שלי: ${sc}</span>` : '<span class="dim small">עוד לא נפתר</span>'}${ico('left')}</a></li>`; }).join('')}</ul></section>`;
}
const sum = o => Math.round(Object.values(o).reduce((a, b) => a + b, 0) * 10) / 10;
function examPage(e) {
  const s = S.sims[e.id] || {}, scores = s.scores || {};
  main.innerHTML = `<a class="crumb" href="#/exams">${ico('right')}כל המבחנים</a><div class="head"><div><h1>${bidi(e.name)}</h1><p>${bidi(M.open)}</p></div>${e.file ? `<div class="row"><a class="btn alt" href="${e.file}" target="_blank" rel="noopener">פתיחת המבחן בדרייב</a>${e.sol ? `<a class="btn alt" href="${e.sol}" target="_blank" rel="noopener">פתרון</a>` : ''}</div>` : ''}</div>
  ${e.scan ? '<p class="note" style="margin-bottom:1.5rem">זו סריקה של מחברת שכבר נפתרה. כסו את התשובות או קראו רק את השאלות.</p>' : ''}${e.file ? '<p class="dim small" style="margin-bottom:1.5rem">הקישורים נפתחים עם חשבון האוניברסיטה.</p>' : ''}
  <div class="row"><span class="clock" id="clock" role="timer">3:00:00</span><button class="btn" data-clock="${e.id}">${s.start ? 'עצירת השעון' : 'התחלת 3 שעות'}</button></div>
  <section class="score"><h2>הניקוד שלי: <span class="num" id="sum">${sum(scores)}</span> מתוך ${e.total}</h2><div class="scroll"><table><thead><tr><th>סעיף</th><th style="text-align:start">מה נשאל</th><th style="text-align:start">נושא</th><th style="text-align:start">ניקוד</th></tr></thead><tbody>${e.parts.map(p => `<tr><th><bdi>${p.n}</bdi></th><td>${p.url ? `<a href="${p.url}" target="_blank" rel="noopener">${bidi(p.desc)}</a>` : bidi(p.desc)}</td><td><a href="#/topic/${p.topic}">${M.short[p.topic]}</a></td><td><input type="number" min="0" max="${p.pts}" step="0.5" value="${scores[p.n] ?? ''}" data-score="${e.id}|${p.n}|${p.pts}" aria-label="ניקוד בסעיף ${p.n}"> <span class="dim num">מתוך ${p.pts}</span></td></tr>`).join('')}</tbody></table></div><div id="weak"></div></section>`;
  weak(e); tick(e.id); timer = setInterval(() => tick(e.id), 1000);
}
function weak(e) {
  const sc = (S.sims[e.id] || {}).scores || {}, by = {};
  e.parts.forEach(p => { if (sc[p.n] !== undefined) by[p.topic] = (by[p.topic] || 0) + p.pts - sc[p.n]; });
  const l = Object.entries(by).filter(x => x[1] > 0).sort((a, b) => b[1] - a[1]).slice(0, 3);
  $('#weak').innerHTML = l.length ? `<p style="margin-top:1.25rem">הכי הרבה נקודות ירדו ב: ${l.map(([k, v]) => `<a href="#/topic/${k}">${M.short[k]}</a> (${v})`).join(', ')}.</p>` : '';
}
function tick(id) {
  const s = S.sims[id] || {}, el = $('#clock'); if (!el) return;
  const left = s.start ? Math.max(0, 10800 - Math.floor((Date.now() - s.start) / 1000)) : 10800;
  el.textContent = `${Math.floor(left / 3600)}:${String(Math.floor(left / 60) % 60).padStart(2, '0')}:${String(left % 60).padStart(2, '0')}`;
}

/* ---------- אירועים ---------- */
document.addEventListener('click', ev => {
  const b = ev.target.closest('button, a[data-jump]'); if (!b) return;
  const d = b.dataset;
  if (d.jump) { ev.preventDefault(); const e = document.getElementById('d-' + d.jump); if (e) e.scrollIntoView({ block: 'center', behavior: matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth' }); return; }
  if (d.toc) { const e = document.getElementById(d.toc); e.scrollIntoView({ behavior: calm() ? 'auto' : 'smooth' }); e.tabIndex = -1; e.focus({ preventScroll: true }); return; }
  if (d.opt !== undefined) answer(+d.opt);
  else if (d.sort) { sortBy = d.sort; render(); }
  else if (d.real) { onlyReal = d.real === 'true'; render(); }
  else if (d.lesson) { if (S.lesson[d.lesson]) { delete S.lesson[d.lesson]; save(); render(); } else { S.lesson[d.lesson] = today(); save(); location.hash = `#/topic/${d.lesson}/quiz`; } }
  else if (d.run) runEx(d.run);
  else if (d.manual) { passEx(d.manual); $(`[data-ex="${d.manual}"] .res`).innerHTML = '<div class="fb ok"><strong>סומן כנפתר</strong></div>'; }
  else if (d.sol) {
    const box = $(`[data-ex="${d.sol}"] .sol`);
    if (box.innerHTML) { box.innerHTML = ''; b.textContent = 'הצגת פתרון'; }
    else { const r = S.code[d.sol] = S.code[d.sol] || {}; r.seen = today(); save(); box.innerHTML = pre(CS[d.sol].solution); b.textContent = 'הסתרת הפתרון'; }
  }
  else if (d.reset) { if (confirm('למחוק את הקוד שכתבת ולחזור להתחלה?')) { const r = S.code[d.reset]; if (r) delete r.draft; save(); $(`#ed-${d.reset}`).value = CS[d.reset].starter; } }
  else if (d.clock) { const s = S.sims[d.clock] = S.sims[d.clock] || {}; if (s.start) delete s.start; else s.start = Date.now(); save(); b.textContent = s.start ? 'עצירת השעון' : 'התחלת 3 שעות'; tick(d.clock); }
  else if (d.act === 'next') { quiz.i++; drawQuiz($('#tab')); const h = $('#tab h2'); h.tabIndex = -1; h.focus({ preventScroll: true }); if (quiz.key !== 'review') refreshHead(); if ($('#tab').getBoundingClientRect().top < 0) scrollTo(0, 0); }
  else if (d.act === 'again') { const k = quiz.key; quiz = startQuiz(k, k === 'review' ? reviewIds() : T[k].quiz.map(q => q.id)); drawQuiz($('#tab')); scrollTo(0, 0); }
  else if (d.act === 'theme') { S.theme = document.documentElement.dataset.theme === 'dark' ? 'light' : 'dark'; document.documentElement.dataset.theme = S.theme; save(); }
  else if (d.act === 'export') { const a = document.createElement('a'); a.href = URL.createObjectURL(new Blob([JSON.stringify(S)], { type: 'application/json' })); a.download = `exam-progress-${today()}.json`; a.click(); }
  else if (d.act === 'import') {
    const f = document.createElement('input'); f.type = 'file'; f.accept = '.json';
    f.onchange = async () => { try { const x = JSON.parse(await f.files[0].text()); if (!x || typeof x.q !== 'object' || typeof x.code !== 'object') throw 0; if (confirm('הגיבוי יחליף את ההתקדמות הנוכחית. להמשיך?')) { S = Object.assign(blank(), x); save(); render(true); } } catch (e) { alert('הקובץ אינו גיבוי תקין של הממשק. בחרו קובץ exam-progress או python-progress.'); } };
    f.click();
  }
});
document.addEventListener('change', ev => {
  const k = ev.target.dataset.task;
  if (k) { if (ev.target.checked) S.tasks[k] = today(); else delete S.tasks[k]; save(); const y = scrollY; render(); scrollTo(0, y); const e = document.getElementById('k-' + k); if (e) { e.focus({ preventScroll: true }); if (e.checked) e.closest('.task').classList.add('just'); } }
});
document.addEventListener('input', ev => {
  const d = ev.target.dataset;
  if (d.ed) { (S.code[d.ed] = S.code[d.ed] || {}).draft = ev.target.value; save(); }
  if (d.score) {
    const [e, n, max] = d.score.split('|'), s = S.sims[e] = S.sims[e] || {}; s.scores = s.scores || {};
    if (ev.target.value === '') delete s.scores[n]; else { const v = Math.min(+max, Math.max(0, +ev.target.value || 0)); if (v !== +ev.target.value) ev.target.value = v; s.scores[n] = v; }
    save(); $('#sum').textContent = sum(s.scores); weak(D.exams.find(x => x.id === e));
  }
});
document.addEventListener('keydown', ev => {
  const t = ev.target;
  if (t.dataset && t.dataset.ed) {
    const v = t.value, a = t.selectionStart, b = t.selectionEnd, ls = v.lastIndexOf('\n', a - 1) + 1;
    if (ev.key === 'Escape') t.blur();
    else if (ev.key === 'Tab') {
      ev.preventDefault();
      const block = v.slice(ls, b), out = ev.shiftKey ? block.replace(/^ {1,4}/gm, '') : a === b ? null : block.replace(/^/gm, '    ');
      if (out === null) t.setRangeText('    ', a, b, 'end'); else { t.setRangeText(out, ls, b, a === b ? 'end' : 'select'); }
      t.dispatchEvent(new Event('input', { bubbles: true }));
    } else if (ev.key === 'Enter' && (ev.ctrlKey || ev.metaKey)) { ev.preventDefault(); runEx(t.dataset.ed); }
    else if (ev.key === 'Enter') { ev.preventDefault(); const line = v.slice(ls, a); t.setRangeText('\n' + line.match(/^ */)[0] + (/:\s*$/.test(line) ? '    ' : ''), a, b, 'end'); t.dispatchEvent(new Event('input', { bubbles: true })); }
  } else if (/^[1-4]$/.test(ev.key) && !/INPUT|TEXTAREA/.test(t.tagName) && !ev.ctrlKey && !ev.altKey && !ev.metaKey) { const o = $(`[data-opt="${ev.key - 1}"]`); if (o && !o.disabled) o.click(); }
});
const tip = $('#tip');
function showTip(el, x, y) { tip.innerHTML = el.dataset.tip; tip.hidden = false; const r = tip.getBoundingClientRect(); tip.style.left = Math.max(8, Math.min(innerWidth - r.width - 8, x - r.width / 2)) + 'px'; tip.style.top = (y - r.height - 14 < 8 ? y + 20 : y - r.height - 14) + 'px'; }
document.addEventListener('pointermove', e => { const el = e.pointerType === 'mouse' && e.target.closest && e.target.closest('[data-tip]'); if (el) showTip(el, e.clientX, e.clientY); else tip.hidden = true; });
document.addEventListener('focusin', e => { const el = e.target.closest('[data-tip]'); if (el && e.target.matches(':focus-visible')) { const r = el.getBoundingClientRect(); showTip(el, r.left + r.width / 2, r.top); } else tip.hidden = true; });
addEventListener('scroll', () => tip.hidden = true, { passive: true });
addEventListener('hashchange', () => { if (/^#d-/.test(location.hash)) return; tip.hidden = true; if (quiz && quiz.i >= quiz.items.length) quiz = null; go(() => render(true)); });
if (!S.theme) document.documentElement.dataset.theme = matchMedia('(prefers-color-scheme: dark)').matches ? 'dark' : 'light';
