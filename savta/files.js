/* ===== הקבצים של סבתא =====
   סייר קבצים פשוט שעובד על תיקייה אחת במחשב (File System Access API של Edge/Chrome).
   סרטונים, הקלטות ותמונות נפתחים כאן בתוך המסך. מסמכי Word נפתחים ב-Word דרך
   קישור savta: שסקריפט ההתקנה רושם ב-Windows (פותח רק קבצים מתוך התיקייה הזאת). */

const FILES = (() => {
  const TYPES = {
    video: { ic: '🎬', name: 'סרטונים', ext: ['mp4','mov','m4v','webm','avi','mkv','wmv','3gp','mpg','mpeg'] },
    audio: { ic: '🎙️', name: 'הקלטות',  ext: ['mp3','m4a','wav','aac','ogg','oga','opus','wma','amr','flac'] },
    image: { ic: '🖼️', name: 'תמונות',  ext: ['jpg','jpeg','png','gif','webp','bmp','heic'] },
    doc:   { ic: '📄', name: 'מסמכים',  ext: ['doc','docx','rtf','odt','txt','pdf','xls','xlsx','ppt','pptx'] },
  };
  // מה הדפדפן יודע לנגן/להציג בעצמו. כל השאר נפתח בתוכנה של Windows
  const IN_PAGE = ['mp4','m4v','webm','mov','mp3','m4a','wav','aac','ogg','oga','opus','flac','jpg','jpeg','png','gif','webp','bmp','pdf','txt'];
  const kindOf = ext => Object.keys(TYPES).find(k => TYPES[k].ext.includes(ext)) || 'other';
  const extOf = n => (n.split('.').pop() || '').toLowerCase();

  let root = null, items = [], filter = 'all', query = '', demo = false, loading = false;
  const $ = s => document.querySelector(s);

  /* ---------- שמירת התיקייה (IndexedDB) ---------- */
  const db = () => new Promise((res, rej) => {
    const r = indexedDB.open('savta', 1);
    r.onupgradeneeded = () => r.result.createObjectStore('kv');
    r.onsuccess = () => res(r.result); r.onerror = () => rej(r.error);
  });
  const idb = async (mode, fn) => { const d = await db(); return new Promise((res, rej) => {
    const tx = d.transaction('kv', mode); const req = fn(tx.objectStore('kv'));
    tx.oncomplete = () => res(req && req.result); tx.onerror = () => rej(tx.error); }); };
  const getRoot = () => idb('readonly', s => s.get('root'));
  const setRoot = h => idb('readwrite', s => s.put(h, 'root'));

  /* ---------- סריקה ---------- */
  async function scan(dir, path = [], depth = 0, out = []) {
    if (depth > 6) return out;
    for await (const [name, h] of dir.entries()) {
      if (name.startsWith('.') || name.startsWith('~$') || name === 'desktop.ini') continue;
      if (h.kind === 'directory') { await scan(h, [...path, name], depth + 1, out); continue; }
      const ext = extOf(name), kind = kindOf(ext);
      if (kind === 'other') continue;
      let date = 0, size = 0;
      try { const f = await h.getFile(); date = f.lastModified; size = f.size; } catch {}
      out.push({ name, title: name.replace(/\.[^.]+$/, ''), ext, kind, path: [...path, name], h, date, size });
    }
    return out;
  }

  async function load(silent = false) {
    if (demo) { items = demoItems(); return draw(); }
    if (!('showDirectoryPicker' in window)) return state('nosupport');
    root = root || await getRoot().catch(() => null);
    if (!root) return state('setup');
    let p = await root.queryPermission({ mode: 'read' });
    if (p !== 'granted') return state('permission');
    if (!silent) { loading = true; state('loading'); }
    try { items = await scan(root); } catch { items = []; }
    loading = false; items.sort((a, b) => b.date - a.date); draw();
  }

  /* ---------- מצבים ---------- */
  function state(s) {
    const box = $('#fGrid'); box.className = 'fgrid'; $('#fInfo').textContent = '';
    const msg = {
      loading:   ['⏳', 'רגע, מחפשת את הקבצים...', ''],
      setup:     ['🛠️', 'צריך לחבר את התיקייה (פעם אחת)', 'connect'],
      permission:['📂', 'לחצי כאן כדי לראות את הקבצים שלך', 'allow'],
      nosupport: ['⚠️', 'הדפדפן הזה לא תומך. צריך לפתוח את המסך ב-Edge או ב-Chrome', ''],
      empty:     ['🤷‍♀️', 'לא מצאתי קבצים כאלה', ''],
    }[s];
    box.innerHTML = `<div class="fstate"><div class="fs-ic">${msg[0]}</div><div class="fs-tx">${msg[1]}</div></div>`;
    if (msg[2]) {
      const b = document.createElement('button'); b.className = 'big-btn';
      b.textContent = msg[2] === 'connect' ? 'בחירת התיקייה' : 'הצגת הקבצים';
      b.onclick = msg[2] === 'connect' ? connect : async () => {
        if (await root.requestPermission({ mode: 'read' }) === 'granted') load();
      };
      box.firstChild.appendChild(b);
    }
  }

  async function connect() {
    try {
      root = await window.showDirectoryPicker({ id: 'savta', mode: 'read', startIn: 'documents' });
      await setRoot(root); load();
    } catch {}
  }

  /* ---------- ציור הרשימה ---------- */
  const fmtDate = t => {
    if (!t) return '';
    const d = new Date(t), now = new Date(), day = 864e5;
    const diff = Math.floor((new Date(now.toDateString()) - new Date(d.toDateString())) / day);
    if (diff === 0) return 'היום';
    if (diff === 1) return 'אתמול';
    if (diff < 7) return 'לפני ' + diff + ' ימים';
    return d.toLocaleDateString('he-IL', { day: 'numeric', month: 'long', year: 'numeric' });
  };

  function draw() {
    if (loading) return;
    document.querySelectorAll('.fchip').forEach(c => c.classList.toggle('on', c.dataset.f === filter));
    const q = query.trim().toLowerCase();
    const list = items.filter(it => (filter === 'all' || it.kind === filter) && (!q || it.name.toLowerCase().includes(q)));
    $('#fInfo').textContent = list.length ? (q ? `מצאתי ${list.length} קבצים עם "${query.trim()}"` : `${list.length} קבצים, החדשים למעלה`) : '';
    if (!list.length) return state('empty');
    const box = $('#fGrid'); box.innerHTML = '';
    list.slice(0, 300).forEach(it => {
      const c = document.createElement('button'); c.className = 'fcard k-' + it.kind;
      c.innerHTML = `<span class="fc-ic">${TYPES[it.kind].ic}</span><span class="fc-name"></span><span class="fc-date">${fmtDate(it.date)}</span>`;
      c.querySelector('.fc-name').textContent = it.title;
      c.onclick = () => openItem(it);
      if (it.kind === 'image' && it.h && IN_PAGE.includes(it.ext)) thumb(c, it);
      box.appendChild(c);
    });
  }

  // תמונה ממוזערת לתמונות, רק כשהן נכנסות למסך
  const io = 'IntersectionObserver' in window ? new IntersectionObserver(es => es.forEach(async e => {
    if (!e.isIntersecting) return; io.unobserve(e.target);
    const it = e.target._it; try {
      const url = URL.createObjectURL(await it.h.getFile());
      const ic = e.target.querySelector('.fc-ic'); ic.textContent = '';
      ic.style.backgroundImage = `url("${url}")`; ic.classList.add('thumb');
    } catch {}
  }), { rootMargin: '200px' }) : null;
  function thumb(card, it) { if (io) { card._it = it; io.observe(card); } }

  /* ---------- פתיחה ---------- */
  function openInWindows(it) {
    // נפתח בתוכנה הרגילה של Windows (Word, נגן וכו'). דורש את סקריפט ההתקנה
    location.href = 'savta:open/' + it.path.map(encodeURIComponent).join('/');
    toast('פותחת את "' + it.title + '"...', 3500);
  }

  async function openItem(it) {
    if (demo) { if (it.kind === 'doc') return toast('כאן ייפתח Word עם "' + it.title + '"', 3500); return showPlayer(it, null); }
    if (!IN_PAGE.includes(it.ext)) return openInWindows(it);
    let file; try { file = await it.h.getFile(); } catch { return toast('לא הצלחתי לפתוח את הקובץ 😕'); }
    const url = URL.createObjectURL(file);
    if (it.ext === 'pdf' || it.ext === 'txt') { window.open(url, '_blank'); return; }
    showPlayer(it, url);
  }

  function showPlayer(it, url) {
    const stage = $('#pStage'); stage.innerHTML = '';
    $('#pTitle').textContent = TYPES[it.kind].ic + ' ' + it.title;
    let el;
    if (it.kind === 'image') { el = document.createElement('img'); }
    else {
      el = document.createElement(it.kind === 'video' ? 'video' : 'audio');
      el.controls = true; el.autoplay = true;
      el.onerror = () => { closePlayer(); openInWindows(it); };  // פורמט שהדפדפן לא מכיר
      if (it.kind === 'audio') { const big = document.createElement('div'); big.className = 'p-audio-ic'; big.textContent = '🎙️'; stage.appendChild(big); }
    }
    if (url) el.src = url; else if (it.kind === 'image') el.alt = it.title;
    stage.appendChild(el);
    $('#player').hidden = false; $('#filesView').hidden = true;
    $('#pPlay').hidden = it.kind === 'image';
  }
  function closePlayer() {
    const m = $('#pStage').querySelector('video,audio'); if (m) { m.pause(); m.removeAttribute('src'); m.load(); }
    $('#player').hidden = true; $('#filesView').hidden = false;
  }

  /* ---------- פתיחה וסגירה של המסך ---------- */
  function open(f = 'all', q = '') {
    filter = f; query = q; $('#fq').value = q;
    $('#home').hidden = true; $('#filesView').hidden = false;
    if (items.length) { draw(); load(true); }  // מציג מיד ומרענן ברקע כדי לראות קבצים חדשים
    else load();
  }
  function close() { $('#filesView').hidden = true; $('#player').hidden = true; $('#home').hidden = false; }

  function init(opts = {}) {
    demo = !!opts.demo;
    $('#fBack').onclick = close;
    $('#pBack').onclick = closePlayer;
    $('#pPlay').onclick = () => { const m = $('#pStage').querySelector('video,audio'); if (m) m.paused ? m.play() : m.pause(); };
    $('#fq').oninput = e => { query = e.target.value; draw(); };
    document.querySelectorAll('.fchip').forEach(c => c.onclick = () => { filter = c.dataset.f; draw(); });
    $('#fFolder').onclick = () => { location.href = 'savta:folder'; };
    $('#fReconnect') && ($('#fReconnect').onclick = connect);
  }

  function demoItems() {
    const d = n => Date.now() - n * 864e5;
    return [
      ['יום הולדת של דור', 'mp4', 'video', 0], ['הקלטה מהשיעור', 'm4a', 'audio', 0],
      ['מתכון עוגת גבינה', 'docx', 'doc', 1], ['ארוחת שישי', 'mp4', 'video', 2],
      ['שיחה עם יפעת', 'mp3', 'audio', 3], ['ברכה לחתונה', 'docx', 'doc', 5],
      ['דפי בגינה', 'jpg', 'image', 6], ['טיול לכנרת', 'mov', 'video', 12],
      ['שיר לסבא יוסי', 'm4a', 'audio', 20], ['רשימת טלפונים', 'docx', 'doc', 40],
      ['ההופעה של דניאל', 'mp4', 'video', 60], ['הקלטה 12', 'wav', 'audio', 90],
    ].map(([t, ext, kind, n]) => ({ name: t + '.' + ext, title: t, ext, kind, path: [t + '.' + ext], h: null, date: d(n), size: 0 }));
  }

  return { init, open, close, connect, TYPES };
})();
