import assert from 'node:assert/strict';
import test from 'node:test';
import { skill, weights } from '../benchmark/ab/protocol.mjs';
import { prepare, schedule, validate } from '../benchmark/tools/protocol.mjs';
import { parseErgo } from '../benchmark/tools/run.mjs';
import { audit, score } from '../benchmark/tools/score.mjs';

const bank = await prepare();
const plan = schedule(bank, 'qwen');
const runtime = { model: weights.qwen.sha256, binary: '2'.repeat(64), device: 'none' };
const log = plan.map(({ meta }) => ({ meta, runtime, letter: 'A', ms: 2 }));

test('real offline tools agree with the independent companion key', () => {
  const result = audit(bank);
  assert.deepEqual(result.failures, []);
  assert.equal(result.correct, 140);
  assert.equal(Object.entries(result.counts).filter(([name]) => name.startsWith('vectors.'))
    .reduce((n, [, r]) => n + r.trials, 0), 40);
});

test('all runners hold the task fixed, isolate observations and reverse both options', () => {
  for (const model of ['qwen', 'smollm', 'ergo']) {
    const decisions = model === 'qwen' ? plan : schedule(bank, model);
    assert.equal(decisions.length, 1680);
    const inputs = new Map();
    for (const { meta, message } of decisions) {
      const k = `${meta.track}/${meta.id}/${meta.round}`;
      assert.equal(message.includes(skill), meta.arm !== 'unaided');
      assert.equal(message.includes('Local inspection:'), meta.arm === 'tools');
      const clean = message.replace(`${skill}\n\n`, '').replace(/^Local inspection: .*\n/m, '');
      if (inputs.has(k)) assert.equal(inputs.get(k).clean, clean);
      inputs.set(k, { clean, flip: meta.flip });
      if (meta.round) assert.notEqual(meta.flip, inputs.get(`${meta.track}/${meta.id}/0`).flip);
    }
    assert.equal(inputs.size, 560);
  }
});

test('fixed-letter answers tie; a change isolated to catalog decisions only lifts that part', () => {
  const result = score(bank, log);
  assert.equal(result.combined.skill.accuracy, .5);
  assert.deepEqual(result.combined.toolGain95, [0, 0]);
  const improved = score(bank, log.map((row) => {
    const { arm, tool, id, flip } = row.meta;
    if (arm !== 'tools' || !tool.startsWith('vectors.')) return row;
    return { ...row, letter: 'AB'[Number(!bank.companions.get(id).yes) ^ flip] };
  }));
  assert.equal(improved.review.toolGain, 0);
  assert.equal(improved.vectors.toolGain, 50);
  assert.deepEqual(improved.vectors.toolGain95, [50, 50]);
  assert.equal(improved.combined.tools.correct, 320);
  assert.equal(improved.combined.tools.trials, 560);
});

test('only an exact prefix can resume; altered or incomplete decisions cannot score', () => {
  const prefix = log.slice(0, 2);
  validate(prefix, plan, runtime, true);
  assert.throws(() => score(bank, prefix));
  assert.throws(() => validate([prefix[0], prefix[0]], plan, runtime, true));
  assert.throws(() => validate(prefix, plan, { ...runtime, device: 'CUDA0' }, true));
  assert.throws(() => validate([{ ...log[0], meta: { ...log[0].meta, promptHash: 'old' } }], plan, runtime, true));
});

test('Ergo extra tools, invalid answers and normal replies are distinguishable', () => {
  assert.deepEqual(parseErgo('B\n', '[tool] Write File'), { letter: '?', extraTool: true });
  assert.deepEqual(parseErgo('Either A or B', ''), { letter: '?', extraTool: false });
  assert.deepEqual(parseErgo('**A**\n', ''), { letter: 'A', extraTool: false });
  const remote = schedule(bank, 'ergo').map(({ meta }) => ({
    meta, runtime: { model: 'amazon-ergo' }, letter: 'B', extraTool: false, ms: 1,
  }));
  remote[0].extraTool = true;
  assert.throws(() => score(bank, remote));
  remote[0].letter = '?';
  assert.equal(score(bank, remote).combined[remote[0].meta.arm].invalid, 1);
});
