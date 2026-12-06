#!/usr/bin/env python3
"""Playwright WebKit 截圖 + 行動版 metrics（iPhone 13 / 14 × light / dark）。

用法（專案根目錄）：
    /path/to/python tools/shots.py [--out DIR ...]

- 以標準庫 http.server 只在 127.0.0.1 服務專案目錄，結束時關閉。
- 攔截並阻擋所有非本機 request（含 api.x.ai）；不填 API 金鑰、不按「用 AI 寫」。
- 朗讀畫面用頁面既有 class 模擬（headless WebKit 沒有真實語音）。
- 【模擬】語音清單：headless WebKit 沒有任何 TTS 語音，所以每個 context 都用 Playwright 的
  `add_init_script` 注入「假的」`speechSynthesis`／`SpeechSynthesisUtterance`（FAKE_SPEECH_JS）。
  清單裡的「示範中文語音 A／B」「Demo English Voice A／B」都是虛構的示意語音，不是任何裝置的真實清單；
  假的 speak() 不出聲，只在數毫秒後依序觸發 onstart／onend。這只是測試注入，沒有改 repo 程式。
- 【模擬】睡前模式全暗：用 Playwright `page.clock`（install 後時間照常流動）快轉頁面計時器，
  讓「唸完 → 25 秒淡出 → 全暗」不必真的等；CSS transition 仍以真實時間跑完（另等 7 秒）。
- 背景聲音面板只展開、改選單，不按播放（headless 沒有音訊裝置，也不建立 AudioContext）。
- 只刪除本腳本自己產生的檔案（iphone1x-*-NN-*.png、metrics.json、METRICS.md），再重拍。
- `--only 09,10`：只重拍指定畫面，**不清除任何檔案**；其他畫面的 PNG 不動，metrics.json／METRICS.md
  以各輸出目錄既有的檔案為底，只替換指定畫面（與寬度情境的睡前畫面）的紀錄。
- `--en-dark-out PATH`：另拍一張英文介面的全暗畫面（iPhone 14 淺色）到 PATH，不列入 11 畫面清單。
- 「輕點喚醒」佈局檢查（WAKE_LAYOUT_JS）：按鈕不得與可見的頁尾或 #status 重疊；失敗時以非 0 結束。
"""
import argparse
import datetime
import functools
import http.server
import json
import os
import re
import shutil
import sys
import threading
from urllib.parse import urlparse
from zoneinfo import ZoneInfo

from playwright.sync_api import sync_playwright

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
REPORT = os.path.join(os.path.dirname(ROOT), 'bedtime-story-maker-report')
DEFAULT_OUTS = [
    os.path.join(ROOT, 'docs', 'screenshots'),
    os.path.join(REPORT, 'shots'),
    os.path.join(REPORT, 'read-aloud', 'shots'),
]
# 本腳本產生的檔名（清除時只刪這些）
GENERATED_RE = re.compile(r'^iphone1[34]-(light|dark)-\d\d-[a-z0-9-]+\.png$')
GENERATED_FILES = ('metrics.json', 'METRICS.md')
DEVICES = [('iphone13', 'iPhone 13'), ('iphone14', 'iPhone 14')]
SCHEMES = ['light', 'dark']
EXTRA_WIDTHS = [360, 375, 390]
EXTRA_HEIGHT = 664
HERO_NAME = '小花'  # 通用名字
FORM = {'hero-type': 'animal', 'place': 'garden', 'moral': 'kindness', 'length': 'medium'}
# 睡前全暗前的快轉總長：故事全部唸完（假語音每句數毫秒 + 句間停頓）＋ 25 秒淡出，留足餘裕
SLEEP_FAST_FORWARD_MS = 240000

# 【模擬】假的 Web Speech（Playwright add_init_script 注入；不是 repo 程式）。
# 語音清單是虛構的示意語音；speak() 不出聲，只依序觸發 onstart／onend。
FAKE_SPEECH_JS = r"""
(() => {
  const voices = [
    { name: '示範中文語音 A', lang: 'zh-TW', voiceURI: 'demo-zh-tw-a', localService: true, default: true },
    { name: '示範中文語音 B', lang: 'zh-TW', voiceURI: 'demo-zh-tw-b', localService: true, default: false },
    { name: 'Demo English Voice A', lang: 'en-US', voiceURI: 'demo-en-us-a', localService: true, default: false },
    { name: 'Demo English Voice B', lang: 'en-US', voiceURI: 'demo-en-us-b', localService: false, default: false },
  ];
  class FakeUtterance {
    constructor(text) {
      this.text = String(text == null ? '' : text);
      this.lang = ''; this.voice = null; this.rate = 1; this.pitch = 1; this.volume = 1;
      this.onstart = null; this.onend = null; this.onerror = null; this.onboundary = null;
    }
  }
  const synth = new EventTarget();
  let timers = [];
  synth.speaking = false; synth.pending = false; synth.paused = false;
  synth.getVoices = () => voices.slice();
  synth.speak = (u) => {
    synth.speaking = true;
    timers.push(setTimeout(() => { if (typeof u.onstart === 'function') u.onstart({ utterance: u }); }, 1));
    timers.push(setTimeout(() => { synth.speaking = false; if (typeof u.onend === 'function') u.onend({ utterance: u }); }, 5));
  };
  synth.cancel = () => { timers.forEach(clearTimeout); timers = []; synth.speaking = false; };
  synth.pause = () => { synth.paused = true; };
  synth.resume = () => { synth.paused = false; };
  Object.defineProperty(window, 'speechSynthesis', { value: synth, configurable: true, writable: true });
  Object.defineProperty(window, 'SpeechSynthesisUtterance', { value: FakeUtterance, configurable: true, writable: true });
  window.__BSM_SHOTS_FAKE_SPEECH__ = true;
})();
"""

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


# 「輕點喚醒」與頁尾／狀態列的佈局檢查：按鈕可見時，不得與可見的 .site-footer 或可見且非空的 #status 重疊。
WAKE_LAYOUT_JS = r"""
() => {
  const box = (el) => { const r = el.getBoundingClientRect();
    return { top: Math.round(r.top * 100) / 100, bottom: Math.round(r.bottom * 100) / 100,
             left: Math.round(r.left * 100) / 100, right: Math.round(r.right * 100) / 100,
             width: Math.round(r.width * 100) / 100, height: Math.round(r.height * 100) / 100 }; };
  const visible = (el) => {
    if (!el || el.closest('[hidden]')) return false;
    const cs = getComputedStyle(el), r = el.getBoundingClientRect();
    return cs.visibility !== 'hidden' && cs.display !== 'none' && parseFloat(cs.opacity) !== 0 && r.width * r.height > 0;
  };
  const overlap = (a, b) => a.left < b.right && b.left < a.right && a.top < b.bottom && b.top < a.bottom;
  const wake = document.getElementById('btn-sleep-wake');
  const footer = document.querySelector('.site-footer');
  const status = document.getElementById('status');
  const wakeVisible = visible(wake);
  const footerVisible = visible(footer);
  const statusVisible = visible(status) && status.textContent.trim() !== '';
  const wb = box(wake), fb = box(footer), sb = box(status);
  const footerOverlap = wakeVisible && footerVisible && overlap(wb, fb);
  const statusOverlap = wakeVisible && statusVisible && overlap(wb, sb);
  return {
    wakeVisible, wakeText: wake.textContent, wakeBox: wb,
    wakeBackground: getComputedStyle(wake).backgroundColor,
    footerVisibility: getComputedStyle(footer).visibility, footerVisible, footerHidden: !footerVisible, footerBox: fb,
    statusVisible, statusText: status.textContent, statusBox: sb,
    footerOverlap, statusOverlap,
    pass: !footerOverlap && !statusOverlap,
  };
}
"""


def check_wake_layout(page, where):
    r = page.evaluate(WAKE_LAYOUT_JS)
    r['where'] = where
    flag = 'ok' if r['pass'] else 'FAIL'
    print(f"wake layout {flag}: {where} wakeVisible={r['wakeVisible']} footerHidden={r['footerHidden']} "
          f"footerOverlap={r['footerOverlap']} statusOverlap={r['statusOverlap']}", file=sys.stderr)
    return r


def new_context(browser, device_name, scheme, viewport=None):
    opts = dict(DEVICE_TABLE[device_name])
    opts.pop('default_browser_type', None)  # 只用 webkit；dict 本身不能帶這個 key 給 new_context
    if viewport:
        opts['viewport'] = viewport
        opts['screen'] = viewport
    ctx = browser.new_context(**opts, color_scheme=scheme, locale='zh-TW', timezone_id='Asia/Taipei',
                              service_workers='block')
    ctx.add_init_script(FAKE_SPEECH_JS)  # 【模擬】假語音清單
    return ctx


def new_page(ctx, log):
    page = ctx.new_page()
    # 【模擬】假計時器：install 後時間照常流動，之後可用 run_for 快轉（睡前模式淡出）
    page.clock.install()
    attach_guards(page, log)
    return page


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


def blur(page):
    page.evaluate("document.activeElement && document.activeElement.blur()")


def set_lang(page, lang):
    title = 'Bedtime Story Maker' if lang == 'en' else '睡前故事產生器'
    page.select_option('#ui-lang', lang)
    wait_until(page, f"() => document.getElementById('app-title').textContent === '{title}'")


def open_panel(page, open_id, close_ids=()):
    page.evaluate("([o, cs]) => { cs.forEach((c) => { document.getElementById(c).open = false; });"
                  " document.getElementById(o).open = true; }", [open_id, list(close_ids)])
    page.wait_for_timeout(100)


def voice_state(page):
    return page.evaluate("""() => ({
      fakeSpeech: !!window.__BSM_SHOTS_FAKE_SPEECH__,
      label: document.getElementById('voice-select-label').textContent,
      options: Array.from(document.getElementById('voice-select').options).map((o) => o.textContent),
      selected: document.getElementById('voice-select').selectedOptions[0].textContent,
      voiceNoneHidden: document.getElementById('voice-none').hidden,
      pitch: document.getElementById('speech-pitch-value').textContent,
      pause: document.getElementById('speech-pause-value').textContent,
      hint: document.getElementById('voice-hint').textContent,
    })""")


def show_voice_panel(page, voice_uri):
    open_panel(page, 'voice-panel', ['ambient-panel', 'ai-panel'])
    wait_until(page, "() => document.getElementById('voice-select').options.length >= 3")
    page.select_option('#voice-select', voice_uri)
    blur(page)
    scroll_to(page, '#voice-panel', 'start')
    st = voice_state(page)
    assert st['fakeSpeech'] and st['voiceNoneHidden'] and len(st['options']) >= 3, st
    return st


def show_ambient_panel(page):
    # 只改選單（不按播放；改選單在沒播放時只存設定，不會出聲、不建立 AudioContext）
    open_panel(page, 'ambient-panel', ['voice-panel', 'ai-panel'])
    page.select_option('#ambient-kind', 'rain')
    page.select_option('#ambient-tail', '10')
    blur(page)
    scroll_to(page, '#ambient-panel', 'start')
    return page.evaluate("""() => ({
      kind: document.getElementById('ambient-kind').selectedOptions[0].textContent,
      volume: document.getElementById('ambient-volume-value').textContent,
      tailOptions: Array.from(document.getElementById('ambient-tail').options).map((o) => o.textContent),
      tail: document.getElementById('ambient-tail').selectedOptions[0].textContent,
      button: document.getElementById('btn-ambient').textContent,
      pressed: document.getElementById('btn-ambient').getAttribute('aria-pressed'),
    })""")


def sleep_state(page):
    return page.evaluate("""() => ({
      bodyClass: document.body.className,
      status: document.getElementById('status').textContent,
      sleepButton: document.getElementById('btn-sleep-mode').textContent,
      wakeHidden: document.getElementById('btn-sleep-wake').hidden,
      wakeText: document.getElementById('btn-sleep-wake').textContent,
      overlayBg: getComputedStyle(document.getElementById('sleep-overlay')).backgroundColor,
    })""")


def enter_sleep_dim(page):
    # 背景聲音改回「關閉」，之後按播放才不會嘗試建立 AudioContext
    open_panel(page, 'ambient-panel', ['voice-panel', 'ai-panel'])
    page.select_option('#ambient-kind', 'off')
    page.evaluate("['voice-panel', 'ambient-panel', 'ai-panel'].forEach((i) => { document.getElementById(i).open = false; })")
    page.click('#btn-sleep-mode')
    wait_until(page, "() => document.body.classList.contains('is-sleep-mode')")
    blur(page)
    st = sleep_state(page)
    assert 'is-sleep-mode' in st['bodyClass'] and st['wakeHidden'], st
    return st


def enter_sleep_dark(page):
    # 在睡前模式按「開始朗讀」：假語音每句數毫秒就 onend → 故事唸完 → 淡出 25 秒 → 全暗。
    # 【模擬】用 page.clock.run_for 快轉頁面計時器，再等 CSS transition（6 秒）以真實時間跑完。
    page.click('#btn-play')
    page.clock.run_for(SLEEP_FAST_FORWARD_MS)
    wait_until(page, "() => document.body.classList.contains('sleep-fade-end')")
    page.wait_for_timeout(7000)
    st = sleep_state(page)
    assert not st['wakeHidden'], st
    return st


def run_device(browser, base, key, device_name, scheme, out, shots, only=None):
    log = {'pageErrors': [], 'consoleErrors': [], 'benign': [], 'blocked': [], 'screenshotArtifacts': []}
    ctx = new_context(browser, device_name, scheme)
    page = new_page(ctx, log)
    page.goto(base + '/index.html')
    wait_ready(page)
    wait_until(page, "() => document.getElementById('app-title').textContent === '睡前故事產生器'")
    metrics = {}

    def shot(num, name):
        if only and num not in only:
            return  # --only：其他畫面不拍、不覆蓋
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

    # 07 語音設定面板（【模擬】假語音清單）
    vs = show_voice_panel(page, 'demo-zh-tw-a')
    metrics['07-voice'] = page.evaluate(METRICS_JS)
    metrics['07-voice']['voiceState'] = vs
    metrics['07-voice']['simulated'] = 'fake speechSynthesis voices (add_init_script)'
    shot('07', 'voice')

    # 08 背景聲音面板（不播放）
    am = show_ambient_panel(page)
    metrics['08-ambient'] = page.evaluate(METRICS_JS)
    metrics['08-ambient']['ambientState'] = am
    shot('08', 'ambient')

    # 11 英文介面的語音面板（【模擬】假語音清單）
    set_lang(page, 'en')
    vs = show_voice_panel(page, 'demo-en-us-a')
    metrics['11-voice-en'] = page.evaluate(METRICS_JS)
    metrics['11-voice-en']['voiceState'] = vs
    metrics['11-voice-en']['simulated'] = 'fake speechSynthesis voices (add_init_script)'
    shot('11', 'voice-en')
    set_lang(page, 'zh-TW')

    # 09 睡前模式（dim）
    st = enter_sleep_dim(page)
    scroll_to(page, '#btn-sleep-mode', 'center')
    metrics['09-sleep-dim'] = page.evaluate(METRICS_JS)
    metrics['09-sleep-dim']['sleepState'] = st
    metrics['09-sleep-dim']['wakeLayout'] = check_wake_layout(page, f'{key} {scheme} 09-sleep-dim')
    shot('09', 'sleep-dim')

    # 10 睡前模式淡出到全暗（【模擬】假語音 + 快轉計時器）
    st = enter_sleep_dark(page)
    scroll_to(page, '#status', 'center')
    metrics['10-sleep-dark'] = page.evaluate(METRICS_JS)
    metrics['10-sleep-dark']['sleepState'] = st
    metrics['10-sleep-dark']['simulated'] = 'fake speechSynthesis + page.clock.run_for fast-forward'
    metrics['10-sleep-dark']['wakeLayout'] = check_wake_layout(page, f'{key} {scheme} 10-sleep-dark')
    shot('10', 'sleep-dark')

    ctx.close()
    return {'device': device_name, 'colorScheme': scheme, 'scenes': metrics, 'log': log}


def run_width(browser, base, width, scheme='light'):
    log = {'pageErrors': [], 'consoleErrors': [], 'benign': [], 'blocked': [], 'screenshotArtifacts': []}
    ctx = new_context(browser, 'iPhone 13', scheme, viewport={'width': width, 'height': EXTRA_HEIGHT})
    page = new_page(ctx, log)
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
    show_voice_panel(page, 'demo-en-us-a')
    m['english+voicePanel'] = page.evaluate(METRICS_JS)
    set_lang(page, 'zh-TW')
    show_voice_panel(page, 'demo-zh-tw-a')
    m['voicePanel'] = page.evaluate(METRICS_JS)
    show_ambient_panel(page)
    m['ambientPanel'] = page.evaluate(METRICS_JS)
    enter_sleep_dim(page)
    m['sleepDim'] = page.evaluate(METRICS_JS)
    m['sleepDim']['wakeLayout'] = check_wake_layout(page, f'{width}x{EXTRA_HEIGHT} {scheme} sleepDim')
    enter_sleep_dark(page)
    m['sleepDark'] = page.evaluate(METRICS_JS)
    m['sleepDark']['wakeLayout'] = check_wake_layout(page, f'{width}x{EXTRA_HEIGHT} {scheme} sleepDark')
    ctx.close()
    return {'viewport': {'width': width, 'height': EXTRA_HEIGHT}, 'baseDevice': 'iPhone 13', 'colorScheme': scheme,
            'scenes': m, 'log': log}


def run_en_dark(browser, base, path, scheme='light'):
    """英文介面的全暗畫面（iPhone 14）：只存到 path，不列入 11 畫面清單。"""
    log = {'pageErrors': [], 'consoleErrors': [], 'benign': [], 'blocked': [], 'screenshotArtifacts': []}
    ctx = new_context(browser, 'iPhone 14', scheme)
    page = new_page(ctx, log)
    page.goto(base + '/index.html')
    wait_ready(page)
    set_lang(page, 'en')
    generate_story(page)
    page.click('#btn-favorite')
    page.wait_for_selector('#fav-list li.fav-item')
    blur(page)
    enter_sleep_dim(page)
    st = enter_sleep_dark(page)
    scroll_to(page, '#status', 'center')
    m = page.evaluate(METRICS_JS)
    m['sleepState'] = st
    m['wakeLayout'] = check_wake_layout(page, f'iphone14 {scheme} 10-sleep-dark (en)')
    assert m['wakeLayout']['wakeText'] == 'Tap to wake', m['wakeLayout']['wakeText']
    before = len(log['consoleErrors'])
    page.screenshot(path=path)
    page.wait_for_timeout(100)
    new = log['consoleErrors'][before:]
    del log['consoleErrors'][before:]
    for msg in new:
        (log['screenshotArtifacts'] if 'Refused to apply a stylesheet' in msg else log['consoleErrors']).append(msg)
    ctx.close()
    return {'device': 'iPhone 14', 'colorScheme': scheme, 'lang': 'en', 'screenshot': os.path.basename(path),
            'scenes': {'10-sleep-dark-en': m}, 'log': log}


def wake_summary(runs):
    checks, fails = 0, []
    for r in runs:
        label = (r.get('device') or f"{r['viewport']['width']}×{r['viewport']['height']}") + ' ' + r['colorScheme']
        for name, sc in r['scenes'].items():
            if 'wakeLayout' not in sc:
                continue
            checks += 1
            if not sc['wakeLayout']['pass']:
                fails.append(f'{label} · {name}')
    return {'wakeLayoutChecks': checks, 'wakeLayoutFailures': fails, 'allWakeLayoutOk': not fails}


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
        **wake_summary(runs),
    }


SIMULATIONS = {
    'fakeSpeechVoices': '07-voice、11-voice-en（以及所有 context）：headless WebKit 沒有 TTS 語音，'
                        '以 Playwright add_init_script 注入假的 speechSynthesis／SpeechSynthesisUtterance；'
                        '「示範中文語音 A／B」「Demo English Voice A／B」為虛構示意語音，語音清單為模擬。',
    'playingClasses': '03-playing：以頁面既有 class 模擬朗讀中外觀，不呼叫 speak()。',
    'sleepDarkClock': '10-sleep-dark：在睡前模式按「開始朗讀」，假語音每句數毫秒就結束；'
                      '以 page.clock.run_for 快轉頁面計時器（唸完 + 25 秒淡出），CSS transition 另以真實時間等 7 秒。',
    'ambientNotStarted': '08-ambient：只展開面板、選「雨聲」與「10 分鐘」，不按播放、不建立 AudioContext（headless 無音訊裝置）。',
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
        f"| 「輕點喚醒」不與可見頁尾／#status 重疊 | {'✅' if s.get('allWakeLayoutOk') else '❌'}（{s.get('wakeLayoutChecks', 0)} 項） |",
        '', '## 模擬說明（不是真實裝置行為）', '',
    ] + [f'- {v}' for v in data['simulations'].values()] + [
        '', '## console 訊息分類', '',
        '- **app 錯誤**：pageerror 與「非截圖期間」的 console error，上表計數，必須為 0。',
        '- **Playwright 截圖副作用**：WebKit 每次 `page.screenshot()` 會注入自己的 `<style>`，'
        '被頁面 CSP（`style-src \'self\'`）拒絕而產生 1 則 `Refused to apply a stylesheet`。'
        '只把截圖呼叫期間出現的這類訊息分開計數（應等於截圖張數），不是 app 的錯誤；CSP 未放寬、未使用 bypass_csp。',
        '- 假語音與假計時器是 Playwright 的 init script／clock 注入，不受頁面 CSP 限制，未產生 CSP 訊息。',
        '', '## 睡前模式畫面的對比', '',
        '- 09-sleep-dim：刻意降低亮度的暗琥珀配色（正文對卡片約 6:1、次要字約 4.7:1），字級不變（≥16px）。',
        '- 10-sleep-dark：全暗圖層為 97% 黑，底下的文字（含 #status「晚安，已淡出…」）與「輕點喚醒」按鈕'
        '**刻意很暗，不符合一般文字對比標準**（目的是讓孩子入睡、接近熄屏）；本表只檢查橫向溢出、可點高度與字級，不檢查對比。'
        '#status 文字記在 metrics.json 的 `sleepState.status`。',
        '', '## 「輕點喚醒」佈局檢查（WAKE_LAYOUT_JS）', '',
        f"- 結果：{'✅ 全部通過' if s.get('allWakeLayoutOk') else '❌ 有失敗'}（{s.get('wakeLayoutChecks', 0)} 項；"
        f"失敗：{', '.join(s.get('wakeLayoutFailures') or []) or '無'}）。",
        '- 方法：取 `#btn-sleep-wake`、`.site-footer`、`#status` 的 getBoundingClientRect。頁尾可見（visibility≠hidden、'
        'display≠none、opacity≠0、面積>0）時不得與按鈕重疊；頁尾已 hidden 記為通過。可見且非空的 #status 也不得與按鈕重疊。'
        '任一項失敗時 shots.py 以非 0 結束。',
        '- 「(en)」那列是英文介面的全暗畫面，截圖只存在 report 的 `read-aloud/fix-wake/`，不在 11 畫面清單內。',
        '', '| 情境 | 按鈕可見 | 頁尾 | 與頁尾重疊 | 與 #status 重疊 | 結果 |', '|---|---|---|---|---|---|',
    ]
    for r in data['runs'] + data.get('extraRuns', []):
        label = (r.get('device') or f"{r['viewport']['width']}×{r['viewport']['height']}") + ' ' + r['colorScheme']
        if r.get('lang') == 'en':
            label += ' (en)'
        for name, m in r['scenes'].items():
            w = m.get('wakeLayout')
            if w:
                lines.append(f"| {label} · {name} | {'是' if w['wakeVisible'] else '否'} | "
                             f"{'hidden' if w['footerHidden'] else '可見'} | {'❌' if w['footerOverlap'] else '無'} | "
                             f"{'❌' if w['statusOverlap'] else '無'} | {'✅' if w['pass'] else '❌'} |")
    if data.get('partialRerun'):
        pr = data['partialRerun']
        lines += ['', '## 部分重拍', '',
                  f"- {pr['updatedAt']} 以 `--only {','.join(pr['only'])}` 重拍 {len(pr['screenshots'])} 張"
                  f"（{', '.join(pr['screenshots'])}）；其他畫面的 PNG 與紀錄沿用上次完整執行（{data['generatedAt']}）。",
                  f"- 重拍時 pageerror / console error：{pr['pageErrors']} / {pr['consoleErrors']}；"
                  f"Playwright 截圖 CSP 副作用：{pr['screenshotCspNotices']}。"]
    lines += ['', '## 各情境', '', '| 情境 | innerWidth | scrollWidth | 最小高度 | 最小字級 |', '|---|---|---|---|---|']
    for r in data['runs']:
        label = (r.get('device') or f"{r['viewport']['width']}×{r['viewport']['height']}") + ' ' + r['colorScheme']
        for name, m in r['scenes'].items():
            lines.append(f"| {label} · {name} | {m['innerWidth']} | {m['scrollWidth']} | "
                         f"{m['minTapHeight']['height'] if m['minTapHeight'] else '-'} | {m['minFont']['px'] if m['minFont'] else '-'} |")
    lines.append('')
    with open(path, 'w', encoding='utf-8') as f:
        f.write('\n'.join(lines))


def clean_generated(d):
    """只刪本腳本先前產生的 PNG／metrics.json／METRICS.md，其他檔案不動。"""
    removed = 0
    for fn in os.listdir(d):
        if GENERATED_RE.match(fn) or fn in GENERATED_FILES:
            os.remove(os.path.join(d, fn))
            removed += 1
    print(f'cleaned {removed} generated files in {d}', file=sys.stderr)


def merge_partial(old, data, only):
    """--only：以某輸出目錄既有的 metrics.json 為底，只替換重拍畫面與寬度情境的睡前畫面紀錄。"""
    merged = dict(old)
    runs = [dict(r, scenes=dict(r['scenes'])) for r in old['runs']]
    for nr in data['runs']:
        for r in runs:
            same = (nr.get('device') and r.get('device') == nr['device'] and r['colorScheme'] == nr['colorScheme']) or \
                   (nr.get('viewport') and r.get('viewport') == nr['viewport'] and r['colorScheme'] == nr['colorScheme'])
            if not same:
                continue
            for name, sc in nr['scenes'].items():
                if name[:2] in only or name in ('sleepDim', 'sleepDark'):
                    r['scenes'][name] = sc
    merged['runs'] = runs
    merged['extraRuns'] = data.get('extraRuns', [])
    merged['simulations'] = data['simulations']
    merged['webkitVersion'] = data['webkitVersion']
    merged['playwrightVersion'] = data['playwrightVersion']
    merged['summary'] = {**summarize(runs), **wake_summary(runs + merged['extraRuns'])}
    new_logs = [r['log'] for r in data['runs'] + data.get('extraRuns', [])]
    merged['partialRerun'] = {
        'updatedAt': data['generatedAt'], 'only': sorted(only), 'screenshots': data['screenshots'],
        'pageErrors': sum(len(l['pageErrors']) for l in new_logs),
        'consoleErrors': sum(len(l['consoleErrors']) for l in new_logs),
        'screenshotCspNotices': sum(len(l['screenshotArtifacts']) for l in new_logs),
        'blockedNonLocalRequests': sorted({u for l in new_logs for u in l['blocked']}),
    }
    return merged


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument('--out', action='append', help='output dir (repeatable); default: report/shots + docs/screenshots')
    ap.add_argument('--only', help='comma-separated scene numbers to re-shoot (e.g. 09,10); no files are deleted, '
                                   'existing metrics.json in each output dir is updated in place')
    ap.add_argument('--en-dark-out', help='also save an English-UI sleep-dark screenshot (iPhone 14 light) to this path')
    args = ap.parse_args()
    outs = args.out or DEFAULT_OUTS
    only = {n.strip().zfill(2) for n in args.only.split(',')} if args.only else None
    olds = {}
    for o in outs:
        os.makedirs(o, exist_ok=True)
        if only:
            mp = os.path.join(o, 'metrics.json')
            if not os.path.exists(mp):
                sys.exit(f'--only needs an existing metrics.json in {o}')
            with open(mp, encoding='utf-8') as f:
                olds[o] = json.load(f)
        else:
            clean_generated(o)
    primary = outs[0]

    httpd = start_server()
    base = f'http://127.0.0.1:{httpd.server_address[1]}'
    shots, runs, extra = [], [], []
    try:
        with sync_playwright() as p:
            global DEVICE_TABLE
            DEVICE_TABLE = p.devices
            browser = p.webkit.launch()
            try:
                for key, dev in DEVICES:
                    for scheme in SCHEMES:
                        runs.append(run_device(browser, base, key, dev, scheme, primary, shots, only))
                        print(f'done {key} {scheme}', file=sys.stderr)
                for w in EXTRA_WIDTHS:
                    runs.append(run_width(browser, base, w))
                if args.en_dark_out:
                    extra.append(run_en_dark(browser, base, args.en_dark_out))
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
        'screenshots': sorted(shots),
        'simulations': SIMULATIONS,
        'summary': {**summarize(runs), **wake_summary(runs + extra)},
        'runs': runs,
        'extraRuns': extra,
    }
    if only:
        # 每個輸出目錄各自以既有紀錄為底合併；PNG 只複製重拍的那幾張
        for o in outs:
            merged = merge_partial(olds[o], data, only)
            with open(os.path.join(o, 'metrics.json'), 'w', encoding='utf-8') as f:
                json.dump(merged, f, ensure_ascii=False, indent=2)
            write_md(os.path.join(o, 'METRICS.md'), merged)
            if o != primary:
                for fn in shots:
                    shutil.copy2(os.path.join(primary, fn), os.path.join(o, fn))
        summary = merged['summary']
    else:
        with open(os.path.join(primary, 'metrics.json'), 'w', encoding='utf-8') as f:
            json.dump(data, f, ensure_ascii=False, indent=2)
        write_md(os.path.join(primary, 'METRICS.md'), data)
        for o in outs[1:]:
            for fn in shots + ['metrics.json', 'METRICS.md']:
                shutil.copy2(os.path.join(primary, fn), os.path.join(o, fn))
        summary = data['summary']
    print(json.dumps(summary, ensure_ascii=False, indent=2))
    # 本次執行的佈局檢查失敗就以非 0 結束，不默默通過
    this_run = wake_summary(runs + extra)
    if not this_run['allWakeLayoutOk']:
        print('wake layout check FAILED: ' + ', '.join(this_run['wakeLayoutFailures']), file=sys.stderr)
        sys.exit(1)


DEVICE_TABLE = {}

if __name__ == '__main__':
    main()
