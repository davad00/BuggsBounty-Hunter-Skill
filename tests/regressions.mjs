// Regression suite for the mechanical checks. Each test is a failure mode seen in real work.
// Run: node tests/regressions.mjs (Node 22+)
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { execFileSync } from 'node:child_process';
import * as Y from '../scripts/lib/yaml-lite.mjs';
import { validateCvss, score31 } from '../scripts/lib/cvss.mjs';
import { REPORT_HEADINGS } from '../scripts/lib/enums.mjs';
import { scanText } from '../scripts/scan-secrets.mjs';
import { addEvidence, verifyEvidence } from '../scripts/evidence.mjs';
import { lintFinding, snapshotOf } from '../scripts/lint-finding.mjs';
import { checkPackage, sendCheck, recordSent, freeze, approvalDigest } from '../scripts/check-submission.mjs';
import { applyDecision, reviewPacket, verifyReview, reviewWorkspace } from '../scripts/review.mjs';
import B from '../BuggsBounty-Review-v2/buggsbounty-review/scripts/core.js';
import { migrate } from '../scripts/migrate-finding.mjs';
import { checkpoint, resume } from '../scripts/session.mjs';
import { initFinding, syncFinding, findingStatus } from '../scripts/finding.mjs';
import { findRootDuplicates } from '../scripts/check-roots.mjs';

const TMP = fs.mkdtempSync(path.join(os.tmpdir(), 'bb-tests-'));
const tests = [];
const test = (name, fn) => tests.push({ name, fn });
const has = (r, group, text) => r.problems.some((p) => p.group === group && p.msg.includes(text));
const noProblems = (r) => assert.deepEqual(r.problems, [], r.problems.map((p) => `[${p.group}] ${p.msg}`).join('\n'));
const SELF = fileURLToPath(import.meta.url);

function baseFinding() {
  return {
    schema: 3, revision: 1,
    id: 'BB-0001',
    root_cause_id: 'RC-IDOR-INVOICE',
    title: 'Invoice IDOR',
    program: { name: 'Lab', scope_ref: 'local' },
    target: { environment: 'local', name: 'Juice Shop 20.5.0 on 127.0.0.1', live_target: null },
    versions: { app: '20.5.0' },
    status: { research: 'local_reproduced', evidence_level: 'local_integration', report: 'draft', submission: 'unsubmitted', impact_confidence: 'low' },
    vendor_disposition: { value: 'none', next_action: null, follow_up: null },
    flags: { production_reachable: 'unknown', provider_behavior_verified: false, real_user_impact_verified: false },
    cvss: { version: '3.1', vector: 'CVSS:3.1/AV:N/AC:L/PR:N/UI:N/S:U/C:L/I:N/A:N', score: 5.3, score_source: null },
    claims: [],
    unknowns: ['tenant B data was not checked beyond one invoice'],
    explanation: { status: 'pending', verified_by: null, verified_at: null },
    redaction: { allow: [] },
  };
}

function writeReport(dir, f, { omit = [], snapshot, extra = '' } = {}) {
  const snap = snapshot ?? snapshotOf(f.status);
  const body = {
    Severity: f.cvss.vector,
    Proof: f.claims.flatMap((c) => c.evidence.map((r) => `${c.id} ${r.path}:${r.lines}`)).join('\n'),
  };
  const sections = REPORT_HEADINGS.filter((h) => !omit.includes(h))
    .map((h) => `## ${h}\n\n${body[h] || `Text for ${h}.`}\n`)
    .join('\n');
  fs.writeFileSync(path.join(dir, 'REPORT.md'), `# ${f.title}\n\n<!-- status-snapshot: ${snap} -->\n\n${sections}\n${extra}`);
}

// Builds a finding directory. mutate(f) edits the finding before it is written.
function mkFinding(mutate = () => {}, opts = {}) {
  const dir = fs.mkdtempSync(path.join(TMP, 'f-'));
  fs.mkdirSync(path.join(dir, 'evidence'), { recursive: true });
  const f = baseFinding();
  if (opts.evidence !== false) {
    const rel = opts.evidenceFile ?? 'evidence/req-001.txt';
    fs.mkdirSync(path.dirname(path.join(dir, rel)), { recursive: true });
    fs.writeFileSync(path.join(dir, rel), opts.evidenceText ?? 'GET /api/Invoices/2 HTTP/1.1\nHTTP/1.1 200 OK\n{"tenant":"B"}\n');
    addEvidence(dir, rel, { command: 'curl -s http://127.0.0.1:3100/api/Invoices/2', environment: 'local', data: 'synthetic', resultClass: opts.resultClass });
    f.claims = [{
      id: 'C1', text: 'Tenant A reads invoice 2 of tenant B', classification: 'observed',
      confidence: 'medium', review_status: 'pending', limitations: [], environment: 'local',
      evidence: [{ path: rel, lines: '1' }],
    }];
  }
  mutate(f);
  Y.write(path.join(dir, 'finding.yaml'), f);
  if (opts.report !== false) writeReport(dir, f, opts);
  return dir;
}

// ---------- libraries
test('yaml-lite round-trips nested maps, lists of maps, URLs and quoted strings', () => {
  const obj = {
    a: 'http://127.0.0.1:3000/rest',
    b: 'plain text: with colon',
    n: 5.3,
    t: true,
    z: null,
    list: ['x', 'y z'],
    items: [{ id: 'C1', text: 'one: two', evidence: ['evidence/a.txt'] }, { id: 'C2', text: 'three', evidence: [] }],
    nested: { deep: { k: 'v' } },
  };
  assert.deepEqual(Y.parse(Y.stringify(obj)), obj);
});

test('yaml-lite rejects duplicate keys and tabs instead of guessing', () => {
  assert.throws(() => Y.parse('a: 1\na: 2\n'), /duplicate key/);
  assert.throws(() => Y.parse('a:\n\tb: 1\n'), /tabs/);
});

test('CVSS 3.1 score is computed from the vector', () => {
  assert.equal(score31('CVSS:3.1/AV:N/AC:L/PR:N/UI:N/S:U/C:L/I:N/A:N'), 5.3);
  assert.equal(score31('CVSS:3.1/AV:N/AC:L/PR:N/UI:N/S:U/C:H/I:H/A:H'), 9.8);
});

test('a CVSS score that does not match its vector is rejected (4.3 for a 5.3 vector)', () => {
  const r = validateCvss({ version: '3.1', vector: 'CVSS:3.1/AV:N/AC:L/PR:N/UI:N/S:U/C:L/I:N/A:N', score: 4.3 });
  assert.equal(r.ok, false);
  assert.match(r.problems.join(' '), /does not match the vector; the vector gives 5\.3/);
});

test('an invalid CVSS vector is rejected', () => {
  const r = validateCvss({ version: '3.1', vector: 'CVSS:3.1/AV:X/AC:L/PR:N/UI:N/S:U/C:L/I:N/A:N', score: 5.3 });
  assert.equal(r.ok, false);
});

test('CVSS 4.0 is recalculated even when a calculator source is declared', () => {
  const vec = 'CVSS:4.0/AV:N/AC:L/AT:N/PR:N/UI:N/VC:L/VI:N/VA:N/SC:N/SI:N/SA:N';
  assert.equal(validateCvss({ version: '4.0', vector: vec, score: 5.3 }).ok, false);
  assert.equal(validateCvss({ version: '4.0', vector: vec, score: 5.3, score_source: 'first-calculator' }).ok, false);
  for (const score_source of ['first-offline', 'first-calculator']) {
    assert.equal(validateCvss({ version: '4.0', vector: vec, score: 6.9, score_source }).ok, true);
  }
  assert.equal(validateCvss({ version: '4.0', vector: vec, score: 53, score_source: 'first-calculator' }).ok, false);
});

test('secret scanner finds AWS-style keys and emails, and honours an allow list', () => {
  const text = 'key AKIAIOSFODNN7EXAMPLE and mail dave@example.com';
  assert.deepEqual(scanText(text).map((h) => h.kind).sort(), ['aws_access_key', 'email']);
  assert.deepEqual(scanText(text, ['dave@example.com']).map((h) => h.kind), ['aws_access_key']);
  assert.ok(!scanText(text)[0].sample.includes('AKIAIOSFODNN7EXAMPLE'), 'hits must show a masked sample, not the value');
});

// ---------- lint: state rules
test('a clean local finding has no problems and its checks pass', () => {
  const r = lintFinding(mkFinding());
  noProblems(r);
  assert.equal(r.flags.evidence_complete, true);
  assert.equal(r.flags.cvss_pass, true);
  assert.equal(r.flags.redaction_pass, true);
  assert.equal(r.flags.structure_pass, true);
  assert.equal(r.flags.status_snapshot_pass, true);
  assert.equal(r.flags.human_verified, false);
  assert.equal(r.computed, 'lint_clean');
});

test('a report cannot claim more than the checks support (human_verified without verification)', () => {
  const dir = mkFinding((f) => { f.status.report = 'human_verified'; });
  assert.ok(has(lintFinding(dir), 'state', 'report=human_verified is not supported'));
});

test('live_verified on a local target is rejected: local runs are not live', () => {
  const dir = mkFinding((f) => {
    f.status.research = 'live_verified';
    f.status.evidence_level = 'end_to_end';
    f.flags.production_reachable = 'yes';
  });
  assert.ok(has(lintFinding(dir), 'state', 'production or staging'));
});

test('a synthetic runtime is never called live production', () => {
  const dir = mkFinding((f) => {
    f.target.environment = 'synthetic';
    f.target.live_target = 'https://example.invalid';
    f.status.research = 'live_verified';
    f.status.evidence_level = 'production_component';
    f.flags.production_reachable = 'yes';
  });
  assert.ok(has(lintFinding(dir), 'state', 'production or staging'));
});

test('a disabled production route is dormant or local_only, not live', () => {
  const live = mkFinding((f) => {
    f.target.environment = 'production';
    f.target.live_target = 'https://app.example.com';
    f.status.research = 'live_verified';
    f.status.evidence_level = 'production_component';
    f.flags.production_reachable = 'no';
  });
  assert.ok(has(lintFinding(live), 'state', 'production_reachable: no'));
  const dormant = mkFinding((f) => {
    f.flags.production_reachable = 'no';
    f.status.research = 'dormant';
  });
  assert.equal(has(lintFinding(dormant), 'state', 'production_reachable: no'), false);
});

test('a production_component evidence level needs a production or staging target', () => {
  const dir = mkFinding((f) => { f.status.evidence_level = 'production_component'; });
  assert.ok(has(lintFinding(dir), 'state', 'production or staging target'));
});

test('a stale status snapshot in REPORT.md is reported', () => {
  const dir = mkFinding(undefined, { snapshot: 'research=lead; evidence_level=local_integration; report=draft; submission=unsubmitted; impact_confidence=low' });
  const r = lintFinding(dir);
  assert.equal(r.flags.status_snapshot_pass, false);
  assert.ok(has(r, 'stale', 'status-snapshot is stale'));
});

test('a SEND.lock with an unsent status is a stale status', () => {
  const dir = mkFinding();
  fs.mkdirSync(path.join(dir, 'submission'), { recursive: true });
  fs.writeFileSync(path.join(dir, 'submission', 'SEND.lock'), 'message_id: x\n');
  assert.ok(has(lintFinding(dir), 'state', 'stale status'));
});

// ---------- lint: evidence
test('a claim citing output that contains model error text is not evidence', () => {
  const dir = mkFinding(undefined, { evidenceText: '/H: The selected model cannot continue this conversation.\n' });
  assert.ok(has(lintFinding(dir), 'evidence', 'model or client error output'));
});

test('a claim citing an environment failure is not proof', () => {
  const dir = mkFinding(undefined, { resultClass: 'env_fail' });
  assert.ok(has(lintFinding(dir), 'evidence', 'environment failure'));
});

test('evidence that was changed after recording fails the hash check', () => {
  const dir = mkFinding();
  fs.appendFileSync(path.join(dir, 'evidence', 'req-001.txt'), 'edited\n');
  assert.ok(verifyEvidence(dir).problems.some((p) => p.includes('hash changed')));
});

test('an evidence file that was never recorded is reported', () => {
  const dir = mkFinding();
  fs.writeFileSync(path.join(dir, 'evidence', 'unlisted.txt'), 'raw output\n');
  assert.ok(verifyEvidence(dir).problems.some((p) => p.includes('not in MANIFEST.yaml')));
});

test('an active environment leftover fails; a reported residual only warns', () => {
  const dir = mkFinding();
  fs.mkdirSync(path.join(dir, 'internal'), { recursive: true });
  Y.write(path.join(dir, 'internal', 'environment-ledger.yaml'), {
    schema: 1,
    entries: [{ id: 'svc-1', kind: 'service', description: 'temp redis', status: 'active' }],
  });
  assert.ok(has(lintFinding(dir), 'environment', 'active leftover: svc-1'));
  Y.write(path.join(dir, 'internal', 'environment-ledger.yaml'), {
    schema: 1,
    entries: [{ id: 'svc-1', kind: 'service', description: 'temp redis, could not stop', status: 'residual' }],
  });
  const r = lintFinding(dir);
  noProblems(r);
  assert.ok(r.warnings.some((w) => w.includes('residual state reported: svc-1')));
});

// ---------- lint: redaction and CVSS in the report
test('a secret in the report fails redaction, and an allow entry suppresses only that string', () => {
  const dir = mkFinding(undefined, { extra: 'Login: password=hunter2hunter2 as dave@example.com\n' });
  assert.ok(has(lintFinding(dir), 'redaction', 'credential_assignment'));
  const dir2 = mkFinding((f) => { f.redaction.allow = ['dave@example.com', 'hunter2hunter2']; }, { extra: 'as dave@example.com password=hunter2hunter2\n' });
  assert.equal(lintFinding(dir2).flags.redaction_pass, true);
});

test('lint reports a CVSS mismatch in the finding', () => {
  const dir = mkFinding((f) => { f.cvss.score = 4.3; });
  assert.equal(lintFinding(dir).flags.cvss_pass, false);
});

test('lint reports a missing report section as a structure problem', () => {
  const dir = mkFinding(undefined, { omit: ['Variants Checked'] });
  assert.ok(has(lintFinding(dir), 'structure', 'Variants Checked'));
});

// ---------- submission package
test('a frozen package verifies; changing the report afterwards breaks it', () => {
  const dir = mkFinding();
  freeze(dir);
  assert.equal(checkPackage(dir).ok, true);
  fs.appendFileSync(path.join(dir, 'REPORT.md'), '\nnew line\n');
  assert.ok(checkPackage(dir).problems.some((p) => p.includes('REPORT.md changed after freeze')));
});

test('a package that names another finding is rejected', () => {
  const dir = mkFinding(undefined, { extra: 'See also BB-0002 for the related issue.\n' });
  assert.throws(() => freeze(dir), /references another finding \(BB-0002\)/);
  assert.equal(fs.existsSync(path.join(dir, 'submission')), false);
});

test('internal notes placed into the package are rejected', () => {
  const dir = mkFinding();
  freeze(dir);
  fs.mkdirSync(path.join(dir, 'submission', 'internal'), { recursive: true });
  fs.writeFileSync(path.join(dir, 'submission', 'internal', 'estimate.md'), 'expected payout 5000\n');
  assert.ok(checkPackage(dir).problems.some((p) => p.includes('not allowed in the package: internal')));
});

test('a secret inside the package is rejected even when the report is clean', () => {
  const dir = mkFinding();
  freeze(dir);
  fs.writeFileSync(path.join(dir, 'submission', 'content', 'evidence', 'req-001.txt'), 'Cookie: session=abcdef123456\n');
  assert.ok(checkPackage(dir).problems.some((p) => p.includes('session_material')));
});

test('prepare never creates a send record, and send-check fails without human approval', async () => {
  const dir = mkFinding();
  freeze(dir);
  checkPackage(dir);
  assert.equal(fs.existsSync(path.join(dir, 'submission', 'SEND.lock')), false);
  assert.equal(fs.existsSync(path.join(dir, 'submission', 'APPROVAL.yaml')), false);
  const s = await sendCheck(dir);
  assert.equal(s.ok, false);
  assert.ok(s.problems.some((p) => p.includes('APPROVAL.yaml is missing')));
});

const password = crypto.randomUUID();
const reviewer = await B.createKey('Independent reviewer', password);
const route = { author: 'Case author', recipient_label: 'Quality team', recipient: 'security@vendor.example', subject: 'BB-0001 Invoice IDOR' };

function ready() {
  const dir = mkFinding();
  freeze(dir);
  Y.write(path.join(dir, 'internal', 'delivery.yaml'), route);
  return dir;
}

function approve(dir) {
  const file = path.join(dir, 'finding.yaml');
  const f = Y.read(file);
  const hashes = approvalDigest(dir);
  const now = new Date().toISOString();
  f.explanation = { status: 'human_verified', verified_by: reviewer.card.name, verified_at: now, package_sha256: hashes.package_sha256 };
  f.status.report = 'human_verified';
  f.status.submission = 'approved';
  Y.write(file, f);
  const approval = {
    report_id: f.id, ...hashes, recipient: route.recipient, subject: route.subject,
    approved_by: 'Approver', approved_at: now,
  };
  Y.write(path.join(dir, 'submission', 'APPROVAL.yaml'), approval);
  return approval;
}

async function sign(dir, outcome = 'support') {
  const packet = await reviewPacket(dir, reviewer.card);
  const votes = packet.record.claims.map(() => ({ outcome, reason: 'Independent reading of the supplied sample and limitations.' }));
  const decision = await B.sign(packet, reviewer, password, votes);
  await applyDecision(dir, reviewer.card, decision);
  return decision;
}

test('approval for the full package, independent signature and one lock survive delivery', async () => {
  const dir = ready();
  await sign(dir);
  const approval = approve(dir);
  const a = path.join(dir, 'submission', 'APPROVAL.yaml');
  for (const key of ['package_sha256', 'approval_sha256', 'subject', 'recipient']) {
    Y.write(a, { ...approval, [key]: 'different' });
    assert.ok((await sendCheck(dir, reviewer.card)).problems.some((p) => p.includes(key)));
  }
  Y.write(a, approval);
  noProblems(lintFinding(dir));
  checkpoint(dir, 'blocker', { blocker: 'Unresolved review question' });
  assert.ok((await sendCheck(dir, reviewer.card)).problems.some((p) => p.includes('session blockers')));
  checkpoint(dir, 'state', { resolve: 'Unresolved review question' });
  assert.equal((await sendCheck(dir, reviewer.card)).ok, true);
  assert.equal((await findingStatus(dir)).handoff_ready, false);
  assert.equal((await findingStatus(dir, reviewer.card)).handoff_ready, true);
  const lock = await recordSent(dir, 'msg-123', reviewer.card);
  assert.equal(lock.message_id, 'msg-123');
  assert.equal(lock.package_sha256, approval.package_sha256);
  noProblems(lintFinding(dir));
  assert.equal(checkPackage(dir).ok, true);
  assert.equal(resume(dir).status.submission, 'sent');
  assert.equal((await findingStatus(dir, reviewer.card)).handoff_ready, false);
  await assert.rejects(recordSent(dir, 'msg-456', reviewer.card), /SEND.lock exists|already recorded/);
});

test('draft with matching approval and pending explanation cannot pass', async () => {
  const dir = ready();
  const original = Y.read(path.join(dir, 'finding.yaml'));
  approve(dir);
  Y.write(path.join(dir, 'finding.yaml'), original);
  const result = await sendCheck(dir, reviewer.card);
  assert.ok(!result.ok && result.problems.some((p) => p.includes('human_verified')));
});

test('review desk workspace and packet agree; signatures are mandatory even with plausible YAML', async () => {
  const dir = ready();
  const w = await reviewWorkspace(dir, reviewer.card);
  const packet = await B.prepare(w, 'BB-0001');
  assert.deepEqual(packet, await reviewPacket(dir, reviewer.card));
  assert.equal(packet.record.claims[0].quote, 'GET /api/Invoices/2 HTTP/1.1');
  assert.ok(!JSON.stringify(packet).includes(route.recipient));
  const f = Y.read(path.join(dir, 'finding.yaml'));
  f.claims[0].review_status = 'supported';
  Y.write(path.join(dir, 'finding.yaml'), f);
  approve(dir);
  assert.equal((await sendCheck(dir, reviewer.card)).ok, false);
});

test('a signed return cannot become approval or be overwritten', async () => {
  const dir = ready();
  const decision = await sign(dir, 'return');
  await assert.rejects(verifyReview(dir, reviewer.card), /returned/);
  await assert.rejects(applyDecision(dir, reviewer.card, decision), /EEXIST/);
  assert.equal(Y.read(path.join(dir, 'finding.yaml')).claims[0].review_status, 'returned');
  assert.equal((await findingStatus(dir, reviewer.card)).signature, 'Returned');
});

test('a new revision with identical report bytes cannot reuse a signed decision', async () => {
  const dir = ready();
  const decision = await sign(dir);
  const next = path.join(TMP, 'next-revision');
  assert.equal(migrate(dir, next).revision, 2);
  freeze(next);
  Y.write(path.join(next, 'internal', 'delivery.yaml'), route);
  await assert.rejects(applyDecision(next, reviewer.card, decision), /another version or packet/);
  assert.equal((await verifyReview(dir, reviewer.card)).digest, decision.digest);
});

test('recomputed routing approval cannot reuse the original signed review', async () => {
  const dir = ready();
  await sign(dir);
  Y.write(path.join(dir, 'internal', 'delivery.yaml'), { ...route, recipient: 'new@example.invalid' });
  const a = approve(dir);
  Y.write(path.join(dir, 'submission', 'APPROVAL.yaml'), { ...a, recipient: 'new@example.invalid' });
  noProblems(lintFinding(dir));
  assert.equal((await sendCheck(dir, reviewer.card)).ok, false);
});

test('a replaced attachment fails even after updating the file list', () => {
  const dir = ready();
  const sub = path.join(dir, 'submission');
  const manifest = Y.read(path.join(sub, 'MANIFEST.yaml'));
  const entry = manifest.files.find((x) => x.path.endsWith('req-001.txt'));
  fs.appendFileSync(path.join(sub, 'content', entry.path), 'change');
  entry.sha256 = '0'.repeat(64);
  Y.write(path.join(sub, 'MANIFEST.yaml'), manifest);
  assert.match(checkPackage(dir).problems.join(' '), /digest mismatch/);
});

test('a reviewer can inspect every packaged file and return an attachment independently', async () => {
  const dir = mkFinding();
  fs.mkdirSync(path.join(dir, 'harness'));
  fs.writeFileSync(path.join(dir, 'harness', 'notes.txt'), 'Fictional comparison method used for this record.');
  const manifest = freeze(dir);
  Y.write(path.join(dir, 'internal', 'delivery.yaml'), route);
  const packet = await reviewPacket(dir, reviewer.card);
  const files = packet.record.exhibits.map((e) => e.source).sort();
  assert.deepEqual(files, manifest.files.map((e) => e.path).sort());
  const attachment = packet.record.exhibits.find((e) => e.source === 'harness/notes.txt');
  const votes = packet.record.claims.map((c) => ({
    outcome: c.exhibit === attachment.id ? 'return' : 'support',
    reason: 'The supplemental record requires a separate privacy review.',
  }));
  const decision = await B.sign(packet, reviewer, password, votes);
  assert.equal(await applyDecision(dir, reviewer.card, decision), 'Returned');
  approve(dir);
  assert.equal((await sendCheck(dir, reviewer.card)).ok, false);
  assert.throws(() => syncFinding(dir), /frozen|approved/);
});

test('review compatibility and uncited files block freezing before creating a package', () => {
  const insufficient = mkFinding(undefined, { evidenceText: 'one\n' });
  assert.throws(() => freeze(insufficient), /Review preflight failed/);
  assert.equal(fs.existsSync(path.join(insufficient, 'submission')), false);
  const dir = mkFinding();
  fs.writeFileSync(path.join(dir, 'evidence', 'other.txt'), 'This file was not cited in any claim.');
  addEvidence(dir, 'evidence/other.txt', { command: 'Fixture', environment: 'local', data: 'synthetic' });
  assert.throws(() => freeze(dir), /uncited/);
  assert.equal(fs.existsSync(path.join(dir, 'submission')), false);
});

test('manual reports must cite exact line ranges and the matching severity vector', () => {
  const dir = mkFinding();
  const file = path.join(dir, 'REPORT.md');
  const original = fs.readFileSync(file, 'utf8');
  fs.writeFileSync(file, original.replace('req-001.txt:1', 'req-001.txt:12').replace('/C:L/', '/C:N/'));
  const lint = lintFinding(dir);
  assert.ok(has(lint, 'structure', 'Proof must cite'));
  assert.ok(has(lint, 'structure', 'CVSS vector'));
});

test('sync refreshes stale claims, preserving notes, CRLF and manual edits inside the managed region', () => {
  const dir = path.join(TMP, 'sync sample');
  initFinding(dir, { example: true });
  const file = path.join(dir, 'REPORT.md');
  const yaml = path.join(dir, 'finding.yaml');
  const note = 'Reviewer note outside the generated passage.';
  fs.writeFileSync(file, (fs.readFileSync(file, 'utf8') + '\n' + note).replace(/\r?\n/g, '\r\n'));
  const f = Y.read(yaml);
  f.claims[0].confidence = 'medium';
  f.status.impact_confidence = 'medium';
  Y.write(yaml, f);
  assert.ok(has(lintFinding(dir), 'structure', 'Generated Proof is stale'));
  assert.equal(syncFinding(dir), true);
  noProblems(lintFinding(dir));
  assert.equal(syncFinding(dir), false);
  const updated = fs.readFileSync(file, 'utf8');
  assert.ok(updated.endsWith(note) && !/(?<!\r)\n/.test(updated));
  const manual = updated.replace('confidence: medium', 'confidence: high');
  fs.writeFileSync(file, manual);
  assert.throws(() => syncFinding(dir), /manually edited/);
  assert.equal(fs.readFileSync(file, 'utf8'), manual);
});

test('installed CLI creates a runnable example through a symlink without overwriting work', () => {
  const link = path.join(TMP, 'installed skill');
  fs.symlinkSync(path.resolve(path.dirname(SELF), '..'), link, process.platform === 'win32' ? 'junction' : 'dir');
  const dir = path.join(TMP, 'case with spaces');
  const cli = (...args) => execFileSync(process.execPath, [path.join(link, 'scripts', 'finding.mjs'), ...args], {
    cwd: TMP, encoding: 'utf8', stdio: 'pipe',
  });
  try {
    cli('example', dir);
    const status = JSON.parse(cli('status', dir, '--json'));
    assert.equal(status.checks_reach, 'lint_clean');
    assert.equal(status.handoff_ready, false);
    assert.deepEqual(status.problems, []);
    assert.throws(() => cli('init', dir, 'BB-0002'), /already exists/);
    assert.equal(Y.read(path.join(dir, 'finding.yaml')).id, 'BB-0042');
    const draft = path.join(TMP, 'BB-0300');
    cli('init', draft);
    assert.equal(Y.read(path.join(draft, 'finding.yaml')).id, 'BB-0300');
    assert.equal(resume(draft).stale, false);
    assert.equal(lintFinding(draft).computed, 'draft');
  } finally { fs.unlinkSync(link); }
});

test('an unfilled template and empty sections never produce lint_clean', () => {
  const dir = mkFinding();
  const report = path.join(dir, 'REPORT.md');
  fs.writeFileSync(report, fs.readFileSync(new URL('../templates/REPORT.md', import.meta.url), 'utf8')
    .replace(/status-snapshot: .*? -->/, `status-snapshot: ${snapshotOf(baseFinding().status)} -->`));
  assert.equal(lintFinding(dir).flags.structure_pass, false);
  assert.throws(() => freeze(dir), /unfilled|placeholder/);
  writeReport(dir, baseFinding());
  fs.writeFileSync(report, fs.readFileSync(report, 'utf8').replace('Text for Impact.', ' <!-- nothing -->'));
  assert.equal(lintFinding(dir).flags.structure_pass, false);
});

test('canonical case is required even on a case-insensitive filesystem', () => {
  const dir = mkFinding();
  fs.renameSync(path.join(dir, 'REPORT.md'), path.join(dir, 'case.tmp'));
  fs.renameSync(path.join(dir, 'case.tmp'), path.join(dir, 'report.md'));
  assert.ok(has(lintFinding(dir), 'structure', 'exact capitalization'));
});

test('claim ranges, classification, limits, review and provenance constrain evidence completeness', () => {
  for (const change of [
    (c) => { c.evidence[0].lines = '6-9'; },
    (c) => { c.evidence[0].lines = '2-1'; },
    (c) => { c.classification = 'unverified'; },
    (c) => { c.classification = 'contradicted'; },
    (c) => { c.classification = 'inferred'; },
    (c) => { c.environment = 'production'; },
    (c) => { c.review_status = 'approved'; },
  ]) {
    const dir = mkFinding((f) => change(f.claims[0]));
    assert.equal(lintFinding(dir).flags.evidence_complete, false);
  }
});

test('a manifest cannot relabel local evidence, use a duplicate entry, or break lint on malformed YAML', () => {
  const dir = mkFinding();
  const mf = path.join(dir, 'evidence', 'MANIFEST.yaml');
  const m = Y.read(mf);
  m.entries[0].environment = 'production';
  Y.write(mf, m);
  assert.equal(lintFinding(dir).flags.evidence_complete, false);
  m.entries.push(m.entries[0]);
  Y.write(mf, m);
  assert.equal(verifyEvidence(dir).ok, false);
  fs.writeFileSync(mf, 'schema: 1\nschema: 2\n');
  assert.equal(lintFinding(dir).flags.evidence_complete, false);
});

test('checkpoints retain blockers and completed work and flag intervening edits', () => {
  const dir = mkFinding();
  checkpoint(dir, 'start', { mode: 'TRIAGE', done: 'Scope read' });
  checkpoint(dir, 'blocker', { blocker: 'Report incomplete', next: 'Finish report' });
  checkpoint(dir, 'interrupt');
  assert.deepEqual(resume(dir).completed, ['Scope read']);
  assert.deepEqual(resume(dir).blockers, ['Report incomplete']);
  fs.appendFileSync(path.join(dir, 'REPORT.md'), 'Edited');
  assert.equal(resume(dir).stale, true);
  checkpoint(dir, 'state', { resolve: 'Report incomplete' });
  assert.equal(resume(dir).stale, false);
  assert.deepEqual(resume(dir).blockers, []);
});

test('schema 2 migration preserves originals, resets approvals and never invents a citation', () => {
  const dir = mkFinding((f) => { f.schema = 2; f.claims[0].evidence = ['evidence/req-001.txt']; f.status.submission = 'sent'; });
  const dest = path.join(TMP, 'migrated');
  const f = migrate(dir, dest);
  assert.equal(Y.read(path.join(dir, 'finding.yaml')).status.submission, 'sent');
  assert.equal(f.status.submission, 'unsubmitted');
  assert.equal(f.claims[0].classification, 'unverified');
  assert.equal(f.claims[0].evidence[0].lines, null);
  assert.equal(verifyEvidence(dest).ok, true);
  assert.equal(lintFinding(dest).computed, 'draft');
  assert.throws(() => migrate(dir, dest), /EEXIST/);
});

test('the send checker contains no network or mail code', () => {
  const src = fs.readFileSync(path.resolve(path.dirname(SELF), '..', 'scripts', 'check-submission.mjs'), 'utf8');
  assert.doesNotMatch(src, /child_process|node:net|node:http|node:https|fetch\(|nodemailer|smtp/i);
});

// ---------- roots
test('one root cause reported in two findings is flagged; killed duplicates are ignored', () => {
  const root = fs.mkdtempSync(path.join(TMP, 'roots-'));
  const a = path.join(root, 'a');
  const b = path.join(root, 'b');
  const c = path.join(root, 'c');
  for (const d of [a, b, c]) fs.mkdirSync(d, { recursive: true });
  Y.write(path.join(a, 'finding.yaml'), { id: 'BB-1', root_cause_id: 'RC-X', status: { research: 'local_reproduced', submission: 'unsubmitted' } });
  Y.write(path.join(b, 'finding.yaml'), { id: 'BB-2', root_cause_id: ' rc-x ', status: { research: 'local_reproduced', submission: 'unsubmitted' } });
  assert.equal(findRootDuplicates(root).length, 1);
  Y.write(path.join(b, 'finding.yaml'), { id: 'BB-2', root_cause_id: 'RC-X', status: { research: 'killed', submission: 'unsubmitted' } });
  assert.equal(findRootDuplicates(root).length, 0);
});

// ---------- run
let failed = 0;
for (const t of tests) {
  try {
    await t.fn();
    console.log(`ok    ${t.name}`);
  } catch (err) {
    failed++;
    console.log(`FAIL  ${t.name}\n      ${String(err.message).split('\n').join('\n      ')}`);
  }
}
fs.rmSync(TMP, { recursive: true, force: true });
console.log(`\n${tests.length - failed}/${tests.length} passed`);
process.exit(failed ? 1 : 0);
