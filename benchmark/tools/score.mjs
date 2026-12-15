#!/usr/bin/env node
import fs from 'node:fs';
import { digest, isMain } from '../../scripts/lib/util.mjs';
import { interval } from '../compare.mjs';
import { arms, prepare, readLog, schedule, validate } from './protocol.mjs';

const load = (name) => JSON.parse(fs.readFileSync(new URL(name, import.meta.url), 'utf8'));
const reviewKey = load('../ab/key.json');
const toolKey = load('key.json');

function answer(bank, { id, track }) {
  if (track === 'review') return reviewKey[id[0]][Number(id.slice(1)) - 1];
  const { tool, index } = bank.companions.get(id);
  return 'YN'.indexOf(toolKey[tool][index]);
}

export function audit(bank) {
  const failures = [];
  const counts = {};
  for (const [id, entry] of bank.companions) {
    const { tool, index, yes } = entry;
    const expected = answer(bank, { id, track: 'companion' });
    if (![0, 1].includes(expected) || ![0, 1].includes(answer(bank, { id, track: 'review' }))) throw Error(`Invalid key for ${id}`);
    counts[tool] ??= { correct: 0, trials: 0 };
    counts[tool].trials++;
    if (yes === (expected === 0)) counts[tool].correct++;
    else failures.push({ id, tool, index, question: entry.question, observation: entry.observation });
  }
  if (Object.keys(toolKey).length !== Object.keys(counts).length || Object.entries(toolKey).some(([tool, key]) =>
    counts[tool]?.trials !== key.length || !/^[YN]+$/.test(key) || key.split('Y').length - 1 !== key.length / 2)) throw Error('Unbalanced tool bank.');
  return { version: bank.version, correct: bank.companions.size - failures.length, trials: bank.companions.size, counts, failures };
}

function compare(rows, paired = false) {
  const result = {};
  for (const arm of arms) {
    const group = rows.filter((r) => r.arm === arm);
    const correct = group.reduce((sum, r) => sum + r.correct, 0);
    result[arm] = { correct, trials: group.length, accuracy: correct / group.length, invalid: group.filter((r) => r.invalid).length };
  }
  result.skillGain = 100 * (result.skill.accuracy - result.unaided.accuracy);
  result.toolGain = 100 * (result.tools.accuracy - result.skill.accuracy);
  result.totalGain = 100 * (result.tools.accuracy - result.unaided.accuracy);
  if (paired) {
    // Preserve both option orders and both questions of a case in the same draw.
    result.toolGain95 = interval(rows.filter((r) => r.arm !== 'unaided')
      .map((r) => ({ ...r, condition: r.arm === 'tools' ? 'with' : 'without' })));
  }
  return result;
}

export function score(bank, log) {
  const model = log[0]?.meta?.model;
  validate(log, schedule(bank, model), log[0].runtime);
  const rows = log.map(({ meta, letter }) => {
    const invalid = letter === '?';
    const correct = Number(!invalid && (Number(letter === 'B') ^ meta.flip) === answer(bank, meta));
    return { ...meta, correct, invalid };
  });
  return {
    model, runtime: log[0].runtime, version: bank.version, keyHash: digest([reviewKey, toolKey]), logHash: digest(log),
    combined: compare(rows, true),
    review: compare(rows.filter((r) => r.track === 'review'), true),
    companion: compare(rows.filter((r) => r.track === 'companion'), true),
    vectors: compare(rows.filter((r) => r.tool.startsWith('vectors.')), true),
    byTool: Object.fromEntries(Object.entries(Object.groupBy(rows, (r) => r.tool)).map(([name, group]) => [name, compare(group)])),
  };
}

function print(result) {
  console.log(`\n${result.model}  |  accuracy (%)  |  change (percentage points)`);
  console.log('Task                 Unaided    Skill    Tools   Skill-base   Tools-skill   Tools-base   Paired 95% (tools-skill)');
  for (const [name, group] of Object.entries({ ...result.byTool, vectors: result.vectors, review: result.review,
    companion: result.companion, combined: result.combined })) {
    const values = arms.map((a) => (100 * group[a].accuracy).toFixed(2).padStart(9));
    const gains = [group.skillGain, group.toolGain, group.totalGain].map((g) => g.toFixed(2).padStart(13));
    console.log(name.padEnd(18) + values.join('') + gains.join('') + '   ' +
      (group.toolGain95?.map((n) => n.toFixed(2)).join(' to ') ?? ''));
  }
  console.log('Invalid responses:', arms.map((a) => `${a}=${result.combined[a].invalid}`).join(', '));
}

if (isMain(import.meta.url)) {
  try {
    const args = process.argv.slice(2);
    const json = args.includes('--json');
    const files = args.filter((arg) => arg !== '--json');
    if (!files.length || files.some((f) => f.startsWith('--')) && !(files.length === 1 && files[0] === '--check')) {
      throw Error('Usage: node benchmark/tools/score.mjs --check | <model.jsonl> [...] [--json]');
    }
    const bank = await prepare();
    const tools = audit(bank);
    const results = files[0] === '--check' ? [] : files.map((file) => score(bank, readLog(file)));
    if (json) console.log(JSON.stringify({ tools, results }, null, 2));
    else {
      console.log(`Offline tools only (no model): ${tools.correct}/${tools.trials}`);
      for (const [tool, g] of Object.entries(tools.counts)) console.log(`  ${tool}: ${g.correct}/${g.trials}`);
      for (const failure of tools.failures) console.error(failure);
      results.forEach(print);
    }
    if (tools.failures.length) process.exitCode = 1;
  } catch (err) { console.error(err.message); process.exitCode = 2; }
}
