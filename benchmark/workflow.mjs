#!/usr/bin/env node
// Exercise the installed CLI using temporary, fictional records. No model or network is involved.
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { randomUUID } from 'node:crypto';
import { spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import * as Y from '../scripts/lib/yaml-lite.mjs';
import B from '../BuggsBounty-Review-v2/buggsbounty-review/scripts/core.js';

const scripts = fileURLToPath(new URL('../scripts/', import.meta.url));
const root = fs.mkdtempSync(path.join(os.tmpdir(), 'bb-workflow-'));
const at = (...parts) => path.join(root, ...parts);
const rows = [];
const file = (p) => at('case', p);
const edit = (p, fn) => {
  const data = Y.read(file(p));
  fn(data);
  Y.write(file(p), data);
};
const editReport = (fn) => fs.writeFileSync(file('REPORT.md'), fn(fs.readFileSync(file('REPORT.md'), 'utf8')));
const writeJSON = (p, data) => fs.writeFileSync(at(p), JSON.stringify(data));
const readJSON = (p) => JSON.parse(fs.readFileSync(at(p), 'utf8'));

function run(tool, ...args) {
  const start = performance.now();
  const result = spawnSync(process.execPath, [path.join(scripts, `${tool}.mjs`), ...args], {
    cwd: root, encoding: 'utf8', timeout: 30000, windowsHide: true,
  });
  if (result.error || result.signal) throw Error(`Could not run ${tool}: ${result.error?.message ?? result.signal}`);
  return { code: result.status, text: result.stdout + result.stderr, ms: performance.now() - start };
}

function setup(tool, ...args) {
  const r = run(tool, ...args);
  if (r.code !== 0) throw Error(`Fixture setup failed in ${tool} ${args[0]}: ${r.text.trim()}`);
  return r.text;
}

// Each scenario gets a clean copy. A crash, a different error or a missing file is never a correct refusal.
function check(id, fixture, change, command, expected, marker) {
  fs.rmSync(at('case'), { recursive: true, force: true });
  fs.cpSync(at(fixture), at('case'), { recursive: true });
  change();
  const r = run(...command);
  const ok = r.code === expected && marker.test(r.text);
  rows.push({ id, ok, expected, actual: r.code, ms: +r.ms.toFixed(2), ...(!ok && { diagnostic: r.text.trim().slice(0, 300) }) });
}

async function fixtures() {
  setup('finding', 'example', 'draft');
  fs.cpSync(at('draft'), at('approved'), { recursive: true });
  setup('check-submission', 'approved', '--freeze');
  const delivery = { author: 'Fictional author', recipient_label: 'Example desk', recipient: 'team@example.invalid', subject: 'Fictional export review' };
  Y.write(at('approved/internal/delivery.yaml'), delivery);
  const password = randomUUID();
  const vault = await B.createKey('Fictional reviewer', password);
  writeJSON('public.json', vault.card);
  setup('review', 'prepare', 'approved', 'public.json', 'packet.json');
  const packet = readJSON('packet.json');
  const votes = packet.record.claims.map(() => ({ outcome: 'support', reason: 'The fictional export record supports this bounded comparison.' }));
  const decision = await B.sign(packet, vault, password, votes);
  writeJSON('decision.json', decision);
  setup('review', 'apply', 'approved', 'public.json', 'decision.json');
  const hashes = Y.parse(setup('check-submission', 'approved', '--approval-digest'));
  const f = Y.read(at('approved/finding.yaml'));
  f.explanation = { status: 'human_verified', verified_at: decision.at, verified_by: vault.card.name, package_sha256: hashes.package_sha256 };
  f.status.report = 'human_verified';
  f.status.submission = 'approved';
  Y.write(at('approved/finding.yaml'), f);
  Y.write(at('approved/submission/APPROVAL.yaml'), {
    report_id: f.id, ...hashes, recipient: delivery.recipient, subject: delivery.subject,
    approved_by: 'Fictional operator', approved_at: decision.at,
  });
  setup('session', 'checkpoint', 'approved', 'state', '--next', 'Check the synthetic record');
  return decision.digest;
}

function exercise(reviewDigest) {
  const noop = () => {};
  const draft = (id, change, reason) =>
    check(id, 'draft', change, ['check-submission', 'case', '--freeze'], reason ? 1 : 0, reason ?? /package_verified/);
  const gate = (id, change, reason) =>
    check(id, 'approved', change, ['check-submission', 'case', '--send-check', 'public.json'], reason ? 1 : 0, reason ?? /send_check_pass/);
  const approval = 'submission/APPROVAL.yaml';
  draft('complete-draft', noop);
  draft('different-line-endings', () => editReport((s) => s.replace(/\r?\n/g, '\r\n')));
  draft('changed-source', () => fs.appendFileSync(file('evidence/counts.txt'), '\nEdited'), /hash changed/);
  draft('invented-lines', () => edit('finding.yaml', (f) => { f.claims[0].evidence[0].lines = '50-60'; }), /line range outside/);
  draft('environment-drift', () => edit('finding.yaml', (f) => { f.claims[0].environment = 'production'; }), /environment differs/);
  draft('setup-failure', () => edit('evidence/MANIFEST.yaml', (m) => { m.entries[0].result_class = 'env_fail'; }), /environment failure/);
  draft('stale-claim', () => edit('finding.yaml', (f) => { f.claims[0].confidence = 'low'; }), /Generated Proof is stale/);
  draft('missing-section', () => editReport((s) => s.replace('## Impact', '## Other')), /missing sections: Impact/);
  draft('stale-vector', () => editReport((s) => s.replace('/C:N/', '/C:L/')), /same CVSS vector/);
  draft('private-data', () => editReport((s) => s + '\ncontact@example.invalid'), /email at REPORT/);
  draft('private-note-excluded', () => fs.writeFileSync(file('internal/note.txt'), 'contact@example.invalid'));
  draft('unresolved-blocker', () => edit('internal/session.yaml', (s) => { s.blockers = ['Missing record']; }), /session blockers/);
  gate('signed-approval', noop);
  gate('private-followup', () => fs.writeFileSync(file('internal/followup.md'), 'A private note.'));
  gate('approval-missing', () => fs.unlinkSync(file(approval)), /APPROVAL.yaml is missing/);
  gate('changed-recipient', () => edit(approval, (a) => { a.recipient = 'other@example.invalid'; }), /mismatched recipient/);
  gate('attachment-modified', () => fs.appendFileSync(file('submission/content/evidence/counts.txt'), '\nChanged'), /digest mismatch/);
  gate('approval-from-future', () => edit(approval, (a) => { a.approved_at = '2099-01-01T00:00:00.000Z'; }), /future/);
  gate('verification-before-review', () => edit('finding.yaml', (f) => { f.explanation.verified_at = '2001-01-01T00:00:00.000Z'; }), /predates the signed review/);
  gate('decision-missing', () => fs.unlinkSync(file(`internal/reviews/${reviewDigest}.json`)), /No independent signed decision/);
  gate('signed-reason-edited', () => {
    const p = `case/internal/reviews/${reviewDigest}.json`;
    const d = readJSON(p);
    d.votes[0].reason = 'A different opinion substituted later.';
    writeJSON(p, d);
  }, /signature failed/);
  gate('delivery-already-recorded', () => setup('check-submission', 'case', '--record-sent', 'fixture-only', 'public.json'), /already recorded/);
}

try {
  const repeats = Number(process.argv[2] ?? 1);
  if (process.argv.length > 3 || !Number.isInteger(repeats) || repeats < 1 || repeats > 20) throw Error('Usage: node benchmark/workflow.mjs [repeats: 1–20]');
  const review = await fixtures();
  for (let i = 0; i < repeats; i++) exercise(review);
  const ms = rows.map((r) => r.ms).sort((a, b) => a - b);
  const percentile = (p) => ms[Math.ceil(p * ms.length) - 1];
  const failures = rows.filter((r) => !r.ok);
  console.log(JSON.stringify({
    benchmark: 'bb.workflow/1', source: 'Fresh local CLI checks on temporary fictional records; no model calls.',
    platform: `${process.platform}-${process.arch}`, node: process.version, repeats,
    scenarios: rows.length / repeats, trials: rows.length, correct: rows.length - failures.length,
    expectedPermits: rows.filter((r) => !r.expected).length, expectedBlocks: rows.filter((r) => r.expected).length,
    falsePermits: rows.filter((r) => r.expected === 1 && r.actual === 0).length,
    falseBlocks: rows.filter((r) => r.expected === 0 && r.actual !== 0).length,
    cliMs: { p50: percentile(.5), p95: percentile(.95) }, failures,
  }, null, 2));
  if (failures.length) process.exitCode = 1;
} catch (err) { console.error(err.message); process.exitCode = 2; }
finally { fs.rmSync(root, { recursive: true, force: true }); }
