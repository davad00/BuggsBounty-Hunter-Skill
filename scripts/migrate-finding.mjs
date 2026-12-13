#!/usr/bin/env node
// Make a fresh draft. Never overwrite an original, inherit approval, or invent line references.
import fs from 'node:fs';
import path from 'node:path';
import * as Y from './lib/yaml-lite.mjs';
import { isMain, regularFile, textFile } from './lib/util.mjs';
import { snapshotOf } from './lint-finding.mjs';
import { readManifest, verifyEvidence } from './evidence.mjs';
import { checkpoint } from './session.mjs';

export function migrate(source, output) {
  const src = fs.realpathSync(source);
  const dest = path.join(fs.realpathSync(path.dirname(path.resolve(output))), path.basename(path.resolve(output)));
  const rel = path.relative(src, dest);
  if (!rel || (!path.isAbsolute(rel) && !rel.startsWith(`..${path.sep}`))) throw Error('Use a new folder outside the source finding.');
  const f = Y.read(regularFile(src, 'finding.yaml'));
  if (![2, 3].includes(f.schema) || !Array.isArray(f.claims) || !f.status) throw Error('Expected a schema 2 or 3 finding.');
  const ev = verifyEvidence(src);
  if (!ev.ok) throw Error(ev.problems.join('\n'));
  const original = textFile(regularFile(src, 'REPORT.md'));
  if (f.schema === 2) {
    f.claims = f.claims.map((c) => ({
      id: c.id, text: c.text, environment: f.target.environment,
      classification: 'unverified', confidence: 'low', limitations: [],
      evidence: c.evidence.map((p) => ({ path: p, lines: null })),
    }));
  }
  for (const c of f.claims) c.review_status = 'pending';
  f.revision = f.schema === 2 ? 1 : f.revision + 1;
  if (!Number.isSafeInteger(f.revision) || f.revision < 1) throw Error('Invalid finding revision');
  f.schema = 3;
  f.status.report = 'draft';
  f.status.submission = 'unsubmitted';
  f.vendor_disposition = { value: 'none', next_action: null, follow_up: null };
  f.explanation = { status: 'pending', verified_by: null, verified_at: null, package_sha256: null };
  const snapshot = `<!-- status-snapshot: ${snapshotOf(f.status)} -->`;
  const old = /<!--\s*status-snapshot:.*?-->/;
  const report = old.test(original) ? original.replace(old, snapshot) : `${snapshot}\n\n${original}`;
  fs.mkdirSync(dest, { mode: 0o700 });
  try {
    Y.write(path.join(dest, 'finding.yaml'), f);
    fs.writeFileSync(path.join(dest, 'REPORT.md'), report);
    const copy = (name) => {
      const file = regularFile(src, name);
      const to = path.join(dest, name);
      fs.mkdirSync(path.dirname(to), { recursive: true, mode: 0o700 });
      fs.copyFileSync(file, to, fs.constants.COPYFILE_EXCL);
    };
    if (fs.existsSync(path.join(src, 'evidence', 'MANIFEST.yaml'))) {
      copy('evidence/MANIFEST.yaml');
      for (const e of readManifest(src).entries) copy(e.path);
    }
    if (fs.existsSync(path.join(src, 'internal', 'environment-ledger.yaml'))) copy('internal/environment-ledger.yaml');
    const check = verifyEvidence(dest);
    if (!check.ok) throw Error(check.problems.join('\n'));
    checkpoint(dest, 'start', { mode: 'REVIEW', next: 'Recheck each classification, citation range and limitation before review.' });
    return f;
  } catch (err) {
    fs.rmSync(dest, { recursive: true, force: true });
    throw err;
  }
}

if (isMain(import.meta.url)) {
  try {
    const [input, output] = process.argv.slice(2);
    if (!input || !output) throw Error('Usage: migrate-finding.mjs <source> <new-draft-dir>');
    const f = migrate(input, output);
    console.log(`Created ${f.id} draft in ${output}. Inspect its citations. Prior decisions, private notes and harness files remain in the original.`);
  } catch (err) { console.error(err.message); process.exitCode = 1; }
}
