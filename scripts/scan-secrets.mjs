#!/usr/bin/env node
// Secret, session-material and PII scan for report, evidence, harness and submission files.
// Usage: node scripts/scan-secrets.mjs <dir> [--allow <text>]...
// Output shows the kind, file and line, and a masked sample. It never prints the full match.
// A hit is a reason to redact or to justify an allow entry; it is not proof of a leak by itself.
import fs from 'node:fs';
import path from 'node:path';
import { walk, relPosix, isMain } from './lib/util.mjs';

export const PATTERNS = [
  ['aws_access_key', /\b(?:AKIA|ASIA)[0-9A-Z]{16}\b/g],
  ['github_token', /\b(?:gh[pousr]_[A-Za-z0-9]{30,}|github_pat_[A-Za-z0-9_]{22,})\b/g],
  ['private_key', /-----BEGIN (?:RSA |EC |OPENSSH |DSA |PGP )?PRIVATE KEY-----/g],
  ['slack_token', /\bxox[abprs]-[A-Za-z0-9-]{10,}/g],
  ['google_api_key', /\bAIza[0-9A-Za-z_-]{35}\b/g],
  ['jwt', /\beyJ[A-Za-z0-9_-]{8,}\.eyJ[A-Za-z0-9_-]{8,}\.[A-Za-z0-9_-]{8,}/g],
  ['session_material', /^[ \t]*(?:cookie|set-cookie|authorization)[ \t]*:[ \t]*\S.*$/gim],
  ['credential_assignment', /\b(?:password|passwd|secret|api[_-]?key|token)["']?\s*[:=]\s*["']?[^\s"',;}]{6,}/gi],
  ['bearer', /\bBearer\s+\S{8,}/gi],
  ['email', /\b[A-Za-z0-9._%+-]+@[A-Za-z0-9.-]+\.[A-Za-z]{2,}\b/g],
];

const MAX_BYTES = 5 * 1024 * 1024;

function mask(s) {
  return s.length <= 6 ? '***' : `${s.slice(0, 3)}***${s.slice(-2)}`;
}

export function scanText(text, allow = []) {
  const hits = [];
  for (const [kind, re] of PATTERNS) {
    re.lastIndex = 0;
    let m;
    let line = 1;
    let offset = 0;
    while ((m = re.exec(text)) !== null) {
      const value = m[0];
      const assigned = kind === 'credential_assignment' ? value.replace(/^.*?[:=]\s*["']?/, '') : value;
      if (allow.includes(value) || allow.includes(assigned)) continue;
      for (let i = offset; i < m.index; i++) if (text[i] === '\n') line++;
      offset = m.index;
      hits.push({ kind, line, sample: mask(value.trim()) });
      if (m[0].length === 0) re.lastIndex++;
    }
  }
  return hits;
}

// Scan every text file under root. skip(relPath) lets callers exclude folders.
export function scanTree(root, { allow = [], skip = () => false } = {}) {
  const results = [];
  for (const file of walk(root)) {
    const rel = relPosix(root, file);
    if (skip(rel)) continue;
    const stat = fs.statSync(file);
    if (stat.size > MAX_BYTES) {
      results.push({ file: rel, kind: 'skipped_too_large', line: 0, sample: `${stat.size} bytes` });
      continue;
    }
    const buf = fs.readFileSync(file);
    let text;
    try {
      if (buf.includes(0)) throw Error('binary');
      text = new TextDecoder('utf-8', { fatal: true }).decode(buf);
    } catch {
      results.push({ file: rel, kind: 'unscanned_binary', line: 0, sample: 'expected UTF-8 text' });
      continue;
    }
    for (const hit of scanText(text, allow)) results.push({ file: rel, ...hit });
  }
  return results;
}

// Only exact private control paths are excluded. Similarly named attachments still get scanned.
export function scanFinding(dir, allow = []) {
  return scanTree(dir, { allow, skip: (rel) => rel.startsWith('internal/') ||
    ['submission/MANIFEST.yaml', 'submission/APPROVAL.yaml', 'submission/SEND.lock'].includes(rel) });
}

if (isMain(import.meta.url)) {
  const args = process.argv.slice(2);
  const dir = args.find((a, i) => !a.startsWith('--') && args[i - 1] !== '--allow');
  if (!dir) {
    console.log('Usage: node scripts/scan-secrets.mjs <dir> [--allow <text>]...');
    process.exit(2);
  }
  const allow = args.flatMap((a, i) => (args[i - 1] === '--allow' ? [a] : []));
  const root = path.resolve(dir);
  const hits = fs.existsSync(path.join(root, 'finding.yaml')) ? scanFinding(root, allow) : scanTree(root, { allow });
  for (const h of hits) console.log(`${h.kind}\t${h.file}:${h.line}\t${h.sample}`);
  console.log(hits.length ? `${hits.length} hit(s). Redact them or add a justified --allow.` : 'redaction_pass: no hits');
  process.exit(hits.length ? 1 : 0);
}
