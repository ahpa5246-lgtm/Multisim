#!/usr/bin/env python3
"""Independent offline acceptance for authorized, self-contained HTML fixtures.

Install in a separate virtual environment:
  python -m pip install playwright==1.57.0 Pillow==12.3.0 numpy==2.3.5 scikit-image==0.26.0 beautifulsoup4==4.14.3 lxml==6.1.1
  python -m playwright install chromium
Run on a disposable, network-isolated machine/container without credentials:
  python parity_lab.py --self-test --out ./parity-evidence
  python parity_lab.py --reference ref.html --candidate clone.html --suite suite.json --out ./parity-evidence
Suite example: {"steps":[{"action":"click","selector":"#run"},{"action":"text","selector":"#result","value":"42"}]}
The suite must be written by the operator, not the generation model. No website download or automatic publication.
"""
import argparse
import io
import json
import os
from pathlib import Path

import numpy as np
from PIL import Image
from playwright.sync_api import sync_playwright
from skimage.metrics import structural_similarity
from bs4 import BeautifulSoup

WIDTHS = (1440, 768, 390)
ORIGIN = 'https://appforge-fixture.invalid/'


def validate_suite(suite):
    steps = suite['steps']
    if not isinstance(steps, list) or not 1 <= len(steps) <= 40:
        raise ValueError('Suite must contain 1–40 steps')
    if not any(s['action'] in ('text', 'value', 'count', 'visible') for s in steps):
        raise ValueError('At least one independent assertion is required')
    for s in steps:
        if s['action'] not in ('click', 'fill', 'text', 'value', 'count', 'visible', 'reload'):
            raise ValueError('Unsupported action')
        if s['action'] != 'reload' and not 0 < len(s['selector']) <= 300:
            raise ValueError('Invalid selector')
    limit = suite.get('max_pixel_change', 0.03)
    minimum = suite.get('min_ssim', 0.97)
    if not 0 <= limit <= 1 or not 0 <= minimum <= 1:
        raise ValueError('Invalid visual thresholds')
    return steps, limit, minimum


def static_findings(html):
    doc = BeautifulSoup(html, 'lxml')
    ids = [e['id'] for e in doc.select('[id]')]
    return {'missing_alt': sum(not e.has_attr('alt') for e in doc.select('img')),
            'duplicate_ids': len(ids) - len(set(ids)),
            'missing_lang': int(not (doc.html and doc.html.get('lang'))),
            'missing_title': int(not (doc.title and doc.title.get_text(strip=True)))}


def pixels(a, b, diff_path):
    x = np.asarray(Image.open(io.BytesIO(a)).convert('RGB'))
    y = np.asarray(Image.open(io.BytesIO(b)).convert('RGB'))
    if x.shape != y.shape:
        raise ValueError('Screenshot dimensions differ')
    delta = np.abs(x.astype(np.int16) - y.astype(np.int16))
    changed = (delta.max(axis=2) > 16)
    Image.fromarray(np.where(changed[..., None], [255, 0, 80], x // 3).astype(np.uint8)).save(diff_path)
    return {'pixel_change': float(changed.mean()),
            'ssim': float(structural_similarity(x, y, channel_axis=2, data_range=255))}


def inspect(browser, html, width, steps, destination):
    context = browser.new_context(viewport={'width': width, 'height': 900}, device_scale_factor=1,
                                  service_workers='block', accept_downloads=False, reduced_motion='reduce')
    errors, blocked, checks = [], [], []
    def route(r):
        if r.request.url == ORIGIN and r.request.method == 'GET' and r.request.is_navigation_request():
            r.fulfill(status=200, content_type='text/html', body=html,
                      headers={'Content-Security-Policy': "default-src 'none'; script-src 'unsafe-inline'; style-src 'unsafe-inline'; img-src data:; connect-src 'none'; frame-src 'none'; form-action 'none'; base-uri 'none'"})
        else:
            blocked.append(r.request.url[:200])
            r.abort()
    context.route('**/*', route)
    context.route_web_socket('**/*', lambda ws: ws.close())
    page = context.new_page()
    page.on('pageerror', lambda error: errors.append(str(error)[:300]))
    page.on('dialog', lambda dialog: dialog.dismiss())
    context.add_init_script('window.open=()=>null')
    try:
        page.goto(ORIGIN, wait_until='load', timeout=5000)
        page.evaluate('document.fonts.ready')
        initial = page.screenshot(animations='disabled', timeout=5000)
        overflow = page.evaluate('document.documentElement.scrollWidth > innerWidth + 1')
        for step in steps:
            action = step['action']
            try:
                loc = page.locator(step['selector']) if action != 'reload' else None
                if action == 'click': loc.click(timeout=2000)
                elif action == 'fill': loc.fill(str(step['value']), timeout=2000)
                elif action == 'reload': page.reload(wait_until='load', timeout=5000)
                elif action in ('text', 'value', 'count', 'visible'):
                    expected = step['value']
                    actual = {'text': lambda: loc.inner_text(timeout=2000).strip(),
                              'value': lambda: loc.input_value(timeout=2000),
                              'count': loc.count, 'visible': loc.is_visible}[action]()
                    if actual != (str(expected) if action in ('text', 'value') else expected):
                        raise ValueError('Assertion mismatch')
                checks.append({'action': action, 'passed': True})
            except Exception as exc:
                checks.append({'action': action, 'passed': False, 'error': str(exc)[:300] or 'Assertion mismatch'})
        final = page.screenshot(animations='disabled', timeout=5000)
        for name, shot in [('initial', initial), ('final', final)]:
            (destination / (name + '.png')).write_bytes(shot)
        return {'checks': checks, 'errors': errors, 'blocked': blocked[:20], 'overflow': overflow}, (initial, final)
    finally:
        context.close()


def compare(browser, reference, candidate, suite, out):
    steps, limit, minimum = validate_suite(suite)
    out.mkdir(parents=True, exist_ok=True)
    baseline, proposed = static_findings(reference), static_findings(candidate)
    regression = {k: proposed[k] - baseline[k] for k in baseline if proposed[k] > baseline[k]}
    views = []
    for width in WIDTHS:
        folder = out / str(width)
        a, b = folder / 'reference', folder / 'candidate'
        a.mkdir(parents=True, exist_ok=True); b.mkdir(parents=True, exist_ok=True)
        ra, sa = inspect(browser, reference, width, steps, a)
        rb, sb = inspect(browser, candidate, width, steps, b)
        visual = {state: pixels(x, y, folder / (state + '-diff.png')) for state, x, y in zip(('initial', 'final'), sa, sb)}
        functional = all(c['passed'] for c in ra['checks'] + rb['checks']) and not (ra['errors'] or rb['errors'] or ra['blocked'] or rb['blocked'])
        passed = functional and not (ra['overflow'] or rb['overflow']) and all(v['pixel_change'] <= limit and v['ssim'] >= minimum for v in visual.values())
        views.append({'width': width, 'passed': passed, 'functional': functional, 'visual': visual, 'reference': ra, 'candidate': rb})
    result = {'passed': not regression and all(v['passed'] for v in views), 'reference_static': baseline,
              'candidate_static': proposed, 'static_regressions': regression, 'views': views,
              'limits': ['Offline single HTML only; no backend or external assets.', 'Static accessibility checks are not a WCAG audit.', 'Only operator-authored journeys and sampled viewport/state screenshots are covered.']}
    (out / 'report.json').write_text(json.dumps(result, indent=2), encoding='utf-8')
    return result


def self_test(browser, out):
    cases = [
        ('counter', '<button id="run" onclick="n.textContent=Number(n.textContent)+1">Add</button><output id="n">0</output>', [{'action':'click','selector':'#run'},{'action':'text','selector':'#n','value':'1'}]),
        ('calculator', '<input id="x" type="number"><button id="run" onclick="n.textContent=Number(x.value)*2">Double</button><output id="n">0</output>', [{'action':'fill','selector':'#x','value':'21'},{'action':'click','selector':'#run'},{'action':'text','selector':'#n','value':'42'}]),
        ('persistent-list', '<input id="x"><button id="run" onclick="localStorage.item=x.value;n.textContent=x.value">Save</button><output id="n"></output><script>n.textContent=localStorage.item||""</script>', [{'action':'fill','selector':'#x','value':'test item'},{'action':'click','selector':'#run'},{'action':'reload'},{'action':'text','selector':'#n','value':'test item'}]),
    ]
    results = []
    for name, body, steps in cases:
        ref = '<!doctype html><html lang="en"><title>Fixture</title><body style="background:white;color:black">'+body+'</body></html>'
        bad = ref.replace('lang="en"','').replace('background:white','background:navy').replace('onclick="','data-disabled="')
        good = compare(browser, ref, ref, {'steps':steps}, out / name / 'positive')
        negative = compare(browser, ref, bad, {'steps':steps}, out / name / 'negative')
        detected = bool(negative['static_regressions']) and all(not v['functional'] and v['visual']['initial']['pixel_change'] > 0.03 for v in negative['views'])
        results.append({'case':name, 'positive_passed':good['passed'], 'negative_rejected':not negative['passed'] and detected})
    print(json.dumps(results, indent=2))
    return all(r['positive_passed'] and r['negative_rejected'] for r in results)


def unit_test(out):
    out.mkdir(parents=True, exist_ok=True)
    def shot(color):
        buf = io.BytesIO(); Image.new('RGB', (80, 80), color).save(buf, format='PNG'); return buf.getvalue()
    a, b = shot('white'), shot('black')
    same, different = pixels(a, a, out/'same.png'), pixels(a, b, out/'different.png')
    if same != {'pixel_change': 0.0, 'ssim': 1.0} or different['pixel_change'] != 1.0 or different['ssim'] >= 0.1:
        raise RuntimeError('Image control failed')
    good = static_findings('<html lang="en"><title>T</title><img alt=""><p id="a"></p></html>')
    bad = static_findings('<html><img><p id="a"></p><p id="a"></p></html>')
    if any(good.values()) or bad != dict(missing_alt=1, duplicate_ids=1, missing_lang=1, missing_title=1):
        raise RuntimeError('HTML control failed')
    for invalid in ({'steps':[{'action':'click','selector':'#run'}]}, {'steps':[{'action':'exec','selector':'#run'}]}, {'steps':[{'action':'text','selector':'#run','value':'x'}], 'min_ssim':2}):
        try: validate_suite(invalid)
        except ValueError: continue
        raise RuntimeError('Invalid suite accepted')
    validate_suite({'steps':[{'action':'text','selector':'#run','value':'x'}]})
    result = {'image_positive': same, 'image_negative': different, 'html_positive': good, 'html_negative': bad, 'suite_validation':'passed', 'browser':'not executed by unit test'}
    (out/'unit-report.json').write_text(json.dumps(result, indent=2), encoding='utf-8')
    print(json.dumps(result, indent=2))


def load_html(path):
    p = Path(path)
    if p.stat().st_size > 2 * 1024 * 1024:
        raise ValueError('HTML exceeds 2 MiB')
    return p.read_text(encoding='utf-8')


def main():
    p = argparse.ArgumentParser(description=__doc__)
    p.add_argument('--reference'); p.add_argument('--candidate'); p.add_argument('--suite')
    p.add_argument('--out', required=True, type=Path); p.add_argument('--self-test', action='store_true'); p.add_argument('--unit-test', action='store_true')
    args = p.parse_args()
    if args.unit_test:
        unit_test(args.out)
        return
    if not args.self_test and not all((args.reference,args.candidate,args.suite)):
        p.error('Provide --reference, --candidate and --suite, or --self-test')
    with sync_playwright() as pw:
        browser = pw.chromium.launch(executable_path=os.environ.get('APPFORGE_CHROMIUM_PATH') or None, headless=True)
        try:
            passed = self_test(browser, args.out) if args.self_test else compare(browser, load_html(args.reference), load_html(args.candidate), json.loads(Path(args.suite).read_text(encoding='utf-8')), args.out)['passed']
        finally:
            browser.close()
    print('PASS' if passed else 'FAIL')
    raise SystemExit(0 if passed else 1)


if __name__ == '__main__':
    main()
