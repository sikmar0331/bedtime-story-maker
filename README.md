# 睡前故事產生器 · Bedtime Story Maker

> 中文在前，English below — [跳到英文版 / Jump to English](#english)

---

## 中文

### 這是什麼

一個**手機優先**的靜態網頁小工具：家長選好主角名字、主角類型、地點、寓意和長度，就能組出一篇溫柔的**原創**睡前故事。可以用瀏覽器內建的語音朗讀，也可以把喜歡的故事收藏起來，下次再讀。

純 HTML / CSS / JavaScript，**不需要建置、不需要帳號、沒有後端**。

### 原創聲明

- 所有故事句型、範本、角色與插圖都是本專案**自行創作**的。
- 不使用、也不模仿任何受版權保護的角色、作品或名稱；不改寫任何現成繪本或童話的原文與情節。
- 故事裡的配角都用描述性的自創稱呼（例如「提燈螢火蟲」「慢吞吞的老石龜」），不是任何既有作品裡的角色。
- 插圖全部是手繪 SVG，沒有使用任何圖示集或現成圖片。詳見 [CREDITS.md](CREDITS.md)。

### 功能

- **故事設定**
  - 主角名字：自由輸入（最多 20 字），空白時使用「小明」／"Mia"。
  - 主角類型 5 種：小孩、小動物、機器人、小雲朵、小星星。
  - 地點 6 個：森林、海邊、太空、山村、花園、雪地。
  - 寓意 6 種：勇氣、分享、誠實、善良、耐心、感恩。
  - 長度：短（5 段）／中（8 段）／長（12 段）。
- **再來一篇**：同樣的設定，換一個故事編號，產生不同的故事。
- **可重現的故事編號**：每篇故事的編號與設定會寫在網址 `#` 後面，重新整理或分享連結都能讀到同一篇。**名字不會放進網址**（打開時會用預設名字或你輸入的名字）。
- **朗讀**：使用瀏覽器內建的 Web Speech API，支援繁體中文（zh-TW）與英文；可開始／暫停／繼續／停止，語速可在 0.7–1.2 之間調整。正在讀的段落會輕輕標示出來。
- **收藏**：把故事加入收藏，可列表、重新打開、單筆刪除或全部清空。收藏只存在你這台裝置的瀏覽器裡。
- **雙語介面**：介面以繁體中文為主，可切換成英文；「故事語言」預設跟隨介面，也可以單獨選擇（例如英文介面、中文故事）。
- **選用：AI 寫故事**（**預設關閉**）
  - 需要你自己填入自己的 xAI API 金鑰；本專案**不內建任何金鑰**。
  - 金鑰只存在這個瀏覽器的本機儲存空間，可隨時按「清除金鑰」刪除。
  - 只有在你開啟這個功能、填好金鑰並按下「用 AI 寫」時，才會向 `api.x.ai` 送出請求；這會使用你自己的額度，可能產生費用。
  - AI 產生的內容請家長先看過再讀給孩子聽。

### 隱私

- 沒有帳號、沒有伺服器、沒有後端資料庫。
- 收藏、設定，以及（如果你自己填了的話）API 金鑰，都只存在**這個瀏覽器的 localStorage**，key 都以 `bsm.` 開頭。清除瀏覽器網站資料就會一併刪除。
- **請不要在公用或共用裝置上輸入 API 金鑰。**
- 沒有任何追蹤或分析程式；不抓取遠端圖片；不載入外部字型或 CDN。頁面的 Content Security Policy 只允許載入本站資源，以及（啟用 AI 時）連線到 `api.x.ai`。

### 如何使用

1. 用 `git clone` 或下載 ZIP 取得這個專案。
2. 擇一開啟：
   - 在專案資料夾執行本機伺服器，再用瀏覽器打開 `localhost:8000`：
     ```sh
     python3 -m http.server 8000
     ```
   - 或直接用瀏覽器打開 `index.html`。
3. 輸入名字（例如「小花」）、選好類型、地點、寓意和長度，按「產生故事」。

本專案是純靜態網頁，**可部署於 GitHub Pages** 或任何靜態網站主機，不需要建置步驟。

**系統需求**：現代的行動或桌面瀏覽器。朗讀功能需要瀏覽器支援 Web Speech API（語音的種類與品質依作業系統而定）；不支援時會顯示提示，其他功能照常使用。

### 開發與測試

需要 Node.js 18 以上。專案**沒有任何相依套件**，測試只使用 Node 內建的 test runner：

```sh
npm test
```

測試不會連到任何外部網路服務（AI 相關測試使用假的 fetch）。

主要檔案：

| 路徑 | 說明 |
|---|---|
| `index.html` | 頁面 |
| `css/style.css` | 夜空風格樣式、深色模式 |
| `js/story-data.js` | 原創故事素材（中、英） |
| `js/story.js` | 故事組裝（固定種子的亂數，可重現） |
| `js/i18n.js` | 介面文字（繁中 / 英文） |
| `js/storage.js` | 收藏與設定（localStorage） |
| `js/speech.js` | 朗讀 |
| `js/ai.js` | 選用的 AI 寫故事 |
| `js/app.js` | 介面綁定 |
| `assets/` | 自繪 SVG 插圖 |
| `tests/` | 測試 |

### 授權

[MIT License](LICENSE)，© 2026 sikmar0331。素材說明見 [CREDITS.md](CREDITS.md)。

---

<a id="english"></a>

## English

### What is this?

A **mobile-first**, static web page for parents: pick a hero name, hero type, place, gentle lesson and length, and it puts together a calm, **original** bedtime story. Stories can be read aloud with the browser's built-in speech, and you can save favorites to read again later.

Plain HTML / CSS / JavaScript — **no build step, no account, no backend**.

### Originality

- All story sentences, templates, characters and illustrations were **created for this project**.
- No copyrighted characters, works or names are used or imitated, and no existing picture book or fairy tale is retold or adapted.
- Supporting characters have original, descriptive names (such as "the lantern firefly" or "a slow old tortoise with moss growing on its shell"), not characters from any existing work.
- All illustrations are hand-made SVGs; no icon sets or stock images. See [CREDITS.md](CREDITS.md).

### Features

- **Story options**
  - Hero name: free text (up to 20 characters); defaults to "Mia" / 「小明」 when empty.
  - 5 hero types: child, little animal, robot, little cloud, little star.
  - 6 places: forest, seashore, outer space, mountain village, garden, snowy hills.
  - 6 lessons: courage, sharing, honesty, kindness, patience, gratitude.
  - Length: short (5 paragraphs) / medium (8) / long (12).
- **Another one**: same options, new story number, different story.
- **Reproducible story numbers**: the story number and options are stored after the `#` in the URL, so reloading or sharing the link brings back the same story. **The hero's name is never put in the URL.**
- **Read aloud** with the Web Speech API in Traditional Chinese (zh-TW) or English: play / pause / resume / stop, with a speed slider from 0.7 to 1.2. The paragraph being read is gently highlighted.
- **Favorites**: save, list, reopen, delete one, or clear all. Favorites stay in this browser on this device only.
- **Bilingual UI**: Traditional Chinese by default, switchable to English. The story language follows the UI by default but can be set separately (e.g. English UI, Chinese story).
- **Optional: AI story writing** (**off by default**)
  - You bring your own xAI API key. **No key is bundled** with this project.
  - The key is stored only in this browser's local storage and can be removed any time with "Clear key".
  - A request is sent to `api.x.ai` only after you turn the feature on, enter a key, and press "Write with AI". It uses your own quota and may cost money.
  - Please read AI-generated stories yourself before reading them to a child.

### Privacy

- No accounts, no server, no backend database.
- Favorites, settings, and (only if you enter one) your API key live only in **this browser's localStorage**, under keys prefixed with `bsm.`. Clearing the site's data removes them.
- **Don't enter an API key on a public or shared device.**
- No tracking or analytics, no remote images, no external fonts or CDNs. The page's Content Security Policy only allows this site's own files, plus a connection to `api.x.ai` when AI is used.

### How to use

1. `git clone` the repository or download it as a ZIP.
2. Either:
   - start a local server in the project folder and open `localhost:8000` in your browser:
     ```sh
     python3 -m http.server 8000
     ```
   - or simply open `index.html` in your browser.
3. Type a name (for example "Leo"), choose the options, and press "Make a story".

Since it is a fully static site, it **can be deployed to GitHub Pages** or any static host with no build step.

**Requirements**: a modern mobile or desktop browser. Read-aloud needs Web Speech API support (available voices depend on your operating system); if it's missing, a notice is shown and everything else still works.

### Development & tests

Requires Node.js 18 or newer. There are **no dependencies**; tests use only Node's built-in test runner:

```sh
npm test
```

Tests never contact any external service (AI tests use a fake `fetch`).

See the file table in the Chinese section above for the project layout.

### License

[MIT License](LICENSE), © 2026 sikmar0331. Asset details are in [CREDITS.md](CREDITS.md).
