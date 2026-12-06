/*
 * UI 綁定 — UI bindings (classic script).
 * 依賴全域：BSMStory、BSMStoryData、BSMI18n、BSMStorage、BSMSpeech、BSMAI；BSMAmbient（背景聲音，選用）、
 * BSMSleepMode（睡前模式狀態機，選用）。
 *
 * 安全：故事、名字、收藏、AI 回傳等內容一律用 textContent / createElement 放進 DOM，
 * 本檔不使用任何會解析 HTML 字串的 DOM API。圖片路徑只用 listOptions() 內的 id 組成。
 *
 * Node（測試）環境下只匯出純函式 helpers，不會碰 DOM。
 */
(function (root, factory) {
  var api = factory();
  if (typeof module === 'object' && module.exports) {
    module.exports = api;
  } else {
    root.BSMApp = api;
    if (typeof document !== 'undefined') {
      if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', api.start);
      else api.start();
    }
  }
})(typeof self !== 'undefined' ? self : this, function () {
  'use strict';

  // ---------------------------------------------------------------
  // 純函式（可在 node:test 測試）
  // ---------------------------------------------------------------

  // 從網址 hash / query 讀出可重現的故事參數。
  // 格式：#seed=123&type=robot&place=space&moral=sharing&length=long&lang=en（也接受 ?seed=）
  // 只接受 options 中存在的 id；名字不放網址（個資）。
  function parseShareParams(hash, search, options) {
    var src = '';
    var h = String(hash || '').replace(/^#/, '');
    if (/(^|&)seed=/.test(h)) src = h;
    else {
      var q = String(search || '').replace(/^\?/, '');
      if (/(^|&)seed=/.test(q)) src = q;
    }
    if (!src) return null;
    var map = {};
    src.split('&').forEach(function (kv) {
      var i = kv.indexOf('=');
      if (i <= 0) return;
      var k = kv.slice(0, i);
      var v;
      try { v = decodeURIComponent(kv.slice(i + 1).replace(/\+/g, ' ')); } catch (e) { v = ''; }
      map[k] = v;
    });
    if (!/^\d{1,10}$/.test(map.seed || '')) return null;
    var seed = Number(map.seed);
    if (seed > 4294967295) return null;
    var out = { seed: seed };
    function ok(group, v) {
      return !!(options && options[group] && options[group].some(function (o) { return o.id === v; }));
    }
    if (ok('types', map.type)) out.type = map.type;
    if (ok('places', map.place)) out.place = map.place;
    if (ok('morals', map.moral)) out.moral = map.moral;
    if (ok('lengths', map.length)) out.length = map.length;
    if (map.lang === 'zh-TW' || map.lang === 'en') out.lang = map.lang;
    return out;
  }

  function buildShareHash(p) {
    var parts = ['seed=' + (Number(p.seed) >>> 0)];
    ['type', 'place', 'moral', 'length', 'lang'].forEach(function (k) {
      if (p[k]) parts.push(k + '=' + encodeURIComponent(p[k]));
    });
    return '#' + parts.join('&');
  }

  // 朗讀佇列（句子索引）→ 段落索引。items[0] 是標題。
  // splitFn 必須和 speaker 用的分句一致；總數不合時回傳 null（不做高亮）。
  function sentenceToItemMap(items, splitFn, totalExpected) {
    var map = [];
    items.forEach(function (text, idx) {
      var n = splitFn(text).length;
      for (var i = 0; i < n; i++) map.push(idx);
    });
    if (typeof totalExpected === 'number' && map.length !== totalExpected) return null;
    return map;
  }

  // 主角插圖路徑。只用白名單 id 組路徑（不直接拼使用者輸入）：
  // - type 不在白名單 → 退回 child（與 validId 預設一致）
  // - animal + 合法 kindId → assets/hero-animal-<kindId>.svg；否則用通用的 assets/hero-animal.svg
  var HERO_TYPES = ['child', 'animal', 'robot', 'cloud', 'star'];
  var ANIMAL_KIND_IDS = ['bunny', 'hedgehog', 'fox', 'bear', 'raccoon'];
  function heroArtPath(typeId, kindId) {
    var type = HERO_TYPES.indexOf(typeId) !== -1 ? typeId : HERO_TYPES[0];
    if (type === 'animal' && ANIMAL_KIND_IDS.indexOf(kindId) !== -1) {
      return 'assets/hero-animal-' + kindId + '.svg';
    }
    return 'assets/hero-' + type + '.svg';
  }

  // 收尾要變淡的段落數
  function sleepyCount(n) {
    if (n >= 8) return 2;
    if (n >= 3) return 1;
    return 0;
  }

  // ---------------------------------------------------------------
  // 瀏覽器 UI
  // ---------------------------------------------------------------
  function start() {
    try {
      run();
    } catch (err) {
      showFatal();
      if (typeof console !== 'undefined' && console.error) console.error(err);
    }
  }

  function showFatal() {
    try {
      var el = document.getElementById('status');
      var msg = (typeof BSMI18n !== 'undefined' && BSMI18n.t) ? BSMI18n.t('app.loadError')
        : '頁面有部分檔案沒有載入成功，請重新整理再試一次。 / Some files of this page did not load. Please reload and try again.';
      if (el) el.textContent = msg;
      var gen = document.getElementById('btn-generate');
      if (gen) gen.disabled = true;
    } catch (e) { /* nothing more we can do */ }
  }

  function run() {
    var g = typeof window !== 'undefined' ? window : self;
    var Story = g.BSMStory, I18n = g.BSMI18n, Storage = g.BSMStorage, Speech = g.BSMSpeech, AI = g.BSMAI;
    if (!Story || !g.BSMStoryData || !I18n || !Storage || !Speech || !AI) { showFatal(); return; }

    function $(id) { return document.getElementById(id); }
    var el = {
      uiLang: $('ui-lang'), storyLang: $('story-lang'),
      form: $('story-form'), name: $('hero-name'), nameHint: $('hero-name-hint'),
      type: $('hero-type'), place: $('place'), moral: $('moral'), length: $('length'),
      generate: $('btn-generate'), again: $('btn-again'), favorite: $('btn-favorite'),
      play: $('btn-play'), pause: $('btn-pause'), resume: $('btn-resume'), stop: $('btn-stop'),
      panel: $('story-panel'), title: $('story-title'), body: $('story-body'), seed: $('story-seed'),
      artPlace: $('story-art-place'), artHero: $('story-art-hero'),
      rate: $('speech-rate'), rateValue: $('speech-rate-value'), rateLabel: $('speech-rate-label'),
      pitch: $('speech-pitch'), pitchValue: $('speech-pitch-value'), pitchLabel: $('speech-pitch-label'),
      pause: $('speech-pause'), pauseValue: $('speech-pause-value'), pauseLabel: $('speech-pause-label'),
      voicePanel: $('voice-panel'), voiceSelect: $('voice-select'), voiceSelectLabel: $('voice-select-label'),
      voiceNone: $('voice-none'), voiceTest: $('btn-voice-test'),
      ambientKind: $('ambient-kind'), ambientVolume: $('ambient-volume'), ambientVolumeValue: $('ambient-volume-value'),
      ambientVolumeLabel: $('ambient-volume-label'), ambientTail: $('ambient-tail'), ambientBtn: $('btn-ambient'),
      ambientUnsupported: $('ambient-unsupported'),
      sleepBtn: $('btn-sleep-mode'), sleepLockHint: $('sleep-lock-hint'),
      sleepOverlay: $('sleep-overlay'), sleepWake: $('btn-sleep-wake'),
      unsupported: $('speech-unsupported'),
      favEmpty: $('fav-empty'), favList: $('fav-list'), clearFavs: $('btn-clear-favs'),
      aiEnable: $('ai-enable'), aiKey: $('ai-key'), aiModel: $('ai-model'),
      aiWrite: $('btn-ai-write'), clearKey: $('btn-clear-key'),
      status: $('status')
    };

    var OPTIONS = Story.listOptions();
    var store = Storage.createStore();
    var settings = store.getSettings();
    var ambientSettings = store.getAmbientSettings();
    var sleepSettings = store.getSleepSettings();

    var state = {
      story: null,      // 目前顯示的故事 {title, paragraphs, seed, lang, params, source}
      readMap: null,    // 朗讀句子 → 段落
      aiBusy: false,
      speechState: 'idle',
      storyReading: false, // 正在念的是故事（不是試聽）
      voices: [],          // 裝置上的全部語音（由 voiceLoader 更新）
      voicesSettled: false // 已載入或輪詢逾時
    };

    // ---------- 小工具 ----------
    function t(key, vars) { return I18n.t(key, vars); }
    function setText(id, key, vars) { var n = $(id); if (n) n.textContent = t(key, vars); }
    function setStatus(msg) { if (el.status) el.status.textContent = msg || ''; }
    function validId(group, v) {
      var list = OPTIONS[group];
      for (var i = 0; i < list.length; i++) if (list[i].id === v) return v;
      return list[0].id;
    }
    // 動物種類在介面語言中的名稱（例如「小熊」/ "bear cub"）；不認得時回傳空字串
    function kindLabelOf(type, kindId, lang) {
      if (type !== 'animal' || ANIMAL_KIND_IDS.indexOf(kindId) === -1) return '';
      var L = g.BSMStoryData[lang] || g.BSMStoryData['zh-TW'];
      var tp = L.types.animal;
      var i = tp.kindIds.indexOf(kindId);
      return i === -1 ? '' : tp.kinds[i];
    }
    // 舊收藏沒有 kindId：本機產生的故事可用同一 seed 重算（種類只取決於 seed 與類型）
    function kindIdForFavorite(fav) {
      var p = fav.params || {};
      if (ANIMAL_KIND_IDS.indexOf(p.kindId) !== -1) return p.kindId;
      if (p.type !== 'animal' || fav.source === 'ai') return '';
      try {
        return Story.generateStory({ type: 'animal', place: p.place, moral: p.moral, length: p.length, lang: fav.lang, seed: fav.seed }).meta.kindId;
      } catch (e) { return ''; }
    }
    function labelOf(group, id, lang) {
      var list = OPTIONS[group];
      for (var i = 0; i < list.length; i++) if (list[i].id === id) return list[i].label[lang] || list[i].label['zh-TW'];
      return '';
    }
    function uiLang() { return I18n.getLang(); }
    function effectiveStoryLang() {
      var v = el.storyLang.value;
      return v === 'en' || v === 'zh-TW' ? v : uiLang();
    }

    // 重填 select（保留目前選擇）
    function fillSelect(select, items, lang) {
      var keep = select.value;
      while (select.firstChild) select.removeChild(select.firstChild);
      items.forEach(function (it) {
        var o = document.createElement('option');
        o.value = it.id;
        o.textContent = it.label[lang] || it.label['zh-TW'];
        select.appendChild(o);
      });
      select.value = validId(groupOf(select), keep);
    }
    function groupOf(select) {
      return select === el.type ? 'types' : select === el.place ? 'places' : select === el.moral ? 'morals' : 'lengths';
    }
    function fillOptions() {
      var L = uiLang();
      fillSelect(el.type, OPTIONS.types, L);
      fillSelect(el.place, OPTIONS.places, L);
      fillSelect(el.moral, OPTIONS.morals, L);
      fillSelect(el.length, OPTIONS.lengths, L);
      // 故事語言：跟隨介面 / 繁中 / 英文
      var keep = el.storyLang.value;
      while (el.storyLang.firstChild) el.storyLang.removeChild(el.storyLang.firstChild);
      [['', 'lang.followUi'], ['zh-TW', 'lang.zh'], ['en', 'lang.en']].forEach(function (p) {
        var o = document.createElement('option');
        o.value = p[0];
        o.textContent = t(p[1]);
        el.storyLang.appendChild(o);
      });
      el.storyLang.value = keep === 'zh-TW' || keep === 'en' ? keep : '';
    }

    // 靜態介面字
    function applyStaticText() {
      document.documentElement.lang = I18n.htmlLang();
      document.title = t('app.title');
      setText('skip-link', 'skip');
      setText('app-title', 'app.title');
      setText('app-tagline', 'app.tagline');
      setText('ui-lang-label', 'lang.ui');
      setText('form-heading', 'form.heading');
      setText('hero-name-label', 'form.name');
      el.name.setAttribute('placeholder', t('form.namePlaceholder'));
      updateNameHint();
      setText('hero-type-label', 'form.type');
      setText('place-label', 'form.place');
      setText('moral-label', 'form.moral');
      setText('length-label', 'form.length');
      setText('story-lang-label', 'lang.story');
      setText('btn-generate', 'btn.generate');
      setText('btn-again', 'btn.again');
      setText('btn-favorite', 'btn.favorite');
      setText('btn-play', 'btn.play');
      setText('btn-pause', 'btn.pause');
      setText('btn-resume', 'btn.resume');
      setText('btn-stop', 'btn.stop');
      // 滑桿 label 內含 <output>，保留該節點
      setLabelWithOutput(el.rateLabel, t('speech.rate'), el.rateValue);
      setLabelWithOutput(el.pitchLabel, t('speech.pitch'), el.pitchValue);
      setLabelWithOutput(el.pauseLabel, t('speech.pause'), el.pauseValue);
      setPauseDisplay(el.pause.value);
      setText('speech-unsupported', 'speech.unsupported');
      setText('voice-summary', 'voice.summary');
      setText('voice-hint', 'voice.hint');
      setText('voice-none', 'voice.none');
      setText('btn-voice-test', 'voice.test');
      setText('speech-pause-hint', 'voice.pauseHint');
      setText('ambient-summary', 'ambient.summary');
      setText('ambient-kind-label', 'ambient.kindLabel');
      setLabelWithOutput(el.ambientVolumeLabel, t('ambient.volume'), el.ambientVolumeValue);
      setText('ambient-tail-label', 'ambient.tailLabel');
      setText('ambient-tail-hint', 'ambient.tailHint');
      setText('ambient-hint', 'ambient.hint');
      setText('ambient-unsupported', 'ambient.unsupported');
      setText('sleep-hint', 'sleep.hint');
      setText('sleep-lock-hint', 'sleep.lockHint');
      setText('btn-sleep-wake', 'sleep.wake');
      updateSleepUi();
      fillAmbientSelects();
      updateAmbientUi();
      setText('fav-heading', 'fav.title');
      setText('fav-empty', 'fav.empty');
      setText('btn-clear-favs', 'btn.clearAll');
      setText('ai-summary', 'ai.summary');
      setText('ai-risk', 'ai.risk');
      setText('ai-enable-label', 'ai.enable');
      setText('ai-key-label', 'ai.key');
      setText('ai-model-label', 'ai.model');
      setText('btn-ai-write', 'btn.aiWrite');
      setText('btn-clear-key', 'btn.clearKey');
      setText('footer-license', 'footer.license');
      setText('footer-original', 'footer.original');
    }

    function setLabelWithOutput(label, text, output) {
      if (!label) return;
      while (label.firstChild) label.removeChild(label.firstChild);
      label.appendChild(document.createTextNode(text + ' '));
      if (output) label.appendChild(output);
    }

    function updateNameHint() {
      var def = effectiveStoryLang() === 'en' ? 'Mia' : '小明';
      el.nameHint.textContent = t('form.nameHint', { default: def });
    }

    // ---------- 表單參數 ----------
    function readForm() {
      return {
        name: el.name.value,
        type: validId('types', el.type.value),
        place: validId('places', el.place.value),
        moral: validId('morals', el.moral.value),
        length: validId('lengths', el.length.value),
        lang: effectiveStoryLang()
      };
    }

    function restoreParams(p) {
      if (!p) return;
      if (typeof p.name === 'string') el.name.value = p.name;
      if (p.type) el.type.value = validId('types', p.type);
      if (p.place) el.place.value = validId('places', p.place);
      if (p.moral) el.moral.value = validId('morals', p.moral);
      if (p.length) el.length.value = validId('lengths', p.length);
    }

    function saveLastParams(p) {
      settings = store.saveSettings({
        lastParams: { name: p.name, type: p.type, place: p.place, moral: p.moral, length: p.length }
      });
    }

    // ---------- 故事顯示 ----------
    function renderPlaceholder() {
      el.title.textContent = t('story.placeholderTitle');
      while (el.body.firstChild) el.body.removeChild(el.body.firstChild);
      var p = document.createElement('p');
      p.className = 'story-placeholder';
      p.textContent = t('story.placeholderBody');
      el.body.appendChild(p);
      el.seed.textContent = '';
      setArt(readForm());
    }

    function setArt(params) {
      var place = validId('places', params && params.place);
      var type = validId('types', params && params.type);
      el.artPlace.setAttribute('src', 'assets/place-' + place + '.svg');
      var kindId = params && params.kindId;
      el.artHero.setAttribute('src', heroArtPath(type, kindId));
      var L = uiLang();
      el.artPlace.setAttribute('alt', t('story.artPlace', { place: labelOf('places', place, L) }));
      var name = params && params.displayName ? params.displayName : '';
      var typeLabel = kindLabelOf(type, kindId, L) || labelOf('types', type, L);
      el.artHero.setAttribute('alt', name ? t('story.artHero', { name: name, type: typeLabel }) : typeLabel);
    }

    function renderSeedLine() {
      var s = state.story;
      if (!s) { el.seed.textContent = ''; return; }
      if (s.source === 'ai') el.seed.textContent = t('story.aiSource');
      else el.seed.textContent = t('story.seed', { seed: s.seed });
    }

    // story: {title, paragraphs, seed, lang, params, source}
    function showStory(story) {
      stopSpeech();
      state.story = story;
      state.readMap = null;
      el.title.textContent = story.title || t('fav.untitled');
      el.title.setAttribute('lang', I18n.htmlLang(story.lang));
      el.body.setAttribute('lang', I18n.htmlLang(story.lang));
      while (el.body.firstChild) el.body.removeChild(el.body.firstChild);
      var n = story.paragraphs.length;
      var sleepy = sleepyCount(n);
      story.paragraphs.forEach(function (text, i) {
        var p = document.createElement('p');
        p.textContent = text;
        if (i >= n - sleepy) p.className = 'is-sleepy';
        el.body.appendChild(p);
      });
      renderSeedLine();
      setArt(story.params);
      el.again.disabled = false;
      el.favorite.disabled = false;
      updateSpeechButtons();
    }

    function generate(seed, quiet) {
      var p = readForm();
      var story = Story.generateStory({
        name: p.name, type: p.type, place: p.place, moral: p.moral, length: p.length,
        lang: p.lang, seed: seed == null ? Story.randomSeed() : seed
      });
      var params = { name: p.name, type: story.meta.type, kindId: story.meta.kindId, place: story.meta.place, moral: story.meta.moral, length: story.meta.length, displayName: story.meta.name };
      showStory({
        title: story.title, paragraphs: story.paragraphs, seed: story.seed,
        lang: story.meta.lang, params: params, source: 'local'
      });
      saveLastParams(p);
      updateHash({ seed: story.seed, type: params.type, place: params.place, moral: params.moral, length: params.length, lang: story.meta.lang });
      if (quiet) return;
      setStatus(t('status.generated'));
      try { el.panel.focus(); } catch (e) { /* ignore */ }
    }

    function updateHash(p) {
      try {
        if (g.history && typeof g.history.replaceState === 'function') {
          // hash 優先於 ?seed=，所以 query 保持原樣即可
          g.history.replaceState(null, '', g.location.pathname + g.location.search + buildShareHash(p));
        }
      } catch (e) { /* file:// 等環境可能不允許，忽略 */ }
    }

    // ---------- 朗讀 ----------
    var speaker = Speech.createSpeaker({
      onStateChange: onSpeechState,
      onProgress: onSpeechProgress,
      onError: function () { setStatus(t('speech.error')); }
    });

    // ---------- 背景聲音 ----------
    // AudioContext 只在使用者點擊（btn-ambient、btn-play）時由 startAmbientFromGesture() 建立／恢復。
    var AmbientMod = g.BSMAmbient;
    var ambient = AmbientMod ? AmbientMod.createAmbient({ volume: ambientSettings.ambientVolume }) : null;
    var ambientOk = !!(ambient && ambient.isSupported());
    var AMBIENT_END_FADE = 4;      // 故事念完、不延長時：4 秒內淡出
    var ambientAutoFade = false;   // 目前的淡出是自動的（故事結束／延長期滿），結束時要回報
    var ambientUserAction = false; // 使用者自己按停止／改成關閉
    var ambientPrev = null;

    // 兩句狀態接在一起：前一句沒有句尾標點時補上（中文「。」，英文「. 」）
    function joinStatus(a, b) {
      if (/[。！？.!?]$/.test(a)) return a + (uiLang() === 'en' ? ' ' : '') + b;
      return a + (uiLang() === 'en' ? '. ' : '。') + b;
    }
    function ambientKindLabel(kind) { return t('ambient.kind.' + kind); }

    function fillPlainSelect(select, pairs, value) {
      while (select.firstChild) select.removeChild(select.firstChild);
      pairs.forEach(function (p) {
        var o = document.createElement('option');
        o.value = p[0];
        o.textContent = p[1];
        select.appendChild(o);
      });
      select.value = value;
    }
    function fillAmbientSelects() {
      fillPlainSelect(el.ambientKind, Storage.AMBIENT_KINDS.map(function (k) { return [k, ambientKindLabel(k)]; }),
        ambientSettings.ambientKind);
      fillPlainSelect(el.ambientTail, Storage.AMBIENT_TAILS.map(function (n) {
        return [String(n), n ? t('ambient.tail.minutes', { n: n }) : t('ambient.tail.none')];
      }), String(ambientSettings.ambientTail));
    }
    function setAmbientVolumeDisplay(v) {
      if (el.ambientVolumeValue) el.ambientVolumeValue.textContent = Math.round(Number(v) * 100) + '%';
    }
    function updateAmbientUi() {
      var playing = !!(ambientOk && ambient.getState().playing);
      el.ambientBtn.textContent = playing ? t('ambient.stop') : t('ambient.play');
      el.ambientBtn.setAttribute('aria-pressed', playing ? 'true' : 'false');
      // 不支援 Web Audio：停用控制項並顯示說明
      el.ambientBtn.disabled = !ambientOk;
      el.ambientKind.disabled = !ambientOk;
      el.ambientVolume.disabled = !ambientOk;
      el.ambientTail.disabled = !ambientOk;
      el.ambientUnsupported.hidden = ambientOk;
    }
    function onAmbientChange(s) {
      var prev = ambientPrev;
      ambientPrev = s;
      // 延長播放期滿 → 開始自動淡出
      if (prev && prev.tail && !s.tail && !s.playing && s.fading && !ambientUserAction) ambientAutoFade = true;
      if (prev && prev.fading && !s.fading && !s.playing && ambientAutoFade) {
        ambientAutoFade = false;
        // 睡前模式已全暗時，不要蓋掉「晚安，已淡出」
        setStatus(sleepMode() === 'dark' ? joinStatus(t('status.ambientFaded'), t('status.sleepDark')) : t('status.ambientFaded'));
      }
      updateAmbientUi();
    }
    if (ambient) ambient.onChange(onAmbientChange);

    // 只能從 click 處理程式呼叫（iOS 需要使用者手勢才能建立／恢復 AudioContext）
    function startAmbientFromGesture(kind) {
      if (!ambientOk || AmbientMod.KINDS.indexOf(kind) === -1) return false;
      ambient.cancelTail();
      ambientAutoFade = false;
      ambient.unlock().then(function (r) {
        if (r && r.ok) return;
        // 瀏覽器拒絕恢復音訊：停掉（按鈕回到「播放」），請使用者再點一次
        if (ambient.getState().contextState !== 'running') stopAmbientByUser(0);
        setStatus(t('status.ambientFailed'));
      });
      var res = ambient.start(kind);
      if (!res || !res.ok) { setStatus(t('status.ambientFailed')); return false; }
      return true;
    }
    function stopAmbientByUser(fadeSeconds) {
      ambientUserAction = true;
      ambientAutoFade = false;
      try { ambient.stop(fadeSeconds == null ? undefined : { fadeSeconds: fadeSeconds }); } finally { ambientUserAction = false; }
    }
    function onAmbientButton() {
      if (!ambientOk) return;
      if (ambient.getState().playing) {
        stopAmbientByUser();
        setStatus(t('status.ambientOff'));
        return;
      }
      var kind = el.ambientKind.value;
      if (AmbientMod.KINDS.indexOf(kind) === -1) {
        setStatus(t('status.ambientPickFirst'));
        try { el.ambientKind.focus(); } catch (e) { /* ignore */ }
        return;
      }
      if (startAmbientFromGesture(kind)) setStatus(t('status.ambientOn', { kind: ambientKindLabel(kind) }));
    }
    // 按「開始朗讀」時（同一個點擊手勢）：已選聲音種類就一起播放；延長播放中則取消延長
    function ambientWithStory() {
      if (!ambientOk) return;
      ambient.cancelTail();
      var kind = el.ambientKind.value;
      if (AmbientMod.KINDS.indexOf(kind) !== -1 && !ambient.getState().playing) startAmbientFromGesture(kind);
      else ambient.resume(); // 只恢復既有 context（suspended／interrupted），不會建立新的
    }
    // 故事念完：延長 N 分鐘後淡出，或幾秒內淡出（避免整夜忘了關）
    function ambientAfterStory() {
      if (!ambientOk || !ambient.getState().playing) return;
      var tail = ambientSettings.ambientTail;
      if (tail > 0 && ambient.scheduleTail(tail).ok) {
        setStatus(joinStatus(t('status.ended'), t('status.ambientTail', { n: tail })));
        return;
      }
      ambientAutoFade = true;
      ambient.fadeOutAndStop(AMBIENT_END_FADE);
      setStatus(joinStatus(t('status.ended'), t('status.ambientEnding')));
    }

    // ---------- 睡前模式 ----------
    // 狀態機在 js/sleepmode.js；這裡只把狀態轉成 class、#status、theme-color。
    var SleepMod = g.BSMSleepMode;
    var sleep = SleepMod ? SleepMod.createSleepMode({ onChange: onSleepChange }) : null;
    var SLEEP_CLASSES = ['is-sleep-mode', 'sleep-fading', 'sleep-fade-end'];
    for (var si = 1; SleepMod && si < SleepMod.STEPS; si++) SLEEP_CLASSES.push('sleep-fade-' + si);
    var SLEEP_THEME = '#05060d';
    var themeMeta = document.querySelector('meta[name="theme-color"]');
    var themeOriginal = themeMeta ? themeMeta.getAttribute('content') : null;

    function sleepMode() { return sleep ? sleep.getState().mode : 'off'; }

    function updateSleepUi() {
      if (!el.sleepBtn) return;
      var on = sleepMode() !== 'off';
      el.sleepBtn.textContent = on ? t('sleep.off') : t('sleep.on');
      el.sleepBtn.setAttribute('aria-pressed', on ? 'true' : 'false');
      el.sleepBtn.disabled = !sleep;
      el.sleepLockHint.hidden = !on;
    }

    function applySleepClasses(s) {
      var cls = document.body.classList;
      SLEEP_CLASSES.forEach(function (c) { cls.remove(c); });
      if (s.mode !== 'off') cls.add('is-sleep-mode');
      if (s.mode === 'fading') { cls.add('sleep-fading'); cls.add('sleep-fade-' + s.level); }
      if (s.mode === 'dark') { cls.add('sleep-fading'); cls.add('sleep-fade-end'); }
      el.sleepWake.hidden = !(s.mode === 'fading' || s.mode === 'dark');
      if (themeMeta && themeOriginal !== null) themeMeta.setAttribute('content', s.mode === 'off' ? themeOriginal : SLEEP_THEME);
    }

    function onSleepChange(s, reason) {
      applySleepClasses(s);
      updateSleepUi();
      if (reason === 'dark') {
        setStatus(t('status.sleepDark'));
        try { el.sleepWake.focus({ preventScroll: true }); } catch (e) { /* ignore */ }
      } else if (reason === 'wake') {
        setStatus(t('status.sleepWoke'));
      }
    }

    function toggleSleepMode() {
      if (!sleep) return;
      var on = sleepMode() === 'off';
      if (on) sleep.enable(); else sleep.disable();
      sleepSettings = store.saveSleepSettings({ sleepMode: on });
      setStatus(t(on ? 'status.sleepOn' : 'status.sleepOff'));
    }

    // 故事唸完：睡前模式下開始淡出；有背景聲音延長時，畫面在聲音淡出結束時全暗
    function sleepAfterStory() {
      if (!sleep) return;
      var tail = ambientOk ? ambient.getState().tail : null;
      var res = sleep.onSpeechEnded({
        tailMinutes: tail ? Math.max(0, tail.endsAt - Date.now()) / 60000 : 0,
        tailFadeSeconds: AmbientMod ? AmbientMod.TAIL_FADE : undefined
      });
      if (res.mode === 'fading') setStatus(joinStatus(el.status.textContent, t('status.sleepFading')));
    }

    // 淡出中／全暗時：輕點任意處、按任意鍵都會還原亮度（不會自動出聲）
    function wakeFromSleep(ev) {
      if (!sleep) return;
      var m = sleepMode();
      if (m !== 'fading' && m !== 'dark') return;
      if (ev && typeof ev.preventDefault === 'function') ev.preventDefault();
      sleep.wake();
      var target = !el.play.disabled ? el.play : el.sleepBtn;
      try { target.focus({ preventScroll: true }); } catch (e) { /* ignore */ }
    }

    function clearReading() {
      var nodes = el.body.querySelectorAll('.is-reading');
      for (var i = 0; i < nodes.length; i++) nodes[i].classList.remove('is-reading');
    }

    function onSpeechState(s, reason) {
      state.speechState = s;
      var playing = s === 'playing';
      el.panel.classList.toggle('is-playing', playing || s === 'paused');
      document.body.classList.toggle('is-playing', playing);
      if (s === 'playing') setStatus(t('status.playing'));
      else if (s === 'paused') {
        setStatus(t('status.paused'));
        if (sleep) sleep.onSpeechPause(); // 暫停不開始淡出；釋放 wake lock
      } else {
        clearReading();
        if (reason === 'ended') {
          setStatus(t('status.ended'));
          if (state.storyReading) ambientAfterStory();
          if (state.storyReading) sleepAfterStory();
          else if (sleep) sleep.onSpeechStop();
        } else if (reason === 'error') setStatus(t('speech.error'));
        else if (reason === 'stopped') setStatus(t('status.stopped'));
        if (reason !== 'ended' && sleep) sleep.onSpeechStop(); // 停止／錯誤／重播：取消淡出
        state.storyReading = false;
      }
      updateSpeechButtons();
    }

    function onSpeechProgress(index) {
      clearReading();
      if (!state.readMap) return;
      var item = state.readMap[index];
      if (item == null || item === 0) return; // 0 = 標題
      var p = el.body.children[item - 1];
      if (p) p.classList.add('is-reading');
    }

    function updateSpeechButtons() {
      var ok = speaker.supported;
      var s = state.speechState;
      el.play.disabled = !ok || !state.story || s === 'playing';
      el.pause.disabled = !ok || s !== 'playing';
      el.resume.disabled = !ok || s !== 'paused';
      el.stop.disabled = !ok || s === 'idle';
    }

    function stopSpeech() {
      if (speaker.supported && state.speechState !== 'idle') speaker.stop();
    }

    function playStory() {
      if (!state.story || !speaker.supported) return;
      // 索引 0 = 標題（空字串不會產生句子），之後依序是各段落
      var items = [state.story.title || ''].concat(state.story.paragraphs);
      var res = speaker.play(items, speechOpts(state.story.lang));
      if (!res || !res.ok) return;
      state.storyReading = true;
      state.readMap = sentenceToItemMap(items, Speech.splitSentences, res.chunks);
      // 同一次點擊（使用者手勢）內順便開始背景聲音；睡前模式取消淡出並請求 wake lock
      ambientWithStory();
      if (sleep) sleep.onSpeechStart();
      if (!res.voiceFound) {
        var langName = t(state.story.lang === 'en' ? 'lang.en' : 'lang.zh');
        setStatus(t('status.playing') + ' — ' + t('speech.noVoice', { lang: langName }));
      }
    }

    function setRateDisplay(r) {
      if (el.rateValue) el.rateValue.textContent = Number(r).toFixed(2);
    }
    function setPitchDisplay(p) {
      if (el.pitchValue) el.pitchValue.textContent = Number(p).toFixed(2);
    }
    function setPauseDisplay(sec) {
      if (el.pauseValue) el.pauseValue.textContent = t('speech.pauseValue', { s: Speech.clampPause(sec).toFixed(2) });
    }

    // ---------- 語音選單 ----------
    // 選單依「表單上的故事語言」列出語音；中文、英文各記一個選擇（voiceZh / voiceEn）。
    function voiceKey(lang) { return lang === 'en' ? 'voiceEn' : 'voiceZh'; }
    function currentVoices() {
      if (!state.voices.length && speaker.supported) state.voices = speaker.getVoices().slice();
      return state.voices;
    }
    function voicesFor(lang) {
      return Speech.filterVoices(currentVoices(), Speech.speechLang(lang));
    }
    // 已存選擇 → voice 物件；沒選或找不到 → null（= 自動挑選）
    function savedVoice(lang) {
      var id = settings[voiceKey(lang)];
      return id ? Speech.findVoice(voicesFor(lang), id) : null;
    }
    function voiceOptionText(v) {
      var text = String(v.name || '?') + ' (' + String(v.lang || '') + ')';
      if (v.localService === true) text += ' · ' + t('voice.local');
      else if (v.localService === false) text += ' · ' + t('voice.remote');
      return text;
    }
    function fillVoiceSelect() {
      var lang = effectiveStoryLang();
      var sel = el.voiceSelect;
      var list = voicesFor(lang);
      el.voiceSelectLabel.textContent = t('voice.label', { lang: t(lang === 'en' ? 'lang.en' : 'lang.zh') });
      while (sel.firstChild) sel.removeChild(sel.firstChild);
      var auto = document.createElement('option');
      auto.value = '';
      auto.textContent = t('voice.auto');
      sel.appendChild(auto);
      var seen = {};
      list.forEach(function (v) {
        var id = Speech.voiceId(v);
        if (!id || seen[id]) return;
        seen[id] = true;
        var o = document.createElement('option');
        o.value = id;
        o.textContent = voiceOptionText(v);
        sel.appendChild(o);
      });
      // 還原已存選擇；目前找不到就顯示自動（不清掉設定，語音之後可能才載入）
      var chosen = savedVoice(lang);
      sel.value = chosen ? Speech.voiceId(chosen) : '';
      if (sel.selectedIndex < 0) sel.value = '';
      el.voiceNone.hidden = !speaker.supported || list.length > 0 || !state.voicesSettled;
      sel.disabled = !speaker.supported;
      el.voiceTest.disabled = !speaker.supported;
    }

    function speechOpts(lang) {
      return {
        lang: lang,
        rate: Speech.clampRate(el.rate.value),
        pitch: Storage.clampPitch(el.pitch.value),
        pause: Storage.clampPause(el.pause.value),
        voice: savedVoice(lang)
      };
    }

    // 試聽：用目前選單語言、語音、音高、語速唸一句（由點擊觸發，符合 iOS 手勢要求）
    function testVoice() {
      if (!speaker.supported) return;
      var lang = effectiveStoryLang();
      state.readMap = null;
      speaker.play(I18n.t('voice.sample', null, lang), speechOpts(lang));
      state.storyReading = false;
    }

    // ---------- 收藏 ----------
    function formatDate(ms) {
      try {
        return new Date(ms).toLocaleDateString(I18n.htmlLang(), { year: 'numeric', month: 'short', day: 'numeric' });
      } catch (e) {
        var d = new Date(ms);
        return d.getFullYear() + '-' + (d.getMonth() + 1) + '-' + d.getDate();
      }
    }

    function renderFavorites() {
      var list = store.getFavorites();
      while (el.favList.firstChild) el.favList.removeChild(el.favList.firstChild);
      el.favEmpty.hidden = list.length > 0;
      el.favList.hidden = list.length === 0;
      el.clearFavs.disabled = list.length === 0;
      var L = uiLang();
      list.forEach(function (fav) {
        var title = fav.title || t('fav.untitled');
        var li = document.createElement('li');
        li.className = 'fav-item';

        var info = document.createElement('div');
        info.className = 'fav-item__info';
        var tt = document.createElement('p');
        tt.className = 'fav-item__title';
        tt.textContent = title;
        tt.setAttribute('lang', I18n.htmlLang(fav.lang));
        var meta = document.createElement('p');
        meta.className = 'fav-item__meta';
        var details = [
          t(fav.lang === 'en' ? 'lang.en' : 'lang.zh'),
          labelOf('types', fav.params.type, L),
          labelOf('places', fav.params.place, L),
          labelOf('morals', fav.params.moral, L)
        ].filter(Boolean);
        if (fav.source === 'ai') details.push(t('fav.ai'));
        meta.textContent = t('fav.meta', { date: formatDate(fav.createdAt), details: details.join(' · ') });
        info.appendChild(tt);
        info.appendChild(meta);

        var actions = document.createElement('div');
        actions.className = 'fav-item__actions';
        var open = document.createElement('button');
        open.type = 'button';
        open.className = 'btn btn--secondary btn--small';
        open.textContent = t('btn.open');
        open.setAttribute('aria-label', t('fav.openLabel', { title: title }));
        open.addEventListener('click', function () { openFavorite(fav.id); });
        var del = document.createElement('button');
        del.type = 'button';
        del.className = 'btn btn--danger btn--small';
        del.textContent = t('btn.delete');
        del.setAttribute('aria-label', t('fav.deleteLabel', { title: title }));
        del.addEventListener('click', function () { deleteFavorite(fav.id, title); });
        actions.appendChild(open);
        actions.appendChild(del);

        li.appendChild(info);
        li.appendChild(actions);
        el.favList.appendChild(li);
      });
    }

    function openFavorite(id) {
      var fav = store.getFavorite(id);
      if (!fav) { renderFavorites(); return; }
      var p = fav.params || {};
      showStory({
        title: fav.title, paragraphs: fav.paragraphs, seed: fav.seed, lang: fav.lang, source: fav.source,
        params: { name: p.name, type: p.type, kindId: kindIdForFavorite(fav), place: p.place, moral: p.moral, length: p.length, displayName: Story.cleanName(p.name, fav.lang) }
      });
      setStatus(t('status.opened'));
      try { el.panel.focus(); } catch (e) { /* ignore */ }
    }

    function deleteFavorite(id, title) {
      if (typeof g.confirm === 'function' && !g.confirm(t('fav.confirmDelete', { title: title }))) return;
      store.removeFavorite(id);
      renderFavorites();
      setStatus(t('status.deleted'));
    }

    // ---------- AI ----------
    function updateAIButton() {
      el.aiWrite.disabled = state.aiBusy || !el.aiEnable.checked || !el.aiKey.value.trim();
    }
    function saveAIFromForm() {
      store.saveAISettings({ enabled: el.aiEnable.checked, apiKey: el.aiKey.value, model: el.aiModel.value });
      updateAIButton();
    }

    function aiWrite() {
      if (state.aiBusy) return;
      saveAIFromForm();
      var ai = store.getAISettings();
      // 關閉或沒有金鑰時，UI 不呼叫 requestStory
      if (!ai.enabled || !ai.apiKey) { updateAIButton(); return; }
      var p = readForm();
      state.aiBusy = true;
      updateAIButton();
      el.panel.setAttribute('aria-busy', 'true');
      setStatus(t('ai.loading'));
      var settingsForRequest = { enabled: true, apiKey: ai.apiKey, model: ai.model || AI.DEFAULT_MODEL };
      Promise.resolve()
        .then(function () {
          return AI.requestStory({ settings: settingsForRequest, params: { name: p.name, type: p.type, place: p.place, moral: p.moral, length: p.length, lang: p.lang } });
        })
        .then(function (res) {
          if (res && res.ok && Array.isArray(res.paragraphs) && res.paragraphs.length) {
            showStory({
              title: res.title, paragraphs: res.paragraphs, seed: 0, lang: res.lang || p.lang, source: 'ai',
              params: { name: p.name, type: p.type, place: p.place, moral: p.moral, length: p.length, displayName: Story.cleanName(p.name, p.lang) }
            });
            saveLastParams(p);
            setStatus(t('status.aiDone'));
            try { el.panel.focus(); } catch (e) { /* ignore */ }
          } else {
            var code = res && typeof res.error === 'string' && I18n.has('ai.error.' + res.error) ? res.error : 'bad-response';
            setStatus(t('ai.error.' + code, { status: res && typeof res.status === 'number' ? res.status : '' }));
          }
        }, function () {
          setStatus(t('ai.error.network'));
        })
        .then(function () {
          state.aiBusy = false;
          el.panel.removeAttribute('aria-busy');
          updateAIButton();
        });
    }

    // ---------- 語言 ----------
    function applyUiLang(lang) {
      I18n.setLang(lang);
      el.uiLang.value = I18n.getLang();
      fillOptions();
      applyStaticText();
      fillVoiceSelect();
      renderFavorites();
      if (state.story) {
        renderSeedLine();
        setArt(state.story.params);
      } else {
        renderPlaceholder();
      }
    }

    // ---------- 啟動 ----------
    I18n.setLang(settings.uiLang);
    el.uiLang.value = I18n.getLang();
    el.storyLang.value = settings.storyLang || '';
    fillOptions();
    el.storyLang.value = settings.storyLang || '';
    restoreParams(settings.lastParams);
    applyStaticText();

    el.rate.value = String(settings.rate);
    speaker.setRate(settings.rate);
    setRateDisplay(settings.rate);

    el.pitch.value = String(settings.pitch);
    speaker.setPitch(settings.pitch);
    setPitchDisplay(settings.pitch);
    el.pause.value = String(settings.pause);
    speaker.setPause(settings.pause);
    setPauseDisplay(settings.pause);

    el.unsupported.hidden = speaker.supported;
    fillVoiceSelect();
    if (speaker.supported) {
      // 語音清單可能一開始是空的：監聽 voiceschanged＋輪詢備援（iOS）
      var voiceLoader = Speech.createVoiceLoader({
        synth: g.speechSynthesis,
        onChange: function (voices) { state.voices = voices; fillVoiceSelect(); },
        onSettled: function (voices) { state.voices = voices; state.voicesSettled = true; fillVoiceSelect(); }
      });
      voiceLoader.start();
    } else {
      state.voicesSettled = true;
      fillVoiceSelect();
    }
    updateSpeechButtons();

    // 背景聲音：只還原設定，不出聲
    el.ambientVolume.value = String(ambientSettings.ambientVolume);
    setAmbientVolumeDisplay(ambientSettings.ambientVolume);
    updateAmbientUi();

    // 睡前模式：只還原「偏好開啟」（畫面變暗），不出聲、不請求 wake lock
    if (sleep && sleepSettings.sleepMode) sleep.enable();
    updateSleepUi();

    var aiSettings = store.getAISettings();
    el.aiEnable.checked = aiSettings.enabled === true;
    el.aiKey.value = aiSettings.apiKey || '';
    el.aiModel.value = aiSettings.model || AI.DEFAULT_MODEL;
    updateAIButton();

    renderFavorites();
    el.again.disabled = true;
    el.favorite.disabled = true;

    var shared = parseShareParams(g.location && g.location.hash, g.location && g.location.search, OPTIONS);
    if (shared) {
      if (shared.type) el.type.value = shared.type;
      if (shared.place) el.place.value = shared.place;
      if (shared.moral) el.moral.value = shared.moral;
      if (shared.length) el.length.value = shared.length;
      if (shared.lang && shared.lang !== uiLang()) el.storyLang.value = shared.lang;
      updateNameHint();
      generate(shared.seed, true);
    } else {
      renderPlaceholder();
    }

    // ---------- 事件 ----------
    el.form.addEventListener('submit', function (ev) {
      ev.preventDefault();
      generate();
    });
    el.again.addEventListener('click', function () { generate(); });

    el.favorite.addEventListener('click', function () {
      var s = state.story;
      if (!s) return;
      var p = s.params || {};
      var fav = store.addFavorite(
        { title: s.title, paragraphs: s.paragraphs, seed: s.seed, lang: s.lang, source: s.source, meta: { lang: s.lang } },
        { name: p.name, type: p.type, kindId: p.kindId, place: p.place, moral: p.moral, length: p.length }
      );
      setStatus(t(fav ? 'status.saved' : 'status.saveFailed'));
      renderFavorites();
    });

    el.clearFavs.addEventListener('click', function () {
      if (typeof g.confirm === 'function' && !g.confirm(t('fav.confirmClear'))) return;
      store.clearFavorites();
      renderFavorites();
      setStatus(t('status.cleared'));
    });

    el.play.addEventListener('click', playStory);
    el.pause.addEventListener('click', function () { speaker.pause(); });
    el.resume.addEventListener('click', function () {
      speaker.resume();
      if (ambientOk) ambient.resume();
      if (sleep) sleep.onSpeechStart();
    });
    el.stop.addEventListener('click', function () { speaker.stop(); });

    el.rate.addEventListener('input', function () {
      var r = Speech.clampRate(el.rate.value);
      speaker.setRate(r);
      setRateDisplay(r);
    });
    el.rate.addEventListener('change', function () {
      settings = store.saveSettings({ rate: Speech.clampRate(el.rate.value) });
    });

    el.pitch.addEventListener('input', function () {
      var p = Storage.clampPitch(el.pitch.value);
      speaker.setPitch(p);
      setPitchDisplay(p);
    });
    el.pitch.addEventListener('change', function () {
      settings = store.saveSettings({ pitch: Storage.clampPitch(el.pitch.value) });
    });
    el.pause.addEventListener('input', function () {
      var sec = Storage.clampPause(el.pause.value);
      speaker.setPause(sec);
      setPauseDisplay(sec);
    });
    el.pause.addEventListener('change', function () {
      settings = store.saveSettings({ pause: Storage.clampPause(el.pause.value) });
    });

    el.voiceSelect.addEventListener('change', function () {
      var patch = {};
      patch[voiceKey(effectiveStoryLang())] = el.voiceSelect.value;
      settings = store.saveSettings(patch);
    });
    el.voiceTest.addEventListener('click', testVoice);

    el.ambientBtn.addEventListener('click', onAmbientButton);

    el.sleepBtn.addEventListener('click', toggleSleepMode);
    el.sleepOverlay.addEventListener('click', wakeFromSleep);
    document.addEventListener('keydown', wakeFromSleep, true);
    el.ambientKind.addEventListener('change', function () {
      ambientSettings = store.saveAmbientSettings({ ambientKind: el.ambientKind.value });
      if (!ambientOk || !ambient.getState().playing) return; // 沒在播：只存設定，不自動出聲
      var kind = ambientSettings.ambientKind;
      if (kind === 'off') {
        stopAmbientByUser();
        setStatus(t('status.ambientOff'));
      } else if (ambient.start(kind).ok) { // 正在播 → context 已解鎖，直接切換（交叉淡化）
        setStatus(t('status.ambientOn', { kind: ambientKindLabel(kind) }));
      }
    });
    el.ambientVolume.addEventListener('input', function () {
      var v = ambientOk ? ambient.setVolume(el.ambientVolume.value) : Number(el.ambientVolume.value);
      setAmbientVolumeDisplay(v);
    });
    el.ambientVolume.addEventListener('change', function () {
      ambientSettings = store.saveAmbientSettings({ ambientVolume: el.ambientVolume.value });
    });
    el.ambientTail.addEventListener('change', function () {
      ambientSettings = store.saveAmbientSettings({ ambientTail: el.ambientTail.value });
    });

    el.uiLang.addEventListener('change', function () {
      settings = store.saveSettings({ uiLang: el.uiLang.value });
      applyUiLang(settings.uiLang);
    });
    el.storyLang.addEventListener('change', function () {
      var v = el.storyLang.value;
      settings = store.saveSettings({ storyLang: v === 'zh-TW' || v === 'en' ? v : null });
      updateNameHint();
      fillVoiceSelect();
    });

    [el.type, el.place].forEach(function (s) {
      s.addEventListener('change', function () { if (!state.story) setArt(readForm()); });
    });

    el.aiEnable.addEventListener('change', saveAIFromForm);
    el.aiKey.addEventListener('input', saveAIFromForm);
    el.aiModel.addEventListener('change', saveAIFromForm);
    el.aiWrite.addEventListener('click', aiWrite);
    el.clearKey.addEventListener('click', function () {
      store.clearAIKey();
      el.aiKey.value = '';
      updateAIButton();
      setStatus(t('status.keyCleared'));
    });

    // 離開頁面時停止朗讀（有些瀏覽器換頁後仍會繼續念）
    // 背景聲音也停止並關閉 AudioContext
    // 睡前模式：清掉淡出計時器、釋放 wake lock（回到 dim，狀態機保留，bfcache 返回時仍可用）
    g.addEventListener('pagehide', function () {
      stopSpeech();
      if (ambient) ambient.destroy();
      if (sleep) sleep.onSpeechStop();
    });
  }

  return {
    start: start,
    parseShareParams: parseShareParams,
    buildShareHash: buildShareHash,
    sentenceToItemMap: sentenceToItemMap,
    sleepyCount: sleepyCount,
    heroArtPath: heroArtPath,
    HERO_TYPES: HERO_TYPES.slice(),
    ANIMAL_KIND_IDS: ANIMAL_KIND_IDS.slice()
  };
});
