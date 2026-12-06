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

## 階段 2d：Playwright WebKit iPhone 截圖與 metrics — ✅ 完成（2026-12-06）

### `tools/shots.py`
- 執行：`/workspace/mowing-tender/venv-tools/bin/python tools/shots.py`（可用 `--out DIR` 重複指定輸出；預設 `../bedtime-story-maker-report/shots/` 與 `docs/screenshots/`，先寫第一份再複製）。
- 標準庫 `ThreadingHTTPServer` 只綁 127.0.0.1（隨機埠），結束時 shutdown。所有非本機 request 一律 abort 並記錄（本次 0 筆）。不填金鑰、不按「用 AI 寫」，06 場景會 assert 金鑰空白、開關關閉。
- 裝置：`playwright.devices['iPhone 13' / 'iPhone 14']`（pop `default_browser_type`，只用 webkit）× `color_scheme` light/dark，locale zh-TW、timezone Asia/Taipei；device_scale_factor 用裝置預設（3）。
- 主角名字用「小花」；動物／花園／善良／中篇。
- 03 朗讀中：headless WebKit 無真實語音，用既有 class 模擬：`#story-panel.is-playing`、`body.is-playing`、倒數第三段 `.is-reading`、`#status` = `BSMI18n.t('status.playing')`、開始/繼續停用、暫停/停止啟用；截完還原。`#status` 位於頁尾附近，不在該畫面內（值記在 metrics `statusText`）。
- 頁面 CSP 禁止 eval，`page.wait_for_function(字串)` 會失敗 → 改用 `wait_until()`（Python 端輪詢 `page.evaluate`）。**沒有使用 `bypass_csp`**，截圖時 CSP 照常生效。
- Playwright 在 WebKit 每次 `page.screenshot()` 會注入自己的 `<style>`，被 `style-src 'self'` 拒絕並產生 1 則 console error（試過 `caret='initial'`、`animations='allow'` 皆仍出現）。腳本只把「截圖呼叫期間」出現的 `Refused to apply a stylesheet` 歸為工具副作用（`playwrightScreenshotCspNotices`，本次 24 則 = 24 張），其餘時間的 console error 仍計入錯誤。

### 截圖（24 張，兩處內容相同）
`{iphone13|iphone14}-{light|dark}-{01-form|02-story|03-playing|04-favorites|05-english|06-ai}.png`，另有 `metrics.json`、`METRICS.md`。

### metrics 摘要（WebKit 27.2、Playwright 1.65；iPhone 13/14 × light/dark 各 6 場景，另 360／375／390 × 664 各 3 場景）
- `scrollWidth <= innerWidth`：全部 true（最大差 0px）。
- 可點元素最小高度：44px（收藏列表的 `.btn--small`「打開／刪除」）；無寬度 < 44px 的元素。checkbox 以 `.field--check` 整列計算可點範圍。
- 可見文字最小字級：16px（全部 ≥ 16，含 label、`.hint`、收藏 meta、風險說明、頁尾）。
- pageerror 0、console error 0、Web Speech 相關無害訊息 0、Playwright 截圖 CSP 副作用 24。
- 不需修改 CSS。

### 測試
- `tests/scan.test.js` 的外部 URL 掃描原本會命中 `shots.py` 的本機伺服器網址 → 允許 loopback（`127.0.0.1`、`localhost`），其他規則不變。
- 71 項全綠（`../bedtime-story-maker-report/test-output-p2d.txt`；個資關鍵字掃描有執行，未 skip）。

### 觀察（未修改）
- 動物主角的故事文字可能是「小熊」等不同動物，但 `hero-animal.svg` 是兔子造型，圖文不完全一致；之後可考慮讓插圖改成通用小動物或依故事選圖。

## 修正 2a：小動物插圖與故事裡的動物種類一致 — ✅ 完成（2026-12-06）

### 決策：每種動物一張圖，而不是把文字限定成兔子
- 素材本來就有 5 種動物（小兔子／小刺蝟／小狐狸／小熊／小浣熊），全部改寫成兔子會減少故事變化；各畫一張圖、依故事選中的種類換圖，改動小又保留變化。
- `hero-animal.svg` 保留為通用／後備圖：表單預覽（還沒產生故事）、AI 寫的故事、種類不明時使用。

### 做法
- `js/story-data.js`：新增 `KIND_IDS`（跨語言穩定 id：`bunny`、`hedgehog`、`fox`、`bear`、`raccoon`；其他類型為 `child`／`robot`／`cloud`／`star`），各語言 type 加 `kindIds`，與 `kinds` 逐一對應。**`kinds` 用詞與順序都沒改。**
- `js/story.js`：種類改用 `kindIndex = floor(rng() * kinds.length)` 選取，與原本 `pick()` 消耗同樣的亂數 → 所有既有 seed 輸出完全不變（與 git HEAD 比對 2400 篇：2 語言 × 5 類型 × 6 地點 × 40 seed，文字全部相同）。`meta` 新增 `kindId`、`kind`（故事語言的種類名稱）、`labels.kind`。
- `js/app.js`：新增純函式 `heroArtPath(type, kindId)`（也匯出 `HERO_TYPES`、`ANIMAL_KIND_IDS` 白名單）。animal + 白名單內 kindId → `assets/hero-animal-<kindId>.svg`；否則 `assets/hero-<type>.svg`；type 不在白名單退回 child。alt 文字帶入介面語言的種類名稱（例如「小明（小熊）」）。
- 收藏：params 帶 `kindId`；`js/storage.js` 只保留 `^[a-z]+$` 的 kindId（顯示時仍經白名單）。舊收藏沒有 kindId 時，若是本機產生的動物故事，用同一 seed 重算 kindId（種類只取決於 seed 與類型）；AI 故事用後備圖。
- 新增 5 張自繪 SVG（120×120，與既有風格一致）：`assets/hero-animal-{bunny,hedgehog,fox,bear,raccoon}.svg`；CREDITS.md 已列出。

### 測試
- 新增 `tests/kind.test.js`（9 項）：中英 kindIds 一致且順序固定、app 白名單 = 資料、seed=1 + animal/garden/kindness/medium 仍是 bear（中「小熊」、英 "bear cub"）、60 個 seed 涵蓋全部 5 種且正文動物名稱與 `meta.kindId` 一致（也確認不出現其他種類名稱）、非動物類型 kindId、`heroArtPath` 白名單與後備、SVG 檔存在且有授權註解、CREDITS 列出、收藏保留/丟棄 kindId。
- 中文熊用「小熊」比對：雪地配角「北極熊媽媽」含「熊」字，不能用單字「熊」。
- 共 80 項全綠（`../bedtime-story-maker-report/test-output-fix2a.txt`；個資掃描有執行）。
- WebKit 煙霧測試：`#seed=1&type=animal&place=garden&moral=kindness&length=medium` 中英皆顯示 `hero-animal-bear.svg`，無 pageerror。

### 留給下一階段
- 故事文句品質（例如「一隻小小的小熊」重複、句子重複等）本階段未動。
- `tools/shots.py` 截圖尚未重拍（動物截圖目前仍是舊的通用圖）。

## 修正 2b：減少同篇重複句／詞、修順生硬句（中英）— ✅ 完成（2026-12-06）

### 範圍
只改文句與組裝時的去重；**插圖、kind 順序、kindId 選法、亂數消耗順序都沒動**。seed=1 + animal/garden/kindness/medium 仍是小熊 / bear cub。

### 範本修改（`js/story-data.js`，系統性檢查全部中英範本）
- **疊字「小小的小X」**：動物 intro 改「{name}是一隻好奇的{kind}，小鼻子總是動來動去。」；星星 intro「一顆小小的星星」→「一顆亮晶晶的小星星」（避開開場的「小小的計畫」）。英文 animal intro 改 "a curious {kind} with a twitchy nose"（避開開場 "a little adventure"）。
- **路徑已含地名又「來到了{place}」**：中文 setting →「沿著{path}一路往前」；英文 "all the way to {place}" → "breathing in the cool night air"。
- **顯眼詞連用**：英文收尾 "shone softly / twinkled softly" → "The moon glowed gently, and the stars twinkled."；meet "busy looking around" → "gazing around"（配角蜜蜂阿姨介紹已有 busy）；"lovely … lovely" 收尾改寫；"soft/cozy/quiet/gentle/slowly/drifted/floated/warm" 在同段撞詞的地方逐一換字（機器人 goes → "whirred and rolled"、雲朵 → "drifted gently"、太空 sights、海邊 sight、村莊 sight、太空床、大黃狗介紹、"Hello there!" 的聲音、分享 glow…）。中文：收尾「輕輕地照著，輕輕地眨著」→「溫柔地照著，輕輕地眨著」、「風輕輕的，夢也輕輕的。慢慢地……慢慢地……」→「風輕輕的，夢甜甜的。不知不覺，就睡著了。」、「閉上眼睛…慢慢吐出來」（與 sleepPose 的「慢慢閉上了眼睛」撞）→「現在換你了：深深吸一口氣，再輕輕吐出來」、雲朵 sleepPose「軟軟的」→「蓬蓬的」（與床鋪「軟軟的青苔」撞）、「哼著小小的歌」→「哼著晚安歌」、「輕輕說…也輕輕回答」→「也小聲回答」、耐心結局「輕輕探出頭…輕輕地笑」→「露出最溫柔的微笑」、「溫柔的聲音」vs.「又大又溫柔的北極熊媽媽」→「親切的聲音」、山村「好安靜…安靜的小鏡子」→「平平的小鏡子」。
- **時態／彆扭收尾**：英文 "The garden was lovely tonight, and tonight's dreams will be lovely too." → "The garden had been so beautiful tonight, and Mia's dreams were sure to be sweet ones."；"Shh… {name} is asleep now." → "was fast asleep"；"snuggled down … and curled up … and closed" 兩個 and 串接 → 拆成兩句。中文「今天的{place}好美，今晚的夢也會很美」→「今晚的{place}好美，{name}的夢一定也很甜」。
- **文法**：英文 setting "there was frogs singing…" → "Listening closely, {name} could just make out {sound}."
- **完全重複的句子**：耐心情節「好了嗎？好了嗎？」／"Is it time yet? Is it time yet?" → 「好了嗎？還要等多久呀？」／"Is it time yet? How much longer?"。meet 的 "Would you like some company?" 與善良情節 "May I keep you company…" 撞詞 → "Shall we take a little walk together?"
- **情節銜接**：善良情節 2 原本「{name}看見{friend}一個人坐在…」緊接在「{friend}來到身邊／一起走走」之後很突兀 → 改成「後來，{friend}一個人在{spot}坐了下來…原來別的朋友都回家睡覺了」（英文 "A little later, {friend} sat down alone…"）。注意：不能寫「其他」——含「他」字，會被代名詞測試擋下。

### 組裝邏輯（`js/story.js`）
- 新增 `sentenceKeys(text, lang)`（也匯出）：中文以 。！？、英文以 . ! ?（後面可接引號）分句，Mr./Mrs./Ms./Dr. 不當句尾，去首尾空白／引號，忽略 ≤1 字碎片。
- 每個段落位置**仍只呼叫一次 `rng()`**（與原本 `pick()` 相同）。若抽到的範本會產生本篇已出現的段落或句子，就依序改用同池下一個範本（不再消耗亂數）；整池都衝突時用原抽選。→ 可重現、kind 與其他抽選時機不變。
- 與 git HEAD 比對 21,600 篇（2 語言 × 5 類型 × 6 地點 × 6 寓意 × 3 長度 × 20 seed）：**kindId／kind 0 差異、plot 0 差異**；去重保護在目前素材下 0 次觸發（只是安全網）。故事文字的差異全部來自上面的範本改寫，因此所有用到被改範本的舊 seed，文句會變（結構、角色、種類、情節不變）。

### 測試
- 新增 `tests/repetition.test.js`（7 項）：自帶分句器的健全性檢查；72 seed × 5 類型 × 3 長度 × 2 語言（地點×寓意輪替全覆蓋）無重複段落／句子；全巢狀 2×5×6×6×3 × 7 seed 無重複；seed 1/3 中文不得有「小小的小(熊|兔子|刺蝟|狐狸|浣熊)」「花園小徑來到了花園」且仍是熊；seed 1/3 英文不得有 "all the way to the garden"、"little little"、同段 softly/busy/lovely 超過 1 次、"will be lovely"；範本層級靜態檢查；去重不影響 kindId／可重現。
- 共 **87 項全綠**（`../bedtime-story-maker-report/test-output-fix2b.txt`；個資掃描有執行，0 skip）。

### 修正前 → 修正後 對照（type=animal, place=garden, moral=kindness, length=medium；小花 / Mia）
**中文 seed=1**
1. 「小花是一隻小小的小熊，鼻子總是好奇地動來動去。」→「小花是一隻好奇的小熊，小鼻子總是動來動去。」
2. 「小花蹦蹦跳跳地，沿著鋪著小石子的花園小徑來到了花園。」→「小花蹦蹦跳跳地，沿著鋪著小石子的花園小徑一路往前。」
3. 「小花看見蜜蜂阿姨一個人坐在玫瑰花叢旁邊，望著天空發呆。原來大家都回家睡覺了…」→「後來，蜜蜂阿姨一個人在玫瑰花叢旁邊坐了下來，望著天空發呆。原來別的朋友都回家睡覺了…」
4. 「月亮輕輕地照著，星星輕輕地眨著。」→「月亮溫柔地照著，星星輕輕地眨著。」

**英文 seed=1**
1. "Mia hopped and scampered along the pebbly garden path, all the way to the garden." → "Mia hopped and scampered along the pebbly garden path, breathing in the cool night air."
2. "The moon shone softly. The stars twinkled softly." → "The moon glowed gently, and the stars twinkled."
3. "While Mia was busy looking around, a bee who had been busy all day… "Would you like some company?"" → "While Mia was gazing around, a bee who had been busy all day… "Shall we take a little walk together?""
4. "Mia snuggled down on a big, soft leaf … and curled up into a cozy ball and closed their eyes." → "Mia snuggled down on a big, soft leaf in a corner of the garden. Then Mia curled up into a cozy ball and closed their eyes."

**中文 seed=3**
1. 「小花是一隻小小的小熊…」→「小花是一隻好奇的小熊，小鼻子總是動來動去。」
2. 「今天的花園好美，今晚的夢也會很美。」→「今晚的花園好美，小花的夢一定也很甜。」

**英文 seed=3**
1. "Mia was a little bear cub with a twitchy, curious nose." → "Mia was a curious bear cub with a twitchy nose."
2. "The garden was lovely tonight, and tonight's dreams will be lovely too." → "The garden had been so beautiful tonight, and Mia's dreams were sure to be sweet ones."

### 留給下一階段
- `tools/shots.py` 截圖未重拍（故事文字與動物插圖都已變）。
- `../bedtime-story-maker-report/story-samples.txt` 是舊文句，可用 `npm run samples` 重產。

## 階段 A：語音選單／音高／句間停頓 — ✅ 完成（2026-12-06）

### UI（`index.html`，在 `#speech-bar` 內、播放按鈕與語速下方）
- `<details id="voice-panel">`（`#voice-summary`「朗讀與聲音設定」/ "Read-aloud & sound settings"，預設收合）內含：
  - `#voice-select`（label `#voice-select-label` 會寫出目前語言，例如「朗讀聲音（繁體中文故事）」）：第一項「自動挑選（建議）」值為 `""`（= 原本的 `pickVoice`），其後列出符合**表單上故事語言**的語音，顯示 `name (lang) · 本機／網路`（`localService` 有值才標）。
  - `#voice-none`（`.notice`，載入完成／逾時後仍沒有符合語音時顯示，維持自動模式）、`#voice-hint`（`.hint`，iPhone 下載增強版／高品質語音的路徑）。
  - `#btn-voice-test`「試聽」：用目前語音／音高／語速／停頓唸「晚安，做個好夢。」/ "Good night, sweet dreams."（`voice.sample`，依故事語言取字串）。會停止正在念的故事。
  - `#speech-pitch`（0.5–1.5 / 0.05，`#speech-pitch-value`）、`#speech-pause`（0–3 秒 / 0.25，`#speech-pause-value`、`#speech-pause-hint`）。
- `#speech-rate` 保留原位與原 id。
- CSS：`.voice-panel`、`.voice-summary`（與 `.ai-summary` 共用箭頭樣式）、`.voice-content`。375px 實測：無橫向溢出、可點元素 ≥44px、文字 ≥16px（淺色／深色）。

### localStorage（`bsm.settings` 新欄位；`getSettings/saveSettings` 清理，舊資料缺欄位用預設）
| 欄位 | 預設 | 清理 |
| --- | --- | --- |
| `pitch` | 0.9 | 數字夾限 0.5–1.5；非數字／null／布林 → 0.9 |
| `pause` | 0.5（秒） | 夾限 0–3；非數字 → 0.5 |
| `voiceZh` | `''` | 字串；去掉所有控制字元（含換行、C1）；trim；最長 300 |
| `voiceEn` | `''` | 同上 |
- 語音 id = `voiceURI`（iOS/macOS 為 `com.apple.voice…`、Chrome 為名稱）；沒有 voiceURI 時用 `name|lang`。`findVoice` 也接受 `name|lang`。
- 已存的語音現在找不到時：選單顯示「自動」、播放用 `pickVoice`，**不清掉**已存值（語音可能稍後才載入）、不報錯。

### `js/speech.js` 新增
- `filterVoices(voices, lang)`：zh → 語言標籤開頭為 `zh`／`cmn`／`yue`（`_` 視同 `-`），排序 zh-TW（含 zh-Hant-TW、cmn-Hant-TW）→ 其他 Hant → zh-HK／yue → zh-CN／cmn／Hans → 其他；en → `en-*`，en-US → en-GB → 其他。同級保留裝置順序。
- `voiceId`、`findVoice`、`voiceMatchesLang`。
- `createVoiceLoader({synth, setTimeout, clearTimeout, interval=250, maxTries=12, onChange, onSettled})`：`start()` 先讀 `getVoices()`；監聽 `voiceschanged`（有 `addEventListener` 用它，否則串接原本的 `onvoiceschanged`）；清單為空時每 250ms 輪詢，最多 12 次（約 3 秒），取得後取消輪詢；逾時呼叫 `onSettled([])`。之後的 `voiceschanged` 仍會更新（例如使用者剛下載新語音）。`stop()` 移除監聽與計時器。
- `createSpeaker`：`setPitch`（`u.pitch`）、`setPause`（秒）、`play(text, {lang, rate, pitch, pause, voice})`、`isWaiting()`；`setTimeout`/`clearTimeout` 可注入。
  - speaker 自己的預設是 pitch 1、pause 0（等於舊行為，既有測試不變）；App 由 settings 傳入 0.9／0.5。
  - 指定的 `voice` 若和故事語言不符（例如英文故事配中文語音），忽略並自動挑選。
  - `splitChunks(text)` 回傳 `[{text, group}]`（陣列輸入 group = 元素索引；字串輸入 = 行索引）；`splitSentences` 改為 `splitChunks(...).map(text)`，輸出完全不變，`getQueue()`、`sentenceToItemMap`、`onProgress(index,total)` 行為不變。
- 停頓：每句 `onend` 後等 `pause` 秒；該句是段落（項目）最後一句時等 `min(pause×2, 4)` 秒；最後一句不等。`stop()`／新的 `play()`／錯誤都會清掉計時器（不靠 generation 失效）。停頓期間按暫停：計時結束也不送下一句，`resume()` 才送；計時還沒結束就 resume，則照原計時送出。同一個 utterance 的 `onend` 重複觸發只算一次。

### App 行為
- 選單依「表單的故事語言」（`#story-lang`，跟隨介面時 = 介面語言）列出語音；切換介面語言或故事語言時重填並還原該語言的選擇。播放故事時依**故事本身的語言**取 `voiceZh` 或 `voiceEn`（所以開啟另一種語言的收藏也會用對的語音）。
- 音高／停頓：拖動時即時套用（下一句生效），放開時存檔。

### iOS / Safari 注意事項（限制，未能完全解決）
- `getVoices()` 初次常為空、`voiceschanged` 不一定觸發 → 已用輪詢備援；約 3 秒仍沒有就顯示提示並維持自動模式。
- 第一次 `speak()` 必須在使用者手勢內：「開始朗讀」「試聽」都是 click 直接呼叫。句間停頓之後的 `speak()` 是由計時器呼叫；iOS 在同一次朗讀工作階段中第一次手勢解鎖後通常允許，但無法保證所有版本都允許（若遇到第二句之後不念，可把停頓設為 0 秒當作備援）。
- 鎖屏、切到背景、來電時 iOS 會暫停或中斷 Web Speech，回到頁面後不一定會自動續念；計時器在背景也可能被延後。這是平台限制，App 不嘗試繞過。
- 增強版／高品質語音要使用者自己到「設定 › 輔助使用 › 朗讀內容 › 聲音」下載；下載後通常要重新整理頁面才會出現在清單。
- `pitch` 在部分語音（尤其網路語音）可能被忽略。

### 測試
- 新增 `tests/voice.test.js`（15 項）：filterVoices 中／英、voiceId/findVoice、已存選擇還原與找不到退回自動、語言不符的 voice 被忽略、載入器（voiceschanged／無事件靠輪詢／3 秒逾時／已有清單不輪詢／無 synth）、pitch 套到 utterance、splitChunks 段落索引、句間／段落停頓（fake timer）、4 秒上限、pause 0、stop 清計時器、停頓中暫停→resume 才送、setPause 與錯誤清計時器。
- `tests/storage.test.js`：新增 1 項（舊資料預設、夾限、id 清理）；既有「settings defaults」那項的預設物件 deepEqual 加上 4 個新欄位（新增欄位後必然要改）。
- 共 103 項全綠（`../bedtime-story-maker-report/read-aloud/test-output-a.txt`）。
- WebKit 煙霧測試（假 speechSynthesis：600ms 後才有語音、完全不觸發事件）：輪詢載入後選單出現 zh-TW → zh-HK → zh-CN；選擇＋音高存檔、重新整理後還原；試聽與故事朗讀都用選到的語音與音高；英文介面選單只剩 en；360／375／390 無橫向溢出。

### 本階段未做
- 背景聲音、睡前模式、截圖重拍、README（之後階段）。

## 階段 B：背景聲音（Web Audio 現場合成）— ✅ 完成（2026-12-06）

### 新模組 `js/ambient.js`（UMD，全域 `BSMAmbient`）
- `createAmbient({AudioContext, now, setTimer, clearTimer, random, volume, onChange})`；全部可注入。沒傳 `AudioContext` 時用 `window.AudioContext || window.webkitAudioContext`（傳 `null` = 不支援）。
- 方法：`isSupported`、`unlock`（**唯一會建立 AudioContext 的地方**；同步建立後 `resume()`，回傳 Promise `{ok, state|error}`）、`resume`（只恢復既有 context，不建立）、`start(kind)`（`rain`/`ocean`/`white`；`off`/`none` = 停止；未 unlock 回傳 `{ok:false, error:'locked'}`）、`stop({fadeSeconds=1.5})`、`fadeOutAndStop(sec)`、`setVolume(0–1)`、`getState()`（`{kind, volume, playing, fading, contextState, tail, supported, unlocked}`）、`scheduleTail(5|10|20, {fadeSeconds=25})`（其他值回傳 `bad-minutes`，沒在播回傳 `not-playing`）、`cancelTail`、`onChange`（= `onStateChange`，回傳取消訂閱函式）、`destroy`。
- 不使用音檔、fetch、`<audio>`、AudioWorklet、ConstantSourceNode、MediaElementSource；只用 `createGain`、`createBiquadFilter`、`createBufferSource`、`createBuffer`、`createOscillator`。

### 合成方式（全部自行實作）
- 雜訊 buffer（每個 context 產生一次並快取）：白噪音 3 秒（`random()*2-1`）、粉紅 3.5 秒（Paul Kellet 濾波近似）、棕色 4 秒（白噪音漏積分）。為了循環無接縫，多產生 0.25 秒並以等功率交叉淡化疊回開頭（循環點接回連續的原始樣本），再峰值正規化到 0.9。`AudioBufferSourceNode.loop = true`，兩層用同一 buffer 時以隨機起點錯開。
- **白噪音**：白噪音 ×0.25 ＋ 粉紅 ×0.8 → 低通 5.5kHz（比純白噪音柔和）。
- **雨聲**：粉紅 → 高通 650Hz → 低通 6.5kHz 的「沙沙」雨幕；另以 `setTimer` 每 70–300ms 隨機排一個「滴答」：45ms 雜訊 burst（1ms 起音＋快速指數衰減，預先算好的共用 buffer）→ 帶通 1.5–4kHz（Q 1.2）→ 很小的增益（0.04–0.14），隨機 playbackRate。
- **海浪**：棕色雜訊 → 低通（500Hz ± 450Hz）＋少量粉紅「浪花」（低通 1.4kHz）→ swell gain（0.55 ± 0.47）。兩個 OscillatorNode LFO（約 0.08–0.11Hz 與 0.12–0.15Hz）經 GainNode 接到 swell 的 `gain` 與低通的 `frequency`；每 15–25 秒用 `setTargetAtTime` 讓 LFO 頻率 ±15% 緩慢漂移（不建立新節點）。
- 路徑：各聲音鏈 → 鏈輸出 gain（淡入／淡出用 `linearRampToValueAtTime`）→ master gain（= 音量 × **上限 0.6**；音量改變用 `setTargetAtTime`，時間常數 0.08 秒）→ destination。預設音量 0.35。切換種類：舊鏈 1.5 秒淡出、新鏈 1.5 秒淡入（交叉淡化）。

### 節點管理
- 每條鏈記錄自己建立的所有節點與計時器；淡出結束（`fade + 150ms` 的計時器）時所有 source／oscillator `stop()`、所有節點 `disconnect()`、清掉鏈的計時器。
- 雨滴：每組 3 個節點（source、bandpass、gain），`onended` 或保險計時器（任一先到）立即 disconnect；同時存在最多 8 組，淡出中不再排新雨滴。
- `unlock()` 時在手勢內播放 1 個樣本的靜音 buffer（舊版 iOS 解鎖技巧），250ms 後 disconnect。
- 測試以 fake context 模擬 20 分鐘雨聲（> 1000 個雨滴）：存活節點與計時器數量不增加；海浪 20 分鐘不建立任何新節點；停止後只剩 master。

### UI（`index.html`，`#speech-bar` 內、`#voice-panel` 下方的另一個 `<details>`）
- `#ambient-panel`（`#ambient-summary`「背景聲音」/ "Background sounds"，預設收合；沿用 `.voice-panel` 樣式）：
  - `#ambient-kind`（關閉／雨聲／海浪／白噪音），`#ambient-volume`（0–1 / 0.05，`#ambient-volume-value` 顯示百分比），`#ambient-tail`（不繼續／5／10／20 分鐘）＋ `#ambient-tail-hint`，`#btn-ambient`（「播放背景聲音」⇄「停止背景聲音」，`aria-pressed`），`#ambient-hint`（iPhone 說明），`#ambient-unsupported`（不支援時顯示）。
- 選單選項的文字由 JS 依介面語言重填（`ambient.kind.*`、`ambient.tail.*`）。
- **CSS 修正**：原本 `.voice-summary::before { transform: rotate(90deg) }` 讓「朗讀與聲音設定」的箭頭不論開合都朝下；改為 `.voice-panel[open] > .voice-summary::before`（兩個 details 共用）。

### 行為
- 頁面載入**永遠不出聲**、不建立 AudioContext（只還原選項與音量）。
- `#btn-ambient` 點擊：在播 → 1.5 秒淡出停止；沒在播 → 已選種類就 `unlock()` + `start()`，選「關閉」時提示先選種類。
- `#btn-play`（開始朗讀）點擊：若已選種類且背景聲音沒在播，同一個點擊內 `unlock()` + `start()`；已在播就只 `resume()`（處理 suspended／interrupted）；一律取消延長播放。`#btn-resume` 也會 `resume()` 既有 context。計時器、載入、選單 change 等非點擊路徑都不會建立 context（測試靜態檢查：`unlock(` 只出現在 `startAmbientFromGesture`，它只被 `onAmbientButton` 與 `playStory` 內的 `ambientWithStory` 呼叫，這兩者只綁在 click）。
- 在播時改種類 → 交叉淡化切換；改成「關閉」→ 停止。沒在播時改種類只存設定。
- 故事念完（speaker `ended`，且念的是故事不是試聽）：延長 > 0 → `scheduleTail(n)`，期滿 25 秒淡出；延長 = 0 → 4 秒淡出。淡出完成時 `#status` 顯示「背景聲音已淡出結束」。使用者按朗讀的「停止」不影響背景聲音。
- `resume()` 被瀏覽器拒絕時（例如 headless WebKit 沒有音訊裝置）：立即停止、按鈕回到「播放」，顯示「沒有啟動成功，請再點一次」。
- `pagehide` → `destroy()`（停止、清計時器、`close()` context）；回到頁面後要再點一次才會出聲。

### localStorage：獨立 key `bsm.ambient`（不併入 `bsm.settings`，舊的 settings 結構與測試不受影響）
| 欄位 | 預設 | 清理 |
| --- | --- | --- |
| `ambientKind` | `'off'` | 只接受 `off`/`rain`/`ocean`/`white` |
| `ambientVolume` | 0.35 | 數字夾限 0–1；非數字／null／布林 → 0.35 |
| `ambientTail` | 0 | 只接受 0／5／10／20（字串數字可），其他 → 0 |

### iOS / Safari 限制（未能完全解決，請實機確認）
- AudioContext 只能在使用者點擊時建立／恢復；第一次一定要點「播放背景聲音」或「開始朗讀」。
- 鎖定螢幕、切到其他 App、來電時，系統通常會暫停或中斷 Web Audio（`state` 變成 `suspended` 或 `interrupted`），回到頁面後不一定自動恢復；再點一次播放鍵或背景聲音按鈕會嘗試 `resume()`。背景中計時器也可能被延後，所以延長播放的「N 分鐘」在背景下不保證準時。
- 靜音（響鈴／靜音）開關：iOS 上 Web Audio **可能**會被靜音開關靜音（各 iOS 版本與 Safari 設定的行為不同，例如是否與 `<audio>`／語音朗讀一致並不確定）；本專案沒有做任何繞過，建議實機確認：若開了靜音開關卻聽不到背景聲音，請關閉靜音開關。
- 背景聲音與 speechSynthesis 同時播放時，iOS 是否會壓低（ducking）其中一個聲音依系統而定，未驗證。
- headless WebKit 測試環境中 `resume()` 會以 `InvalidStateError` 拒絕（沒有音訊輸出），所以瀏覽器煙霧測試用 stub 讓 `resume` 成功才走完整播放路徑；實際出聲品質（音色、音量平衡）只能由人耳在實機確認。

### 測試
- 新增 `tests/ambient.test.js`（28 項）：fake AudioContext（記錄節點、AudioParam 呼叫、state、resume/close、可推進 currentTime 並觸發 `onended`）＋ fake timer。涵蓋：未 unlock 不建立 context；unlock 同步建立並 resume；interrupted/suspended 再 resume；master 上限；三種聲音的節點（loop BufferSource、Biquad、Gain、海浪兩個 LFO → Gain → AudioParam）與淡入；切換時舊鏈淡出後 stop + disconnect；同種類 no-op、off/none；音量夾限與 `setTargetAtTime`；tail 只收 5/10/20、期滿前仍播、期滿淡出並停止、cancelTail／stop 取消；fadeOutAndStop；20 分鐘雨滴無洩漏、海浪無新節點、快速切換 60 次無殘留；不支援時 no-op；webkitAudioContext 後備；destroy；onChange；loop 接縫與峰值；粉紅／棕色比白噪音柔和；storage 預設與清理；靜態掃描（無 fetch／XHR／`new Audio(`／`<audio`／音檔副檔名／`import(`／URL／worklet；index.html 無 `<audio`、無 `media-src`、CSP 一字不差、script 順序）；i18n key；app.js 只在 click 內 unlock、啟動區不出聲、不支援時停用控制項、pagehide destroy、故事結束的處理。
- 以突變檢查確認測試有效：拿掉雨滴 gain 的 disconnect → 洩漏測試失敗；在非 click 路徑呼叫 unlock → 手勢測試失敗。
- 共 131 項全綠（`../bedtime-story-maker-report/read-aloud/test-output-b.txt`）。
- WebKit 煙霧測試（只連 127.0.0.1；360／375／390 × 淺色／深色）：載入與改選單時 AudioContext 建立數 0、點按鈕後 1；播放／切換／停止的狀態文字與按鈕文字正確；重新整理後還原「海浪」但不出聲；面板內可點元素最小 44px、文字最小 16px、無橫向溢出；pageerror／console error 0。假 speechSynthesis 念完故事：延長 0 → 「朗讀完畢。背景聲音會在幾秒內淡出。」約 4 秒後「背景聲音已淡出結束」；延長 5 → 「會再播 5 分鐘」且仍在播。移除 AudioContext 時四個控制項停用、顯示不支援說明，朗讀照常。

### 本階段未做
- 睡前模式、截圖重拍、README（之後階段）。

## 階段 C：睡前模式 — ✅ 完成（2026-12-06）

### UI（`index.html`）
- `#speech-bar` 內、四個朗讀按鈕下方：`.sleep-row` → `#btn-sleep-mode`（`.btn.btn--secondary.btn--sleep`，☾ 前綴，48px 高；「睡前模式」⇄「離開睡前模式」/ "Bedtime mode" ⇄ "Exit bedtime mode"，`aria-pressed`）、`#sleep-hint`（說明）、`#sleep-lock-hint`（自動鎖定提示，只在睡前模式開啟時顯示）。
- `</main>` 後：`#sleep-overlay`（全螢幕淡出圖層）內含 `#btn-sleep-wake`「輕點喚醒」/ "Tap to wake"（淡出中／全暗時才顯示；48px 高、16px 字、極淡琥珀色）。
- `js/sleepmode.js` 在 `ambient.js` 之後、`app.js` 之前載入。CSP、`<meta name="theme-color">` 原值都沒改。

### 狀態機 `js/sleepmode.js`（UMD，全域 `BSMSleepMode`，不碰 DOM）
```
off ─enable()→ dim ─onSpeechEnded()→ fading(level 1..4) ─計時→ dark(level 5)
                ▲ ←── wake() / onSpeechStart()（再播）/ onSpeechStop()（停止、錯誤）──┘
任何狀態 ─disable()→ off；destroy() 清計時器、釋放 wake lock、移除監聽
```
- `createSleepMode({setTimer, clearTimer, now, wakeLock, fadeSeconds, onChange})`，全部可注入。方法：`enable`、`disable`、`onSpeechEnded({tailMinutes, tailFadeSeconds})`、`onSpeechStart`、`onSpeechStop`、`onSpeechPause`、`wake`、`onChange`（回傳取消函式）、`getState`（`{mode, level, enabled, darkAt, wakeLock, reading}`）、`destroy`、`isWakeLockSupported`。通知帶 reason：`enable`／`disable`／`fade-start`／`step`／`dark`／`wake`／`restart`／`stop`。
- **淡出時間**：分 5 級，第 1 級立刻、最後一級（dark）正好在總長結束時。
  - 沒有背景聲音延長：總長 **25 秒**（`FADE_SECONDS`）。背景聲音本身照階段 B 在 4 秒內淡出。
  - 有延長（5／10／20 分鐘）：總長 = 剩餘延長時間 + 背景聲音淡出 25 秒（`TAIL_FADE_SECONDS` = `BSMAmbient.TAIL_FADE`），也就是**畫面正好在聲音淡出結束時全暗**（不早也不晚）。5 級平均分散在這段時間裡，畫面會慢慢越來越暗。
- 只有在 `dim` 狀態唸完故事才淡出；暫停不淡出；試聽唸完不淡出。
- 喚醒後回到 `dim`，**不會**自動再出聲；背景聲音的延長**不取消**（照原計畫淡出），要停可以按 `#btn-ambient`。

### App（`js/app.js`）只把狀態轉成 class／status／theme-color
- body class：`is-sleep-mode`（dim／fading／dark）、`sleep-fading`（fading／dark：圖層接住點擊並以 6 秒 transition 變暗）、`sleep-fade-1`…`sleep-fade-4`、`sleep-fade-end`（全暗，圖層 97% 黑）。沒有 inline style；只用 `classList`。
- `theme-color`：開啟時 JS 把 `content` 設成 `#05060d`（iOS 狀態列一起變暗），關閉時還原原本的值。
- `#status`：開啟／關閉、唸完時附加「畫面會慢慢變暗。」、全暗時「晚安，已淡出。輕點螢幕就能喚醒。」、喚醒時「已喚醒，畫面亮度還原了。」。背景聲音淡出完成的訊息若在全暗之後才到，會把兩句接起來，不會蓋掉晚安訊息。
- 喚醒：輕點畫面任何地方（`#sleep-overlay` 的 click；CSS 給 `cursor: pointer`，iOS 才會對 div 觸發 click）、按「輕點喚醒」、按鍵盤任意鍵（document keydown capture，`preventDefault` 以免同時觸發背後按鈕）。淡出中圖層蓋住整個頁面，所以輕點不會誤按到其他按鈕。喚醒後亮度**立即**還原（transition 只在 `sleep-fading` 時生效），焦點回到「開始朗讀」。全暗時焦點移到「輕點喚醒」。
- `#btn-play`／`#btn-resume`（click 內）→ `onSpeechStart()`：取消淡出並請求 wake lock。speaker `stopped`／`error` → `onSpeechStop()`；`paused` → `onSpeechPause()`；故事 `ended` → `sleepAfterStory()`（從 `ambient.getState().tail.endsAt` 算剩餘延長時間）。
- `pagehide` → `onSpeechStop()`：清淡出計時器、釋放 wake lock、回到 dim（狀態機保留，從 bfcache 返回時仍能用）。
- 重新整理：只還原「偏好開啟」（畫面變暗），**不出聲**、不建立 AudioContext、不請求 wake lock。

### localStorage：獨立 key `bsm.sleep`
| 欄位 | 預設 | 清理 |
| --- | --- | --- |
| `sleepMode` | `false` | 只有布林 `true` 算開啟；字串 `"true"`、1、壞 JSON、陣列 → `false` |

### 睡前模式配色（CSS 變數在 `body.is-sleep-mode` 上覆寫）
- 背景 `#04050b`→`#070912` 漸層（不放星星）、卡片 `#0b0d18`、正文暗琥珀 `#b4905c`（對卡片約 6:1）、次要字 `#9c7d52`（約 4.7:1）。主要按鈕改深棕底＋琥珀字，沒有發光陰影。插圖與月亮 `filter: brightness(0.3) sepia(0.6)`。`color-scheme: dark`。所有 animation 關閉。字級與觸控尺寸不變（正文 18px、按鈕 48px）。

### Wake Lock（選用，已實作）
- 有 `navigator.wakeLock` 時，在「開始朗讀」／「繼續」的 click 內 `request('screen')`；朗讀中與淡出中持有；暫停、停止、非睡前模式唸完、**淡出到全暗**、pagehide 時釋放，讓裝置照自己的「自動鎖定」設定熄屏。請求還沒回來就已不需要時，拿到後立刻釋放。
- 沒有支援、被拒絕（頁面不可見、省電模式）、同步丟例外：都安靜略過，其他功能照常。
- 頁面切到背景時瀏覽器會自動釋放 wake lock；回來後不會自動重新請求（需要手勢），下次按播放時才會。

### iOS / Safari 限制（未能完全解決，請實機確認）
- Screen Wake Lock 在 iOS Safari 16.4 之後才有；更舊的 iOS 沒有，螢幕會照「設定 › 螢幕顯示與亮度 › 自動鎖定」熄滅。主畫面 Web App（加入主畫面）模式下的 wake lock 在部分 iOS 版本曾有問題。
- 螢幕鎖定、切到其他 App 後，Web Speech 朗讀與 Web Audio 背景聲音通常會被暫停或中斷，計時器也會被延後；所以 UI 提示「螢幕自動鎖定後，朗讀與聲音可能會停止；可以在設定中把『自動鎖定』調長」。App 不嘗試繞過（不用隱藏影片、不用 `<audio>` 迴圈等技巧）。
- 淡出到全暗後 App 釋放 wake lock，之後由裝置自己熄屏／鎖定；此時若背景聲音還在播（延長尚未結束的情況不會發生，因為全暗 = 聲音淡出結束），鎖屏後的行為依 iOS 而定。
- 網頁無法調整螢幕實體亮度；「變暗」是用黑色半透明圖層與深色配色達成，OLED 螢幕上接近全黑時耗電也會降低。
- 淡出用 CSS transition（每級 6 秒）；開啟「減少動態效果」時沒有漸變，會一級一級直接變暗。

### 測試
- 新增 `tests/sleepmode.test.js`（18 項）：fake timer 驗證 enable→dim、唸完→fading 1..4→dark（無延長 25 秒整；有延長 5／10／20 分鐘時，在聲音淡出結束前 1ms 仍是 fading、結束時 dark）、`fadeDurationMs` 清理、wake 立即還原並清計時器、停止／重播取消淡出、暫停不淡出、非睡前模式唸完不淡出、disable 清計時器、destroy 清計時器／監聽／wake lock、onChange 取消訂閱與監聽者例外；wake lock mock（播放時請求、不重複請求、淡出中保留、全暗釋放、停止／暫停／非睡前模式唸完釋放、請求未完成就停止→拿到後立即釋放、不支援／拒絕／丟例外都不丟錯）；storage（`bsm.sleep`、預設關閉、只接受布林 true、壞資料）；靜態檢查（新 id、CSP 一字不差、無 inline style／on*、script 順序、theme-color 原值、i18n 中英、啟動區不出聲（無 unlock／start／play／onSpeechStart）、睡前相關函式不出聲、app.js 無 `.style.`／`setAttribute('style'`、pagehide、停止／暫停／重播的掛鉤、每個 class 都有 CSS、睡前區塊字級 ≥16px、喚醒按鈕 ≥44px、overlay 有 `cursor: pointer`、sleepmode.js 無網路／storage／DOM）。
- 共 149 項全綠（`../bedtime-story-maker-report/read-aloud/test-output-c.txt`）。
- WebKit 煙霧測試（375px 淺色系統主題、只連 127.0.0.1、假 speechSynthesis、假 wakeLock）：開啟後 body 為 `is-sleep-mode`、theme-color `#05060d`、正文 18px 琥珀色、無橫向溢出、所有文字 ≥16px；重新整理後仍為睡前模式且 wake lock 請求數 0；播放唸完 → `sleep-fade-1` → `-2` …，輕點畫面立即回到 dim；再播唸完約 25 秒後 `sleep-fade-end`、status「晚安，已淡出…」、wake lock 已釋放；按鍵喚醒；關閉後 class 清空、theme-color 還原 `#1b1440`；英文介面文字正確；頁面 console error 0（Playwright 截圖時注入樣式被 CSP 擋下的訊息除外）。

### 本階段未做
- 截圖重拍、README／CREDITS 更新（下一階段）。

## 階段 D1：README（中英）、CREDITS、NOTES 總整理 — ✅ 完成（2026-12-06）
- README 中英兩段：功能清單新增「朗讀與聲音設定」（語音選單、音高、句間停頓）、背景聲音、睡前模式；新增「iPhone / 手機使用提醒」小節；隱私小節補充新設定只存在本機、聲音全在本機產生、網路請求仍只有 AI；開發與測試不寫死測試數量；檔案表補 `js/ambient.js`、`js/sleepmode.js`。
- CREDITS：自製素材表加 `js/ambient.js`、`js/sleepmode.js`；新增「聲音 / Sound」一節（無音檔、Web Audio 即時合成、通用演算法自行實作、朗讀用裝置內建語音）。
- 只改文件；沒改程式、測試、截圖。
- 測試 149 項全綠（`../bedtime-story-maker-report/read-aloud/test-output-d1.txt`）。

## 階段 D2：重拍 iPhone 截圖（語音設定、背景聲音、睡前模式）— ✅ 完成（2026-12-06）

### `tools/shots.py` 擴充
- 預設輸出三處：`docs/screenshots/`（第一份）、`../bedtime-story-maker-report/shots/`、`../bedtime-story-maker-report/read-aloud/shots/`。開始前**只刪本腳本產生的檔案**（`iphone1[34]-(light|dark)-NN-*.png`、`metrics.json`、`METRICS.md`），其他檔案不動。
- 新場景（每個 iPhone 13／14 × light／dark 各一張）：`07-voice`（`#voice-panel` 展開、選「示範中文語音 A」）、`08-ambient`（`#ambient-panel` 展開、選雨聲＋10 分鐘，**不按播放**）、`09-sleep-dim`（按 `#btn-sleep-mode`）、`10-sleep-dark`（淡出到全暗，畫面捲到 `#status`「晚安，已淡出…」與「輕點喚醒」）、`11-voice-en`（英文介面、選 "Demo English Voice A"）。共 11 × 4 = **44 張**。
- **模擬（不是真實裝置）**：
  - 假語音：每個 context 用 Playwright `add_init_script` 注入假的 `speechSynthesis`／`SpeechSynthesisUtterance`（`FAKE_SPEECH_JS`），清單為虛構的「示範中文語音 A／B」(zh-TW)、"Demo English Voice A／B"(en-US)；speak() 不出聲，數毫秒後觸發 onstart／onend。repo 程式未改。
  - 快轉計時器：每頁 `page.clock.install()`（時間照常流動），`10-sleep-dark` 在睡前模式按「開始朗讀」後 `page.clock.run_for(240000)` 快轉（唸完＋25 秒淡出），再以真實時間等 7 秒讓 CSS transition 跑完。沒有呼叫 app 內部方法（`sleep` 實例本來就沒公開）。
  - 進入睡前流程前把背景聲音改回「關閉」，按播放時不會建立 AudioContext。
- 360／375／390 × 664 的寬度檢查也加上：英文語音面板、中文語音面板、背景聲音面板、睡前 dim、睡前全暗。
- METRICS.md 新增「模擬說明」「console 訊息分類」「睡前模式畫面的對比」三節。

### metrics 結果（WebKit 27.2、Playwright 1.65.3）
- `scrollWidth <= innerWidth`：全部 true（最大差 0px），含新面板與睡前 dim／全暗、360／375／390。
- 可點元素最小高度 44px（收藏 `.btn--small`），無寬度 < 44px；最小文字 16px。
- pageerror 0、console error 0；Playwright 截圖注入 style 被 CSP 拒絕 44 則（= 截圖數，工具副作用，另列）。假語音／假計時器注入沒有產生 CSP 訊息。非本機請求 0。
- 全暗畫面（97% 黑圖層）的文字對比刻意不達一般標準，已在 METRICS.md 說明；仍檢查溢出／高度／字級。
- **沒有修改 CSS**（metrics 沒發現新面板的問題）。

### 目測檢視
- `iphone13-light-07-voice`：面板展開，標籤「朗讀聲音（繁體中文故事）」、選單顯示「示範中文語音 A (zh-TW) · 本機」、iPhone 下載提示、試聽按鈕、音高 0.90、句間停頓 0.50 秒與段落停頓說明都完整，無截斷或重疊。
- `iphone14-dark-08-ambient`：深色配色正常；種類「雨聲」、音量 35%、「唸完後繼續播放」10 分鐘、說明文字、「播放背景聲音」按鈕、iPhone 提示都在框內。
- `iphone13-dark-09-sleep-dim`：暗琥珀配色，正文與按鈕可讀；「離開睡前模式」虛線框按鈕、說明與自動鎖定提示顯示，停用的暫停／繼續／停止較淡；版面沒壞。
- `iphone14-light-10-sleep-dark`：接近全黑，隱約可見「晚安，已淡出。輕點螢幕就能喚醒。」；「輕點喚醒」在底部。**觀察（未修改）**：喚醒按鈕背景透明，壓在頁尾文字（MIT 授權／原創聲明）上方，兩者都很暗但可看出疊字；若要更乾淨，可之後讓 `.sleep-wake` 有接近不透明的深色底。
- `iphone14-dark-11-voice-en`（加看）：英文選單文字較長，以省略號截斷（`text-overflow: ellipsis`，預期行為）。
- 截圖主角名字為「小花」；頁尾為既有的 MIT 授權行，沒有家人姓名或其他個資。

### 測試
- 149 項全綠（`../bedtime-story-maker-report/read-aloud/test-output-d2.txt`；個資掃描有執行、未 skip）。

## 階段 fix-wake：全暗畫面「輕點喚醒」與頁尾疊字 — ✅ 完成（2026-12-06）

### 問題
- 全暗（`body.sleep-fade-end`）時，固定在畫面底部的「輕點喚醒」（`.sleep-wake`，原本 `background: transparent`）剛好疊在頁尾（授權、原創聲明）上，兩行文字互相穿過。淺色／深色、iPhone 13／14、英文 "Tap to wake" 都一樣。修正前截圖：report `read-aloud/fix-wake/before-*.png`。

### 改了什麼（只改 CSS，JS 行為不變）
- `body.sleep-fading .site-footer, body.sleep-fade-end .site-footer { visibility: hidden; }`：淡出中按鈕就會出現，所以 fading 也藏。用 `visibility` 而不是 `display: none`，頁尾空間保留，`#status`「晚安，已淡出…」不會被擠到按鈕底下。喚醒時 app.js 會拿掉這兩個 class，頁尾自動回來。
- `.sleep-wake` 底色改成近乎不透明的深色 `rgba(5, 6, 13, 0.96)`（淡出中與全暗都適用）；文字與邊框維持原本的低對比暗琥珀，尺寸不變（≥48px 高、16px 字）。就算按鈕底下有其他文字也不會透出來；按鈕只是一顆比全暗背景略帶藍的暗色膠囊，畫面沒有變亮。
- 新規則都放在睡前模式區塊、`/* ---------- 提示 ---------- */` 之前（既有 CSS 切片測試涵蓋得到）。

### 測試
- `tests/sleepmode.test.js` 新增「css: wake button does not overlap footer text while fading / dark」：檢查 `body.sleep-fading`／`body.sleep-fade-end` 的 `.site-footer` 為 `visibility: hidden`、睡前區塊沒有對頁尾用 `display: none`、`.sleep-wake` 不是 `transparent`，底色 alpha ≥ 0.9 且 RGB 各 ≤ 32。用舊 CSS 跑會失敗（已確認）。
- `BSM_PRIVATE_BANNED=… npm test`：150 項，150 通過，0 skipped（私人名單掃描有實際執行）。輸出：report `read-aloud/test-output-fix-wake.txt`。

### `tools/shots.py`
- 新增 `WAKE_LAYOUT_JS` 佈局檢查，寫進 09-sleep-dim、10-sleep-dark 與 360／375／390 寬的 sleepDim／sleepDark 的 `wakeLayout`：取 `#btn-sleep-wake`、`.site-footer`、`#status` 的 getBoundingClientRect；頁尾可見（visibility≠hidden、display≠none、opacity≠0、面積>0）時不得與按鈕重疊，頁尾已 hidden 記為通過並記下 `footerHidden`；可見且非空的 `#status` 也不得與按鈕重疊。任一項失敗 → 寫完 metrics 後以 exit 1 結束。METRICS.md 加了這張表。
- 用舊 CSS 實跑驗證：4 張 10-sleep-dark 都判定與頁尾重疊並 exit 1；360–390 寬（未捲到 #status）在那次沒有判定重疊，但按鈕仍是透明底。
- 新增 `--only 09,10`：只重拍指定畫面，**不清除任何檔案**，各輸出目錄的 metrics.json／METRICS.md 以既有內容為底，只替換 09／10 與寬度情境的睡前畫面紀錄，並加「部分重拍」說明（時間、張數、該次 console／pageerror）。不加 `--only` 時行為和以前一樣。
- 新增 `--en-dark-out PATH`：另拍一張英文介面的全暗畫面（iPhone 14 淺色），不列入 11 畫面清單；紀錄放在 metrics 的 `extraRuns`。
- 本次執行：`venv-tools/bin/python tools/shots.py --only 09,10 --en-dark-out …/fix-wake/after-iphone14-light-10-sleep-dark-en.png`，exit 0；佈局檢查 15 項全部通過（全暗的情境頁尾都是 hidden，按鈕與 #status 都沒有重疊）；pageerror／console error 0／0；沒有被阻擋的非本機請求。

### 截圖
- 只覆蓋 09-sleep-dim、10-sleep-dark（iPhone 13／14 × 淺色／深色，8 張）到 `docs/screenshots/`、report `shots/`、report `read-aloud/shots/`。三個目錄的 01–08、11 已用 md5 比對確認沒有變動，每個目錄仍是 46 個檔案。
- 修正後 8 張另存 report `read-aloud/fix-wake/after-*.png`，英文全暗畫面 `after-iphone14-light-10-sleep-dark-en.png` 只放在那裡；`before-*` 沒動。

### 目測（after 的 10-sleep-dark：iPhone 14 淺色、iPhone 13 深色、iPhone 14 英文）
- 底部只剩「輕點喚醒」／"Tap to wake"，頁尾的授權與原創聲明在全暗時看不到，沒有疊字。
- 「晚安，已淡出。輕點螢幕就能喚醒。」（英文是兩行的 "Good night — faded out. Tap the screen to wake it."）在按鈕上方，與按鈕之間有明顯間距，沒有重疊。
- 整體亮度和修正前差不多：按鈕是比 97% 黑背景略帶藍的暗色膠囊，文字和邊框仍然很暗，沒有變亮。
- 09-sleep-dim 時按鈕不出現、頁尾照常可見，和以前一樣。

## 功能分支 feat/read-aloud-20261206 總覽

### 公開 repo 注意
- 此 repo **已公開**，GitHub Pages 從 `main` 發佈：合併到 main 等於上線。
- 功能開發一律在分支（本分支 `feat/read-aloud-20261206`）；**合併前需總管核過**。執行階段的代理不 commit、不 push、不開 PR、不切分支。

### 四項功能 → 檔案
| 功能 | 主要檔案 | UI（`index.html`） |
| --- | --- | --- |
| 語音選單 | `js/speech.js`（`filterVoices`、`findVoice`、`voiceId`、`createVoiceLoader`）、`js/app.js` | `#voice-panel` 內 `#voice-select`、`#btn-voice-test`、`#voice-none`、`#voice-hint` |
| 音高／句間與段落停頓 | `js/speech.js`（`createSpeaker` 的 `setPitch`／`setPause`、`splitChunks`） | `#speech-pitch`、`#speech-pause` |
| 背景聲音（雨聲／海浪／白噪音，Web Audio 合成） | `js/ambient.js`（`BSMAmbient`） | `#ambient-panel`：`#ambient-kind`、`#ambient-volume`、`#ambient-tail`、`#btn-ambient` |
| 睡前模式 | `js/sleepmode.js`（`BSMSleepMode` 狀態機）、`css/style.css`（`body.is-sleep-mode`、`sleep-fade-*`） | `#btn-sleep-mode`、`#sleep-overlay`、`#btn-sleep-wake` |
- 共用：`js/storage.js`（三個 key 的讀寫與清理）、`js/i18n.js`（中英字串）、`js/app.js`（綁定）。script 順序：…`speech.js` → `ambient.js` → `sleepmode.js` → `app.js`。

### localStorage key 一覽（皆 `bsm.` 前綴、只在本機）
| key | 欄位（預設） |
| --- | --- |
| `bsm.settings`（新增欄位） | `pitch`（0.9）、`pause`（0.5 秒）、`voiceZh`（`''` = 自動）、`voiceEn`（`''` = 自動） |
| `bsm.ambient` | `ambientKind`（`'off'`）、`ambientVolume`（0.35）、`ambientTail`（0；只接受 0／5／10／20） |
| `bsm.sleep` | `sleepMode`（`false`；只有布林 `true` 算開啟） |
- 清理規則見階段 A／B／C 各自的表格。舊資料缺欄位一律用預設。

### 測試檔
- 本分支新增：`tests/voice.test.js`（階段 A）、`tests/ambient.test.js`（階段 B）、`tests/sleepmode.test.js`（階段 C）。
- 本分支有修改：`tests/storage.test.js`（新欄位預設與清理）。
- 既有：`ai`、`app`、`i18n`、`kind`、`name`、`repetition`、`scan`、`speech`、`story` 等測試檔維持全過；個資掃描用 `BSM_PRIVATE_BANNED=… npm test`。
- 測試總數會增加，README 不寫死數字；各階段輸出在 `../bedtime-story-maker-report/read-aloud/test-output-*.txt`。

### iPhone Safari 限制總表（都沒有繞過，只寫明）
| 項目 | 現況／處理 |
| --- | --- |
| 手勢啟動 | 第一次 `speak()` 與 AudioContext 建立／`resume()` 都只在 click 內（「開始朗讀」「試聽」「播放背景聲音」「繼續」）；載入頁面永不出聲。句間停頓後的 `speak()` 由計時器呼叫，iOS 通常允許但不保證（備援：停頓設 0）。 |
| `voiceschanged` 不保證 | 輪詢備援 250ms × 12 次（約 3 秒），仍無則顯示提示並維持自動模式。新下載的語音通常要重新整理才出現。 |
| 鎖屏／切背景／來電 | Web Speech 與 Web Audio 通常被暫停或中斷（`suspended`／`interrupted`），回來不一定自動續播；再點播放會嘗試 `resume()`。`pagehide` 時背景聲音 `destroy()`。 |
| 靜音開關 | Web Audio 可能被靜音開關靜音，各 iOS 版本行為不一，未繞過。 |
| Wake Lock 支援度 | iOS Safari 16.4 之後才有；主畫面 Web App 模式部分版本有問題；不支援／被拒絕都安靜略過。切到背景會被自動釋放，下次按播放才重新請求。 |
| 背景中計時器延後 | 句間停頓、延長播放「N 分鐘」、睡前模式淡出計時在背景都可能延後，不保證準時。 |
| 語音與背景聲音同時播放 | iOS 是否 ducking 依系統而定，未驗證。 |
| 驗證範圍 | 分支 HEAD **只在模擬器**（Playwright WebKit，假 speechSynthesis／wakeLock、stub AudioContext resume）與單元測試驗證；**沒有真實 iPhone 實測**。 |

### 已知問題
- headless WebKit 沒有音訊裝置，`AudioContext.resume()` 會被拒絕；煙霧測試需 stub，音色與音量平衡未經人耳確認。
- `pitch` 在部分語音（尤其網路語音）可能被忽略。
- 網頁無法調整實體螢幕亮度，睡前模式的「變暗」是深色配色＋黑色半透明圖層。
- 開啟「減少動態效果」時淡出沒有漸變，會一級一級直接變暗。
- iPhone 截圖已在階段 D2 重拍（含新面板與睡前模式）；語音清單與全暗淡出是模擬（見階段 D2）。

### 待實機驗證清單（真實 iPhone Safari，建議也試「加入主畫面」模式）
- [ ] 語音選單：首次開啟能列出 zh-TW／en 語音；下載增強版／高品質語音並重新整理後會出現；選擇後重新整理仍保留。
- [ ] 句間停頓 > 0 時第二句之後能繼續念（計時器觸發的 `speak()` 沒被擋）。
- [ ] 音高變化聽得出來（本機語音）。
- [ ] 雨聲／海浪／白噪音實際音色、音量是否合適，有無爆音或循環接縫。
- [ ] 背景聲音與朗讀同時播放時的音量平衡、是否被 ducking。
- [ ] 靜音開關開／關時，朗讀與背景聲音各自是否出聲。
- [ ] 鎖屏、切 App、來電後回到頁面：狀態顯示是否正確，再按播放能否恢復。
- [ ] 延長播放 5／10／20 分鐘在螢幕亮著時是否準時淡出。
- [ ] 睡前模式：變暗配色、淡出到全暗、輕點喚醒；狀態列顏色（theme-color）跟著變暗。
- [ ] Wake Lock：朗讀中螢幕不熄滅；全暗後交還系統自動鎖定。
- [ ] 360–390px 寬實機無橫向溢出，按鈕好點、文字夠大，深色模式正常。
