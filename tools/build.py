# -*- coding: utf-8 -*-
"""يبني صفحات المقالات وخريطة الموقع وملف RSS ويحدّث قايمة «أحدث المقالات» في الصفحة الرئيسية."""
import os, re, json, html, sys, urllib.parse
sys.path.insert(0, os.path.dirname(__file__))
from content import ARTICLES, SITE, DATE

ROOT = os.path.abspath(os.path.join(os.path.dirname(__file__), '..'))
MONTHS = ["يناير","فبراير","مارس","أبريل","مايو","يونيو","يوليو","أغسطس","سبتمبر","أكتوبر","نوفمبر","ديسمبر"]
def ar_date(d):
    y, m, dd = d.split('-'); return "%d %s %s" % (int(dd), MONTHS[int(m)-1], y)
def esc(s): return html.escape(s, quote=True)
def words(h): return len(re.sub(r'<[^>]+>', ' ', h).split())
def read_min(a):
    n = words(a['body']) + sum(words(q)+words(r) for q, r in a['faq'])
    return max(1, round(n / 180))
def url_of(slug): return "%s/articles/%s" % (SITE, slug)
def cta_href(q):
    return "/" + (("?" + urllib.parse.urlencode(q, quote_via=urllib.parse.quote)) if q else "")

def add_ids(body):
    toc, n = [], [0]
    def rep(m):
        n[0] += 1; i = "s%d" % n[0]; toc.append((i, m.group(1)))
        return '<h2 id="%s">%s</h2>' % (i, m.group(1))
    return re.sub(r'<h2>(.*?)</h2>', rep, body, flags=re.S), toc

HEAD_COMMON = """<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<meta name="theme-color" content="#2D6A3E">
<link rel="icon" href="/icon-192.png" type="image/png">
<link rel="apple-touch-icon" href="/icon-192.png">
<link rel="manifest" href="/manifest.webmanifest">
<link rel="alternate" type="application/rss+xml" title="مقالات حراث" href="/feed.xml">
<link rel="preconnect" href="https://fonts.googleapis.com">
<link rel="stylesheet" href="https://fonts.googleapis.com/css2?family=Cairo:wght@400;600;800&display=swap">
<link rel="stylesheet" href="/articles/article.css">"""

HEADER = """<a class="skip" href="#main">تخطَّ إلى المحتوى</a>
<header class="top"><div class="wrap">
<a class="brand" href="/"><span class="mark" aria-hidden="true">ح</span>حراث</a>
<nav aria-label="التنقل الرئيسي"><a href="/articles">المقالات</a><a class="btn" href="/">افتح التطبيق</a></nav>
</div></header>"""

FOOTER = """<footer class="foot"><div class="wrap">
<p><strong>حراث</strong> وكيل ذكي يربط المزارع بأصحاب المعدات الزراعية للإيجار في مصر.</p>
<p><a href="/">الرئيسية</a> · <a href="/articles">المقالات</a> · <a href="/feed.xml">RSS</a></p>
</div></footer>"""

def article_page(a):
    url = url_of(a['slug']); body, toc = add_ids(a['body']); rm = read_min(a)
    img = "%s/articles/img/%s.png" % (SITE, a['slug'])
    title_tag = "%s | حراث" % a['title']
    ld = [{
      "@context": "https://schema.org", "@type": "Article", "headline": a['title'], "description": a['description'],
      "inLanguage": "ar", "datePublished": DATE, "dateModified": DATE, "mainEntityOfPage": {"@type": "WebPage", "@id": url},
      "image": [img], "keywords": ", ".join(a['keywords']), "articleSection": a['category'],
      "author": {"@type": "Organization", "name": "فريق حراث", "url": SITE + "/"},
      "publisher": {"@type": "Organization", "name": "حراث", "url": SITE + "/", "logo": {"@type": "ImageObject", "url": SITE + "/icon-512.png"}}},
      {"@context": "https://schema.org", "@type": "BreadcrumbList", "itemListElement": [
        {"@type": "ListItem", "position": 1, "name": "الرئيسية", "item": SITE + "/"},
        {"@type": "ListItem", "position": 2, "name": "المقالات", "item": SITE + "/articles"},
        {"@type": "ListItem", "position": 3, "name": a['title'], "item": url}]}]
    jsonld = "\n".join('<script type="application/ld+json">%s</script>' % json.dumps(x, ensure_ascii=False) for x in ld)
    by = {x['slug']: x for x in ARTICLES}
    summary = "".join("<li>%s</li>" % esc(s) for s in a['summary'])
    toc_html = "".join('<li><a href="#%s">%s</a></li>' % (i, t) for i, t in toc)
    faq = "".join("<details><summary>%s</summary><p>%s</p></details>" % (esc(q), esc(r)) for q, r in a['faq'])
    src = "".join('<li><a href="%s" target="_blank" rel="noopener">%s</a> <span class="dom">(%s)</span></li>' % (esc(s['url']), esc(s['title']), esc(s['site'])) for s in a['sources'])
    rel = "".join('<li><a href="/articles/%s">%s</a></li>' % (s, esc(by[s]['title'])) for s in a['related'])
    return """<!DOCTYPE html>
<html lang="ar" dir="rtl">
<head>
%s
<title>%s</title>
<meta name="description" content="%s">
<meta name="keywords" content="%s">
<link rel="canonical" href="%s">
<meta name="robots" content="index,follow,max-image-preview:large">
<meta property="og:type" content="article">
<meta property="og:site_name" content="حراث">
<meta property="og:locale" content="ar_AR">
<meta property="og:title" content="%s">
<meta property="og:description" content="%s">
<meta property="og:url" content="%s">
<meta property="og:image" content="%s">
<meta property="article:published_time" content="%s">
<meta property="article:modified_time" content="%s">
<meta property="article:section" content="%s">
<meta name="twitter:card" content="summary_large_image">
<meta name="twitter:title" content="%s">
<meta name="twitter:description" content="%s">
<meta name="twitter:image" content="%s">
%s
</head>
<body>
%s
<main id="main" class="wrap art">
<nav class="crumbs" aria-label="مسار التصفح"><a href="/">الرئيسية</a> › <a href="/articles">المقالات</a> › <span>%s</span></nav>
<article>
<header>
<p class="cat">%s</p>
<h1>%s</h1>
<p class="meta">نُشر في %s · آخر تحديث %s · قراءة %d دقائق · فريق حراث</p>
</header>
<aside class="box sum" aria-label="الخلاصة"><h2 class="h">الخلاصة</h2><ul>%s</ul></aside>
<nav class="box toc" aria-label="محتويات المقال"><details><summary>محتويات المقال</summary><ol>%s</ol></details></nav>
<div class="content">%s</div>
<section aria-labelledby="faq"><h2 id="faq">أسئلة شائعة</h2>%s</section>
<aside class="cta"><p>%s</p><a class="btn" href="%s">افتح حراث</a></aside>
<section aria-labelledby="src"><h2 id="src">المصادر</h2><ol class="src">%s</ol>
<p class="small">الأرقام المذكورة منقولة من المصادر أعلاه بصياغتنا، وتتغير الأسعار والتوصيات من موسم لآخر. راجع المرشد الزراعي ومديرية الزراعة في منطقتك قبل اتخاذ قرارك.</p></section>
<section aria-labelledby="rel"><h2 id="rel">اقرأ أيضًا</h2><ul class="rel">%s</ul></section>
<p class="small about">أُعدّ هذا المحتوى بمساعدة الذكاء الاصطناعي اعتمادًا على المصادر المذكورة، ثم روجع مقابلها. إن وجدت معلومة تحتاج تصحيحًا فنرجو إبلاغنا لنحدّثها.</p>
</article>
</main>
%s
</body>
</html>
""" % (HEAD_COMMON, esc(title_tag), esc(a['description']), esc("، ".join(a['keywords'])), url,
       esc(a['title']), esc(a['description']), url, img, DATE, DATE, esc(a['category']),
       esc(a['title']), esc(a['description']), img, jsonld, HEADER, esc(a['title']),
       esc(a['category']), esc(a['title']), ar_date(DATE), ar_date(DATE), rm, summary, toc_html, body, faq,
       esc(a['cta_text']), esc(cta_href(a['cta_query'])), src, rel, FOOTER)

def index_page():
    cards = "".join("""<article class="card"><p class="cat">%s</p><h2><a href="/articles/%s">%s</a></h2><p>%s</p><p class="meta">%s · قراءة %d دقائق</p></article>""" %
        (esc(a['category']), a['slug'], esc(a['title']), esc(a['description']), ar_date(DATE), read_min(a)) for a in ARTICLES)
    ld = {"@context": "https://schema.org", "@type": "CollectionPage", "name": "مقالات حراث", "url": SITE + "/articles", "inLanguage": "ar",
          "hasPart": [{"@type": "Article", "headline": a['title'], "url": url_of(a['slug'])} for a in ARTICLES]}
    title = "مقالات حراث: دليل المعدات الزراعية والإيجار في مصر"
    desc = "مقالات عملية للمزارع وصاحب المعدة في مصر: التسوية بالليزر، مواعيد زراعة القمح، تأجير الجرارات والحصادات، وأسعار وخطوات واضحة من مصادر موثوقة."
    return """<!DOCTYPE html>
<html lang="ar" dir="rtl">
<head>
%s
<title>%s</title>
<meta name="description" content="%s">
<link rel="canonical" href="%s/articles">
<meta name="robots" content="index,follow,max-image-preview:large">
<meta property="og:type" content="website"><meta property="og:site_name" content="حراث"><meta property="og:locale" content="ar_AR">
<meta property="og:title" content="%s"><meta property="og:description" content="%s"><meta property="og:url" content="%s/articles">
<meta property="og:image" content="%s/og-default.png"><meta name="twitter:card" content="summary_large_image">
<script type="application/ld+json">%s</script>
</head>
<body>
%s
<main id="main" class="wrap">
<nav class="crumbs" aria-label="مسار التصفح"><a href="/">الرئيسية</a> › <span>المقالات</span></nav>
<h1>مقالات حراث</h1>
<p class="lead">أدلة عملية مبنية على مصادر رسمية وبحثية، لمساعدة المزارع وصاحب المعدة على اتخاذ قرارات أفضل.</p>
<div class="cards">%s</div>
</main>
%s
</body>
</html>
""" % (HEAD_COMMON, esc(title), esc(desc), SITE, esc(title), esc(desc), SITE, SITE, json.dumps(ld, ensure_ascii=False), HEADER, cards, FOOTER)

def sitemap():
    urls = [(SITE + "/", DATE, "1.0"), (SITE + "/articles", DATE, "0.9")] + [(url_of(a['slug']), DATE, "0.8") for a in ARTICLES]
    items = "".join("<url><loc>%s</loc><lastmod>%s</lastmod><priority>%s</priority></url>\n" % (u, d, p) for u, d, p in urls)
    return '<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n%s</urlset>\n' % items

def feed():
    items = "".join("<item><title>%s</title><link>%s</link><guid>%s</guid><pubDate>Sun, 29 Nov 2026 09:00:00 +0000</pubDate><description>%s</description></item>\n" %
        (esc(a['title']), url_of(a['slug']), url_of(a['slug']), esc(a['description'])) for a in ARTICLES)
    return '<?xml version="1.0" encoding="UTF-8"?>\n<rss version="2.0"><channel><title>مقالات حراث</title><link>%s/articles</link><description>أدلة عملية عن المعدات الزراعية والإيجار في مصر</description><language>ar</language>\n%s</channel></rss>\n' % (SITE, items)

def latest_block():
    lis = "".join('<li><a href="/articles/%s">%s</a></li>' % (a['slug'], esc(a['title'])) for a in ARTICLES[:4])
    return '<div class="latestwrap"><details class="latest"><summary>📰 أحدث المقالات</summary><ul>%s</ul><a class="all" href="/articles">كل المقالات ›</a></details></div>' % lis

def list_js():
    arr = [{"t": a['title'], "u": "/articles/" + a['slug']} for a in ARTICLES]
    return "/* قايمة المقالات للقايمة الجانبية (بتتولّد تلقائيًا من tools/build.py) */\nvar ARTICLES_LIST = %s;\n" % json.dumps(arr, ensure_ascii=False)

def write(path, s):
    full = os.path.join(ROOT, path); os.makedirs(os.path.dirname(full), exist_ok=True)
    open(full, 'w', encoding='utf-8').write(s)

if __name__ == '__main__':
    for a in ARTICLES: write("articles/%s.html" % a['slug'], article_page(a))
    write("articles/index.html", index_page())
    write("articles/list.js", list_js())
    write("sitemap.xml", sitemap()); write("feed.xml", feed())
    write("robots.txt", "User-agent: *\nAllow: /\n\nSitemap: %s/sitemap.xml\n" % SITE)
    p = os.path.join(ROOT, "index.html"); s = open(p, encoding='utf-8').read()
    s = re.sub(r'<!--LATEST-START-->.*?<!--LATEST-END-->', '<!--LATEST-START-->' + latest_block() + '<!--LATEST-END-->', s, flags=re.S)
    open(p, 'w', encoding='utf-8').write(s)
    print("built", len(ARTICLES), "articles")
