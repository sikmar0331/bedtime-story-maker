'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const I18n = require('../js/i18n.js');

test('default language is zh-TW', () => {
  I18n.setLang('zh-TW');
  assert.equal(I18n.getLang(), 'zh-TW');
  assert.equal(I18n.t('app.title'), '睡前故事產生器');
});

test('setLang switches and normalises', () => {
  assert.equal(I18n.setLang('en-GB'), 'en');
  assert.equal(I18n.t('app.title'), 'Bedtime Story Maker');
  assert.equal(I18n.setLang('zh'), 'zh-TW');
  assert.equal(I18n.setLang('xx'), 'zh-TW');
  assert.equal(I18n.htmlLang('en'), 'en');
  assert.equal(I18n.htmlLang('zh-TW'), 'zh-Hant-TW');
});

test('t() supports explicit lang, variables and fallbacks', () => {
  I18n.setLang('zh-TW');
  assert.equal(I18n.t('story.seed', { seed: 42 }, 'en'), 'Story number: 42');
  assert.equal(I18n.t('form.nameHint', { default: '小明' }), '最多 20 個字；空白時使用「小明」。');
  assert.equal(I18n.t('no.such.key'), 'no.such.key');
});

test('zh-TW and en dictionaries have the same keys and no empty strings', () => {
  const zh = Object.keys(I18n.DICT['zh-TW']).sort();
  const en = Object.keys(I18n.DICT.en).sort();
  assert.deepEqual(zh, en);
  for (const lang of I18n.LANGS) {
    for (const [k, v] of Object.entries(I18n.DICT[lang])) assert.ok(typeof v === 'string' && v.trim(), `${lang}.${k}`);
  }
});

test('every AI error code has a message', () => {
  const codes = ['disabled', 'no-key', 'bad-key', 'auth', 'rate-limit', 'server', 'http', 'network', 'timeout', 'bad-response', 'empty', 'no-fetch'];
  for (const lang of I18n.LANGS) for (const c of codes) assert.ok(I18n.has('ai.error.' + c, lang), `${lang} ${c}`);
});
