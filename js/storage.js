/*
 * 收藏與設定（localStorage，key 前綴 bsm.）— Favorites & settings.
 * 可注入 storage（任何具 getItem/setItem/removeItem 的物件）以便測試。
 * 所有讀取都容錯：壞 JSON、格式錯誤、storage 不可用都不會丟例外。
 */
(function (root, factory) {
  if (typeof module === 'object' && module.exports) module.exports = factory();
  else root.BSMStorage = factory();
})(typeof self !== 'undefined' ? self : this, function () {
  'use strict';

  var PREFIX = 'bsm.';
  var KEYS = { favorites: 'favorites', settings: 'settings', ai: 'ai', ambient: 'ambient', sleep: 'sleep' };
  var MAX_FAVORITES = 100;
  var MAX_PARAGRAPHS = 30;
  var MAX_TEXT = 2000;
  var RATE_MIN = 0.7;
  var RATE_MAX = 1.2;
  var PITCH_MIN = 0.5;
  var PITCH_MAX = 1.5;
  var PAUSE_MIN = 0;   // 句間停頓（秒）
  var PAUSE_MAX = 3;
  var MAX_VOICE_ID = 300;

  var DEFAULT_SETTINGS = {
    uiLang: 'zh-TW',
    storyLang: null, // null = 跟隨介面語言
    rate: 1,
    pitch: 0.9,      // 略低，較適合睡前
    pause: 0.5,      // 句間停頓（秒）；段落之間 ×2
    voiceZh: '',     // 中文故事選的語音 id（voiceURI 或 name|lang）；'' = 自動挑選
    voiceEn: '',     // 英文故事選的語音 id
    lastParams: null
  };
  var DEFAULT_AI = { enabled: false, apiKey: '', model: '' };
  // 背景聲音（獨立 key bsm.ambient）。預設關閉：頁面載入時永遠不自動出聲。
  var AMBIENT_KINDS = ['off', 'rain', 'ocean', 'white'];
  var AMBIENT_TAILS = [0, 5, 10, 20];
  var DEFAULT_AMBIENT = { ambientKind: 'off', ambientVolume: 0.35, ambientTail: 0 };

  // 睡前模式（獨立 key bsm.sleep）。只記得「偏好開啟」，載入時不會自動出聲。預設關閉。
  var DEFAULT_SLEEP = { sleepMode: false };

  function createMemoryStorage() {
    var data = {};
    return {
      getItem: function (k) { return Object.prototype.hasOwnProperty.call(data, k) ? data[k] : null; },
      setItem: function (k, v) { data[k] = String(v); },
      removeItem: function (k) { delete data[k]; },
      _dump: function () { return Object.assign({}, data); }
    };
  }

  // 嘗試取得可用的 localStorage；被封鎖（隱私模式、file:// 限制）時退回記憶體。
  function resolveStorage(injected) {
    if (injected) return injected;
    try {
      var ls = typeof localStorage !== 'undefined' ? localStorage : null;
      if (ls) {
        var probe = PREFIX + '__probe__';
        ls.setItem(probe, '1');
        ls.removeItem(probe);
        return ls;
      }
    } catch (e) { /* fall through */ }
    return createMemoryStorage();
  }

  function normLang(v) {
    var s = String(v || '').toLowerCase();
    return s.indexOf('en') === 0 ? 'en' : 'zh-TW';
  }

  function str(v, max) {
    if (typeof v !== 'string') return '';
    // 去除控制字元（保留換行），限制長度
    var s = v.replace(/[\u0000-\u0009\u000B-\u001F\u007F]/g, '');
    return s.length > max ? s.slice(0, max) : s;
  }

  function clampRate(r) {
    var n = Number(r);
    if (!isFinite(n)) return DEFAULT_SETTINGS.rate;
    return Math.min(RATE_MAX, Math.max(RATE_MIN, n));
  }

  function clampNum(v, min, max, def) {
    if (v === null || v === undefined || v === '' || typeof v === 'boolean') return def;
    var n = Number(v);
    if (!isFinite(n)) return def;
    return Math.min(max, Math.max(min, n));
  }
  function clampPitch(p) { return clampNum(p, PITCH_MIN, PITCH_MAX, DEFAULT_SETTINGS.pitch); }
  function clampPause(s) { return clampNum(s, PAUSE_MIN, PAUSE_MAX, DEFAULT_SETTINGS.pause); }

  // 語音 id：字串、去掉所有控制字元（含換行）、trim、長度上限
  function cleanVoiceId(v) {
    if (typeof v !== 'string') return '';
    var s = v.replace(/[\u0000-\u001F\u007F-\u009F]/g, '').trim();
    return s.length > MAX_VOICE_ID ? s.slice(0, MAX_VOICE_ID) : s;
  }

  function cleanAmbient(a) {
    a = a && typeof a === 'object' && !Array.isArray(a) ? a : {};
    var kind = AMBIENT_KINDS.indexOf(a.ambientKind) !== -1 ? a.ambientKind : DEFAULT_AMBIENT.ambientKind;
    var tail = typeof a.ambientTail === 'boolean' || a.ambientTail === null || a.ambientTail === '' ? NaN : Number(a.ambientTail);
    return {
      ambientKind: kind,
      ambientVolume: clampNum(a.ambientVolume, 0, 1, DEFAULT_AMBIENT.ambientVolume),
      ambientTail: AMBIENT_TAILS.indexOf(tail) !== -1 ? tail : DEFAULT_AMBIENT.ambientTail
    };
  }

  // 只有布林 true 才算開啟（字串 "true"、1 等都視為關閉）
  function cleanSleep(a) {
    a = a && typeof a === 'object' && !Array.isArray(a) ? a : {};
    return { sleepMode: a.sleepMode === true };
  }

  function sanitizeParams(p) {
    p = p && typeof p === 'object' ? p : {};
    var out = {
      name: str(p.name, 40),
      type: str(p.type, 20),
      place: str(p.place, 20),
      moral: str(p.moral, 20),
      length: str(p.length, 20)
    };
    // 主角種類 id（例如 bear）；只收短的小寫英文字，顯示前 app.js 另以白名單檢查
    var kindId = str(p.kindId, 20);
    if (/^[a-z]+$/.test(kindId)) out.kindId = kindId;
    return out;
  }

  // 回傳乾淨的收藏物件；不合格回傳 null
  function sanitizeFavorite(f) {
    if (!f || typeof f !== 'object') return null;
    var id = str(f.id, 64);
    var title = str(f.title, 200);
    if (!id || !Array.isArray(f.paragraphs)) return null;
    var paragraphs = f.paragraphs
      .filter(function (p) { return typeof p === 'string' && p.trim(); })
      .slice(0, MAX_PARAGRAPHS)
      .map(function (p) { return str(p, MAX_TEXT); });
    if (!paragraphs.length) return null;
    var createdAt = Number(f.createdAt);
    var seed = Number(f.seed);
    return {
      id: id,
      createdAt: isFinite(createdAt) ? createdAt : 0,
      lang: normLang(f.lang),
      params: sanitizeParams(f.params),
      seed: isFinite(seed) ? (seed >>> 0) : 0,
      title: title,
      paragraphs: paragraphs,
      source: f.source === 'ai' ? 'ai' : 'local'
    };
  }

  function makeId(now) {
    return 'f' + now.toString(36) + Math.floor(Math.random() * 1e9).toString(36);
  }

  function createStore(options) {
    options = options || {};
    var backend = resolveStorage(options.storage);
    var now = typeof options.now === 'function' ? options.now : function () { return Date.now(); };

    function rawGet(key) {
      try { return backend.getItem(PREFIX + key); } catch (e) { return null; }
    }
    function rawSet(key, value) {
      try { backend.setItem(PREFIX + key, value); return true; } catch (e) { return false; }
    }
    function rawRemove(key) {
      try { backend.removeItem(PREFIX + key); return true; } catch (e) { return false; }
    }
    function readJSON(key) {
      var raw = rawGet(key);
      if (raw == null) return undefined;
      try { return JSON.parse(raw); } catch (e) { return undefined; }
    }
    function writeJSON(key, value) {
      try { return rawSet(key, JSON.stringify(value)); } catch (e) { return false; }
    }

    // ----- 收藏 -----
    function getFavorites() {
      var list = readJSON(KEYS.favorites);
      if (!Array.isArray(list)) return [];
      var out = [];
      for (var i = 0; i < list.length; i++) {
        var f = sanitizeFavorite(list[i]);
        if (f) out.push(f);
      }
      return out;
    }

    function getFavorite(id) {
      var list = getFavorites();
      for (var i = 0; i < list.length; i++) if (list[i].id === id) return list[i];
      return null;
    }

    // story: generateStory() 或 AI 的結果；params: 產生時的參數
    function addFavorite(story, params) {
      if (!story || typeof story !== 'object') return null;
      var t = now();
      var meta = story.meta || {};
      var fav = sanitizeFavorite({
        id: makeId(t),
        createdAt: t,
        lang: meta.lang || story.lang,
        params: params || meta,
        seed: story.seed,
        title: story.title,
        paragraphs: story.paragraphs,
        source: story.source
      });
      if (!fav) return null;
      var list = getFavorites();
      list.unshift(fav);
      if (list.length > MAX_FAVORITES) list = list.slice(0, MAX_FAVORITES);
      return writeJSON(KEYS.favorites, list) ? fav : null;
    }

    function removeFavorite(id) {
      var list = getFavorites();
      var next = list.filter(function (f) { return f.id !== id; });
      if (next.length === list.length) return false;
      return writeJSON(KEYS.favorites, next);
    }

    function clearFavorites() {
      return rawRemove(KEYS.favorites);
    }

    // ----- 設定 -----
    function getSettings() {
      var s = readJSON(KEYS.settings);
      s = s && typeof s === 'object' && !Array.isArray(s) ? s : {};
      return {
        uiLang: normLang(s.uiLang || DEFAULT_SETTINGS.uiLang),
        storyLang: s.storyLang == null ? null : normLang(s.storyLang),
        rate: clampRate(s.rate == null ? DEFAULT_SETTINGS.rate : s.rate),
        pitch: clampPitch(s.pitch),
        pause: clampPause(s.pause),
        voiceZh: cleanVoiceId(s.voiceZh),
        voiceEn: cleanVoiceId(s.voiceEn),
        lastParams: s.lastParams && typeof s.lastParams === 'object' ? sanitizeParams(s.lastParams) : null
      };
    }

    function saveSettings(patch) {
      var next = Object.assign(getSettings(), patch && typeof patch === 'object' ? patch : {});
      var clean = {
        uiLang: normLang(next.uiLang),
        storyLang: next.storyLang == null ? null : normLang(next.storyLang),
        rate: clampRate(next.rate),
        pitch: clampPitch(next.pitch),
        pause: clampPause(next.pause),
        voiceZh: cleanVoiceId(next.voiceZh),
        voiceEn: cleanVoiceId(next.voiceEn),
        lastParams: next.lastParams ? sanitizeParams(next.lastParams) : null
      };
      writeJSON(KEYS.settings, clean);
      return clean;
    }

    // ----- AI 設定（金鑰只存在這個瀏覽器）-----
    function getAISettings() {
      var s = readJSON(KEYS.ai);
      s = s && typeof s === 'object' && !Array.isArray(s) ? s : {};
      return {
        enabled: s.enabled === true,
        apiKey: str(s.apiKey, 400).trim(),
        model: str(s.model, 100).trim()
      };
    }

    function saveAISettings(patch) {
      var next = Object.assign(getAISettings(), patch && typeof patch === 'object' ? patch : {});
      var clean = {
        enabled: next.enabled === true,
        apiKey: str(next.apiKey, 400).trim(),
        model: str(next.model, 100).trim()
      };
      writeJSON(KEYS.ai, clean);
      return clean;
    }

    function clearAIKey() {
      return saveAISettings({ apiKey: '' });
    }

    // ----- 背景聲音設定 -----
    function getAmbientSettings() {
      return cleanAmbient(readJSON(KEYS.ambient));
    }

    function saveAmbientSettings(patch) {
      var clean = cleanAmbient(Object.assign(getAmbientSettings(), patch && typeof patch === 'object' ? patch : {}));
      writeJSON(KEYS.ambient, clean);
      return clean;
    }

    // ----- 睡前模式設定 -----
    function getSleepSettings() {
      return cleanSleep(readJSON(KEYS.sleep));
    }

    function saveSleepSettings(patch) {
      var clean = cleanSleep(Object.assign(getSleepSettings(), patch && typeof patch === 'object' ? patch : {}));
      writeJSON(KEYS.sleep, clean);
      return clean;
    }

    return {
      getFavorites: getFavorites,
      getFavorite: getFavorite,
      addFavorite: addFavorite,
      removeFavorite: removeFavorite,
      clearFavorites: clearFavorites,
      getSettings: getSettings,
      saveSettings: saveSettings,
      getAISettings: getAISettings,
      saveAISettings: saveAISettings,
      clearAIKey: clearAIKey,
      getAmbientSettings: getAmbientSettings,
      saveAmbientSettings: saveAmbientSettings,
      getSleepSettings: getSleepSettings,
      saveSleepSettings: saveSleepSettings
    };
  }

  return {
    PREFIX: PREFIX,
    KEYS: KEYS,
    MAX_FAVORITES: MAX_FAVORITES,
    RATE_MIN: RATE_MIN,
    RATE_MAX: RATE_MAX,
    PITCH_MIN: PITCH_MIN,
    PITCH_MAX: PITCH_MAX,
    PAUSE_MIN: PAUSE_MIN,
    PAUSE_MAX: PAUSE_MAX,
    MAX_VOICE_ID: MAX_VOICE_ID,
    DEFAULT_SETTINGS: DEFAULT_SETTINGS,
    DEFAULT_AI: DEFAULT_AI,
    DEFAULT_AMBIENT: DEFAULT_AMBIENT,
    AMBIENT_KINDS: AMBIENT_KINDS,
    AMBIENT_TAILS: AMBIENT_TAILS,
    cleanAmbient: cleanAmbient,
    DEFAULT_SLEEP: DEFAULT_SLEEP,
    cleanSleep: cleanSleep,
    createStore: createStore,
    createMemoryStorage: createMemoryStorage,
    sanitizeFavorite: sanitizeFavorite,
    clampRate: clampRate,
    clampPitch: clampPitch,
    clampPause: clampPause,
    cleanVoiceId: cleanVoiceId
  };
});
