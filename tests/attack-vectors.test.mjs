import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { execFileSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { FAMILIES, SOURCES } from '../scripts/lib/vector-taxonomy/index.mjs';
import {
  CATALOG_VERSION,
  EXPECTED_PER_FAMILY,
  EXPECTED_VECTORS,
  buildCatalog,
  planVectors,
  renderCatalogMarkdown,
  renderSourcesMarkdown,
  searchVectors,
  validateCatalog,
} from '../scripts/lib/vector-catalog.mjs';

const read = (name) => fs.readFileSync(new URL(`../references/${name}`, import.meta.url), 'utf8');

test('catalog has 25 curated families and exactly 1,250 unique hypotheses', () => {
  const catalog = buildCatalog();
  assert.equal(FAMILIES.length, 25);
  assert.equal(catalog.count, EXPECTED_VECTORS);
  assert.equal(catalog.catalog_version, CATALOG_VERSION);
  assert.deepEqual(validateCatalog(catalog), []);
  assert.equal(catalog.vectors[0].id, 'AV-BOLA-001');
  assert.equal(catalog.vectors.at(-1).number, 1250);
  for (const family of FAMILIES) {
    assert.equal(family.patterns.length, 10, `${family.id} must have ten mechanisms`);
    assert.equal(family.contexts.length, 5, `${family.id} must have five surfaces`);
  }
  for (const family of catalog.families) assert.equal(family.count, EXPECTED_PER_FAMILY);
});

test('every item is an evidence-gated hypothesis, not a pre-validated finding', () => {
  const catalog = buildCatalog();
  for (const vector of catalog.vectors) {
    assert.equal(vector.status, 'hypothesis');
    assert.match(vector.preconditions[0], /Written authorization/);
    assert.ok(vector.signal.length > 20);
    assert.ok(vector.control.length > 20);
    assert.ok(vector.kill_if.length > 20);
    assert.match(vector.evidence, /control/);
    assert.ok(vector.source_ids.length >= 2);
    assert.ok(!vector.mechanism.includes('{surface}'));
  }
});

test('source register is unique, HTTPS and fully referenced', () => {
  assert.equal(new Set(SOURCES.map((s) => s.id)).size, SOURCES.length);
  assert.equal(new Set(SOURCES.map((s) => s.url)).size, SOURCES.length);
  const used = new Set(FAMILIES.flatMap((f) => f.sources));
  for (const source of SOURCES) {
    assert.match(source.id, /^S\d{2}$/);
    assert.ok(source.url.startsWith('https://'));
    assert.ok(used.has(source.id), `${source.id} should be used by a family`);
  }
});

test('generated artifacts are current and contain the full itemized list', () => {
  const catalog = buildCatalog();
  assert.equal(read('attack-vectors.md'), renderCatalogMarkdown(catalog));
  assert.equal(read('attack-vector-sources.md'), renderSourcesMarkdown());
  assert.deepEqual(JSON.parse(read('attack-vectors.json')), catalog);
  assert.match(read('attack-vectors.md'), /### 0001 · AV-BOLA-001/);
  assert.match(read('attack-vectors.md'), /### 1250 · AV-RESEARCH-050/);
  assert.equal((read('attack-vectors.md').match(/^### \d{4} · AV-/gm) ?? []).length, 1250);
});

test('search finds recent research mechanisms and supports family filters', () => {
  const catalog = buildCatalog();
  assert.equal(searchVectors('redirect loop', { limit: 1 }, catalog)[0].family, 'ssrf-outbound');
  assert.equal(searchVectors('ORM relationship', { limit: 1 }, catalog)[0].family, 'sql-nosql');
  assert.equal(searchVectors('tool description', { limit: 1 }, catalog)[0].family, 'mcp-agent');
  const filtered = searchVectors('authorization', { family: 'bola', limit: 100 }, catalog);
  assert.ok(filtered.length > 0);
  assert.ok(filtered.every((v) => v.family === 'bola'));
  assert.equal(searchVectors('', {}, catalog).length, 0);
});

test('plans require scope and return coverage-ordered hypotheses without probing', () => {
  const catalog = buildCatalog();
  assert.throws(() => planVectors({ environment: 'local', features: 'graphql' }, catalog), /scope/);
  assert.throws(() => planVectors({ scope: 'local', environment: 'internet', features: 'graphql' }, catalog), /environment/);
  const plan = planVectors({
    scope: 'local lab policy', environment: 'local', features: 'object-ids,graphql',
    roles: ['anonymous', 'user'], limit: 12,
  }, catalog);
  assert.equal(plan.state, 'hypothesis');
  assert.equal(plan.vectors.length, 12);
  assert.match(plan.note, /not a severity ranking/);
  assert.ok(plan.vectors.every((v) => v.preconditions[0].includes('Written authorization')));
  assert.ok(plan.available >= 12);
});

test('CLI works offline from the repository and installed layout', () => {
  const cli = fileURLToPath(new URL('../scripts/vectors.mjs', import.meta.url));
  const stats = JSON.parse(execFileSync(process.execPath, [cli, 'stats', '--json'], { encoding: 'utf8' }));
  assert.equal(stats.count, 1250);
  const shown = JSON.parse(execFileSync(process.execPath, [cli, 'show', 'AV-SSRF-016', '--json'], { encoding: 'utf8' }));
  assert.equal(shown.family, 'ssrf-outbound');
  const plan = JSON.parse(execFileSync(process.execPath, [
    cli, 'plan', '--scope', 'local lab', '--environment', 'local', '--features', 'mcp', '--limit', '3', '--json',
  ], { encoding: 'utf8' }));
  assert.equal(plan.vectors.length, 3);
  assert.ok(plan.vectors.every((v) => ['mcp-agent', 'llm-rag'].includes(v.family)));
});
