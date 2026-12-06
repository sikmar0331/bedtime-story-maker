// 同一篇故事不重複段落／句子、修正過的生硬句不再出現 — no repeated paragraphs or sentences.
'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');

const DATA = require('../js/story-data.js');
const Story = require('../js/story.js');

const LANGS = ['zh-TW', 'en'];
const NAMES = { 'zh-TW': '小花', en: 'Mia' };
const base = { type: 'animal', place: 'garden', moral: 'kindness', length: 'medium' };

// 測試自己的分句（不依賴 story.js 內部實作）：
// 中文以 。！？ 為界；英文以 . ! ? 為界（Mr./Mrs./Ms./Dr. 不算句尾）。
// 去掉首尾空白與引號後比對；只剩引號、標點或 ≤1 個字的碎片忽略。
function splitSentences(text, lang) {
  const parts = lang === 'en'
    ? text.replace(/\b(Mr|Mrs|Ms|Dr)\./g, '$1\u0000').split(/(?<=[.!?])/)
    : text.split(/(?<=[。！？])/);
  return parts
    .map((s) => s.replace(/\u0000/g, '.').replace(/^[\s"'“”‘’「」『』]+|[\s"'“”‘’「」『』]+$/g, ''))
    .filter((s) => s.replace(/[\s\p{P}]/gu, '').length > 1);
}

function findRepeats(story, lang) {
  const problems = [];
  const paras = new Set();
  const sents = new Map();
  story.paragraphs.forEach((p, i) => {
    if (paras.has(p)) problems.push(`paragraph ${i + 1} repeats an earlier paragraph`);
    paras.add(p);
    for (const s of splitSentences(p, lang)) {
      if (sents.has(s)) problems.push(`sentence repeated (paragraphs ${sents.get(s) + 1} & ${i + 1}): ${s}`);
      else sents.set(s, i);
    }
  });
  return problems;
}

test('splitter sanity: catches repeats, ignores tiny fragments and Mr.', () => {
  assert.deepEqual(splitSentences('「好了嗎？好了嗎？」小花問。', 'zh-TW'), ['好了嗎？', '好了嗎？', '小花問。']);
  assert.deepEqual(splitSentences('Mr. Snowman waved. "Hi!" "Is it time yet? Is it time yet?"', 'en'),
    ['Mr. Snowman waved.', 'Hi!', 'Is it time yet?', 'Is it time yet?']);
  assert.equal(findRepeats({ paragraphs: ['A cat sat. A dog ran.', 'A cat sat.'] }, 'en').length, 1);
  assert.equal(findRepeats({ paragraphs: ['一樣。', '一樣。'] }, 'zh-TW').length, 2); // 段落 + 句子
});

test('no repeated paragraph or sentence: seeds × all types × all lengths × both langs (places & morals rotate)', () => {
  let count = 0;
  const failures = [];
  const { types, places, morals, lengths } = DATA.ORDER;
  for (const lang of LANGS) {
    for (const type of types) for (const length of lengths) {
      for (let seed = 1; seed <= 72; seed++) {
        // 72 個 seed 輪替地點與寓意：每組 (類型, 長度, 語言) 都涵蓋 6×6 種地點×寓意各 2 次
        const place = places[seed % places.length];
        const moral = morals[Math.floor(seed / places.length) % morals.length];
        const s = Story.generateStory({ name: NAMES[lang], type, place, moral, length, lang, seed });
        for (const p of findRepeats(s, lang)) failures.push(`${lang}/${type}/${place}/${moral}/${length}/seed ${seed}: ${p}`);
        count++;
      }
    }
  }
  assert.equal(count, 2 * 5 * 3 * 72);
  assert.deepEqual(failures.slice(0, 10), [], `${failures.length} stories with repeats`);
});

test('no repeated paragraph or sentence: full nested sweep (every combination, several seeds)', () => {
  const failures = [];
  let count = 0;
  for (const lang of LANGS) for (const type of DATA.ORDER.types) for (const place of DATA.ORDER.places)
    for (const moral of DATA.ORDER.morals) for (const length of DATA.ORDER.lengths)
      for (const seed of [1, 2, 3, 4, 5, 777, 4242424242]) {
        const s = Story.generateStory({ name: NAMES[lang], type, place, moral, length, lang, seed });
        for (const p of findRepeats(s, lang)) failures.push(`${lang}/${type}/${place}/${moral}/${length}/seed ${seed}: ${p}`);
        count++;
      }
  assert.equal(count, 2 * 5 * 6 * 6 * 3 * 7);
  assert.deepEqual(failures.slice(0, 10), [], `${failures.length} stories with repeats`);
});

test('seed=1 reference story (zh): no 「小小的小X」, no 「{place}小徑來到了{place}」, still a bear', () => {
  for (const seed of [1, 3]) {
    const s = Story.generateStory({ ...base, name: NAMES['zh-TW'], lang: 'zh-TW', seed });
    const text = s.paragraphs.join('');
    assert.equal(s.meta.kindId, 'bear', `seed ${seed}`);
    assert.match(text, /小熊/);
    assert.doesNotMatch(text, /小小的小(熊|兔子|刺蝟|狐狸|浣熊)/, `seed ${seed}`);
    assert.doesNotMatch(text, /花園小徑來到了花園/, `seed ${seed}`);
  }
});

test('seed=1 reference story (en): no "all the way to the garden", no softly/busy/lovely echoes', () => {
  for (const seed of [1, 3]) {
    const s = Story.generateStory({ ...base, name: NAMES.en, lang: 'en', seed });
    const text = s.paragraphs.join(' ');
    assert.equal(s.meta.kindId, 'bear', `seed ${seed}`);
    assert.match(text, /bear cub/);
    assert.doesNotMatch(text, /all the way to the garden/i, `seed ${seed}`);
    assert.doesNotMatch(text, /\blittle little\b/i, `seed ${seed}`);
    for (const p of s.paragraphs) {
      for (const w of ['softly', 'busy', 'lovely']) {
        const n = (p.match(new RegExp(`\\b${w}\\b`, 'gi')) || []).length;
        assert.ok(n <= 1, `seed ${seed}: "${w}" used ${n}× in one paragraph: ${p}`);
      }
    }
    assert.doesNotMatch(text, /will be lovely/, `seed ${seed}: closing tense`);
  }
});

test('templates: no doubled 小 before a 小-kind, no path→same place, no "all the way to {place}"', () => {
  const zh = DATA['zh-TW'];
  const en = DATA.en;
  // 每個 kind 都帶「小」的類型，intro 不得寫「小小的{kind}」
  for (const [id, t] of Object.entries(zh.types)) {
    for (const tpl of t.intro) {
      assert.doesNotMatch(tpl, /小小的\{kind\}|小小的小/, `zh ${id}: ${tpl}`);
    }
  }
  for (const [id, t] of Object.entries(en.types)) {
    for (const tpl of t.intro) assert.doesNotMatch(tpl, /little little/i, `en ${id}`);
  }
  const allZh = JSON.stringify(zh.frames) + JSON.stringify(zh.morals);
  const allEn = JSON.stringify(en.frames) + JSON.stringify(en.morals);
  assert.doesNotMatch(allZh, /\{path\}來到了\{place\}/);
  assert.doesNotMatch(allEn, /all the way to \{place\}/);
  // 每篇都會用到的段落中，所有地點組合下都不得出現「X小徑…來到了X」
  for (const place of DATA.ORDER.places) {
    for (const seed of [1, 2, 3, 4, 5, 6, 7, 8]) {
      const s = Story.generateStory({ ...base, place, lang: 'zh-TW', name: NAMES['zh-TW'], seed });
      const label = zh.places[place].place;
      assert.ok(!s.paragraphs.join('').includes(`${label}小徑來到了${label}`), `${place}/${seed}`);
    }
  }
});

test('dedupe guard does not consume extra randomness (kind & other picks unchanged)', () => {
  // 同一 seed、同一類型下，換地點/寓意/長度/語言，kindId 仍一致（kind 在固定時機先抽）
  for (let seed = 1; seed <= 30; seed++) {
    const ids = new Set();
    for (const lang of LANGS) for (const length of DATA.ORDER.lengths) for (const place of ['garden', 'snow']) {
      ids.add(Story.generateStory({ ...base, place, length, lang, seed }).meta.kindId);
    }
    assert.equal(ids.size, 1, `seed ${seed}`);
  }
  // 可重現
  const a = Story.generateStory({ ...base, lang: 'en', seed: 99, length: 'long' });
  const b = Story.generateStory({ ...base, lang: 'en', seed: 99, length: 'long' });
  assert.deepEqual(a, b);
});
