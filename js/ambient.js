/*
 * 背景聲音（Web Audio 現場合成）— Ambient sounds synthesised live with Web Audio.
 * 雨聲 rain／海浪 ocean／白噪音 white。不使用任何音檔、不發網路請求、不用第三方程式。
 *
 * - AudioContext、時間（now）、計時器（setTimer/clearTimer）、亂數（random）皆可注入（測試用 fake）。
 * - 只有 unlock()（必須在使用者手勢內呼叫）會建立 AudioContext；其他方法都不會建立。
 * - 只用舊版 iOS Safari 也有的節點：Gain、BiquadFilter、AudioBufferSource、Oscillator。
 *   不用 AudioWorklet、ConstantSource、MediaElement。
 * - 每條聲音鏈（chain）建立的節點都記錄下來，淡出後全部 stop + disconnect；
 *   雨滴是短促的一次性節點，結束時（onended 或保險計時器）立即 disconnect，同時存活數有上限。
 *
 * 訊號路徑：各聲音鏈 → chain.out（淡入／淡出）→ master（音量 × 上限 0.6）→ destination
 */
(function (root, factory) {
  if (typeof module === 'object' && module.exports) module.exports = factory();
  else root.BSMAmbient = factory();
})(typeof self !== 'undefined' ? self : this, function () {
  'use strict';

  var KINDS = ['rain', 'ocean', 'white'];
  var TAIL_MINUTES = [5, 10, 20];
  var DEFAULT_VOLUME = 0.35;
  var MAX_OUTPUT = 0.6;          // 總輸出增益上限：音量 1 時 master = 0.6
  var SWITCH_FADE = 1.5;         // 切換種類的淡入／淡出（秒）
  var STOP_FADE = 1.5;           // stop() 預設淡出（秒）
  var TAIL_FADE = 25;            // 延長播放期滿後的淡出（秒）
  var MAX_FADE = 120;
  var VOLUME_SMOOTH = 0.08;      // setTargetAtTime 時間常數（秒）
  var MAX_DROPS = 8;             // 同時存在的雨滴節點組上限
  var LEVEL = { rain: 0.9, ocean: 1.0, white: 0.8 };

  function getGlobal() {
    if (typeof window !== 'undefined') return window;
    if (typeof globalThis !== 'undefined') return globalThis;
    return {};
  }

  function clampVolume(v) {
    if (v === null || v === undefined || v === '' || typeof v === 'boolean') return DEFAULT_VOLUME;
    var n = Number(v);
    if (!isFinite(n)) return DEFAULT_VOLUME;
    return Math.min(1, Math.max(0, n));
  }

  function normalizeKind(k) {
    return KINDS.indexOf(k) !== -1 ? k : 'off';
  }

  // 5／10／20 才合法；其他值回傳 0（呼叫端視為拒絕）
  function normalizeTail(m) {
    var n = Number(m);
    return TAIL_MINUTES.indexOf(n) !== -1 ? n : 0;
  }

  // ---------------------------------------------------------------
  // 雜訊產生（純函式，可測試）
  // ---------------------------------------------------------------

  // 白噪音：random()*2-1
  function fillWhite(out, random) {
    for (var i = 0; i < out.length; i++) out[i] = random() * 2 - 1;
    return out;
  }

  // 粉紅雜訊：Paul Kellet 的濾波近似（公開演算法，此為自行實作）
  function fillPink(out, random) {
    var b0 = 0, b1 = 0, b2 = 0, b3 = 0, b4 = 0, b5 = 0, b6 = 0;
    for (var i = 0; i < out.length; i++) {
      var w = random() * 2 - 1;
      b0 = 0.99886 * b0 + w * 0.0555179;
      b1 = 0.99332 * b1 + w * 0.0750759;
      b2 = 0.96900 * b2 + w * 0.1538520;
      b3 = 0.86650 * b3 + w * 0.3104856;
      b4 = 0.55000 * b4 + w * 0.5329522;
      b5 = -0.7616 * b5 - w * 0.0168980;
      out[i] = (b0 + b1 + b2 + b3 + b4 + b5 + b6 + w * 0.5362) * 0.11;
      b6 = w * 0.115926;
    }
    return out;
  }

  // 棕色雜訊：白噪音的漏積分（低頻較多，像遠方的浪）
  function fillBrown(out, random) {
    var last = 0;
    for (var i = 0; i < out.length; i++) {
      var w = random() * 2 - 1;
      last = (last + 0.02 * w) / 1.02;
      out[i] = last * 3.5;
    }
    return out;
  }

  // 峰值正規化到 peak（避免爆音）
  function normalizePeak(data, peak) {
    var max = 0;
    for (var i = 0; i < data.length; i++) { var a = Math.abs(data[i]); if (a > max) max = a; }
    if (max > 0) { var k = peak / max; for (var j = 0; j < data.length; j++) data[j] *= k; }
    return data;
  }

  // 產生可無縫循環的雜訊：先多產生 fade 個樣本，再把尾巴以等功率交叉淡化疊到開頭。
  // 循環時最後一個樣本 raw[n-1] 接回 out[0] ≈ raw[n]，所以接縫連續。
  function makeLoopSamples(n, fade, fill, random) {
    fade = Math.max(1, Math.min(fade, n));
    var raw = fill(new Float32Array(n + fade), random);
    var out = new Float32Array(n);
    for (var i = 0; i < n; i++) out[i] = raw[i];
    for (var j = 0; j < fade; j++) {
      var x = (j / fade) * Math.PI / 2;
      out[j] = raw[j] * Math.sin(x) + raw[n + j] * Math.cos(x);
    }
    return normalizePeak(out, 0.9);
  }

  // ---------------------------------------------------------------
  // 控制器
  // ---------------------------------------------------------------
  function createAmbient(options) {
    options = options || {};
    var env = getGlobal();
    var Ctor = Object.prototype.hasOwnProperty.call(options, 'AudioContext')
      ? options.AudioContext
      : (env.AudioContext || env.webkitAudioContext || null);
    if (typeof Ctor !== 'function') Ctor = null;
    var now = typeof options.now === 'function' ? options.now : function () { return Date.now(); };
    var setTimer = typeof options.setTimer === 'function' ? options.setTimer
      : function (fn, ms) { return setTimeout(fn, ms); };
    var clearTimer = typeof options.clearTimer === 'function' ? options.clearTimer
      : function (id) { clearTimeout(id); };
    var random = typeof options.random === 'function' ? options.random : Math.random;

    var ctx = null;
    var master = null;
    var buffers = null;       // 依 context 快取的雜訊 buffer
    var active = null;        // 正在播放（或正在淡入）的聲音鏈
    var dying = [];           // 正在淡出、之後會被釋放的聲音鏈
    var volume = clampVolume(options.volume);
    var tail = null;          // {minutes, endsAt, timer, fadeSeconds}
    var misc = [];            // 不屬於聲音鏈的計時器（unlock 的靜音 buffer）
    var listeners = [];
    var lastSig = '';
    if (typeof options.onChange === 'function') listeners.push(options.onChange);

    function isSupported() { return !!Ctor; }

    // ----- 狀態通知 -----
    function getState() {
      return {
        kind: active ? active.kind : 'off',
        volume: volume,
        playing: !!active,
        fading: dying.length > 0,
        contextState: ctx ? String(ctx.state || 'running') : 'none',
        tail: tail ? { minutes: tail.minutes, endsAt: tail.endsAt } : null,
        supported: isSupported(),
        unlocked: !!ctx
      };
    }
    function emit() {
      var s = getState();
      var sig = [s.kind, s.volume, s.playing, s.fading, s.contextState, s.tail ? s.tail.minutes + ':' + s.tail.endsAt : '', s.unlocked].join('|');
      if (sig === lastSig) return;
      lastSig = sig;
      listeners.slice().forEach(function (cb) {
        try { cb(s); } catch (e) { /* listener errors must not break audio */ }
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

    // ----- AudioParam 小工具 -----
    function rampTo(param, target, seconds) {
      var t = ctx.currentTime;
      var cur = Number(param.value);
      if (!isFinite(cur)) cur = 0;
      if (typeof param.cancelScheduledValues === 'function') param.cancelScheduledValues(t);
      param.setValueAtTime(cur, t);
      if (seconds > 0) param.linearRampToValueAtTime(target, t + seconds);
      else param.setValueAtTime(target, t);
    }
    function safe(fn) { try { fn(); } catch (e) { /* node already stopped / disconnected */ } }

    // ----- unlock：只能在使用者手勢中呼叫 -----
    function unlock() {
      if (!Ctor) return Promise.resolve({ ok: false, error: 'unsupported' });
      if (!ctx) {
        try { ctx = new Ctor(); } catch (e) { ctx = null; return Promise.resolve({ ok: false, error: 'create-failed' }); }
        master = ctx.createGain();
        master.gain.value = volume * MAX_OUTPUT;
        master.connect(ctx.destination);
        buffers = null;
        var onState = function () { emit(); };
        if (typeof ctx.addEventListener === 'function') ctx.addEventListener('statechange', onState);
        else ctx.onstatechange = onState;
        primeSilence();
      }
      return resume().then(function (r) { emit(); return r; });
    }

    // 舊版 iOS：在手勢內播放一個極短的靜音 buffer 才會真正解鎖輸出。用完立即釋放。
    function primeSilence() {
      safe(function () {
        var src = ctx.createBufferSource();
        src.buffer = ctx.createBuffer(1, 1, ctx.sampleRate || 44100);
        src.connect(ctx.destination);
        var done = false;
        var cleanup = function () {
          if (done) return; done = true;
          safe(function () { src.disconnect(); });
        };
        src.onended = cleanup;
        src.start(0);
        var id = setTimer(function () {
          var i = misc.indexOf(id);
          if (i !== -1) misc.splice(i, 1);
          cleanup();
        }, 250);
        misc.push(id);
      });
    }

    // 只在已有 context 時 resume（suspended / interrupted）；絕不建立 context
    function resume() {
      if (!ctx) return Promise.resolve({ ok: false, error: 'locked' });
      if (ctx.state === 'running' || typeof ctx.resume !== 'function') {
        return Promise.resolve({ ok: true, state: String(ctx.state || 'running') });
      }
      var p;
      try { p = ctx.resume(); } catch (e) { p = null; }
      var c = ctx;
      return Promise.resolve(p).then(
        function () { emit(); return { ok: true, state: String(c.state) }; },
        function () { return { ok: false, error: 'resume-failed', state: String(c.state) }; }
      );
    }

    // ----- buffers -----
    function getBuffers() {
      if (buffers) return buffers;
      var sr = ctx.sampleRate || 44100;
      function make(seconds, fill) {
        var n = Math.max(2, Math.floor(sr * seconds));
        var data = makeLoopSamples(n, Math.floor(sr * 0.25), fill, random);
        var b = ctx.createBuffer(1, n, sr);
        if (typeof b.copyToChannel === 'function') b.copyToChannel(data, 0);
        else b.getChannelData(0).set(data);
        return b;
      }
      // 雨滴：約 45ms 的雜訊，1ms 起音＋快速指數衰減（不尖銳）
      var dn = Math.max(2, Math.floor(sr * 0.045));
      var drop = ctx.createBuffer(1, dn, sr);
      var dd = drop.getChannelData(0);
      var attack = Math.max(1, sr * 0.001), decay = sr * 0.009;
      for (var i = 0; i < dn; i++) dd[i] = (random() * 2 - 1) * Math.min(1, i / attack) * Math.exp(-i / decay) * 0.8;
      buffers = { white: make(3, fillWhite), pink: make(3.5, fillPink), brown: make(4, fillBrown), drop: drop };
      return buffers;
    }

    // ----- 聲音鏈 -----
    function newChain(kind) {
      return { kind: kind, nodes: [], scheduled: [], timers: [], drops: [], out: null, fadingOut: false, dead: false };
    }
    function track(chain, node) { chain.nodes.push(node); return node; }
    function gainNode(chain, v) { var g = track(chain, ctx.createGain()); g.gain.value = v; return g; }
    function filterNode(chain, type, freq, q) {
      var f = track(chain, ctx.createBiquadFilter());
      f.type = type;
      f.frequency.value = freq;
      if (q != null) f.Q.value = q;
      return f;
    }
    function loopSource(chain, buffer) {
      var s = track(chain, ctx.createBufferSource());
      s.buffer = buffer;
      s.loop = true;
      chain.scheduled.push(s);
      return s;
    }
    function lfo(chain, freq) {
      var o = track(chain, ctx.createOscillator());
      o.type = 'sine';
      o.frequency.value = freq;
      chain.scheduled.push(o);
      return o;
    }
    function later(chain, fn, ms) {
      var id = setTimer(function () {
        var i = chain.timers.indexOf(id);
        if (i !== -1) chain.timers.splice(i, 1);
        if (!chain.dead) fn();
      }, ms);
      chain.timers.push(id);
      return id;
    }
    function startAll(chain) {
      var t = ctx.currentTime;
      chain.scheduled.forEach(function (n) {
        safe(function () {
          // 同一 buffer 用不同起點，避免兩層雜訊相關
          if (n.buffer && n.buffer.duration) n.start(t, random() * n.buffer.duration);
          else n.start(t);
        });
      });
    }

    function buildWhite(chain) {
      var b = getBuffers();
      var lp = filterNode(chain, 'lowpass', 5500, 0.5);
      var w = gainNode(chain, 0.25);
      var p = gainNode(chain, 0.8);
      loopSource(chain, b.white).connect(w);
      loopSource(chain, b.pink).connect(p);
      w.connect(lp);
      p.connect(lp);
      lp.connect(chain.out);
    }

    function buildRain(chain) {
      var b = getBuffers();
      // 雨幕：粉紅雜訊 → 高通 650Hz → 低通 6.5kHz
      var hp = filterNode(chain, 'highpass', 650, 0.6);
      var lp = filterNode(chain, 'lowpass', 6500, 0.5);
      var bed = gainNode(chain, 0.9);
      loopSource(chain, b.pink).connect(hp);
      hp.connect(lp);
      lp.connect(bed);
      bed.connect(chain.out);
      // 滴答：隨機排程、很輕、帶通過的極短 noise burst
      var tick = function () {
        if (chain.fadingOut) return;
        if (chain.drops.length < MAX_DROPS) drop(chain);
        later(chain, tick, 70 + random() * 230);
      };
      later(chain, tick, 120);
    }

    function drop(chain) {
      var b = getBuffers();
      var src = ctx.createBufferSource();
      var bp = ctx.createBiquadFilter();
      var g = ctx.createGain();
      src.buffer = b.drop;
      var rate = 0.7 + random() * 0.6;
      if (src.playbackRate) src.playbackRate.value = rate;
      bp.type = 'bandpass';
      bp.frequency.value = 1500 + random() * 2500;
      bp.Q.value = 1.2;
      g.gain.value = 0.04 + random() * 0.1;
      src.connect(bp);
      bp.connect(g);
      g.connect(chain.out);
      var d = { done: false };
      var finish = function () {
        if (d.done) return;
        d.done = true;
        safe(function () { src.disconnect(); });
        safe(function () { bp.disconnect(); });
        safe(function () { g.disconnect(); });
        var i = chain.drops.indexOf(d);
        if (i !== -1) chain.drops.splice(i, 1);
      };
      d.finish = finish;
      d.src = src;
      chain.drops.push(d);
      src.onended = finish;
      var t = ctx.currentTime + 0.01;
      var dur = (b.drop.duration || 0.045) / rate;
      safe(function () { src.start(t); src.stop(t + dur + 0.01); });
      // 保險：onended 沒觸發（例如 context 被暫停）也會釋放
      later(chain, finish, Math.ceil((dur + 0.25) * 1000));
    }

    function buildOcean(chain) {
      var b = getBuffers();
      // 浪身：棕色雜訊 → 低通（截止頻率隨 LFO 起伏）
      var lp = filterNode(chain, 'lowpass', 500, 0.7);
      var swell = gainNode(chain, 0.55);
      loopSource(chain, b.brown).connect(lp);
      // 浪花：一點粉紅雜訊，同樣經過 swell，浪頭時比較明顯
      var foamLp = filterNode(chain, 'lowpass', 1400, 0.5);
      var foam = gainNode(chain, 0.18);
      loopSource(chain, b.pink).connect(foamLp);
      foamLp.connect(foam);
      foam.connect(swell);
      lp.connect(swell);
      swell.connect(chain.out);
      // 兩個不同週期的 LFO 疊加（約 0.08–0.15Hz），避免機械感
      var f1 = 0.08 + random() * 0.03;
      var f2 = 0.12 + random() * 0.03;
      var o1 = lfo(chain, f1);
      var o2 = lfo(chain, f2);
      var g1 = gainNode(chain, 0.32);  // 增益擺幅：0.55 ± (0.32 + 0.15) → 0.08 … 1.02
      var g2 = gainNode(chain, 0.15);
      var fq1 = gainNode(chain, 300);  // 截止頻率擺幅：500 ± 450Hz
      var fq2 = gainNode(chain, 150);
      o1.connect(g1); g1.connect(swell.gain);
      o2.connect(g2); g2.connect(swell.gain);
      o1.connect(fq1); fq1.connect(lp.frequency);
      o2.connect(fq2); fq2.connect(lp.frequency);
      // 緩慢隨機漂移：只改 LFO 頻率，不建立新節點
      var drift = function () {
        var t = ctx.currentTime;
        safe(function () { o1.frequency.setTargetAtTime(f1 * (0.85 + random() * 0.3), t, 5); });
        safe(function () { o2.frequency.setTargetAtTime(f2 * (0.85 + random() * 0.3), t, 5); });
        later(chain, drift, 15000 + random() * 10000);
      };
      later(chain, drift, 15000 + random() * 10000);
    }

    function buildChain(kind) {
      var chain = newChain(kind);
      chain.out = gainNode(chain, 0);
      chain.out.connect(master);
      if (kind === 'rain') buildRain(chain);
      else if (kind === 'ocean') buildOcean(chain);
      else buildWhite(chain);
      startAll(chain);
      return chain;
    }

    function killChain(chain) {
      if (chain.dead) return;
      chain.dead = true;
      if (chain.killTimer != null) { var kt = chain.killTimer; safe(function () { clearTimer(kt); }); chain.killTimer = null; }
      chain.timers.forEach(function (id) { safe(function () { clearTimer(id); }); });
      chain.timers = [];
      chain.drops.slice().forEach(function (d) {
        safe(function () { d.src.stop(0); });
        d.finish();
      });
      chain.scheduled.forEach(function (n) { safe(function () { n.stop(0); }); });
      chain.nodes.forEach(function (n) { safe(function () { n.disconnect(); }); });
      chain.nodes = [];
      chain.scheduled = [];
      var i = dying.indexOf(chain);
      if (i !== -1) dying.splice(i, 1);
    }

    function fadeOutChain(chain, seconds) {
      if (chain.dead) return;
      if (active === chain) active = null;
      if (!chain.fadingOut) {
        chain.fadingOut = true;
        dying.push(chain);
      }
      if (chain.killTimer != null) safe(function () { clearTimer(chain.killTimer); });
      chain.killTimer = null;
      if (seconds <= 0) { killChain(chain); return; }
      rampTo(chain.out.gain, 0, seconds);
      chain.killTimer = setTimer(function () {
        chain.killTimer = null;
        killChain(chain);
        emit();
      }, Math.ceil(seconds * 1000) + 150);
    }

    function clearTail() {
      if (!tail) return;
      safe(function () { clearTimer(tail.timer); });
      tail = null;
    }

    function fadeSecondsOf(v, def) {
      var n = Number(v);
      if (v == null || !isFinite(n)) return def;
      return Math.min(MAX_FADE, Math.max(0, n));
    }

    // ----- 公開方法 -----
    function start(kind) {
      if (!Ctor) return { ok: false, error: 'unsupported' };
      if (kind === 'none' || kind === 'off' || kind == null || kind === '') { stop(); return { ok: true, kind: 'off' }; }
      if (KINDS.indexOf(kind) === -1) return { ok: false, error: 'bad-kind' };
      if (!ctx) return { ok: false, error: 'locked' }; // 尚未在手勢中 unlock：不建立 context
      if (active && active.kind === kind) return { ok: true, kind: kind };
      if (active) fadeOutChain(active, SWITCH_FADE);
      var chain;
      try { chain = buildChain(kind); } catch (e) { return { ok: false, error: 'start-failed' }; }
      active = chain;
      rampTo(chain.out.gain, LEVEL[kind], SWITCH_FADE);
      emit();
      return { ok: true, kind: kind };
    }

    function fadeOutAndStop(seconds) {
      clearTail();
      var s = fadeSecondsOf(seconds, STOP_FADE);
      if (active) fadeOutChain(active, s);
      if (s <= 0) dying.slice().forEach(killChain);
      emit();
    }

    function stop(opts) {
      fadeOutAndStop(opts && opts.fadeSeconds != null ? opts.fadeSeconds : STOP_FADE);
    }

    function setVolume(v) {
      volume = clampVolume(v);
      if (ctx && master) {
        var g = master.gain;
        var t = ctx.currentTime;
        if (typeof g.cancelScheduledValues === 'function') g.cancelScheduledValues(t);
        g.setTargetAtTime(volume * MAX_OUTPUT, t, VOLUME_SMOOTH);
      }
      emit();
      return volume;
    }

    function scheduleTail(minutes, opts) {
      var m = normalizeTail(minutes);
      if (!m) return { ok: false, error: 'bad-minutes' };
      if (!active) return { ok: false, error: 'not-playing' };
      clearTail();
      var fade = fadeSecondsOf(opts && opts.fadeSeconds, TAIL_FADE);
      var ms = m * 60000;
      var entry = { minutes: m, endsAt: now() + ms, fadeSeconds: fade, timer: null };
      entry.timer = setTimer(function () {
        if (tail !== entry) return;
        tail = null;
        fadeOutAndStop(fade);
      }, ms);
      tail = entry;
      emit();
      return { ok: true, minutes: m, endsAt: entry.endsAt };
    }

    function cancelTail() {
      var had = !!tail;
      clearTail();
      if (had) emit();
      return had;
    }

    function destroy() {
      clearTail();
      misc.forEach(function (id) { safe(function () { clearTimer(id); }); });
      misc = [];
      if (active) { var a = active; active = null; killChain(a); }
      dying.slice().forEach(killChain);
      dying = [];
      if (ctx) {
        var c = ctx;
        safe(function () { master.disconnect(); });
        master = null;
        buffers = null;
        ctx = null;
        if (typeof c.close === 'function') safe(function () { var p = c.close(); if (p && p.catch) p.catch(function () {}); });
      }
      emit();
    }

    function liveNodeCount() {
      var n = 0;
      if (active) n += active.nodes.length + active.drops.length * 3;
      dying.forEach(function (c) { n += c.nodes.length + c.drops.length * 3; });
      return n;
    }

    return {
      isSupported: isSupported,
      unlock: unlock,
      resume: resume,
      start: start,
      stop: stop,
      fadeOutAndStop: fadeOutAndStop,
      setVolume: setVolume,
      getState: getState,
      scheduleTail: scheduleTail,
      cancelTail: cancelTail,
      onChange: onChange,
      onStateChange: onChange,
      destroy: destroy,
      _liveNodeCount: liveNodeCount
    };
  }

  return {
    KINDS: KINDS.slice(),
    TAIL_MINUTES: TAIL_MINUTES.slice(),
    DEFAULT_VOLUME: DEFAULT_VOLUME,
    MAX_OUTPUT: MAX_OUTPUT,
    TAIL_FADE: TAIL_FADE,
    clampVolume: clampVolume,
    normalizeKind: normalizeKind,
    normalizeTail: normalizeTail,
    fillWhite: fillWhite,
    fillPink: fillPink,
    fillBrown: fillBrown,
    makeLoopSamples: makeLoopSamples,
    createAmbient: createAmbient
  };
});
