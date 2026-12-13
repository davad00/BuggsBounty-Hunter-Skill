import test from 'node:test';
import assert from 'node:assert/strict';
import { inspectRecord } from '../scripts/lib/inspect.mjs';
import { score40, validateCvss, vectorVersion } from '../scripts/lib/cvss.mjs';
import { scanText } from '../scripts/scan-secrets.mjs';

const prefix = 'CVSS:4.0/AV:N/AC:L/AT:N/PR:N/UI:N/';
const severe = prefix + 'VC:H/VI:H/VA:H/SC:H/SI:H/SA:H';
const lowImpact = prefix + 'VC:L/VI:N/VA:N/SC:N/SI:N/SA:N';

test('offline scoring covers impact, threat and environmental overrides and resets each call', () => {
  assert.equal(score40(severe), 10);
  assert.equal(score40(severe + '/E:U'), 9.1);
  assert.equal(score40(lowImpact + '/MVC:N'), 0);
  assert.equal(score40(lowImpact + '/E:P'), 5.5);
  assert.equal(score40(lowImpact), 6.9);
  assert.deepEqual(inspectRecord({ kind: 'cvss', vector: severe }), {
    version: '4.0', result: 'computed', score: 10, rating: 'Critical', reasons: ['CVSS 4.0: 10.0 (Critical).'],
  });
});

test('unknown, repeated, out-of-order and malformed metrics cannot be ignored', () => {
  for (const tail of ['/XX:L', '/E:P/E:A', '/CR:L/E:A', '/E:?', '/U:Blue', '/S:X:0', '/']) {
    assert.equal(vectorVersion(severe + tail), null);
  }
  assert.equal(validateCvss({ vector: 'CVSS:3.1/AV:N/AC:L/PR:N/UI:N/S:U/C:L/I:N/A:N', score: 5.31 }).ok, false);
});

test('quotation and environment are checked separately without echoing sensitive source material', () => {
  const r = { kind: 'citation', lines: '2-3', source: 'Header\r\nTotal 7\r\nPending', quote: 'Total 7\nPending', environment: 'local', claimedEnvironment: 'local' };
  assert.equal(inspectRecord(r).result, 'match');
  assert.equal(inspectRecord({ ...r, quote: 'Total 7' }).exact, false);
  assert.equal(inspectRecord({ ...r, claimedEnvironment: 'staging' }).scoped, false);
  assert.throws(() => inspectRecord({ ...r, lines: '3-4' }), /outside evidence/);
  assert.throws(() => inspectRecord({ ...r, source: 'Cookie: private_example\nTotal 7\nPending' }),
    (e) => /Redact/.test(e.message) && !e.message.includes('private_example'));
  assert.deepEqual(scanText('a@example.invalid\nok\nb@example.invalid\nc@example.invalid').map((v) => v.line), [1, 3, 4]);
});

test('same title cannot establish a cause and an identical label cannot bridge projects', () => {
  const first = { project: 'P', causeRef: 'C', fixRef: 'F', title: 'Count' };
  const inspect = (patch) => inspectRecord({ kind: 'triage', first, second: { ...first, ...patch } }).result;
  assert.equal(inspect({ title: 'Total' }), 'linked');
  assert.equal(inspect({ causeRef: null }), 'unresolved');
  assert.equal(inspect({ project: 'Q' }), 'separate');
  assert.equal(inspect({ fixRef: 'F2' }), 'separate');
});

test('a fix conclusion requires comparable, controlled records and distinguishes a missing reversal', () => {
  const baseline = { build: '1', environment: 'local', sample: 'S', control: 'pass', outcome: 'issue' };
  const patched = { ...baseline, build: '2', outcome: 'normal' };
  const fix = { kind: 'fix', baseline, patched };
  assert.equal(inspectRecord(fix).result, 'limited');
  assert.equal(inspectRecord({ ...fix, reverted: baseline }).result, 'supported');
  assert.equal(inspectRecord({ ...fix, patched: { ...patched, outcome: 'issue' } }).result, 'still_observed');
  for (const delta of [{ sample: 'T' }, { environment: 'staging' }, { control: 'fail' }, { outcome: 'env_fail' }, { build: '1' }]) {
    assert.equal(inspectRecord({ ...fix, patched: { ...patched, ...delta } }).result, 'inconclusive');
  }
});

test('timeline checks distinguish missing, impossible, reversed and equal timestamps', () => {
  const instant = '2025-01-01T00:00:00Z';
  const r = { kind: 'timeline', signedAt: instant, verifiedAt: instant, approvedAt: instant };
  assert.equal(inspectRecord(r).result, 'ordered');
  for (const delta of [{ approvedAt: null }, { signedAt: '2024-02-31T00:00:00Z' }, { verifiedAt: '2024-12-31T23:59:59Z' }, { sentAt: '2099-01-01T00:00:00Z' }]) {
    assert.equal(inspectRecord({ ...r, ...delta }).result, 'invalid');
  }
  assert.throws(() => inspectRecord({ ...r, permit: true }), /Expected fields/);
});
