'use strict';
// app.js：純函式 helpers + 靜態安全掃描（不需要 DOM）。
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');

const App = require('../js/app.js');
const Story = require('../js/story.js');
const Speech = require('../js/speech.js');
const I18n = require('../js/i18n.js');

const ROOT = path.join(__dirname, '..');
const read = (rel) => fs.readFileSync(path.join(ROOT, rel), 'utf8');
const OPTIONS = Story.listOptions();

test('app.js loads in node without touching the DOM and exports helpers', () => {
  for (const k of ['start', 'parseShareParams', 'buildShareHash', 'sentenceToItemMap', 'sleepyCount']) {
    assert.equal(typeof App[k], 'function', k);
  }
});

test('share hash round-trips and only accepts known ids', () => {
  const p = { seed: 123456, type: 'robot', place: 'space', moral: 'sharing', length: 'long', lang: 'en' };
  const hash = App.buildShareHash(p);
  assert.equal(hash, '#seed=123456&type=robot&place=space&moral=sharing&length=long&lang=en');
  assert.deepEqual(App.parseShareParams(hash, '', OPTIONS), p);

  const evil = App.parseShareParams('#seed=7&type=../../x&place=%3Cimg%3E&lang=fr', '', OPTIONS);
  assert.deepEqual(evil, { seed: 7 });
  assert.equal(App.parseShareParams('#story-panel', '', OPTIONS), null);
  assert.equal(App.parseShareParams('#seed=abc', '', OPTIONS), null);
  assert.equal(App.parseShareParams('#seed=99999999999', '', OPTIONS), null);
  assert.deepEqual(App.parseShareParams('', '?seed=42&moral=honesty', OPTIONS), { seed: 42, moral: 'honesty' });
  assert.equal(App.parseShareParams('#seed=%E0%A4%A', '', OPTIONS), null); // 壞的 % 編碼不會丟例外
});

test('sentence → paragraph map matches the speaker queue for generated stories', () => {
  for (const lang of ['zh-TW', 'en']) {
    for (const length of ['short', 'medium', 'long']) {
      const s = Story.generateStory({ name: lang === 'en' ? 'Leo' : '小花', length, lang, seed: 2026 });
      const items = [s.title].concat(s.paragraphs);
      const queue = Speech.splitSentences(items);
      const map = App.sentenceToItemMap(items, Speech.splitSentences, queue.length);
      assert.ok(map, `${lang} ${length}`);
      assert.equal(map[0], 0);
      assert.equal(map[map.length - 1], s.paragraphs.length);
    }
  }
  assert.equal(App.sentenceToItemMap(['a.', 'b.'], Speech.splitSentences, 5), null);
});

test('sleepyCount marks the quiet ending', () => {
  assert.equal(App.sleepyCount(5), 1);
  assert.equal(App.sleepyCount(8), 2);
  assert.equal(App.sleepyCount(12), 2);
  assert.equal(App.sleepyCount(1), 0);
});

test('app.js and index.html never use HTML-parsing DOM sinks', () => {
  const sinks = /\.innerHTML\b|\.outerHTML\b|insertAdjacentHTML|document\.write\b|createContextualFragment|DOMParser|\beval\s*\(|new Function\s*\(/;
  for (const rel of ['js/app.js', 'index.html']) {
    const lines = read(rel).split('\n');
    lines.forEach((line, i) => {
      assert.ok(!sinks.test(line), `${rel}:${i + 1} uses an HTML sink`);
    });
  }
});

test('index.html has no inline scripts, inline styles or event-handler attributes (CSP)', () => {
  const html = read('index.html');
  assert.ok(!/<script(?![^>]*\ssrc=)[^>]*>/i.test(html), 'inline <script>');
  assert.ok(!/\sstyle\s*=/i.test(html), 'style attribute');
  assert.ok(!/\son[a-z]+\s*=/i.test(html), 'on* attribute');
  assert.ok(!/<style\b/i.test(html), '<style> element');
});

test('every id app.js looks up exists in index.html', () => {
  const html = read('index.html');
  const js = read('js/app.js');
  const ids = new Set();
  for (const m of js.matchAll(/\$\('([\w-]+)'\)/g)) ids.add(m[1]);
  for (const m of js.matchAll(/setText\('([\w-]+)'/g)) ids.add(m[1]);
  assert.ok(ids.size > 30);
  for (const id of ids) assert.ok(html.includes(`id="${id}"`), `#${id} missing in index.html`);
});

test('every i18n key used by app.js exists in both languages', () => {
  const js = read('js/app.js');
  const keys = new Set();
  for (const m of js.matchAll(/\bt\('([\w.-]+)'/g)) keys.add(m[1]);
  for (const m of js.matchAll(/setText\('[\w-]+',\s*'([\w.-]+)'/g)) keys.add(m[1]);
  for (const m of js.matchAll(/\['(?:|zh-TW|en)',\s*'([\w.-]+)'\]/g)) keys.add(m[1]);
  assert.ok(keys.size > 30);
  for (const k of keys) {
    if (k.endsWith('.')) continue; // 動態前綴（ai.error.<code>），另有 i18n 測試涵蓋
    for (const lang of I18n.LANGS) assert.ok(I18n.has(k, lang), `${lang} ${k}`);
  }
});

test('app.js builds image paths only from listOptions ids and never embeds keys', () => {
  const js = read('js/app.js');
  assert.match(js, /'assets\/place-' \+ place \+ '\.svg'/);
  assert.match(js, /'assets\/hero-' \+ type \+ '\.svg'/);
  assert.match(js, /var place = validId\('places'/);
  assert.match(js, /var type = validId\('types'/);
  assert.ok(!/fetch\s*\(/.test(js), 'app.js must go through BSMAI.requestStory');
  assert.ok(!/api\.x\.ai/.test(js));
});

test('the AI button only calls requestStory when enabled and a key is present', () => {
  const js = read('js/app.js');
  const i = js.indexOf('function aiWrite()');
  const guard = js.indexOf('if (!ai.enabled || !ai.apiKey)', i);
  const call = js.indexOf('AI.requestStory(', i);
  assert.ok(i > 0 && guard > i && call > guard, 'guard must come before the request');
});
