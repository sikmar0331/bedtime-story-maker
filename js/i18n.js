/*
 * 介面字串（zh-TW / en）與語言切換 — UI strings & language switching.
 * t(key, vars) 找不到時退回 zh-TW，再退回 key 本身。
 */
(function (root, factory) {
  if (typeof module === 'object' && module.exports) module.exports = factory();
  else root.BSMI18n = factory();
})(typeof self !== 'undefined' ? self : this, function () {
  'use strict';

  var LANGS = ['zh-TW', 'en'];
  var FALLBACK = 'zh-TW';

  var DICT = {
    'zh-TW': {
      'app.title': '睡前故事產生器',
      'app.tagline': '為孩子編一個溫柔的晚安故事',
      'lang.ui': '介面語言',
      'lang.story': '故事語言',
      'lang.followUi': '跟隨介面',
      'lang.zh': '繁體中文',
      'lang.en': 'English',
      'form.name': '主角名字',
      'form.namePlaceholder': '例如：小明',
      'form.nameHint': '最多 20 個字；空白時使用「{default}」。',
      'form.type': '主角類型',
      'form.place': '地點',
      'form.moral': '寓意',
      'form.length': '長度',
      'btn.generate': '產生故事',
      'btn.again': '再來一篇',
      'btn.favorite': '加入收藏',
      'btn.play': '開始朗讀',
      'btn.pause': '暫停',
      'btn.resume': '繼續',
      'btn.stop': '停止',
      'btn.delete': '刪除',
      'btn.clearAll': '全部清空',
      'btn.open': '打開',
      'btn.aiWrite': '用 AI 寫',
      'btn.clearKey': '清除金鑰',
      'story.seed': '故事編號：{seed}',
      'speech.rate': '語速',
      'speech.pitch': '音高',
      'speech.pause': '句間停頓',
      'speech.pauseValue': '{s} 秒',
      'voice.summary': '朗讀與聲音設定',
      'voice.label': '朗讀聲音（{lang}故事）',
      'voice.auto': '自動挑選（建議）',
      'voice.local': '本機',
      'voice.remote': '網路',
      'voice.hint': 'iPhone 可到「設定 › 輔助使用 › 朗讀內容 › 聲音」下載「增強版」或「高品質」語音，聲音會更自然。',
      'voice.none': '這台裝置目前找不到符合的語音，會用系統預設聲音自動朗讀。',
      'voice.test': '試聽',
      'voice.sample': '晚安，做個好夢。',
      'voice.pauseHint': '段落之間會再多停一下（句間停頓的兩倍，最多 4 秒）。',
      'speech.unsupported': '這個瀏覽器不支援朗讀功能，可以改用其他瀏覽器試試看。',
      'speech.noVoice': '找不到{lang}語音，將使用系統預設聲音。',
      'status.playing': '朗讀中',
      'status.paused': '已暫停',
      'status.stopped': '已停止',
      'status.ended': '朗讀完畢',
      'status.saved': '已加入收藏',
      'status.deleted': '已刪除',
      'status.cleared': '收藏已全部清空',
      'status.generated': '新故事產生好了',
      'fav.title': '我的收藏',
      'fav.empty': '還沒有收藏的故事。',
      'fav.confirmClear': '確定要清空所有收藏嗎？這個動作無法復原。',
      'ai.title': 'AI 寫故事（選用）',
      'ai.enable': '啟用 AI 寫故事',
      'ai.key': 'xAI API 金鑰',
      'ai.model': '模型名稱',
      'ai.risk': '金鑰只會存在這個瀏覽器的本機儲存空間，請不要在公用裝置使用。每次呼叫會使用你自己的額度並可能產生費用。AI 產生的內容請家長先審閱。',
      'ai.loading': 'AI 正在寫故事…',
      'ai.error.disabled': 'AI 寫故事目前是關閉的。',
      'ai.error.no-key': '請先輸入你的 API 金鑰。',
      'ai.error.bad-key': 'API 金鑰格式不正確。',
      'ai.error.auth': '金鑰無效或沒有權限。',
      'ai.error.rate-limit': '請求太頻繁或額度不足，請稍後再試。',
      'ai.error.server': 'AI 服務暫時有問題，請稍後再試。',
      'ai.error.http': 'AI 服務回應錯誤（{status}）。',
      'ai.error.network': '網路連線失敗。',
      'ai.error.timeout': '等待太久，已取消。',
      'ai.error.bad-response': 'AI 回傳的格式無法解析。',
      'ai.error.empty': 'AI 沒有回傳故事內容。',
      'ai.error.no-fetch': '這個瀏覽器無法發送網路請求。',
      'skip': '跳到故事',
      'form.heading': '今晚的故事',
      'story.placeholderTitle': '按「產生故事」開始今晚的故事',
      'story.placeholderBody': '選好主角、地點和寓意，再按上面的「產生故事」。',
      'story.aiSource': '這篇故事由 AI 產生，請家長先審閱。',
      'story.artPlace': '{place}的夜景插圖',
      'story.artHero': '{name}（{type}）',
      'footer.license': 'MIT 授權 · © 2026 sikmar0331',
      'footer.original': '所有故事與插圖皆為原創。',
      'speech.error': '朗讀時發生問題，已經停下來了。',
      'status.opened': '已打開收藏的故事',
      'status.saveFailed': '收藏失敗，瀏覽器可能無法儲存。',
      'status.keyCleared': '已清除金鑰',
      'status.aiDone': 'AI 故事寫好了，請先審閱內容',
      'fav.confirmDelete': '要刪除「{title}」嗎？',
      'fav.untitled': '（沒有標題）',
      'fav.meta': '{date} · {details}',
      'fav.ai': 'AI',
      'fav.openLabel': '打開「{title}」',
      'fav.deleteLabel': '刪除「{title}」',
      'ai.summary': 'AI 寫故事（選用，預設關閉）',
      'app.loadError': '頁面有部分檔案沒有載入成功，請重新整理再試一次。',
      'ambient.summary': '背景聲音',
      'ambient.kindLabel': '背景聲音種類',
      'ambient.kind.off': '關閉',
      'ambient.kind.rain': '雨聲',
      'ambient.kind.ocean': '海浪',
      'ambient.kind.white': '白噪音',
      'ambient.volume': '音量',
      'ambient.tailLabel': '唸完後繼續播放',
      'ambient.tail.none': '不繼續',
      'ambient.tail.minutes': '{n} 分鐘',
      'ambient.tailHint': '時間到後會慢慢淡出；選「不繼續」時，故事唸完後幾秒內就會淡出。',
      'ambient.play': '播放背景聲音',
      'ambient.stop': '停止背景聲音',
      'ambient.hint': 'iPhone 需要點一下按鈕才會出聲；鎖定螢幕或切到其他 App 後，聲音可能被系統暫停。',
      'ambient.unsupported': '這個瀏覽器不支援背景聲音（Web Audio），其他功能仍可正常使用。',
      'status.ambientOn': '背景聲音已開啟：{kind}',
      'status.ambientOff': '背景聲音已關閉',
      'status.ambientFaded': '背景聲音已淡出結束',
      'status.ambientTail': '背景聲音會再播 {n} 分鐘，之後慢慢淡出。',
      'status.ambientEnding': '背景聲音會在幾秒內淡出。',
      'status.ambientPickFirst': '請先選擇一種背景聲音。',
      'status.ambientFailed': '背景聲音沒有啟動成功，請再點一次按鈕。',
      'sleep.on': '睡前模式',
      'sleep.off': '離開睡前模式',
      'sleep.hint': '畫面會變暗；在睡前模式下唸完故事，畫面與背景聲音會慢慢淡出。',
      'sleep.lockHint': '螢幕自動鎖定後，朗讀與聲音可能會停止；可以在設定中把「自動鎖定」調長。',
      'sleep.wake': '輕點喚醒',
      'status.sleepOn': '睡前模式已開啟，畫面變暗了。',
      'status.sleepOff': '已離開睡前模式。',
      'status.sleepFading': '畫面會慢慢變暗。',
      'status.sleepDark': '晚安，已淡出。輕點螢幕就能喚醒。',
      'status.sleepWoke': '已喚醒，畫面亮度還原了。'
    },
    en: {
      'app.title': 'Bedtime Story Maker',
      'app.tagline': 'A gentle goodnight story, made just for your child',
      'lang.ui': 'Interface language',
      'lang.story': 'Story language',
      'lang.followUi': 'Same as interface',
      'lang.zh': '繁體中文',
      'lang.en': 'English',
      'form.name': "Hero's name",
      'form.namePlaceholder': 'e.g. Mia',
      'form.nameHint': 'Up to 20 characters. If left empty, "{default}" is used.',
      'form.type': 'Hero type',
      'form.place': 'Place',
      'form.moral': 'Gentle lesson',
      'form.length': 'Length',
      'btn.generate': 'Make a story',
      'btn.again': 'Another one',
      'btn.favorite': 'Save to favorites',
      'btn.play': 'Read aloud',
      'btn.pause': 'Pause',
      'btn.resume': 'Resume',
      'btn.stop': 'Stop',
      'btn.delete': 'Delete',
      'btn.clearAll': 'Clear all',
      'btn.open': 'Open',
      'btn.aiWrite': 'Write with AI',
      'btn.clearKey': 'Clear key',
      'story.seed': 'Story number: {seed}',
      'speech.rate': 'Speed',
      'speech.pitch': 'Pitch',
      'speech.pause': 'Pause between sentences',
      'speech.pauseValue': '{s} s',
      'voice.summary': 'Read-aloud & sound settings',
      'voice.label': 'Voice ({lang} stories)',
      'voice.auto': 'Automatic (recommended)',
      'voice.local': 'on device',
      'voice.remote': 'online',
      'voice.hint': 'On iPhone, go to Settings › Accessibility › Spoken Content › Voices to download Enhanced or Premium voices.',
      'voice.none': 'No matching voice was found on this device, so the default system voice will be used automatically.',
      'voice.test': 'Preview',
      'voice.sample': 'Good night, sweet dreams.',
      'voice.pauseHint': 'Between paragraphs the pause is a little longer (twice as long, up to 4 seconds).',
      'speech.unsupported': 'Read-aloud is not supported in this browser. Please try another browser.',
      'speech.noVoice': 'No {lang} voice was found, so the default system voice will be used.',
      'status.playing': 'Reading aloud',
      'status.paused': 'Paused',
      'status.stopped': 'Stopped',
      'status.ended': 'Finished reading',
      'status.saved': 'Saved to favorites',
      'status.deleted': 'Deleted',
      'status.cleared': 'All favorites cleared',
      'status.generated': 'Your new story is ready',
      'fav.title': 'My favorites',
      'fav.empty': 'No saved stories yet.',
      'fav.confirmClear': 'Clear all favorites? This cannot be undone.',
      'ai.title': 'Write with AI (optional)',
      'ai.enable': 'Enable AI stories',
      'ai.key': 'xAI API key',
      'ai.model': 'Model name',
      'ai.risk': 'Your key is stored only in this browser. Do not use this on a shared device. Each request uses your own quota and may cost money. Please review AI-written stories before reading them to your child.',
      'ai.loading': 'The AI is writing a story…',
      'ai.error.disabled': 'AI stories are turned off.',
      'ai.error.no-key': 'Please enter your API key first.',
      'ai.error.bad-key': 'That API key does not look valid.',
      'ai.error.auth': 'The key is invalid or not allowed.',
      'ai.error.rate-limit': 'Too many requests or quota used up. Please try again later.',
      'ai.error.server': 'The AI service is having trouble. Please try again later.',
      'ai.error.http': 'The AI service returned an error ({status}).',
      'ai.error.network': 'Network connection failed.',
      'ai.error.timeout': 'It took too long, so the request was cancelled.',
      'ai.error.bad-response': 'The AI response could not be read.',
      'ai.error.empty': 'The AI did not return a story.',
      'ai.error.no-fetch': 'This browser cannot send network requests.',
      'skip': 'Skip to the story',
      'form.heading': "Tonight's story",
      'story.placeholderTitle': 'Press "Make a story" to begin tonight\'s story',
      'story.placeholderBody': 'Choose a hero, a place and a gentle lesson, then press "Make a story" above.',
      'story.aiSource': 'This story was written by AI. Please review it first.',
      'story.artPlace': 'Night picture of the {place}',
      'story.artHero': '{name} ({type})',
      'footer.license': 'MIT License · © 2026 sikmar0331',
      'footer.original': 'All stories and pictures are original.',
      'speech.error': 'Something went wrong while reading, so it stopped.',
      'status.opened': 'Opened a saved story',
      'status.saveFailed': 'Could not save. This browser may not allow storage.',
      'status.keyCleared': 'Key cleared',
      'status.aiDone': 'The AI story is ready. Please review it first.',
      'fav.confirmDelete': 'Delete "{title}"?',
      'fav.untitled': '(Untitled)',
      'fav.meta': '{date} · {details}',
      'fav.ai': 'AI',
      'fav.openLabel': 'Open "{title}"',
      'fav.deleteLabel': 'Delete "{title}"',
      'ai.summary': 'Write with AI (optional, off by default)',
      'app.loadError': 'Some files of this page did not load. Please reload and try again.',
      'ambient.summary': 'Background sounds',
      'ambient.kindLabel': 'Sound',
      'ambient.kind.off': 'Off',
      'ambient.kind.rain': 'Rain',
      'ambient.kind.ocean': 'Ocean waves',
      'ambient.kind.white': 'White noise',
      'ambient.volume': 'Volume',
      'ambient.tailLabel': 'Keep playing after the story',
      'ambient.tail.none': "Don't keep playing",
      'ambient.tail.minutes': '{n} minutes',
      'ambient.tailHint': 'When the time is up, the sound fades out slowly. With "Don\'t keep playing", it fades out a few seconds after the story ends.',
      'ambient.play': 'Play background sound',
      'ambient.stop': 'Stop background sound',
      'ambient.hint': 'On iPhone, sound starts only after you tap a button. Locking the screen or switching to another app may pause it.',
      'ambient.unsupported': 'Background sounds (Web Audio) are not supported in this browser. Everything else still works.',
      'status.ambientOn': 'Background sound on: {kind}',
      'status.ambientOff': 'Background sound off',
      'status.ambientFaded': 'The background sound has faded out',
      'status.ambientTail': 'The background sound will keep playing for {n} minutes, then fade out slowly.',
      'status.ambientEnding': 'The background sound will fade out in a few seconds.',
      'status.ambientPickFirst': 'Please choose a background sound first.',
      'status.ambientFailed': 'The background sound did not start. Please tap the button again.',
      'sleep.on': 'Bedtime mode',
      'sleep.off': 'Exit bedtime mode',
      'sleep.hint': 'Dims the screen. In bedtime mode, the screen and background sound fade out slowly after the story ends.',
      'sleep.lockHint': 'When the screen auto-locks, reading and sounds may stop. You can set Auto-Lock to a longer time in Settings.',
      'sleep.wake': 'Tap to wake',
      'status.sleepOn': 'Bedtime mode is on. The screen is dimmed.',
      'status.sleepOff': 'Bedtime mode is off.',
      'status.sleepFading': 'The screen will slowly dim.',
      'status.sleepDark': 'Good night — faded out. Tap the screen to wake it.',
      'status.sleepWoke': 'Awake again — brightness restored.'
    }
  };

  var current = FALLBACK;

  function normalizeLang(lang) {
    var s = String(lang || '').toLowerCase();
    if (s.indexOf('en') === 0) return 'en';
    return 'zh-TW';
  }

  function setLang(lang) {
    current = normalizeLang(lang);
    return current;
  }

  function getLang() {
    return current;
  }

  // HTML lang 屬性值
  function htmlLang(lang) {
    return normalizeLang(lang || current) === 'en' ? 'en' : 'zh-Hant-TW';
  }

  function format(str, vars) {
    if (!vars) return str;
    return str.replace(/\{(\w+)\}/g, function (m, k) {
      return Object.prototype.hasOwnProperty.call(vars, k) ? String(vars[k]) : m;
    });
  }

  function t(key, vars, lang) {
    var L = lang ? normalizeLang(lang) : current;
    var table = DICT[L];
    var s = table && Object.prototype.hasOwnProperty.call(table, key) ? table[key]
      : (Object.prototype.hasOwnProperty.call(DICT[FALLBACK], key) ? DICT[FALLBACK][key] : key);
    return format(s, vars);
  }

  function has(key, lang) {
    return Object.prototype.hasOwnProperty.call(DICT[normalizeLang(lang || current)], key);
  }

  return {
    LANGS: LANGS,
    DICT: DICT,
    normalizeLang: normalizeLang,
    setLang: setLang,
    getLang: getLang,
    htmlLang: htmlLang,
    t: t,
    has: has
  };
});
