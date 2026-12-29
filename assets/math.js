'use strict';
/* נוסחאות, גרפים ותרגילים לקורסים מתמטיים (meta.math). KaTeX נטען מהרשת רק כשצריך אותו. */
const KATEX = 'https://cdn.jsdelivr.net/npm/katex@0.16.11/dist/katex.min';
let mathLoad = null, mathFail = false;
function loadMath() {
  if (window.katex) return Promise.resolve();
  return mathLoad = mathLoad || Promise.all([['link', { rel: 'stylesheet', href: KATEX + '.css', integrity: 'sha384-nB0miv6/jRmo5UMMR1wu3Gz6NLsoTkbqJghGIsx//Rlm+ZU03BU6SQNC66uf4l5+' }], ['script', { src: KATEX + '.js', integrity: 'sha384-7zkQWkzuo3B5mTepMUcHkMB5jZaolc2xDwL6VFqjFALcbeS9Ggm/Yr2r3Dy4lfFg' }]].map(([tag, a]) => new Promise((yes, no) => {
    const e = Object.assign(document.createElement(tag), a, { crossOrigin: 'anonymous', onload: yes, onerror: () => { e.remove(); no(Error('katex')); } });
    document.head.append(e);
  }))).then(() => { mathFail = false; }, () => { mathFail = true; mathLoad = null; });
}
function tex(s, display) {
  if (!window.katex) return `<code dir="ltr">${esc(s)}</code>`;
  try { return katex.renderToString(s, { displayMode: !!display, throwOnError: true, strict: 'ignore' }); }
  catch (e) { console.error('TeX', s, e.message); return `<code dir="ltr">${esc(s)}</code>`; }
}
/* טקסט עם $נוסחאות$. אות יחס שלפני הנוסחה וסימן פיסוק שאחריה נשארים צמודים אליה */
const mathText = s => s.split(/((?:[^\s$]{0,4}[-(\u200f"])?\$[^$]+\$[.,:;)!?"]*)/).map((p, i) => {
  if (i % 2 === 0) return bidi(p);
  const [, a, t, z] = p.match(/^([^$]*)\$([^$]+)\$(.*)$/), h = `${esc(a)}<bdi dir="ltr">${tex(t)}</bdi>${esc(z)}`;
  return (a || z) && t.replace(/\\[a-zA-Z]+/g, 'x').replace(/[{}^_ ]/g, '').length < 18 ? `<span class="nb">${h}</span>` : h;
}).join('');

/* ---------- ביטויים מספריים: תשובות של לומדים וציור גרפים ----------
   מפרש קטן במקום eval: + - * / ^, כפל בלי סימן, סוגריים ופונקציות מוכרות */
const FN = { sin: Math.sin, cos: Math.cos, tan: Math.tan, arctan: Math.atan, arcsin: Math.asin, sqrt: Math.sqrt, ln: Math.log, log: Math.log, exp: Math.exp, abs: Math.abs };
function compile(src) {
  const s = src.toLowerCase().replace(/[\u200e\u200f$\\{}]/g, '').replace(/[−–]/g, '-').replace(/[·×]/g, '*').replace(/π/g, 'pi').replace(/√/g, 'sqrt').replace(/(\d),(\d)/g, '$1.$2');
  const tk = s.match(/\d+(?:\.\d+)?|\.\d+|arctan|arcsin|sqrt|sin|cos|tan|exp|abs|log|ln|pi|e|x|[-+*/^()]|\S/g) || [];
  let i = 0;
  const bad = () => { throw Error('syntax'); }, starts = t => t !== undefined && (/^[\d.(]/.test(t) || t in FN || /^(pi|e|x)$/.test(t));
  const sum = () => { let a = prod(); while (tk[i] === '+' || tk[i] === '-') { const o = tk[i++], l = a, r = prod(); a = o === '+' ? x => l(x) + r(x) : x => l(x) - r(x); } return a; };
  const prod = () => { let a = neg(); for (;;) { const l = a; if (tk[i] === '*' || tk[i] === '/') { const o = tk[i++], r = neg(); a = o === '*' ? x => l(x) * r(x) : x => l(x) / r(x); } else if (starts(tk[i])) { const r = pow(); a = x => l(x) * r(x); } else return a; } };
  const neg = () => { if (tk[i] === '-') { i++; const r = neg(); return x => -r(x); } if (tk[i] === '+') { i++; return neg(); } return pow(); };
  const pow = () => { const b = atom(); if (tk[i] !== '^') return b; i++; const p = neg(); return x => b(x) ** p(x); };
  const atom = () => {
    const t = tk[i++];
    if (t === undefined) bad();
    if (/^[\d.]/.test(t)) { const v = Number(t); return () => v; }
    if (t === 'pi') return () => Math.PI; if (t === 'e') return () => Math.E; if (t === 'x') return x => x;
    if (t in FN) { const f = FN[t], a = atom(); return x => f(a(x)); }
    if (t === '(') { const a = sum(); if (tk[i++] !== ')') bad(); return a; }
    bad();
  };
  const f = sum(); if (i < tk.length) bad(); return f;
}

/* ---------- גרף: בלוק plot בשיעור ---------- */
function plot(src) {
  const W = 480, H = 280, L = src.split('\n').map(l => { const [, k, v] = l.match(/^(\S+) (.*)$/) || []; return [k, v]; }), get = k => L.filter(l => l[0] === k).map(l => l[1]);
  const [x0, x1] = get('x')[0].split(' ').map(Number), [y0, y1] = get('y')[0].split(' ').map(Number);
  const X = x => (x - x0) / (x1 - x0) * W, Y = y => H - (y - y0) / (y1 - y0) * H, r1 = n => Math.round(n * 10) / 10;
  const step = d => { const p = 10 ** Math.floor(Math.log10(d / 5)); return [1, 2, 5, 10].map(k => k * p).find(s => d / s <= 8); };
  const ticks = (a, b) => { const s = step(b - a), o = []; for (let v = Math.ceil(a / s) * s; v <= b + 1e-9; v += s) if (Math.abs(v) > 1e-9) o.push(+v.toFixed(6)); return o; };
  const ax = Math.min(H, Math.max(0, Y(0))), ay = Math.min(W, Math.max(0, X(0)));
  let s = ticks(x0, x1).filter(v => X(v) > 10 && X(v) < W - 10).map(v => `<path class="gr" d="M${r1(X(v))} 0V${H}"/><text x="${r1(X(v))}" y="${Math.min(H - 5, ax + 15)}" text-anchor="middle">${v < 0 ? '\u2212' + -v : v}</text>`).join('')
    + ticks(y0, y1).filter(v => Y(v) > 10 && Y(v) < H - 10).map(v => `<path class="gr" d="M0 ${r1(Y(v))}H${W}"/><text x="${ay < 30 ? ay + 5 : ay - 6}" y="${r1(Y(v)) + 4}" text-anchor="${ay < 30 ? 'start' : 'end'}">${v < 0 ? '\u2212' + -v : v}</text>`).join('')
    + `<path class="ax" d="M0 ${r1(ax)}H${W}M${r1(ay)} 0V${H}"/>`;
  const key = [];
  L.filter(l => l[0] === 'f' || l[0] === 'g').forEach(([k, v]) => {
    const [ex, at] = v.split(' @ '), f = compile(ex), [a, b] = at ? at.split(' ').map(Number) : [x0, x1], n = 900;
    if (!key.some(q => q[1] === ex)) key.push([k === 'f' ? 'f' : 'g' + key.filter(q => q[0] !== 'f').length, ex]);
    let d = '', on = false;
    for (let j = 0; j <= n; j++) { const x = a + (b - a) * j / n, y = f(x), v2 = isFinite(y) && y > y0 - (y1 - y0) && y < y1 + (y1 - y0); if (v2) d += `${on ? 'L' : 'M'}${r1(X(x))} ${r1(Y(y))}`; on = v2; }
    s += `<path class="cv ${key.find(q => q[1] === ex)[0]}" d="${d}"/>`;
  });
  for (const k of ['pt', 'open']) for (const p of get(k)) { const [x, y] = p.split(' ').map(Number); s += `<circle class="${k}" cx="${r1(X(x))}" cy="${r1(Y(y))}" r="5"/>`; }
  const sup = t => esc(t).replace(/\^\(([^)]*)\)|\^([\w.]+)/g, (_, a, b) => `<sup>${a || b}</sup>`), cap = get('cap')[0] || '';
  return `<figure class="plot"><svg viewBox="0 0 ${W} ${H}" role="img" aria-label="${esc('גרף של ' + key.map(q => q[1]).join(', '))}">${s}</svg>${key.length > 1 ? `<div class="key">${key.map(([k, t]) => `<span><i class="${k}"></i><bdi dir="ltr">y = ${sup(t)}</bdi></span>`).join('')}</div>` : ''}<figcaption>${mathText(cap)}</figcaption></figure>`;
}

/* ---------- תרגילים ---------- */
const mathTag = r => r.pass ? `<span class="tag good end">${r.pass === 'help' ? 'נפתר בעזרת הפתרון' : 'נפתר'}</span>` : '';
function mathEx(c, i) {
  const r = S.code[c.id] || {};
  return `<details class="ex" data-ex="${c.id}" ${i === 0 ? 'open' : ''}><summary>${ico('left', 'ch')}${bidi(c.title)}<span class="tag">${LEVEL[c.level]}</span>${mathTag(r)}</summary>
  <div class="prose">${md(c.desc)}</div>
  ${c.ans === null ? `<p class="dim small ex-note">שאלת הוכחה. ${c.rubric ? 'כתבו הוכחה מלאה על דף ובדקו אותה לפי המחוון. רק אחר כך פתחו את הפתרון.' : 'כתבו פתרון מלא על דף, ואז פתחו את הפתרון והשוו שלב אחרי שלב.'}</p>` : `<form class="ans" data-ans="${c.id}"><label for="an-${c.id}">התשובה שלך</label><input id="an-${c.id}" data-ed="${c.id}" dir="ltr" value="${esc(r.draft || '')}" autocomplete="off" autocapitalize="off" spellcheck="false" placeholder="4/3, e^2, sqrt(3), pi/4"><button class="btn">בדיקה</button></form>`}
  <div class="res" aria-live="polite"></div>
  <div class="row">${c.rubric ? `<button class="btn" data-rub="${c.id}" aria-expanded="false">בדיקה לפי מחוון</button>` : ''}<button class="btn alt" data-hint="${c.id}">רמז</button><button class="btn alt" data-step="${c.id}">הצגת הפתרון, שלב ראשון</button></div>
  <div class="hint"></div><div class="rub"></div><ol class="stepl prose" aria-live="polite"></ol><div class="rate"></div></details>`;
}
/* הפניה לתרגילים המתאימים בחוברת של הקורס במודל: מספרים וקישורים בלבד */
const mathBook = t => !M.book || !t.book ? '' : `<section class="book"><h2>עוד תרגול בחוברת של הקורס</h2>${!t.book.length ? '<p class="dim">בחוברת שבמודל עוד אין פרק על אינטגרלים. אפשר לתרגל בסעיפי האינטגרלים שבעמוד המבחנים.</p>' : `<p class="dim">אלה מספרי התרגילים בחוברת החכמה שמתאימים לנושא הזה. הקישורים נפתחים במודל, וצריך להיות מחוברים אליו.</p>
  <dl>${t.book.map(([k, ns]) => `<div><dt>${bidi(k)}</dt><dd>${ns.map(n => `<a class="num" href="${M.book}${n}" target="_blank" rel="noopener" aria-label="תרגיל ${n} בחוברת">${n}</a>`).join('')}</dd></div>`).join('')}</dl>`}</section>`;
/* מחוון לבדיקה עצמית: הלומד מסמן מה באמת כתוב אצלו, והאתר מחבר נקודות. אין כאן בדיקה של ההוכחה עצמה */
const rubOn = id => { const r = S.code[id]; return new Set(r && Array.isArray(r.rub) ? r.rub : []); };
function rubSum(id) {
  const on = rubOn(id), R = CS[id].rubric, n = R.reduce((s, x, i) => s + (on.has(i) ? x[0] : 0), 0);
  return `<b class="num">${n} מתוך 10</b><span>${n === 10 ? 'כל הסעיפים מסומנים. עכשיו השוו לפתרון המלא.' : on.size ? 'השלימו בהוכחה את הסעיפים שלא סימנתם, ואז סמנו אותם.' : 'קראו שוב את מה שכתבתם, וסמנו רק מה שבאמת מופיע שם.'}</span>`;
}
function drawRub(id) {
  const on = rubOn(id);
  return `<h3>מחוון לבדיקה עצמית</h3><div class="note small">זו בדיקה עצמית פשוטה שיכולה לעזור לכם, אבל היא לא תחליף לבדיקה אמיתית של הוכחה. האתר לא רואה את מה שכתבתם. חלוקת הנקודות היא הערכה שלנו, ובמבחן היא יכולה להיות אחרת.</div>
  <ul>${CS[id].rubric.map(([p, a, b], i) => `<li><label><input type="checkbox" data-rubi="${id}|${i}" ${on.has(i) ? 'checked' : ''}><span><span>${inline(a)}</span><small class="dim">${inline(b)}</small></span><span class="num small">${p === 1 ? 'נקודה' : p === 2 ? '2 נק\'' : p + ' נק\''}</span></label></li>`).join('')}</ul><p class="rubsum" aria-live="polite">${rubSum(id)}</p>`;
}
document.addEventListener('change', ev => {
  const k = ev.target.dataset.rubi; if (!k) return;
  const [id, i] = k.split('|'), r = S.code[id] = S.code[id] || {}, on = rubOn(id);
  on[ev.target.checked ? 'add' : 'delete'](+i); r.rub = [...on].sort((a, b) => a - b);
  // הוכחה שכל סעיפי המחוון שלה מסומנים נחשבת פתורה
  if (CS[id].ans === null && on.size === CS[id].rubric.length && !r.pass) r.pass = 'solo';
  save(); refreshHead(); $(`[data-ex="${id}"] .rubsum`).innerHTML = rubSum(id);
});
function checkAns(id) {
  const c = CS[id], el = $(`[data-ex="${id}"]`), box = $('.res', el), say = (k, h, t) => { box.innerHTML = `<div class="fb ${k}"><strong>${h}</strong>${t}</div>`; };
  const src = $('input', el).value.trim(); let v;
  if (!src) return say('no', 'עוד לא כתבת תשובה', '');
  try { v = compile(src)(NaN); } catch (e) { return say('no', 'לא הצלחתי לקרוא את הביטוי', 'כתבו מספר או ביטוי, למשל <bdi dir="ltr"><code>4/3</code></bdi>, <bdi dir="ltr"><code>e^(-2)</code></bdi> או <bdi dir="ltr"><code>ln(2)/2</code></bdi>.'); }
  const d = Math.abs(v - c.ans), m = Math.max(1, Math.abs(c.ans));
  if (d <= 1e-6 * m) { passEx(id); return say('ok', 'נכון', 'עכשיו השוו לפתרון. במבחן מקבלים נקודות גם על הנימוק.'); }
  if (d <= .01 * m) return say('no', 'קרוב מאוד, אבל לא מדויק', 'במבחן כותבים ערך מדויק, למשל שבר או ביטוי עם <bdi dir="ltr">e</bdi> או <bdi dir="ltr">pi</bdi>, ולא מספר עשרוני.');
  say('no', 'לא נכון', 'בדקו סימנים ונגזרות פנימיות, או פתחו רמז.');
}
function mathStep(id, b) {
  const c = CS[id], el = $(`[data-ex="${id}"]`), ol = $('.stepl', el), n = ol.children.length;
  if (n >= c.steps.length) { ol.innerHTML = ''; $('.rate', el).innerHTML = ''; b.textContent = 'הצגת הפתרון, שלב ראשון'; return; }
  const r = S.code[id] = S.code[id] || {};
  if (c.ans !== null) { r.seen = today(); save(); }
  ol.insertAdjacentHTML('beforeend', `<li>${md(c.steps[n].replace(/\n(?!\|)/g, '\n\n'))}</li>`);
  const last = n + 1 === c.steps.length; b.textContent = last ? 'הסתרת הפתרון' : 'השלב הבא';
  // בהוכחה אין מה לבדוק אוטומטית, ולכן הלומד מדרג את עצמו
  if (last && c.ans === null) $('.rate', el).innerHTML = `<p>איך היה?</p><div class="row"><button class="btn" data-rate="solo|${id}">הוכחתי לבד</button><button class="btn alt" data-rate="help|${id}">הבנתי רק מהפתרון</button></div>`;
}
document.addEventListener('submit', ev => { const id = ev.target.dataset.ans; if (id) { ev.preventDefault(); checkAns(id); } });
document.addEventListener('click', ev => {
  const b = ev.target.closest('button'); if (!b) return;
  const d = b.dataset;
  if (d.hint) { const h = $(`[data-ex="${d.hint}"] .hint`); h.innerHTML = h.innerHTML ? '' : `<div class="note">${inline(CS[d.hint].hint)}</div>`; }
  else if (d.rub) { const x = $(`[data-ex="${d.rub}"] .rub`), open = !x.innerHTML; x.innerHTML = open ? drawRub(d.rub) : ''; b.setAttribute('aria-expanded', open); b.textContent = open ? 'סגירת המחוון' : 'בדיקה לפי מחוון'; }
  else if (d.step) mathStep(d.step, b);
  else if (d.rate) { const [k, id] = d.rate.split('|'), r = S.code[id] = S.code[id] || {}; if (r.pass !== 'solo') r.pass = k; save(); refreshHead(); $(`[data-ex="${id}"] .rate`).innerHTML = `<p class="dim">${k === 'solo' ? 'סומן כנפתר.' : 'סומן. נסו להוכיח שוב מחר בלי לפתוח את הפתרון.'}</p>`; }
});
