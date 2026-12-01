# -*- coding: utf-8 -*-
"""فحص جودة: عناوين، أوصاف، JSON-LD، روابط داخلية، خريطة الموقع، وأرقام الدراسة."""
import os, re, json, sys
ROOT = os.path.abspath(os.path.join(os.path.dirname(__file__), '..'))
sys.path.insert(0, os.path.dirname(__file__))
from content import ARTICLES, SITE
errs = []; ok = []
def E(m): errs.append(m)
def path_for(href):
    h = href.split('#')[0].split('?')[0]
    if not h or h.startswith(('http://', 'https://', 'mailto:', 'tel:')): return True
    if h == '/': return os.path.exists(os.path.join(ROOT, 'index.html'))
    if h.startswith('/'):
        b = os.path.join(ROOT, h.lstrip('/'))
        return any(os.path.exists(x) for x in (b, b + '.html', os.path.join(b, 'index.html')))
    return True
files = ['articles/%s.html' % a['slug'] for a in ARTICLES] + ['articles/index.html']
for f in files:
    s = open(os.path.join(ROOT, f), encoding='utf-8').read()
    t = re.search(r'<title>(.*?)</title>', s, re.S).group(1)
    d = re.search(r'<meta name="description" content="(.*?)">', s).group(1)
    if len(t) > 75: E('%s: title too long (%d)' % (f, len(t)))
    if not (90 <= len(d) <= 170): E('%s: description length %d' % (f, len(d)))
    if len(re.findall(r'<h1[ >]', s)) != 1: E('%s: h1 count != 1' % f)
    if '<link rel="canonical"' not in s: E('%s: no canonical' % f)
    for m in re.findall(r'<script type="application/ld\+json">(.*?)</script>', s, re.S):
        try: json.loads(m)
        except Exception as e: E('%s: bad JSON-LD %s' % (f, e))
    for h in re.findall(r'href="([^"]+)"', s):
        if not path_for(h): E('%s: broken link %s' % (f, h))
    for h in re.findall(r'(?:src)="([^"]+)"', s):
        if h.startswith('/') and not path_for(h): E('%s: broken src %s' % (f, h))
    ids = re.findall(r'id="([^"]+)"', s)
    if len(ids) != len(set(ids)): E('%s: duplicate ids' % f)
    for a in re.findall(r'href="#([^"]+)"', s):
        if a not in ids: E('%s: dangling anchor #%s' % (f, a))
    if 'TODO' in s or 'lorem' in s.lower(): E('%s: placeholder text' % f)
    heads = re.findall(r'<h([1-4])', s)
    for i in range(1, len(heads)):
        if int(heads[i]) - int(heads[i-1]) > 1: E('%s: heading jump h%s->h%s' % (f, heads[i-1], heads[i]))
    if f.endswith('index.html') is False:
        if not os.path.exists(os.path.join(ROOT, 'articles/img/%s.png' % os.path.basename(f)[:-5])): E('%s: missing og image' % f)
sm = open(os.path.join(ROOT, 'sitemap.xml'), encoding='utf-8').read()
for a in ARTICLES:
    if SITE + '/articles/' + a['slug'] not in sm: E('sitemap missing ' + a['slug'])
rb = open(os.path.join(ROOT, 'robots.txt')).read()
if 'Sitemap:' not in rb: E('robots missing sitemap')
home = open(os.path.join(ROOT, 'index.html'), encoding='utf-8').read()
for need in ['<link rel="canonical"', 'og:image', 'application/ld+json', 'LATEST-START', '/articles/']:
    if need not in home: E('home missing ' + need)
# numbers from the Dakahlia study (checked against the paper itself)
def pct(a, b): return round((b - a) / a * 100, 1)
checks = [("wheat water", pct(2370, 1965), -17.1), ("wheat yield", pct(16.3, 18.6), 14.1), ("wheat net", pct(1458, 3030), 107.8),
          ("wheat total cost", pct(12118, 12386), 2.2), ("wheat revenue", pct(13576, 15416), 13.6), ("wheat mech cost", pct(1920, 2670), 39.1),
          ("rice yield", pct(3.5, 4.1), 17.1), ("rice net", pct(2396, 4257), 77.7), ("rice water", pct(8145, 6615), -18.8),
          ("seeder seed", pct(80.8, 60.4), -25.2), ("seeder yield", pct(16.3, 18), 10.4), ("seeder net", pct(1458, 2746), 88.3)]
for n, got, want in checks:
    if abs(got - want) > 0.15: E('number mismatch %s: computed %s vs paper %s' % (n, got, want))
print("ERRORS:" if errs else "QA PASSED", *errs, sep="\n")
