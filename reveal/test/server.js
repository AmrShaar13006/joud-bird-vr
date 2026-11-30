// Local harness: serves dist/index.html and runs api/entries.js against a fake Tally API.
const http = require('http'), fs = require('fs'), path = require('path');
process.env.TALLY_API_KEY = 'test-key'; process.env.REVEAL_TOKEN = 'joud';
const N = +(process.env.N || 180);
let live = Number(process.env.START || 40);
const names = ['سارة العتيبي','نورة القحطاني','فهد الدوسري','ريم الشمري','عبدالله الحربي','لمى الغامدي','محمد الزهراني','دانة المطيري','خالد السبيعي','جود العنزي'];
function fakeSubs() {
  const subs = [];
  for (let i = 0; i < Math.min(live, N); i++) {
    const g = [150000,175000,240000,98000,310000,212500,1000000,187000,205000,199000][i % 10] + i * 37;
    subs.push({ id: 's' + i, formId: 'kbEOrJ', isCompleted: true, submittedAt: new Date(Date.UTC(2026,10,30,17,0,0) + i*30000).toISOString(),
      responses: [
        { questionId: 'qN', answer: names[i % 10] + (i >= 10 ? ' ' + i : '') },
        { questionId: 'qP', answer: '+9665' + String(50000000 + (i === 5 ? 3 : i)).padStart(8, '0') },
        { questionId: 'qG', answer: g },
        { questionId: 'qC', answer: ['أوافق'] } ] });
  }
  // a duplicate phone later on (must be dropped), a junk guess
  subs.push({ id: 'dup', isCompleted: true, submittedAt: '2026-11-30T19:59:00Z', responses: [{ questionId: 'qN', answer: 'مكرر' }, { questionId: 'qP', answer: '+966550000003' }, { questionId: 'qG', answer: 203000 }] });
  subs.push({ id: 'bad', isCompleted: true, submittedAt: '2026-11-30T19:59:30Z', responses: [{ questionId: 'qN', answer: 'صفر' }, { questionId: 'qP', answer: '+966599999999' }, { questionId: 'qG', answer: 0 }] });
  return subs;
}
const realFetch = global.fetch;
global.fetch = async (url, opts) => {
  const u = new URL(url);
  if (u.hostname !== 'api.tally.so') return realFetch(url, opts);
  if (opts.headers.Authorization !== 'Bearer test-key') return new Response('{}', { status: 401 });
  const page = +u.searchParams.get('page'), limit = +u.searchParams.get('limit');
  const all = fakeSubs(), slice = all.slice((page - 1) * limit, page * limit);
  return new Response(JSON.stringify({ page, limit, hasMore: page * limit < all.length,
    questions: [{ id: 'qN', type: 'INPUT_TEXT', title: 'اسمك الكامل' }, { id: 'qP', type: 'INPUT_PHONE_NUMBER', title: 'رقم جوالك' }, { id: 'qG', type: 'INPUT_NUMBER', title: 'تخمينك لإجمالي إيرادات المبادرة' }, { id: 'qC', type: 'CHECKBOXES', title: 'تأكيد المشاركة' }],
    submissions: slice }), { status: 200, headers: { 'content-type': 'application/json' } });
};
const handler = require('../api/entries.js');
http.createServer(async (req, res) => {
  const u = new URL(req.url, 'http://x');
  if (u.pathname === '/api/entries') {
    if (process.env.DOWN === '1' || fs.existsSync('/tmp/reveal_down')) { res.writeHead(503); return res.end(); }
    live += 3; // new guesses keep arriving
    const shim = { status(c) { res.statusCode = c; return shim; }, json(o) { res.setHeader('content-type', 'application/json'); res.end(JSON.stringify(o)); }, end() { res.end(); }, setHeader: (k, v) => res.setHeader(k, v) };
    req.query = Object.fromEntries(u.searchParams);
    return handler(req, shim);
  }
  if (process.env.SITE === '1') { // serve the hosted build (site/) like Vercel would
    const types = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript', '.webp': 'image/webp', '.woff2': 'font/woff2', '.txt': 'text/plain' };
    let f = path.join(__dirname, '../site', u.pathname === '/' ? 'index.html' : decodeURIComponent(u.pathname));
    if (!f.startsWith(path.join(__dirname, '../site')) || !fs.existsSync(f)) {
      if (!path.extname(u.pathname) && !u.pathname.startsWith('/api/')) f = path.join(__dirname, '../site/index.html'); // same as the Vercel rewrite
      else { console.log('404', u.pathname); res.writeHead(404); return res.end(); }
    }
    res.setHeader('content-type', types[path.extname(f)] || 'application/octet-stream');
    return res.end(fs.readFileSync(f));
  }
  res.setHeader('content-type', 'text/html; charset=utf-8');
  res.end(fs.readFileSync(path.join(__dirname, '../dist/index.html')));
}).listen(8787, () => console.log('http://localhost:8787'));
