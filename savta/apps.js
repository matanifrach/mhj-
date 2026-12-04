/* ===== אפליקציות קטנות לסבתא =====
   האנשים שלי, ימי הולדת, תזכורות, פתקים, מחשבון, מסגרת תמונות והקראה.
   הכל נשמר רק במחשב שלה (localStorage), בלי חשבונות ובלי שרת. */

const APPS = (() => {
  const $ = s => document.querySelector(s);
  const KEY = 'savta-data';
  const empty = () => ({ people: [], reminders: [], notes: [] });
  let data = load();
  function load() { try { return Object.assign(empty(), JSON.parse(localStorage.getItem(KEY) || '{}')); } catch { return empty(); } }
  function save() { localStorage.setItem(KEY, JSON.stringify(data)); }
  const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const uid = () => Math.random().toString(36).slice(2, 9);
  const pad = n => String(n).padStart(2, '0');
  const dayKey = (d = new Date()) => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
  const DAYS = ['א׳', 'ב׳', 'ג׳', 'ד׳', 'ה׳', 'ו׳', 'ש׳'];
  const MONTHS = ['ינואר', 'פברואר', 'מרץ', 'אפריל', 'מאי', 'יוני', 'יולי', 'אוגוסט', 'ספטמבר', 'אוקטובר', 'נובמבר', 'דצמבר'];

  let current = null, editMode = false;

  /* ---------- כלים כלליים ---------- */
  function modal(html, cls = '') {
    const m = $('#aModal'); m.className = 'modal open ' + cls;
    $('#aModalBody').innerHTML = html;
    return $('#aModalBody');
  }
  const closeModal = () => { $('#aModal').className = 'modal'; };

  function longPress(el, ms, fn) {
    let t; el.classList.add('lp');
    const start = e => { e.preventDefault(); el.classList.add('holding'); t = setTimeout(() => { el.classList.remove('holding'); fn(); }, ms); };
    const end = () => { el.classList.remove('holding'); clearTimeout(t); };
    el.addEventListener('pointerdown', start);
    ['pointerup', 'pointerleave', 'pointercancel'].forEach(ev => el.addEventListener(ev, end));
  }

  // טלפון ישראלי לפורמט של וואטסאפ: 050-1234567 -> 972501234567
  const normPhone = p => { p = String(p || '').replace(/\D/g, ''); return p.startsWith('0') ? '972' + p.slice(1) : p; };
  const showPhone = p => { p = normPhone(p); return p.startsWith('972') ? '0' + p.slice(3, 5) + '-' + p.slice(5) : p; };

  /* ---------- הקראה ---------- */
  function hebVoice() { return (speechSynthesis.getVoices() || []).find(v => /^he|^iw/i.test(v.lang)); }
  function speak(text) {
    if (!('speechSynthesis' in window)) return false;
    const v = hebVoice(); if (!v) return false;
    speechSynthesis.cancel();
    const u = new SpeechSynthesisUtterance(text); u.voice = v; u.lang = v.lang; u.rate = 0.9;
    speechSynthesis.speak(u); return true;
  }
  if ('speechSynthesis' in window) speechSynthesis.onvoiceschanged = () => {};

  /* ---------- צליל ---------- */
  let actx;
  function chime() {
    try {
      actx = actx || new (window.AudioContext || window.webkitAudioContext)(); actx.resume();
      [660, 880, 990].forEach((f, i) => {
        const o = actx.createOscillator(), g = actx.createGain(), t = actx.currentTime + i * 0.35;
        o.frequency.value = f; o.type = 'sine';
        g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(0.4, t + 0.03); g.gain.exponentialRampToValueAtTime(0.0001, t + 0.6);
        o.connect(g).connect(actx.destination); o.start(t); o.stop(t + 0.65);
      });
    } catch {}
  }

  /* ---------- תמונה קטנה מקובץ ---------- */
  function shrinkImage(file, size = 240) {
    return new Promise((res, rej) => {
      const img = new Image(); img.onerror = rej;
      img.onload = () => {
        const c = document.createElement('canvas'), s = Math.min(img.width, img.height);
        c.width = c.height = size;
        c.getContext('2d').drawImage(img, (img.width - s) / 2, (img.height - s) / 2, s, s, 0, 0, size, size);
        URL.revokeObjectURL(img.src); res(c.toDataURL('image/jpeg', 0.82));
      };
      img.src = URL.createObjectURL(file);
    });
  }

  /* ===================== האנשים שלי ===================== */
  const avatar = p => p.photo ? `<img class="av" src="${p.photo}" alt="">` : `<div class="av av-e">${esc(p.emoji || '🙂')}</div>`;
  const bdayText = b => { if (!b) return ''; const [m, d] = b.split('-').map(Number); return `${d} ב${MONTHS[m - 1]}`; };

  const people = {
    title: '👨‍👩‍👧 המשפחה', editable: true,
    render(body) {
      const g = document.createElement('div'); g.className = 'pgrid';
      if (!data.people.length && !editMode) {
        body.innerHTML = `<div class="fstate"><div class="fs-ic">👨‍👩‍👧</div><div class="fs-tx">עוד אין כאן אנשים</div><div class="hint-big">לחיצה ארוכה על ✏️ למעלה כדי להוסיף</div></div>`;
        return;
      }
      data.people.forEach((p, i) => {
        const c = document.createElement('button'); c.className = 'pcard';
        c.innerHTML = `${avatar(p)}<span class="pn">${esc(p.name)}</span><span class="pr">${esc(p.relation || '')}</span>`;
        c.onclick = () => editMode ? editPerson(i) : personCard(p);
        g.appendChild(c);
      });
      if (editMode) {
        const add = document.createElement('button'); add.className = 'pcard add';
        add.innerHTML = '<div class="av av-e">➕</div><span class="pn">להוסיף</span>';
        add.onclick = () => editPerson(-1); g.appendChild(add);
      }
      body.appendChild(g);
    },
  };

  function personCard(p) {
    const b = modal(`
      <div class="person-big">${avatar(p)}
        <h2>${esc(p.name)}</h2>
        ${p.relation ? `<div class="pr">${esc(p.relation)}</div>` : ''}
        ${p.phone ? `<div class="phone">📞 ${esc(showPhone(p.phone))}</div>` : ''}
        ${p.birthday ? `<div class="pr">🎂 יום הולדת: ${bdayText(p.birthday)}</div>` : ''}
      </div>
      <div class="mbtns">
        ${p.phone ? `<button class="big-btn wa" data-a="msg">💬 לשלוח הודעה</button>` : ''}
        <button class="big-btn gray" data-a="close">סגירה</button>
      </div>`);
    b.querySelector('[data-a=close]').onclick = closeModal;
    const m = b.querySelector('[data-a=msg]');
    if (m) m.onclick = () => { closeModal(); openUrl('https://wa.me/' + normPhone(p.phone)); toast('פותחת וואטסאפ עם ' + p.name + '...'); };
  }

  function editPerson(i) {
    const p = i >= 0 ? { ...data.people[i] } : { id: uid(), name: '', relation: '', phone: '', birthday: '', emoji: '🙂', photo: '' };
    const [bm, bd] = (p.birthday || '-').split('-');
    const b = modal(`
      <h2>${i >= 0 ? 'עריכה' : 'אדם חדש'}</h2>
      <div class="form">
        <div class="person-photo">${avatar(p)}<label class="big-btn gray small">📷 תמונה<input type="file" accept="image/*" hidden></label></div>
        <label>שם</label><input data-k="name" value="${esc(p.name)}" placeholder="דור">
        <label>מי זה (לא חובה)</label><input data-k="relation" value="${esc(p.relation)}" placeholder="הנכד">
        <label>טלפון לוואטסאפ</label><input data-k="phone" inputmode="tel" dir="ltr" value="${esc(p.phone ? showPhone(p.phone) : '')}" placeholder="050-1234567">
        <label>יום הולדת (לא חובה)</label>
        <div class="row2"><select data-b="d"><option value="">יום</option>${Array.from({ length: 31 }, (_, k) => `<option ${+bd === k + 1 ? 'selected' : ''}>${k + 1}</option>`).join('')}</select>
        <select data-b="m"><option value="">חודש</option>${MONTHS.map((n, k) => `<option value="${k + 1}" ${+bm === k + 1 ? 'selected' : ''}>${n}</option>`).join('')}</select></div>
      </div>
      <div class="mbtns">
        <button class="big-btn" data-a="save">💾 שמירה</button>
        ${i >= 0 ? '<button class="big-btn red" data-a="del">🗑 מחיקה</button>' : ''}
        <button class="big-btn gray" data-a="close">ביטול</button>
      </div>`);
    b.querySelector('input[type=file]').onchange = async e => {
      const f = e.target.files[0]; if (!f) return;
      try { p.photo = await shrinkImage(f); b.querySelector('.av').outerHTML = avatar(p); } catch { toast('לא הצלחתי לקרוא את התמונה'); }
    };
    b.querySelector('[data-a=close]').onclick = closeModal;
    b.querySelector('[data-a=save]').onclick = () => {
      b.querySelectorAll('[data-k]').forEach(inp => p[inp.dataset.k] = inp.value.trim());
      if (!p.name) return toast('צריך שם 🙂');
      p.phone = p.phone ? normPhone(p.phone) : '';
      const d = b.querySelector('[data-b=d]').value, m = b.querySelector('[data-b=m]').value;
      p.birthday = d && m ? `${m}-${d}` : '';
      if (i >= 0) data.people[i] = p; else data.people.push(p);
      save(); closeModal(); render(); homeBar();
    };
    const del = b.querySelector('[data-a=del]');
    if (del) del.onclick = () => { if (confirm('למחוק את ' + p.name + '?')) { data.people.splice(i, 1); save(); closeModal(); render(); homeBar(); } };
  }

  /* ===================== תזכורות ===================== */
  const QUICK = ['💊 לקחת תרופה', '💧 לשתות מים', '🩺 תור לרופא', '📞 להתקשר', '🚶‍♀️ הליכה', '🍽️ לאכול'];
  const isToday = (r, d = new Date()) => r.mode === 'daily' || (r.mode === 'days' && r.days.includes(d.getDay())) || (r.mode === 'once' && r.date === dayKey(d));
  const repeatText = r => r.mode === 'daily' ? 'כל יום' : r.mode === 'days' ? 'בימים ' + r.days.slice().sort().map(x => DAYS[x]).join(' ') : (() => { const [y, m, d] = r.date.split('-').map(Number); return `פעם אחת, ${d} ב${MONTHS[m - 1]}`; })();

  const reminders = {
    title: '⏰ תזכורות',
    render(body) {
      const add = document.createElement('button'); add.className = 'big-btn addbig'; add.textContent = '➕ תזכורת חדשה';
      add.onclick = () => editReminder(-1); body.appendChild(add);
      if (!data.reminders.length) { body.insertAdjacentHTML('beforeend', '<div class="fstate"><div class="fs-ic">⏰</div><div class="fs-tx">אין תזכורות עדיין</div></div>'); return; }
      const list = document.createElement('div'); list.className = 'rlist';
      const today = dayKey();
      data.reminders.map((r, i) => ({ r, i })).sort((a, b) => a.r.time.localeCompare(b.r.time)).forEach(({ r, i }) => {
        const done = r.done && r.done[today];
        const c = document.createElement('div'); c.className = 'rcard' + (done && isToday(r) ? ' done' : '');
        c.innerHTML = `<div class="rt">${esc(r.time)}</div><div class="rx"><div class="rtext">${esc(r.text)}</div><div class="rrep">${repeatText(r)}${done && isToday(r) ? ' · ✅ בוצע היום' : ''}</div></div>
          <button class="ibtn" data-a="edit">✏️</button><button class="ibtn" data-a="del">🗑</button>`;
        c.querySelector('[data-a=edit]').onclick = () => editReminder(i);
        c.querySelector('[data-a=del]').onclick = () => { if (confirm('למחוק את התזכורת?')) { data.reminders.splice(i, 1); save(); render(); homeBar(); } };
        list.appendChild(c);
      });
      body.appendChild(list);
    },
  };

  function editReminder(i) {
    const r = i >= 0 ? JSON.parse(JSON.stringify(data.reminders[i])) : { id: uid(), text: '', time: '09:00', mode: 'daily', days: [], date: dayKey(), done: {} };
    const b = modal(`
      <h2>${i >= 0 ? 'עריכת תזכורת' : 'תזכורת חדשה'}</h2>
      <div class="form">
        <label>על מה להזכיר?</label>
        <div class="chips small">${QUICK.map(q => `<button class="fchip" data-q="${q}">${q}</button>`).join('')}</div>
        <input data-k="text" value="${esc(r.text)}" placeholder="למשל: כדור לחץ דם">
        <label>באיזו שעה?</label>
        <div class="row2 timepick" dir="ltr"><select data-t="h">${Array.from({ length: 24 }, (_, k) => `<option ${+r.time.split(':')[0] === k ? 'selected' : ''}>${pad(k)}</option>`).join('')}</select>
          <b>:</b><select data-t="m">${Array.from({ length: 12 }, (_, k) => `<option ${Math.floor(+r.time.split(':')[1] / 5) === k ? 'selected' : ''}>${pad(k * 5)}</option>`).join('')}</select></div>
        <label>מתי?</label>
        <div class="chips small" data-g="mode">
          <button class="fchip" data-m="daily">כל יום</button><button class="fchip" data-m="days">ימים מסוימים</button><button class="fchip" data-m="once">פעם אחת</button>
        </div>
        <div class="chips small" data-g="days">${DAYS.map((n, k) => `<button class="fchip" data-d="${k}">${n}</button>`).join('')}</div>
        <input data-k="date" type="date" value="${esc(r.date)}" class="timein" data-g="date">
      </div>
      <div class="mbtns"><button class="big-btn" data-a="save">💾 שמירה</button><button class="big-btn gray" data-a="close">ביטול</button></div>`);
    const sync = () => {
      b.querySelectorAll('[data-m]').forEach(x => x.classList.toggle('on', x.dataset.m === r.mode));
      b.querySelectorAll('[data-d]').forEach(x => x.classList.toggle('on', r.days.includes(+x.dataset.d)));
      b.querySelector('[data-g=days]').hidden = r.mode !== 'days';
      b.querySelector('[data-g=date]').hidden = r.mode !== 'once';
    };
    b.querySelectorAll('[data-q]').forEach(x => x.onclick = () => { b.querySelector('[data-k=text]').value = x.dataset.q; });
    b.querySelectorAll('[data-m]').forEach(x => x.onclick = () => { r.mode = x.dataset.m; sync(); });
    b.querySelectorAll('[data-d]').forEach(x => x.onclick = () => { const d = +x.dataset.d; r.days = r.days.includes(d) ? r.days.filter(y => y !== d) : [...r.days, d]; sync(); });
    sync();
    b.querySelector('[data-a=close]').onclick = closeModal;
    b.querySelector('[data-a=save]').onclick = () => {
      r.text = b.querySelector('[data-k=text]').value.trim(); r.time = b.querySelector('[data-t=h]').value + ':' + b.querySelector('[data-t=m]').value; r.date = b.querySelector('[data-k=date]').value;
      if (!r.text) return toast('כתבי על מה להזכיר 🙂');
      if (!r.time) return toast('צריך לבחור שעה');
      if (r.mode === 'days' && !r.days.length) return toast('בחרי לפחות יום אחד');
      if (i >= 0) data.reminders[i] = r; else data.reminders.push(r);
      save(); closeModal(); render(); homeBar(); toast('נשמר ✅');
    };
  }

  // בודק כל 15 שניות אם הגיע זמן של תזכורת
  let alerting = null, nagTimer = null;
  function checkReminders() {
    if (alerting) return;
    const now = new Date(), hm = `${pad(now.getHours())}:${pad(now.getMinutes())}`, today = dayKey(now);
    const due = data.reminders.find(r => isToday(r, now) && r.time <= hm && !(r.done && r.done[today]) && !(r.snooze && Date.now() < r.snooze));
    if (due) fireReminder(due);
  }
  function fireReminder(r) {
    alerting = r.id; FRAME.stop();
    const b = modal(`
      <div class="alarm"><div class="al-ic">⏰</div><div class="al-time">${esc(r.time)}</div><div class="al-text">${esc(r.text)}</div></div>
      <div class="mbtns"><button class="big-btn green" data-a="done">✅ עשיתי</button><button class="big-btn gray" data-a="snooze">⏰ תזכירי לי עוד 10 דקות</button></div>`, 'alarm-modal');
    const ring = () => { chime(); };
    ring(); setTimeout(() => speak('תזכורת. ' + r.text.replace(/\p{Extended_Pictographic}/gu, '')), 1300);
    nagTimer = setInterval(ring, 30000);
    let note;
    try { if ('Notification' in window && Notification.permission === 'granted') { note = new Notification('⏰ תזכורת', { body: r.text, requireInteraction: true }); note.onclick = () => { window.focus(); note.close(); }; } } catch {}
    const finish = fn => () => {
      const x = data.reminders.find(y => y.id === r.id);
      if (x) { fn(x); save(); }
      clearInterval(nagTimer); alerting = null; if (note) note.close(); closeModal(); speechSynthesis && speechSynthesis.cancel();
      if (current === 'reminders') render(); homeBar();
    };
    b.querySelector('[data-a=done]').onclick = finish(x => {
      x.done = x.done || {}; x.done[dayKey()] = true; delete x.snooze;
      Object.keys(x.done).forEach(k => { if (Date.now() - new Date(k).getTime() > 8 * 864e5) delete x.done[k]; });
    });
    b.querySelector('[data-a=snooze]').onclick = finish(x => { x.snooze = Date.now() + 10 * 60000; });
  }

  /* ===================== פתקים ===================== */
  const COLORS = ['#fff3a8', '#ffd6e0', '#c9f2d0', '#cfe6ff', '#ffe1c2'];
  const notes = {
    title: '📝 פתקים',
    render(body) {
      const add = document.createElement('button'); add.className = 'big-btn addbig'; add.textContent = '➕ פתק חדש';
      add.onclick = () => editNote(-1); body.appendChild(add);
      const g = document.createElement('div'); g.className = 'ngrid';
      data.notes.slice().reverse().forEach(n => {
        const i = data.notes.indexOf(n);
        const c = document.createElement('button'); c.className = 'note'; c.style.background = n.color;
        c.innerHTML = `<div class="ntext">${esc(n.text)}</div><div class="ndate">${new Date(n.date).toLocaleDateString('he-IL', { day: 'numeric', month: 'long' })}</div>`;
        c.onclick = () => editNote(i); g.appendChild(c);
      });
      if (!data.notes.length) body.insertAdjacentHTML('beforeend', '<div class="fstate"><div class="fs-ic">📝</div><div class="fs-tx">אין פתקים עדיין</div></div>');
      else body.appendChild(g);
    },
  };
  function editNote(i) {
    const n = i >= 0 ? { ...data.notes[i] } : { id: uid(), text: '', color: COLORS[data.notes.length % COLORS.length], date: Date.now() };
    const SR = window.SpeechRecognition || window.webkitSpeechRecognition;
    const b = modal(`
      <h2>${i >= 0 ? 'פתק' : 'פתק חדש'}</h2>
      <textarea class="notein" style="background:${n.color}" placeholder="מה לרשום?">${esc(n.text)}</textarea>
      <div class="mbtns">
        <button class="big-btn" data-a="save">💾 שמירה</button>
        ${SR ? '<button class="big-btn orange" data-a="mic">🎤 להכתיב</button>' : ''}
        ${i >= 0 ? '<button class="big-btn red" data-a="del">🗑 מחיקה</button>' : ''}
        <button class="big-btn gray" data-a="close">ביטול</button>
      </div>`);
    const ta = b.querySelector('textarea'); setTimeout(() => ta.focus(), 50);
    b.querySelector('[data-a=close]').onclick = closeModal;
    b.querySelector('[data-a=save]').onclick = () => {
      n.text = ta.value.trim(); if (!n.text) return closeModal();
      n.date = Date.now(); if (i >= 0) data.notes[i] = n; else data.notes.push(n);
      save(); closeModal(); render();
    };
    const del = b.querySelector('[data-a=del]');
    if (del) del.onclick = () => { if (confirm('למחוק את הפתק?')) { data.notes.splice(i, 1); save(); closeModal(); render(); } };
    const mic = b.querySelector('[data-a=mic]');
    if (mic) mic.onclick = () => {
      const rec = new SR(); rec.lang = 'he-IL'; const before = ta.value ? ta.value + ' ' : '';
      mic.textContent = '🎤 מקשיבה...';
      rec.onresult = e => { ta.value = before + [...e.results].map(x => x[0].transcript).join(' '); };
      rec.onend = () => { mic.textContent = '🎤 להכתיב'; };
      rec.onerror = () => toast('לא שמעתי טוב, נסי שוב 🙂');
      try { rec.start(); } catch {}
    };
  }

  /* ===================== מחשבון ===================== */
  const calc = {
    title: '🧮 מחשבון',
    render(body) {
      let expr = '';
      body.innerHTML = `<div class="calc" dir="ltr"><div class="cdisp" id="cDisp">0</div><div class="ckeys">
        ${['C', '⌫', '%', '÷', '7', '8', '9', '×', '4', '5', '6', '−', '1', '2', '3', '+', '0', '.', '='].map(k => `<button class="ck ${/[÷×−+=%]/.test(k) ? 'op' : ''} ${k === '=' ? 'eq' : ''} ${k === '0' ? 'zero' : ''} ${/C|⌫/.test(k) ? 'fn' : ''}">${k}</button>`).join('')}
      </div></div>`;
      const disp = body.querySelector('#cDisp');
      const show = v => { disp.textContent = v || '0'; };
      const calcIt = e => {
        const s = e.replace(/÷/g, '/').replace(/×/g, '*').replace(/−/g, '-').replace(/(\d+(\.\d+)?)%/g, '($1/100)');
        if (!/^[\d+\-*/().\s]+$/.test(s)) return 'שגיאה';
        try { const v = Function('"use strict";return (' + s + ')')(); return Number.isFinite(v) ? String(+v.toFixed(10)) : 'שגיאה'; } catch { return 'שגיאה'; }
      };
      body.querySelectorAll('.ck').forEach(btn => btn.onclick = () => {
        const k = btn.textContent;
        if (k === 'C') expr = '';
        else if (k === '⌫') expr = expr.slice(0, -1);
        else if (k === '=') { const r = calcIt(expr); expr = r === 'שגיאה' ? '' : r; return show(r); }
        else { if (/[÷×−+]$/.test(expr) && /[÷×−+]/.test(k)) expr = expr.slice(0, -1); expr += k; }
        show(expr);
      });
    },
  };

  const APPS_DEF = { people, reminders, notes, calc };

  /* ---------- מסך אפליקציה ---------- */
  function open(name) { if (!APPS_DEF[name]) return; current = name; editMode = false; $('#home').hidden = true; $('#appView').hidden = false; render(); }
  function close() { current = null; $('#appView').hidden = true; $('#home').hidden = false; homeBar(); }
  function render() {
    if (!current) return;
    const a = APPS_DEF[current];
    $('#aTitle').textContent = a.title;
    const eb = $('#aEdit'); eb.hidden = !a.editable; eb.classList.toggle('on', editMode);
    eb.textContent = editMode ? '✅ סיום' : '✏️';
    const body = $('#aBody'); body.innerHTML = ''; body.className = 'abody app-' + current;
    a.render(body);
  }

  /* ---------- פס עדכונים במסך הבית ---------- */
  function homeBar() {
    const bar = $('#hbar'); if (!bar) return;
    const now = new Date(), tom = new Date(now.getTime() + 864e5);
    const md = d => `${d.getMonth() + 1}-${d.getDate()}`;
    const items = [];
    data.people.filter(p => p.birthday === md(now)).forEach(p => items.push({ ic: '🎂', t: `היום יום הולדת ל${p.name}!`, btn: p.phone ? 'לשלוח ברכה' : '', go: () => openUrl('https://wa.me/' + p.phone + '?text=' + encodeURIComponent(`מזל טוב ${p.name}! 🎉🎂 אוהבת אותך ❤️`)) }));
    data.people.filter(p => p.birthday === md(tom)).forEach(p => items.push({ ic: '🎈', t: `מחר יום הולדת ל${p.name}` }));
    const hm = `${pad(now.getHours())}:${pad(now.getMinutes())}`, today = dayKey(now);
    const next = data.reminders.filter(r => isToday(r, now) && !(r.done && r.done[today]) && r.time > hm).sort((a, b) => a.time.localeCompare(b.time))[0];
    if (next) items.push({ ic: '⏰', t: `התזכורת הבאה: ${next.time} - ${next.text}` });
    bar.innerHTML = ''; bar.hidden = !items.length;
    items.slice(0, 2).forEach(it => {
      const d = document.createElement('div'); d.className = 'hitem';
      d.innerHTML = `<span>${it.ic} ${esc(it.t)}</span>`;
      if (it.btn) { const b = document.createElement('button'); b.textContent = '💬 ' + it.btn; b.onclick = it.go; d.appendChild(b); }
      bar.appendChild(d);
    });
  }

  /* ---------- "תקריאי לי" ---------- */
  function readAloud() {
    const now = new Date();
    const parts = [document.querySelector('#greet').textContent.replace(/\p{Extended_Pictographic}/gu, '').trim() + '.'];
    parts.push('היום ' + now.toLocaleDateString('he-IL', { weekday: 'long', day: 'numeric', month: 'long' }) + '.');
    parts.push('השעה ' + now.toLocaleTimeString('he-IL', { hour: '2-digit', minute: '2-digit' }) + '.');
    const w = document.querySelector('#weather');
    if (w && !w.hidden) { const deg = (w.querySelector('b') || {}).textContent || ''; parts.push('בחוץ ' + deg.replace(/[^\d-]/g, '') + ' מעלות, ' + w.textContent.replace(deg, '').trim() + '.'); }
    const today = dayKey(now), md = `${now.getMonth() + 1}-${now.getDate()}`;
    data.people.filter(p => p.birthday === md).forEach(p => parts.push(`היום יום הולדת ל${p.name}.`));
    const rs = data.reminders.filter(r => isToday(r, now) && !(r.done && r.done[today])).sort((a, b) => a.time.localeCompare(b.time));
    if (rs.length) parts.push('תזכורות להיום: ' + rs.map(r => `בשעה ${r.time}, ${r.text.replace(/\p{Extended_Pictographic}/gu, '')}`).join('. ') + '.');
    if (!speak(parts.join(' '))) toast('אין במחשב הזה קול בעברית 😕', 3500);
  }

  function init() {
    $('#aBack').onclick = close;
    let justToggled = false;
    longPress($('#aEdit'), 3000, () => { editMode = !editMode; justToggled = true; render(); });
    $('#aEdit').addEventListener('click', () => { if (justToggled) { justToggled = false; return; } if (editMode) { editMode = false; render(); } });
    $('#aModal').addEventListener('click', e => { if (e.target.id === 'aModal' && !alerting) closeModal(); });
    const rb = $('#readBtn'); if (rb) rb.onclick = readAloud;
    homeBar(); checkReminders();
    setInterval(checkReminders, 15000);
    setInterval(homeBar, 60000);
  }

  return { init, open, close, homeBar, speak, longPress, get data() { return data; }, set data(v) { data = Object.assign(empty(), v); save(); } };
})();

/* ===================== מסגרת תמונות (כשהמחשב לא בשימוש) ===================== */
const FRAME = (() => {
  let idleT, slideT, clockT, on = false, list = [], idx = 0, urls = [];
  const $ = s => document.querySelector(s);
  const minutes = () => (typeof cfg !== 'undefined' && cfg.frameMin != null ? +cfg.frameMin : 10);

  function reset() {
    clearTimeout(idleT);
    if (on) return;
    const m = minutes(); if (!m) return;
    idleT = setTimeout(start, m * 60000);
  }
  async function start() {
    // רק כשסבתא במסך הבית ואין חלון פתוח
    if ($('#home').hidden || document.querySelector('.modal.open')) return reset();
    on = true; const el = $('#frame'); el.hidden = false;
    clock(); clockT = setInterval(clock, 10000);
    try { list = (await FILES.images()).sort(() => Math.random() - 0.5).slice(0, 60); } catch { list = []; }
    if (!on) return;
    el.classList.toggle('noimg', !list.length);
    idx = 0; if (list.length) { next(); slideT = setInterval(next, 9000); }
  }
  async function next() {
    const it = list[idx++ % list.length];
    try {
      const url = URL.createObjectURL(await it.h.getFile()); urls.push(url);
      const img = new Image(); img.className = 'fimg'; img.src = url;
      await img.decode().catch(() => {});
      const box = $('#frameImgs'); box.appendChild(img);
      requestAnimationFrame(() => img.classList.add('show'));
      while (box.children.length > 2) box.firstChild.remove();
      while (urls.length > 3) URL.revokeObjectURL(urls.shift());
    } catch {}
  }
  function clock() {
    const d = new Date();
    $('#frameClock').innerHTML = `<b>${d.toLocaleTimeString('he-IL', { hour: '2-digit', minute: '2-digit' })}</b><span>${d.toLocaleDateString('he-IL', { weekday: 'long', day: 'numeric', month: 'long' })}</span>`;
  }
  function stop() {
    if (!on) return reset();
    on = false; clearInterval(slideT); clearInterval(clockT);
    $('#frame').hidden = true; $('#frameImgs').innerHTML = ''; urls.forEach(u => URL.revokeObjectURL(u)); urls = [];
    reset();
  }
  function init() {
    let lx = 0, ly = 0;
    ['pointerdown', 'keydown', 'wheel', 'touchstart'].forEach(ev => window.addEventListener(ev, () => { on ? stop() : reset(); }, { passive: true }));
    window.addEventListener('pointermove', e => { if (Math.abs(e.clientX - lx) + Math.abs(e.clientY - ly) > 12) { lx = e.clientX; ly = e.clientY; on ? stop() : reset(); } }, { passive: true });
    reset();
  }
  return { init, start, stop, reset };
})();
