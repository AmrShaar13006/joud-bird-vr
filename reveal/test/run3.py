# vMix presenter controls: dock buttons, debounce, URL commands, reload-safe resume, Esc guard.
import asyncio, os
from playwright.async_api import async_playwright
BASE = 'http://localhost:8787/'
OUT = os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', 'shots') + '/'
os.makedirs(OUT, exist_ok=True)
ok_all = True
def check(name, cond, extra=''):
    global ok_all
    ok_all &= bool(cond)
    print(('PASS ' if cond else 'FAIL ') + name, extra)

async def main():
    async with async_playwright() as p:
        b = await p.chromium.launch(executable_path='/usr/bin/google-chrome')
        pg = await b.new_page(viewport={'width': 1920, 'height': 1080})
        errs = []; pg.on('pageerror', lambda e: errs.append(str(e)))
        scr = lambda: pg.evaluate("document.querySelector('.screen.on')?.id")
        await pg.goto(BASE); await pg.evaluate('localStorage.clear(); sessionStorage.clear()'); await pg.reload()
        await pg.click('label:has(input[value=test]) span')
        await pg.click('#btnGo'); await pg.wait_for_timeout(900)          # no revenue on purpose
        check('show started on wait', await scr() == 's-wait')
        op = await pg.evaluate("getComputedStyle(document.querySelector('#dock')).opacity")
        check('dock hidden on air while idle', await pg.is_visible('#dock') and op == '0', f'(opacity {op})')
        # vMix may forward only presses (no hover): a bare press on the hidden dock just reveals it
        bare = "(sel => { const el = document.querySelector(sel); el.dispatchEvent(new PointerEvent('pointerdown', {bubbles: true})); el.click(); })"
        await pg.evaluate(bare + "('#dockNext2')"); await pg.wait_for_timeout(700)
        check('bare press on hidden dock only reveals it', await scr() == 's-wait' and await pg.evaluate("document.querySelector('#dock').classList.contains('awake')"), await scr())
        await pg.wait_for_timeout(3600)
        check('dock sleeps again after idle', await pg.evaluate("getComputedStyle(document.querySelector('#dock')).opacity") == '0')
        check('dock labels', await pg.inner_text('#dockNow') == 'الانتظار' and 'إغلاق التخمين' in await pg.inner_text('#dockNext'))
        # big enough to click on a small vMix preview
        bb = await pg.locator('#dockNext2').bounding_box(); check('next button >= 96 px', bb['width'] >= 96, str(bb['width']))
        # double click = one step
        await pg.dblclick('#dockNext2'); await pg.wait_for_timeout(900)
        check('double-click advances one step', await scr() == 's-closed', await scr())
        await pg.screenshot(path=OUT + '30_dock_closed.png')
        # revenue missing -> refuses, then set by URL command
        await pg.wait_for_timeout(600); await pg.evaluate("location.hash = '#next'"); await pg.wait_for_timeout(700)
        check('needs revenue before reveal', await scr() == 's-closed' and 'الرقم' in await pg.inner_text('#notice'))
        check('hash cleared after command', await pg.evaluate('location.hash') == '')
        await pg.evaluate("location.hash = '#revenue=187,450'"); await pg.wait_for_timeout(400)
        check('#revenue= sets the number', await pg.evaluate('window.__reveal.S.revenue') == 187450)
        await pg.wait_for_timeout(300); await pg.evaluate("location.hash = '#next'"); await pg.wait_for_timeout(900)
        check('#next advances', await scr() == 's-rev', await scr())
        await pg.wait_for_timeout(300); await pg.evaluate("location.hash = '#next'"); await pg.wait_for_timeout(900)
        check('same command twice works', await scr() == 's-crowd', await scr())
        await pg.evaluate("location.hash = '#prev'"); await pg.wait_for_timeout(900)
        check('#prev goes back', await scr() == 's-rev', await scr())
        await pg.evaluate("location.hash = '#win'"); await pg.wait_for_timeout(900)
        check('#win jumps', await scr() == 's-win', await scr())
        await pg.screenshot(path=OUT + '31_dock_win.png')
        await pg.wait_for_timeout(300); await pg.evaluate("location.hash = '#pod'"); await pg.wait_for_timeout(900)
        check('#pod jumps back to podium start', await scr() == 's-pod' and 'المركز' in await pg.inner_text('#dockNow'), await pg.inner_text('#dockNow'))
        # prev button
        await pg.wait_for_timeout(3600); await pg.evaluate(bare + "('#dockPrev')"); await pg.wait_for_timeout(300)
        check('asleep: bare prev press only wakes', await scr() == 's-pod', await scr())
        await pg.click('#dockPrev'); await pg.wait_for_timeout(800)
        check('prev button', await scr() == 's-crowd', await scr())
        # keyboard still works
        await pg.keyboard.press('Space'); await pg.wait_for_timeout(800)
        check('Space still works', await scr() == 's-pod', await scr())
        # Esc guard
        await pg.keyboard.press('Escape'); await pg.wait_for_timeout(300)
        check('single Esc does not open setup', not await pg.evaluate("document.body.classList.contains('setup')"))
        # reload mid-show -> straight back on air
        await pg.reload(); await pg.wait_for_timeout(1200)
        check('reload resumes on air', not await pg.evaluate("document.body.classList.contains('setup')") and await scr() == 's-pod', await scr())
        # full navigation with an undecoded vMix value: /%23next
        await pg.goto(BASE + '%23next'); await pg.wait_for_timeout(1500)
        check('/%23next full load resumes + advances', await scr() in ('s-pod',) and await pg.evaluate('location.pathname') == '/', f"{await scr()} {await pg.inner_text('#dockNow')}")
        await pg.goto(BASE + '#thanks'); await pg.wait_for_timeout(1200)
        check('#thanks via navigation', await scr() == 's-thanks', await scr())
        check('next disabled at the end', await pg.evaluate("document.querySelector('#dockNext2').disabled"))
        # hide / show
        await pg.evaluate("location.hash = '#hide'"); await pg.wait_for_timeout(300)
        check('#hide hides dock', not await pg.is_visible('#dock'))
        await pg.reload(); await pg.wait_for_timeout(1000)
        check('hidden survives reload', not await pg.is_visible('#dock'))
        await pg.evaluate("location.hash = '#show'"); await pg.wait_for_timeout(300)
        check('#show brings it back', await pg.is_visible('#dock'))
        await pg.goto(BASE + '?controls=always'); await pg.wait_for_timeout(1200)
        check('?controls=always visible while idle', await pg.evaluate("getComputedStyle(document.querySelector('#dock')).opacity") == '1')
        await pg.keyboard.press('Escape'); await pg.wait_for_timeout(200); await pg.keyboard.press('Escape'); await pg.wait_for_timeout(300)
        check('double Esc opens setup, dock hidden', await pg.evaluate("document.body.classList.contains('setup')") and not await pg.is_visible('#dock'))
        check('no page errors', not errs, str(errs))
        print('ALL PASS' if ok_all else 'SOME FAILED')
        await b.close()
asyncio.run(main())
