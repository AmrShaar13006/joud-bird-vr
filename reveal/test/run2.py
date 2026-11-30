# Edge cases: long winner name, offline at freeze, CSV import, test data, ties
import asyncio
from playwright.async_api import async_playwright
import os; OUT=os.path.join(os.path.dirname(os.path.abspath(__file__)),'..','shots')+'/'; os.makedirs(OUT, exist_ok=True)
async def main():
    async with async_playwright() as p:
        b = await p.chromium.launch(executable_path='/usr/bin/google-chrome')
        pg = await b.new_page(viewport={'width':1920,'height':1080})
        errs=[]; pg.on('pageerror', lambda e: errs.append(str(e)))
        await pg.goto('http://localhost:8787/'); await pg.evaluate("document.fonts.ready")
        # 1) CSV import (Tally CSV shape, with a duplicate phone, Arabic digits, commas, a tie)
        csv = '﻿Submission ID,Respondent ID,Submitted at,اسمك الكامل,رقم جوالك,تخمينك لإجمالي إيرادات المبادرة,"تأكيد المشاركة (أوافق على إعلان اسمي إذا فزت، وعلى تواصل جود معي على رقمي بخصوص الهدية)"\n' \
              'a1,r1,2026-11-30 17:01:00,عبدالرحمن بن عبدالعزيز الخالدي,+966551112233,"150,000",true\n' \
              'a2,r2,2026-11-30 17:02:00,نورة,0551112233,149000,true\n' \
              'a3,r3,2026-11-30 17:03:00,ريم,+966552223344,١٥٠٠٠٠,true\n' \
              'a4,r4,2026-11-30 17:00:30,سارة,+966553334455,150000,true\n' \
              'a5,r5,2026-11-30 17:04:00,فارغ,+966554445566,,true\n'
        await pg.click('label:has(input[value=csv]) span')
        await pg.fill('#paste', csv); await pg.wait_for_timeout(300)
        print('csv status:', await pg.inner_text('#dataStatus'))
        await pg.fill('#rev1','150000'); await pg.fill('#rev2','150000')
        r = await pg.evaluate("window.__reveal.S.entries.map(e=>[e.name,e.guess,e.tail])"); print('csv entries:', r)
        rk = await pg.evaluate("(()=>{window.__reveal.S.revenue=150000; return window.__reveal.ranking().map(e=>[e.name,e.diff])})()"); print('ranking (tie -> earliest):', rk)
        await pg.uncheck('#optCrowd'); await pg.uncheck('#optRev')
        await pg.click('#btnGo'); await pg.wait_for_timeout(800)
        for i in range(8):
            await pg.keyboard.press('Space'); await pg.wait_for_timeout(700)
        await pg.wait_for_timeout(1500)
        await pg.screenshot(path=OUT+'20_csv_winner_longname.png')
        print('screen:', await pg.evaluate("document.querySelector('.screen.on').id"), '| name:', await pg.inner_text('#winName'), '| exact class:', await pg.evaluate("document.querySelector('#s-win').className"))
        z = await pg.evaluate("[getComputedStyle(document.querySelector('#petals')).zIndex, getComputedStyle(document.querySelector('#winName')).zIndex]"); print('z:', z)
        # 2) live, then the server goes down at the freeze
        await pg.keyboard.press('Escape'); await pg.wait_for_timeout(200); await pg.keyboard.press('Escape'); await pg.wait_for_timeout(300)
        await pg.click('label:has(input[value=live]) span'); await pg.fill('#apiToken','joud'); await pg.click('#btnTest'); await pg.wait_for_timeout(1200)
        print('live status:', await pg.inner_text('#dataStatus'))
        await pg.check('#optCrowd'); await pg.check('#optRev')
        await pg.evaluate("sessionStorage.removeItem('reveal.pos')")
        await pg.click('#btnGo'); await pg.wait_for_timeout(1500)
        open('/tmp/reveal_down','w').write('1')
        await pg.wait_for_timeout(10500)
        print('live dot:', await pg.inner_text('#liveTxt'))
        await pg.screenshot(path=OUT+'21_wait_offline.png')
        await pg.keyboard.press('PageDown'); await pg.wait_for_timeout(17000)
        print('closed after offline freeze:', await pg.inner_text('#closedCount'), '| notice:', await pg.inner_text('#notice'))
        import os; os.remove('/tmp/reveal_down')
        # 3) reload mid-show resumes at the same step
        await pg.keyboard.press('PageDown'); await pg.wait_for_timeout(1000)
        await pg.reload(); await pg.wait_for_timeout(800)
        print('after reload, setup visible:', await pg.evaluate("document.body.classList.contains('setup')"), '| revenue kept:', await pg.evaluate("window.__reveal.S.revenue"))
        print('after reload, on screen:', await pg.evaluate("document.querySelector('.screen.on')?.id"))
        await pg.keyboard.press('Escape'); await pg.wait_for_timeout(200); await pg.keyboard.press('Escape'); await pg.wait_for_timeout(300)
        # 4) test data mode shows the badge
        await pg.click('label:has(input[value=test]) span'); await pg.wait_for_timeout(200)
        print('test status:', await pg.inner_text('#dataStatus'), '| badge class:', await pg.evaluate("document.body.className"))
        print('errors:', errs)
        await b.close()
asyncio.run(main())
