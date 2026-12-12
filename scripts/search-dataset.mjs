#!/usr/bin/env node
// Search the extracted dataset material.
// Usage: node search-dataset.mjs <links|tools|text> "<keyword>" [--limit 20]
import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const D = path.join(root, 'references/data');
if (!fs.existsSync(D) || !fs.readdirSync(D).some(f => /writeup-links|tools-from-dataset|dataset-clean/.test(f))) { console.error('Data not found. Run: node scripts/setup-data.mjs --dataset-only'); process.exit(3); }
const [mode, ...rest] = process.argv.slice(2);
let limit = 20; const words = [];
for (let i = 0; i < rest.length; i++) { if (rest[i] === '--limit') limit = +rest[++i]; else words.push(rest[i]); }
const kw = words.join(' ').toLowerCase();
if (!['links', 'tools', 'text'].includes(mode) || !kw) {
  console.log('Usage: node search-dataset.mjs <links|tools|text> "<keyword>" [--limit N]');
  process.exit(1);
}
if (mode === 'links' || mode === 'tools') {
  const f = mode === 'links' ? 'writeup-links.md' : 'tools-from-dataset.md';
  const hits = fs.readFileSync(path.join(D, f), 'utf8').split('\n').filter(l => l.startsWith('- ') && l.toLowerCase().includes(kw));
  console.log(`${hits.length} matches, showing ${Math.min(limit, hits.length)}\n`);
  hits.slice(0, limit).forEach(l => console.log(l));
} else {
  const lines = fs.readFileSync(path.join(D, 'dataset-clean.jsonl'), 'utf8').split('\n').filter(Boolean);
  let n = 0, shown = 0;
  for (const l of lines) {
    const o = JSON.parse(l); const i = o.text.toLowerCase().indexOf(kw);
    if (i < 0) continue; n++;
    if (shown < limit) { shown++; console.log(`[row ${o.id}] ${o.prompt}\n  ...${o.text.slice(Math.max(0, i - 120), i + 280).replace(/\s+/g, ' ')}...\n`); }
  }
  console.log(`${n} matching rows`);
}
