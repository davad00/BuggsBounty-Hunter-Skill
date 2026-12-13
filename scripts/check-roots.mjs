#!/usr/bin/env node
// Finds one root cause reported by more than one finding. Variants of one root cause belong in one finding
// (listed under variants), not in duplicate directories. Killed, duplicate and invalid findings are ignored.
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
    console.log('root_cause_unique: no root cause is reported twice');
    process.exit(0);
  }
  for (const d of dups) {
    console.log(`root cause ${d.root_cause_id} appears in ${d.findings.length} findings: merge them into one finding with variants`);
    for (const f of d.findings) console.log(`  ${f.id}  ${f.dir}`);
  }
  process.exit(1);
}
