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
  function splitSentences(text, maxLen) {
    maxLen = maxLen || DEFAULT_MAX_CHUNK;
    var src = Array.isArray(text) ? text.join('\n') : String(text == null ? '' : text);
    var out = [];
    src.split(/\n+/).forEach(function (line) {
      line = line.replace(/\s+/g, ' ').trim();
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
          if (buf.trim()) out.push(buf.trim());
          buf = '';
        }
      }
      if (buf.trim()) out.push(buf.trim());
    });
    var result = [];
    out.forEach(function (s) {
      // 只有標點的片段併到前一句
      if (!/[\p{L}\p{N}]/u.test(s)) {
        if (result.length) result[result.length - 1] += s;
        return;
      }
      splitLong(s, maxLen).forEach(function (p) { result.push(p); });
    });
    return result;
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

  function speechLang(lang) {
    return String(lang || '').toLowerCase().indexOf('en') === 0 ? 'en-US' : 'zh-TW';
  }

  /*
   * createSpeaker({synth, Utterance, onStateChange(state), onProgress(index,total), onError(err)})
   */
  function createSpeaker(options) {
    options = options || {};
    var env = getGlobal();
    var synth = options.synth || (env && env.speechSynthesis) || null;
    var Utterance = options.Utterance || (env && env.SpeechSynthesisUtterance) || null;
    var supported = !!(synth && typeof synth.speak === 'function' && typeof Utterance === 'function');

    var state = 'idle';
    var queue = [];
    var index = 0;
    var generation = 0;
    var current = { lang: 'zh-TW', rate: 1, voice: null };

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
      if (current.voice) u.voice = current.voice;
      u.onend = function () {
        if (gen !== generation) return;
        index++;
        speakNext(gen);
      };
      u.onerror = function (ev) {
        if (gen !== generation) return;
        var err = ev && ev.error;
        if (err === 'interrupted' || err === 'canceled') return;
        generation++;
        setState('idle', 'error');
        if (typeof options.onError === 'function') options.onError(err || 'error');
      };
      if (typeof options.onProgress === 'function') options.onProgress(index, queue.length);
      synth.speak(u);
    }

    // text：字串或段落陣列。opts: {lang, rate, voice}
    // 回傳 {ok, voiceFound}；不支援時 ok=false
    function play(text, opts) {
      if (!supported) return { ok: false, reason: 'unsupported' };
      opts = opts || {};
      stop();
      queue = splitSentences(text, opts.maxChunk);
      if (!queue.length) return { ok: false, reason: 'empty' };
      index = 0;
      current.lang = speechLang(opts.lang);
      current.rate = clampRate(opts.rate);
      var picked = opts.voice ? { voice: opts.voice, exact: true } : pickVoice(getVoices(), current.lang);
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
      return true;
    }

    function stop() {
      if (!supported) return false;
      var wasActive = state !== 'idle';
      generation++;
      try { synth.cancel(); } catch (e) { /* ignore */ }
      queue = [];
      index = 0;
      setState('idle', 'stopped');
      return wasActive;
    }

    function setRate(r) {
      current.rate = clampRate(r);
      return current.rate;
    }

    return {
      supported: supported,
      play: play,
      pause: pause,
      resume: resume,
      stop: stop,
      setRate: setRate,
      getVoices: getVoices,
      getState: function () { return state; },
      getQueue: function () { return queue.slice(); }
    };
  }

  return {
    RATE_MIN: RATE_MIN,
    RATE_MAX: RATE_MAX,
    isSupported: isSupported,
    splitSentences: splitSentences,
    pickVoice: pickVoice,
    speechLang: speechLang,
    clampRate: clampRate,
    createSpeaker: createSpeaker
  };
});
