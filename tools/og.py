import asyncio, sys, os
sys.path.insert(0,'/tmp/v4/tools')
from content import ARTICLES
from playwright.async_api import async_playwright
TPL = '''<html><body style="margin:0"><div style="width:1200px;height:630px;background:#2D6A3E;position:relative;overflow:hidden;font-family:Cairo,'Noto Naskh Arabic','Noto Sans Arabic','DejaVu Sans',Arial,sans-serif;direction:rtl;color:#fff">
<svg width="1200" height="630" style="position:absolute;inset:0" viewBox="0 0 1200 630"><g fill="none" stroke="#E6B422" stroke-opacity=".28" stroke-width="5"><path d="M0 470 Q300 410 600 470 T1200 470"/><path d="M0 520 Q300 460 600 520 T1200 520"/><path d="M0 570 Q300 510 600 570 T1200 570"/></g></svg>
<div style="position:absolute;top:56px;right:64px;display:flex;align-items:center;gap:20px"><div style="width:92px;height:92px;border-radius:50%;background:#E6B422;color:#2A2200;display:grid;place-items:center;font-size:62px;font-weight:800;padding-bottom:12px">ح</div><div style="font-size:54px;font-weight:800">حراث</div></div>
<div style="position:absolute;top:210px;right:64px;left:64px;font-size:__FS__px;font-weight:800;line-height:1.5">__TITLE__</div>
<div style="position:absolute;bottom:44px;right:64px;font-size:30px;color:#E6B422;font-weight:700">__SUB__</div></div></body></html>'''
async def main():
    async with async_playwright() as p:
        b = await p.chromium.launch(); pg = await b.new_page(viewport={'width':1200,'height':630})
        jobs = [("og-default.png", "تأجير المعدات الزراعية في مصر", "جرارات وحصادات وتسوية ليزر، ووكيل ذكي يفهمك بالعامية")]
        jobs += [("articles/img/%s.png" % a['slug'], a['title'], a['category']) for a in ARTICLES]
        for name, title, sub in jobs:
            fs = 66 if len(title) < 45 else 56
            await pg.set_content(TPL.replace('__FS__', str(fs)).replace('__TITLE__', title).replace('__SUB__', sub)); await pg.wait_for_timeout(150)
            await pg.screenshot(path='/tmp/v4/'+name)
        await b.close()
asyncio.run(main())
