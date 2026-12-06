'use strict';
// 全部使用 mock fetch，絕不發出真正的網路請求。
const test = require('node:test');
const assert = require('node:assert/strict');
const crypto = require('node:crypto');
const fs = require('node:fs');
const path = require('node:path');
const AI = require('../js/ai.js');

const ROOT = path.join(__dirname, '..');
const params = { name: 'Mia', type: 'cloud', place: 'garden', moral: 'kindness', length: 'medium', lang: 'en' };

function mockFetch(responder) {
  const calls = [];
  const fn = async (url, init) => {
    calls.push({ url, init });
    return responder(url, init);
  };
  fn.calls = calls;
  return fn;
}

function jsonResponse(status, body) {
  return { ok: status >= 200 && status < 300, status, json: async () => body };
}

// 測試期間封鎖全域 fetch，任何意外的真實呼叫都會讓測試失敗
const realFetch = globalThis.fetch;
test.before(() => {
  globalThis.fetch = () => { throw new Error('real network fetch is forbidden in tests'); };
});
test.after(() => { globalThis.fetch = realFetch; });

test('defaults: AI is off and no key is bundled', () => {
  assert.equal(AI.DEFAULT_SETTINGS.enabled, false);
  assert.equal(AI.DEFAULT_SETTINGS.apiKey, '');
  assert.equal(AI.ENDPOINT, 'https://api.x.ai/v1/chat/completions');
  assert.ok(AI.DEFAULT_MODEL);
});

test('disabled (default / missing / non-true) never calls fetch', async () => {
  const f = mockFetch(() => jsonResponse(200, {}));
  for (const settings of [undefined, AI.DEFAULT_SETTINGS, { enabled: false, apiKey: 'k' }, { enabled: 'true', apiKey: 'k' }, { enabled: 1, apiKey: 'k' }]) {
    const r = await AI.requestStory({ settings, params, fetch: f });
    assert.deepEqual(r, { ok: false, error: 'disabled' });
  }
  // also with no fetch injected: must not touch the global
  const r = await AI.requestStory({ params });
  assert.equal(r.error, 'disabled');
  assert.equal(f.calls.length, 0);
});

test('enabled without key / with bad key does not call fetch', async () => {
  const f = mockFetch(() => jsonResponse(200, {}));
  assert.equal((await AI.requestStory({ settings: { enabled: true, apiKey: '   ' }, params, fetch: f })).error, 'no-key');
  assert.equal((await AI.requestStory({ settings: { enabled: true, apiKey: 'abc\r\nX-Evil: 1' }, params, fetch: f })).error, 'bad-key');
  assert.equal((await AI.requestStory({ settings: { enabled: true, apiKey: '金鑰' }, params, fetch: f })).error, 'bad-key');
  assert.equal(f.calls.length, 0);
});

test('enabled: sends a correct request with the user key (mock fetch)', async () => {
  const key = 'test-' + crypto.randomBytes(12).toString('hex');
  const f = mockFetch(() => jsonResponse(200, {
    choices: [{ message: { content: 'The Moonlit Garden\n\nMia drifted over the roses.\n\nEveryone said good night.' } }]
  }));
  const r = await AI.requestStory({ settings: { enabled: true, apiKey: key, model: 'my-model' }, params, fetch: f, timeoutMs: 0 });
  assert.equal(f.calls.length, 1);
  const { url, init } = f.calls[0];
  assert.equal(url, 'https://api.x.ai/v1/chat/completions');
  assert.equal(init.method, 'POST');
  assert.equal(init.headers.Authorization, 'Bearer ' + key);
  assert.equal(init.headers['Content-Type'], 'application/json');
  const body = JSON.parse(init.body);
  assert.equal(body.model, 'my-model');
  assert.equal(body.messages[0].role, 'system');
  assert.equal(body.messages[1].role, 'user');
  assert.match(body.messages[0].content, /original/i);
  assert.match(body.messages[0].content, /existing characters/i);
  assert.match(body.messages[1].content, /Mia/);
  assert.match(body.messages[1].content, /8 paragraphs/);
  assert.ok(!init.body.includes(key), 'key is only in the header, not the body');

  assert.equal(r.ok, true);
  assert.equal(r.title, 'The Moonlit Garden');
  assert.deepEqual(r.paragraphs, ['Mia drifted over the roses.', 'Everyone said good night.']);
  assert.equal(r.source, 'ai');

  // The test key must not exist anywhere in the repository.
  const files = ['js/ai.js', 'js/storage.js', 'js/story.js', 'js/i18n.js', 'js/speech.js', 'js/story-data.js'];
  for (const rel of files) assert.ok(!fs.readFileSync(path.join(ROOT, rel), 'utf8').includes(key));
});

test('default model is used when model is blank', async () => {
  const f = mockFetch(() => jsonResponse(200, { choices: [{ message: { content: '標題：小雲朵\n\n第一段。\n\n第二段。' } }] }));
  const r = await AI.requestStory({ settings: { enabled: true, apiKey: 'k-123', model: '  ' }, params: { ...params, lang: 'zh-TW' }, fetch: f, timeoutMs: 0 });
  assert.equal(JSON.parse(f.calls[0].init.body).model, AI.DEFAULT_MODEL);
  assert.equal(r.title, '小雲朵');
  assert.deepEqual(r.paragraphs, ['第一段。', '第二段。']);
});

test('zh prompt asks for originality and no gendered pronouns', () => {
  const p = AI.buildPrompt({ ...params, lang: 'zh-TW', name: '小明' });
  const all = p.messages.map((m) => m.content).join('\n');
  assert.match(all, /原創/);
  assert.match(all, /不可使用、提及或模仿任何現有的角色/);
  assert.match(all, /小明/);
  assert.match(all, /8 段/);
});

test('HTTP and network errors are mapped to codes, key never leaks', async () => {
  const settings = { enabled: true, apiKey: 'secret-abc' };
  const cases = [[401, 'auth'], [403, 'auth'], [429, 'rate-limit'], [500, 'server'], [503, 'server'], [400, 'http']];
  for (const [status, code] of cases) {
    const r = await AI.requestStory({ settings, params, fetch: mockFetch(() => jsonResponse(status, { error: 'x' })), timeoutMs: 0 });
    assert.equal(r.ok, false);
    assert.equal(r.error, code);
    assert.equal(r.status, status);
    assert.ok(!JSON.stringify(r).includes('secret-abc'));
  }
  const net = await AI.requestStory({ settings, params, fetch: mockFetch(() => { throw new TypeError('Failed to fetch'); }), timeoutMs: 0 });
  assert.equal(net.error, 'network');
  const sync = await AI.requestStory({ settings, params, fetch: () => { throw new Error('sync'); }, timeoutMs: 0 });
  assert.equal(sync.error, 'network');
});

test('bad / empty responses are handled', async () => {
  const settings = { enabled: true, apiKey: 'k' };
  const badJson = { ok: true, status: 200, json: async () => { throw new SyntaxError('bad'); } };
  assert.equal((await AI.requestStory({ settings, params, fetch: mockFetch(() => badJson), timeoutMs: 0 })).error, 'bad-response');
  assert.equal((await AI.requestStory({ settings, params, fetch: mockFetch(() => jsonResponse(200, {})), timeoutMs: 0 })).error, 'empty');
  assert.equal((await AI.requestStory({ settings, params, fetch: mockFetch(() => jsonResponse(200, { choices: [{ message: { content: '   ' } }] })), timeoutMs: 0 })).error, 'empty');
  assert.equal((await AI.requestStory({ settings, params, fetch: mockFetch(() => null), timeoutMs: 0 })).error, 'bad-response');
});

test('timeout aborts the request', async () => {
  const f = (url, init) => new Promise((resolve, reject) => {
    init.signal.addEventListener('abort', () => reject(new Error('aborted')));
  });
  const r = await AI.requestStory({ settings: { enabled: true, apiKey: 'k' }, params, fetch: f, timeoutMs: 20 });
  assert.equal(r.error, 'timeout');
});

test('returned text is cleaned (HTML, control chars, markdown)', async () => {
  const content = '# **Night <i>Story</i>**\n\n<script>alert(1)</script>Mia\u0007 smiled.\n\n- Good night.';
  const f = mockFetch(() => jsonResponse(200, { choices: [{ message: { content } }] }));
  const r = await AI.requestStory({ settings: { enabled: true, apiKey: 'k' }, params, fetch: f, timeoutMs: 0 });
  assert.equal(r.title, 'Night Story');
  const all = r.title + r.paragraphs.join('');
  assert.doesNotMatch(all, /[<>\u0007*#]/);
  assert.deepEqual(r.paragraphs, ['alert(1)Mia smiled.', 'Good night.']);
});

test('parseStoryText caps size and supplies a default title', () => {
  const many = Array.from({ length: 40 }, (_, i) => 'Paragraph number ' + i + ' is here.').join('\n\n');
  const r = AI.parseStoryText(many, 'en');
  assert.equal(r.paragraphs.length, 20);
  assert.equal(r.title, 'A Bedtime Story');
  const long = AI.parseStoryText('Title: T\n\n' + 'x'.repeat(5000), 'en');
  assert.ok(long.paragraphs[0].length <= 1001);
  assert.equal(AI.parseStoryText('只有一段話。', 'zh-TW').title, '睡前故事');
});
