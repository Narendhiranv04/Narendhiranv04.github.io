"""Browser regression checks. Run against the local preview with Playwright.
PORTFOLIO_URL defaults to http://127.0.0.1:4173; CHROME_PATH is optional.
"""
import json
import os
from pathlib import Path
from playwright.sync_api import sync_playwright

BASE = os.environ.get('PORTFOLIO_URL', 'http://127.0.0.1:4173')
CHROME = os.environ.get('CHROME_PATH')
ROOT = Path(__file__).resolve().parents[1]

with sync_playwright() as p:
    options = {'headless': True, 'args': ['--no-sandbox', '--enable-unsafe-swiftshader', '--use-angle=swiftshader', '--disable-accelerated-video-decode', '--disable-gpu']}
    if CHROME:
        options['executable_path'] = CHROME
    browser = p.chromium.launch(**options)
    context = browser.new_context(viewport={'width': 1440, 'height': 960})
    page = context.new_page()
    errors, failed = [], []
    page.on('pageerror', lambda error: errors.append(str(error)))
    page.on('response', lambda response: failed.append(response.url) if response.status >= 400 and response.url.startswith(BASE) else None)
    page.goto(BASE, wait_until='networkidle')
    page.wait_for_selector('.webgl-ready')
    page.add_style_tag(content='html { scroll-behavior: auto !important; }')
    assert page.locator('h1').inner_text() == 'Intelligence,\nin motion.'
    assert page.locator('.paper').count() == 6
    page.wait_for_timeout(500)
    first = page.locator('canvas').screenshot()
    page.evaluate('window.scrollTo({top:innerHeight * 2.8, behavior:"instant"})')
    page.wait_for_timeout(1800)
    assert first != page.locator('canvas').screenshot(), 'The scroll-driven scene must change'
    page.locator('.motion-toggle').click()
    page.wait_for_timeout(100)
    page.mouse.move(0, 0)
    page.wait_for_timeout(150)
    frozen = page.screenshot()
    page.wait_for_timeout(350)
    assert frozen == page.screenshot(), 'Pause must stop animation'
    assert page.locator('.motion-toggle').get_attribute('aria-pressed') == 'true'
    page.locator('.motion-toggle').click()
    page.locator('[data-filter="review"]').click()
    assert page.locator('.paper:visible').count() == 4
    page.locator('[data-filter="accepted"]').click()
    assert page.locator('.paper:visible').count() == 1
    assert 'Micro-UAV' in page.locator('.paper:visible').inner_text()
    page.locator('.paper:visible summary').focus()
    page.keyboard.press('Enter')
    assert page.locator('.paper:visible').get_attribute('open') is not None
    page.locator('[data-filter="preprint"]').click()
    assert 'AURASeg' in page.locator('.paper:visible').inner_text()
    page.locator('[data-filter="all"]').click()
    assert page.locator('.paper:visible').count() == 6
    page.locator('.video-toggle').click()
    page.wait_for_function('!document.querySelector("video").paused && document.querySelector("video").currentTime > 0')
    page.locator('.video-toggle').click()
    page.wait_for_function('document.querySelector("video").paused')
    for ident in ['intro','question','rethink','act','research','projects','publications','about','contact']:
        page.evaluate('(id) => window.scrollTo({top:document.getElementById(id).offsetTop,behavior:"instant"})', ident)
        page.wait_for_timeout(150)
    page.wait_for_function('Array.from(document.images).every(i => i.complete && i.naturalWidth > 0)')
    missing_anchors = page.evaluate("""Array.from(document.links).map(a=>a.getAttribute('href')).filter(h=>h.startsWith('#')).map(h=>h.slice(1)).filter(id=>!document.getElementById(id))""")
    assert not missing_anchors, missing_anchors
    response = context.request.get(BASE + '/cv_4.pdf')
    assert response.ok and response.body().startswith(b'%PDF')
    for width, height in [(1920,1080),(1440,900),(1024,768),(768,1024),(390,844),(375,667),(320,568)]:
        page.set_viewport_size({'width':width,'height':height})
        page.wait_for_timeout(150)
        assert page.evaluate('document.documentElement.scrollWidth <= innerWidth'), f'Horizontal overflow at {width}'
    page.evaluate('window.scrollTo({top:0,behavior:"instant"})')
    page.locator('.menu-toggle').click()
    assert page.locator('#mobile-nav').is_visible()
    page.keyboard.press('Escape')
    assert page.locator('#mobile-nav').is_hidden()
    assert page.locator('.menu-toggle').evaluate('(el)=>el===document.activeElement')
    page.locator('.menu-toggle').click()
    page.locator('#mobile-nav a[href="#about"]').click()
    assert page.locator('#mobile-nav').is_hidden()
    assert not errors, errors
    assert not failed, failed
    context.close()
    # Reduced motion starts static, but normal page navigation stays available.
    reduced = browser.new_context(reduced_motion='reduce', viewport={'width':390,'height':844})
    page = reduced.new_page(); page.goto(BASE, wait_until='networkidle')
    assert page.locator('.motion-toggle').get_attribute('aria-pressed') == 'true'
    assert page.locator('html').evaluate('(el)=>getComputedStyle(el).scrollBehavior') == 'auto'
    assert page.locator('.hero').is_visible()
    reduced.close()
    # All factual content and the illustrated robot survive JavaScript being disabled.
    nojs = browser.new_context(java_script_enabled=False,viewport={'width':390,'height':844})
    page = nojs.new_page(); page.goto(BASE)
    assert page.locator('h1').is_visible()
    assert page.locator('.robot-fallback').is_visible()
    assert page.locator('.paper').count() == 6
    assert page.locator('#about h2').is_visible()
    assert not page.evaluate('document.documentElement.scrollWidth > innerWidth')
    nojs.close()
    fallback = browser.new_context()
    page = fallback.new_page()
    page.add_init_script('const original=HTMLCanvasElement.prototype.getContext; HTMLCanvasElement.prototype.getContext=function(kind,...args){if(kind.includes("webgl")) return null; return original.call(this,kind,...args)}')
    page.goto(BASE,wait_until='networkidle')
    assert page.locator('.robot-fallback').is_visible()
    page.locator('[data-filter="accepted"]').click()
    assert page.locator('.paper:visible').count() == 1
    fallback.close()
    browser.close()
print(json.dumps({'result':'PASS','checks':['scroll animation','pause/resume','publication filters','keyboard disclosure','video playback','local assets','anchors','resume PDF','7 viewport sizes','mobile navigation','reduced motion','no JavaScript','WebGL fallback']}))
