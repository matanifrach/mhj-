// יצירת קישור תשלום מקדמה ב-PayPlus לכל הזמנה.
// ההגדרות נשמרות במשתני סביבה בנטליפיי (Site configuration > Environment variables):
//   PAYPLUS_API_KEY, PAYPLUS_SECRET_KEY, PAYPLUS_PAGE_UID
//   PAYPLUS_ENV = staging (סביבת בדיקות) או production (אמיתי). ברירת מחדל: staging
// כל עוד המשתנים לא מוגדרים, האתר ממשיך לעבוד בלי תשלום (הזמנה + וואטסאפ).

const DEPOSIT = 300; // סכום המקדמה בשקלים. נקבע כאן בשרת ולא בדפדפן
const API = {
  staging: 'https://restapidev.payplus.co.il/api/v1.0',
  production: 'https://restapi.payplus.co.il/api/v1.0',
};

const cfg = () => {
  const e = process.env;
  const ok = !!(e.PAYPLUS_API_KEY && e.PAYPLUS_SECRET_KEY && e.PAYPLUS_PAGE_UID);
  return { ok, env: e.PAYPLUS_ENV === 'production' ? 'production' : 'staging', e };
};
const json = (body, status = 200) =>
  new Response(JSON.stringify(body), { status, headers: { 'Content-Type': 'application/json; charset=utf-8', 'Cache-Control': 'no-store' } });
const clean = (v, max = 120) => String(v ?? '').replace(/[\u0000-\u001f<>]/g, ' ').trim().slice(0, max);

export default async (req) => {
  const c = cfg();
  // הדפדפן שואל אם התשלום פעיל, כדי להציג את הכפתור הנכון
  if (req.method === 'GET') return json({ enabled: c.ok, deposit: DEPOSIT });
  if (req.method !== 'POST') return json({ error: 'method' }, 405);
  if (!c.ok) return json({ enabled: false }, 503);

  let b;
  try { b = await req.json(); } catch { return json({ error: 'bad-json' }, 400); }
  const d = {
    id: clean(b.bookingId, 40), workshop: clean(b.workshop, 80), date: clean(b.date, 20),
    participants: clean(b.participants, 6), name: clean(b.name, 80), phone: clean(b.phone, 30), email: clean(b.email, 120),
  };
  if (!d.id || !d.workshop || !d.name || !d.phone || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(d.email)) return json({ error: 'missing-fields' }, 400);

  const site = (process.env.URL || new URL(req.url).origin).replace(/\/$/, '');
  const body = {
    payment_page_uid: c.e.PAYPLUS_PAGE_UID,
    amount: DEPOSIT,
    currency_code: 'ILS',
    charge_method: 1,
    language_code: 'he',
    sendEmailApproval: true,
    sendEmailFailure: false,
    refURL_success: `${site}/paid.html`,
    refURL_failure: `${site}/pay-failed.html`,
    refURL_cancel: `${site}/`,
    refURL_callback: `${site}/.netlify/functions/payplus-callback`,
    more_info: d.id,
    more_info_2: d.workshop,
    more_info_3: `${d.date} | ${d.participants} משתתפים`,
    customer: { customer_name: d.name, email: d.email, phone: d.phone },
    items: [{ name: `מקדמה לסדנה: ${d.workshop}`, price: DEPOSIT, quantity: 1 }],
  };

  try {
    const r = await fetch(`${API[c.env]}/PaymentPages/generateLink`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', 'api-key': c.e.PAYPLUS_API_KEY, 'secret-key': c.e.PAYPLUS_SECRET_KEY },
      body: JSON.stringify(body),
    });
    const out = await r.json().catch(() => ({}));
    const link = out?.data?.payment_page_link;
    if (!r.ok || out?.results?.status !== 'success' || !link) {
      console.error('PayPlus generateLink failed', r.status, JSON.stringify(out?.results || out).slice(0, 500));
      return json({ error: 'payplus' }, 502);
    }
    return json({ url: link });
  } catch (err) {
    console.error('PayPlus request error', err);
    return json({ error: 'network' }, 502);
  }
};
