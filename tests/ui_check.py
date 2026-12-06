# Headless phone-viewport check: no page scroll, no console errors, a human can play turns.
# Usage: python3 -m http.server 8080 &  then  python3 tests/ui_check.py [outdir]
import sys, os
from playwright.sync_api import sync_playwright

OUT = sys.argv[1] if len(sys.argv) > 1 else '/tmp/qa-shots'
os.makedirs(OUT, exist_ok=True)
URL = 'http://localhost:8080/index.html'
VIEWS = {'s26ultra': (384, 832), 'small': (360, 740), 'tall': (412, 915)}

def no_scroll(pg):
    return pg.evaluate('''() => {
      const d = document.documentElement, app = document.getElementById('app');
      const bad = [...app.querySelectorAll('header, section, .zone, .corner, .mid, .tok, #hand .card')].filter(e => { const r = e.getBoundingClientRect(); return r.bottom > innerHeight + 1 || r.right > innerWidth + 6; })
        .map(e => e.className + ' ' + (e.dataset.char || e.dataset.card || '')).slice(0, 5);
      return { scroll: d.scrollHeight > innerHeight || d.scrollWidth > innerWidth, bad };
    }''')

with sync_playwright() as p:
    b = p.chromium.launch()
    fails = []
    for name, (w, h) in VIEWS.items():
        for opps in (1, 3):
            pg = b.new_page(viewport={'width': w, 'height': h}, device_scale_factor=2, is_mobile=True, has_touch=True)
            errs = []
            pg.on('pageerror', lambda e: errs.append(str(e)))
            pg.on('console', lambda m: m.type == 'error' and errs.append(m.text))
            pg.goto(URL)
            if name == 's26ultra' and opps == 1: pg.screenshot(path=f'{OUT}/0-setup.png')
            pg.click(f'.seg >> nth=0 >> text="{opps}"')
            pg.click('text=Start')
            pg.wait_for_timeout(300)
            turns = 0
            for _ in range(160):
                pg.wait_for_timeout(120)
                if pg.is_visible('#modal') and pg.locator('#sheet button:has-text("Clockwise")').count():
                    pg.locator('#sheet button:has-text("Clockwise")').first.click(); continue
                if pg.is_visible('#modal') and pg.locator('#sheet h2:has-text("attacks"), #sheet h2:has-text("Help defend")').count():
                    if name == 's26ultra' and not os.path.exists(f'{OUT}/3-defense-{opps}.png'): pg.screenshot(path=f'{OUT}/3-defense-{opps}.png')
                    pg.locator('#sheet button').last.click(); continue
                if pg.is_visible('#modal') and pg.locator('text=New game').count():
                    break
                if pg.locator('#turn:has-text("Your turn")').count() and not pg.is_visible('#modal'):
                    r = no_scroll(pg)
                    if r['scroll'] or r['bad']: fails.append((name, opps, r))
                    if turns == 2 and name == 's26ultra': pg.screenshot(path=f'{OUT}/1-board-{opps}.png')
                    pg.locator('#hand .card').first.click()
                    if turns == 2 and name == 's26ultra': pg.screenshot(path=f'{OUT}/2-card-{opps}.png')
                    enabled = pg.locator('#sheet button.primary:not([disabled])')
                    if enabled.count():
                        enabled.first.click()
                        pg.wait_for_timeout(50)
                        if pg.locator('.tok.target').count(): pg.locator('.tok.target').first.click()
                    elif pg.locator('#sheet button:has-text("Discard")').count():
                        pg.click('#sheet button:has-text("Discard")'); pg.locator('.ctl button').first.click()
                    else:
                        pg.click('#sheet button:has-text("Close")'); pg.locator('.ctl button:has-text("Pass")').first.click()
                    turns += 1
                    if turns >= 12: break
            if name == 's26ultra': pg.screenshot(path=f'{OUT}/4-later-{opps}.png')
            print(name, opps, 'opps: human turns played', turns, 'errors', errs[:3])
            if errs: fails.append((name, opps, errs[:3]))
            pg.close()
    pg = b.new_page(viewport={'width': 384, 'height': 832}, device_scale_factor=2)
    pg.goto(URL); pg.click('text=How to play'); pg.screenshot(path=f'{OUT}/5-rules.png')
    pg.click('text=Cards'); pg.screenshot(path=f'{OUT}/6-cards.png')
    b.close()
    print('FAIL' if fails else 'OK', fails)
