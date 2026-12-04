// PayPlus מדווח לכאן על כל עסקה (refURL_callback).
// הפונקציה בודקת שהדיווח אמיתי (חתימת HMAC עם המפתח הסודי) ורושמת את התשלום
// בטופס "payments" בנטליפיי, כך שלילך רואה ב-Forms מי שילם על איזו הזמנה.
import { createHmac, timingSafeEqual } from 'node:crypto';

const sign = (msg, key) => createHmac('sha256', key).update(msg).digest('base64');
const same = (a, b) => { const x = Buffer.from(a), y = Buffer.from(b); return x.length === y.length && timingSafeEqual(x, y); };

export const verify = (raw, parsed, headers, secret) => {
  const hash = headers.get('hash') || '';
  if (!secret || !hash || (headers.get('user-agent') || '') !== 'PayPlus') return false;
  // התיעוד מחשב את החתימה על JSON.stringify של הגוף; בודקים גם את הגוף הגולמי ליתר ביטחון
  return [raw, JSON.stringify(parsed)].some(m => m && same(sign(m, secret), hash));
};

export default async (req) => {
  if (req.method !== 'POST') return new Response('ok');
  const raw = await req.text();
  let p = {};
  try { p = JSON.parse(raw); } catch { p = Object.fromEntries(new URLSearchParams(raw)); }

  const verified = verify(raw, p, req.headers, process.env.PAYPLUS_SECRET_KEY);
  const t = p.transaction || {};
  const ok = String(t.status_code ?? p.status_code ?? '') === '000';
  const rec = {
    'form-name': 'payments',
    'booking-id': t.more_info ?? p.more_info ?? '',
    workshop: t.more_info_2 ?? p.more_info_2 ?? '',
    details: t.more_info_3 ?? p.more_info_3 ?? '',
    status: ok ? 'שולם' : `לא הושלם (${t.status_code ?? p.status_code ?? '?'})`,
    amount: String(t.amount ?? p.amount ?? ''),
    customer: p.data?.customer_name ?? p.customer_name ?? '',
    'transaction-uid': t.uid ?? p.transaction_uid ?? '',
    approval: t.approval_number ?? p.approval_num ?? '',
    verified: verified ? 'כן' : 'לא - לבדוק מול PayPlus',
  };
  if (!verified) console.warn('PayPlus callback not verified', rec['booking-id']);

  const site = (process.env.URL || new URL(req.url).origin).replace(/\/$/, '');
  try {
    await fetch(`${site}/`, { method: 'POST', headers: { 'Content-Type': 'application/x-www-form-urlencoded' }, body: new URLSearchParams(rec).toString() });
  } catch (err) { console.error('could not record payment', err); }
  return new Response('ok');
};
