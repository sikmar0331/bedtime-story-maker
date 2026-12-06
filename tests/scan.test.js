'use strict';
// 專案內容掃描：版權禁用名稱、個資關鍵字、外部 URL、外部 script / @import、疑似 API 金鑰。
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');

const ROOT = path.join(__dirname, '..');
const SKIP_DIRS = new Set(['.git', 'node_modules']);
const BANNED_LIST = path.join('tests', 'banned-ip-names.json');
const TEXT_EXT = new Set(['.js', '.json', '.md', '.html', '.htm', '.css', '.svg', '.txt', '.py', '.yml', '.yaml', '.webmanifest', '']);

function walk(dir, out) {
  for (const ent of fs.readdirSync(dir, { withFileTypes: true })) {
    if (ent.isDirectory()) {
      if (!SKIP_DIRS.has(ent.name)) walk(path.join(dir, ent.name), out);
    } else if (ent.isFile()) {
      const full = path.join(dir, ent.name);
      if (TEXT_EXT.has(path.extname(ent.name).toLowerCase())) out.push(full);
    }
  }
  return out;
}

const files = walk(ROOT, []).map((full) => ({
  rel: path.relative(ROOT, full),
  text: fs.readFileSync(full, 'utf8')
}));

function lineOf(text, index) {
  return text.slice(0, index).split('\n').length;
}

test('scan sees the project files', () => {
  const rels = files.map((f) => f.rel);
  for (const must of ['js/story.js', 'js/story-data.js', 'package.json', 'LICENSE', 'CREDITS.md']) {
    assert.ok(rels.includes(must), must);
  }
});

test('no copyrighted character / work names anywhere (banned-ip-names.json)', () => {
  const list = JSON.parse(fs.readFileSync(path.join(ROOT, BANNED_LIST), 'utf8')).names;
  assert.ok(Array.isArray(list) && list.length >= 60, 'at least 60 banned names');
  const names = list.map((n) => n.toLowerCase());
  const hits = [];
  for (const f of files) {
    if (f.rel === BANNED_LIST) continue;
    const lower = f.text.toLowerCase();
    for (const n of names) {
      const i = lower.indexOf(n);
      if (i !== -1) hits.push(`${f.rel}:${lineOf(f.text, i)} → "${n}"`);
    }
  }
  assert.deepEqual(hits, []);
});

test('no private keywords anywhere (private-banned.txt, skipped if missing)', (t) => {
  const listPath = process.env.BSM_PRIVATE_BANNED ||
    path.join(ROOT, '..', 'bedtime-story-maker-report', 'private-banned.txt');
  if (!fs.existsSync(listPath)) {
    t.skip('private keyword list not found (set BSM_PRIVATE_BANNED to its path to enable this check)');
    return;
  }
  const words = fs.readFileSync(listPath, 'utf8').split(/\r?\n/).map((w) => w.trim().toLowerCase()).filter(Boolean);
  const hits = [];
  for (const f of files) {
    const lower = f.text.toLowerCase();
    words.forEach((w, idx) => {
      const i = lower.indexOf(w);
      // 不印出關鍵字本身，只印出清單行號
      if (i !== -1) hits.push(`${f.rel}:${lineOf(f.text, i)} matches private keyword #${idx + 1}`);
    });
  }
  assert.deepEqual(hits, []);
});

test('no external URLs except the xAI endpoint, loopback, and GitHub links in README/CREDITS', () => {
  const URL_RE = /\bhttps?:\/\/[^\s"'`)<>\]]+/gi;
  const SVG_NS = ['www.w3.org/2000/svg', 'www.w3.org/1999/xlink']; // XML namespace identifiers, never fetched
  const hits = [];
  for (const f of files) {
    const isDoc = f.rel === 'README.md' || f.rel === 'CREDITS.md';
    for (const m of f.text.matchAll(URL_RE)) {
      const url = m[0];
      const rest = url.replace(/^https?:\/\//i, '');
      const ok = url.startsWith('https://api.x.ai') ||
        (isDoc && url.startsWith('https://') && /^github\.com(\/|$)/i.test(rest)) ||
        SVG_NS.includes(rest) ||
        /^(127\.0\.0\.1|localhost)([:/]|$)/i.test(rest); // loopback（截圖腳本的本機伺服器），不是外部網址
      if (!ok) hits.push(`${f.rel}:${lineOf(f.text, m.index)} ${url}`);
    }
  }
  assert.deepEqual(hits, []);
});

test('no remote <script src> and no remote @import', () => {
  const scriptRe = new RegExp('<script[^>]*\\ssrc\\s*=\\s*["\']?(https?:)?//', 'i');
  const importRe = new RegExp('@import\\s+(url\\()?\\s*["\']?(https?:)?//', 'i');
  const linkRe = new RegExp('<link[^>]*\\shref\\s*=\\s*["\']?(https?:)?//', 'i');
  const hits = [];
  for (const f of files) {
    if (scriptRe.test(f.text)) hits.push(f.rel + ' remote script');
    if (importRe.test(f.text)) hits.push(f.rel + ' remote @import');
    if (linkRe.test(f.text)) hits.push(f.rel + ' remote <link>');
  }
  assert.deepEqual(hits, []);
});

test('no API keys or secrets committed', () => {
  const patterns = [/xai-[A-Za-z0-9]{20,}/, /sk-[A-Za-z0-9]{20,}/, /Bearer\s+[A-Za-z0-9._-]{20,}/];
  const hits = [];
  for (const f of files) for (const re of patterns) if (re.test(f.text)) hits.push(`${f.rel} ${re}`);
  assert.deepEqual(hits, []);
});

test('package.json has no dependencies and uses node --test', () => {
  const pkg = JSON.parse(fs.readFileSync(path.join(ROOT, 'package.json'), 'utf8'));
  assert.equal(pkg.dependencies, undefined);
  assert.equal(pkg.devDependencies, undefined);
  // 只用 node 內建測試（自動找 *.test.js；Node 24 不接受目錄參數 tests/）
  assert.match(pkg.scripts.test, /^node --test\b/);
  assert.equal(pkg.license, 'MIT');
  assert.match(fs.readFileSync(path.join(ROOT, 'LICENSE'), 'utf8'), /Copyright \(c\) 2026 sikmar0331/);
});
