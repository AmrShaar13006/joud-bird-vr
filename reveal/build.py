# Build the reveal page two ways from src/index.html:
#   site/   hosted copy for reveal.talaatna-joud.com (assets as files + offline service worker)
#   dist/   one self-contained HTML file (offline backup, opens from disk)
import base64
import hashlib
import json
import pathlib
import re
import shutil

ROOT = pathlib.Path(__file__).parent
src = (ROOT / 'src/index.html').read_text()
ASSETS = ROOT / 'site/assets'
fonts = {f.stem: base64.b64encode(f.read_bytes()).decode() for f in (ASSETS / 'fonts').glob('*.woff2')}
art = {f.stem: base64.b64encode(f.read_bytes()).decode() for f in (ASSETS / 'art').glob('*.webp')}
qr = (ROOT / 'src/qr.svg').read_text()

# 1. single-file backup
one = re.sub(r'\{\{FONT_(\w+)\}\}', lambda m: fonts[m.group(1)], src)
one = re.sub(r'\{\{ART_(\w+)\}\}', lambda m: art[m.group(1)], one)
one = one.replace('{{QR}}', qr)
assert '{{' not in one, re.findall(r'\{\{\w+\}\}', one)
(ROOT / 'dist').mkdir(exist_ok=True)
(ROOT / 'dist/tahaddi-al-usfoura-show.html').write_text(one)
(ROOT / 'dist/index.html').write_text(one)
print('dist/tahaddi-al-usfoura-show.html', len(one) // 1024, 'KB')

# 2. hosted site
site = ROOT / 'site'
used_fonts = set(re.findall(r'\{\{FONT_(\w+)\}\}', src))
used_art = set(re.findall(r'\{\{ART_(\w+)\}\}', src))
files = []
for k in sorted(used_fonts):
    files.append(f'assets/fonts/{k}.woff2')
for k in sorted(used_art):
    files.append(f'assets/art/{k}.webp')
html = re.sub(r'url\(data:font/woff2;base64,\{\{FONT_(\w+)\}\}\)', r'url(assets/fonts/\1.woff2)', src)
html = re.sub(r'data:image/webp;base64,\{\{ART_(\w+)\}\}', r'assets/art/\1.webp', html)
html = html.replace('{{QR}}', qr)
html = html.replace('<meta name="robots"', '<link rel="icon" type="image/png" href="favicon.png">\n<meta name="robots"', 1)
assert '{{' not in html and 'base64,' not in html
(site / 'index.html').write_text(html)
files.append('index.html')

digest = hashlib.sha1(b''.join((site / f).read_bytes() for f in sorted(files))).hexdigest()[:10]
sw = f"""// Offline cache for the reveal screen. Never caches /api/ (live data stays live).
const CACHE = 'reveal-{digest}';
const CORE = {json.dumps(['./'] + sorted(files))};
self.addEventListener('install', (e) => {{
  e.waitUntil(caches.open(CACHE).then((c) => c.addAll(CORE)).then(() => self.skipWaiting()));
}});
self.addEventListener('activate', (e) => {{
  e.waitUntil(caches.keys()
    .then((ks) => Promise.all(ks.filter((k) => k !== CACHE).map((k) => caches.delete(k))))
    .then(() => self.clients.claim()));
}});
self.addEventListener('fetch', (e) => {{
  const url = new URL(e.request.url);
  if (e.request.method !== 'GET' || url.origin !== location.origin || url.pathname.startsWith('/api/')) return;
  if (e.request.mode === 'navigate') {{
    // network first (fresh page when online), cached page when offline
    e.respondWith(fetch(e.request).then((r) => {{
      const copy = r.clone(); caches.open(CACHE).then((c) => c.put('./', copy)); return r;
    }}).catch(() => caches.match('./')));
    return;
  }}
  e.respondWith(caches.match(e.request).then((hit) => hit || fetch(e.request)));
}});
"""
(site / 'sw.js').write_text(sw)
(site / 'robots.txt').write_text('User-agent: *\nDisallow: /\n')
total = sum(p.stat().st_size for p in site.rglob('*') if p.is_file())
print('site/', len(files) + 2, 'files,', total // 1024, 'KB, cache', digest)
