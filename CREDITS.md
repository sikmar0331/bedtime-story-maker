# Credits / 素材來源

**本專案沒有使用任何第三方素材。** This project uses **no third-party assets**.

- 沒有外部字型（只用系統字型堆疊）。No web fonts — system font stack only.
- 沒有現成圖示集、圖片、音檔。No icon sets, stock images or audio files.
- 沒有外部 CDN 或執行期相依套件。No CDN or runtime dependencies.

## 自製素材 / Original assets

| 素材 Asset | 檔案 File | 作者 Author | 授權 License |
|---|---|---|---|
| 故事句型、範本、角色（中文、英文） Story templates, sentences & characters (zh-TW / en) | `js/story-data.js` | sikmar0331 | MIT |
| 介面文字 UI strings | `js/i18n.js` | sikmar0331 | MIT |
| 背景聲音合成程式（雨聲、海浪、白噪音） Background sound synthesis (rain, ocean waves, white noise) | `js/ambient.js` | sikmar0331 | MIT |
| 睡前模式（變暗、淡出、喚醒） Bedtime mode (dim, fade-out, wake) | `js/sleepmode.js` | sikmar0331 | MIT |

## 聲音 / Sound

**本專案沒有任何音檔。** **This project contains no audio files.**

- 背景聲音（雨聲、海浪、白噪音）與其他聲音，全部由程式使用 Web Audio API 在瀏覽器裡即時合成，不是音檔，沒有使用任何錄音或取樣素材。
  Background sounds (rain, ocean waves, white noise) and any other sounds are all synthesized live in the browser by code using the Web Audio API. They are not audio files, and no recordings or samples of any kind are used.
- 使用的演算法（白／粉紅／棕色雜訊產生、濾波、慢速調變）都是公開的通用技術，由本專案自行實作（`js/ambient.js`）。
  The techniques used (white / pink / brown noise generation, filtering, slow modulation) are common, publicly known methods, implemented from scratch for this project (`js/ambient.js`).
- 朗讀使用的是使用者裝置／瀏覽器內建的語音（Web Speech API）。本專案不附帶任何語音、語音模型或音檔；能用哪些語音由你的作業系統與瀏覽器決定。
  Read-aloud uses the voices built into your own device / browser (Web Speech API). This project ships no voices, voice models or audio files; which voices are available depends on your operating system and browser.

## 自繪插圖 / Hand-drawn SVG illustrations

全部為手寫 SVG 原始碼繪製，每個檔案開頭都有作者與授權註解。
All drawn by hand as SVG source; each file starts with an author/license comment.

| 檔案 File | 用途 Purpose | 作者 Author | 授權 License |
|---|---|---|---|
| `assets/moon.svg` | 頁首月亮與網站圖示 Header moon & favicon | sikmar0331 | MIT |
| `assets/stars.svg` | 背景平鋪星空 Tiled starry background | sikmar0331 | MIT |
| `assets/hero-child.svg` | 主角：穿睡衣的小孩 Hero: child in pajamas | sikmar0331 | MIT |
| `assets/hero-animal.svg` | 主角：圓滾滾的小動物（通用／後備圖） Hero: round little animal (generic fallback) | sikmar0331 | MIT |
| `assets/hero-animal-bunny.svg` | 主角：小兔子 Hero: bunny | sikmar0331 | MIT |
| `assets/hero-animal-hedgehog.svg` | 主角：小刺蝟 Hero: hedgehog | sikmar0331 | MIT |
| `assets/hero-animal-fox.svg` | 主角：小狐狸 Hero: fox cub | sikmar0331 | MIT |
| `assets/hero-animal-bear.svg` | 主角：小熊 Hero: bear cub | sikmar0331 | MIT |
| `assets/hero-animal-raccoon.svg` | 主角：小浣熊 Hero: raccoon | sikmar0331 | MIT |
| `assets/hero-robot.svg` | 主角：胸前有月亮燈的小機器人 Hero: little robot with a moon light | sikmar0331 | MIT |
| `assets/hero-cloud.svg` | 主角：小雲朵 Hero: little cloud | sikmar0331 | MIT |
| `assets/hero-star.svg` | 主角：小星星 Hero: little star | sikmar0331 | MIT |
| `assets/place-forest.svg` | 地點插圖：夜晚森林 Place: forest at night | sikmar0331 | MIT |
| `assets/place-beach.svg` | 地點插圖：夜晚海邊 Place: seashore at night | sikmar0331 | MIT |
| `assets/place-space.svg` | 地點插圖：太空 Place: outer space | sikmar0331 | MIT |
| `assets/place-village.svg` | 地點插圖：夜晚山村 Place: mountain village at night | sikmar0331 | MIT |
| `assets/place-garden.svg` | 地點插圖：夜晚花園 Place: garden at night | sikmar0331 | MIT |
| `assets/place-snow.svg` | 地點插圖：夜晚雪地 Place: snowy hills at night | sikmar0331 | MIT |

「小動物」主角會依故事選中的種類顯示對應插圖（兔子／刺蝟／狐狸／熊／浣熊）；`hero-animal.svg` 保留作為通用／後備圖（例如 AI 寫的故事、表單預覽，或種類不明時）。
The "little animal" hero shows the picture that matches the animal chosen in the story (bunny / hedgehog / fox cub / bear cub / raccoon); `hero-animal.svg` stays as the generic fallback (AI stories, form preview, or an unknown kind).

所有故事角色皆為原創的描述性稱呼（例如「提燈螢火蟲」），不使用或模仿任何受版權保護的角色或作品。
All story characters are original, descriptive names (e.g. "the lantern firefly"); no copyrighted characters or works are used or imitated.

若日後加入第三方素材，必須在此列出：名稱、來源網址、授權。
If third-party assets are ever added, list each one here with its name, source URL and license.

Repository: https://github.com/sikmar0331/bedtime-story-maker
