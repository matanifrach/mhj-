/* ===== חיפוש חכם לקבצים של סבתא =====
   הכל רץ במחשב שלה, בלי אינטרנט ובלי שום שירות חיצוני.
   מבין: שגיאות כתיב, כתיב מלא/חסר, אותיות סופיות, ניקוד, אותיות שימוש (ה/ו/ב/ל/מ/ש/כ),
   מילה חלקית, מילים מחוברות/מופרדות ("יומולדת" = "יום הולדת"), מקלדת באנגלית בטעות,
   סוג קובץ ("סרטון", "הקלטה"), תאריכים ("אתמול", "בדצמבר", "2023", "שבוע שעבר"),
   שמות של וואטסאפ (VID-20240512-WA0001) ושמות של תיקיות. */

const SMART = (() => {
  /* ---------- ניקוי טקסט ---------- */
  const FINALS = { 'ך': 'כ', 'ם': 'מ', 'ן': 'נ', 'ף': 'פ', 'ץ': 'צ' };
  const norm = s => (s || '').toLowerCase()
    .replace(/[֑-ׇ]/g, '')                       // ניקוד וטעמים
    .replace(/[ךםןףץ]/g, c => FINALS[c])
    .replace(/["'`׳״]/g, '')
    .replace(/([a-z])(\d)|(\d)([a-zא-ת])|([א-ת])(\d)/g, (m, a, b, c, d, e, f) => a ? a + ' ' + b : c ? c + ' ' + d : e + ' ' + f)
    .replace(/[^a-z0-9א-ת]+/g, ' ')
    .trim();
  const toks = s => norm(s).split(' ').filter(Boolean);
  const skel = s => s.replace(/[ויאה ]/g, '');             // שלד: בלי אמות קריאה ורווחים

  /* ---------- מקלדת בשפה הלא נכונה ---------- */
  const EN = "qwertyuiop[]asdfghjkl;'zxcvbnm,./";
  const HE = "/'קראטוןםפ][שדגכעיחלךף,זסבהנמצתץ.";
  const swap = (s, from, to) => [...s].map(ch => { const i = from.indexOf(ch.toLowerCase()); return i >= 0 ? to[i] : ch; }).join('');
  const latinShare = s => (s.match(/[a-z]/gi) || []).length / Math.max(1, s.replace(/\s/g, '').length);

  /* ---------- מילים שהמערכת מבינה ---------- */
  const TYPE_WORDS = {
    video: ['סרט', 'סרטים', 'סרטון', 'סרטונים', 'וידאו', 'וידיאו', 'video', 'videos', 'קליפ'],
    audio: ['הקלטה', 'הקלטות', 'הקלטתי', 'קול', 'קולית', 'קוליות', 'שמע', 'אודיו', 'audio', 'recording'],
    doc:   ['מסמך', 'מסמכים', 'וורד', 'ורד', 'word', 'doc', 'מכתב', 'מכתבים', 'קובץ'],
    image: ['תמונה', 'תמונות', 'צילום', 'צילומים', 'תמונת', 'photo', 'photos', 'pic'],
  };
  const SYNONYMS = [
    ['וואטסאפ', 'ווטסאפ', 'וטסאפ', 'ווצאפ', 'וואצאפ', 'whatsapp', 'wa'],
    ['הקלטה', 'ptt', 'rec', 'voice', 'audio', 'recording'],
    ['וידאו', 'vid', 'video', 'mov'],
    ['תמונה', 'img', 'dsc', 'photo', 'image', 'pic'],
    ['חתונה', 'חופה', 'wedding'],
    ['יומולדת', 'יומהולדת', 'birthday', 'bday'],
    ['שיר', 'שירים', 'מוזיקה', 'זמר', 'song', 'music'],
    ['מתכון', 'מתכונים', 'recipe'],
    ['טיול', 'טיולים', 'trip'],
    ['חג', 'חגים', 'פסח', 'סדר', 'ראש השנה', 'סוכות', 'חנוכה', 'פורים', 'שבועות'],
    ['בית ספר', 'ביס', 'כיתה'],
    ['גן', 'גנון', 'גן ילדים'],
  ].map(g => g.map(norm));
  const STOP = new Set(['של', 'את', 'עם', 'על', 'אני', 'רוצה', 'רציתי', 'תמצא', 'תמצאי', 'לי', 'מה', 'איפה', 'יש', 'זה', 'הזה', 'ה', 'ו', 'שלי', 'כל', 'בבקשה', 'תראה', 'תראי', 'להראות', 'לחפש', 'חפש', 'חפשי', 'the', 'a', 'my', 'of'].map(norm));
  const MONTHS = ['ינואר', 'פברואר', 'מרץ', 'אפריל', 'מאי', 'יוני', 'יולי', 'אוגוסט', 'ספטמבר', 'אוקטובר', 'נובמבר', 'דצמבר'].map(norm);
  const MONTH_ALT = { [norm('מרס')]: 2 };
  const PREFIX = 'והבלמשכ';

  const typeOf = t => Object.keys(TYPE_WORDS).find(k => TYPE_WORDS[k].map(norm).includes(t));
  const stripVariants = t => {
    const out = [t];
    if (t.length >= 3 && PREFIX.includes(t[0])) {
      out.push(t.slice(1));
      if (t.length >= 4 && 'הבלמכש'.includes(t[1])) out.push(t.slice(2));
    }
    return out;
  };

  /* ---------- מרחק עריכה (כולל החלפת שתי אותיות סמוכות) ---------- */
  function dist(a, b, max) {
    if (Math.abs(a.length - b.length) > max) return max + 1;
    const d = Array.from({ length: a.length + 1 }, (_, i) => [i]);
    for (let j = 1; j <= b.length; j++) d[0][j] = j;
    for (let i = 1; i <= a.length; i++) {
      let rowMin = Infinity;
      for (let j = 1; j <= b.length; j++) {
        const c = a[i - 1] === b[j - 1] ? 0 : 1;
        d[i][j] = Math.min(d[i - 1][j] + 1, d[i][j - 1] + 1, d[i - 1][j - 1] + c);
        if (i > 1 && j > 1 && a[i - 1] === b[j - 2] && a[i - 2] === b[j - 1]) d[i][j] = Math.min(d[i][j], d[i - 2][j - 2] + 1);
        rowMin = Math.min(rowMin, d[i][j]);
      }
      if (rowMin > max) return max + 1;
    }
    return d[a.length][b.length];
  }

  /* ---------- תאריכים ---------- */
  const DAY = 864e5;
  const startOf = d => new Date(d.getFullYear(), d.getMonth(), d.getDate()).getTime();
  function parseDate(tokens, now = new Date()) {
    const used = new Set(); let pred = null, label = '';
    const today = startOf(now);
    const set = (p, l, ...idx) => { pred = p; label = l; idx.forEach(i => used.add(i)); };
    tokens.forEach((t, i) => {
      const next = tokens[i + 1] || '', prev = tokens[i - 1] || '';
      const last = /^(שעבר|שעברה|הקודם|הקודמת|קודם)$/.test(next);
      const lastIdx = last ? [i + 1] : [];
      const before = prev === 'לפני' ? [i - 1] : [];
      const bare = stripVariants(t);
      if (bare.includes('היומ') || t === 'היומ') set(d => d >= today, 'היום', i);
      else if (bare.includes('אתמול')) set(d => d >= today - DAY && d < today, 'אתמול', i);
      else if (bare.includes('שלשומ')) set(d => d >= today - 2 * DAY && d < today - DAY, 'שלשום', i);
      else if (bare.some(b => b === 'שבוע' || b === 'השבוע')) {
        if (last || before.length) set(d => d >= today - 14 * DAY && d < today - 6 * DAY, 'שבוע שעבר', i, ...lastIdx, ...before);
        else set(d => d >= today - 7 * DAY, 'השבוע', i);
      } else if (bare.some(b => b === 'חודש' || b === 'החודש')) {
        const m = new Date(now.getFullYear(), now.getMonth() - (last || before.length ? 1 : 0), 1).getTime();
        const e = new Date(now.getFullYear(), now.getMonth() + (last || before.length ? 0 : 1), 1).getTime();
        set(d => d >= m && d < e, last || before.length ? 'חודש שעבר' : 'החודש', i, ...lastIdx, ...before);
      } else if (bare.some(b => b === 'שנה' || b === 'השנה')) {
        const y = now.getFullYear() - (last || before.length ? 1 : 0);
        set(d => new Date(d).getFullYear() === y, String(y), i, ...lastIdx, ...before);
      } else {
        const mi = bare.map(b => MONTHS.indexOf(b) >= 0 ? MONTHS.indexOf(b) : (MONTH_ALT[b] ?? -1)).find(x => x >= 0);
        if (mi !== undefined) {
          const yTok = /^(19|20)\d\d$/.test(next) ? +next : null;
          set(d => { const x = new Date(d); return x.getMonth() === mi && (!yTok || x.getFullYear() === yTok); },
            MONTHS[mi] + (yTok ? ' ' + yTok : ''), i, ...(yTok ? [i + 1] : []));
        } else if (/^(19|20)\d\d$/.test(t) && !used.has(i)) {
          const y = +t; if (!pred) set(d => new Date(d).getFullYear() === y, String(y), i);
        }
      }
    });
    return { pred, label, used };
  }
  // תאריך מתוך שם הקובץ: VID-20240512-WA0001, IMG_20231225_101010, 2024-05-12
  function dateFromName(name) {
    const m = name.match(/(19|20)(\d\d)[-_.]?(0[1-9]|1[0-2])[-_.]?(0[1-9]|[12]\d|3[01])/);
    return m ? new Date(+(m[1] + m[2]), +m[3] - 1, +m[4]).getTime() : 0;
  }

  /* ---------- אינדקס ---------- */
  function index(items) {
    return items.map(it => {
      const base = (it.name || '').replace(/\.[^.]+$/, '');
      const nameT = toks((it.title || '') + (it.title === base ? '' : ' ' + base));
      const folderT = (it.path || []).slice(0, -1).flatMap(toks);
      const joined = nameT.join('');
      return { it, nameT, folderT, joined, jskel: skel(joined), when: dateFromName(it.name) || it.date || 0 };
    });
  }

  /* ---------- ציון של מילה אחת מול מילה אחת ---------- */
  function wordScore(q, t, single) {
    if (t === q) return 10;
    if (t.startsWith(q) && (q.length >= 2 || single)) return q.length === 1 ? 5 : 8.5;
    if (q.length >= 3 && t.includes(q)) return 6;
    const sq = skel(q), st = skel(t);
    if (sq.length >= 2 && sq === st) return 7.5;
    const max = q.length >= 7 ? 2 : q.length >= 4 ? 1 : 0;
    if (max) {
      const dd = dist(q, t, max); if (dd <= max) return 6 - dd;
      if (t.length > q.length) { const dp = dist(q, t.slice(0, q.length), q.length >= 5 ? 1 : 0); if (dp === 0 || (q.length >= 5 && dp <= 1)) return 4; }
    }
    return 0;
  }
  function tokenScore(alts, e, single) {
    let best = 0;
    for (const a of alts) for (const q of stripVariants(a)) {
      const pen = q === a ? 0 : 0.5;
      for (const t of e.nameT) for (const tv of stripVariants(t)) best = Math.max(best, wordScore(q, tv, single) - pen - (tv === t ? 0 : 0.3));
      for (const t of e.folderT) best = Math.max(best, wordScore(q, t, single) * 0.7 - pen);
      if (q.length >= 3 && e.joined.includes(q)) best = Math.max(best, 7 - pen);
      const sq = skel(q); if (sq.length >= 3 && e.jskel.includes(sq)) best = Math.max(best, 6 - pen);
    }
    return best >= 3.5 ? best : 0;
  }

  /* ---------- החיפוש עצמו ---------- */
  function run(idx, raw, opts) {
    const all = toks(raw);
    const types = new Set(); const words = [];
    const { pred, label, used } = parseDate(all, opts.now);
    all.forEach((t, i) => {
      if (used.has(i) || STOP.has(t)) return;
      const ty = typeOf(t) || stripVariants(t).map(typeOf).find(Boolean);
      if (ty) { types.add(ty); return; }
      words.push(t);
    });
    // כל מילה מקבלת גם את המילים הנרדפות שלה
    const groups = words.map(w => {
      const alts = new Set([w]);
      SYNONYMS.forEach(g => { if (g.some(s => s === w || stripVariants(w).includes(s) || (w.length >= 4 && dist(w, s, 1) <= 1))) g.forEach(s => alts.add(s.replace(/ /g, ''))); });
      return [...alts];
    });
    const pool = idx.filter(e => (!types.size || types.has(e.it.kind)) && (!pred || pred(e.when)));
    let exact = [], partial = [];
    for (const e of pool) {
      if (!groups.length) { exact.push({ e, s: 0 }); continue; }
      const sc = groups.map(g => tokenScore(g, e, all.length === 1));
      const hit = sc.filter(Boolean).length;
      const s = sc.reduce((a, b) => a + b, 0);
      if (hit === groups.length) exact.push({ e, s }); else if (hit) partial.push({ e, s: s * hit / groups.length });
    }
    const sorter = (a, b) => b.s - a.s || b.e.when - a.e.when;
    const res = exact.length ? exact.sort(sorter) : partial.sort(sorter);
    const score = res.reduce((a, r) => a + r.s, 0) + res.length;
    return { results: res.map(r => r.e.it), partial: !exact.length && !!partial.length, types: [...types], dateLabel: label, words, score };
  }

  function search(idx, raw, opts = {}) {
    raw = (raw || '').trim();
    if (!raw) return { results: idx.map(e => e.it), types: [], dateLabel: '', words: [], fixed: '' };
    const main = run(idx, raw, opts);
    // אם נכתב באנגלית בטעות (או להפך), מנסה גם את ההמרה ובוחר מה שמוצא יותר
    const alt = latinShare(raw) > 0.6 ? swap(raw, EN, HE) : latinShare(raw) < 0.2 ? swap(raw, HE, EN) : '';
    if (alt && alt !== raw) {
      const other = run(idx, alt, opts);
      if (other.results.length && (!main.results.length || (main.partial && !other.partial) || other.score > main.score * 1.5))
        return { ...other, fixed: alt };
    }
    return { ...main, fixed: '' };
  }

  return { index, search, norm, dateFromName, TYPE_WORDS };
})();
if (typeof module !== 'undefined') module.exports = SMART;
