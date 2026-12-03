"""Real browser smoke tests for the isolated public Worker, without external traffic."""
import hashlib
import json
import os
from pathlib import Path
import subprocess
import time
from urllib.request import urlopen
from playwright.sync_api import sync_playwright

ROOT = Path(__file__).resolve().parent
HUB = "http://127.0.0.1:8787"
PROOF = "http://127.0.0.1:8788"
OUT = ROOT / "browser-evidence"
HOSTS = ["protect", "protect2", "aegis", "sarissa", "medusa", "proofprint"]
server = subprocess.Popen(["node", str(ROOT / "browser-server.mjs")])
try:
    for attempt in range(50):
        try:
            with urlopen(HUB, timeout=1) as response:
                assert response.status == 200
            break
        except OSError:
            time.sleep(0.1)
    else:
        raise RuntimeError("Local Worker adapter did not start")
    OUT.mkdir(exist_ok=True)
    with sync_playwright() as pw:
        options = {"headless": True}
        if os.environ.get("CHROMIUM_PATH"):
            options["executable_path"] = os.environ["CHROMIUM_PATH"]
        browser = pw.chromium.launch(**options)
        try:
            for width, height, name in [(1648, 928, "desktop"), (390, 844, "mobile")]:
                context = browser.new_context(viewport={"width": width, "height": height}, service_workers="block")
                external, errors = [], []
                def guard(route):
                    if route.request.url.startswith((HUB + "/", PROOF + "/", "data:")):
                        route.continue_()
                    else:
                        external.append(route.request.url)
                        route.abort()
                context.route("**/*", guard)
                page = context.new_page()
                page.on("pageerror", lambda error: errors.append(str(error)))
                page.on("console", lambda msg: errors.append(msg.text) if msg.type == "error" and ("Content Security Policy" in msg.text or "violat" in msg.text.lower()) else None)
                response = page.goto(HUB)
                assert response.status == 200
                assert "connect-src 'none'" in response.headers["content-security-policy"]
                links = page.locator(".portal-link")
                assert links.count() == 6
                for index, host in enumerate(HOSTS):
                    link = links.nth(index)
                    assert link.get_attribute("href") == f"https://{host}.jussco.company"
                    link.scroll_into_view_if_needed()
                    link.locator(".enter").click(trial=True)
                    assert link.locator("img").evaluate("(i) => i.complete && i.naturalWidth > 0")
                assert page.evaluate("document.documentElement.scrollWidth <= innerWidth")
                page.evaluate("window.scrollTo(0, 0)")
                page.screenshot(path=str(OUT / f"hub-{name}.png"), full_page=True)
                response = page.goto(PROOF)
                assert response.status == 200
                assert "connect-src 'none'" in response.headers["content-security-policy"]
                a, b = b"a b c", b"a b d"
                for selector, data in [("#source", a), ("#candidate", b)]:
                    page.locator(selector).set_input_files({"name": "synthetic.txt", "mimeType": "text/plain", "buffer": data})
                page.get_by_role("button", name="Compare locally").click()
                page.wait_for_function("document.querySelector('#result').textContent.includes('proofprint.comparison.v1')")
                result = json.loads(page.locator("#result").inner_text())
                assert result["source_sha256"] == hashlib.sha256(a).hexdigest()
                assert result["candidate_sha256"] == hashlib.sha256(b).hexdigest()
                assert result["token_similarity"] == 0.5
                assert result["ownership_verified"] is False and result["can_authorize"] is False
                page.screenshot(path=str(OUT / f"proofprint-{name}.png"), full_page=True)
                assert not external, external
                assert not errors, errors
                context.close()
                print(f"PASS {name}: six portal targets, responsive layout, actual comparison, no external requests or CSP violations")
        finally:
            browser.close()
finally:
    server.terminate()
    server.wait(timeout=5)
