#!/usr/bin/env python3
"""Playwright WebKit 截圖 + 行動版 metrics（iPhone 13 / 14 × light / dark）。

用法（專案根目錄）：
    /path/to/python tools/shots.py [--out DIR ...]

- 以標準庫 http.server 只在 127.0.0.1 服務專案目錄，結束時關閉。
- 攔截並阻擋所有非本機 request（含 api.x.ai）；不填 API 金鑰、不按「用 AI 寫」。
- 朗讀畫面用頁面既有 class 模擬（headless WebKit 沒有真實語音）。
"""
import argparse
import datetime
import functools
import http.server
import json
import os
import shutil
import sys
import threading
from urllib.parse import urlparse
from zoneinfo import ZoneInfo

from playwright.sync_api import sync_playwright

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
DEFAULT_OUTS = [
    os.path.join(os.path.dirname(ROOT), 'bedtime-story-maker-report', 'shots'),
    os.path.join(ROOT, 'docs', 'screenshots'),
]
DEVICES = [('iphone13', 'iPhone 13'), ('iphone14', 'iPhone 14')]
SCHEMES = ['light', 'dark']
EXTRA_WIDTHS = [360, 375, 390]
EXTRA_HEIGHT = 664
HERO_NAME = '小花'  # 通用名字
FORM = {'hero-type': 'animal', 'place': 'garden', 'moral': 'kindness', 'length': 'medium'}
# 與 Web Speech 聲音清單有關、無害的訊息（記錄但不算錯誤）
BENIGN_PATTERNS = ('speechSynthesis', 'voiceschanged', 'getVoices', 'voice')


class QuietHandler(http.server.SimpleHTTPRequestHandler):
    def log_message(self, *args):
        pass


def start_server():
    handler = functools.partial(QuietHandler, directory=ROOT)
    httpd = http.server.ThreadingHTTPServer(('127.0.0.1', 0), handler)
    t = threading.Thread(target=httpd.serve_forever, daemon=True)
    t.start()
    return httpd


def is_local(url):
    p = urlparse(url)
    if p.scheme in ('data', 'blob', 'about'):
        return True
    return p.hostname in ('127.0.0.1', 'localhost')


METRICS_JS = r"""
() => {
  const vis = (el) => {
    const r = el.getBoundingClientRect();
    if (r.width === 0 || r.height === 0) return false;
    const cs = getComputedStyle(el);
    if (cs.visibility === 'hidden' || cs.display === 'none') return false;
    if (el.closest('[hidden]')) return false;
    // 收合的 <details> 內容不算
    const d = el.closest('details');
    if (d && !d.open && !el.closest('summary')) return false;
    return true;
  };
  const sel = 'button, a, select, input[type=text], input[type=password], input[type=checkbox], summary, .btn';
  const targets = [];
  for (const el of document.querySelectorAll(sel)) {
    if (!vis(el)) continue;
    // skip link 平時移出畫面，focus 才出現
    if (el.classList.contains('skip-link')) continue;
    const r = el.getBoundingClientRect();
    let h = r.height, w = r.width, via = null;
    // checkbox 的可點範圍 = checkbox + label（整列）
    if (el.type === 'checkbox') {
      const row = el.closest('.field--check');
      if (row) { const rr = row.getBoundingClientRect(); h = Math.max(h, rr.height); w = Math.max(w, rr.width); via = '.field--check row'; }
    }
    targets.push({ desc: el.tagName.toLowerCase() + (el.id ? '#' + el.id : '') + (el.type && el.tagName === 'INPUT' ? '[' + el.type + ']' : ''),
                   height: Math.round(h * 100) / 100, width: Math.round(w * 100) / 100, via });
  }
  targets.sort((a, b) => a.height - b.height);
  const minH = targets.length ? targets[0] : null;
  const narrow = targets.filter((t) => t.width < 44);
  // 文字大小抽樣：所有可見、含直接文字節點的元素
  const fonts = [];
  for (const el of document.querySelectorAll('body *')) {
    if (['SCRIPT', 'STYLE', 'svg', 'IMG'].includes(el.tagName)) continue;
    const own = Array.from(el.childNodes).some((n) => n.nodeType === 3 && n.textContent.trim());
    if (!own || !vis(el)) continue;
    if (el.classList.contains('skip-link')) continue;
    fonts.push({ desc: el.tagName.toLowerCase() + (el.id ? '#' + el.id : '') + (el.className && typeof el.className === 'string' ? '.' + el.className.trim().split(/\s+/).join('.') : ''),
                 px: parseFloat(getComputedStyle(el).fontSize) });
  }
  fonts.sort((a, b) => a.px - b.px);
  const pick = (q) => { const e = document.querySelector(q); return e ? parseFloat(getComputedStyle(e).fontSize) : null; };
  return {
    innerWidth: window.innerWidth,
    innerHeight: window.innerHeight,
    devicePixelRatio: window.devicePixelRatio,
    scrollWidth: document.documentElement.scrollWidth,
    noHorizontalOverflow: document.documentElement.scrollWidth <= window.innerWidth,
    tapTargets: targets.length,
    minTapHeight: minH,
    tapTargetsNarrowerThan44: narrow,
    tapHeightOk: !minH || minH.height >= 44,
    textElementsSampled: fonts.length,
    minFont: fonts.length ? fonts[0] : null,
    fontsUnder16: fonts.filter((f) => f.px < 16),
    fontSamples: { label: pick('label'), hint: pick('.hint'), body: pick('body'), storyP: pick('#story-body p'),
                   favMeta: pick('.fav-item__meta'), notice: pick('#ai-risk'), footer: pick('.site-footer p'), status: pick('#status') },
    fontOk: !fonts.length || fonts[0].px >= 16,
  };
}
"""


def new_context(browser, device_name, scheme, viewport=None):
    opts = dict(DEVICE_TABLE[device_name])
    opts.pop('default_browser_type', None)  # 只用 webkit；dict 本身不能帶這個 key 給 new_context
    if viewport:
        opts['viewport'] = viewport
        opts['screen'] = viewport
    ctx = browser.new_context(**opts, color_scheme=scheme, locale='zh-TW', timezone_id='Asia/Taipei',
                              service_workers='block')
    return ctx


def attach_guards(page, log):
    def route(r):
        if is_local(r.request.url):
            r.continue_()
        else:
            log['blocked'].append(r.request.url)
            r.abort()
    page.route('**/*', route)

    def on_console(msg):
        if msg.type == 'error':
            text = msg.text
            (log['benign'] if any(p in text for p in BENIGN_PATTERNS) else log['consoleErrors']).append(text)
    page.on('console', on_console)
    page.on('pageerror', lambda e: log['pageErrors'].append(str(e)))


def wait_until(page, fn, timeout=10000):
    """Poll page.evaluate(fn) until truthy. (wait_for_function 會被頁面 CSP 擋 eval，所以自行輪詢。)"""
    import time
    end = time.monotonic() + timeout / 1000
    while True:
        if page.evaluate(fn):
            return
        if time.monotonic() > end:
            raise TimeoutError('wait_until timed out: ' + fn)
        page.wait_for_timeout(50)


def wait_ready(page):
    wait_until(page, "() => document.getElementById('hero-type').options.length >= 5")


def generate_story(page):
    page.fill('#hero-name', HERO_NAME)
    for k, v in FORM.items():
        page.select_option('#' + k, v)
    page.click('#btn-generate')
    wait_until(page,
        "() => document.querySelectorAll('#story-body p:not(.story-placeholder)').length >= 8 && "
        "document.getElementById('story-title').textContent.trim() !== '' && "
        "!document.querySelector('#story-body .story-placeholder') && "
        "document.getElementById('story-body').textContent.includes('小花')")


def scroll_to(page, selector, block='start'):
    page.evaluate("([s, b]) => document.querySelector(s).scrollIntoView({block: b, behavior: 'instant'})", [selector, block])
    page.wait_for_timeout(150)


def simulate_playing(page):
    # 只用頁面既有 class/文字模擬「朗讀中」視覺狀態，不觸發真正的 speechSynthesis。
    page.evaluate("""() => {
      const panel = document.getElementById('story-panel');
      panel.classList.add('is-playing');
      document.body.classList.add('is-playing');
      const ps = document.querySelectorAll('#story-body p');
      ps.forEach((p) => p.classList.remove('is-reading'));
      // 高亮倒數第三段，讓朗讀段落與下方朗讀按鈕能同時在畫面內
      const target = ps[Math.max(0, ps.length - 3)];
      if (target) target.classList.add('is-reading');
      const s = window.BSMI18n.t('status.playing');
      document.getElementById('status').textContent = s;
      document.getElementById('btn-play').disabled = true;
      document.getElementById('btn-pause').disabled = false;
      document.getElementById('btn-resume').disabled = true;
      document.getElementById('btn-stop').disabled = false;
    }""")


def clear_playing(page):
    page.evaluate("""() => {
      document.getElementById('story-panel').classList.remove('is-playing');
      document.body.classList.remove('is-playing');
      document.querySelectorAll('#story-body .is-reading').forEach((p) => p.classList.remove('is-reading'));
      document.getElementById('status').textContent = '';
      document.getElementById('btn-play').disabled = false;
      ['btn-pause', 'btn-resume', 'btn-stop'].forEach((id) => { document.getElementById(id).disabled = true; });
    }""")


def run_device(browser, base, key, device_name, scheme, out, shots):
    log = {'pageErrors': [], 'consoleErrors': [], 'benign': [], 'blocked': [], 'screenshotArtifacts': []}
    ctx = new_context(browser, device_name, scheme)
    page = ctx.new_page()
    attach_guards(page, log)
    page.goto(base + '/index.html')
    wait_ready(page)
    wait_until(page, "() => document.getElementById('app-title').textContent === '睡前故事產生器'")
    metrics = {}

    def shot(num, name):
        fn = f'{key}-{scheme}-{num}-{name}.png'
        # Playwright 在 WebKit 截圖時會注入自己的 <style>，被頁面 CSP（style-src 'self'）拒絕而產生一則
        # console error。只把「截圖期間」出現的這類訊息歸為工具副作用，其餘仍算錯誤。
        before = len(log['consoleErrors'])
        page.screenshot(path=os.path.join(out, fn))
        page.wait_for_timeout(100)
        new = log['consoleErrors'][before:]
        del log['consoleErrors'][before:]
        for m in new:
            (log['screenshotArtifacts'] if 'Refused to apply a stylesheet' in m else log['consoleErrors']).append(m)
        shots.append(fn)

    # 01 表單
    scroll_to(page, '#form-panel')
    page.evaluate("window.scrollTo(0, 0)")
    metrics['01-form'] = page.evaluate(METRICS_JS)
    shot('01', 'form')

    # 02 故事
    generate_story(page)
    page.evaluate("document.activeElement && document.activeElement.blur()")
    scroll_to(page, '#story-panel')
    metrics['02-story'] = page.evaluate(METRICS_JS)
    shot('02', 'story')

    # 03 朗讀中（模擬）
    simulate_playing(page)
    scroll_to(page, '#speech-bar', 'end')
    metrics['03-playing'] = page.evaluate(METRICS_JS)
    metrics['03-playing']['statusText'] = page.text_content('#status')
    shot('03', 'playing')
    clear_playing(page)

    # 04 收藏
    page.click('#btn-favorite')
    page.wait_for_selector('#fav-list li.fav-item')
    page.evaluate("document.activeElement && document.activeElement.blur()")
    scroll_to(page, '#fav-panel', 'start')
    metrics['04-favorites'] = page.evaluate(METRICS_JS)
    shot('04', 'favorites')

    # 05 英文介面
    page.select_option('#ui-lang', 'en')
    wait_until(page, "() => document.getElementById('app-title').textContent === 'Bedtime Story Maker'")
    page.evaluate("document.activeElement && document.activeElement.blur()")
    page.evaluate("window.scrollTo(0, 0)")
    page.wait_for_timeout(150)
    metrics['05-english'] = page.evaluate(METRICS_JS)
    shot('05', 'english')
    page.select_option('#ui-lang', 'zh-TW')
    wait_until(page, "() => document.getElementById('app-title').textContent === '睡前故事產生器'")

    # 06 AI 設定（金鑰空白、開關關閉、不按「用 AI 寫」）
    page.evaluate("document.getElementById('ai-panel').open = true")
    page.evaluate("document.activeElement && document.activeElement.blur()")
    scroll_to(page, '#ai-panel', 'start')
    state = page.evaluate("({key: document.getElementById('ai-key').value, enabled: document.getElementById('ai-enable').checked,"
                          " aiWriteDisabled: document.getElementById('btn-ai-write').disabled})")
    assert state['key'] == '' and not state['enabled'], state
    metrics['06-ai'] = page.evaluate(METRICS_JS)
    metrics['06-ai']['aiState'] = state
    shot('06', 'ai')

    ctx.close()
    return {'device': device_name, 'colorScheme': scheme, 'scenes': metrics, 'log': log}


def run_width(browser, base, width, scheme='light'):
    log = {'pageErrors': [], 'consoleErrors': [], 'benign': [], 'blocked': [], 'screenshotArtifacts': []}
    ctx = new_context(browser, 'iPhone 13', scheme, viewport={'width': width, 'height': EXTRA_HEIGHT})
    page = ctx.new_page()
    attach_guards(page, log)
    page.goto(base + '/index.html')
    wait_ready(page)
    m = {'form': page.evaluate(METRICS_JS)}
    generate_story(page)
    page.click('#btn-favorite')
    page.wait_for_selector('#fav-list li.fav-item')
    page.evaluate("document.getElementById('ai-panel').open = true")
    m['story+fav+aiOpen'] = page.evaluate(METRICS_JS)
    page.select_option('#ui-lang', 'en')
    wait_until(page, "() => document.getElementById('app-title').textContent === 'Bedtime Story Maker'")
    m['english'] = page.evaluate(METRICS_JS)
    ctx.close()
    return {'viewport': {'width': width, 'height': EXTRA_HEIGHT}, 'baseDevice': 'iPhone 13', 'colorScheme': scheme,
            'scenes': m, 'log': log}


def summarize(runs):
    scenes = [s for r in runs for s in r['scenes'].values()]
    min_tap = min((s['minTapHeight'] for s in scenes if s['minTapHeight']), key=lambda x: x['height'])
    min_font = min((s['minFont'] for s in scenes if s['minFont']), key=lambda x: x['px'])
    narrow = sorted({t['desc'] + ' w=' + str(t['width']) for s in scenes for t in s['tapTargetsNarrowerThan44']})
    return {
        'allNoHorizontalOverflow': all(s['noHorizontalOverflow'] for s in scenes),
        'maxScrollWidthMinusInnerWidth': max(s['scrollWidth'] - s['innerWidth'] for s in scenes),
        'minTapHeight': min_tap,
        'allTapHeightOk': all(s['tapHeightOk'] for s in scenes),
        'tapTargetsNarrowerThan44': narrow,
        'minFont': min_font,
        'allFontOk': all(s['fontOk'] for s in scenes),
        'pageErrors': sum(len(r['log']['pageErrors']) for r in runs),
        'consoleErrors': sum(len(r['log']['consoleErrors']) for r in runs),
        'benignSpeechMessages': sum(len(r['log']['benign']) for r in runs),
        'playwrightScreenshotCspNotices': sum(len(r['log']['screenshotArtifacts']) for r in runs),
        'blockedNonLocalRequests': sorted({u for r in runs for u in r['log']['blocked']}),
    }


def write_md(path, data):
    s = data['summary']
    lines = [
        '# 截圖 metrics（自動產生：`tools/shots.py`）', '',
        f"- 時間（Asia/Taipei）：{data['generatedAt']}",
        f"- 瀏覽器：WebKit {data['webkitVersion']}（Playwright {data['playwrightVersion']}）",
        f"- 截圖數：{len(data['screenshots'])}", '',
        '| 項目 | 結果 |', '|---|---|',
        f"| scrollWidth ≤ innerWidth（全部） | {'✅' if s['allNoHorizontalOverflow'] else '❌'}（最大差 {s['maxScrollWidthMinusInnerWidth']}px） |",
        f"| 最小可點高度 | {s['minTapHeight']['height']}px（{s['minTapHeight']['desc']}）{'✅' if s['allTapHeightOk'] else '❌'} |",
        f"| 寬度 < 44px 的可點元素 | {', '.join(s['tapTargetsNarrowerThan44']) or '無'} |",
        f"| 最小文字 | {s['minFont']['px']}px（{s['minFont']['desc']}）{'✅' if s['allFontOk'] else '❌'} |",
        f"| pageerror / console error | {s['pageErrors']} / {s['consoleErrors']} |",
        f"| Web Speech 相關無害訊息 | {s['benignSpeechMessages']} |",
        f"| Playwright 截圖注入 style 被 CSP 拒絕（工具副作用，非 app 錯誤） | {s['playwrightScreenshotCspNotices']} |",
        f"| 被阻擋的非本機請求 | {', '.join(s['blockedNonLocalRequests']) or '無'} |",
        '', '## 各情境', '', '| 情境 | innerWidth | scrollWidth | 最小高度 | 最小字級 |', '|---|---|---|---|---|',
    ]
    for r in data['runs']:
        label = (r.get('device') or f"{r['viewport']['width']}×{r['viewport']['height']}") + ' ' + r['colorScheme']
        for name, m in r['scenes'].items():
            lines.append(f"| {label} · {name} | {m['innerWidth']} | {m['scrollWidth']} | "
                         f"{m['minTapHeight']['height'] if m['minTapHeight'] else '-'} | {m['minFont']['px'] if m['minFont'] else '-'} |")
    lines.append('')
    with open(path, 'w', encoding='utf-8') as f:
        f.write('\n'.join(lines))


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument('--out', action='append', help='output dir (repeatable); default: report/shots + docs/screenshots')
    args = ap.parse_args()
    outs = args.out or DEFAULT_OUTS
    for o in outs:
        os.makedirs(o, exist_ok=True)
    primary = outs[0]

    httpd = start_server()
    base = f'http://127.0.0.1:{httpd.server_address[1]}'
    shots, runs = [], []
    try:
        with sync_playwright() as p:
            global DEVICE_TABLE
            DEVICE_TABLE = p.devices
            browser = p.webkit.launch()
            try:
                for key, dev in DEVICES:
                    for scheme in SCHEMES:
                        runs.append(run_device(browser, base, key, dev, scheme, primary, shots))
                        print(f'done {key} {scheme}', file=sys.stderr)
                for w in EXTRA_WIDTHS:
                    runs.append(run_width(browser, base, w))
                version = browser.version
            finally:
                browser.close()
    finally:
        httpd.shutdown()
        httpd.server_close()

    from importlib.metadata import version as pkg_version
    data = {
        'generatedAt': datetime.datetime.now(ZoneInfo('Asia/Taipei')).isoformat(timespec='seconds'),
        'timezone': 'Asia/Taipei',
        'webkitVersion': version,
        'playwrightVersion': pkg_version('playwright'),
        'screenshots': shots,
        'summary': summarize(runs),
        'runs': runs,
    }
    with open(os.path.join(primary, 'metrics.json'), 'w', encoding='utf-8') as f:
        json.dump(data, f, ensure_ascii=False, indent=2)
    write_md(os.path.join(primary, 'METRICS.md'), data)
    for o in outs[1:]:
        for fn in shots + ['metrics.json', 'METRICS.md']:
            shutil.copy2(os.path.join(primary, fn), os.path.join(o, fn))
    print(json.dumps(data['summary'], ensure_ascii=False, indent=2))


DEVICE_TABLE = {}

if __name__ == '__main__':
    main()
