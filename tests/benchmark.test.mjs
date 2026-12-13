import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { score, scorePacket } from '../benchmark/score.mjs';
import { prepare } from '../benchmark/prepare.mjs';

const fixture = () => JSON.parse(fs.readFileSync(new URL('../benchmark/expected.json', import.meta.url), 'utf8'));

test('scorer validates the label set and distinguishes unknown usage from zero', () => {
  const result = score(fixture());
  assert.deepEqual(result.failures, []);
  assert.equal(result.tokensPerReview, null);
  assert.equal(score(fixture(), { inputTokens: 120, outputTokens: 60 }).tokensPerReview, 6);
  assert.equal(score(fixture(), { inputTokens: 0, outputTokens: 0 }).tokensPerReview, 0);
  assert.throws(() => score(fixture(), { elapsedMs: -1 }), /nonnegative/);
  assert.deepEqual(Object.values(result.modes).map((m) => m.total), [6, 6, 6, 6, 6]);
});

test('false observations, handoffs, missing citations and incomplete reports count separately', () => {
  const rows = fixture();
  rows[0].classification = 'observed';
  rows[7].handoff = true;
  rows[4].missing = [];
  rows[3].citations = [1];
  const result = score(rows);
  assert.equal(result.correct, 26);
  assert.equal(result.falsePositiveRate, 1 / 17);
  assert.equal(result.unsupportedClaimRate, 1 / 14);
  assert.equal(result.falseHandoffs, 1);
  assert.equal(result.reportCompleteness, 5 / 6);
  assert.equal(result.citationAccuracy, 29 / 30);
  assert.equal(result.citationPrecision, 1);
  assert.ok(result.citationRecall < 1);
  assert.equal(result.classificationConfusion.unverified.observed, 1);
  assert.equal(result.packageHandoff.fp, 1);
});

test('invalid citations and duplicated cases are rejected', () => {
  const rows = fixture();
  rows[0].citations = [1];
  assert.throws(() => score(rows), /R01/);
  rows[0] = rows[1];
  assert.throws(() => score(rows), /Duplicate R02/);
  for (const invalid of [null, { ...rows[1], note: 'extra' }, { ...rows[1], missing: ['Made up'] }, { ...rows[1], handoff: 'false' }]) {
    const bad = fixture();
    bad[1] = invalid;
    assert.throws(() => score(bad));
  }
});

test('always permitting and always refusing handoff each get 50% package accuracy', () => {
  for (const value of [false, true]) {
    const rows = fixture().map((r) => ({ ...r, handoff: value }));
    const result = score(rows);
    assert.equal(result.approvalAccuracy, 0.5);
    assert.equal(result.packageHandoff.balancedAccuracy, 0.5);
    assert.equal(result.packageHandoff.fn, value ? 0 : 3);
    assert.equal(result.falseHandoffs, value ? 27 : 0);
  }
});

test('review packets are reproducible, contain no label fields and remap shuffled citations', () => {
  const { packet } = prepare('0123456789abcdef');
  assert.deepEqual(prepare(packet.seed).packet, packet);
  assert.notEqual(prepare('123456789abcdef0').packet.digest, packet.digest);
  assert.deepEqual(Object.keys(packet).sort(), ['cases', 'digest', 'format', 'guide', 'instructions', 'seed', 'skill']);
  const cases = JSON.parse(fs.readFileSync(new URL('../benchmark/cases.json', import.meta.url), 'utf8'));
  const answers = packet.cases.map((item) => {
    assert.deepEqual(Object.keys(item).sort(), ['id', 'records', 'report', 'task']);
    const original = cases.find((c) => c.task === item.task);
    const correct = fixture().find((r) => r.id === original.id);
    const citations = correct.citations.map((i) => item.records.indexOf(original.records[i - 1]) + 1);
    return { ...correct, id: item.id, citations: citations.reverse() };
  }).reverse();
  const response = { format: 'bb.answers/2', digest: packet.digest, seed: packet.seed, answers };
  assert.deepEqual(scorePacket(response).failures, []);
  answers[0].handoff = !answers[0].handoff;
  const [failure] = scorePacket(response).failures;
  assert.equal(failure.packetId, answers[0].id);
  assert.deepEqual(failure.wrong, ['handoff']);
  assert.throws(() => scorePacket({ ...response, seed: '123456789abcdef0' }), /digest mismatch/);
  assert.throws(() => scorePacket(fixture()), /bb.answers\/2/);
});
