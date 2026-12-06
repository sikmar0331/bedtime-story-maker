/*
 * 選用「AI 寫故事」— Optional AI story writer (xAI, OpenAI-compatible API).
 * - 預設關閉；settings.enabled !== true 時絕不呼叫 fetch。
 * - 不內建任何金鑰；金鑰由使用者自填並只存於本機瀏覽器。
 * - fetch 可注入，測試一律使用 mock。
 * - 回傳文字經清理（去控制字元、HTML 標籤、markdown 符號），UI 仍須以 textContent 輸出。
 */
(function (root, factory) {
  if (typeof module === 'object' && module.exports) module.exports = factory(require('./story.js'));
  else root.BSMAI = factory(root.BSMStory);
})(typeof self !== 'undefined' ? self : this, function (Story) {
  'use strict';

  var ENDPOINT = 'https://api.x.ai/v1/chat/completions';
  var DEFAULT_MODEL = 'grok-3-mini';
  var DEFAULT_TIMEOUT_MS = 45000;
  var DEFAULT_SETTINGS = { enabled: false, apiKey: '', model: DEFAULT_MODEL };
  var PARAGRAPH_TARGET = { short: 5, medium: 8, long: 12 };
  var MAX_PARAGRAPHS = 20;
  var MAX_PARAGRAPH_CHARS = 1000;
  var MAX_TITLE_CHARS = 60;

  function labelFor(group, id, lang) {
    var opts = Story.listOptions()[group];
    for (var i = 0; i < opts.length; i++) if (opts[i].id === id) return opts[i].label[lang];
    return opts[0].label[lang];
  }

  // 建立送給模型的 messages
  function buildPrompt(params) {
    var o = Story.normalizeOptions(Object.assign({}, params, { seed: 1 }));
    var lang = o.lang;
    var n = PARAGRAPH_TARGET[o.length];
    var type = labelFor('types', o.type, lang);
    var place = labelFor('places', o.place, lang);
    var moral = labelFor('morals', o.moral, lang);
    var system, user;
    if (lang === 'en') {
      system = [
        'You write gentle, original bedtime stories for children aged 3 to 7.',
        'Rules:',
        '- Everything must be completely original. Do not use, mention or imitate any existing characters, brands, films, TV shows, games, picture books or fairy tales, and do not retell any known story.',
        '- Side characters get simple descriptive names you invent (for example, "the lantern firefly").',
        '- Keep it safe, warm and calm: no violence, no scary villains, no brand names, no real people.',
        '- Refer to the main character by name or "they"; do not assume gender.',
        '- Let the lesson come through the story naturally, without lecturing.',
        '- End with a slow, soothing, sleepy ending.',
        '- Output plain text only: the first line is the title, then the paragraphs separated by blank lines. No markdown, no HTML.'
      ].join('\n');
      user = 'Main character: ' + o.name + ' (' + type + ')\nPlace: ' + place +
        '\nGentle lesson: ' + moral + '\nLength: exactly ' + n + ' paragraphs, 2–4 short sentences each.\nLanguage: English.';
    } else {
      system = [
        '你是為 3 到 7 歲孩子寫睡前故事的作者，故事要溫柔、原創。',
        '規則：',
        '- 內容必須完全原創，不可使用、提及或模仿任何現有的角色、品牌、電影、卡通、遊戲、繪本或童話，也不可改寫任何知名故事。',
        '- 配角用自己想的描述性稱呼（例如「提燈螢火蟲」）。',
        '- 內容安全、溫暖、平靜：不要暴力、不要可怕的壞人、不要品牌名稱、不要真實人物。',
        '- 主角一律用名字稱呼，不要使用「他」或「她」，不要有性別假設。',
        '- 寓意要自然地從故事裡帶出來，不要說教。',
        '- 結尾節奏放慢、越來越安靜，適合哄睡。',
        '- 只輸出純文字：第一行是標題，接著每段之間空一行。不要 markdown，不要 HTML。'
      ].join('\n');
      user = '主角：' + o.name + '（' + type + '）\n地點：' + place + '\n寓意：' + moral +
        '\n長度：剛好 ' + n + ' 段，每段 2 到 4 個短句。\n語言：繁體中文（台灣用語）。';
    }
    return {
      lang: lang,
      length: o.length,
      messages: [
        { role: 'system', content: system },
        { role: 'user', content: user }
      ]
    };
  }

  function buildRequestBody(settings, params) {
    var p = buildPrompt(params);
    var model = settings && typeof settings.model === 'string' && settings.model.trim()
      ? settings.model.trim() : DEFAULT_MODEL;
    return {
      model: model,
      messages: p.messages,
      temperature: 0.9,
      max_tokens: p.length === 'long' ? 2400 : p.length === 'medium' ? 1600 : 1000,
      stream: false
    };
  }

  // 清理 AI 文字：去 HTML 標籤、控制字元、markdown 標記
  function sanitizeText(text) {
    return String(text == null ? '' : text)
      .replace(/\r\n?/g, '\n')
      .replace(/<[^>]*>/g, '')
      .replace(/[<>]/g, '')
      .replace(/[\u0000-\u0009\u000B-\u001F\u007F​-‏‪-‮⁦-⁩]/g, '')
      .replace(/^[ \t]*#{1,6}[ \t]*/gm, '')
      .replace(/\*\*|__|`/g, '')
      .replace(/^[ \t]*[-*][ \t]+/gm, '');
  }

  function clip(s, max) {
    var a = Array.from(s);
    return a.length > max ? a.slice(0, max).join('') + '…' : s;
  }

  // 把模型回傳的純文字拆成 {title, paragraphs}
  function parseStoryText(text, lang) {
    var clean = sanitizeText(text).trim();
    var blocks = clean.split(/\n[ \t]*\n+/).map(function (b) { return b.trim(); }).filter(Boolean);
    if (blocks.length === 1) blocks = blocks[0].split('\n').map(function (b) { return b.trim(); }).filter(Boolean);
    var title = '';
    if (blocks.length) {
      var lines = blocks[0].split('\n');
      var first = lines[0].trim();
      var m = first.match(/^(?:標題|title)\s*[:：]\s*(.+)$/i);
      var looksLikeTitle = m || (first.length <= 40 && !/[。！？.!?]$/.test(first));
      if (looksLikeTitle && (blocks.length > 1 || lines.length > 1)) {
        title = (m ? m[1] : first).replace(/^[「『"']+|[」』"']+$/g, '').trim();
        lines.shift();
        var rest = lines.join('\n').trim();
        if (rest) blocks[0] = rest; else blocks.shift();
      }
    }
    var paragraphs = blocks
      .map(function (b) { return clip(b.replace(/\s*\n\s*/g, lang === 'en' ? ' ' : '').trim(), MAX_PARAGRAPH_CHARS); })
      .filter(Boolean)
      .slice(0, MAX_PARAGRAPHS);
    if (!title) title = lang === 'en' ? 'A Bedtime Story' : '睡前故事';
    return { title: clip(title, MAX_TITLE_CHARS), paragraphs: paragraphs };
  }

  function fail(error, extra) {
    return Object.assign({ ok: false, error: error }, extra || {});
  }

  /*
   * requestStory({settings, params, fetch, timeoutMs}) → Promise<
   *   {ok:true, title, paragraphs, source:'ai', model, lang} | {ok:false, error, status?}>
   * 不會 reject；錯誤以 error code 回傳（UI 用 i18n 'ai.error.<code>' 顯示）。
   */
  function requestStory(opts) {
    opts = opts || {};
    var settings = opts.settings || DEFAULT_SETTINGS;
    // 關閉時：直接返回，絕不碰 fetch
    if (settings.enabled !== true) return Promise.resolve(fail('disabled'));
    var key = typeof settings.apiKey === 'string' ? settings.apiKey.trim() : '';
    if (!key) return Promise.resolve(fail('no-key'));
    if (!/^[\x21-\x7E]+$/.test(key) || key.length > 400) return Promise.resolve(fail('bad-key'));

    var fetchImpl = opts.fetch || (typeof fetch === 'function' ? fetch : null);
    if (!fetchImpl) return Promise.resolve(fail('no-fetch'));

    var body = buildRequestBody(settings, opts.params || {});
    var lang = Story.normalizeLang((opts.params || {}).lang);
    var timeoutMs = typeof opts.timeoutMs === 'number' ? opts.timeoutMs : DEFAULT_TIMEOUT_MS;
    var controller = typeof AbortController === 'function' ? new AbortController() : null;
    var timedOut = false;
    var timer = controller && timeoutMs > 0 ? setTimeout(function () { timedOut = true; controller.abort(); }, timeoutMs) : null;

    var init = {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'Authorization': 'Bearer ' + key
      },
      body: JSON.stringify(body)
    };
    if (controller) init.signal = controller.signal;

    function done(result) {
      if (timer) clearTimeout(timer);
      return result;
    }

    var p;
    try {
      p = Promise.resolve(fetchImpl(ENDPOINT, init));
    } catch (e) {
      return Promise.resolve(done(fail('network')));
    }

    return p.then(function (res) {
      if (!res || typeof res.status !== 'number') return done(fail('bad-response'));
      if (!res.ok) {
        var s = res.status;
        var code = s === 401 || s === 403 ? 'auth' : s === 429 ? 'rate-limit' : s >= 500 ? 'server' : 'http';
        return done(fail(code, { status: s }));
      }
      return Promise.resolve()
        .then(function () { return res.json(); })
        .then(function (data) {
          var content = data && data.choices && data.choices[0] && data.choices[0].message &&
            data.choices[0].message.content;
          if (typeof content !== 'string' || !content.trim()) return done(fail('empty'));
          var story = parseStoryText(content, lang);
          if (!story.paragraphs.length) return done(fail('empty'));
          return done({ ok: true, title: story.title, paragraphs: story.paragraphs, source: 'ai', model: body.model, lang: lang });
        }, function () {
          return done(fail('bad-response'));
        });
    }, function () {
      return done(fail(timedOut ? 'timeout' : 'network'));
    });
  }

  return {
    ENDPOINT: ENDPOINT,
    DEFAULT_MODEL: DEFAULT_MODEL,
    DEFAULT_SETTINGS: DEFAULT_SETTINGS,
    buildPrompt: buildPrompt,
    buildRequestBody: buildRequestBody,
    sanitizeText: sanitizeText,
    parseStoryText: parseStoryText,
    requestStory: requestStory
  };
});
