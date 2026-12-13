import test from 'node:test';
import assert from 'node:assert/strict';
import { advice, statements } from '../scripts/lib/semantic.mjs';
import { inspectionSummary, inspectRecord } from '../scripts/lib/inspect.mjs';

const claim = { kind: 'claim', source: 'The counter showed 31 on Tuesday.', statement: 'It showed 31.' };
const wording = { kind: 'wording', source: claim.source, drafts: [claim.statement, 'It showed 42.'] };
const supported = [.02, .96, .02];
const contradicted = [.96, .01, .03];
const unclear = [.21, .55, .24];

test('a weak signal is uncertainty, not a contradiction or approval', () => {
  const check = advice(claim, [unclear]);
  assert.equal(check.advisory, true);
  assert.equal(check.result, 'unclear');
  assert.equal(advice(claim, [supported]).result, 'supports');
  assert.equal(advice(claim, [contradicted]).result, 'contradicts');
  assert.ok(!Object.hasOwn(check, 'handoff_ready'));
});

test('a high model score cannot silently add permanence, intent, population or new figures', () => {
  const item = { ...claim, statement: 'All 83 counters were permanently disabled on purpose.' };
  const r = advice(item, [supported]);
  assert.equal(r.result, 'unclear');
  assert.deepEqual(r.comparisons[0].review, ['population', 'intent', 'permanence', 'derived or new number']);
  assert.equal(advice({ ...wording, drafts: [item.statement, claim.statement] }, [supported, contradicted]).preferred, undefined);
  assert.doesNotMatch(inspectionSummary(item, r), /Clear support in the passage: Yes/);
});

test('ranking is independent of draft position and abstains on a tie or short margin', () => {
  const first = advice(wording, [supported, contradicted]);
  const swapped = { ...wording, drafts: [...wording.drafts].reverse() };
  const second = advice(swapped, [contradicted, supported]);
  assert.equal(first.preferred, 1);
  assert.equal(second.preferred, 2);
  assert.equal(inspectionSummary(wording, first), inspectionSummary(swapped, second));
  for (const rows of [[supported, supported], [supported, [.1, .75, .15]], [unclear, contradicted], [null, supported]]) {
    assert.equal(advice(wording, rows).result, 'unresolved');
    assert.equal(advice(wording, rows).preferred, undefined);
  }
});

test('missing or impossible inference output never passes and an overlong passage is not truncated', () => {
  for (const rows of [[], [[1, 1, 1]], [[0, 0, NaN]], [[0, 1]], [supported, contradicted]]) {
    assert.throws(() => advice(claim, rows));
  }
  const skipped = advice(claim, [null]);
  assert.equal(skipped.result, 'unresolved');
  assert.match(inspectionSummary(claim, skipped), /nothing was truncated/);
});

test('reject private material, duplicate drafts and paths embedded as record fields', () => {
  for (const item of [
    { ...claim, source: 'Confidential field: team@example.invalid' },
    { ...wording, drafts: ['a', 'a'] }, { ...claim, source: ' ' },
    { ...wording, drafts: ['First', 'Cookie: private_value'] },
    { ...claim, modelPath: 'arbitrary.onnx' },
  ]) assert.throws(() => statements(item));
});

test('a positive timeline check never states that release permission exists', () => {
  const t = '2025-03-15T12:01:00Z';
  const record = { kind: 'timeline', signedAt: t, verifiedAt: t, approvedAt: t };
  assert.match(inspectionSummary(record, inspectRecord(record)), /does not verify identity, signature or permission/);
});
