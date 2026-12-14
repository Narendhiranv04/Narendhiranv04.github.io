"""Run with Python Playwright and a local Chrome install (CHROME_PATH)."""
from contextlib import contextmanager
from functools import partial
from http.server import SimpleHTTPRequestHandler, ThreadingHTTPServer
import os
from pathlib import Path
from threading import Thread

from playwright.sync_api import sync_playwright

ROOT = Path(__file__).resolve().parents[1]


class QuietHandler(SimpleHTTPRequestHandler):
    def log_message(self, *args):
        pass

    def handle(self):
        try:
            super().handle()
        except (ConnectionResetError, BrokenPipeError):
            pass


@contextmanager
def serve():
    handler = partial(QuietHandler, directory=ROOT)
    with ThreadingHTTPServer(("127.0.0.1", 0), handler) as server:
        Thread(target=server.serve_forever, daemon=True).start()
        try:
            yield f"http://127.0.0.1:{server.server_port}/"
        finally:
            server.shutdown()

def exercise(browser, url, offline=False):
    page = browser.new_page(viewport={"width": 1440, "height": 900})
    errors = []
    page.on("pageerror", lambda e: errors.append(str(e)))
    page.on("response", lambda r: errors.append(r.url) if r.status >= 400 else None)
    page.set_default_timeout(9000)
    page.context.set_offline(offline)
    page.goto(url, wait_until="domcontentloaded")
    page.wait_for_selector(".stage.ready")
    page.wait_for_timeout(2400)
    assert page.locator(".tile").count() == 6
    assert page.locator(".collab li").count() == 5
    assert page.locator(".work").count() == 4
    assert page.locator(".paper-list li").count() == 6
    assert page.locator(".card").count() == 5
    assert page.locator(".timeline li").count() == 6
    assert page.evaluate("""[...document.querySelectorAll('a[href^="#"]')].every(a =>
        !a.hash || document.getElementById(a.hash.slice(1)))""")
    page.locator(".collab a").nth(2).hover()
    assert page.locator(".peek.open .shown .motion-art").count() == 1
    page.locator(".t-name").hover()
    assert page.locator(".ch").first.evaluate("c=>c.style.getPropertyValue('--w')")
    page.locator(".t-about").hover()
    page.wait_for_selector(".t-img canvas")
    page.locator(".inspect").click()
    page.wait_for_function("document.querySelector('.guides').style.opacity==='1'")
    assert page.locator(".guides line").count() == 10
    assert page.locator(".inspect").get_attribute("aria-pressed") == "true"
    page.locator(".inspect").click()
    page.wait_for_function("document.querySelector('.guides').style.opacity==='0'")
    page.keyboard.press("Control+k")
    page.wait_for_selector(".atlas[open]")
    assert page.locator(".atlas-grid a").count() == 12
    page.keyboard.press("Escape")
    page.wait_for_selector(".atlas", state="hidden")
    arm = page.locator(".stage canvas")
    before = arm.screenshot()
    arm.hover()
    page.wait_for_timeout(650)
    assert arm.screenshot() != before
    page.locator(".sound").click()
    assert page.locator(".sound").get_attribute("aria-pressed") == "true"
    page.locator(".sound").click()
    page.locator(".t-research").click()
    page.wait_for_function("document.querySelector('video').currentTime > .1")
    page.wait_for_timeout(500)
    page.locator("#research .video-toggle").click()
    assert page.locator("#research video").evaluate("v=>v.paused")
    strip = page.locator("#research .filmstrip")
    strip.hover()
    page.wait_for_function("getComputedStyle(document.querySelector('.film-lens')).opacity === '1'")
    strip.click()
    page.wait_for_function("""()=> {
        const v=document.querySelector('#rimor-video');
        return v.paused && Math.abs(v.currentTime/v.duration-.5)<.02
    }""")
    page.locator("#research .work-fig").click()
    page.wait_for_function("document.querySelector('dialog[open] img')?.naturalWidth >= 1200")
    page.locator(".zoom").click()
    assert page.locator(".loupe").evaluate("el=>el.scrollWidth>el.clientWidth")
    page.keyboard.press("Escape")
    page.wait_for_selector("dialog", state="hidden")
    page.locator(".next").click()
    page.wait_for_function("document.querySelector('#grab video').currentTime > .1")
    page.wait_for_function("Math.abs(document.querySelector('#grab').getBoundingClientRect().x-26)<3")
    page.mouse.wheel(0, 145)
    page.wait_for_function("Math.abs(document.querySelector('#robust').getBoundingClientRect().x-26)<3")
    page.locator(".atlas-toggle").click()
    page.locator(".atlas a[href='#papers']").click()
    page.wait_for_selector(".atlas",state="hidden")
    page.wait_for_function("document.querySelector('.shutter').hidden")
    page.wait_for_timeout(1540)
    page.locator(".paper-list li").last.hover()
    page.wait_for_timeout(600)
    assert "AURASeg" in page.locator(".preview").get_attribute("aria-label")
    page.locator(".preview").click()
    page.wait_for_function("document.querySelector('dialog[open] img')?.naturalWidth >= 1200")
    page.keyboard.press("Escape")
    page.wait_for_selector("dialog", state="hidden")
    page.locator(".bar a[href='#projects']").click()
    page.wait_for_function("document.querySelector('.shutter').hidden")
    page.wait_for_timeout(1540)
    assert page.locator("#moto").bounding_box()["x"] < 450
    page.locator(".project-controls button").last.click()
    page.wait_for_function("Number(document.querySelector('.project-controls input').value)>50")
    page.wait_for_timeout(650)
    page.locator(".card").last.focus()
    page.wait_for_timeout(380)
    box = page.locator(".card").last.bounding_box()
    assert box["x"] >= 0 and box["x"] + box["width"] <= 1440
    page.locator(".bar a[href='#about']").click()
    page.wait_for_function("document.querySelector('.shutter').hidden")
    page.wait_for_timeout(1540)
    assert page.locator(".mail").bounding_box()["y"] < 900
    page.locator(".copy-mail").click()
    page.wait_for_function("['Copied','Selected'].includes(document.querySelector('.copy-label').textContent)")
    page.locator(".foot a").click()
    page.wait_for_function("scrollY===0")
    page.wait_for_function("document.querySelector('.shutter').hidden")
    page.locator(".collab a[href='#rpx']").click()
    page.wait_for_function("Math.abs(document.querySelector('#rpx').getBoundingClientRect().x-26)<3")
    page.wait_for_timeout(500)
    page.evaluate("document.querySelectorAll('img').forEach(i => i.loading='eager')")
    page.wait_for_function("[...document.images].every(i=>i.naturalWidth>0)")
    assert not errors, errors
    page.close()


def gestures(browser, url):
    page = browser.new_page(viewport={"width": 1280, "height": 720})
    page.set_default_timeout(7500)
    errors = []
    page.on("pageerror", lambda e: errors.append(str(e)))
    page.add_init_script("""window.audioEvents = 0;
        const start = OscillatorNode.prototype.start;
        OscillatorNode.prototype.start = function(...args) {
            window.audioEvents++;
            return start.apply(this, args);
        };""")
    page.goto(url + "#research", wait_until="load")
    page.wait_for_function("scrollY===562")
    assert page.evaluate("audioEvents") == 0
    page.locator(".sound").click()
    page.wait_for_function("audioEvents>=3")
    page.mouse.wheel(0, 21)
    page.wait_for_function("scrollY>562 && scrollY<610")
    page.wait_for_function("scrollY===562")
    # A burst of small horizontal trackpad deltas with a decaying tail.
    page.evaluate("""async()=>{
        for(const dx of [7,12,21,25,20,12,8,4,2,1]) {
            window.dispatchEvent(new WheelEvent("wheel",{deltaX:dx,cancelable:true}));
            await new Promise(done=>setTimeout(done,18));
        }
    }""")
    page.wait_for_timeout(320)
    assert 562 < page.evaluate("scrollY") < 1114
    page.wait_for_function("scrollY===1114")
    # Reverse before the halfway point and settle back at the same study.
    page.mouse.wheel(0, 130)
    page.wait_for_function("scrollY>1170")
    page.mouse.wheel(0, -130)
    page.wait_for_function("scrollY===1114")
    assert page.evaluate("audioEvents") > 12
    page.locator(".sound").click()
    count = page.evaluate("audioEvents")
    page.locator(".prev").click()
    page.wait_for_function("scrollY===562")
    assert page.evaluate("audioEvents") == count
    page.close()

    phone = browser.new_page(
        viewport={"width": 390, "height": 844}, is_mobile=True, has_touch=True
    )
    phone.on("pageerror", lambda e: errors.append(str(e)))
    phone.goto(url + "#research", wait_until="load")
    phone.locator(".sound").tap()
    assert phone.locator(".sound").get_attribute("aria-pressed") == "true"
    # Chromium touch events exercise the native scroll-snap path.
    cdp = phone.context.new_cdp_session(phone)
    for i in range(11):
        cdp.send(
            "Input.dispatchTouchEvent",
            dict(
                type="touchMove" if i else "touchStart",
                touchPoints=[dict(x=334 - i * 25, y=310)],
            ),
        )
        phone.wait_for_timeout(27)
    cdp.send("Input.dispatchTouchEvent", dict(type="touchEnd", touchPoints=[]))
    phone.wait_for_function(
        "document.querySelector('.reel').scrollLeft>=375", timeout=5000
    )
    phone.wait_for_timeout(480)
    phone.locator(".prev").tap()
    phone.wait_for_function(
        "document.querySelector('.reel').scrollLeft===0", timeout=5000
    )
    assert not errors, errors
    phone.close()


def layouts(browser, url):
    page = browser.new_page()
    page.goto(url, wait_until="load")
    page.wait_for_timeout(2150)  # Measure the settled typography after the intro.
    for w, h in [(1440, 900), (1920, 1080), (1280, 720), (1024, 768),
                 (900, 560), (768, 1024), (390, 844), (320, 640)]:
        page.set_viewport_size({"width": w, "height": h})
        page.wait_for_timeout(200)
        assert page.evaluate("document.documentElement.scrollWidth === innerWidth"), w
        assert page.evaluate("""[...document.querySelectorAll('.tile')].every(t =>
            t.scrollHeight <= t.clientHeight+2 && t.scrollWidth<=t.clientWidth+2)"""), w
        assert page.evaluate("document.documentElement.classList.contains('pinned')") == (w >= 900)
    page.locator(".bar a[href='#research']").click()
    page.wait_for_function("document.querySelector('.shutter').hidden")
    page.wait_for_timeout(950)
    page.locator(".next").click()
    page.wait_for_function("document.querySelector('.reel').scrollLeft>200")
    assert page.locator(".work-info .blurb").evaluate_all(
        "nodes=>nodes.every(el=>getComputedStyle(el).opacity==='1')"
    )
    page.close()

    for options in ({"reduced_motion": "reduce"}, {"java_script_enabled": False}):
        page = browser.new_page(**options)
        page.goto(url, wait_until="load")
        assert not page.evaluate("document.documentElement.classList.contains('pinned')")
        for selector in [".reel", "#projects .pin"]:
            assert page.locator(selector).evaluate("e=>e.scrollWidth>e.clientWidth")
        assert page.locator("video").first.evaluate("v=>v.paused")
        if options.get("reduced_motion"):
            page.locator(".collab a[href='#rpx']").click()
            page.wait_for_timeout(300)
            assert page.locator("#rpx").bounding_box()["x"] < 100
        page.close()

    page = browser.new_page()
    page.route("**/surface.gz", lambda route: route.abort())
    page.goto(url, wait_until="load")
    assert page.locator(".stage img").is_visible()
    assert page.locator(".inspect").is_hidden()
    page.close()


if __name__ == "__main__":
    with serve() as url, sync_playwright() as p:
        browser = p.chromium.launch(
            executable_path=os.getenv("CHROME_PATH"),
            args=["--disable-gpu", "--use-angle=swiftshader", "--enable-unsafe-swiftshader"]
        )
        if os.getenv("OFFLINE_FILE"):
            exercise(browser, Path(os.environ["OFFLINE_FILE"]).resolve().as_uri(), True)
        else:
            exercise(browser, url)
            layouts(browser, url)
            gestures(browser,url)
        browser.close()
        print("Parallax portfolio checks passed.")
