'use strict';
// 產生故事樣本（供人工檢視語句）：node tools/samples.js
const Story = require('../js/story.js');

const SAMPLES = [
  { name: '小明', type: 'child', place: 'forest', moral: 'courage', length: 'long', lang: 'zh-TW', seed: 20261206 },
  { name: '小花', type: 'animal', place: 'beach', moral: 'sharing', length: 'long', lang: 'zh-TW', seed: 314159 },
  { name: '阿布', type: 'robot', place: 'snow', moral: 'gratitude', length: 'long', lang: 'zh-TW', seed: 271828 },
  { name: 'Mia', type: 'cloud', place: 'garden', moral: 'patience', length: 'long', lang: 'en', seed: 4242 },
  { name: 'Leo', type: 'star', place: 'village', moral: 'honesty', length: 'medium', lang: 'en', seed: 98765 }
];

const out = [];
SAMPLES.forEach((input, i) => {
  const s = Story.generateStory(input);
  const m = s.meta;
  out.push('='.repeat(60));
  out.push(`樣本 Sample ${i + 1}｜${m.lang}｜${m.labels.type}／${m.labels.place}／${m.labels.moral}／${m.labels.length}｜seed ${s.seed}｜plot ${m.plot + 1}`);
  out.push('='.repeat(60));
  out.push('《' + s.title + '》');
  out.push('');
  s.paragraphs.forEach((p, j) => { out.push(`(${j + 1}) ${p}`); out.push(''); });
});
process.stdout.write(out.join('\n') + '\n');
