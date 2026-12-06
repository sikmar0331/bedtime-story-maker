/*
 * 故事組裝 — Story assembly.
 * generateStory({name,type,place,moral,length,lang,seed}) → {title, paragraphs[], meta, seed}
 * 使用 mulberry32 seeded PRNG：同樣的輸入 + seed 一定得到同樣的故事。
 */
(function (root, factory) {
  if (typeof module === 'object' && module.exports) module.exports = factory(require('./story-data.js'));
  else root.BSMStory = factory(root.BSMStoryData);
})(typeof self !== 'undefined' ? self : this, function (DATA) {
  'use strict';

  var MAX_NAME_LENGTH = 20;
  var hasOwn = Object.prototype.hasOwnProperty;

  // ---------- PRNG ----------
  function mulberry32(seed) {
    var a = seed >>> 0;
    return function () {
      a = (a + 0x6D2B79F5) >>> 0;
      var t = a;
      t = Math.imul(t ^ (t >>> 15), t | 1);
      t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
  }

  function randomSeed() {
    var c = (typeof globalThis !== 'undefined' && globalThis.crypto) || null;
    if (c && typeof c.getRandomValues === 'function') {
      var buf = new Uint32Array(1);
      c.getRandomValues(buf);
      return buf[0] >>> 0;
    }
    return Math.floor(Math.random() * 4294967296) >>> 0;
  }

  // FNV-1a：把任意字串轉成 uint32 seed
  function hashString(str) {
    var h = 0x811c9dc5;
    for (var i = 0; i < str.length; i++) {
      h ^= str.charCodeAt(i);
      h = Math.imul(h, 0x01000193);
    }
    return h >>> 0;
  }

  function normalizeSeed(seed) {
    if (typeof seed === 'number' && isFinite(seed)) return Math.floor(Math.abs(seed)) >>> 0;
    if (typeof seed === 'string') {
      var s = seed.trim();
      if (/^\d{1,10}$/.test(s)) return Number(s) >>> 0;
      if (s) return hashString(s);
    }
    return randomSeed();
  }

  // ---------- 名字清理 ----------
  // 去控制字元、不可見/方向控制字元、會干擾範本或 HTML 的符號；合併空白；最長 20 個字（以字素計，不切壞 emoji）。
  function splitGraphemes(str) {
    if (typeof Intl !== 'undefined' && typeof Intl.Segmenter === 'function') {
      var seg = new Intl.Segmenter(undefined, { granularity: 'grapheme' });
      var out = [];
      var it = seg.segment(str)[Symbol.iterator]();
      for (var r = it.next(); !r.done; r = it.next()) out.push(r.value.segment);
      return out;
    }
    return Array.from(str);
  }

  function normalizeLang(lang) {
    var s = String(lang || '').toLowerCase();
    if (s.indexOf('en') === 0) return 'en';
    return 'zh-TW';
  }

  function cleanName(raw, lang) {
    var s = raw == null ? '' : String(raw);
    if (typeof s.normalize === 'function') s = s.normalize('NFC');
    s = s
      .replace(/[\u0000-\u001F\u007F-\u009F]/g, ' ')               // 控制字元
      .replace(/[​‌‎‏‪-‮⁠-⁤⁦-⁩﻿]/g, '') // 不可見/方向控制（保留 ZWJ 給 emoji）
      .replace(/[<>{}\[\]\\`"]/g, '')                               // 範本與 HTML 特殊符號
      .replace(/\s+/g, ' ')
      .trim();
    var g = splitGraphemes(s);
    if (g.length > MAX_NAME_LENGTH) s = g.slice(0, MAX_NAME_LENGTH).join('').trim();
    if (!s) s = DATA[normalizeLang(lang)].defaultName;
    return s;
  }

  // 給 UI 用：輸出到 innerHTML 前的轉義（UI 原則上用 textContent）
  function escapeHtml(str) {
    return String(str == null ? '' : str)
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;')
      .replace(/'/g, '&#39;');
  }

  // ---------- 選項 ----------
  function listOptions() {
    function build(group, getLabel) {
      return DATA.ORDER[group].map(function (id) {
        return { id: id, label: { 'zh-TW': getLabel(DATA['zh-TW'], id), en: getLabel(DATA.en, id) } };
      });
    }
    return {
      types: build('types', function (L, id) { return L.types[id].label; }),
      places: build('places', function (L, id) { return L.places[id].label; }),
      morals: build('morals', function (L, id) { return L.morals[id].label; }),
      lengths: build('lengths', function (L, id) { return L.lengths[id].label; }).map(function (o) {
        o.paragraphs = DATA.STRUCTURE[o.id].length;
        return o;
      }),
      langs: [
        { id: 'zh-TW', label: { 'zh-TW': '繁體中文', en: 'Traditional Chinese' } },
        { id: 'en', label: { 'zh-TW': '英文', en: 'English' } }
      ]
    };
  }

  // 驗證參數：不認得的值改用預設，並記錄在 adjusted
  function normalizeOptions(input) {
    input = input && typeof input === 'object' ? input : {};
    var adjusted = [];
    function pick(field, group) {
      var v = input[field];
      var ids = DATA.ORDER[group];
      if (typeof v === 'string' && ids.indexOf(v) !== -1) return v;
      if (v !== undefined) adjusted.push(field);
      return ids[0];
    }
    var lang = normalizeLang(input.lang);
    if (input.lang !== undefined && lang !== input.lang) adjusted.push('lang');
    return {
      lang: lang,
      name: cleanName(input.name, lang),
      type: pick('type', 'types'),
      place: pick('place', 'places'),
      moral: pick('moral', 'morals'),
      length: pick('length', 'lengths'),
      seed: normalizeSeed(input.seed),
      adjusted: adjusted
    };
  }

  // ---------- 範本填空 ----------
  function capitalize(s) {
    return s ? s.charAt(0).toUpperCase() + s.slice(1) : s;
  }

  // 單次掃描替換：替換後的值（例如名字）不會再被當成範本解析。
  function fill(tpl, vars) {
    return tpl.replace(/\{([A-Za-z][A-Za-z0-9]*)\}/g, function (m, key) {
      if (hasOwn.call(vars, key)) return vars[key];
      var lower = key.charAt(0).toLowerCase() + key.slice(1);
      if (lower !== key && hasOwn.call(vars, lower)) return capitalize(vars[lower]);
      throw new Error('Missing story token: ' + key);
    });
  }

  function pick(rng, arr) {
    return arr[Math.floor(rng() * arr.length)];
  }

  function shuffled(rng, arr) {
    var a = arr.slice();
    for (var i = a.length - 1; i > 0; i--) {
      var j = Math.floor(rng() * (i + 1));
      var t = a[i]; a[i] = a[j]; a[j] = t;
    }
    return a;
  }

  function tidy(text, lang) {
    var s = text.replace(/[ \t]+/g, ' ').trim();
    if (lang === 'en') s = s.replace(/ +([,.!?;:])/g, '$1');
    return s;
  }

  // 把段落切成句子（比對重複用）：中文以 。！？、英文以 . ! ? 為界；
  // 去掉首尾空白與引號；忽略極短碎片；英文的 Mr. / Mrs. / Ms. / Dr. 不當句尾。
  var EDGE_QUOTES = /^[\s"'“”‘’「」『』]+|[\s"'“”‘’「」『』]+$/g;
  function sentenceKeys(text, lang) {
    var raw = String(text || '');
    var parts = lang === 'en'
      ? raw.replace(/\b(Mr|Mrs|Ms|Dr)\./g, '$1\u0000').split(/(?<=[.!?]["'”’]?)\s+/)
      : raw.split(/(?<=[。！？])/);
    var out = [];
    parts.forEach(function (p) {
      var s = p.replace(/\u0000/g, '.').replace(EDGE_QUOTES, '');
      var core = s.replace(/[\s.,!?;:…。，！？、；：—\-"'“”‘’「」『』]/g, '');
      if (core.length > 1) out.push(s);
    });
    return out;
  }

  // ---------- 主函式 ----------
  function generateStory(input) {
    var o = normalizeOptions(input);
    var L = DATA[o.lang];
    var type = L.types[o.type];
    var place = L.places[o.place];
    var moral = L.morals[o.moral];
    var rng = mulberry32(o.seed);

    var vars = { name: o.name };

    // 地點：所有字串欄位都可當作 token
    Object.keys(place).forEach(function (k) {
      if (typeof place[k] === 'string' && k !== 'label') vars[k] = place[k];
    });
    // 主角類型
    // 與原本 pick(rng, type.kinds) 消耗同樣的亂數 → 舊 seed 仍選到同一種
    var kindIndex = Math.floor(rng() * type.kinds.length);
    var kindId = type.kindIds[kindIndex];
    vars.kind = type.kinds[kindIndex];
    vars.goes = type.goes;
    vars.go = type.go;
    vars.hands = type.hands;
    vars.sleepPose = type.sleepPose;
    vars.intro = fill(pick(rng, type.intro), { name: o.name, kind: vars.kind });

    var friend = pick(rng, place.friends);
    vars.friend = friend[0];
    vars.friendIntro = friend[1];
    var food = pick(rng, place.food);
    vars.food = food[0];
    vars.foodShort = food[1];
    var treasure = pick(rng, place.treasure);
    vars.treasure = treasure[0];
    vars.treasureShort = treasure[1];

    var sights = shuffled(rng, place.sights);
    vars.sight = sights[0];
    vars.sight2 = sights[1];
    vars.sight3 = sights[2];
    var sounds = shuffled(rng, place.sounds);
    vars.sound = sounds[0];
    vars.sound2 = sounds[1];
    vars.soundPlot = sounds[2];

    var plotIndex = Math.floor(rng() * moral.plots.length);
    var plot = moral.plots[plotIndex];
    var slots = DATA.STRUCTURE[o.length];

    // 每個段落位置照舊只消耗一次亂數（kind 與其他抽選的時機都不變）。
    // 若抽到的範本會產生本篇已出現過的句子或段落，就依序改用同池的下一個範本
    // （不再消耗亂數 → 可重現；沒有衝突的故事與原本完全相同）。
    var usedSentences = {};
    var usedParagraphs = {};
    function choose(pool) {
      var start = Math.floor(rng() * pool.length);
      var first = null;
      for (var k = 0; k < pool.length; k++) {
        var text = tidy(fill(pool[(start + k) % pool.length], vars), o.lang);
        if (first === null) first = text;
        if (!hasOwn.call(usedParagraphs, text) && !sentenceKeys(text, o.lang).some(function (s) { return hasOwn.call(usedSentences, s); })) return text;
      }
      return first;
    }
    var paragraphs = slots.map(function (slot) {
      var text;
      if (slot === 'glow') text = choose(moral.glow);
      else if (hasOwn.call(plot, slot)) text = Array.isArray(plot[slot]) ? choose(plot[slot]) : tidy(fill(plot[slot], vars), o.lang);
      else text = choose(L.frames[slot]);
      usedParagraphs[text] = true;
      sentenceKeys(text, o.lang).forEach(function (s) { usedSentences[s] = true; });
      return text;
    });

    var title = tidy(fill(pick(rng, moral.titles), vars), o.lang);

    return {
      title: title,
      paragraphs: paragraphs,
      seed: o.seed,
      meta: {
        lang: o.lang,
        name: o.name,
        type: o.type,
        kindId: kindId,
        kind: vars.kind,
        place: o.place,
        moral: o.moral,
        length: o.length,
        plot: plotIndex,
        paragraphCount: paragraphs.length,
        labels: {
          type: type.label,
          kind: vars.kind,
          place: place.label,
          moral: moral.label,
          length: L.lengths[o.length].label
        },
        adjusted: o.adjusted
      }
    };
  }

  return {
    MAX_NAME_LENGTH: MAX_NAME_LENGTH,
    mulberry32: mulberry32,
    randomSeed: randomSeed,
    normalizeSeed: normalizeSeed,
    normalizeLang: normalizeLang,
    normalizeOptions: normalizeOptions,
    cleanName: cleanName,
    escapeHtml: escapeHtml,
    listOptions: listOptions,
    generateStory: generateStory,
    sentenceKeys: sentenceKeys,
    paragraphCounts: { short: DATA.STRUCTURE.short.length, medium: DATA.STRUCTURE.medium.length, long: DATA.STRUCTURE.long.length }
  };
});
