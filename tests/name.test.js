'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const Story = require('../js/story.js');

const graphemes = (s) => [...new Intl.Segmenter(undefined, { granularity: 'grapheme' }).segment(s)].length;

test('script tags are neutralised', () => {
  const n = Story.cleanName('<script>alert(1)</script>');
  assert.doesNotMatch(n, /[<>]/);
  const s = Story.generateStory({ name: '<img src=x onerror=alert(1)>', lang: 'en', seed: 1 });
  assert.doesNotMatch(s.paragraphs.join(''), /[<>]/);
});

test('double quotes, backticks and braces are removed; apostrophes kept', () => {
  assert.equal(Story.cleanName('"Mia"'), 'Mia');
  assert.equal(Story.cleanName('`Leo`{x}'), 'Leox');
  assert.equal(Story.cleanName("O'Neil"), "O'Neil");
});

test('whitespace is trimmed and collapsed; empty falls back to default', () => {
  assert.equal(Story.cleanName('   小   花  '), '小 花');
  assert.equal(Story.cleanName(''), '小明');
  assert.equal(Story.cleanName('   ', 'en'), 'Mia');
  assert.equal(Story.cleanName(null, 'zh-TW'), '小明');
  assert.equal(Story.cleanName(undefined, 'en'), 'Mia');
  assert.equal(Story.cleanName('\t\n\r', 'en'), 'Mia');
});

test('control and invisible characters are stripped', () => {
  assert.equal(Story.cleanName('Le\u0000o\u0007'), 'Le o');
  assert.equal(Story.cleanName('‮Mia​'), 'Mia');
  assert.equal(Story.cleanName('\u0000\u0001'), '小明');
});

test('names longer than 20 characters are truncated', () => {
  const long = '一二三四五六七八九十一二三四五六七八九十多出來的字';
  const n = Story.cleanName(long);
  assert.equal(graphemes(n), 20);
  assert.equal(Story.cleanName('A'.repeat(100)).length, 20);
});

test('emoji are kept whole and counted as one character each', () => {
  assert.equal(Story.cleanName('Mia 🌙'), 'Mia 🌙');
  const family = '👨‍👩‍👧';
  const n = Story.cleanName(family.repeat(25));
  assert.equal(graphemes(n), 20);
  assert.ok(n.startsWith(family));
  const s = Story.generateStory({ name: '小星🌟', seed: 2 });
  assert.ok(s.paragraphs.join('').includes('小星🌟'));
});

test('non-string input is converted safely', () => {
  assert.equal(Story.cleanName(12345), '12345');
  assert.equal(Story.cleanName({ toString: () => 'Leo' }), 'Leo');
});

test('escapeHtml escapes all HTML-significant characters', () => {
  assert.equal(Story.escapeHtml('<b>"Tom" & \'Jerry\'</b>'), '&lt;b&gt;&quot;Tom&quot; &amp; &#39;Jerry&#39;&lt;/b&gt;');
  assert.equal(Story.escapeHtml(null), '');
});
