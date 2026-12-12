#!/usr/bin/env node
// Search the disclosed HackerOne reports CSV.
// Usage: node search-h1.mjs "<keyword>" [--type xss] [--program shopify] [--min-bounty 1000] [--limit 20]
import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const file = path.join(root, 'references/data/h1-reports.csv');
if (!fs.existsSync(file)) { console.error('Data not found. Run: node scripts/setup-data.mjs --h1-only'); process.exit(3); }

function parseCsv(s) {
  const out = []; let row = [], f = '', q = false;
  for (let i = 0; i < s.length; i++) {
    const c = s[i];
    if (q) { if (c === '"') { if (s[i + 1] === '"') { f += '"'; i++; } else q = false; } else f += c; }
    else if (c === '"') q = true;
    else if (c === ',') { row.push(f); f = ''; }
    else if (c === '\n') { row.push(f.replace(/\r$/, '')); out.push(row); row = []; f = ''; }
    else f += c;
  }
  if (f || row.length) { row.push(f); out.push(row); }
  return out;
}

const args = process.argv.slice(2);
const opt = {}; const words = [];
for (let i = 0; i < args.length; i++) {
  if (args[i].startsWith('--')) opt[args[i].slice(2)] = args[++i]; else words.push(args[i]);
}
if (!words.length && !opt.type && !opt.program) {
  console.log('Usage: node search-h1.mjs "<keyword>" [--type xss] [--program name] [--min-bounty N] [--limit N]');
  process.exit(1);
}
const rows = parseCsv(fs.readFileSync(file, 'utf8')); rows.shift();
const kw = words.join(' ').toLowerCase();
const limit = +(opt.limit || 20), minB = +(opt['min-bounty'] || 0);
const res = rows.filter(r => r.length >= 6).map(r => ({ program: r[0], title: r[1], link: r[2], up: +r[3] || 0, bounty: +r[4] || 0, type: r[5] }))
  .filter(r => (!kw || (r.title + ' ' + r.type).toLowerCase().includes(kw))
    && (!opt.type || r.type.toLowerCase().includes(opt.type.toLowerCase()))
    && (!opt.program || r.program.toLowerCase().includes(opt.program.toLowerCase()))
    && r.bounty >= minB)
  .sort((a, b) => b.bounty - a.bounty || b.up - a.up);
console.log(`${res.length} matches, showing ${Math.min(limit, res.length)}\n`);
for (const r of res.slice(0, limit)) console.log(`${r.bounty ? '$' + r.bounty : '-'}\t${r.up}\u25B2\t${r.program}\t${r.title}\n\thttps://${r.link}\t[${r.type}]`);
