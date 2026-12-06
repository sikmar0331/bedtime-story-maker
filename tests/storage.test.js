'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const Storage = require('../js/storage.js');
const Story = require('../js/story.js');

function setup() {
  const mem = Storage.createMemoryStorage();
  let t = 1000;
  const store = Storage.createStore({ storage: mem, now: () => t++ });
  return { mem, store };
}

test('add, list, get, remove and clear favorites', () => {
  const { mem, store } = setup();
  assert.deepEqual(store.getFavorites(), []);
  const story = Story.generateStory({ name: 'Mia', type: 'star', place: 'snow', moral: 'honesty', length: 'medium', lang: 'en', seed: 9 });
  const params = { name: 'Mia', type: 'star', place: 'snow', moral: 'honesty', length: 'medium' };
  const fav = store.addFavorite(story, params);
  assert.ok(fav && fav.id);
  for (const k of ['id', 'createdAt', 'lang', 'params', 'seed', 'title', 'paragraphs']) assert.ok(k in fav, k);
  assert.equal(fav.lang, 'en');
  assert.equal(fav.seed, 9);
  assert.deepEqual(fav.params, params);
  assert.deepEqual(fav.paragraphs, story.paragraphs);

  const fav2 = store.addFavorite(Story.generateStory({ name: '小明', seed: 10 }));
  const list = store.getFavorites();
  assert.equal(list.length, 2);
  assert.equal(list[0].id, fav2.id, 'newest first');
  assert.equal(store.getFavorite(fav.id).title, story.title);
  assert.ok(Object.keys(mem._dump()).every((k) => k.startsWith('bsm.')), 'keys use bsm. prefix');

  assert.equal(store.removeFavorite(fav.id), true);
  assert.equal(store.removeFavorite('nope'), false);
  assert.equal(store.getFavorites().length, 1);
  store.clearFavorites();
  assert.deepEqual(store.getFavorites(), []);
});

test('broken JSON in favorites does not crash', () => {
  const { mem, store } = setup();
  mem.setItem('bsm.favorites', '{not json');
  assert.deepEqual(store.getFavorites(), []);
  mem.setItem('bsm.favorites', '"a string"');
  assert.deepEqual(store.getFavorites(), []);
  mem.setItem('bsm.favorites', JSON.stringify([null, 1, 'x', { id: 'a' }, { id: 'b', title: 'T', paragraphs: ['ok', 5, ''] }]));
  const list = store.getFavorites();
  assert.equal(list.length, 1);
  assert.deepEqual(list[0].paragraphs, ['ok']);
  // still able to add after corruption
  mem.setItem('bsm.favorites', '{oops');
  assert.ok(store.addFavorite(Story.generateStory({ seed: 1 })));
  assert.equal(store.getFavorites().length, 1);
});

test('stored content is sanitised on load (control chars, odd types)', () => {
  const { mem, store } = setup();
  mem.setItem('bsm.favorites', JSON.stringify([{ id: 'x', title: 'Hi\u0000<b>', paragraphs: ['A\u0007B'], seed: 'abc', lang: 'fr', params: { name: 5 } }]));
  const [f] = store.getFavorites();
  assert.equal(f.title, 'Hi<b>', 'title text kept (escaped by UI), control chars removed');
  assert.equal(f.paragraphs[0], 'AB');
  assert.equal(f.seed, 0);
  assert.equal(f.lang, 'zh-TW');
  assert.equal(f.params.name, '');
});

test('favorites list is capped', () => {
  const { store } = setup();
  const s = Story.generateStory({ seed: 1 });
  for (let i = 0; i < Storage.MAX_FAVORITES + 5; i++) store.addFavorite(s);
  assert.equal(store.getFavorites().length, Storage.MAX_FAVORITES);
});

test('settings defaults, save, merge, rate clamp and broken JSON', () => {
  const { mem, store } = setup();
  assert.deepEqual(store.getSettings(), { uiLang: 'zh-TW', storyLang: null, rate: 1, lastParams: null });
  store.saveSettings({ uiLang: 'en' });
  store.saveSettings({ rate: 5 });
  const s = store.getSettings();
  assert.equal(s.uiLang, 'en');
  assert.equal(s.rate, 1.2);
  assert.equal(store.saveSettings({ rate: 0.1 }).rate, 0.7);
  store.saveSettings({ storyLang: 'zh-TW' });
  assert.equal(store.getSettings().storyLang, 'zh-TW');
  mem.setItem('bsm.settings', '[[[');
  assert.equal(store.getSettings().uiLang, 'zh-TW');
});

test('AI settings default to disabled, and the key can be cleared', () => {
  const { mem, store } = setup();
  assert.deepEqual(store.getAISettings(), { enabled: false, apiKey: '', model: '' });
  store.saveAISettings({ enabled: true, apiKey: ' test-key ', model: 'some-model' });
  assert.deepEqual(store.getAISettings(), { enabled: true, apiKey: 'test-key', model: 'some-model' });
  store.clearAIKey();
  assert.equal(store.getAISettings().apiKey, '');
  assert.equal(store.getAISettings().enabled, true);
  mem.setItem('bsm.ai', JSON.stringify({ enabled: 'yes' }));
  assert.equal(store.getAISettings().enabled, false, 'only literal true enables AI');
});

test('a throwing storage backend never crashes the store', () => {
  const evil = {
    getItem() { throw new Error('blocked'); },
    setItem() { throw new Error('quota'); },
    removeItem() { throw new Error('blocked'); }
  };
  const store = Storage.createStore({ storage: evil });
  assert.deepEqual(store.getFavorites(), []);
  assert.equal(store.addFavorite(Story.generateStory({ seed: 1 })), null);
  assert.equal(store.clearFavorites(), false);
  assert.equal(store.getSettings().uiLang, 'zh-TW');
  assert.doesNotThrow(() => store.saveSettings({ uiLang: 'en' }));
});

test('without injected storage and no localStorage, falls back to memory', () => {
  const store = Storage.createStore();
  assert.ok(store.addFavorite(Story.generateStory({ seed: 1 })));
  assert.equal(store.getFavorites().length, 1);
});
