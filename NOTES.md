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

## 階段 2a：靜態頁面骨架、樣式、自繪 SVG — ✅ 完成（2026-12-06）

### 新增
- `index.html`：CSP meta（一字不差）、viewport-fit=cover、theme-color `#1b1440`、無 inline script / style / 事件屬性；classic script 依序載入 story-data → story → i18n → storage → speech → ai → app。
- `css/style.css`：淺色＝藍紫黃昏、`prefers-color-scheme: dark`＝深夜；系統字型；文字 ≥16px；按鈕/select/input ≥48px、checkbox 列與 range 44px；safe-area padding；`:focus-visible` 黃色外框。
- `assets/`：`moon.svg`、`stars.svg`（背景平鋪 240px）、`hero-{child,animal,robot,cloud,star}.svg`（120×120）、`place-{forest,beach,space,village,garden,snow}.svg`（320×200 夜景，中下方留給主角）。全部自繪，檔首有 MIT 註解。
- `js/app.js`：只是 stub。

### id 約定（app.js 綁定用，請勿改名）
- 語言：`#ui-lang`（zh-TW/en）、`#story-lang`（`""`=跟隨介面 / zh-TW / en）
- 表單：`#story-form`（submit = 產生；form-action 'none' 下 JS 要 preventDefault）、`#hero-name`、`#hero-name-hint`、`#hero-type`、`#place`、`#moral`、`#length`
- 按鈕：`#btn-generate`（type=submit）、`#btn-again`、`#btn-favorite`、`#btn-play`、`#btn-pause`、`#btn-resume`、`#btn-stop`、`#btn-ai-write`、`#btn-clear-key`、`#btn-clear-favs`（預設除了 generate / play / clear-key 皆 `disabled`，由 JS 啟用）
- 故事：`#story-panel`（tabindex=-1，可 focus）、`#story-title`、`#story-body`（放 `<p>`；內含 `.story-placeholder` 初始提示）、`#story-seed`（空白時 CSS 隱藏）、`#story-art` 容器內 `#story-art-place`（img → `assets/place-<id>.svg`）、`#story-art-hero`（img → `assets/hero-<id>.svg`）
- 朗讀：`#speech-bar`、`#speech-rate`（0.7–1.2 / 0.05）、`#speech-rate-value`（output）、`#speech-unsupported`（hidden）
- 收藏：`#fav-panel`、`#fav-empty`（有收藏時設 hidden）、`#fav-list`（`<ul>`，空時 CSS 隱藏）
- AI：`#ai-panel`（details）、`#ai-summary`、`#ai-risk`、`#ai-enable`、`#ai-key`、`#ai-model`（預設值 grok-3-mini）
- 狀態：`#status`（role=status, aria-live=polite；空白時不佔視覺空間）
- 可翻譯文字的其他 id：`#app-title`、`#app-tagline`、`#form-heading`、`#fav-heading`、各 `#*-label`、`#footer-license`、`#footer-original`、`#skip-link`

### class 約定
- 朗讀中：`#story-panel.is-playing` 或 `body.is-playing`（月光外框）；正在讀的段落 `.is-reading`；收尾段落可加 `.is-sleepy`（較淡）。
- 按鈕：`.btn` + `.btn--primary` / `.btn--secondary` / `.btn--play` / `.btn--favorite` / `.btn--danger`（虛線框＋✕，不只靠顏色）/ `.btn--small`。
- 收藏項目建議結構：`li.fav-item > div.fav-item__info(.fav-item__title + .fav-item__meta) + div.fav-item__actions(button.btn.btn--secondary.btn--small「打開」, button.btn.btn--danger.btn--small「刪除」)`。
- 提示：`.notice`、`.notice--warn`；說明小字 `.hint`。

### 下一階段待補
- i18n 缺的字串：`form.heading`（今晚的故事）、`story.placeholderTitle/Body`、`footer.original`、`skip`、`ai.summary`（含「預設關閉」）等。
- `<html lang>`：zh-TW → `zh-Hant-TW`（用 `BSMI18n.htmlLang`）。
- CREDITS.md 列出上述 13 個 SVG；README。

## 階段 2b：完整 UI 綁定（js/app.js）— ✅ 完成（2026-12-06）

### 完成
- `js/app.js` 改為 UMD：瀏覽器自動 `start()`；Node 只匯出純函式（`parseShareParams`、`buildShareHash`、`sentenceToItemMap`、`sleepyCount`）供測試。缺模組 / 初始化例外 → 在 `#status` 顯示 `app.loadError`（缺 i18n 時用內建中英字串），不白屏。
- 啟動：讀 settings / 收藏 / AI 設定；`setLang` + `<html lang>`；用 `listOptions()` 重填 4 個 select 與故事語言選單；還原 lastParams、語速；所有靜態字走 `BSMI18n.t`（含 skip link、placeholder、頁尾、AI summary / 風險說明、`document.title`）。語速 label 內的 `<output>` 會保留節點。
- 產生 / 再來一篇：submit `preventDefault()`；`generateStory` + `randomSeed()`；標題、段落（`createElement('p')` + textContent，最後 1–2 段 `.is-sleepy`）、seed、插圖 src（id 先經 `validId` 白名單）；存 lastParams；停止朗讀；`#status`；focus `#story-panel`。
- **網址重現（選做，已做）**：每次產生用 `history.replaceState` 寫入 `#seed=…&type=…&place=…&moral=…&length=…&lang=…`（名字不進網址）；啟動時讀 hash（或 `?seed=`）重現同一篇故事。只接受 listOptions 中的 id、10 位以內數字 seed；`#story-panel`（skip link）不會被誤判。
- 朗讀：唸標題＋段落，語言＝故事語言；play/pause/resume/stop；`onStateChange` 控制按鈕、`#status`、`#story-panel.is-playing`（播放/暫停）與 `body.is-playing`（播放中）；`onProgress` 句子→段落對照加 `.is-reading`（對照表與 speaker 佇列長度不符時不高亮）；找不到 voice 時 status 附 `speech.noVoice`；不支援時顯示 `#speech-unsupported`、停用按鈕。沒有故事時 `#btn-play` 也停用。離開頁面（pagehide）停止朗讀。
- 收藏：加入、列表（`li.fav-item` 結構，日期 `toLocaleDateString`、故事語言、類型/地點/寓意、AI 標記）、打開、單筆刪除（confirm）、全部清空（confirm `fav.confirmClear`）；空時顯示 `#fav-empty`、`#fav-list` hidden、清空按鈕停用。打開/刪除按鈕有含標題的 aria-label。
- AI：`#ai-enable`/`#ai-model` change、`#ai-key` input 即存；`#btn-ai-write` 只在「開啟＋有金鑰＋非請求中」時啟用，點擊時再檢查一次才呼叫 `BSMAI.requestStory`；請求中 `ai.loading`、`aria-busy`；成功時 source=ai，seed 行改顯示「由 AI 產生，請家長先審閱」；錯誤顯示 `ai.error.<code>`。金鑰只出現在 password 欄。模型欄空白時顯示預設 `grok-3-mini`。

### 新增 i18n key（zh-TW / en 皆有）
`skip`、`form.heading`、`story.placeholderTitle`、`story.placeholderBody`、`story.aiSource`、`story.artPlace`、`story.artHero`、`footer.license`、`footer.original`、`speech.error`、`status.opened`、`status.saveFailed`、`status.keyCleared`、`status.aiDone`、`fav.confirmDelete`、`fav.untitled`、`fav.meta`、`fav.ai`、`fav.openLabel`、`fav.deleteLabel`、`ai.summary`、`app.loadError`。

### 測試
- 新增 `tests/app.test.js`（10 項）：helpers、app.js / index.html 不得使用 HTML 字串 sink（innerHTML/outerHTML/insertAdjacentHTML/document.write/DOMParser/eval…）、index.html 無 inline script/style/on*、app.js 用到的 id 都存在、用到的 i18n key 兩種語言都有、插圖路徑只用白名單 id、app.js 不直接 fetch、AI 呼叫前有啟用＋金鑰檢查。
- 共 71 項全綠（`../bedtime-story-maker-report/test-output-p2b.txt`）。
- 另以 WebKit headless 手動煙霧測試（不截圖、攔截所有非 127.0.0.1 請求、AI 用頁內假 fetch、朗讀用假 speechSynthesis）：產生/再來一篇/收藏/打開/清空/語言切換/重新整理重現/AI 成功路徑/朗讀狀態皆正常，無 console 錯誤，375px 無橫向溢出。名字含 `<img …>` 時只以文字呈現。

### 待做（下一階段）
- README（中英）、`tools/shots.py` 截圖、CREDITS.md 列出 13 個 SVG。

## 階段 2c：README（中英）與 CREDITS.md — ✅ 完成（2026-12-06）

- 新增 `README.md`：中文在前、English 在後，兩段內容對等。章節：簡介／原創聲明（概括描述，不列任何被禁名稱）／功能／隱私（localStorage `bsm.`、不在公用裝置輸入金鑰、無追蹤、無遠端資源、CSP）／如何使用（`python3 -m http.server 8000` 或直接開 `index.html`；寫「可部署於 GitHub Pages」，未宣稱已公開）／開發與測試（`npm test`、Node ≥ 18、無相依、不連外）／授權（MIT, © 2026 sikmar0331 → LICENSE、CREDITS.md）。中文段附主要檔案表。
- README 的按鈕名、選項名、配角例子都對照 `js/i18n.js`、`listOptions()`、`js/story-data.js` 的實際字串。
- README 不含 `http(s)://` 網址（scan 測試只允許 README/CREDITS 中的 GitHub 連結），本機網址寫成 `localhost:8000`。
- `CREDITS.md`：新增「自繪插圖」表，13 列，與 `assets/` 實際檔名逐一比對一致；保留「沒有第三方素材」聲明與故事素材 / UI 字串列項；未新增任何來源網址。
- 未改 js / css / html。

### 待做
- `tools/shots.py` 截圖（本階段依指示未做）。
