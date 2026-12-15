#!/usr/bin/env node
// Regenerate the deterministic JSON, Markdown and source-register artifacts.
import fs from 'node:fs';
import { fileURLToPath } from 'node:url';
import { isMain } from './lib/util.mjs';
import { buildCatalog, renderCatalogMarkdown, renderSourcesMarkdown, validateCatalog } from './lib/vector-catalog.mjs';

const targets = {
  json: new URL('../references/attack-vectors.json', import.meta.url),
  markdown: new URL('../references/attack-vectors.md', import.meta.url),
  sources: new URL('../references/attack-vector-sources.md', import.meta.url),
};

export function generateVectorArtifacts({ check = false } = {}) {
  const catalog = buildCatalog();
  const errors = validateCatalog(catalog);
  if (errors.length) throw Error(errors.join('\n'));
  const outputs = {
    json: `${JSON.stringify(catalog, null, 2)}\n`,
    markdown: renderCatalogMarkdown(catalog),
    sources: renderSourcesMarkdown(),
  };
  const stale = [];
  for (const [key, url] of Object.entries(targets)) {
    const current = fs.existsSync(url) ? fs.readFileSync(url, 'utf8') : null;
    if (current === outputs[key]) continue;
    if (check) stale.push(url.pathname.split('/').pop());
    else fs.writeFileSync(fileURLToPath(url), outputs[key]);
  }
  return { catalog, stale };
}

if (isMain(import.meta.url)) {
  try {
    const check = process.argv.includes('--check');
    if (process.argv.length > (check ? 3 : 2)) throw Error('Usage: node scripts/build-vector-catalog.mjs [--check]');
    const { catalog, stale } = generateVectorArtifacts({ check });
    if (stale.length) throw Error(`Generated catalog is stale: ${stale.join(', ')}. Run node scripts/build-vector-catalog.mjs.`);
    console.log(`${check ? 'Verified' : 'Generated'} ${catalog.count} hypotheses in ${catalog.families.length} families; ${catalog.sources.length} sources.`);
  } catch (err) { console.error(err.message); process.exitCode = 2; }
}
