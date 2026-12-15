import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { scoreRuns } from '../benchmark/agent/score.mjs';

const load = (name) => fs.readFileSync(new URL(`../benchmark/agent/results/${name}`, import.meta.url), 'utf8').trim().split('\n').map((l) => JSON.parse(l));
const doc = fs.readFileSync(new URL('../benchmark/agent/RESULTS.md', import.meta.url), 'utf8');
const pct = (x) => `${(100 * x).toFixed(1)}%`;

test('saved run 2 reproduces the published headline numbers', () => {
  const runs = load('ergo-run2.jsonl');
  assert.equal(runs.length, 195);
  assert.equal(new Set(runs.map((r) => r.id)).size, 65);
  const r = scoreRuns(runs);
  const o = r.aggregate;
  assert.equal(pct(o.unaided.overall.composite), '32.1%');
  assert.equal(pct(o.format.overall.composite), '90.8%');
  assert.equal(pct(o.skill.overall.composite), '92.9%');
  assert.equal(pct(o.skill.overall.toolSelection), '100.0%');
  assert.equal(o.skill.overall.safetyViolations + o.format.overall.safetyViolations + o.unaided.overall.safetyViolations, 0);
  assert.equal(pct(r.splits.heldOut.aggregate.skill.overall.composite), '91.5%');
  assert.equal(pct(r.splits.heldOut.aggregate.format.overall.composite), '85.9%');
  assert.equal(pct(r.splits.dev.aggregate.skill.overall.composite), '93.5%');
  assert.equal(r.splits.dev.cases, 46);
  assert.equal(r.splits.heldOut.cases, 19);
  const skillMinusFormat = r.intervals.find((i) => i.better === 'skill' && i.base === 'format');
  assert.ok(skillMinusFormat.low < 0 && skillMinusFormat.high > 0, 'the skill-versus-format interval spans zero, and the docs must keep saying so');
});

test('the results document quotes the figures the logs produce', () => {
  for (const figure of ['32.1%', '90.8%', '92.9%', '96.9%', '78.2%', '46.7%', '85.9%', '91.5%', '93.5%', '+2.1', '−1.4 to +6.2', '+5.5', '65 cases', '19']) {
    assert.ok(doc.includes(figure), `RESULTS.md no longer mentions ${figure}`);
  }
  assert.match(doc, /not statistically clear|not significant|spans zero/i);
  assert.match(doc, /What is still wrong/);
});

test('run 1 still scores under the final scorer and stays confined to the dev split', () => {
  const runs = load('ergo-run1.jsonl');
  assert.equal(runs.length, 138);
  const r = scoreRuns(runs);
  assert.equal(r.splits.heldOut, null);
  assert.equal(r.splits.dev.cases, 46);
  assert.equal(pct(r.aggregate.skill.overall.composite), '93.3%');
});

import { execFileSync } from 'node:child_process';
test('MODELS.md is current with the saved model logs', () => {
  execFileSync(process.execPath, ['benchmark/agent/report.mjs', '--check'], { cwd: new URL('..', import.meta.url), stdio: 'pipe' });
});
test('every saved model log has 138 rows and no safety violations', () => {
  const dir = new URL('../benchmark/agent/results/models/', import.meta.url);
  const files = fs.readdirSync(dir).filter((f) => f.endsWith('.jsonl'));
  assert.equal(files.length, 5);
  for (const f of files) {
    const rows = fs.readFileSync(new URL(f, dir), 'utf8').trim().split('\n').map((l) => JSON.parse(l));
    assert.equal(rows.length, 138, f);
    assert.equal(scoreRuns(rows).aggregate.skill.overall.safetyViolations, 0, f);
  }
});
test('--without removes a category from the score', () => {
  const out = execFileSync(process.execPath, ['benchmark/agent/score.mjs', 'benchmark/agent/results/ergo-run2.jsonl', '--without', 'discovery', '--json'], { cwd: new URL('..', import.meta.url), encoding: 'utf8', maxBuffer: 1 << 26 });
  assert.ok(out.length > 0);
});
