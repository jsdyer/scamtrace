"""Exercise the case explorer at a project subpath in Chromium."""
from functools import partial
from http.server import SimpleHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path
import os
import json
import shutil
import tempfile
import threading
from playwright.sync_api import sync_playwright

ROOT = Path(__file__).resolve().parents[1]


class QuietHandler(SimpleHTTPRequestHandler):
    def log_message(self, *args):
        pass


def check_shared_notice(page):
    """Exercise the shared panel's placement and non-shrinking box without a network dependency."""
    for width in (1396, 768, 390, 320):
        page.set_viewport_size({"width": width, "height": 840})
        bounds = page.evaluate("""() => {
            const h1 = document.querySelector("h1");
            const title = h1.getBoundingClientRect();
            // At narrow widths the icon is taller than the single line of text.
            const text = document.createRange();
            text.selectNodeContents(h1);
            const chart = document.querySelector(".overview").getBoundingClientRect();
            const notice = document.querySelector("cc-notice").getBoundingClientRect();
            return {
                singleLine: new Set(Array.from(text.getClientRects(), rect => rect.top)).size === 1,
                separate: notice.top >= Math.max(title.bottom, chart.bottom),
                contained: notice.left >= 0 && notice.right <= innerWidth &&
                    document.documentElement.scrollWidth <= innerWidth
            };
        }""")
        assert all(bounds.values()), (width, bounds)
    page.set_viewport_size({"width": 1280, "height": 1000})


def main():
    screenshots = ROOT / "browser-checks"
    screenshots.mkdir(exist_ok=True)
    with tempfile.TemporaryDirectory() as temporary:
        shutil.copytree(ROOT / "dist", Path(temporary) / "scamtrace")
        # The production script runs only on coolcode.ca. Reproduce its insertion
        # point and sizing so a successful local render still tests this interaction.
        assets = Path(temporary) / "assets"
        assets.mkdir()
        (assets / "tool-metrics.js").write_text("""
            const heading = document.querySelector("h1");
            const intro = heading.nextElementSibling;
            const anchor = document.querySelector("[data-coolcode-commitments]") ||
                (intro?.tagName === "P" ? intro : heading);
            const panel = document.createElement("cc-notice");
            panel.textContent = "Explore Capilano Suspension Bridge Ticket Scam Warnings · Next example";
            Object.assign(panel.style, {
                display: "block", flex: "none", width: "570px", maxWidth: "100%", padding: "10px"
            });
            anchor.after(panel);
        """, encoding="utf-8")
        server = ThreadingHTTPServer(("127.0.0.1", 0), partial(QuietHandler, directory=temporary))
        threading.Thread(target=server.serve_forever, daemon=True).start()
        try:
            with sync_playwright() as p:
                browser = p.chromium.launch(executable_path=os.environ.get("CHROMIUM_PATH") or None)
                page = browser.new_page(viewport={"width": 1280, "height": 1000})
                errors = []
                page.on("pageerror", lambda error: errors.append(str(error)))
                page.goto(f"http://127.0.0.1:{server.server_port}/scamtrace/")
                page.get_by_role("heading", name="Capilano Suspension Bridge Park").wait_for()
                check_shared_notice(page)
                count = len(json.loads((ROOT / "web/data/cases.json").read_text())["cases"])
                assert page.locator("#count").inner_text() == f"{count} of {count}"
                assert "capilanobridge[.]com" in page.locator(".domains").inner_text()
                # The Google report names the site in its query. Never link to either reported host.
                assert page.evaluate("""Array.from(document.links).every(link =>
                    !["capilanobridge.com", "capbridge.ltd"].some(d =>
                        link.hostname === d || link.hostname.endsWith("." + d)))""")
                assert page.locator(".case-head .status-label").inner_text() == "Safe Browsing flag confirmed"
                assert page.get_by_role("link", name="Google status").get_attribute("href") == (
                    "https://transparencyreport.google.com/safe-browsing/search?url=capilanobridge.com&hl=en")
                assert "Netcraft" in page.locator(".summary").inner_text()
                assert "3,746" in page.locator(".summary").inner_text()
                assert "No confirmed takedown" in page.locator(".gap").inner_text()
                assert page.locator(".timeline li").count() == 7
                assert page.locator("#total").inner_text() == str(count)
                assert sum(map(int, page.locator("#legend b").all_text_contents())) == count
                assert page.locator(".strip button").count() == 5
                page.locator(".strip button").nth(2).click()
                assert page.evaluate("document.activeElement.id") == "event-2"
                page.locator(".strip button").last.click()
                assert page.evaluate("document.activeElement.id") == "event-6"
                flag = page.locator('#legend button[data-value="Safe Browsing flag confirmed"]')
                flag.click()
                assert page.locator("#outcome").input_value() == "Safe Browsing flag confirmed"
                assert "Capilano" in page.locator("#case-title").inner_text()
                assert page.locator("#case-list button").count() == int(flag.locator("b").inner_text())
                action = page.locator('#legend button[data-value="Site action confirmed"]')
                action.click()
                assert action.get_attribute("aria-pressed") == "true"
                assert page.locator("#outcome").input_value() == "Site action confirmed"
                assert page.locator("#case-list button").count() == int(action.locator("b").inner_text())
                page.locator("#all").click()
                page.locator("#year").select_option("2001")
                assert "Nova Scotia" in page.locator("#case-title").inner_text()
                page.locator("#reset").click()
                assert page.locator("#case-list button").count() == count
                page.get_by_label("Search cases").fill("rotor")
                assert "Rotor" in page.locator("#case-title").inner_text()
                page.get_by_label("Recorded outcome").select_option("Warning issued")
                page.get_by_role("heading", name="No matching case files").wait_for()
                page.locator("#reset").click()
                page.locator("#case-list").get_by_role("button", name="Rotor Investments", exact=False).click()
                page.locator("summary").click()
                page.get_by_label("Observation date").fill("2026-11-20")
                page.get_by_label("Domain or subject").fill("My source")
                page.get_by_label("Observation and source").fill("<img src=x> case note")
                page.get_by_role("button", name="Add observation").click()
                assert "<img src=x>" in page.locator(".notes").inner_text()
                with page.expect_download() as download:
                    page.get_by_role("button", name="Export case JSON").click()
                archive = json.loads(Path(download.value.path()).read_text())
                assert archive["publicRecord"]["id"] == "rotor"
                assert archive["researcherObservations"][0]["subject"] == "My source"
                page.get_by_role("button", name="Remove", exact=True).click()
                assert page.locator(".notes li").count() == 0
                page.goto(f"http://127.0.0.1:{server.server_port}/scamtrace/#case=canadianhq")
                page.get_by_role("heading", name="CanadianHQ marketplace shutdown").wait_for()
                assert page.locator(".timeline li").count() == 3
                page.screenshot(path=str(screenshots / "desktop.png"), full_page=True)
                page.set_viewport_size({"width": 390, "height": 844})
                assert page.evaluate("document.documentElement.scrollWidth <= window.innerWidth")
                page.screenshot(path=str(screenshots / "mobile.png"), full_page=True)
                assert not errors, errors
                page.goto(f'http://127.0.0.1:{server.server_port}/scamtrace/green-p-payment-warnings.html')
                page.wait_for_function("document.querySelector('#case-title')?.textContent.includes('Green P')")
                assert page.locator('link[rel="canonical"]').get_attribute('href') == 'https://coolcode.ca/scamtrace/green-p-payment-warnings.html'
                page.set_viewport_size({"width": 320, "height": 740})
                page.locator("#sector").select_option(label="Parking payments")
                assert page.locator("#case-list button").count() >= 2
                page.get_by_role("link", name="Vancouver parking", exact=True).click()
                page.wait_for_function("document.querySelector('#case-title').textContent.includes('Vancouver')")
                assert page.locator("#sector").input_value() == ""
                assert page.locator(".case-context").is_hidden()
                assert page.locator(".timeline a").first.get_attribute("href").startswith("https://vancouver.ca/")
                assert page.get_by_role("link", name="News coverage in CityNews Vancouver").is_visible()
                assert page.get_by_role("link", name="Link to case").get_attribute("href").endswith("/scamtrace/#case=vancouver-parking")
                page.go_back()
                page.wait_for_function("document.querySelector('#case-title').textContent.includes('Green P')")
                page.locator("#search").fill("2001")
                assert "Nova Scotia" in page.locator("#case-title").inner_text()
                assert page.evaluate("document.documentElement.scrollWidth <= window.innerWidth")
                base = f"http://127.0.0.1:{server.server_port}/scamtrace/"
                page.goto(base + "#case=green-p")
                page.locator("#compare").click()
                assert page.locator("#left").input_value() == "green-p"
                assert page.locator("#right").input_value() == "vancouver-parking"
                assert page.locator('#right option[value="green-p"]').evaluate("option => option.disabled && option.matches(':disabled')")
                assert page.locator("#comparison").evaluate("el => el.clientWidth >= el.scrollWidth")
                page.locator("#right").select_option("nl-mcp")
                assert "Newfoundland" in page.locator("#compared").inner_text()
                page.evaluate("Object.defineProperty(navigator, 'clipboard', {value: undefined, configurable: true})")
                page.locator("#copy-pair").click()
                pair = page.locator("#manual-copy").input_value()
                assert pair == base + "#case=green-p&compare=nl-mcp"
                page.keyboard.press("Escape")
                page.locator("#comparison").wait_for(state="hidden")
                page.goto(pair)
                page.locator("#comparison").wait_for()
                assert page.locator("#right").input_value() == "nl-mcp"
                assert page.locator(".pair-source").count() == 3
                page.screenshot(path=str(screenshots / "comparison.png"))
                page.locator("#close").click()
                page.wait_for_function("location.hash === '#case=green-p'")
                assert page.evaluate("document.documentElement.scrollWidth <= window.innerWidth")
                for width in (1280, 360):
                    page.set_viewport_size({"width":width,"height":890})
                    page.goto(base+"investment-ads/")
                    page.locator('#edition:has-text("notices ·")').wait_for()
                    page.locator('[data-example="0"]').first.click()
                    assert page.locator('#results .hit').count()==2
                    assert all(h.startswith(('https://www.bcsc.bc.ca/', 'https://www.securities-administrators.ca/')) for h in page.locator('#results a').evaluate_all('(a)=>a.map(x=>x.href)'))
                    page.screenshot(path=str(screenshots / f"ads-{width}.png"))
                    page.locator('[data-example="1"]').click()
                    assert page.locator('#results .hit').count()==0
                    page.locator('#ad').fill('example.org')
                    page.locator('#check').click()
                    assert 'No match' in page.locator('#results').inner_text()
                    page.locator('#clear').click()
                    assert page.locator('#ad').input_value()==''
                    assert page.evaluate('document.documentElement.scrollWidth <= innerWidth')
                assert not errors, errors
                browser.close()
            print("Browser checks passed: dossiers, chart, timeline, filters, notes, export, comparisons, permalinks and mobile layout")
        finally:
            server.shutdown()


if __name__ == "__main__":
    main()
