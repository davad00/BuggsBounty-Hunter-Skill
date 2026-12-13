#!/usr/bin/env node
// Flag matching labels for review. Labels alone do not establish a shared cause or remedy.
// Usage: node scripts/check-roots.mjs <findings-root>
import path from 'node:path';
import * as Y from './lib/yaml-lite.mjs';
import { walk, isMain } from './lib/util.mjs';

export function findRootDuplicates(root) {
  const groups = new Map();
  for (const file of walk(root, (p) => path.basename(p) === 'finding.yaml')) {
    const f = Y.read(file);
    if (!f.root_cause_id) continue;
    if (f.status?.research === 'killed' || ['duplicate', 'invalid'].includes(f.status?.submission)) continue;
    const key = f.root_cause_id.normalize('NFKC').trim().toLowerCase().replace(/\s+/g, ' ');
    const list = groups.get(key) ?? [];
    list.push({ id: f.id, dir: path.dirname(file) });
    groups.set(key, list);
  }
  return [...groups]
    .filter(([, list]) => list.length > 1)
    .map(([root_cause_id, findings]) => ({ root_cause_id, findings }));
}

if (isMain(import.meta.url)) {
  const root = path.resolve(process.argv[2] ?? '.');
  const dups = findRootDuplicates(root);
  if (!dups.length) {
    console.log('No repeated root-cause labels among active records. Different labels may still describe the same cause.');
    process.exit(0);
  }
  for (const d of dups) {
    console.log(`Possible duplicate: label ${d.root_cause_id} appears in ${d.findings.length} findings. Compare the documented mechanism and remedy before recommending consolidation.`);
    for (const f of d.findings) console.log(`  ${f.id}  ${f.dir}`);
  }
  process.exit(1);
}
