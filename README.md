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
- **朗讀與聲音設定**（收在「朗讀與聲音設定」裡，預設收合）
  - **語音選單**：列出這台裝置上和故事語言相符的語音，可按「試聽」聽聽看；選擇會記在本機。沒選（「自動挑選（建議）」）時維持自動挑選。iPhone 可到「設定 › 輔助使用 › 朗讀內容 › 聲音」下載「增強版」或「高品質」語音，聲音會更自然（下載後通常要重新整理頁面才會出現在清單）。
  - **音高**：預設略低（0.9），聽起來比較柔和；可在 0.5–1.5 之間調整。
  - **句間停頓**：每句之間停一下（預設 0.5 秒，可調 0–3 秒）；段落之間會再多停一下（兩倍，最多 4 秒）。
- **背景聲音**：雨聲、海浪、白噪音。**全部在瀏覽器裡由 Web Audio 即時合成，沒有任何音檔**。可調音量；「唸完後繼續播放」可選不繼續或 5／10／20 分鐘，時間到後慢慢淡出。
- **睡前模式**：按「睡前模式」讓畫面變暗；在睡前模式下唸完故事，聲音與畫面會慢慢淡出到全暗。輕點畫面（或按「輕點喚醒」）就會恢復亮度，不會自動再出聲。支援時，朗讀中會暫時讓螢幕保持亮著（Screen Wake Lock），淡出結束後就交還給裝置自己的自動鎖定。
- **收藏**：把故事加入收藏，可列表、重新打開、單筆刪除或全部清空。收藏只存在你這台裝置的瀏覽器裡。
- **雙語介面**：介面以繁體中文為主，可切換成英文；「故事語言」預設跟隨介面，也可以單獨選擇（例如英文介面、中文故事）。
- **選用：AI 寫故事**（**預設關閉**）
  - 需要你自己填入自己的 xAI API 金鑰；本專案**不內建任何金鑰**。
  - 金鑰只存在這個瀏覽器的本機儲存空間，可隨時按「清除金鑰」刪除。
  - 只有在你開啟這個功能、填好金鑰並按下「用 AI 寫」時，才會向 `api.x.ai` 送出請求；這會使用你自己的額度，可能產生費用。
  - AI 產生的內容請家長先看過再讀給孩子聽。

### iPhone / 手機使用提醒

- **聲音要點一下按鈕才會出聲**：瀏覽器規定網頁不能自己開始播放聲音，所以第一次要按「開始朗讀」、「試聽」或「播放背景聲音」。打開頁面時不會出聲。
- **鎖定螢幕或切到其他 App 後**，朗讀與背景聲音可能會被系統暫停或中斷，回來後不一定會自動繼續；再按一次播放就好。在背景時計時（例如「繼續播放 N 分鐘」）也可能會延後。
- **螢幕自動鎖定**：如果螢幕太快熄滅，可以到「設定 › 螢幕顯示與亮度 › 自動鎖定」把時間調長。
- **靜音開關**：手機側邊的靜音開關可能會讓網頁聲音也沒有聲音；如果聽不到，請先確認靜音開關。
- **保持螢幕亮著（Wake Lock）**需要較新的 iOS Safari；較舊的版本沒有這個功能，螢幕會照系統設定熄滅，其他功能照常。
- 以上行為依 iOS 版本與設定可能不同，**請在自己的手機上實際確認**。這個專案目前只在模擬器（桌面上的 WebKit 瀏覽器引擎）和單元測試中驗證過，還沒有在真實 iPhone 上實測。

### 隱私

- 沒有帳號、沒有伺服器、沒有後端資料庫。
- 收藏、設定，以及（如果你自己填了的話）API 金鑰，都只存在**這個瀏覽器的 localStorage**，key 都以 `bsm.` 開頭。清除瀏覽器網站資料就會一併刪除。
- 朗讀與聲音的設定（所選語音、音高、停頓、背景聲音種類／音量／延長時間、睡前模式偏好）也一樣只存在本機 localStorage（`bsm.` 開頭），不會傳到任何地方。
- 朗讀使用裝置內建的語音，背景聲音由瀏覽器在本機即時合成，都不需要下載音檔，也不會上傳任何聲音或文字。
- 網路請求仍然只有一種情況：你自己啟用 AI 並按下「用 AI 寫」時，才會連到 xAI（`api.x.ai`）。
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

**系統需求**：現代的行動或桌面瀏覽器。朗讀功能需要瀏覽器支援 Web Speech API（語音的種類與品質依作業系統而定）；背景聲音需要 Web Audio API。不支援時會顯示提示，其他功能照常使用。

### 開發與測試

需要 Node.js 18 以上。專案**沒有任何相依套件**，測試只使用 Node 內建的 test runner：

```sh
npm test
```

執行 `npm test` 會跑完全部測試（數量會隨功能增加）。測試不會連到任何外部網路服務：AI 相關測試使用假的 fetch，朗讀與背景聲音的測試使用模擬的語音合成與 AudioContext，不會真的出聲。

主要檔案：

| 路徑 | 說明 |
|---|---|
| `index.html` | 頁面 |
| `css/style.css` | 夜空風格樣式、深色模式 |
| `js/story-data.js` | 原創故事素材（中、英） |
| `js/story.js` | 故事組裝（固定種子的亂數，可重現） |
| `js/i18n.js` | 介面文字（繁中 / 英文） |
| `js/storage.js` | 收藏與設定（localStorage） |
| `js/speech.js` | 朗讀（語音選單、音高、句間停頓） |
| `js/ambient.js` | 背景聲音（Web Audio 即時合成雨聲、海浪、白噪音） |
| `js/sleepmode.js` | 睡前模式（變暗、淡出、喚醒的狀態機） |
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
- **Read-aloud & sound settings** (tucked into a collapsed "Read-aloud & sound settings" section)
  - **Voice picker**: lists the voices on this device that match the story language, with a "Preview" button; your choice is remembered on this device. If you don't pick one ("Automatic (recommended)"), a voice is still chosen automatically. On iPhone, you can download Enhanced or Premium voices in Settings › Accessibility › Spoken Content › Voices for a more natural sound (you usually need to reload the page before they show up).
  - **Pitch**: slightly lower by default (0.9) for a softer sound; adjustable from 0.5 to 1.5.
  - **Pauses**: a short pause between sentences (0.5 s by default, adjustable from 0 to 3 s), and a longer one between paragraphs (twice as long, up to 4 s).
- **Background sounds**: rain, ocean waves and white noise. **All of them are synthesized live in the browser with Web Audio — there are no audio files at all.** Adjustable volume; "Keep playing after the story" can be off or 5 / 10 / 20 minutes, after which the sound fades out slowly.
- **Bedtime mode**: press "Bedtime mode" to dim the screen. When a story finishes in bedtime mode, the sound and the screen fade out slowly until the screen is dark. Tap anywhere (or "Tap to wake") to bring the brightness back — no sound starts again on its own. Where supported, the screen is kept awake while reading (Screen Wake Lock) and handed back to the device's own auto-lock once the fade-out ends.
- **Favorites**: save, list, reopen, delete one, or clear all. Favorites stay in this browser on this device only.
- **Bilingual UI**: Traditional Chinese by default, switchable to English. The story language follows the UI by default but can be set separately (e.g. English UI, Chinese story).
- **Optional: AI story writing** (**off by default**)
  - You bring your own xAI API key. **No key is bundled** with this project.
  - The key is stored only in this browser's local storage and can be removed any time with "Clear key".
  - A request is sent to `api.x.ai` only after you turn the feature on, enter a key, and press "Write with AI". It uses your own quota and may cost money.
  - Please read AI-generated stories yourself before reading them to a child.

### Tips for iPhone and other phones

- **Sound starts only after you tap a button**: browsers don't let a web page start playing sound by itself, so the first time you need to press "Read aloud", "Preview" or "Play background sound". Opening the page is always silent.
- **After locking the screen or switching to another app**, reading and background sounds may be paused or interrupted by the system and may not continue on their own when you come back; just press play again. Timers (such as "keep playing for N minutes") may also run late while the page is in the background.
- **Screen auto-lock**: if the screen turns off too soon, set Settings › Display & Brightness › Auto-Lock to a longer time.
- **Silent switch**: the ring/silent switch on the side of the phone may also mute web page audio; if you hear nothing, check that switch first.
- **Keeping the screen on (Wake Lock)** needs a recent version of iOS Safari. Older versions don't have it, so the screen turns off according to your system settings; everything else still works.
- All of this can differ between iOS versions and settings, so **please check it on your own phone**. So far this project has only been checked in a simulator (the WebKit browser engine on a desktop) and with unit tests, not on a real iPhone.

### Privacy

- No accounts, no server, no backend database.
- Favorites, settings, and (only if you enter one) your API key live only in **this browser's localStorage**, under keys prefixed with `bsm.`. Clearing the site's data removes them.
- The read-aloud and sound settings (chosen voice, pitch, pauses, background sound type / volume / keep-playing time, bedtime-mode preference) are also stored only in local storage on this device (prefixed with `bsm.`) and are never sent anywhere.
- Speech uses the voices built into your device, and background sounds are synthesized locally by the browser — nothing is downloaded as audio, and no sound or text is uploaded.
- There is still only one kind of network request: when you turn on AI yourself and press "Write with AI", the page connects to xAI (`api.x.ai`).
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

**Requirements**: a modern mobile or desktop browser. Read-aloud needs Web Speech API support (available voices depend on your operating system), and background sounds need the Web Audio API. If either is missing, a notice is shown and everything else still works.

### Development & tests

Requires Node.js 18 or newer. There are **no dependencies**; tests use only Node's built-in test runner:

```sh
npm test
```

Running `npm test` runs the whole suite (the number of tests grows with new features). Tests never contact any external service: AI tests use a fake `fetch`, and the read-aloud and background-sound tests use mocked speech synthesis and a fake AudioContext, so nothing actually plays.

See the file table in the Chinese section above for the project layout (it now also lists `js/ambient.js` for background sounds and `js/sleepmode.js` for bedtime mode).

### License

[MIT License](LICENSE), © 2026 sikmar0331. Asset details are in [CREDITS.md](CREDITS.md).
