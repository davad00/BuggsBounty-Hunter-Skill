#!/usr/bin/env node
// Refresh vendored companion skills from upstream. Usage: node scripts/sync-companions.mjs [--dry-run]
// Needs git. Copies selected plugins unmodified into vendor/ and prints the new commit SHAs.
// Compare the folders afterwards and update the pins in vendor/README.md.
import { execFileSync } from 'child_process';
import fs from 'fs';
import os from 'os';
import path from 'path';
import { fileURLToPath } from 'url';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const dry = process.argv.includes('--dry-run');
const tobPlugins = [
  'patching-bugs', 'regression-hunt', 'review-walkthrough', 'post-patch-validation', 'fp-check',
  'vulnerability-triage-brocards', 'variant-analysis', 'differential-review', 'cvss-scoring',
  'sharp-edges', 'insecure-defaults', 'audit-context-building', 'supply-chain-risk-auditor',
  'agentic-actions-auditor', 'firebase-apk-scanner', 'static-analysis', 'burpsuite-project-parser',
  'semgrep-rule-creator', 'semgrep-rule-variant-creator',
];
const skipDirs = /[\\/](\.git|\.venv|__pycache__|node_modules)([\\/]|$)/;
const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'bb-sync-'));
const git = (...a) => execFileSync('git', a, { encoding: 'utf8' }).trim();
const clone = (url, dir) => { git('clone', '--depth', '1', url, dir); return git('-C', dir, 'rev-parse', 'HEAD'); };
const copy = (src, dst) => {
  if (dry) { console.log(`[dry-run] ${src} -> ${dst}`); return; }
  fs.rmSync(dst, { recursive: true, force: true });
  fs.cpSync(src, dst, { recursive: true, filter: s => !skipDirs.test(s) });
};
try {
  const tob = path.join(tmp, 'tob');
  const oa = path.join(tmp, 'oa');
  const tobSha = clone('https://github.com/trailofbits/skills', tob);
  const oaSha = clone('https://github.com/openai/skills', oa);
  for (const p of tobPlugins) {
    const src = path.join(tob, 'plugins', p);
    if (!fs.existsSync(src)) { console.log(`MISSING upstream plugin: ${p}`); continue; }
    copy(src, path.join(root, 'vendor', 'trailofbits-skills', 'plugins', p));
  }
  copy(path.join(tob, 'LICENSE'), path.join(root, 'vendor', 'trailofbits-skills', 'LICENSE'));
  copy(path.join(oa, 'skills', '.curated', 'security-threat-model'), path.join(root, 'vendor', 'openai-security-threat-model'));
  console.log(`trailofbits/skills @ ${tobSha}\nopenai/skills @ ${oaSha}\nUpdate the pins in vendor/README.md.`);
} finally {
  fs.rmSync(tmp, { recursive: true, force: true });
}
