# 截圖 metrics（自動產生：`tools/shots.py`）

- 時間（Asia/Taipei）：2026-12-06T12:43:57+08:00
- 瀏覽器：WebKit 27.2（Playwright 1.65.3）
- 截圖數：44

| 項目 | 結果 |
|---|---|
| scrollWidth ≤ innerWidth（全部） | ✅（最大差 0px） |
| 最小可點高度 | 44px（button）✅ |
| 寬度 < 44px 的可點元素 | 無 |
| 最小文字 | 16px（p#app-tagline.site-tagline）✅ |
| pageerror / console error | 0 / 0 |
| Web Speech 相關無害訊息 | 0 |
| Playwright 截圖注入 style 被 CSP 拒絕（工具副作用，非 app 錯誤） | 44 |
| 被阻擋的非本機請求 | 無 |
| 「輕點喚醒」不與可見頁尾／#status 重疊 | ✅（15 項） |

## 模擬說明（不是真實裝置行為）

- 07-voice、11-voice-en（以及所有 context）：headless WebKit 沒有 TTS 語音，以 Playwright add_init_script 注入假的 speechSynthesis／SpeechSynthesisUtterance；「示範中文語音 A／B」「Demo English Voice A／B」為虛構示意語音，語音清單為模擬。
- 03-playing：以頁面既有 class 模擬朗讀中外觀，不呼叫 speak()。
- 10-sleep-dark：在睡前模式按「開始朗讀」，假語音每句數毫秒就結束；以 page.clock.run_for 快轉頁面計時器（唸完 + 25 秒淡出），CSS transition 另以真實時間等 7 秒。
- 08-ambient：只展開面板、選「雨聲」與「10 分鐘」，不按播放、不建立 AudioContext（headless 無音訊裝置）。

## console 訊息分類

- **app 錯誤**：pageerror 與「非截圖期間」的 console error，上表計數，必須為 0。
- **Playwright 截圖副作用**：WebKit 每次 `page.screenshot()` 會注入自己的 `<style>`，被頁面 CSP（`style-src 'self'`）拒絕而產生 1 則 `Refused to apply a stylesheet`。只把截圖呼叫期間出現的這類訊息分開計數（應等於截圖張數），不是 app 的錯誤；CSP 未放寬、未使用 bypass_csp。
- 假語音與假計時器是 Playwright 的 init script／clock 注入，不受頁面 CSP 限制，未產生 CSP 訊息。

## 睡前模式畫面的對比

- 09-sleep-dim：刻意降低亮度的暗琥珀配色（正文對卡片約 6:1、次要字約 4.7:1），字級不變（≥16px）。
- 10-sleep-dark：全暗圖層為 97% 黑，底下的文字（含 #status「晚安，已淡出…」）與「輕點喚醒」按鈕**刻意很暗，不符合一般文字對比標準**（目的是讓孩子入睡、接近熄屏）；本表只檢查橫向溢出、可點高度與字級，不檢查對比。#status 文字記在 metrics.json 的 `sleepState.status`。

## 「輕點喚醒」佈局檢查（WAKE_LAYOUT_JS）

- 結果：✅ 全部通過（15 項；失敗：無）。
- 方法：取 `#btn-sleep-wake`、`.site-footer`、`#status` 的 getBoundingClientRect。頁尾可見（visibility≠hidden、display≠none、opacity≠0、面積>0）時不得與按鈕重疊；頁尾已 hidden 記為通過。可見且非空的 #status 也不得與按鈕重疊。任一項失敗時 shots.py 以非 0 結束。
- 「(en)」那列是英文介面的全暗畫面，截圖只存在 report 的 `read-aloud/fix-wake/`，不在 11 畫面清單內。

| 情境 | 按鈕可見 | 頁尾 | 與頁尾重疊 | 與 #status 重疊 | 結果 |
|---|---|---|---|---|---|
| iPhone 13 light · 09-sleep-dim | 否 | 可見 | 無 | 無 | ✅ |
| iPhone 13 light · 10-sleep-dark | 是 | hidden | 無 | 無 | ✅ |
| iPhone 13 dark · 09-sleep-dim | 否 | 可見 | 無 | 無 | ✅ |
| iPhone 13 dark · 10-sleep-dark | 是 | hidden | 無 | 無 | ✅ |
| iPhone 14 light · 09-sleep-dim | 否 | 可見 | 無 | 無 | ✅ |
| iPhone 14 light · 10-sleep-dark | 是 | hidden | 無 | 無 | ✅ |
| iPhone 14 dark · 09-sleep-dim | 否 | 可見 | 無 | 無 | ✅ |
| iPhone 14 dark · 10-sleep-dark | 是 | hidden | 無 | 無 | ✅ |
| 360×664 light · sleepDim | 否 | 可見 | 無 | 無 | ✅ |
| 360×664 light · sleepDark | 是 | hidden | 無 | 無 | ✅ |
| 375×664 light · sleepDim | 否 | 可見 | 無 | 無 | ✅ |
| 375×664 light · sleepDark | 是 | hidden | 無 | 無 | ✅ |
| 390×664 light · sleepDim | 否 | 可見 | 無 | 無 | ✅ |
| 390×664 light · sleepDark | 是 | hidden | 無 | 無 | ✅ |
| iPhone 14 light (en) · 10-sleep-dark-en | 是 | hidden | 無 | 無 | ✅ |

## 部分重拍

- 2026-12-06T13:45:37+08:00 以 `--only 09,10` 重拍 8 張（iphone13-dark-09-sleep-dim.png, iphone13-dark-10-sleep-dark.png, iphone13-light-09-sleep-dim.png, iphone13-light-10-sleep-dark.png, iphone14-dark-09-sleep-dim.png, iphone14-dark-10-sleep-dark.png, iphone14-light-09-sleep-dim.png, iphone14-light-10-sleep-dark.png）；其他畫面的 PNG 與紀錄沿用上次完整執行（2026-12-06T12:43:57+08:00）。
- 重拍時 pageerror / console error：0 / 0；Playwright 截圖 CSP 副作用：9。

## 各情境

| 情境 | innerWidth | scrollWidth | 最小高度 | 最小字級 |
|---|---|---|---|---|
| iPhone 13 light · 01-form | 390 | 390 | 48 | 16 |
| iPhone 13 light · 02-story | 390 | 390 | 48 | 16 |
| iPhone 13 light · 03-playing | 390 | 390 | 48 | 16 |
| iPhone 13 light · 04-favorites | 390 | 390 | 44 | 16 |
| iPhone 13 light · 05-english | 390 | 390 | 44 | 16 |
| iPhone 13 light · 06-ai | 390 | 390 | 44 | 16 |
| iPhone 13 light · 07-voice | 390 | 390 | 44 | 16 |
| iPhone 13 light · 08-ambient | 390 | 390 | 44 | 16 |
| iPhone 13 light · 11-voice-en | 390 | 390 | 44 | 16 |
| iPhone 13 light · 09-sleep-dim | 390 | 390 | 44 | 16 |
| iPhone 13 light · 10-sleep-dark | 390 | 390 | 44 | 16 |
| iPhone 13 dark · 01-form | 390 | 390 | 48 | 16 |
| iPhone 13 dark · 02-story | 390 | 390 | 48 | 16 |
| iPhone 13 dark · 03-playing | 390 | 390 | 48 | 16 |
| iPhone 13 dark · 04-favorites | 390 | 390 | 44 | 16 |
| iPhone 13 dark · 05-english | 390 | 390 | 44 | 16 |
| iPhone 13 dark · 06-ai | 390 | 390 | 44 | 16 |
| iPhone 13 dark · 07-voice | 390 | 390 | 44 | 16 |
| iPhone 13 dark · 08-ambient | 390 | 390 | 44 | 16 |
| iPhone 13 dark · 11-voice-en | 390 | 390 | 44 | 16 |
| iPhone 13 dark · 09-sleep-dim | 390 | 390 | 44 | 16 |
| iPhone 13 dark · 10-sleep-dark | 390 | 390 | 44 | 16 |
| iPhone 14 light · 01-form | 390 | 390 | 48 | 16 |
| iPhone 14 light · 02-story | 390 | 390 | 48 | 16 |
| iPhone 14 light · 03-playing | 390 | 390 | 48 | 16 |
| iPhone 14 light · 04-favorites | 390 | 390 | 44 | 16 |
| iPhone 14 light · 05-english | 390 | 390 | 44 | 16 |
| iPhone 14 light · 06-ai | 390 | 390 | 44 | 16 |
| iPhone 14 light · 07-voice | 390 | 390 | 44 | 16 |
| iPhone 14 light · 08-ambient | 390 | 390 | 44 | 16 |
| iPhone 14 light · 11-voice-en | 390 | 390 | 44 | 16 |
| iPhone 14 light · 09-sleep-dim | 390 | 390 | 44 | 16 |
| iPhone 14 light · 10-sleep-dark | 390 | 390 | 44 | 16 |
| iPhone 14 dark · 01-form | 390 | 390 | 48 | 16 |
| iPhone 14 dark · 02-story | 390 | 390 | 48 | 16 |
| iPhone 14 dark · 03-playing | 390 | 390 | 48 | 16 |
| iPhone 14 dark · 04-favorites | 390 | 390 | 44 | 16 |
| iPhone 14 dark · 05-english | 390 | 390 | 44 | 16 |
| iPhone 14 dark · 06-ai | 390 | 390 | 44 | 16 |
| iPhone 14 dark · 07-voice | 390 | 390 | 44 | 16 |
| iPhone 14 dark · 08-ambient | 390 | 390 | 44 | 16 |
| iPhone 14 dark · 11-voice-en | 390 | 390 | 44 | 16 |
| iPhone 14 dark · 09-sleep-dim | 390 | 390 | 44 | 16 |
| iPhone 14 dark · 10-sleep-dark | 390 | 390 | 44 | 16 |
| 360×664 light · form | 360 | 360 | 48 | 16 |
| 360×664 light · story+fav+aiOpen | 360 | 360 | 44 | 16 |
| 360×664 light · english | 360 | 360 | 44 | 16 |
| 360×664 light · english+voicePanel | 360 | 360 | 44 | 16 |
| 360×664 light · voicePanel | 360 | 360 | 44 | 16 |
| 360×664 light · ambientPanel | 360 | 360 | 44 | 16 |
| 360×664 light · sleepDim | 360 | 360 | 44 | 16 |
| 360×664 light · sleepDark | 360 | 360 | 44 | 16 |
| 375×664 light · form | 375 | 375 | 48 | 16 |
| 375×664 light · story+fav+aiOpen | 375 | 375 | 44 | 16 |
| 375×664 light · english | 375 | 375 | 44 | 16 |
| 375×664 light · english+voicePanel | 375 | 375 | 44 | 16 |
| 375×664 light · voicePanel | 375 | 375 | 44 | 16 |
| 375×664 light · ambientPanel | 375 | 375 | 44 | 16 |
| 375×664 light · sleepDim | 375 | 375 | 44 | 16 |
| 375×664 light · sleepDark | 375 | 375 | 44 | 16 |
| 390×664 light · form | 390 | 390 | 48 | 16 |
| 390×664 light · story+fav+aiOpen | 390 | 390 | 44 | 16 |
| 390×664 light · english | 390 | 390 | 44 | 16 |
| 390×664 light · english+voicePanel | 390 | 390 | 44 | 16 |
| 390×664 light · voicePanel | 390 | 390 | 44 | 16 |
| 390×664 light · ambientPanel | 390 | 390 | 44 | 16 |
| 390×664 light · sleepDim | 390 | 390 | 44 | 16 |
| 390×664 light · sleepDark | 390 | 390 | 44 | 16 |
