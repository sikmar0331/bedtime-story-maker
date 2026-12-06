'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const Story = require('../js/story.js');
const DATA = require('../js/story-data.js');

const opts = Story.listOptions();
const LANGS = ['zh-TW', 'en'];
const EXPECTED_COUNTS = { short: 5, medium: 8, long: 12 };
const LEFTOVER = /undefined|null|NaN|\[object|[{}]/;

test('listOptions provides ids and both labels', () => {
  assert.ok(opts.types.length >= 5, 'at least 5 hero types');
  assert.ok(opts.places.length >= 6, 'at least 6 places');
  assert.ok(opts.morals.length >= 6, 'at least 6 morals');
  assert.deepEqual(opts.lengths.map((l) => l.id), ['short', 'medium', 'long']);
  for (const group of ['types', 'places', 'morals', 'lengths', 'langs']) {
    for (const o of opts[group]) {
      assert.equal(typeof o.id, 'string');
      assert.ok(o.label['zh-TW'] && o.label.en, `${group}.${o.id} has both labels`);
    }
  }
  for (const l of opts.lengths) assert.equal(l.paragraphs, EXPECTED_COUNTS[l.id]);
});

test('every type × place × moral × length × lang combination generates a clean story', () => {
  let count = 0;
  for (const lang of LANGS) {
    for (const t of opts.types) for (const p of opts.places) for (const m of opts.morals) for (const l of opts.lengths) {
      for (const seed of [1, 777, 4242424242]) {
        const name = lang === 'en' ? 'Leo' : '小花';
        const s = Story.generateStory({ name, type: t.id, place: p.id, moral: m.id, length: l.id, lang, seed });
        const label = `${lang}/${t.id}/${p.id}/${m.id}/${l.id}/${seed}`;
        assert.equal(s.paragraphs.length, EXPECTED_COUNTS[l.id], label + ' paragraph count');
        assert.equal(s.meta.paragraphCount, EXPECTED_COUNTS[l.id]);
        assert.equal(s.seed, seed >>> 0);
        const all = [s.title, ...s.paragraphs];
        for (const text of all) {
          assert.equal(typeof text, 'string');
          assert.ok(text.trim().length > 0, label + ' empty paragraph');
          assert.doesNotMatch(text, LEFTOVER, label + ' leftover placeholder: ' + text);
          assert.doesNotMatch(text, /\s{2,}/, label + ' double spaces');
        }
        assert.ok(s.paragraphs.join('').includes(name), label + ' name appears');
        if (lang === 'zh-TW') {
          assert.doesNotMatch(all.join(''), /[他她]/, label + ' no gendered pronoun (zh)');
        } else {
          assert.doesNotMatch(all.join(' '), /\b(he|she|him|his|her|hers|himself|herself)\b/i, label + ' no gendered pronoun (en)');
          assert.doesNotMatch(all.join(' '), /[一-鿿]/, label + ' no Chinese in English story');
        }
        count++;
      }
    }
  }
  assert.equal(count, 2 * 5 * 6 * 6 * 3 * 3);
});

test('paragraph counts differ clearly by length', () => {
  const base = { name: 'Mia', type: 'cloud', place: 'garden', moral: 'kindness', seed: 5 };
  for (const lang of LANGS) {
    const n = ['short', 'medium', 'long'].map((length) => Story.generateStory({ ...base, lang, length }).paragraphs.length);
    assert.deepEqual(n, [5, 8, 12]);
  }
});

test('same seed reproduces the same story', () => {
  for (const lang of LANGS) {
    const input = { name: 'Leo', type: 'robot', place: 'space', moral: 'patience', length: 'long', lang, seed: 123456 };
    assert.deepEqual(Story.generateStory(input), Story.generateStory(input));
  }
  // seed as numeric string is the same seed
  const a = Story.generateStory({ name: 'Mia', seed: 42 });
  const b = Story.generateStory({ name: 'Mia', seed: '42' });
  assert.deepEqual(a, b);
});

test('different seeds produce varied stories (30 seeds → ≥25 distinct)', () => {
  for (const lang of LANGS) {
    for (const length of ['short', 'medium', 'long']) {
      const seen = new Set();
      for (let i = 0; i < 30; i++) {
        const s = Story.generateStory({ name: 'Mia', type: 'child', place: 'forest', moral: 'courage', length, lang, seed: 1000 + i * 7919 });
        seen.add(s.title + '\n' + s.paragraphs.join('\n'));
      }
      assert.ok(seen.size >= 25, `${lang}/${length}: only ${seen.size} distinct of 30`);
    }
  }
});

test('each moral has at least 3 plot developments; each frame slot has 4–6+ variants', () => {
  for (const lang of LANGS) {
    const L = DATA[lang];
    for (const id of DATA.ORDER.morals) {
      assert.ok(L.morals[id].plots.length >= 3, `${lang} ${id} plots`);
      assert.ok(L.morals[id].glow.length >= 4, `${lang} ${id} glow`);
      assert.ok(L.morals[id].titles.length >= 3, `${lang} ${id} titles`);
    }
    for (const [slot, arr] of Object.entries(L.frames)) {
      assert.ok(arr.length >= 4, `${lang} frame ${slot} has ${arr.length} variants`);
    }
    for (const id of DATA.ORDER.places) {
      assert.ok(L.places[id].sights.length >= 4);
      assert.ok(L.places[id].sounds.length >= 3);
      assert.ok(L.places[id].friends.length >= 3);
    }
  }
});

test('randomSeed returns uint32 and missing seed is filled in', () => {
  for (let i = 0; i < 20; i++) {
    const s = Story.randomSeed();
    assert.ok(Number.isInteger(s) && s >= 0 && s <= 0xffffffff);
  }
  const story = Story.generateStory({ name: 'Mia' });
  assert.ok(Number.isInteger(story.seed));
  // reproducible from the returned seed
  assert.deepEqual(Story.generateStory({ name: 'Mia', seed: story.seed }), story);
});

test('mulberry32 is deterministic and in [0,1)', () => {
  const a = Story.mulberry32(99);
  const b = Story.mulberry32(99);
  for (let i = 0; i < 100; i++) {
    const x = a();
    assert.equal(x, b());
    assert.ok(x >= 0 && x < 1);
  }
});

test('invalid options fall back to defaults and are reported', () => {
  const s = Story.generateStory({ name: 'Mia', type: 'dragon', place: 42, moral: null, length: 'huge', lang: 'en', seed: 1 });
  assert.equal(s.meta.type, 'child');
  assert.equal(s.meta.place, 'forest');
  assert.equal(s.meta.length, 'short');
  assert.ok(s.meta.adjusted.includes('type'));
  assert.ok(s.meta.adjusted.includes('length'));
  assert.equal(s.paragraphs.length, 5);
  // completely missing input
  const d = Story.generateStory();
  assert.equal(d.meta.lang, 'zh-TW');
  assert.equal(d.meta.name, '小明');
  // language aliases
  assert.equal(Story.generateStory({ lang: 'EN-us', seed: 1 }).meta.lang, 'en');
  assert.equal(Story.generateStory({ lang: 'zh', seed: 1 }).meta.lang, 'zh-TW');
});

test('story language switch changes text and default name', () => {
  const zh = Story.generateStory({ name: '', lang: 'zh-TW', seed: 3 });
  const en = Story.generateStory({ name: '', lang: 'en', seed: 3 });
  assert.equal(zh.meta.name, '小明');
  assert.equal(en.meta.name, 'Mia');
  assert.match(zh.paragraphs.join(''), /[一-鿿]/);
  assert.doesNotMatch(en.paragraphs.join(''), /[一-鿿]/);
  assert.equal(zh.meta.labels.place, '森林');
  assert.equal(en.meta.labels.place, 'Forest');
});

test('name containing template-like text is not re-expanded', () => {
  const s = Story.generateStory({ name: '$&{place}$1', lang: 'en', seed: 8 });
  assert.equal(s.meta.name, '$&place$1');
  assert.ok(s.paragraphs.join(' ').includes('$&place$1'));
});
