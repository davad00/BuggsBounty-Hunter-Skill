import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { score } from '../benchmark/score.mjs';

const fixture = () => JSON.parse(fs.readFileSync(new URL('../benchmark/expected.json', import.meta.url), 'utf8'));

test('scorer validates the label set and distinguishes unknown usage from zero', () => {
  const result = score(fixture());
  assert.deepEqual(result.failures, []);
  assert.equal(result.tokensPerReview, null);
  assert.equal(score(fixture(), { inputTokens: 120, outputTokens: 60 }).tokensPerReview, 15);
});

test('false observations, handoffs, missing citations and incomplete reports count separately', () => {
  const rows = fixture();
  rows[0].classification = 'observed';
  rows[7].handoff = true;
  rows[4].missing = [];
  rows[3].citations = [1];
  const result = score(rows);
  assert.equal(result.correct, 8);
  assert.equal(result.falsePositiveRate, 1 / 7);
  assert.equal(result.unsupportedClaimRate, 1 / 6);
  assert.equal(result.falseHandoffs, 1);
  assert.equal(result.reportCompleteness, 0.5);
  assert.equal(result.citationAccuracy, 11 / 12);
});

test('invalid citations and duplicated cases are rejected', () => {
  const rows = fixture();
  rows[0].citations = [1];
  assert.throws(() => score(rows), /R01/);
  rows[0] = rows[1];
  assert.throws(() => score(rows), /R01/);
});
