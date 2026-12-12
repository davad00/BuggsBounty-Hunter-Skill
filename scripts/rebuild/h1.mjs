import path from 'path'; import { fileURLToPath } from 'url';
const SK = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../..');
import fs from 'fs';
const D = SK + '/references/data';
const H = D + '/h1-top-by-weakness';
fs.mkdirSync(H, { recursive: true });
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
const rows = parseCsv(fs.readFileSync('h1.csv', 'utf8'));
const head = rows.shift();
const reps = rows.filter(r => r.length >= 6).map(r => ({ program: r[0], title: r[1], link: r[2], up: +r[3] || 0, bounty: +r[4] || 0, type: r[5] || 'Unknown' }));
console.log('reports', reps.length, 'with bounty', reps.filter(r => r.bounty > 0).length);
fs.writeFileSync(D + '/h1-reports.csv', fs.readFileSync('h1.csv', 'utf8'));

const by = new Map();
for (const r of reps) { if (!by.has(r.type)) by.set(r.type, []); by.get(r.type).push(r); }
const types = [...by.entries()].sort((a, b) => b[1].length - a[1].length);
const slug = s => s.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '').slice(0, 60);
let idx = '# HackerOne disclosed reports by weakness\n\nSource: reddelexc/hackerone-reports data.csv (' + reps.length + ' disclosed reports). Each file lists the top 50 by bounty, then upvotes. Full data: `../h1-reports.csv`. Search with `node scripts/search-h1.mjs <keyword>`.\n\nLinks are `hackerone.com/reports/<id>`. Read the report before citing it. Titles tell you the bug class, not whether the technique still works.\n\n| Weakness | Reports | File |\n|---|---|---|\n';
for (const [t, arr] of types) {
  if (arr.length < 5) continue;
  arr.sort((a, b) => b.bounty - a.bounty || b.up - a.up);
  const f = slug(t) + '.md';
  let md = `# ${t}: top disclosed HackerOne reports\n\n${arr.length} reports in the source. Top 50 shown.\n\n| Bounty | Upvotes | Program | Title | Link |\n|---|---|---|---|---|\n`;
  md += arr.slice(0, 50).map(r => `| ${r.bounty ? '$' + r.bounty : '-'} | ${r.up} | ${r.program} | ${r.title.replace(/\|/g, '/').slice(0, 140)} | https://${r.link} |`).join('\n') + '\n';
  fs.writeFileSync(`${H}/${f}`, md);
  idx += `| ${t} | ${arr.length} | [${f}](h1-top-by-weakness/${f}) |\n`;
}
fs.writeFileSync(D + '/h1-index.md', idx);
console.log('weakness files', types.filter(t => t[1].length >= 5).length);
console.log(types.slice(0, 25).map(t => t[0] + ':' + t[1].length).join(' | '));

