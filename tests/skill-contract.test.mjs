import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { execFileSync, spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { sha256 } from '../scripts/lib/util.mjs';
import { skill } from '../benchmark/ab/protocol.mjs';
import { installSkill, readAudit } from '../benchmark/agent/bundle.mjs';
import { parseDiscovery, parseReview } from '../scripts/lib/response.mjs';

const root = fileURLToPath(new URL('../', import.meta.url));
const read = (p) => fs.readFileSync(path.join(root, p), 'utf8');
const entry = read('SKILL.md');
const lineCount = entry.replace(/\n$/, '').split('\n').length;

test('entry file is substantial but stays inside the context budget', () => {
  assert.match(entry, /^---\nname: buggsbounty-hunter-skill\ndescription: .{40,1000}\n---\n/);
  assert.ok(lineCount >= 40 && lineCount <= 90, `SKILL.md has ${lineCount} lines`);
  assert.ok(Buffer.byteLength(entry) <= 6000, 'SKILL.md exceeds 6000 bytes');
  for (const heading of ['Rules', 'Route the request', 'Classify every claim', 'Checks', 'Missing or conflicting records', 'Answer format', 'Attack-vector discovery']) {
    assert.match(entry, new RegExp(`^## ${heading}$`, 'm'), `missing section ${heading}`);
  }
  for (const word of ['Observed', 'Inferred', 'Unverified', 'Contradicted', 'Insufficient evidence', 'Not run']) assert.ok(entry.includes(word), `missing ${word}`);
});

test('every path the entry file names exists and ships in the standalone release', () => {
  const paths = new Set([...entry.matchAll(/\b((?:scripts|references)\/[A-Za-z0-9_.\-/]+\.(?:mjs|md|json))/g)].map((m) => m[1]));
  assert.ok(paths.size >= 10, `only ${paths.size} paths found`);
  const build = read('scripts/build-skill.ps1');
  for (const p of paths) {
    assert.ok(fs.existsSync(path.join(root, p)), `${p} does not exist`);
    assert.ok(build.includes(`'${p}'`), `${p} is named by SKILL.md but missing from the release file list`);
  }
});

test('the frozen benchmark snapshot is unchanged and is what the historical protocol reads', () => {
  const snap = read('benchmark/snapshots/v3.4.0/SKILL.md');
  const recorded = read('benchmark/snapshots/v3.4.0/SKILL.md.sha256').split(/\s+/)[0];
  assert.equal(sha256(Buffer.from(snap)), recorded);
  assert.equal(skill, snap.replace(/\r\n/g, '\n').trim());
  assert.notEqual(snap.replace(/\r\n/g, '\n').trim(), entry.replace(/\r\n/g, '\n').trim(), 'the live skill should have moved on from the snapshot');
});

test('documented response examples are valid and a sloppy answer is not', () => {
  const doc = read('references/response-format.md');
  const blocks = [...doc.matchAll(/```markdown\n([\s\S]*?)```/g)].map((m) => m[1]);
  assert.equal(blocks.length, 2);
  const catalog = new Set(JSON.parse(read('references/attack-vectors.json')).vectors.map((v) => v.id));
  assert.deepEqual(parseReview(blocks[0]).errors, []);
  assert.deepEqual(parseDiscovery(blocks[1], catalog).errors, []);
  assert.equal(parseReview('## Verdict\nMaybe\n').valid, false);
  assert.ok(parseReview('## Verdict\nSupported\n## Evidence\n| a | b | c |\n|---|---|---|\n| x | Observed | none |\n## Limitations\n- n\n## Checks\n- c\n').errors.some((e) => /citation/.test(e)));
  assert.ok(parseDiscovery('## Scope\ns\n## Candidates\n| ID | h | p | f |\n|---|---|---|---|\n| AV-NOPE-999 | h | p | f |\n## Not tested\n- x\n## Checks\n- y hypothesis\n', catalog).errors.some((e) => /not in the catalog/.test(e)));
  assert.ok(parseDiscovery('## Scope\ns\n## Candidates\n| ID | h | p | f |\n|---|---|---|---|\n| AV-BOLA-001 | The app is vulnerable | p | f |\n## Not tested\n- x\n## Checks\n- y\n', catalog).errors.length > 0);
});

test('the installed skill layout runs its tools from another working directory', () => {
  const dest = fs.mkdtempSync(path.join(os.tmpdir(), 'bb-install-'));
  const work = fs.mkdtempSync(path.join(os.tmpdir(), 'bb-work-'));
  try {
    installSkill(dest);
    const run = (...args) => execFileSync(process.execPath, [path.join(dest, ...args[0].split('/')), ...args.slice(1)], { cwd: work, encoding: 'utf8' });
    assert.match(run('scripts/vectors.mjs', 'stats'), /1250 hypotheses/);
    const record = path.join(work, 'r.json');
    fs.writeFileSync(record, JSON.stringify({ kind: 'cvss', vector: 'CVSS:4.0/AV:N/AC:L/AT:N/PR:N/UI:N/VC:L/VI:N/VA:N/SC:N/SI:N/SA:N' }));
    assert.match(run('scripts/finding.mjs', 'inspect', record, '--json'), /"score": 6\.9/);
    const good = path.join(work, 'good.md');
    fs.writeFileSync(good, read('references/response-format.md').match(/```markdown\n([\s\S]*?)```/)[1]);
    assert.match(run('scripts/check-response.mjs', good), /Valid review response/);
    const bad = path.join(work, 'bad.md');
    fs.writeFileSync(bad, 'no structure');
    const r = spawnSync(process.execPath, [path.join(dest, 'scripts', 'check-response.mjs'), bad], { cwd: work, encoding: 'utf8' });
    assert.equal(r.status, 1);
  } finally {
    fs.rmSync(dest, { recursive: true, force: true });
    fs.rmSync(work, { recursive: true, force: true });
  }
});

test('benchmark auditing records real tool runs only in the sandbox copy and never ships', () => {
  const dest = fs.mkdtempSync(path.join(os.tmpdir(), 'bb-audit-'));
  const work = fs.mkdtempSync(path.join(os.tmpdir(), 'bb-work-'));
  try {
    installSkill(dest, { audit: true });
    const tool = (name, ...args) => execFileSync(process.execPath, [path.join(dest, 'scripts', name), ...args], { cwd: work, encoding: 'utf8' });
    assert.match(tool('vectors.mjs', 'stats'), /1250 hypotheses/);
    const record = path.join(work, 'r.json');
    fs.writeFileSync(record, JSON.stringify({ kind: 'cvss', vector: 'CVSS:4.0/AV:N/AC:L/AT:N/PR:N/UI:N/VC:L/VI:N/VA:N/SC:N/SI:N/SA:N' }));
    assert.match(tool('finding.mjs', 'inspect', record, '--json'), /"score": 6\.9/);
    const commands = readAudit(dest);
    assert.equal(commands.length, 2, 'one audit line per tool process');
    assert.match(commands[0], /scripts[\\/]vectors\.mjs stats$/);
    assert.match(commands[1], /scripts[\\/]finding\.mjs inspect .*r\.json --json$/);
    assert.ok(!fs.existsSync(path.join(work, '.audit.jsonl')), 'the audit file belongs to the skill folder, not the working directory');
  } finally {
    fs.rmSync(dest, { recursive: true, force: true });
    fs.rmSync(work, { recursive: true, force: true });
  }
  assert.ok(!fs.readFileSync(path.join(root, 'scripts', 'vectors.mjs'), 'utf8').includes('lib/audit.mjs'), 'the shipped source must not contain the audit hook');
  assert.ok(!fs.existsSync(path.join(root, 'scripts', 'lib', 'audit.mjs')));
  assert.ok(!read('scripts/build-skill.ps1').includes('audit'));
});

test('release packaging ships every new entry point', () => {
  const build = read('scripts/build-skill.ps1');
  for (const f of ['references/response-format.md', 'scripts/check-response.mjs', 'scripts/lib/response.mjs', 'scripts/vectors.mjs']) {
    assert.ok(build.includes(`'${f}'`), `${f} missing from the release file list`);
  }
});
