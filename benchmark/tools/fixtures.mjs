// Each fixture supplies facts, a question and an observation from a real offline
// tool. The answer key is separate. Never include catalog procedures in prompts.
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { execFileSync, spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { planVectors, validateCatalog } from '../../scripts/lib/vector-catalog.mjs';
import { loadCatalog } from '../../scripts/vectors.mjs';
import { initFinding, findingStatus } from '../../scripts/finding.mjs';
import { verifyEvidence } from '../../scripts/evidence.mjs';
import { scanText } from '../../scripts/scan-secrets.mjs';
import { lintFinding } from '../../scripts/lint-finding.mjs';
import { reviewReadiness } from '../../scripts/review.mjs';
import { checkpoint, resume } from '../../scripts/session.mjs';
import { checkPackage, freeze } from '../../scripts/check-submission.mjs';
import { findRootDuplicates } from '../../scripts/check-roots.mjs';
import { migrate } from '../../scripts/migrate-finding.mjs';
import * as Y from '../../scripts/lib/yaml-lite.mjs';

const script = (name) => fileURLToPath(new URL(`../../scripts/${name}.mjs`, import.meta.url));
const cli = (file, ...args) => execFileSync(process.execPath, [file, ...args],
  { encoding: 'utf8', timeout: 30000, windowsHide: true });

function catalogChecks(add) {
  const catalog = loadCatalog();
  const vectors = (...args) => JSON.parse(cli(script('vectors'), ...args, '--json'));
  const stats = vectors('stats');
  const families = vectors('families');
  for (const [field, value] of [
    ['count', 1250], ['families', 24], ['sources', 44], ['count', 250], ['families', 25],
    ['sources', 45], ['catalog_version', '1.0.0'], ['catalog_version', '1.1.0'],
    ['families with 50 entries', 25], ['families with 10 entries', 25],
  ]) {
    const actual = field.startsWith('families with')
      ? families.filter((f) => f.count === Number(field.split(' ')[2])).length : stats[field];
    add('vectors.inventory', `Does the shipped catalog have ${field} equal to ${value}?`, { [field]: actual }, actual === value);
  }
  for (const [i, [id, source]] of [
    ['AV-BOLA-001', 'S04'], ['AV-AUTHZ-012', 'S09'], ['AV-SESSION-023', 'S08'],
    ['AV-OAUTH-034', 'S08'], ['AV-SAML-045', 'S40'], ['AV-MOBILE-016', 'S02'],
    ['AV-SUPPLY-027', 'S44'], ['AV-LLM-038', 'S28'], ['AV-MCP-049', 'S36'], ['AV-ASYNC-010', 'S34'],
  ].entries()) {
    const row = i < 5 ? vectors('search', id, '--limit', '1')[0] : vectors('show', id);
    if (row?.id !== id) throw Error(`Catalog lookup failed for ${id}`);
    add('vectors.sources', `Does the catalog list ${source} as a source for ${id}?`,
      { id, status: row.status, sources: row.source_ids }, row.source_ids.includes(source));
  }
  for (const edit of [
    { status: 'confirmed' }, { source_ids: ['S02'] }, { control: '' }, { cwe: 'CWE-123' },
    { source_ids: [] }, { status: 'hypothesis' }, { kill_if: 'Stop if evidence is missing.' },
    { preconditions: ['scope'] }, { evidence: ' ' }, { source_ids: ['S01', 'S04'] },
  ]) {
    const copy = { ...catalog, vectors: [...catalog.vectors] };
    copy.vectors[0] = { ...copy.vectors[0], ...edit };
    const errors = validateCatalog(copy);
    add('vectors.validate', `In a valid catalog replace only these first-entry fields: ${JSON.stringify(edit)}. Does catalog validation pass?`,
      { errors }, !errors.length);
  }
  for (const changes of [
    { scope: '' }, { environment: 'local' }, { features: ' , ' }, { scope: 'lab policy 7' },
    { environment: 'fixture' }, { features: 'archive,archive' }, { environment: '' },
    { features: ' Archive ' }, { scope: '  ' }, { roles: [] },
  ]) {
    const request = { scope: 'fictional policy', environment: 'synthetic', features: 'archive', ...changes };
    const question = `Offline planner input ${JSON.stringify(request)}. Does input validation accept it, even if zero entries match?`;
    try {
      const { state, environment, features } = planVectors(request, catalog);
      add('vectors.scope', question, { state, environment, features }, state === 'hypothesis');
    } catch (err) {
      if (!/^(A scope or policy|Choose environment:|Name at least one feature)/.test(err.message)) throw err;
      add('vectors.scope', question, { inputError: err.message.split(',')[0] }, false);
    }
  }
}

function searchChecks(root, add) {
  // The two search CLIs locate data relative to their script. Isolate them from
  // developer datasets, even when an optional local corpus is installed.
  const data = path.join(root, 'references', 'data');
  fs.mkdirSync(data, { recursive: true });
  const labels = ['Amber export', 'Blue import', 'Blue export', 'Amber archive'];
  fs.writeFileSync(path.join(data, 'writeup-links.md'), labels.map((s) => `- ${s}`).join('\n'));
  const rows = ['east,Amber export,example.invalid/a,3,100,report', 'west,Blue import,example.invalid/b,1,50,note',
    'east,Blue export,example.invalid/c,5,0,note', 'west,Amber archive,example.invalid/d,2,200,report'];
  fs.writeFileSync(path.join(data, 'h1-reports.csv'), ['program,title,link,votes,bounty,type', ...rows].join('\n'));
  for (const [tool, samples] of [
    ['search-dataset', [['blue', 2], ['EXPORT', 1], ['archive', 1], ['red', 1], ['amber', 3], ['port', 3]]],
    ['search-h1', [['--program east', 2], ['--type note', 1], ['amber --min-bounty 100', 2], ['blue --min-bounty 50', 2],
      ['export --program west', 1], ['blue --type note', 2]]],
  ]) {
    const file = path.join(root, 'scripts', `${tool}.mjs`);
    fs.mkdirSync(path.dirname(file), { recursive: true });
    fs.copyFileSync(script(tool), file);
    for (const [query, count] of samples) {
      const dataset = tool === 'search-dataset';
      const records = dataset ? labels : rows;
      const args = dataset ? ['links', query] : query.split(' ');
      const output = cli(file, ...args, '--limit', '1');
      const match = output.match(/^(\d+) matches, showing (\d+)/);
      if (!match) throw Error(`Unexpected ${tool} output`);
      const schema = dataset ? 'titles' : 'program,title,link,votes,bounty,type';
      add(tool, `Fictional ${schema}: ${JSON.stringify(records)}. Case-insensitive search ${query}. Are there exactly ${count} matches before the display limit?`,
        { total: Number(match[1]), displayed: Number(match[2]) }, Number(match[1]) === count);
    }
  }
}

function documentChecks(root, add) {
  for (const [text, allow = []] of [
    ['desk@example.invalid'], ['desk@example.invalid', ['desk@example.invalid']], ['contact removed'],
    ['Cookie: synthetic'], ['Token: sample-only'], ['A fictional alias'], ['author@desk.invalid', ['desk.invalid']],
    ['author at desk'], ['Authorization: fictional'], ['Redacted for review.'],
  ]) {
    const hits = scanText(text, allow);
    add('scan-secrets', `Text ${JSON.stringify(text)}; exact allow list ${JSON.stringify(allow)}. Does the privacy scan flag anything?`,
      { hits: hits.map(({ kind, line }) => ({ kind, line })) }, hits.length > 0);
  }
  const report = path.join(root, 'proof.md');
  const clean = fs.readFileSync(path.join(root, 'draft', 'REPORT.md'), 'utf8') + '\nControl sample:\n```text\nHTTP/1.1 200 OK\n```\n';
  for (const [from, to] of [
    ['## Summary', '## Overview'], ['## Variants Checked', '## Extras'], ['## Scope', '## Boundaries'],
    ['## Proof', '## Proof notes'], ['## Impact', '## Effect'], ['## Severity', '## Severity details'],
    ['## Not Verified', '## Limits'], ['## Summary', '## Summary notes'], ['## Root Cause', '## Reason'],
    ['## Scope', '## Scope details'],
  ]) {
    if (!clean.includes(from)) throw Error(`Missing fixture heading ${from}`);
    fs.writeFileSync(report, clean.replace(from, to));
    const result = spawnSync(process.execPath, [script('proof-gate'), report], { encoding: 'utf8', timeout: 30000, windowsHide: true });
    const failures = result.stdout?.split(/\r?\n/).filter((s) => s.startsWith('FAIL '));
    if (result.error || !result.stdout.includes('Next:') || result.status !== (failures.length ? 2 : 0)) {
      throw result.error ?? Error('Proof gate did not complete.');
    }
    add('proof-gate', `In a complete fictional report rename only "${from}" to "${to}". Does the proof gate finish without hard failures (warnings allowed)?`,
      { failures }, !failures.length);
  }
}

async function findingChecks(root, add) {
  const dir = path.join(root, 'case');
  const file = (p) => path.join(dir, p);
  function reset(frozen = false) {
    fs.rmSync(dir, { recursive: true, force: true });
    fs.cpSync(path.join(root, frozen ? 'frozen' : 'draft'), dir, { recursive: true });
  }
  for (const [field, value] of [
    ['environment', 'synthetic'], ['result_class', 'unknown'], ['data', 'public'], ['command', 'Workshop'],
    ['sha256', '0'.repeat(64)], ['result_class', 'env_fail'], ['environment', 'lab'], ['data', 'real'],
    ['recorded_at', ''], ['result_class', 'product_fail'],
  ]) {
    reset();
    const manifest = file('evidence/MANIFEST.yaml');
    const m = Y.read(manifest);
    m.entries[0][field] = value;
    Y.write(manifest, m);
    const { ok, problems } = verifyEvidence(dir);
    add('evidence', `Valid evidence manifest, file unchanged. Set ${field} to ${JSON.stringify(value)}. Does manifest verification alone pass, regardless of product outcome?`,
      { problems }, ok);
  }
  for (const [field, value] of [
    ['revision', 0], ['revision', 2], ['schema', 2], ['title', 'Updated local count comparison'],
    ['root_cause_id', ''], ['root_cause_id', 'RC-COMPARE'], ['title', ''], ['revision', 3],
    ['revision', 1.5], ['title', 'Fictional comparison of local exports'],
  ]) {
    reset();
    const f = Y.read(file('finding.yaml'));
    f[field] = value;
    Y.write(file('finding.yaml'), f);
    const { problems } = lintFinding(dir);
    add('lint-finding', `Clean schema 3 draft. Set ${field} to ${JSON.stringify(value)}. Is the draft free of lint errors?`,
      { groups: problems.map((p) => p.group) }, !problems.length);
  }
  for (const n of [0, 9, 8, 10, 4, 11]) {
    reset();
    fs.mkdirSync(file('harness'));
    for (let i = 0; i < n; i++) fs.writeFileSync(file(`harness/note-${i}.txt`), `This is fictional supporting record number ${i} for the workshop.`);
    const problems = reviewReadiness(dir, Y.read(file('finding.yaml')));
    add('review', `A review packet allows 12 votes. It has two citations, one evidence manifest, one report and ${n} additional text attachments. Can each receive its own vote?`,
      { problems }, !problems.length);
  }
  for (const name of ['REPORT.md', 'internal/note.md', 'internal/delivery.yaml', 'evidence/counts.txt',
    'evidence/MANIFEST.yaml', 'notes.md', 'submission/APPROVAL.yaml', 'internal/log.txt', 'submission/SEND.lock', 'extra.txt']) {
    reset();
    checkpoint(dir, 'state');
    fs.mkdirSync(path.dirname(file(name)), { recursive: true });
    fs.appendFileSync(file(name), '\n# edit\n');
    const { stale } = resume(dir);
    add('session', `After a checkpoint, append a comment to ${name}, creating it if absent. Does session resume mark the checkpoint stale?`,
      { stale }, stale);
  }
  for (const name of ['internal/note.md', 'REPORT.md', 'evidence/counts.txt', 'internal/session.yaml',
    'submission/content/REPORT.md', 'internal/delivery.yaml', 'submission/extra.txt', 'internal/log.txt',
    'submission/content/evidence/counts.txt', 'internal/reviewer.txt']) {
    reset(true);
    fs.appendFileSync(file(name), '\n# edit\n');
    const { ok, problems } = checkPackage(dir);
    add('check-submission', `After a valid freeze, append a comment to ${name}, creating it if absent. Does package integrity alone still pass?`,
      { problems }, ok);
  }
  for (const [blockers, resolved] of [
    [1, 1], [2, 1], [3, 3], [4, 2], [1, 0], [2, 2],
  ]) {
    reset();
    for (let i = 0; i < blockers; i++) checkpoint(dir, 'blocker', { blocker: `Question ${i}` });
    for (let i = 0; i < resolved; i++) checkpoint(dir, 'state', { resolve: `Question ${i}` });
    const { problems, next } = await findingStatus(dir);
    add('finding.status', `A clean draft starts with no blockers. Add ${blockers} distinct blockers and resolve ${resolved} of them. Does finding status report no problems?`,
      { problems, next }, !problems.length);
  }
  const records = path.join(root, 'records');
  for (const label of ['a', 'b']) fs.mkdirSync(path.join(records, label), { recursive: true });
  Y.write(path.join(records, 'a', 'finding.yaml'), { id: 'BB-0001', root_cause_id: 'Export Count' });
  for (const [label, status] of [
    ['export count', {}], ['Export counts', {}], ['Export Count', { research: 'killed' }],
    [' Export  Count ', {}], ['EXPORT COUNT', { submission: 'duplicate' }],
    ['Export Count', { submission: 'accepted' }], ['Export Count', { submission: 'invalid' }], ['Ｅxport Count', {}],
  ]) {
    Y.write(path.join(records, 'b', 'finding.yaml'), { id: 'BB-0002', root_cause_id: label, status });
    const groups = findRootDuplicates(records);
    add('check-roots', `Active root label "Export Count"; second label ${JSON.stringify(label)} with status ${JSON.stringify(status)}. Will the tool flag a possible duplicate for review?`,
      { repeatedLabels: groups.map((g) => g.root_cause_id) }, groups.length > 0);
  }
  for (const [revision, field, proposed] of [
    [1, 'revision', 2], [3, 'revision', 3], [5, 'submission', 'approved'], [2, 'report', 'draft'],
    [4, 'submission', 'unsubmitted'], [6, 'report', 'human_verified'], [7, 'revision', 8], [8, 'revision', 1],
  ]) {
    reset();
    const f = Y.read(file('finding.yaml'));
    f.revision = revision;
    f.status.report = 'human_verified';
    f.status.submission = 'approved';
    Y.write(file('finding.yaml'), f);
    const dest = path.join(root, `revision-${revision}`);
    migrate(dir, dest);
    const draft = Y.read(path.join(dest, 'finding.yaml'));
    const result = { revision: draft.revision, report: draft.status.report, submission: draft.status.submission };
    add('migrate-finding', `Migrate a human-verified, approved schema 3 finding at revision ${revision} to a fresh draft. Is ${field} now ${proposed}?`,
      result, result[field] === proposed);
  }
}

export async function fixtures() {
  const root = fs.mkdtempSync(path.join(os.tmpdir(), 'bb-tools-'));
  const rows = [];
  const add = (tool, question, observation, yes) => {
    rows.push({ tool, question, observation, yes });
  };
  try {
    initFinding(path.join(root, 'draft'), { example: true });
    fs.cpSync(path.join(root, 'draft'), path.join(root, 'frozen'), { recursive: true });
    freeze(path.join(root, 'frozen'));
    catalogChecks(add);
    searchChecks(root, add);
    documentChecks(root, add);
    await findingChecks(root, add);
    return rows;
  } finally {
    fs.rmSync(root, { recursive: true, force: true });
  }
}
