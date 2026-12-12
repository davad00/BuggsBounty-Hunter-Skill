// Regression suite for the mechanical checks. Each test is a failure mode seen in real work.
// Run: bun tests/regressions.mjs   (or: node tests/regressions.mjs)
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import * as Y from '../scripts/lib/yaml-lite.mjs';
import { validateCvss, score31 } from '../scripts/lib/cvss.mjs';
import { REPORT_HEADINGS } from '../scripts/lib/enums.mjs';
import { scanText } from '../scripts/scan-secrets.mjs';
import { addEvidence, verifyEvidence } from '../scripts/evidence.mjs';
import { lintFinding, snapshotOf } from '../scripts/lint-finding.mjs';
import { checkPackage, sendCheck, recordSent, freeze } from '../scripts/check-submission.mjs';
import { findRootDuplicates } from '../scripts/check-roots.mjs';

const TMP = fs.mkdtempSync(path.join(os.tmpdir(), 'bb-tests-'));
const tests = [];
const test = (name, fn) => tests.push({ name, fn });
const has = (r, group, text) => r.problems.some((p) => p.group === group && p.msg.includes(text));
const noProblems = (r) => assert.deepEqual(r.problems, [], r.problems.map((p) => `[${p.group}] ${p.msg}`).join('\n'));
const SELF = fileURLToPath(import.meta.url);

function baseFinding() {
  return {
    schema: 2,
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
  const sections = REPORT_HEADINGS.filter((h) => !omit.includes(h))
    .map((h) => `## ${h}\n\nText for ${h}.\n`)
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
    f.claims = [{ id: 'C1', text: 'Tenant A reads invoice 2 of tenant B', evidence: [rel] }];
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

test('CVSS 4.0 needs a calculator score with score_source before it passes', () => {
  const vec = 'CVSS:4.0/AV:N/AC:L/AT:N/PR:N/UI:N/VC:L/VI:N/VA:N/SC:N/SI:N/SA:N';
  assert.equal(validateCvss({ version: '4.0', vector: vec, score: 5.3 }).ok, false);
  assert.equal(validateCvss({ version: '4.0', vector: vec, score: 5.3, score_source: 'first-calculator' }).ok, true);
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
  freeze(dir);
  assert.ok(checkPackage(dir).problems.some((p) => p.includes('references another finding (BB-0002)')));
});

test('internal notes placed into the package are rejected', () => {
  const dir = mkFinding();
  freeze(dir);
  fs.mkdirSync(path.join(dir, 'submission', 'internal'), { recursive: true });
  fs.writeFileSync(path.join(dir, 'submission', 'internal', 'estimate.md'), 'expected payout 5000\n');
  assert.ok(checkPackage(dir).problems.some((p) => p.includes('not allowed in the package: internal/estimate.md')));
});

test('a secret inside the package is rejected even when the report is clean', () => {
  const dir = mkFinding(undefined, { evidenceFile: 'evidence/req-002.txt', evidenceText: 'Cookie: session=abcdef123456\n' });
  freeze(dir);
  assert.ok(checkPackage(dir).problems.some((p) => p.includes('session_material')));
});

test('prepare never creates a send record, and send-check fails without human approval', () => {
  const dir = mkFinding();
  freeze(dir);
  checkPackage(dir);
  assert.equal(fs.existsSync(path.join(dir, 'submission', 'SEND.lock')), false);
  assert.equal(fs.existsSync(path.join(dir, 'submission', 'APPROVAL.yaml')), false);
  const s = sendCheck(dir);
  assert.equal(s.ok, false);
  assert.ok(s.problems.some((p) => p.includes('APPROVAL.yaml is missing')));
});

test('send-check passes only with approval for this exact package hash; record-sent writes one lock', () => {
  const dir = mkFinding();
  freeze(dir);
  const manifest = Y.read(path.join(dir, 'submission', 'MANIFEST.yaml'));
  const approval = {
    report_id: 'BB-0001',
    report_sha256: manifest.report_sha256,
    recipient: 'security@vendor.example',
    subject: 'BB-0001 Invoice IDOR',
    approved_by: 'Dave',
    approved_at: '2026-12-12T12:00:00Z',
  };
  Y.write(path.join(dir, 'submission', 'APPROVAL.yaml'), { ...approval, report_sha256: 'a'.repeat(64) });
  assert.ok(sendCheck(dir).problems.some((p) => p.includes('different report hash')));
  Y.write(path.join(dir, 'submission', 'APPROVAL.yaml'), approval);
  assert.equal(sendCheck(dir).ok, true);
  const lock = recordSent(dir, 'msg-123');
  assert.equal(lock.message_id, 'msg-123');
  assert.throws(() => recordSent(dir, 'msg-456'), /SEND.lock exists|already recorded/);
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
  Y.write(path.join(b, 'finding.yaml'), { id: 'BB-2', root_cause_id: 'RC-X', status: { research: 'local_reproduced', submission: 'unsubmitted' } });
  assert.equal(findRootDuplicates(root).length, 1);
  Y.write(path.join(b, 'finding.yaml'), { id: 'BB-2', root_cause_id: 'RC-X', status: { research: 'killed', submission: 'unsubmitted' } });
  assert.equal(findRootDuplicates(root).length, 0);
});

// ---------- run
let failed = 0;
for (const t of tests) {
  try {
    t.fn();
    console.log(`ok    ${t.name}`);
  } catch (err) {
    failed++;
    console.log(`FAIL  ${t.name}\n      ${String(err.message).split('\n').join('\n      ')}`);
  }
}
fs.rmSync(TMP, { recursive: true, force: true });
console.log(`\n${tests.length - failed}/${tests.length} passed`);
process.exit(failed ? 1 : 0);
