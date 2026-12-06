'use strict';
// 睡前模式：狀態機（fake timer、fake wake lock）＋ app／index.html／i18n／storage 靜態檢查。
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');

const Sleep = require('../js/sleepmode.js');
const Storage = require('../js/storage.js');
const I18n = require('../js/i18n.js');
const Ambient = require('../js/ambient.js');

const ROOT = path.join(__dirname, '..');
const read = (rel) => fs.readFileSync(path.join(ROOT, rel), 'utf8');
const CSP = "default-src 'self'; script-src 'self'; style-src 'self'; img-src 'self' data:; connect-src 'self' https://api.x.ai; base-uri 'none'; form-action 'none'";

// ---------------------------------------------------------------
// fake timer / clock
// ---------------------------------------------------------------
function fakeClock() {
  let t = 0;
  let seq = 0;
  const timers = new Map();
  return {
    now: () => t,
    setTimer(fn, ms) { const id = ++seq; timers.set(id, { at: t + Math.max(0, ms), fn }); return id; },
    clearTimer(id) { timers.delete(id); },
    pending: () => timers.size,
    advance(ms) {
      const end = t + ms;
      for (;;) {
        let next = null;
        for (const [id, x] of timers) if (x.at <= end && (!next || x.at < next[1].at)) next = [id, x];
        if (!next) break;
        timers.delete(next[0]);
        t = next[1].at;
        next[1].fn();
      }
      t = end;
    }
  };
}

function fakeWakeLock(mode = 'ok') {
  const api = {
    requests: 0,
    released: 0,
    sentinels: [],
    request(type) {
      api.requests++;
      assert.equal(type, 'screen');
      if (mode === 'throw') throw new Error('NotAllowedError');
      if (mode === 'reject') return Promise.reject(new Error('NotAllowedError'));
      const s = {
        released: false,
        release() { s.released = true; api.released++; return Promise.resolve(); },
        addEventListener() {}
      };
      api.sentinels.push(s);
      return Promise.resolve(s);
    }
  };
  return api;
}

const flush = () => new Promise((r) => setImmediate(r));

function make(extra = {}) {
  const clock = fakeClock();
  const log = [];
  const sm = Sleep.createSleepMode(Object.assign({
    setTimer: clock.setTimer, clearTimer: clock.clearTimer, now: clock.now, wakeLock: null,
    onChange: (s, reason) => log.push(`${s.mode}:${s.level}:${reason}`)
  }, extra));
  return { clock, sm, log };
}

// ---------------------------------------------------------------
// 狀態機
// ---------------------------------------------------------------
test('starts off; enable → dim; disable → off', () => {
  const { sm, log } = make();
  assert.equal(sm.getState().mode, 'off');
  assert.equal(sm.enable().mode, 'dim');
  sm.enable(); // 再次 enable 不重複通知
  assert.deepEqual(log, ['dim:0:enable']);
  assert.equal(sm.disable().mode, 'off');
  assert.equal(log.at(-1), 'off:0:disable');
});

test('without tail: ended → fading 1..4 → dark at ≈ 25 seconds', () => {
  const { sm, clock, log } = make();
  sm.enable();
  sm.onSpeechStart();
  const s = sm.onSpeechEnded({ tailMinutes: 0 });
  assert.equal(s.mode, 'fading');
  assert.equal(s.level, 1);
  assert.equal(s.darkAt, Sleep.FADE_SECONDS * 1000);
  assert.equal(Sleep.FADE_SECONDS, 25);
  clock.advance(24999);
  assert.equal(sm.getState().mode, 'fading');
  assert.equal(sm.getState().level, Sleep.STEPS - 1);
  clock.advance(1);
  assert.equal(sm.getState().mode, 'dark');
  assert.equal(clock.pending(), 0);
  assert.deepEqual(log.filter((l) => !l.startsWith('dim')),
    ['fading:1:fade-start', 'fading:2:step', 'fading:3:step', 'fading:4:step', 'dark:5:dark']);
});

test('with an ambient tail: the screen is fully dark exactly when the sound fade ends, never earlier', () => {
  for (const minutes of Ambient.TAIL_MINUTES) {
    const { sm, clock } = make();
    sm.enable();
    sm.onSpeechStart();
    sm.onSpeechEnded({ tailMinutes: minutes, tailFadeSeconds: Ambient.TAIL_FADE });
    const soundEnd = (minutes * 60 + Ambient.TAIL_FADE) * 1000;
    clock.advance(minutes * 60 * 1000); // 延長期滿（聲音才開始淡出）
    assert.equal(sm.getState().mode, 'fading', `${minutes} min: still fading at tail end`);
    clock.advance(soundEnd - minutes * 60 * 1000 - 1);
    assert.equal(sm.getState().mode, 'fading', `${minutes} min: not dark before sound fade ends`);
    clock.advance(1);
    assert.equal(sm.getState().mode, 'dark', `${minutes} min: dark when the sound fade ends`);
  }
  assert.equal(Sleep.fadeDurationMs({ tailMinutes: 5 }), (300 + Sleep.TAIL_FADE_SECONDS) * 1000);
  assert.equal(Sleep.TAIL_FADE_SECONDS, Ambient.TAIL_FADE);
  assert.equal(Sleep.fadeDurationMs({}), 25000);
  assert.equal(Sleep.fadeDurationMs({ tailMinutes: 'x' }), 25000);
  assert.equal(Sleep.fadeDurationMs({ tailMinutes: -3 }), 25000);
});

test('wake() restores brightness immediately and cancels the fade timers', () => {
  const { sm, clock } = make();
  sm.enable();
  sm.onSpeechEnded({});
  clock.advance(8000);
  assert.equal(sm.getState().mode, 'fading');
  assert.equal(sm.wake(), true);
  assert.equal(sm.getState().mode, 'dim');
  assert.equal(clock.pending(), 0);
  clock.advance(60000);
  assert.equal(sm.getState().mode, 'dim');

  sm.onSpeechEnded({});
  clock.advance(30000);
  assert.equal(sm.getState().mode, 'dark');
  assert.equal(sm.wake(), true);
  assert.equal(sm.getState().mode, 'dim');
  assert.equal(sm.wake(), false, 'wake in dim is a no-op');
});

test('stop or replay cancels a running fade; pause never starts one', () => {
  const { sm, clock } = make();
  sm.enable();
  sm.onSpeechStart();
  sm.onSpeechPause();
  clock.advance(120000);
  assert.equal(sm.getState().mode, 'dim', 'pause does not fade');
  assert.equal(clock.pending(), 0);

  sm.onSpeechEnded({});
  clock.advance(5000);
  sm.onSpeechStop();
  assert.equal(sm.getState().mode, 'dim');
  assert.equal(clock.pending(), 0);

  sm.onSpeechEnded({});
  clock.advance(30000);
  assert.equal(sm.getState().mode, 'dark');
  sm.onSpeechStart(); // 再次播放
  assert.equal(sm.getState().mode, 'dim');
  assert.equal(clock.pending(), 0);
});

test('ended without bedtime mode does nothing; disable while fading clears timers', () => {
  const { sm, clock } = make();
  sm.onSpeechStart();
  assert.equal(sm.onSpeechEnded({}).mode, 'off');
  assert.equal(clock.pending(), 0);
  sm.enable();
  sm.onSpeechEnded({});
  assert.equal(clock.pending(), 1);
  sm.disable();
  assert.equal(sm.getState().mode, 'off');
  assert.equal(clock.pending(), 0);
  clock.advance(60000);
  assert.equal(sm.getState().mode, 'off');
});

test('destroy() clears timers, listeners and the wake lock', async () => {
  const wl = fakeWakeLock();
  const { sm, clock, log } = make({ wakeLock: wl });
  sm.enable();
  sm.onSpeechStart();
  await flush();
  sm.onSpeechEnded({});
  const n = log.length;
  sm.destroy();
  assert.equal(clock.pending(), 0);
  assert.equal(wl.released, 1);
  clock.advance(60000);
  assert.equal(log.length, n, 'no more notifications after destroy');
  assert.equal(sm.enable().mode, 'off');
});

test('onChange can unsubscribe; listener errors do not break the machine', () => {
  const { sm } = make();
  const seen = [];
  const off = sm.onChange((s) => seen.push(s.mode));
  sm.onChange(() => { throw new Error('boom'); });
  sm.enable();
  off();
  sm.disable();
  assert.deepEqual(seen, ['dim']);
  assert.equal(sm.getState().mode, 'off');
});

// ---------------------------------------------------------------
// Wake Lock
// ---------------------------------------------------------------
test('wake lock is requested on play and released once the fade reaches dark', async () => {
  const wl = fakeWakeLock();
  const { sm, clock } = make({ wakeLock: wl });
  assert.equal(sm.isWakeLockSupported(), true);
  sm.enable();
  sm.onSpeechStart();
  await flush();
  assert.equal(wl.requests, 1);
  assert.equal(sm.getState().wakeLock, true);
  sm.onSpeechStart(); // 已持有：不重複請求
  assert.equal(wl.requests, 1);
  sm.onSpeechEnded({});
  assert.equal(wl.released, 0, 'kept while fading');
  clock.advance(25000);
  assert.equal(sm.getState().mode, 'dark');
  assert.equal(wl.released, 1, 'released at dark so the device can sleep on its own');
  assert.equal(sm.getState().wakeLock, false);
});

test('wake lock: released on stop, pause and on ended outside bedtime mode', async () => {
  const wl = fakeWakeLock();
  const { sm } = make({ wakeLock: wl });
  sm.onSpeechStart(); await flush();
  sm.onSpeechEnded({});
  assert.equal(wl.released, 1);
  sm.onSpeechStart(); await flush();
  sm.onSpeechPause();
  assert.equal(wl.released, 2);
  sm.onSpeechStart(); await flush();
  sm.onSpeechStop();
  assert.equal(wl.released, 3);
  // 請求尚未完成就停止：拿到後立刻釋放
  sm.onSpeechStart();
  sm.onSpeechStop();
  await flush();
  assert.equal(wl.sentinels.at(-1).released, true);
  assert.equal(sm.getState().wakeLock, false);
});

test('wake lock unsupported, rejected or throwing never throws', async () => {
  for (const wakeLock of [null, undefined, {}, fakeWakeLock('reject'), fakeWakeLock('throw')]) {
    const { sm, clock } = make({ wakeLock });
    sm.enable();
    assert.doesNotThrow(() => sm.onSpeechStart());
    await flush();
    assert.equal(sm.getState().wakeLock, false);
    sm.onSpeechEnded({});
    clock.advance(25000);
    assert.equal(sm.getState().mode, 'dark');
    assert.doesNotThrow(() => sm.destroy());
  }
  const { sm } = make({ wakeLock: null });
  assert.equal(sm.isWakeLockSupported(), false);
});

// ---------------------------------------------------------------
// storage
// ---------------------------------------------------------------
test('sleep settings: own bsm.sleep key, default off, only boolean true enables', () => {
  const mem = Storage.createMemoryStorage();
  const store = Storage.createStore({ storage: mem });
  assert.deepEqual(store.getSleepSettings(), { sleepMode: false });
  assert.deepEqual(Storage.DEFAULT_SLEEP, { sleepMode: false });
  assert.deepEqual(store.saveSleepSettings({ sleepMode: true }), { sleepMode: true });
  assert.equal(mem.getItem('bsm.sleep'), '{"sleepMode":true}');
  for (const bad of ['true', 1, null, {}, [], 'x']) assert.deepEqual(Storage.cleanSleep({ sleepMode: bad }), { sleepMode: false });
  mem.setItem('bsm.sleep', '{broken');
  assert.deepEqual(store.getSleepSettings(), { sleepMode: false });
  mem.setItem('bsm.sleep', '[1,2]');
  assert.deepEqual(store.getSleepSettings(), { sleepMode: false });
  // 其他設定不受影響
  assert.equal(mem.getItem('bsm.settings'), null);
});

// ---------------------------------------------------------------
// 靜態：index.html / app.js / i18n / css
// ---------------------------------------------------------------
test('index.html: sleep ids exist, CSP unchanged, no inline style / on*, sleepmode.js loads before app.js', () => {
  const html = read('index.html');
  for (const id of ['btn-sleep-mode', 'sleep-hint', 'sleep-lock-hint', 'sleep-overlay', 'btn-sleep-wake']) {
    assert.ok(html.includes(`id="${id}"`), id);
  }
  assert.equal(html.match(/http-equiv="Content-Security-Policy" content="([^"]*)"/)[1], CSP);
  assert.ok(!/\sstyle\s*=/i.test(html));
  assert.ok(!/\son[a-z]+\s*=/i.test(html));
  const sm = html.indexOf('src="js/sleepmode.js"');
  assert.ok(sm > html.indexOf('src="js/ambient.js"') && sm < html.indexOf('src="js/app.js"'));
  assert.match(html, /id="btn-sleep-mode"[^>]*aria-pressed="false"/);
  assert.match(html, /<meta name="theme-color" content="#1b1440">/);
});

test('sleep i18n keys exist in both languages', () => {
  const keys = ['sleep.on', 'sleep.off', 'sleep.hint', 'sleep.lockHint', 'sleep.wake', 'status.sleepOn',
    'status.sleepOff', 'status.sleepFading', 'status.sleepDark', 'status.sleepWoke'];
  for (const lang of I18n.LANGS) for (const k of keys) assert.ok(I18n.has(k, lang), `${lang} ${k}`);
  assert.equal(I18n.t('sleep.on', null, 'zh-TW'), '睡前模式');
  assert.equal(I18n.t('sleep.off', null, 'zh-TW'), '離開睡前模式');
  assert.equal(I18n.t('sleep.on', null, 'en'), 'Bedtime mode');
  assert.equal(I18n.t('sleep.off', null, 'en'), 'Exit bedtime mode');
  assert.match(I18n.t('sleep.lockHint', null, 'zh-TW'), /自動鎖定/);
  assert.match(I18n.t('sleep.lockHint', null, 'en'), /Auto-Lock/);
  assert.match(I18n.t('status.sleepDark', null, 'zh-TW'), /晚安/);
});

function fnBody(js, name) {
  const i = js.indexOf(`function ${name}(`);
  assert.ok(i > 0, name);
  let depth = 0;
  for (let j = js.indexOf('{', i); j < js.length; j++) {
    if (js[j] === '{') depth++;
    else if (js[j] === '}' && --depth === 0) return js.slice(i, j + 1);
  }
  throw new Error('unbalanced ' + name);
}

test('app.js: bedtime mode on load never makes sound; toggling never unlocks audio', () => {
  const js = read('js/app.js');
  const startup = js.slice(js.indexOf('// ---------- 啟動 ----------'), js.indexOf('// ---------- 事件 ----------'));
  assert.match(startup, /if \(sleep && sleepSettings\.sleepMode\) sleep\.enable\(\)/);
  assert.ok(!/unlock\(|ambient\.start\(|speaker\.play\(|onSpeechStart\(/.test(startup), 'startup stays silent');
  for (const fn of ['toggleSleepMode', 'wakeFromSleep', 'onSleepChange', 'applySleepClasses', 'updateSleepUi']) {
    assert.ok(!/unlock\(|ambient\.start\(|speaker\.(play|resume)\(|playStory\(/.test(fnBody(js, fn)), `${fn} stays silent`);
  }
  assert.match(js, /el\.sleepBtn\.addEventListener\('click', toggleSleepMode\)/);
});

test('app.js: classes only (no inline style), pagehide clears, stop/replay cancel, theme-color restored', () => {
  const js = read('js/app.js');
  assert.ok(!/setAttribute\('style'|\.style\./.test(js), 'no inline styles');
  const apply = fnBody(js, 'applySleepClasses');
  assert.match(apply, /classList|cls\.add/);
  assert.match(apply, /themeMeta\.setAttribute\('content', s\.mode === 'off' \? themeOriginal : SLEEP_THEME\)/);
  assert.match(js, /addEventListener\('pagehide', function \(\) \{[^}]*sleep\.onSpeechStop\(\)/);
  assert.match(fnBody(js, 'playStory'), /sleep\.onSpeechStart\(\)/);
  assert.match(fnBody(js, 'onSpeechState'), /reason !== 'ended' && sleep\) sleep\.onSpeechStop\(\)/);
  assert.match(fnBody(js, 'onSpeechState'), /sleep\.onSpeechPause\(\)/);
  assert.match(fnBody(js, 'onSpeechState'), /if \(state\.storyReading\) sleepAfterStory\(\)/);
  assert.match(fnBody(js, 'sleepAfterStory'), /tailMinutes/);
  assert.match(js, /el\.sleepOverlay\.addEventListener\('click', wakeFromSleep\)/);
  assert.match(js, /document\.addEventListener\('keydown', wakeFromSleep, true\)/);
});

test('css: every sleep class is styled, text stays ≥16px, wake target ≥44px', () => {
  const css = read('css/style.css');
  const classes = ['is-sleep-mode', 'sleep-fading', 'sleep-fade-end'];
  for (let i = 1; i < Sleep.STEPS; i++) classes.push('sleep-fade-' + i);
  for (const c of classes) assert.ok(css.includes(`body.${c}`), c);
  const sleepCss = css.slice(css.indexOf('/* 睡前模式按鈕列'), css.indexOf('/* ---------- 提示 ---------- */'));
  for (const m of sleepCss.matchAll(/font-size:\s*([\d.]+)(px|rem)/g)) {
    const px = m[2] === 'rem' ? Number(m[1]) * 16 : Number(m[1]);
    assert.ok(px >= 16, `font-size ${m[0]}`);
  }
  const wake = sleepCss.slice(sleepCss.indexOf('.sleep-wake {'));
  assert.match(wake, /min-height: 48px/);
  assert.ok(/body\.sleep-fading \.sleep-overlay \{[^}]*cursor: pointer/.test(sleepCss), 'iOS needs cursor:pointer for taps');
});

test('css: wake button does not overlap footer text while fading / dark', () => {
  const css = read('css/style.css');
  const sleepCss = css.slice(css.indexOf('/* 睡前模式按鈕列'), css.indexOf('/* ---------- 提示 ---------- */'));
  // 頁尾在淡出中與全暗時都藏起來（visibility，保留空間；不是 display: none）
  for (const c of ['sleep-fading', 'sleep-fade-end']) {
    const sel = new RegExp('body\\.' + c + ' \\.site-footer\\s*[,{]');
    assert.ok(sel.test(sleepCss), `${c} hides .site-footer`);
    const block = sleepCss.slice(sleepCss.search(sel));
    assert.match(block.slice(0, block.indexOf('}') + 1), /visibility:\s*hidden/, c);
  }
  assert.ok(!/\.site-footer[^{]*\{[^}]*display:\s*none/.test(sleepCss), 'footer keeps its space (no display:none)');
  // 「輕點喚醒」不透明深色底
  const wake = sleepCss.slice(sleepCss.indexOf('.sleep-wake {'));
  const wakeBlock = wake.slice(0, wake.indexOf('}'));
  assert.ok(!/background:\s*transparent/.test(wakeBlock), 'wake background is not transparent');
  const m = wakeBlock.match(/background(?:-color)?:\s*(?:rgba\(\s*(\d+),\s*(\d+),\s*(\d+),\s*([\d.]+)\s*\)|#([0-9a-f]{6})\b)/i);
  assert.ok(m, 'wake has an explicit background color');
  let rgb, alpha;
  if (m[5]) { rgb = [0, 2, 4].map((i) => parseInt(m[5].slice(i, i + 2), 16)); alpha = 1; }
  else { rgb = [m[1], m[2], m[3]].map(Number); alpha = Number(m[4]); }
  assert.ok(alpha >= 0.9, `wake background alpha ${alpha} ≥ 0.9`);
  assert.ok(Math.max(...rgb) <= 32, `wake background is dark (${rgb})`);
  assert.ok(!/body\.sleep-fade-end \.sleep-wake \{[^}]*background:\s*transparent/.test(sleepCss));
});

test('sleepmode.js uses no network, storage or DOM', () => {
  const js = read('js/sleepmode.js');
  for (const re of [/fetch\s*\(/, /XMLHttpRequest/, /localStorage/, /document\./, /innerHTML/, /https?:\/\//, /import\(/]) {
    assert.ok(!re.test(js), String(re));
  }
});
