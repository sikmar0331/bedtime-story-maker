'use strict';
// 階段 A：語音選單（filterVoices / 載入器 / 還原）、音高、句間停頓
const test = require('node:test');
const assert = require('node:assert/strict');
const Speech = require('../js/speech.js');
const Storage = require('../js/storage.js');

// ----- fake timer（可手動推進）-----
function createClock() {
  let now = 0;
  let seq = 0;
  const timers = new Map();
  return {
    setTimeout(fn, ms) { const id = ++seq; timers.set(id, { fn, at: now + (ms || 0) }); return id; },
    clearTimeout(id) { timers.delete(id); },
    pending() { return timers.size; },
    advance(ms) {
      const end = now + ms;
      for (;;) {
        let next = null;
        for (const [id, t] of timers) if (t.at <= end && (!next || t.at < next[1].at)) next = [id, t];
        if (!next) break;
        timers.delete(next[0]);
        now = next[1].at;
        next[1].fn();
      }
      now = end;
    }
  };
}

// ----- fake speechSynthesis -----
function createFakeSynth(initialVoices, { withEvents = true } = {}) {
  let voices = initialVoices || [];
  const listeners = [];
  const spoken = [];
  class FakeUtterance {
    constructor(text) { this.text = text; this.lang = ''; this.rate = 1; this.pitch = 1; this.voice = null; this.onend = null; this.onerror = null; }
  }
  const synth = {
    speak(u) { spoken.push(u); },
    pause() {}, resume() {},
    cancel() { const last = spoken[spoken.length - 1]; if (last && last.onerror) last.onerror({ error: 'canceled' }); },
    getVoices() { return voices; }
  };
  if (withEvents) {
    synth.addEventListener = (type, fn) => { if (type === 'voiceschanged') listeners.push(fn); };
    synth.removeEventListener = (type, fn) => { const i = listeners.indexOf(fn); if (i >= 0) listeners.splice(i, 1); };
  }
  return {
    synth, Utterance: FakeUtterance, spoken,
    setVoices(v) { voices = v; },
    fire() { listeners.forEach((fn) => fn({ type: 'voiceschanged' })); if (synth.onvoiceschanged) synth.onvoiceschanged({ type: 'voiceschanged' }); },
    listenerCount() { return listeners.length; },
    finishCurrent() { const u = spoken[spoken.length - 1]; u.onend && u.onend(); }
  };
}

const VOICES = [
  { name: 'Samantha', lang: 'en-US', voiceURI: 'com.apple.voice.compact.en-US.Samantha', localService: true },
  { name: 'Ting-Ting', lang: 'zh-CN', voiceURI: 'com.apple.voice.compact.zh-CN.Tingting', localService: true },
  { name: 'Daniel', lang: 'en-GB', voiceURI: 'com.apple.voice.compact.en-GB.Daniel', localService: true },
  { name: 'Sin-ji', lang: 'zh-HK', voiceURI: 'com.apple.voice.compact.zh-HK.Sinji', localService: true },
  { name: 'Mandarin Online', lang: 'cmn-CN', voiceURI: '', localService: false },
  { name: 'Mei-Jia', lang: 'zh-TW', voiceURI: 'com.apple.voice.compact.zh-TW.Meijia', localService: true },
  { name: 'Cantonese', lang: 'yue-HK', voiceURI: 'yue1' },
  { name: 'Mei-Jia Enhanced', lang: 'zh_TW', voiceURI: 'com.apple.voice.enhanced.zh-TW.Meijia', localService: true },
  { name: 'Amelie', lang: 'fr-CA', voiceURI: 'fr1' },
  { name: 'Karen', lang: 'en-AU', voiceURI: 'en-au-1' }
];

test('filterVoices zh: accepts zh-* / cmn-* / yue-*, zh-TW first, excludes English and others', () => {
  const zh = Speech.filterVoices(VOICES, 'zh-TW');
  const langs = zh.map((v) => v.lang);
  for (const l of ['zh-TW', 'zh_TW', 'zh-CN', 'zh-HK', 'cmn-CN', 'yue-HK']) assert.ok(langs.includes(l), l);
  assert.ok(!langs.some((l) => /^en|^fr/i.test(l)), 'no English / French');
  assert.equal(zh.length, 6);
  // zh-TW（兩個）排在最前面，且保留原順序
  assert.deepEqual(zh.slice(0, 2).map((v) => v.name), ['Mei-Jia', 'Mei-Jia Enhanced']);
  // 台灣之後：香港／粵語，再來大陸普通話
  assert.ok(langs.indexOf('zh-HK') < langs.indexOf('zh-CN'));
  // 'zh' 與 'zh-TW' 結果相同
  assert.deepEqual(Speech.filterVoices(VOICES, 'zh'), zh);
});

test('filterVoices en: accepts en-US / en-GB / en-AU, en-US first, excludes Chinese', () => {
  const en = Speech.filterVoices(VOICES, 'en-US');
  assert.deepEqual(en.map((v) => v.lang), ['en-US', 'en-GB', 'en-AU']);
  assert.deepEqual(Speech.filterVoices(VOICES, 'en'), en);
  assert.deepEqual(Speech.filterVoices(undefined, 'en'), []);
  assert.deepEqual(Speech.filterVoices([null, 5, { name: 'x' }], 'en'), []);
});

test('voiceId / findVoice: voiceURI preferred, name|lang fallback, missing → null', () => {
  assert.equal(Speech.voiceId(VOICES[0]), 'com.apple.voice.compact.en-US.Samantha');
  assert.equal(Speech.voiceId(VOICES[4]), 'Mandarin Online|cmn-CN');
  const zh = Speech.filterVoices(VOICES, 'zh-TW');
  assert.equal(Speech.findVoice(zh, 'com.apple.voice.enhanced.zh-TW.Meijia'), VOICES[7]);
  assert.equal(Speech.findVoice(zh, 'Mandarin Online|cmn-CN'), VOICES[4]);
  assert.equal(Speech.findVoice(zh, 'Ting-Ting|zh-CN'), VOICES[1], 'name|lang also matches when voiceURI exists');
  assert.equal(Speech.findVoice(zh, 'gone-voice'), null);
  assert.equal(Speech.findVoice(zh, ''), null);
  // 中文的選擇不會在英文清單中被找到
  assert.equal(Speech.findVoice(Speech.filterVoices(VOICES, 'en'), 'com.apple.voice.compact.zh-TW.Meijia'), null);
});

test('saved choice is restored from storage, and falls back to automatic when the voice is gone', () => {
  const store = Storage.createStore({ storage: Storage.createMemoryStorage() });
  store.saveSettings({ voiceZh: Speech.voiceId(VOICES[3]), voiceEn: 'no-longer-installed' });
  const s = store.getSettings();
  assert.equal(Speech.findVoice(Speech.filterVoices(VOICES, 'zh-TW'), s.voiceZh), VOICES[3]);
  const en = Speech.findVoice(Speech.filterVoices(VOICES, 'en'), s.voiceEn);
  assert.equal(en, null);
  // null → play() 自動挑選，不報錯
  const fake = createFakeSynth(VOICES);
  const sp = Speech.createSpeaker({ synth: fake.synth, Utterance: fake.Utterance });
  const r = sp.play('Hello.', { lang: 'en', voice: en });
  assert.equal(r.ok, true);
  assert.equal(fake.spoken[0].voice, VOICES[0], 'automatic pick = en-US');
  sp.stop();
  sp.play('你好。', { lang: 'zh-TW', voice: Speech.findVoice(Speech.filterVoices(VOICES, 'zh-TW'), s.voiceZh) });
  assert.equal(fake.spoken[fake.spoken.length - 1].voice, VOICES[3]);
});

test('play ignores a voice whose language does not match the story', () => {
  const fake = createFakeSynth(VOICES);
  const sp = Speech.createSpeaker({ synth: fake.synth, Utterance: fake.Utterance });
  sp.play('Hello.', { lang: 'en', voice: VOICES[5] /* zh-TW */ });
  assert.equal(fake.spoken[0].voice, VOICES[0]);
});

test('voice loader: empty at first, then voiceschanged fills the list', () => {
  const fake = createFakeSynth([]);
  const clock = createClock();
  const changes = [];
  let settled = null;
  const loader = Speech.createVoiceLoader({
    synth: fake.synth, setTimeout: clock.setTimeout, clearTimeout: clock.clearTimeout,
    onChange: (v) => changes.push(v.length), onSettled: (v) => { settled = v.length; }
  });
  assert.deepEqual(loader.start(), []);
  assert.equal(fake.listenerCount(), 1);
  assert.equal(clock.pending(), 1, 'poll scheduled as backup');
  fake.setVoices(VOICES);
  fake.fire();
  assert.deepEqual(changes, [VOICES.length]);
  assert.equal(settled, VOICES.length);
  assert.equal(loader.getVoices().length, VOICES.length);
  assert.equal(clock.pending(), 0, 'poll cancelled once voices arrived');
  // 之後清單變動（例如下載了新語音）也會通知
  fake.setVoices(VOICES.slice(0, 3));
  fake.fire();
  assert.deepEqual(changes, [VOICES.length, 3]);
  loader.stop();
  assert.equal(fake.listenerCount(), 0);
  fake.fire();
  assert.equal(changes.length, 2, 'no updates after stop');
});

test('voice loader: no event at all (iOS) → polling fallback loads the list', () => {
  const fake = createFakeSynth([], { withEvents: false });
  const clock = createClock();
  const changes = [];
  const loader = Speech.createVoiceLoader({
    synth: fake.synth, setTimeout: clock.setTimeout, clearTimeout: clock.clearTimeout,
    interval: 250, maxTries: 12, onChange: (v) => changes.push(v.length)
  });
  loader.start();
  assert.equal(typeof fake.synth.onvoiceschanged, 'function', 'onvoiceschanged compatibility');
  clock.advance(500);
  assert.deepEqual(changes, []);
  fake.setVoices(VOICES); // 出現了，但沒有任何事件
  clock.advance(250);
  assert.deepEqual(changes, [VOICES.length]);
  assert.equal(loader.isSettled(), true);
  assert.equal(clock.pending(), 0);
  loader.stop();
  assert.ok(!fake.synth.onvoiceschanged, 'handler removed on stop');
});

test('voice loader: gives up after about 3 seconds and reports settled with an empty list', () => {
  const fake = createFakeSynth([], { withEvents: false });
  const clock = createClock();
  let settled = null;
  const loader = Speech.createVoiceLoader({
    synth: fake.synth, setTimeout: clock.setTimeout, clearTimeout: clock.clearTimeout,
    onSettled: (v) => { settled = v; }
  });
  loader.start();
  clock.advance(2750);
  assert.equal(settled, null);
  clock.advance(250);
  assert.deepEqual(settled, []);
  assert.equal(clock.pending(), 0);
  // 已有清單時不排輪詢
  const fake2 = createFakeSynth(VOICES);
  const clock2 = createClock();
  const l2 = Speech.createVoiceLoader({ synth: fake2.synth, setTimeout: clock2.setTimeout, clearTimeout: clock2.clearTimeout });
  assert.equal(l2.start().length, VOICES.length);
  assert.equal(clock2.pending(), 0);
  assert.equal(l2.isSettled(), true);
  // 沒有 synth 也不會丟例外
  assert.doesNotThrow(() => Speech.createVoiceLoader({}).start());
});

test('pitch is applied to every utterance and clamped', () => {
  const fake = createFakeSynth([]);
  const sp = Speech.createSpeaker({ synth: fake.synth, Utterance: fake.Utterance });
  sp.play('A. B.', { lang: 'en', pitch: 0.9 });
  assert.equal(fake.spoken[0].pitch, 0.9);
  assert.equal(sp.setPitch(1.2), 1.2);
  fake.finishCurrent();
  assert.equal(fake.spoken[1].pitch, 1.2, 'setPitch applies to the next sentence');
  assert.equal(sp.setPitch(5), 1.5);
  assert.equal(sp.setPitch(0), 0.5);
  assert.equal(sp.setPitch('x'), 1);
  assert.equal(Speech.clampPitch(0.95), 0.95);
  assert.equal(Speech.DEFAULT_PITCH, 0.9);
  assert.equal(Speech.DEFAULT_PAUSE, 0.5);
});

test('splitChunks keeps paragraph indexes while splitSentences output is unchanged', () => {
  const items = ['', 'One. Two.', 'Three.', '…'];
  const chunks = Speech.splitChunks(items);
  assert.deepEqual(chunks.map((c) => c.text), Speech.splitSentences(items));
  assert.deepEqual(chunks.map((c) => c.group), [1, 1, 2]);
  assert.deepEqual(Speech.splitChunks('甲。乙。\n丙。').map((c) => c.group), [0, 0, 1]);
});

test('pause between sentences, longer at paragraph ends, nothing after the last one', () => {
  const fake = createFakeSynth([]);
  const clock = createClock();
  const progress = [];
  const sp = Speech.createSpeaker({ synth: fake.synth, Utterance: fake.Utterance, setTimeout: clock.setTimeout, clearTimeout: clock.clearTimeout, onProgress: (i) => progress.push(i) });
  sp.play(['Title.', 'One. Two.', 'Three.'], { lang: 'en', pause: 0.5 });
  assert.deepEqual(sp.getQueue(), ['Title.', 'One.', 'Two.', 'Three.']);
  // Title 是段落（項目）結尾 → 1000ms
  fake.finishCurrent();
  assert.equal(fake.spoken.length, 1);
  assert.equal(sp.getState(), 'playing');
  clock.advance(999);
  assert.equal(fake.spoken.length, 1);
  clock.advance(1);
  assert.equal(fake.spoken[1].text, 'One.');
  // One. → Two. 同段 → 500ms
  fake.finishCurrent();
  clock.advance(499);
  assert.equal(fake.spoken.length, 2);
  clock.advance(1);
  assert.equal(fake.spoken[2].text, 'Two.');
  // Two. 段落結尾 → 1000ms
  fake.finishCurrent();
  clock.advance(500);
  assert.equal(fake.spoken.length, 3);
  clock.advance(500);
  assert.equal(fake.spoken[3].text, 'Three.');
  fake.finishCurrent();
  assert.equal(sp.getState(), 'idle', 'last sentence ends immediately');
  assert.equal(clock.pending(), 0);
  assert.deepEqual(progress, [0, 1, 2, 3]);
});

test('paragraph pause is capped at 4 seconds; pause 0 sends the next sentence immediately', () => {
  assert.equal(Speech.pauseAfterMs(0.5, false), 500);
  assert.equal(Speech.pauseAfterMs(0.5, true), 1000);
  assert.equal(Speech.pauseAfterMs(3, false), 3000);
  assert.equal(Speech.pauseAfterMs(3, true), 4000);
  assert.equal(Speech.pauseAfterMs(99, false), 3000);
  assert.equal(Speech.pauseAfterMs(-1, true), 0);
  const fake = createFakeSynth([]);
  const clock = createClock();
  const sp = Speech.createSpeaker({ synth: fake.synth, Utterance: fake.Utterance, setTimeout: clock.setTimeout, clearTimeout: clock.clearTimeout });
  sp.play(['A.', 'B.'], { lang: 'en', pause: 0 });
  fake.finishCurrent();
  assert.equal(fake.spoken[1].text, 'B.');
  assert.equal(clock.pending(), 0);
});

test('stop during a pause cancels the timer and nothing more is spoken', () => {
  const fake = createFakeSynth([]);
  const clock = createClock();
  const sp = Speech.createSpeaker({ synth: fake.synth, Utterance: fake.Utterance, setTimeout: clock.setTimeout, clearTimeout: clock.clearTimeout });
  sp.play('A. B. C.', { lang: 'en', pause: 1 });
  fake.finishCurrent();
  assert.equal(clock.pending(), 1);
  assert.equal(sp.isWaiting(), true);
  assert.equal(sp.stop(), true);
  assert.equal(clock.pending(), 0, 'timer cleared');
  assert.equal(sp.isWaiting(), false);
  clock.advance(10000);
  assert.equal(fake.spoken.length, 1);
  assert.equal(sp.getState(), 'idle');
  // 新的 play 也會清掉上一輪的計時器
  sp.play('D. E.', { lang: 'en' });
  fake.finishCurrent();
  assert.equal(clock.pending(), 1);
  sp.play('F. G.', { lang: 'en' });
  assert.equal(clock.pending(), 0);
  clock.advance(10000);
  assert.equal(fake.spoken[fake.spoken.length - 1].text, 'F.');
});

test('pause during the gap holds the next sentence until resume', () => {
  const fake = createFakeSynth([]);
  const clock = createClock();
  const sp = Speech.createSpeaker({ synth: fake.synth, Utterance: fake.Utterance, setTimeout: clock.setTimeout, clearTimeout: clock.clearTimeout });
  sp.play('A. B. C.', { lang: 'en', pause: 0.5 });
  fake.finishCurrent();
  assert.equal(sp.pause(), true);
  clock.advance(5000);
  assert.equal(fake.spoken.length, 1, 'no new sentence while paused');
  assert.equal(sp.getState(), 'paused');
  assert.equal(sp.resume(), true);
  assert.equal(fake.spoken[1].text, 'B.', 'resume sends the next sentence');
  // 暫停後立刻在計時結束前 resume：計時照常結束才送下一句
  fake.finishCurrent();
  sp.pause();
  clock.advance(100);
  sp.resume();
  assert.equal(fake.spoken.length, 2);
  clock.advance(400);
  assert.equal(fake.spoken[2].text, 'C.');
  // 暫停中按停止 → 不再繼續
  sp.play('X. Y.', { lang: 'en', pause: 0.5 });
  fake.finishCurrent();
  sp.pause();
  clock.advance(1000);
  sp.stop();
  assert.equal(sp.resume(), false);
  clock.advance(1000);
  assert.equal(fake.spoken[fake.spoken.length - 1].text, 'X.');
});

test('setPause changes the next gap; errors clear a pending timer', () => {
  const fake = createFakeSynth([]);
  const clock = createClock();
  const errors = [];
  const sp = Speech.createSpeaker({ synth: fake.synth, Utterance: fake.Utterance, setTimeout: clock.setTimeout, clearTimeout: clock.clearTimeout, onError: (e) => errors.push(e) });
  assert.equal(sp.setPause(9), 3);
  sp.play('A. B. C.', { lang: 'en' });
  fake.finishCurrent();
  clock.advance(2999);
  assert.equal(fake.spoken.length, 1);
  clock.advance(1);
  assert.equal(fake.spoken.length, 2);
  sp.setPause(0.25);
  fake.finishCurrent();
  clock.advance(250);
  assert.equal(fake.spoken.length, 3);
  // 舊 utterance 的 onend 重複觸發不會多送
  fake.spoken[1].onend();
  assert.equal(clock.pending(), 0);
  fake.spoken[2].onerror({ error: 'synthesis-failed' });
  assert.deepEqual(errors, ['synthesis-failed']);
  assert.equal(sp.getState(), 'idle');
  assert.equal(clock.pending(), 0);
});
