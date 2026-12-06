/*
 * 睡前模式狀態機 — Bedtime-mode state machine (no DOM).
 *
 *   off ──enable()──▶ dim ──onSpeechEnded()──▶ fading ──(計時)──▶ dark
 *    ▲                 ▲  ◀──wake() / onSpeechStart() / onSpeechStop()──┘
 *    └──disable()──────┘（任何狀態都可以 disable 回到 off）
 *
 * - 計時器（setTimer/clearTimer）、時間（now）、Wake Lock（wakeLock = navigator.wakeLock 形狀的物件）皆可注入。
 * - 淡出分 STEPS 級：fading 的 level 1..STEPS-1，最後 dark（level = STEPS）。
 *   沒有背景聲音延長時，總長 FADE_SECONDS（25 秒）；
 *   有延長（tailMinutes > 0）時，總長 = tailMinutes 分鐘 + tailFadeSeconds，
 *   也就是畫面正好在背景聲音淡出結束時全暗（不早也不晚）。
 * - Wake Lock：onSpeechStart()（必須在使用者手勢內呼叫）時請求；
 *   不再朗讀、也不在淡出中時釋放（所以淡出到全暗後會釋放，讓裝置自己熄屏）。
 *   不支援、被拒絕、丟例外都安靜略過。
 * - 本模組只回報狀態；把狀態轉成 class／#status 文字是 app.js 的事。
 */
(function (root, factory) {
  if (typeof module === 'object' && module.exports) module.exports = factory();
  else root.BSMSleepMode = factory();
})(typeof self !== 'undefined' ? self : this, function () {
  'use strict';

  var MODES = ['off', 'dim', 'fading', 'dark'];
  var STEPS = 5;               // fading 1..4 → dark
  var FADE_SECONDS = 25;       // 沒有背景聲音延長時的畫面淡出總長
  var TAIL_FADE_SECONDS = 25;  // 與 BSMAmbient.TAIL_FADE 相同（延長期滿後聲音的淡出秒數）
  var MAX_TAIL_MINUTES = 60;

  function getGlobal() {
    if (typeof window !== 'undefined') return window;
    if (typeof globalThis !== 'undefined') return globalThis;
    return {};
  }

  function nonNeg(v, def, max) {
    if (v === null || v === undefined || v === '' || typeof v === 'boolean') return def;
    var n = Number(v);
    if (!isFinite(n) || n < 0) return def;
    return max != null ? Math.min(n, max) : n;
  }

  // 淡出總毫秒數（純函式，可測試）
  function fadeDurationMs(opts) {
    opts = opts || {};
    var tail = nonNeg(opts.tailMinutes, 0, MAX_TAIL_MINUTES);
    if (tail > 0) return Math.round((tail * 60 + nonNeg(opts.tailFadeSeconds, TAIL_FADE_SECONDS, 600)) * 1000);
    return Math.round(nonNeg(opts.fadeSeconds, FADE_SECONDS, 600) * 1000);
  }

  function createSleepMode(options) {
    options = options || {};
    var env = getGlobal();
    var setTimer = typeof options.setTimer === 'function' ? options.setTimer
      : function (fn, ms) { return setTimeout(fn, ms); };
    var clearTimer = typeof options.clearTimer === 'function' ? options.clearTimer
      : function (id) { clearTimeout(id); };
    var now = typeof options.now === 'function' ? options.now : function () { return Date.now(); };
    var wakeLockApi = Object.prototype.hasOwnProperty.call(options, 'wakeLock') ? options.wakeLock
      : (env.navigator && env.navigator.wakeLock) || null;
    if (!wakeLockApi || typeof wakeLockApi.request !== 'function') wakeLockApi = null;
    var fadeSeconds = nonNeg(options.fadeSeconds, FADE_SECONDS, 600);

    var mode = 'off';
    var level = 0;
    var timer = null;
    var darkAt = null;   // 預計全暗的時間（now() 基準）
    var reading = false; // 正在朗讀（含暫停中）
    var lock = null;     // WakeLockSentinel
    var lockPending = false;
    var lockWanted = false;
    var listeners = [];
    if (typeof options.onChange === 'function') listeners.push(options.onChange);
    var destroyed = false;

    function getState() {
      return { mode: mode, level: level, enabled: mode !== 'off', darkAt: darkAt, wakeLock: !!lock, reading: reading };
    }

    function emit(reason) {
      var s = getState();
      listeners.slice().forEach(function (cb) {
        try { cb(s, reason || ''); } catch (e) { /* listener errors must not break the machine */ }
      });
    }

    function onChange(cb) {
      if (typeof cb !== 'function') return function () {};
      listeners.push(cb);
      return function () {
        var i = listeners.indexOf(cb);
        if (i !== -1) listeners.splice(i, 1);
      };
    }

    function set(nextMode, nextLevel, reason) {
      if (nextMode === mode && nextLevel === level) return false;
      mode = nextMode;
      level = nextLevel;
      emit(reason);
      return true;
    }

    function clearFade() {
      if (timer !== null) { try { clearTimer(timer); } catch (e) { /* ignore */ } }
      timer = null;
      darkAt = null;
    }

    // ----- Wake Lock -----
    function requestLock() {
      lockWanted = true;
      if (!wakeLockApi || lock || lockPending) return;
      var p;
      try { p = wakeLockApi.request('screen'); } catch (e) { return; }
      if (!p || typeof p.then !== 'function') return;
      lockPending = true;
      p.then(function (sentinel) {
        lockPending = false;
        if (!sentinel) return;
        if (!lockWanted || destroyed) { safeRelease(sentinel); return; } // 等待期間已不需要
        lock = sentinel;
        try {
          if (typeof sentinel.addEventListener === 'function') {
            sentinel.addEventListener('release', function () { if (lock === sentinel) lock = null; });
          }
        } catch (e) { /* ignore */ }
      }, function () { lockPending = false; /* 被拒絕（例如頁面不可見、省電模式）：安靜略過 */ });
    }

    function safeRelease(sentinel) {
      try {
        var r = sentinel.release();
        if (r && typeof r.catch === 'function') r.catch(function () {});
      } catch (e) { /* ignore */ }
    }

    function releaseLock() {
      lockWanted = false;
      if (lock) { var s = lock; lock = null; safeRelease(s); }
    }

    function syncLock() {
      if (!reading && mode !== 'fading') releaseLock();
    }

    // ----- 開關 -----
    function enable() {
      if (destroyed) return getState();
      if (mode === 'off') set('dim', 0, 'enable');
      return getState();
    }

    function disable() {
      clearFade();
      set('off', 0, 'disable');
      syncLock();
      return getState();
    }

    // ----- 淡出 -----
    function scheduleStep(totalMs, startedAt, step) {
      // 第 step 級在 totalMs × (step-1)/(STEPS-1) 時觸發；最後一級（STEPS）= dark，正好在 totalMs
      var at = startedAt + Math.round(totalMs * (step - 1) / (STEPS - 1));
      var delay = Math.max(0, at - now());
      timer = setTimer(function () {
        timer = null;
        if (mode !== 'fading') return;
        if (step >= STEPS) {
          darkAt = null;
          set('dark', STEPS, 'dark');
          syncLock(); // 全暗後釋放 wake lock，讓裝置照自己的設定熄屏
          return;
        }
        set('fading', step, 'step');
        scheduleStep(totalMs, startedAt, step + 1);
      }, delay);
    }

    // 故事唸完（speaker 'ended'）。opts: {tailMinutes, tailFadeSeconds}
    function onSpeechEnded(opts) {
      reading = false;
      if (destroyed || mode !== 'dim') { syncLock(); return getState(); }
      clearFade();
      var total = fadeDurationMs({
        tailMinutes: opts && opts.tailMinutes,
        tailFadeSeconds: opts && opts.tailFadeSeconds,
        fadeSeconds: fadeSeconds
      });
      var startedAt = now();
      darkAt = startedAt + total;
      set('fading', 1, 'fade-start');
      scheduleStep(total, startedAt, 2);
      return getState();
    }

    // 開始朗讀／繼續（使用者手勢內呼叫）：取消淡出、請求 wake lock
    function onSpeechStart() {
      if (destroyed) return getState();
      reading = true;
      if (mode === 'fading' || mode === 'dark') { clearFade(); set('dim', 0, 'restart'); }
      requestLock();
      return getState();
    }

    // 使用者按停止／錯誤：取消淡出
    function onSpeechStop() {
      reading = false;
      if (mode === 'fading' || mode === 'dark') { clearFade(); set('dim', 0, 'stop'); }
      syncLock();
      return getState();
    }

    // 暫停：不開始淡出；釋放 wake lock（按「繼續」時再請求）
    function onSpeechPause() {
      releaseLock();
      return getState();
    }

    // 喚醒：立即還原亮度（回到 dim），取消尚未完成的淡出；不會自動出聲
    function wake() {
      if (mode !== 'fading' && mode !== 'dark') return false;
      clearFade();
      set('dim', 0, 'wake');
      syncLock();
      return true;
    }

    function destroy() {
      clearFade();
      reading = false;
      releaseLock();
      mode = 'off';
      level = 0;
      destroyed = true;
      listeners = [];
    }

    return {
      enable: enable,
      disable: disable,
      onSpeechEnded: onSpeechEnded,
      onSpeechStart: onSpeechStart,
      onSpeechStop: onSpeechStop,
      onSpeechPause: onSpeechPause,
      wake: wake,
      onChange: onChange,
      getState: getState,
      destroy: destroy,
      isWakeLockSupported: function () { return !!wakeLockApi; }
    };
  }

  return {
    MODES: MODES.slice(),
    STEPS: STEPS,
    FADE_SECONDS: FADE_SECONDS,
    TAIL_FADE_SECONDS: TAIL_FADE_SECONDS,
    fadeDurationMs: fadeDurationMs,
    createSleepMode: createSleepMode
  };
});
