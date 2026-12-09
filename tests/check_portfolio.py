"""Browser regression checks for the portfolio. Run against a local preview:
    python3 -m http.server 4173 --bind 127.0.0.1
PORTFOLIO_URL defaults to http://127.0.0.1:4173; CHROME_PATH is optional.
"""
import os
from playwright.sync_api import sync_playwright

BASE = os.environ.get('PORTFOLIO_URL', 'http://127.0.0.1:4173')
CHROME = os.environ.get('CHROME_PATH')
VIEWPORTS = [(320, 640), (390, 844), (768, 1024), (1024, 700), (1280, 720), (1440, 900), (1920, 1080)]


def track_x(page, sel):
    return page.evaluate(f'new DOMMatrix(getComputedStyle(document.querySelector("{sel} .track")).transform).m41')


with sync_playwright() as p:
    opts = {'headless': True}
    if CHROME:
        opts['executable_path'] = CHROME
    browser = p.chromium.launch(**opts)

    # Desktop: vertical scroll drives the pinned tracks sideways.
    page = browser.new_page(viewport={'width': 1440, 'height': 900})
    errors, failed = [], []
    page.on('pageerror', lambda e: errors.append(str(e)))
    page.on('response', lambda r: failed.append(r.url) if r.status >= 400 else None)
    page.goto(BASE, wait_until='networkidle')
    page.wait_for_timeout(1200)  # let the front-page tiles finish their entrance
    assert page.locator('h1').inner_text().split() == ['NARENDHIRAN', 'VIJAYAKUMAR']
    assert page.evaluate('document.documentElement.classList.contains("pinned")')
    assert page.locator('.paper-list li').count() == 6
    assert page.locator('.work').count() == 4
    assert page.locator('.timeline li').count() == 6
    # Name is sized to fill its tile on the front page.
    fit = page.evaluate('(() => { const t = document.querySelector(".t-name"), w = Math.max(...[...t.querySelectorAll(".line")].map(l => l.getBoundingClientRect().width)); return w / t.clientWidth; })()')
    assert 0.8 < fit <= 1.0, fit
    # Hovering the name changes letter weights; leaving restores them.
    box = page.locator('.t-name').bounding_box()
    page.mouse.move(box['x'] + box['width'] * 0.4, box['y'] + box['height'] * 0.6)
    page.wait_for_timeout(100)
    assert page.evaluate('[...document.querySelectorAll(".name .ch")].some(c => c.style.getPropertyValue("--w"))')
    page.mouse.move(5, 300)
    page.wait_for_timeout(100)
    assert not page.evaluate('[...document.querySelectorAll(".name .ch")].some(c => c.style.getPropertyValue("--w"))')
    # Front-page tiles jump into the research track.
    page.locator('.t-research').click()
    page.wait_for_function('() => { const x = document.getElementById("research").getBoundingClientRect().left; return x >= 0 && x < 200; }', timeout=5000)
    # Research figures are shown at their natural shape (no crop, no zoom).
    page.evaluate('document.querySelectorAll(".work-fig img").forEach(i => i.loading = "eager")')
    page.wait_for_function('[...document.querySelectorAll(".work-fig img")].every(i => i.complete && i.naturalWidth > 0)')
    for fig in page.locator('.work-fig').all():
        ratio = fig.evaluate('el => { const i = el.querySelector("img"); return (el.clientWidth / el.clientHeight) / (i.naturalWidth / i.naturalHeight); }')
        assert abs(ratio - 1) < 0.03, ratio
    page.wait_for_timeout(1200)  # let the smooth scroll settle
    page.evaluate('scrollTo({top: 0, behavior: "instant"})')
    page.wait_for_timeout(300)
    assert abs(track_x(page, '#top')) < 1, track_x(page, '#top')
    start = page.evaluate('document.getElementById("top").offsetTop')
    page.evaluate(f'scrollTo(0,{start + 1200})')
    page.wait_for_timeout(200)
    assert abs(track_x(page, '#top') + 1200) < 2, 'research track must move 1:1 with scroll'
    assert page.evaluate('document.documentElement.dataset.dir') == 'x'
    page.evaluate('scrollTo(0, document.getElementById("papers").offsetTop)')
    page.wait_for_timeout(200)
    assert page.evaluate('document.documentElement.dataset.dir') == 'y'
    assert page.evaluate('document.documentElement.dataset.tone') == 'forest'

    # Nav anchor into a horizontal track lands with that panel in view.
    page.evaluate('scrollTo(0,0)')
    page.add_style_tag(content='html{scroll-behavior:auto!important}')
    page.emulate_media(reduced_motion='reduce')
    page.locator('.bar a[href="#projects"]').click()
    page.wait_for_timeout(300)
    box = page.locator('#projects .projects-head').bounding_box()
    assert 0 <= box['x'] < 1440 and 0 <= box['y'] < 900
    page.locator('.bar a[href="#research"]').click()
    page.wait_for_timeout(300)
    box = page.locator('#research').bounding_box()
    assert 0 <= box['x'] < 300, box

    # Collaborations tile: five rows; each in-page row lands on its panel.
    assert page.locator('.t-collab .collab a').count() == 5
    for target in ['#rpx', '#moto', '#exo']:
        page.evaluate('scrollTo(0,0)')
        page.wait_for_timeout(100)
        page.locator(f'.t-collab a[href="{target}"]').click()
        page.wait_for_timeout(300)
        box = page.locator(target).bounding_box()
        assert 0 <= box['x'] and box['x'] + box['width'] <= 1440 and 0 <= box['y'] < 900, (target, box)

    # Keyboard focus on an off-screen card brings it into view.
    page.locator('#projects .card').last.focus()
    page.wait_for_timeout(300)
    box = page.locator('#projects .card').last.bounding_box()
    assert box['x'] >= 0 and box['x'] + box['width'] <= 1440, box
    assert page.evaluate('document.querySelector("#projects .pin").scrollLeft') == 0

    # Publication preview swaps on hover.
    page.locator('.paper-list li').nth(4).hover()
    assert 'micro-uav' in page.locator('.preview img').get_attribute('src')

    # Every research clip has a working Play/Pause toggle.
    assert page.locator('.video-toggle').count() == 3
    for btn in page.locator('.video-toggle').all():
        vid = btn.get_attribute('aria-controls')
        btn.focus()
        page.wait_for_timeout(300)
        was = page.evaluate(f'document.getElementById("{vid}").paused')
        page.keyboard.press('Enter')
        page.wait_for_function(f'document.getElementById("{vid}").paused === {str(not was).lower()}')
        page.keyboard.press('Enter')
        page.wait_for_function(f'document.getElementById("{vid}").paused === {str(was).lower()}')
        page.wait_for_timeout(200)
        assert btn.get_attribute('aria-pressed') == str(not was).lower(), vid

    # All images load.
    page.evaluate('scrollTo(0, document.body.scrollHeight)')
    page.evaluate('document.querySelectorAll("img").forEach(i => i.loading = "eager")')
    page.wait_for_timeout(800)
    broken = page.evaluate('[...document.images].filter(i => i.complete && i.naturalWidth === 0).map(i => i.src)')
    assert not broken, broken
    assert not errors, errors
    assert not failed, failed
    page.close()

    # Every viewport: no page-level horizontal overflow, content reachable.
    for w, h in VIEWPORTS:
        pg = browser.new_page(viewport={'width': w, 'height': h})
        pg.goto(BASE, wait_until='networkidle')
        assert pg.evaluate('document.documentElement.scrollWidth') <= w, (w, h)
        if w < 900:
            assert not pg.evaluate('document.documentElement.classList.contains("pinned")')
            pg.locator('#projects .pin').evaluate('el => el.scrollBy(400, 0)')
            pg.wait_for_timeout(200)
            assert pg.locator('#projects .pin').evaluate('el => el.scrollLeft') > 0, 'projects swipe on small screens'
        pg.close()

    # JavaScript disabled: tracks fall back to swipeable rows, all content present.
    ctx = browser.new_context(java_script_enabled=False, viewport={'width': 1280, 'height': 800})
    pg = ctx.new_page()
    pg.goto(BASE)
    assert pg.locator('.panel').count() >= 10
    assert pg.locator('#top .pin').evaluate('el => getComputedStyle(el).overflowX') == 'auto'
    ctx.close()

    browser.close()
print('All portfolio checks passed.')
