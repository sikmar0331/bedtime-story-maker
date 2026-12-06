/*
 * 朗讀（Web Speech API speechSynthesis 封裝）— Read-aloud wrapper.
 * - 可注入 synth / Utterance（測試用 fake）。
 * - 長文先分句，一次只送一句，前一句結束才送下一句（避免瀏覽器中斷長文）。
 * - 狀態：idle → playing ⇄ paused → idle
 */
(function (root, factory) {
  if (typeof module === 'object' && module.exports) module.exports = factory();
  else root.BSMSpeech = factory();
})(typeof self !== 'undefined' ? self : this, function () {
  'use strict';

  var RATE_MIN = 0.7;
  var RATE_MAX = 1.2;
  var PITCH_MIN = 0.5;
  var PITCH_MAX = 1.5;
  var DEFAULT_PITCH = 0.9;   // App 預設（略低、較溫柔）；speaker 本身未設定時用 1
  var PAUSE_MIN = 0;         // 句間停頓（秒）
  var PAUSE_MAX = 3;
  var DEFAULT_PAUSE = 0.5;   // App 預設；speaker 本身未設定時為 0（不等待）
  var PARA_PAUSE_FACTOR = 2; // 段落之間 = 句間停頓 × 2
  var PARA_PAUSE_MAX = 4;    // 段落停頓上限（秒）
  var DEFAULT_MAX_CHUNK = 120;
  var ENDERS = '。！？!?；;…';
  var CLOSERS = '」』）)"\'”’]';

  function getGlobal() {
    if (typeof window !== 'undefined') return window;
    if (typeof globalThis !== 'undefined') return globalThis;
    return {};
  }

  function isSupported(env) {
    env = env || getGlobal();
    return !!(env && env.speechSynthesis && typeof env.speechSynthesis.speak === 'function' &&
      typeof env.SpeechSynthesisUtterance === 'function');
  }

  function clampRate(r) {
    var n = Number(r);
    if (!isFinite(n)) return 1;
    return Math.min(RATE_MAX, Math.max(RATE_MIN, n));
  }

  function clampPitch(p) {
    var n = Number(p);
    if (p === null || p === '' || !isFinite(n)) return 1;
    return Math.min(PITCH_MAX, Math.max(PITCH_MIN, n));
  }

  // 句間停頓（秒）
  function clampPause(s) {
    var n = Number(s);
    if (s === null || s === '' || !isFinite(n)) return 0;
    return Math.min(PAUSE_MAX, Math.max(PAUSE_MIN, n));
  }

  // 一句結束後要等多久（毫秒）；段落最後一句等較久
  function pauseAfterMs(pauseSec, isParagraphEnd) {
    var sec = clampPause(pauseSec);
    if (isParagraphEnd) sec = Math.min(PARA_PAUSE_MAX, sec * PARA_PAUSE_FACTOR);
    return Math.round(sec * 1000);
  }

  // 太長的句子再依逗號／空白切，最後硬切
  function splitLong(s, maxLen) {
    if (s.length <= maxLen) return [s];
    var out = [];
    var parts = s.split(/(?<=[，,、：:])\s*/);
    var buf = '';
    parts.forEach(function (p) {
      if ((buf + p).length > maxLen && buf) { out.push(buf.trim()); buf = ''; }
      buf += (buf && /[A-Za-z]$/.test(buf) ? ' ' : '') + p;
    });
    if (buf.trim()) out.push(buf.trim());
    var final = [];
    out.forEach(function (piece) {
      while (piece.length > maxLen) {
        var cut = piece.lastIndexOf(' ', maxLen);
        if (cut < maxLen / 2) cut = maxLen;
        final.push(piece.slice(0, cut).trim());
        piece = piece.slice(cut).trim();
      }
      if (piece) final.push(piece);
    });
    return final;
  }

  // 分句：中文標點、英文 . ! ? 後接空白或結尾；保留標點與後面的引號
  // 回傳 [{text, group}]：group = 所屬段落（陣列輸入 = 元素索引；字串輸入 = 行索引）
  function splitChunks(text, maxLen) {
    maxLen = maxLen || DEFAULT_MAX_CHUNK;
    var lines = [];
    if (Array.isArray(text)) {
      text.forEach(function (item, gi) {
        String(item == null ? '' : item).split(/\n+/).forEach(function (line) { lines.push({ line: line, group: gi }); });
      });
    } else {
      String(text == null ? '' : text).split(/\n+/).forEach(function (line, gi) { lines.push({ line: line, group: gi }); });
    }
    var out = [];
    lines.forEach(function (entry) {
      var line = entry.line.replace(/\s+/g, ' ').trim();
      var buf = '';
      for (var i = 0; i < line.length; i++) {
        var ch = line[i];
        buf += ch;
        var isEnd = ENDERS.indexOf(ch) !== -1 ||
          (ch === '.' && (i === line.length - 1 || line[i + 1] === ' ' || CLOSERS.indexOf(line[i + 1]) !== -1));
        if (isEnd) {
          while (i + 1 < line.length && (ENDERS.indexOf(line[i + 1]) !== -1 || line[i + 1] === '.' || CLOSERS.indexOf(line[i + 1]) !== -1)) {
            buf += line[++i];
          }
          if (buf.trim()) out.push({ text: buf.trim(), group: entry.group });
          buf = '';
        }
      }
      if (buf.trim()) out.push({ text: buf.trim(), group: entry.group });
    });
    var result = [];
    out.forEach(function (c) {
      // 只有標點的片段併到前一句
      if (!/[\p{L}\p{N}]/u.test(c.text)) {
        if (result.length) result[result.length - 1].text += c.text;
        return;
      }
      splitLong(c.text, maxLen).forEach(function (p) { result.push({ text: p, group: c.group }); });
    });
    return result;
  }

  function splitSentences(text, maxLen) {
    return splitChunks(text, maxLen).map(function (c) { return c.text; });
  }

  function normTag(s) {
    return String(s || '').replace(/_/g, '-').toLowerCase();
  }

  // 依語言挑 voice：完全符合 > 同語系偏好地區 > 同語系任一
  function pickVoice(voices, lang) {
    voices = Array.isArray(voices) ? voices : [];
    var want = normTag(lang);
    var base = want.split('-')[0];
    var prefs = base === 'zh' ? ['zh-tw', 'zh-hant', 'zh-hant-tw', 'cmn-hant-tw', 'zh-hk', 'zh-cn'] : base === 'en' ? ['en-us', 'en-gb', 'en-au'] : [];
    var exact = voices.filter(function (v) { return normTag(v.lang) === want; });
    if (exact.length) {
      var local = exact.filter(function (v) { return v.localService; });
      return { voice: (local[0] || exact[0]), exact: true };
    }
    for (var i = 0; i < prefs.length; i++) {
      for (var j = 0; j < voices.length; j++) {
        if (normTag(voices[j].lang) === prefs[i]) return { voice: voices[j], exact: false };
      }
    }
    for (var k = 0; k < voices.length; k++) {
      var tag = normTag(voices[k].lang);
      if (tag === base || tag.indexOf(base + '-') === 0) return { voice: voices[k], exact: false };
    }
    return { voice: null, exact: false };
  }

  // 依故事語言過濾裝置上的語音。zh：zh-* / cmn-* / yue-*（台灣優先）；en：en-*。
  function voiceRank(tag, base) {
    if (base === 'zh') {
      if (tag === 'zh-tw' || /^(zh|cmn)-hant-tw$/.test(tag) || tag === 'cmn-tw') return 0;
      if (tag.indexOf('zh-hant') === 0 || tag.indexOf('cmn-hant') === 0) return 1;
      if (tag === 'zh-hk' || tag.indexOf('yue') === 0) return 2;
      if (tag === 'zh-cn' || tag.indexOf('cmn') === 0 || tag.indexOf('zh-hans') === 0) return 3;
      return 4;
    }
    if (tag === 'en-us') return 0;
    if (tag === 'en-gb') return 1;
    return 2;
  }

  function langBase(lang) {
    return normTag(lang).indexOf('en') === 0 ? 'en' : 'zh';
  }

  function voiceMatchesLang(voice, lang) {
    if (!voice || typeof voice !== 'object') return false;
    var tag = normTag(voice.lang);
    var head = tag.split('-')[0];
    if (langBase(lang) === 'en') return head === 'en';
    return head === 'zh' || head === 'cmn' || head === 'yue';
  }

  function filterVoices(voices, lang) {
    if (!Array.isArray(voices)) return [];
    var base = langBase(lang);
    return voices
      .map(function (v, i) { return { v: v, i: i }; })
      .filter(function (x) { return voiceMatchesLang(x.v, lang); })
      .sort(function (a, b) {
        var d = voiceRank(normTag(a.v.lang), base) - voiceRank(normTag(b.v.lang), base);
        return d || a.i - b.i; // 同一級保留裝置原本的順序
      })
      .map(function (x) { return x.v; });
  }

  // 可穩定識別 voice 的字串：voiceURI（iOS/macOS 為 com.apple…；Chrome = name）；沒有時用 name|lang
  function voiceId(voice) {
    if (!voice) return '';
    var uri = typeof voice.voiceURI === 'string' ? voice.voiceURI : '';
    if (uri) return uri;
    return String(voice.name || '') + '|' + String(voice.lang || '');
  }

  // 依 voiceId 找回 voice；找不到回傳 null（呼叫端退回自動挑選）
  function findVoice(voices, id) {
    if (!id || !Array.isArray(voices)) return null;
    for (var i = 0; i < voices.length; i++) if (voices[i] && voiceId(voices[i]) === id) return voices[i];
    for (var j = 0; j < voices.length; j++) {
      var v = voices[j];
      if (v && (String(v.name || '') + '|' + String(v.lang || '')) === id) return v;
    }
    return null;
  }

  /*
   * 語音清單載入器：getVoices() 一開始可能是空的。
   * - 監聽 voiceschanged（addEventListener；沒有時串接 onvoiceschanged）
   * - 輪詢備援：每 interval ms 重試，最多 maxTries 次（iOS Safari 常不觸發事件）
   * createVoiceLoader({synth, setTimeout, clearTimeout, interval, maxTries, onChange(voices), onSettled(voices)})
   */
  function createVoiceLoader(options) {
    options = options || {};
    var env = getGlobal();
    var synth = options.synth || null;
    var setT = options.setTimeout || (env.setTimeout ? env.setTimeout.bind(env) : null);
    var clearT = options.clearTimeout || (env.clearTimeout ? env.clearTimeout.bind(env) : null);
    var interval = options.interval > 0 ? options.interval : 250;
    var maxTries = options.maxTries > 0 ? options.maxTries : 12; // 約 3 秒
    var voices = [];
    var tries = 0;
    var timer = null;
    var started = false;
    var settled = false;
    var prevHandler = null;
    var usedProperty = false;

    function read() {
      if (!synth || typeof synth.getVoices !== 'function') return [];
      try { var v = synth.getVoices(); return Array.isArray(v) ? v.slice() : (v ? Array.prototype.slice.call(v) : []); } catch (e) { return []; }
    }
    function sameList(a, b) {
      if (a.length !== b.length) return false;
      for (var i = 0; i < a.length; i++) if (voiceId(a[i]) !== voiceId(b[i])) return false;
      return true;
    }
    function settle() {
      if (settled) return;
      settled = true;
      if (typeof options.onSettled === 'function') options.onSettled(voices.slice());
    }
    function refresh(force) {
      var next = read();
      var changed = !sameList(next, voices);
      voices = next;
      if ((changed || force) && typeof options.onChange === 'function') options.onChange(voices.slice());
      if (voices.length) { cancelPoll(); settle(); }
      return voices.length > 0;
    }
    function cancelPoll() {
      if (timer != null && clearT) { try { clearT(timer); } catch (e) { /* ignore */ } }
      timer = null;
    }
    function poll() {
      timer = null;
      if (!started) return;
      tries++;
      if (refresh(false)) return;
      if (tries >= maxTries) { settle(); return; }
      schedule();
    }
    function schedule() {
      if (!setT) { settle(); return; }
      timer = setT(poll, interval);
    }
    function onEvent() {
      if (!started) return;
      refresh(true);
    }
    function handler(ev) {
      onEvent();
      if (typeof prevHandler === 'function') { try { prevHandler.call(this, ev); } catch (e) { /* ignore */ } }
    }

    function start() {
      if (started) return voices.slice();
      started = true;
      if (!synth) { settle(); return []; }
      if (typeof synth.addEventListener === 'function') {
        synth.addEventListener('voiceschanged', onEvent);
      } else {
        prevHandler = synth.onvoiceschanged;
        synth.onvoiceschanged = handler;
        usedProperty = true;
      }
      if (!refresh(false)) schedule();
      return voices.slice();
    }

    function stop() {
      started = false;
      cancelPoll();
      if (!synth) return;
      if (typeof synth.removeEventListener === 'function') {
        try { synth.removeEventListener('voiceschanged', onEvent); } catch (e) { /* ignore */ }
      }
      if (usedProperty && synth.onvoiceschanged === handler) synth.onvoiceschanged = prevHandler;
      usedProperty = false;
    }

    return {
      start: start,
      stop: stop,
      refresh: function () { refresh(false); return voices.slice(); },
      getVoices: function () { return voices.slice(); },
      isSettled: function () { return settled; }
    };
  }

  function speechLang(lang) {
    return String(lang || '').toLowerCase().indexOf('en') === 0 ? 'en-US' : 'zh-TW';
  }

  /*
   * createSpeaker({synth, Utterance, setTimeout, clearTimeout, onStateChange(state), onProgress(index,total), onError(err)})
   * 句間停頓：每句 onend 後等 pause 秒再送下一句；段落最後一句等 pause×2（上限 4 秒）。
   */
  function createSpeaker(options) {
    options = options || {};
    var env = getGlobal();
    var synth = options.synth || (env && env.speechSynthesis) || null;
    var Utterance = options.Utterance || (env && env.SpeechSynthesisUtterance) || null;
    var supported = !!(synth && typeof synth.speak === 'function' && typeof Utterance === 'function');
    var setT = options.setTimeout || (env && env.setTimeout ? env.setTimeout.bind(env) : null);
    var clearT = options.clearTimeout || (env && env.clearTimeout ? env.clearTimeout.bind(env) : null);

    var state = 'idle';
    var queue = [];
    var paraEnd = [];      // paraEnd[i] = 第 i 句是段落最後一句
    var index = 0;
    var generation = 0;
    var gapTimer = null;   // 句間停頓計時器
    var waitingResume = false; // 暫停期間停頓結束 → 等 resume 再送下一句
    var current = { lang: 'zh-TW', rate: 1, pitch: 1, pause: 0, voice: null };

    function clearGap() {
      if (gapTimer != null && clearT) { try { clearT(gapTimer); } catch (e) { /* ignore */ } }
      gapTimer = null;
      waitingResume = false;
    }

    function setState(s, reason) {
      if (state === s) return;
      state = s;
      if (typeof options.onStateChange === 'function') options.onStateChange(s, reason);
    }

    function getVoices() {
      if (!supported || typeof synth.getVoices !== 'function') return [];
      try { return synth.getVoices() || []; } catch (e) { return []; }
    }

    function speakNext(gen) {
      if (gen !== generation) return;
      if (index >= queue.length) { setState('idle', 'ended'); return; }
      var u = new Utterance(queue[index]);
      u.lang = current.lang;
      u.rate = current.rate;
      u.pitch = current.pitch;
      if (current.voice) u.voice = current.voice;
      var done = false;
      u.onend = function () {
        if (gen !== generation || done) return;
        done = true;
        var finished = index;
        index++;
        if (index >= queue.length) { speakNext(gen); return; }
        var wait = pauseAfterMs(current.pause, paraEnd[finished]);
        if (wait <= 0 || !setT) { afterGap(gen); return; }
        gapTimer = setT(function () {
          gapTimer = null;
          afterGap(gen);
        }, wait);
      };
      u.onerror = function (ev) {
        if (gen !== generation) return;
        var err = ev && ev.error;
        if (err === 'interrupted' || err === 'canceled') return;
        generation++;
        clearGap();
        setState('idle', 'error');
        if (typeof options.onError === 'function') options.onError(err || 'error');
      };
      if (typeof options.onProgress === 'function') options.onProgress(index, queue.length);
      synth.speak(u);
    }

    // 停頓結束：暫停中就先不送，等 resume
    function afterGap(gen) {
      if (gen !== generation) return;
      if (state === 'paused') { waitingResume = true; return; }
      speakNext(gen);
    }

    // text：字串或段落陣列。opts: {lang, rate, pitch, pause(秒), voice}
    // pitch / pause 沒給時沿用 setPitch / setPause 的值。
    // 回傳 {ok, voiceFound}；不支援時 ok=false
    function play(text, opts) {
      if (!supported) return { ok: false, reason: 'unsupported' };
      opts = opts || {};
      stop();
      var chunks = splitChunks(text, opts.maxChunk);
      queue = chunks.map(function (c) { return c.text; });
      paraEnd = chunks.map(function (c, i) { return i === chunks.length - 1 || chunks[i + 1].group !== c.group; });
      if (!queue.length) return { ok: false, reason: 'empty' };
      index = 0;
      current.lang = speechLang(opts.lang);
      current.rate = clampRate(opts.rate);
      if (opts.pitch != null) current.pitch = clampPitch(opts.pitch);
      if (opts.pause != null) current.pause = clampPause(opts.pause);
      // 指定的 voice 必須與故事語言相符，否則改用自動挑選
      var useGiven = opts.voice && voiceMatchesLang(opts.voice, current.lang);
      var picked = useGiven ? { voice: opts.voice, exact: true } : pickVoice(getVoices(), current.lang);
      current.voice = picked.voice;
      var gen = ++generation;
      setState('playing');
      speakNext(gen);
      return { ok: true, voiceFound: !!picked.voice, exactVoice: picked.exact, chunks: queue.length };
    }

    function pause() {
      if (!supported || state !== 'playing') return false;
      try { synth.pause(); } catch (e) { /* ignore */ }
      setState('paused');
      return true;
    }

    function resume() {
      if (!supported || state !== 'paused') return false;
      try { synth.resume(); } catch (e) { /* ignore */ }
      setState('playing');
      if (waitingResume) {
        waitingResume = false;
        speakNext(generation);
      }
      return true;
    }

    function stop() {
      if (!supported) return false;
      var wasActive = state !== 'idle';
      generation++;
      clearGap();
      try { synth.cancel(); } catch (e) { /* ignore */ }
      queue = [];
      paraEnd = [];
      index = 0;
      setState('idle', 'stopped');
      return wasActive;
    }

    function setRate(r) {
      current.rate = clampRate(r);
      return current.rate;
    }

    // 下一句開始生效
    function setPitch(p) {
      current.pitch = clampPitch(p);
      return current.pitch;
    }

    // 下一次停頓開始生效（秒）
    function setPause(sec) {
      current.pause = clampPause(sec);
      return current.pause;
    }

    return {
      supported: supported,
      play: play,
      pause: pause,
      resume: resume,
      stop: stop,
      setRate: setRate,
      setPitch: setPitch,
      setPause: setPause,
      getVoices: getVoices,
      isWaiting: function () { return gapTimer != null || waitingResume; },
      getState: function () { return state; },
      getQueue: function () { return queue.slice(); }
    };
  }

  return {
    RATE_MIN: RATE_MIN,
    RATE_MAX: RATE_MAX,
    PITCH_MIN: PITCH_MIN,
    PITCH_MAX: PITCH_MAX,
    DEFAULT_PITCH: DEFAULT_PITCH,
    PAUSE_MIN: PAUSE_MIN,
    PAUSE_MAX: PAUSE_MAX,
    DEFAULT_PAUSE: DEFAULT_PAUSE,
    PARA_PAUSE_MAX: PARA_PAUSE_MAX,
    isSupported: isSupported,
    splitSentences: splitSentences,
    splitChunks: splitChunks,
    pickVoice: pickVoice,
    filterVoices: filterVoices,
    voiceMatchesLang: voiceMatchesLang,
    voiceId: voiceId,
    findVoice: findVoice,
    createVoiceLoader: createVoiceLoader,
    speechLang: speechLang,
    clampRate: clampRate,
    clampPitch: clampPitch,
    clampPause: clampPause,
    pauseAfterMs: pauseAfterMs,
    createSpeaker: createSpeaker
  };
});
