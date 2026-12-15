#!/usr/bin/env node
// Check that a written answer follows references/response-format.md. Structure only; it never judges truth.
import fs from 'node:fs';
import { isMain } from './lib/util.mjs';
import { parseDiscovery, parseReview } from './lib/response.mjs';

const help = `Node 22+ · response format check
  node scripts/check-response.mjs <response.md> [--kind review|discovery] [--json]
Exit 0: the structure is valid. Exit 1: problems listed. Exit 2: input error.`;

if (isMain(import.meta.url)) {
  try {
    const args = process.argv.slice(2);
    if (!args.length || args.includes('--help')) { console.log(help); } else {
      const json = args.includes('--json');
      const kindAt = args.indexOf('--kind');
      const kind = kindAt >= 0 ? args[kindAt + 1] : null;
      const file = args.find((a, i) => !a.startsWith('--') && (kindAt < 0 || i !== kindAt + 1));
      if (!file || (kind && !['review', 'discovery'].includes(kind))) throw Error(help);
      const text = fs.readFileSync(file, 'utf8');
      const detected = kind ?? (/^##\s+Candidates\s*$/im.test(text) ? 'discovery' : 'review');
      let known = null;
      if (detected === 'discovery') {
        const catalog = new URL('../references/attack-vectors.json', import.meta.url);
        if (fs.existsSync(catalog)) known = new Set(JSON.parse(fs.readFileSync(catalog, 'utf8')).vectors.map((v) => v.id));
      }
      const parsed = detected === 'discovery' ? parseDiscovery(text, known) : parseReview(text);
      console.log(json ? JSON.stringify(parsed, null, 2) : (parsed.valid ? `Valid ${detected} response.` : parsed.errors.map((e) => `Problem: ${e}`).join('\n')));
      if (!parsed.valid) process.exitCode = 1;
    }
  } catch (err) { console.error(err.message); process.exitCode = 2; }
}
