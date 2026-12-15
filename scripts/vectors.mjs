#!/usr/bin/env node
// Offline attack-vector discovery: search the catalog, inspect an entry and
// produce a scoped hypothesis plan. This script never contacts a target.
import fs from 'node:fs';
import { isMain } from './lib/util.mjs';
import { planVectors, searchVectors, validateCatalog } from './lib/vector-catalog.mjs';

const resource = new URL('../references/attack-vectors.json', import.meta.url);
const help = `Node 22+ · offline authorized attack-vector discovery
  node scripts/vectors.mjs stats [--json]
  node scripts/vectors.mjs families [--json]
  node scripts/vectors.mjs search <terms> [--family <id>] [--limit 25] [--json]
  node scripts/vectors.mjs show <AV-ID> [--json]
  node scripts/vectors.mjs plan --scope <policy-ref> --environment local|synthetic|staging|production --features object-ids,graphql [--roles a,b] [--limit 25] [--json]
  node scripts/vectors.mjs validate`;

export function loadCatalog() {
  if (!fs.existsSync(resource)) throw Error('Catalog not found. Run node scripts/build-vector-catalog.mjs first.');
  return JSON.parse(fs.readFileSync(resource, 'utf8'));
}

function parseArgs(args) {
  const out = { _: [] };
  for (let i = 0; i < args.length; i++) {
    const arg = args[i];
    if (!arg.startsWith('--')) { out._.push(arg); continue; }
    const key = arg.slice(2);
    if (key === 'json') out.json = true;
    else if (['family', 'limit', 'scope', 'environment', 'features', 'roles'].includes(key) && args[i + 1]) out[key] = args[++i];
    else throw Error(`Unknown or incomplete option: ${arg}`);
  }
  return out;
}

const summary = (v) => `${v.id} · ${v.title}\n  ${v.mechanism}\n  Check: ${v.safe_check}\n  Control: ${v.control}\n  Kill: ${v.kill_if}`;

if (isMain(import.meta.url)) {
  try {
    const [cmd, ...rest] = process.argv.slice(2);
    const args = parseArgs(rest);
    if (!cmd || cmd === '--help' || cmd === 'help') console.log(help);
    else if (cmd === 'validate' && !args._.length) {
      const catalog = loadCatalog();
      const errors = validateCatalog(catalog);
      if (errors.length) throw Error(errors.join('\n'));
      console.log(`Catalog OK: ${catalog.count} hypotheses, ${catalog.families.length} families, ${catalog.sources.length} sources.`);
    } else if (cmd === 'stats') {
      const c = loadCatalog();
      const result = { catalog_version: c.catalog_version, researched_at: c.researched_at, count: c.count, families: c.families.length, sources: c.sources.length };
      console.log(args.json ? JSON.stringify(result, null, 2) : `${c.count} hypotheses · ${c.families.length} families · ${c.sources.length} sources · researched ${c.researched_at}`);
    } else if (cmd === 'families') {
      const c = loadCatalog();
      console.log(args.json ? JSON.stringify(c.families, null, 2) : c.families.map((f) => `${f.id} · ${f.title} (${f.count})`).join('\n'));
    } else if (cmd === 'search') {
      const query = args._.join(' ');
      if (!query) throw Error('Provide search terms.');
      const limit = Number(args.limit ?? 25);
      if (!Number.isInteger(limit) || limit < 1 || limit > 200) throw Error('Limit must be an integer from 1 to 200.');
      const results = searchVectors(query, { family: args.family, limit }, loadCatalog());
      console.log(args.json ? JSON.stringify(results, null, 2) : results.map(summary).join('\n\n') || 'No matching hypotheses.');
    } else if (cmd === 'show') {
      if (args._.length !== 1) throw Error('Provide one vector ID.');
      const vector = loadCatalog().vectors.find((v) => v.id.toLowerCase() === args._[0].toLowerCase());
      if (!vector) throw Error(`Unknown vector: ${args._[0]}`);
      console.log(args.json ? JSON.stringify(vector, null, 2) : summary(vector));
    } else if (cmd === 'plan') {
      const limit = Number(args.limit ?? 25);
      if (!Number.isInteger(limit) || limit < 1 || limit > 200) throw Error('Limit must be an integer from 1 to 200.');
      const plan = planVectors({
        scope: args.scope,
        environment: args.environment,
        features: args.features,
        roles: args.roles?.split(',').map((s) => s.trim()).filter(Boolean) ?? [],
        limit,
      }, loadCatalog());
      console.log(args.json ? JSON.stringify(plan, null, 2) : [
        `${plan.state} · ${plan.environment} · ${plan.scope}`,
        `Features: ${plan.features.join(', ')} · roles: ${plan.roles.join(', ') || 'not specified'}`,
        plan.note,
        ...plan.vectors.map((v) => `${v.id} · ${v.title}\n  Check: ${v.safe_check}\n  Kill: ${v.kill_if}`),
      ].join('\n'));
    } else throw Error(help);
  } catch (err) { console.error(err.message); process.exitCode = 2; }
}
