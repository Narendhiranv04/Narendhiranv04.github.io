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


def test(browser, url):
    errors = []
    page = browser.new_page(viewport={"width": 1440, "height": 900})
    page.set_default_timeout(7000)
    page.on("pageerror", lambda e: errors.append(str(e)))
    page.on("response", lambda r: errors.append(r.url) if r.status >= 400 else None)
    page.goto(url, wait_until="domcontentloaded")
    page.wait_for_selector("#robot.ready")
    page.wait_for_timeout(950)
    canvas = page.locator("canvas")
    initial = canvas.screenshot()
    canvas.hover()
    page.wait_for_function("document.querySelector('.loupe').getBoundingClientRect().width > 80")
    page.locator("[data-mode=explode]").click()
    page.wait_for_timeout(850)
    parts = canvas.screenshot()
    assert parts != initial
    page.locator("[data-mode=points]").click()
    page.wait_for_timeout(950)
    assert canvas.screenshot() not in (initial, parts)
    page.locator(".reset").click()
    page.locator(".viewer").press("ArrowLeft")
    page.wait_for_function("document.querySelector('.turn').textContent.includes('Rotation')")
    page.locator(".viewer").press("Home")
    page.wait_for_function("document.querySelector('.turn').textContent.includes('Drag')")
    page.locator(".film a").first.click()
    page.wait_for_function("!document.querySelector('video').paused && document.querySelector('video').currentTime > .1")
    page.wait_for_timeout(550)
    page.locator("#research .play").click()
    assert page.locator("#research video").evaluate("v => v.paused")
    page.locator("#research input").press("End")
    page.locator("#research input").press("Home")
    page.locator("#research .figure").first.click()
    page.wait_for_function("document.querySelector('dialog[open] img')?.naturalWidth >= 1200")
    page.keyboard.press("Escape")
    assert not page.locator("dialog").is_visible()
    before = page.locator("#research").bounding_box()
    page.mouse.wheel(0, 530)
    page.wait_for_timeout(400)
    after = page.locator("#research").bounding_box()
    assert after["x"] < before["x"] - 400 and abs(after["y"] - before["y"]) < 2
    page.locator(".research .next").click()
    page.wait_for_timeout(900)
    assert abs(page.locator("#robust").bounding_box()["x"] - before["x"]) < 4
    dial = page.locator(".research .ruler input")
    dial.press("ArrowRight")
    page.wait_for_function("document.querySelector('.research output').value === '04 / 04'")
    assert abs(page.locator("#rpx").bounding_box()["x"] - before["x"]) < 4
    page.locator(".bar a[href='#papers']").click()
    page.wait_for_timeout(900)
    page.locator(".paper-list li").last.hover()
    assert "auraseg" in page.locator(".preview img").get_attribute("src")
    page.locator(".preview").click()
    assert "auraseg" in page.locator("dialog img").get_attribute("src")
    page.keyboard.press("Escape")
    page.locator(".bar a[href='#projects']").click()
    page.wait_for_timeout(900)
    page.locator("#moto").press("ArrowRight")
    assert page.locator("#exo").evaluate("n => document.activeElement===n")
    page.locator(".bar a[href='#about']").click()
    page.wait_for_timeout(900)
    page.locator(".timeline a[href='#rpx']").click()
    page.wait_for_timeout(1300)
    assert abs(page.locator("#rpx").bounding_box()["x"] - before["x"]) < 4
    assert page.locator(".paper-list li").count() == 6
    assert not page.evaluate("""() => [...document.links].filter(a=>a.hash && a.getAttribute('href').startsWith('#') && !document.getElementById(a.hash.slice(1))).length""")
    assert page.request.get(url+"cv_4.pdf").body().startswith(b"%PDF")
    for w,h in [(1920,1080), (1440,900), (1366,768), (1280,720), (1024,768),
                (768,1024), (390,844), (320,568)]:
        page.set_viewport_size({"width":w,"height":h})
        page.wait_for_timeout(120)
        assert page.evaluate("document.documentElement.scrollWidth <= innerWidth"), w
        assert page.locator(".is-pinned").count() == (2 if w > 900 else 0), w
    page.locator(".bar a[href='#research']").click()
    page.wait_for_timeout(850)
    page.locator(".research .next").click()
    page.wait_for_function("document.querySelector('.research .port').scrollLeft>200")
    assert not errors, errors
    page.close()

    for options in ({"reduced_motion":"reduce"}, {"java_script_enabled":False}):
        page = browser.new_page(**options)
        page.goto(url, wait_until="load")
        assert page.locator(".is-pinned").count() == 0
        assert page.locator(".paper-list li").count() == 6
        assert page.locator(".research .port").evaluate("el=>el.scrollWidth>el.clientWidth")
        assert page.locator("video").first.evaluate("v=>v.paused")
        if not options.get("java_script_enabled", True):
            assert page.locator(".poster").is_visible()
        page.close()
    page = browser.new_page()
    page.route("**/surface.gz",lambda route: route.abort())
    page.goto(url,wait_until="load")
    assert page.locator(".poster").is_visible()
    assert not page.locator(".tools").is_visible()
    page.close()


if __name__ == "__main__":
    with serve() as url, sync_playwright() as p:
        browser = p.chromium.launch(executable_path=os.getenv("CHROME_PATH"),
            args=["--disable-gpu", "--use-angle=swiftshader", "--enable-unsafe-swiftshader"])
        test(browser,url)
        browser.close()
        print("Portfolio interaction and layout checks passed.")
