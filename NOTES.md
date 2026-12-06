# NOTES — 開發進度紀錄

## 階段 1：核心（不含 UI）— ✅ 完成（2026-12-06）

### 已完成
- 專案檔：`package.json`（無任何 dependencies；`npm test` = `node --test`）、`.gitignore`、`LICENSE`（MIT, sikmar0331, 2026）、`CREDITS.md`（無第三方素材）。
- `js/story-data.js`：中、英原創素材（英文為另外撰寫，不是翻譯）。
  - 主角類型 5（小孩／小動物／機器人／小雲朵／小星星），地點 6（森林／海邊／太空／山村／花園／雪地），寓意 6（勇氣／分享／誠實／善良／耐心／感恩），長度 3（5／8／12 段）。
  - 每個寓意 3 種情節發展 × 4 句自然帶出寓意的段落；開場 6、場景 5、相遇 5、散步 5、回程 4、放慢 5、收尾 6 種；每個地點 3 位原創配角、4 景色、3 聲音。
  - 段落結構：短 = 開場/相遇/困難/解決/收尾；中 +場景/嘗試/寓意；長 +散步/轉折/回程/放慢。
  - 中文不使用「他／她」；英文用名字或 they/their。
- `js/story.js`：`generateStory`、`mulberry32`、`randomSeed`、`normalizeSeed`（數字、數字字串、任意字串雜湊）、`cleanName`（去控制/不可見字元、去 `<>{}[]\`"`、合併空白、以字素計最長 20 字、空白→小明/Mia）、`escapeHtml`、`listOptions`。不合法選項退回預設並記在 `meta.adjusted`。範本填空為單次掃描，名字內容不會被再次解析。
- `js/storage.js`：`createStore({storage, now})`；收藏（id、createdAt、lang、params、seed、title、paragraphs、source）、上限 100、壞 JSON / 例外 storage 都不當機；設定（uiLang、storyLang=null 表示跟隨介面、rate 0.7–1.2、lastParams）；AI 設定（預設 enabled=false、清除金鑰）。key 前綴 `bsm.`。
- `js/i18n.js`：zh-TW / en 字典（含 AI 錯誤碼訊息）、`t(key, vars, lang)`、`setLang`、`getLang`、`htmlLang`。
- `js/ai.js`：`buildPrompt`（要求原創、不用現有角色、適合 3–7 歲、不用他/她）、`requestStory`（fetch 可注入；未啟用時直接回傳 `disabled`，不碰 fetch；金鑰格式檢查防 header injection；逾時、HTTP、網路、格式錯誤皆回錯誤碼）、回傳文字清理（HTML、控制字元、markdown）。**從未實際呼叫。**
- `js/speech.js`：`isSupported`、`splitSentences`（中英文標點、引號、超長句再切）、`pickVoice`（zh-TW 精確→相近→null）、`createSpeaker`（一次送一句、play/pause/resume/stop、舊回呼失效、錯誤處理、不支援時 no-op）。
- `tools/samples.js`：輸出樣本故事。
- 測試 61 項全綠（輸出：`../bedtime-story-maker-report/test-output-p1.txt`）；樣本與自我檢視：`../bedtime-story-maker-report/story-samples.txt`。

### 注意事項 / 決策
- `node --test tests/` 在 Node 24 會把 `tests/` 當成檔案而失敗，因此 `scripts.test` 改為 `node --test`（自動尋找 `*.test.js`，Node 18+ 皆可）。
- URL 掃描允許 `https://api.x.ai`、README/CREDITS 中的 GitHub 連結，另外允許 SVG 的 XML namespace（`www.w3.org/2000/svg`、`1999/xlink`，只是識別字，不會被抓取），為之後的 SVG 檔預留。
- 個資掃描讀 `BSM_PRIVATE_BANNED` 或 `../bedtime-story-maker-report/private-banned.txt`；缺檔時 skip。命中時只印行號與清單序號，不印關鍵字。
- AI 預設模型名稱 `grok-3-mini`（使用者可改）。
- 收藏的標題/段落只做控制字元清理，HTML 字元保留原文 → UI 必須用 textContent 輸出（階段 2 注意）。

### 下一階段（待做）
- `index.html`（CSP meta、viewport-fit=cover、theme-color）、`css/style.css`（夜空風格、深色模式、≥44px 觸控、≥16px 文字、safe-area）、`js/app.js` UI 綁定、自繪 SVG、README（中英）、`tools/shots.py` 截圖。
- CREDITS.md 補上每個 SVG 素材。
