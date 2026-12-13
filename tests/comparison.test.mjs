import assert from 'node:assert/strict';
import fs from 'node:fs';
import test from 'node:test';
import { cases, conditions, order, prompt, protocolHash, trial, weights } from '../benchmark/ab/protocol.mjs';
import { compare, decode } from '../benchmark/compare.mjs';

const key = JSON.parse(fs.readFileSync(new URL('../benchmark/ab/key.json', import.meta.url), 'utf8'));
const rounds = [trial(0), trial(1)];
function logs(choose) {
  return Object.fromEntries(Object.keys(weights).map((model) => [model, {
    model, format: 'bb.ab/1', protocolHash, modelSha256: weights[model].sha256,
    runtime: { binarySha256: '7'.repeat(64) },
    blocks: rounds.flatMap((items, round) => order(model, round).map((condition) => ({
      condition, round, rows: items.map((item) => {
        const truth = key[item.id[0]][Number(item.id.slice(1)) - 1];
        return [item.id, choose(condition, item.id, 'AB'[truth ^ item.flip]), 100, 20, 1, 4];
      }),
    }))),
  }]));
}

test('two conditions share all tasks, options and raw records; only structured cases get inspection', () => {
  assert.deepEqual(conditions, ['without', 'with']);
  assert.equal(cases.filter((r) => r.record).length, 80);
  assert.equal(new Set(cases.map(({ id, ...item }) => JSON.stringify(item))).size, 120);
  for (const item of rounds[0]) {
    assert.notEqual(item.flip, rounds[1].find((r) => r.id === item.id).flip);
    const user = (condition) => prompt(condition, item).split('<|im_start|>user\n')[1];
    assert.equal(user('with').includes('Local inspection:'), !!item.record);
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
    assert.equal(result[wrong].correct, 476);
    assert.ok(Math.abs(Math.abs(result.difference) - 100 / 120) < 1e-8);
    assert.ok(result.interval95.includes(0));
  }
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
