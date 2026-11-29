// GET /api/entries: the guessing contest's entries for the big-screen reveal page.
// Reads the Tally form's submissions with the server-side API key and returns only what the
// screen needs: first-come entry per phone number, name, guess, time, last 2 phone digits.
// The phone number itself and the API key never leave this function.
//
// Environment variables (set in Vercel → Project → Settings → Environment Variables):
//   TALLY_API_KEY  (required)  Tally → Settings → API keys
//   REVEAL_TOKEN   (required)  any passphrase; the reveal page sends it as x-reveal-token
//   TALLY_FORM_ID  (optional)  default kbEOrJ (تحدي العصفورة)
//   CONTEST_START  (optional)  ISO date-time; earlier submissions (tests) are ignored.
//                              Default: just after Joud's two test entries (28 Nov 2026, 16:09 Riyadh).

const crypto = require('crypto');
const FORM_ID = process.env.TALLY_FORM_ID || 'kbEOrJ';
const CONTEST_START = process.env.CONTEST_START || '2026-11-28T13:10:00Z';
const START_MS = Date.parse(CONTEST_START);
const CACHE_MS = 8000; // Tally allows 100 requests a minute; one screen polls every 10 s
let cache = { at: 0, body: null };

function toLatin(s) {
  return String(s)
    .replace(/[٠-٩]/g, (d) => '٠١٢٣٤٥٦٧٨٩'.indexOf(d))
    .replace(/[۰-۹]/g, (d) => '۰۱۲۳۴۵۶۷۸۹'.indexOf(d));
}
function phoneKey(p) {
  let d = toLatin(p || '').replace(/\D/g, '');
  d = d.replace(/^00/, '');
  if (d.startsWith('966')) d = d.slice(3);
  return d.replace(/^0+/, '').slice(-9);
}
function amount(v) {
  if (typeof v === 'number') return v;
  const s = toLatin(v ?? '').replace(/[٬,\s]/g, '').replace(/٫/g, '.').replace(/[^\d.]/g, '');
  return s ? parseFloat(s) : NaN;
}

async function tallyPage(page) {
  const url = new URL(`https://api.tally.so/forms/${FORM_ID}/submissions`);
  url.searchParams.set('page', String(page));
  url.searchParams.set('limit', '500');
  url.searchParams.set('filter', 'completed');
  const r = await fetch(url, { headers: { Authorization: `Bearer ${process.env.TALLY_API_KEY}` } });
  if (!r.ok) throw new Error(`tally ${r.status}`);
  return r.json();
}

async function loadEntries() {
  const submissions = [];
  let questions = [];
  for (let page = 1; page <= 20; page++) {
    const j = await tallyPage(page);
    if (page === 1) questions = j.questions || [];
    submissions.push(...(j.submissions || []));
    if (!j.hasMore) break;
  }
  // Map questions by type first, then by title, so a renamed title doesn't break the screen.
  const byType = (t) => questions.find((q) => q.type === t);
  const byTitle = (...words) => questions.find((q) => words.some((w) => (q.title || '').includes(w)));
  const qName = byType('INPUT_TEXT') || byTitle('اسم');
  const qPhone = byType('INPUT_PHONE_NUMBER') || byTitle('جوال');
  const qGuess = byType('INPUT_NUMBER') || byTitle('تخمين');
  if (!qName || !qGuess) throw new Error('questions');

  const seen = new Map();
  const rows = submissions
    .filter((s) => s.isCompleted !== false)
    .filter((s) => !(Date.parse(s.submittedAt) < START_MS)) // tests before the contest opened
    .map((s) => {
      const ans = (q) => (q ? (s.responses || []).find((r) => r.questionId === q.id)?.answer : undefined);
      const phone = phoneKey(ans(qPhone));
      return {
        i: s.id,
        n: String(ans(qName) ?? '').replace(/\s+/g, ' ').trim().slice(0, 48),
        g: amount(ans(qGuess)),
        t: s.submittedAt,
        p: phone ? phone.slice(-2) : '',
        key: phone,
      };
    })
    .filter((e) => Number.isFinite(e.g) && e.g > 0)
    .sort((a, b) => Date.parse(a.t) - Date.parse(b.t));
  const out = [];
  for (const e of rows) {
    if (e.key) {
      if (seen.has(e.key)) continue; // one entry per phone: the earliest counts
      seen.set(e.key, true);
    }
    delete e.key;
    out.push(e);
  }
  return out;
}

function sameSecret(a, b) {
  const x = Buffer.from(String(a || '')), y = Buffer.from(String(b || ''));
  return x.length === y.length && crypto.timingSafeEqual(x, y);
}

module.exports = async (req, res) => {
  res.setHeader('Access-Control-Allow-Origin', '*');
  res.setHeader('Access-Control-Allow-Headers', 'x-reveal-token');
  res.setHeader('Access-Control-Allow-Methods', 'GET, OPTIONS');
  res.setHeader('Cache-Control', 'no-store');
  if (req.method === 'OPTIONS') return res.status(204).end();
  if (req.method !== 'GET') return res.status(405).json({ ok: false, error: 'method' });

  const token = req.headers['x-reveal-token'];
  if (!process.env.REVEAL_TOKEN || !process.env.TALLY_API_KEY) return res.status(500).json({ ok: false, error: 'config' });
  if (!sameSecret(token, process.env.REVEAL_TOKEN)) return res.status(401).json({ ok: false, error: 'token' });

  try {
    if (!cache.body || Date.now() - cache.at > CACHE_MS) {
      const entries = await loadEntries();
      cache = { at: Date.now(), body: { ok: true, count: entries.length, fetchedAt: new Date().toISOString(), entries } };
    }
    return res.status(200).json(cache.body);
  } catch (e) {
    console.error(e);
    if (cache.body) return res.status(200).json({ ...cache.body, stale: true });
    return res.status(502).json({ ok: false, error: 'tally' });
  }
};
