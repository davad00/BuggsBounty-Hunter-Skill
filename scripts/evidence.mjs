#!/usr/bin/env node
// Evidence hashing and manifest. Every evidence file records its command, environment, data type and hash.
// Usage:
//   node scripts/evidence.mjs add <finding-dir> <evidence/file> --command "<cmd>" --environment <env> --data synthetic|real [--result-class pass|product_fail|env_fail]
//   node scripts/evidence.mjs verify <finding-dir>
import fs from 'node:fs';
import path from 'node:path';
import * as Y from './lib/yaml-lite.mjs';
import { ENUMS } from './lib/enums.mjs';
import { atomicWrite, regularFile, sha256File, walk, relPosix, isMain } from './lib/util.mjs';
import { noteProgress } from './session.mjs';
import { scanText } from './scan-secrets.mjs';

const MANIFEST = path.join('evidence', 'MANIFEST.yaml');

export function readManifest(dir) {
  const file = path.join(dir, MANIFEST);
  if (!fs.existsSync(file)) return { schema: 1, entries: [] };
  const m = Y.read(regularFile(dir, 'evidence/MANIFEST.yaml'));
  if (m.schema !== 1 || !Array.isArray(m.entries) || m.entries.some((e) => !e || typeof e.path !== 'string')) {
    throw Error('Expected evidence schema 1 with a list of file records');
  }
  return m;
}

export function addEvidence(dir, relFile, meta) {
  const file = path.resolve(dir, relFile);
  const evRoot = path.resolve(dir, 'evidence');
  if (!file.startsWith(evRoot + path.sep)) throw new Error('evidence files must live under evidence/');
  if (relPosix(dir, file).toLowerCase() === 'evidence/manifest.yaml') throw Error('Cannot record the manifest as evidence');
  regularFile(dir, relPosix(dir, file));
  if (fs.existsSync(path.join(dir, 'submission', 'MANIFEST.yaml'))) throw Error('Frozen record: use a new revision for changed evidence.');
  if (!meta.command || !String(meta.command).trim()) throw new Error('--command is required');
  if (scanText(String(meta.command)).length) throw Error('Redact the evidence source description before recording it.');
  if (!ENUMS.environment.includes(meta.environment)) throw new Error(`--environment must be one of ${ENUMS.environment.join(', ')}`);
  if (!ENUMS.data.includes(meta.data)) throw new Error('--data must be synthetic or real');
  const resultClass = meta.resultClass ?? 'pass';
  if (!ENUMS.result_class.includes(resultClass)) throw new Error('--result-class must be pass, product_fail or env_fail');
  const entry = {
    path: relPosix(dir, file),
    sha256: sha256File(file),
    bytes: fs.statSync(file).size,
    command: String(meta.command),
    environment: meta.environment,
    data: meta.data,
    result_class: resultClass,
    recorded_at: new Date().toISOString(),
  };
  const manifest = readManifest(dir);
  const kept = manifest.entries.filter((e) => e.path !== entry.path);
  manifest.entries = [...kept, entry];
  fs.mkdirSync(path.dirname(path.join(dir, MANIFEST)), { recursive: true });
  atomicWrite(path.join(dir, MANIFEST), Y.stringify(manifest));
  noteProgress(dir, 'evidence', { done: `Recorded ${entry.path}`, next: 'Check the cited passages and claim limits.' });
  return entry;
}

// Returns { ok, problems[] }. Checks hashes, missing files and unlisted files under evidence/.
export function verifyEvidence(dir) {
  const problems = [];
  let manifest;
  try { manifest = readManifest(dir); }
  catch (err) { return { ok: false, problems: [`Invalid evidence manifest: ${err.message}`] }; }
  const listed = new Set();
  for (const e of manifest.entries) {
    if (listed.has(e.path)) problems.push(`duplicate evidence entry: ${e.path}`);
    listed.add(e.path);
    for (const field of ['path', 'sha256', 'command', 'environment', 'data', 'result_class', 'recorded_at']) {
      if (!e[field]) problems.push(`evidence ${e.path ?? '?'}: missing ${field}`);
    }
    if (!e.path.startsWith('evidence/') || e.path.toLowerCase() === 'evidence/manifest.yaml') problems.push(`invalid evidence path: ${e.path}`);
    else {
      try {
        const file = regularFile(dir, e.path);
        if (sha256File(file) !== e.sha256) problems.push(`evidence ${e.path}: hash changed since it was recorded`);
      } catch { problems.push(`evidence ${e.path}: file missing or invalid path`); }
    }
    if (!ENUMS.environment.includes(e.environment) || !ENUMS.data.includes(e.data) || !ENUMS.result_class.includes(e.result_class)) {
      problems.push(`evidence ${e.path}: invalid environment, data type or result class`);
    }
  }
  for (const file of walk(path.join(dir, 'evidence'))) {
    const rel = relPosix(dir, file);
    if (rel !== relPosix(dir, path.join(dir, MANIFEST)) && !listed.has(rel)) {
      problems.push(`evidence ${rel}: not in MANIFEST.yaml (record it with evidence.mjs add)`);
    }
  }
  return { ok: problems.length === 0, problems };
}

function flag(args, name) {
  const i = args.indexOf(`--${name}`);
  return i > -1 ? args[i + 1] : undefined;
}

if (isMain(import.meta.url)) {
  const [cmd, dir, file] = process.argv.slice(2);
  const args = process.argv.slice(2);
  if (cmd === 'add' && dir && file) {
    try {
      const e = addEvidence(path.resolve(dir), file, {
        command: flag(args, 'command'),
        environment: flag(args, 'environment'),
        data: flag(args, 'data'),
        resultClass: flag(args, 'result-class'),
      });
      console.log(`recorded ${e.path} sha256=${e.sha256}`);
    } catch (err) {
      console.error(err.message);
      process.exit(2);
    }
  } else if (cmd === 'verify' && dir) {
    const r = verifyEvidence(path.resolve(dir));
    console.log(r.ok ? 'evidence_hashes_pass' : r.problems.join('\n'));
    process.exit(r.ok ? 0 : 1);
  } else {
    console.log('Usage:\n  node scripts/evidence.mjs add <finding-dir> <evidence/file> --command "<cmd>" --environment <env> --data synthetic|real [--result-class pass|product_fail|env_fail]\n  node scripts/evidence.mjs verify <finding-dir>');
    process.exit(2);
  }
}
