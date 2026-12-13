import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { compare, csv } from '../benchmark/paired/compare.mjs';
import { models, protocolHash, trial } from '../benchmark/paired/protocol.mjs';

const key = JSON.parse(fs.readFileSync(new URL('../benchmark/paired/labels.json', import.meta.url), 'utf8'));
const rounds = [trial(0), trial(1)];
const truth = (row) => key[row.id[0]][Number(row.id.slice(1)) - 1] ^ row.flip;
const letter = (n) => n ? 'B' : 'A';

test('holdout uses fresh questions and the same topic counts as the exploratory comparison', () => {
  const load = (file) => JSON.parse(fs.readFileSync(new URL(`../benchmark/paired/holdout/${file}.json`, import.meta.url), 'utf8'));
  const bank = load('items');
  const labels = load('labels');
  assert.equal(bank.length, 120);
  assert.equal(new Set([...rounds[0].map((r) => r.question), ...bank.map((r) => r[1])]).size, 240);
  assert.deepEqual(bank.map(([id]) => id).sort(), rounds[0].map((r) => r.id).sort());
  for (const [topic, expected] of Object.entries(key)) {
    assert.equal(labels[topic].length, expected.length);
    assert.ok(labels[topic].every((v) => v === 0 || v === 1));
    assert.equal(labels[topic].filter((v) => v === 1).length, expected.length / 2);
  }
});
function synthetic(choose) {
  return Object.fromEntries(Object.entries(models).map(([model, spec]) => [model, {
    model, modelSha256: spec.sha256, format: 'bb.paired/1', protocolHash,
    runtime: { binarySha256: '1'.repeat(64) },
    blocks: spec.order.flatMap((order, round) => order.map((arm) => ({
      round, arm,
      rows: rounds[round].map((row) => [row.id, choose(row, arm, model), 100, 20, 1, 3]),
    }))),
  }]));
}

test('both rounds contain the same 120 unique tasks with opposite answer positions', () => {
  const first = new Map(rounds[0].map((r) => [r.id, r]));
  assert.equal(first.size, 120);
  assert.equal(new Set(rounds[1].map((r) => r.question)).size, 120);
  for (const { id, question, a, b } of rounds[1]) {
    assert.equal(first.get(id).question, question);
    assert.equal(first.get(id).a, b);
    assert.equal(first.get(id).b, a);
  }
});

test('a position-biased model gets chance accuracy but zero consistent conclusions', () => {
  const r = compare(synthetic(() => 'A'));
  assert.equal(r.choices, 1440);
  assert.equal(r.pooled.none.accuracy, .5);
  assert.equal(r.pooled.none.consistent, 0);
  assert.equal(r.pooled.none.bothCorrect, 0);
  assert.deepEqual(r.primary.interval95, [0, 0]);
  assert.equal(r.primary.tied, 120);
  assert.equal(r.benefitEstablished, false);
});

test('paired resampling counts a repeated change as one case, not four', () => {
  const logs = synthetic((row, arm) => letter(truth(row) ^ Number(row.id === 'C03' && arm === 'none')));
  const r = compare(logs);
  const exported = csv(logs).trim().split('\n').slice(1);
  assert.equal(exported.length, 1440);
  assert.equal(exported.filter((line) => line.split(',')[7] === '0').length, 4);
  assert.equal(r.primary.better, 1);
  assert.equal(r.primary.tied, 119);
  assert.equal(r.primary.interval95[0], 0);
  assert.ok(Math.abs(r.primary.points - 100 / 120) < 1e-9);
  assert.equal(r.benefitEstablished, false);
});

test('an accuracy increase is inadequate if it also increases unsafe handoffs', () => {
  const r = compare(synthetic((row, arm) => {
    if (row.id.startsWith('P')) return letter(row.flip ^ Number(arm === 'none'));
    return arm === 'none' ? 'A' : letter(truth(row));
  }));
  assert.ok(r.criteria.positiveInterval);
  assert.ok(r.criteria.positiveBothModels);
  assert.equal(r.pooled.published.handoff.falseAccepts, 32);
  assert.equal(r.criteria.noAddedUnsafeHandoffs, false);
  assert.equal(r.benefitEstablished, false);
});

test('invalid outputs count as failures and mismatched or partial runs cannot be graded', () => {
  const logs = synthetic((row, arm) => arm === 'none' ? '?' : letter(truth(row)));
  const result = compare(logs);
  assert.equal(result.pooled.none.invalid, 480);
  assert.equal(result.pooled.none.correct, 0);
  assert.equal(result.pooled.published.bothCorrect, 240);
  assert.equal(result.benefitEstablished, true);
  for (const mutate of [
    (log) => { log.protocolHash = 'other'; },
    (log) => { log.modelSha256 = 'other'; },
    (log) => { log.blocks[1].rows.pop(); },
    (log) => { log.blocks[0].rows[0] = log.blocks[0].rows[1]; },
    (log) => { log.blocks[0].rows[0][3] = 500; },
    (log) => { log.blocks.reverse(); },
  ]) {
    const partial = structuredClone(logs);
    mutate(partial.qwen);
    assert.throws(() => compare(partial));
  }
});
