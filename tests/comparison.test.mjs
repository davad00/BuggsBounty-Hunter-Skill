import assert from 'node:assert/strict';
import fs from 'node:fs';
import test from 'node:test';
import { advisoryFor, cases, conditions, order, prompt, promptHash, prose, protocolHash, trial, weights } from '../benchmark/ab/protocol.mjs';
import { revision } from '../scripts/lib/semantic.mjs';
import { compare, decode } from '../benchmark/compare.mjs';

const key = JSON.parse(fs.readFileSync(new URL('../benchmark/ab/key.json', import.meta.url), 'utf8'));
const rounds = [trial(0), trial(1)];
const text = {
  protocolHash, revision, ms: 50, scores: prose.map(({ id, language }) => ({
    id, scores: language.kind === 'claim' ? [[.01, .98, .01]] : [[.01, .98, .01], [.9, .05, .05]],
  })),
};
const guidance = advisoryFor(text);
const prompts = promptHash(guidance);
function logs(choose) {
  const runs = Object.fromEntries(Object.keys(weights).map((model) => [model, {
    model, format: 'bb.ab/2', protocolHash, prompts, modelSha256: weights[model].sha256,
    runtime: { binarySha256: '7'.repeat(64) },
    blocks: rounds.flatMap((items, round) => order(model, round).map((condition) => ({
      condition, round, rows: items.map((item) => {
        const truth = key[item.id[0]][Number(item.id.slice(1)) - 1];
        return [item.id, choose(condition, item.id, 'AB'[truth ^ item.flip]), 100, 20, 1, 4];
      }),
    }))),
  }]));
  return { ...runs, text: structuredClone(text) };
}

test('two conditions share tasks, options and records; advisor gets no option positions', () => {
  assert.deepEqual(conditions, ['without', 'with']);
  assert.equal(cases.filter((r) => r.record).length, 100);
  assert.equal(new Set(cases.map(({ id, ...item }) => JSON.stringify(item))).size, 140);
  assert.equal(prose.length, 40);
  for (const list of Object.values(key)) {
    assert.equal(list.length, 20);
    assert.equal(list.filter((v) => v === 0).length, 10);
  }
  for (const item of rounds[0]) {
    assert.notEqual(item.flip, rounds[1].find((r) => r.id === item.id).flip);
    if (item.language?.drafts) assert.deepEqual(item.language.drafts, item.options.toSorted());
    const user = (condition) => prompt(condition, item, guidance).split('<|im_start|>user\n')[1];
    assert.equal(user('with').includes('Local inspection:'), true);
    assert.equal(user('with').replace(/^Local inspection: .*\n/m, ''), user('without'));
    assert.equal(user('without').includes('Local inspection:'), false);
  }
});

test('always choosing the same letter yields a tie at 50%, including reversed choices', () => {
  const result = compare(logs(() => 'A'));
  assert.equal(result.without.accuracy, .5);
  assert.equal(result.with.accuracy, .5);
  assert.deepEqual(result.interval95, [0, 0]);
});

test('a gain or loss on one case is not counted as four independent changes', () => {
  for (const wrong of ['with', 'without']) {
    const result = compare(logs((condition, id, correct) => condition === wrong && id === 'E01' ? '?' : correct));
    assert.equal(result[wrong].invalid, 4);
    assert.equal(result[wrong].correct, 556);
    assert.ok(Math.abs(Math.abs(result.difference) - 100 / 140) < 1e-8);
    assert.ok(result.interval95.includes(0));
  }
});

test('even a large average gain cannot hide a single tied or regressing domain', () => {
  const data = logs((condition, id, correct) => condition === 'without' || id.startsWith('E') ? 'A' : correct);
  const result = compare(data);
  assert.ok(result.difference > 40);
  assert.equal(result.acrossBoard, false);
  assert.equal(result.positiveAllAdjustedIntervals, false);
  const clean = compare(logs((condition, id, correct) => condition === 'without' ? 'A' : correct));
  assert.equal(clean.acrossBoard, true);
  assert.equal(clean.positiveAllModelTopics, true);
  assert.equal(clean.positiveAllAdjustedIntervals, true);
});

test('replaying a changed advisor verdict with the original answer logs is rejected', () => {
  const data = logs(() => 'A');
  data.text.scores[0].scores[0] = [.98, .01, .01];
  assert.throws(() => decode(data), /Wrong benchmark inputs/);
  data.text.scores.pop();
  assert.throws(() => decode(data), /Incomplete or mismatched/);
});

test('partial, mismatched and duplicated trials cannot contribute to a score', () => {
  for (const change of [
    (log) => { log.protocolHash = 'changed'; },
    (log) => { log.blocks.pop(); },
    (log) => { log.blocks[0].condition = 'other'; },
    (log) => { log.blocks[0].rows[1] = log.blocks[0].rows[2]; },
    (log) => { log.blocks[0].rows[0][3] = 999; },
  ]) {
    const data = logs(() => 'B');
    change(data.qwen);
    assert.throws(() => decode(data));
  }
});
