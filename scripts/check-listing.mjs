#!/usr/bin/env node
// 商品文案违规词检查：扫描 info.json 的 titleHint/description（或任意 --text 文本）
// 命中即 exit 1，并列出命中词与位置，供改写。
// 用法：
//   node check-listing.mjs --file data/products/<key>/info.json
//   node check-listing.mjs --text "任意待检文本"
import { readFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const args = process.argv.slice(2);
const get = (k) => { const i = args.indexOf('--' + k); return i >= 0 ? args[i + 1] : undefined; };

const skillDir = join(dirname(fileURLToPath(import.meta.url)), '..');
const words = readFileSync(join(skillDir, 'data', 'banned-words.txt'), 'utf8')
  .split('\n').map(s => s.trim()).filter(s => s && !s.startsWith('#'));

let text = get('text');
if (!text) {
  const file = get('file');
  if (!file) { console.error('usage: check-listing.mjs --file <info.json> | --text <text>'); process.exit(2); }
  const j = JSON.parse(readFileSync(file, 'utf8'));
  text = [j.titleHint, j.description].filter(Boolean).join('\n');
}

const hits = [];
for (const w of words) {
  const re = new RegExp(w.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'), 'gi');
  let m;
  while ((m = re.exec(text)) !== null) hits.push({ word: w, at: m.index, context: text.slice(Math.max(0, m.index - 15), m.index + w.length + 15) });
}

if (hits.length) {
  console.log(JSON.stringify({ ok: false, hits }, null, 2));
  console.error('违规词命中 ' + hits.length + ' 处，改写后才能发布。');
  process.exit(1);
}
console.log(JSON.stringify({ ok: true, checkedWords: words.length, chars: text.length }));
