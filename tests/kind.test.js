// 主角種類（kind id）與插圖一致性測試 — kind ids, story text and hero art stay in sync.
'use strict';
const test = require('node:test');
const assert = require('node:assert');
const fs = require('node:fs');
const path = require('node:path');

const DATA = require('../js/story-data.js');
const Story = require('../js/story.js');
const App = require('../js/app.js');

const ROOT = path.join(__dirname, '..');
const ANIMAL_IDS = ['bunny', 'hedgehog', 'fox', 'bear', 'raccoon'];

// 各種類在正文中的辨識字樣；其他種類的字樣不得出現。
// 中文熊用「小熊」而不是單字「熊」：雪地配角「北極熊媽媽」與「小浣熊」都含「熊」，但不是主角種類。
const MARKERS = {
  'zh-TW': {
    bunny: /小兔子/, hedgehog: /小刺蝟/, fox: /小狐狸/,
    bear: /小熊/, raccoon: /小浣熊/
  },
  en: {
    bunny: /\bbunny\b/i, hedgehog: /\bhedgehog\b/i, fox: /\bfox cub\b/i,
    bear: /\bbear cub\b/i, raccoon: /\braccoon\b/i
  }
};

const base = { name: '小明', type: 'animal', place: 'garden', moral: 'kindness', length: 'medium' };

test('animal kind ids exist in zh-TW and en, in the same order, parallel to the labels', () => {
  assert.deepStrictEqual(DATA.KIND_IDS.animal, ANIMAL_IDS);
  for (const lang of DATA.LANGS) {
    const a = DATA[lang].types.animal;
    assert.deepStrictEqual(a.kindIds, ANIMAL_IDS, lang);
    assert.strictEqual(a.kinds.length, a.kindIds.length, lang);
  }
  // 既有用詞不變（順序也不變，舊 seed 才會選到同一種）
  assert.deepStrictEqual(DATA['zh-TW'].types.animal.kinds, ['小兔子', '小刺蝟', '小狐狸', '小熊', '小浣熊']);
  assert.deepStrictEqual(DATA.en.types.animal.kinds, ['bunny', 'hedgehog', 'fox cub', 'bear cub', 'raccoon']);
  // 每種類型都有 kindIds，且與 kinds 等長、兩種語言一致
  for (const type of DATA.ORDER.types) {
    const zh = DATA['zh-TW'].types[type];
    const en = DATA.en.types[type];
    assert.deepStrictEqual(zh.kindIds, en.kindIds, type);
    assert.strictEqual(zh.kinds.length, zh.kindIds.length, type);
    assert.strictEqual(en.kinds.length, en.kindIds.length, type);
  }
});

test('app.js whitelists match the story data', () => {
  assert.deepStrictEqual(App.ANIMAL_KIND_IDS, ANIMAL_IDS);
  assert.deepStrictEqual(App.HERO_TYPES, DATA.ORDER.types);
});

test('seed=1 + animal/garden/kindness/medium is still the bear cub in both languages', () => {
  const zh = Story.generateStory({ ...base, lang: 'zh-TW', seed: 1 });
  const en = Story.generateStory({ ...base, name: 'Mia', lang: 'en', seed: 1 });
  assert.strictEqual(zh.meta.kindId, 'bear');
  assert.strictEqual(en.meta.kindId, 'bear');
  assert.strictEqual(zh.meta.kind, '小熊');
  assert.strictEqual(en.meta.kind, 'bear cub');
  assert.strictEqual(zh.meta.labels.kind, '小熊');
});

test('meta.kindId matches the animal named in the story text (zh-TW and en, many seeds)', () => {
  const seen = new Set();
  const places = DATA.ORDER.places;
  const morals = DATA.ORDER.morals;
  const lengths = DATA.ORDER.lengths;
  for (let seed = 1; seed <= 60; seed++) {
    const opts = {
      ...base,
      place: places[seed % places.length],
      moral: morals[seed % morals.length],
      length: lengths[seed % lengths.length],
      seed
    };
    const zh = Story.generateStory({ ...opts, lang: 'zh-TW' });
    const en = Story.generateStory({ ...opts, name: 'Leo', lang: 'en' });
    assert.ok(ANIMAL_IDS.includes(zh.meta.kindId), `seed ${seed}`);
    assert.strictEqual(en.meta.kindId, zh.meta.kindId, `seed ${seed}: same id across languages`);
    seen.add(zh.meta.kindId);

    for (const [lang, s] of [['zh-TW', zh], ['en', en]]) {
      const text = [s.title, ...s.paragraphs].join('\n');
      const id = s.meta.kindId;
      assert.match(text, MARKERS[lang][id], `seed ${seed} ${lang}: story should name the ${id}`);
      for (const other of ANIMAL_IDS) {
        if (other === id) continue;
        assert.doesNotMatch(text, MARKERS[lang][other], `seed ${seed} ${lang}: ${id} story must not name a ${other}`);
      }
    }
  }
  assert.deepStrictEqual([...seen].sort(), [...ANIMAL_IDS].sort(), 'all 5 animals should appear');
});

test('non-animal types get a stable single kind id', () => {
  for (const type of ['child', 'robot', 'cloud', 'star']) {
    const s = Story.generateStory({ ...base, type, lang: 'en', seed: 7 });
    assert.strictEqual(s.meta.kindId, type);
  }
});

test('heroArtPath: per-animal art, whitelist-only, generic fallback', () => {
  assert.strictEqual(App.heroArtPath('animal', 'bear'), 'assets/hero-animal-bear.svg');
  for (const id of ANIMAL_IDS) assert.strictEqual(App.heroArtPath('animal', id), `assets/hero-animal-${id}.svg`);
  // 未知、空白、惡意 id → 通用後備圖
  for (const bad of [undefined, null, '', 'unicorn', 'Bear', '../bear', 'bear.svg', 'bear/../../x', '__proto__', 'toString']) {
    assert.strictEqual(App.heroArtPath('animal', bad), 'assets/hero-animal.svg', String(bad));
  }
  // 非 animal 類型不看 kindId
  for (const type of ['child', 'robot', 'cloud', 'star']) {
    assert.strictEqual(App.heroArtPath(type), `assets/hero-${type}.svg`);
    assert.strictEqual(App.heroArtPath(type, 'bear'), `assets/hero-${type}.svg`);
  }
  // 不認得的類型退回 child（與 validId 預設一致），不拼進路徑
  assert.strictEqual(App.heroArtPath('../../etc', 'bear'), 'assets/hero-child.svg');
});

test('every hero art file referenced by heroArtPath exists, with the license header', () => {
  const paths = new Set(['assets/hero-animal.svg']);
  for (const type of App.HERO_TYPES) paths.add(App.heroArtPath(type));
  for (const id of ANIMAL_IDS) paths.add(App.heroArtPath('animal', id));
  for (const p of paths) {
    const file = path.join(ROOT, p);
    assert.ok(fs.existsSync(file), `${p} exists`);
    const svg = fs.readFileSync(file, 'utf8');
    assert.match(svg, /Original artwork by sikmar0331\. MIT License\./, p);
    assert.match(svg, /viewBox="0 0 120 120"/, p);
    assert.doesNotMatch(svg, /<(script|image|foreignObject|text)\b/i, `${p}: no script/raster/text`);
    assert.doesNotMatch(svg, /href=/i, `${p}: no external references`);
  }
});

test('the five new animal SVG files are listed in CREDITS.md', () => {
  const credits = fs.readFileSync(path.join(ROOT, 'CREDITS.md'), 'utf8');
  for (const id of ANIMAL_IDS) assert.ok(credits.includes(`assets/hero-animal-${id}.svg`), id);
  assert.ok(credits.includes('assets/hero-animal.svg'));
});

test('favorites keep a valid kindId and drop malformed ones', () => {
  const Storage = require('../js/storage.js');
  const store = Storage.createStore({ storage: Storage.createMemoryStorage(), now: () => 1 });
  const story = Story.generateStory({ ...base, lang: 'zh-TW', seed: 1 });
  const fav = store.addFavorite(story, { ...base, kindId: story.meta.kindId });
  assert.strictEqual(store.getFavorite(fav.id).params.kindId, 'bear');
  const bad = store.addFavorite(story, { ...base, kindId: '../../x' });
  assert.ok(!('kindId' in store.getFavorite(bad.id).params));
  // 即使 storage 留下奇怪的值，插圖路徑仍只走白名單
  assert.strictEqual(App.heroArtPath('animal', 'Bear'), 'assets/hero-animal.svg');
});
