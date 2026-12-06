'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const Speech = require('../js/speech.js');

// ----- fake Web Speech API -----
function createFake(voices) {
  const spoken = [];
  const log = [];
  class FakeUtterance {
    constructor(text) { this.text = text; this.lang = ''; this.rate = 1; this.voice = null; this.onend = null; this.onerror = null; }
  }
  const synth = {
    speaking: false,
    paused: false,
    speak(u) { spoken.push(u); this.speaking = true; log.push('speak'); },
    pause() { this.paused = true; log.push('pause'); },
    resume() { this.paused = false; log.push('resume'); },
    cancel() {
      log.push('cancel');
      const last = spoken[spoken.length - 1];
      this.speaking = false;
      // real browsers fire onerror('interrupted'/'canceled') or onend after cancel
      if (last && last.onerror) last.onerror({ error: 'canceled' });
      if (last && last.onend) last.onend();
    },
    getVoices() { return voices || []; }
  };
  return {
    synth, Utterance: FakeUtterance, spoken, log,
    finishCurrent() { const u = spoken[spoken.length - 1]; u.onend && u.onend(); }
  };
}

test('splitSentences: Chinese punctuation and quotes', () => {
  const s = Speech.splitSentences('小明笑了。「好了嗎？好了嗎？」月亮好圓！晚安……');
  assert.deepEqual(s, ['小明笑了。', '「好了嗎？', '好了嗎？」', '月亮好圓！', '晚安……']);
});

test('splitSentences: English sentences, abbreviation-free text, paragraphs array', () => {
  const s = Speech.splitSentences(['Mia smiled. "Is it time yet?" she asked… no, Mia asked!', 'Good night.']);
  assert.deepEqual(s, ['Mia smiled.', '"Is it time yet?"', 'she asked…', 'no, Mia asked!', 'Good night.']);
  assert.deepEqual(Speech.splitSentences(''), []);
  assert.deepEqual(Speech.splitSentences('   \n  '), []);
});

test('splitSentences: very long sentences are chunked under maxLen', () => {
  const long = '一'.repeat(50) + '，' + '二'.repeat(50) + '，' + '三'.repeat(50) + '。';
  const chunks = Speech.splitSentences(long, 60);
  assert.ok(chunks.length >= 3);
  for (const c of chunks) assert.ok(c.length <= 60, c.length);
  assert.equal(chunks.join(''), long);
  const noPunct = 'x'.repeat(300);
  for (const c of Speech.splitSentences(noPunct, 100)) assert.ok(c.length <= 100);
});

test('pickVoice prefers exact zh-TW, then related, then null', () => {
  const voices = [
    { name: 'A', lang: 'en-GB' },
    { name: 'B', lang: 'zh-CN' },
    { name: 'C', lang: 'zh_TW' },
    { name: 'D', lang: 'en-US' }
  ];
  assert.deepEqual(Speech.pickVoice(voices, 'zh-TW'), { voice: voices[2], exact: true });
  assert.deepEqual(Speech.pickVoice(voices, 'en-US'), { voice: voices[3], exact: true });
  assert.equal(Speech.pickVoice([voices[1]], 'zh-TW').voice, voices[1]);
  assert.equal(Speech.pickVoice([voices[1]], 'zh-TW').exact, false);
  assert.deepEqual(Speech.pickVoice([voices[0]], 'zh-TW'), { voice: null, exact: false });
  assert.deepEqual(Speech.pickVoice(undefined, 'en'), { voice: null, exact: false });
});

test('play speaks one chunk at a time, in order, then returns to idle', () => {
  const fake = createFake([{ name: 'zh', lang: 'zh-TW' }]);
  const states = [];
  const progress = [];
  const sp = Speech.createSpeaker({ synth: fake.synth, Utterance: fake.Utterance, onStateChange: (s, why) => states.push(s + (why ? ':' + why : '')), onProgress: (i, n) => progress.push(i + '/' + n) });
  assert.equal(sp.supported, true);
  const r = sp.play(['第一句。第二句。', '第三句。'], { lang: 'zh-TW', rate: 0.9 });
  assert.equal(r.ok, true);
  assert.equal(r.voiceFound, true);
  assert.equal(r.chunks, 3);
  assert.equal(sp.getState(), 'playing');
  assert.equal(fake.spoken.length, 1, 'only first chunk queued');
  assert.equal(fake.spoken[0].text, '第一句。');
  assert.equal(fake.spoken[0].lang, 'zh-TW');
  assert.equal(fake.spoken[0].rate, 0.9);
  fake.finishCurrent();
  assert.equal(fake.spoken[1].text, '第二句。');
  fake.finishCurrent();
  fake.finishCurrent();
  assert.equal(fake.spoken.length, 3);
  assert.equal(sp.getState(), 'idle');
  assert.equal(states[states.length - 1], 'idle:ended');
  assert.deepEqual(progress, ['0/3', '1/3', '2/3']);
});

test('pause / resume / stop state transitions', () => {
  const fake = createFake([]);
  const sp = Speech.createSpeaker({ synth: fake.synth, Utterance: fake.Utterance });
  assert.equal(sp.pause(), false, 'cannot pause when idle');
  assert.equal(sp.resume(), false);
  sp.play('One. Two. Three.', { lang: 'en' });
  assert.equal(sp.pause(), true);
  assert.equal(sp.getState(), 'paused');
  assert.equal(fake.synth.paused, true);
  assert.equal(sp.pause(), false, 'already paused');
  assert.equal(sp.resume(), true);
  assert.equal(sp.getState(), 'playing');
  assert.equal(sp.stop(), true);
  assert.equal(sp.getState(), 'idle');
  // cancel fired onend on the old utterance; it must not continue the queue
  assert.equal(fake.spoken.length, 1);
  assert.equal(sp.stop(), false, 'stopping again is a no-op');
});

test('stale callbacks after a new play() are ignored', () => {
  const fake = createFake([]);
  const sp = Speech.createSpeaker({ synth: fake.synth, Utterance: fake.Utterance });
  sp.play('A. B.', { lang: 'en' });
  const old = fake.spoken[0];
  sp.play('C. D.', { lang: 'en' });
  const countAfterSecondPlay = fake.spoken.length;
  old.onend();
  assert.equal(fake.spoken.length, countAfterSecondPlay);
  assert.equal(fake.spoken[fake.spoken.length - 1].text, 'C.');
});

test('rate is clamped to 0.7–1.2 and missing voice is reported', () => {
  const fake = createFake([]);
  const sp = Speech.createSpeaker({ synth: fake.synth, Utterance: fake.Utterance });
  const r = sp.play('Hello.', { lang: 'en', rate: 3 });
  assert.equal(r.voiceFound, false);
  assert.equal(fake.spoken[0].rate, 1.2);
  assert.equal(fake.spoken[0].lang, 'en-US');
  assert.equal(fake.spoken[0].voice, null);
  assert.equal(sp.setRate(0.1), 0.7);
  sp.stop();
  sp.play('Hi.', { lang: 'en', rate: 'abc' });
  assert.equal(fake.spoken[fake.spoken.length - 1].rate, 1);
});

test('real speech errors stop playback and are reported', () => {
  const fake = createFake([]);
  const errors = [];
  const sp = Speech.createSpeaker({ synth: fake.synth, Utterance: fake.Utterance, onError: (e) => errors.push(e) });
  sp.play('A. B.', { lang: 'en' });
  fake.spoken[0].onerror({ error: 'synthesis-failed' });
  assert.deepEqual(errors, ['synthesis-failed']);
  assert.equal(sp.getState(), 'idle');
});

test('unsupported environment: detection and graceful no-ops', () => {
  assert.equal(Speech.isSupported({}), false);
  assert.equal(Speech.isSupported({ speechSynthesis: {} }), false);
  const fake = createFake([]);
  assert.equal(Speech.isSupported({ speechSynthesis: fake.synth, SpeechSynthesisUtterance: fake.Utterance }), true);

  const sp = Speech.createSpeaker({ synth: null, Utterance: null });
  assert.equal(sp.supported, false);
  assert.deepEqual(sp.play('Hello.'), { ok: false, reason: 'unsupported' });
  assert.equal(sp.pause(), false);
  assert.equal(sp.resume(), false);
  assert.equal(sp.stop(), false);
  assert.deepEqual(sp.getVoices(), []);
  assert.equal(sp.getState(), 'idle');
});

test('empty text does not start playback', () => {
  const fake = createFake([]);
  const sp = Speech.createSpeaker({ synth: fake.synth, Utterance: fake.Utterance });
  assert.deepEqual(sp.play('   '), { ok: false, reason: 'empty' });
  assert.equal(sp.getState(), 'idle');
});
