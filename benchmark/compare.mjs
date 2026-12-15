#!/usr/bin/env node
// Score the matched local inference logs. No network or model installation needed.
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { digest, isMain } from '../scripts/lib/util.mjs';
import { advisoryFor, cases, conditions, order, promptHash, protocolHash, trial, weights } from './ab/protocol.mjs';

const base = fileURLToPath(new URL('./ab/', import.meta.url));
const key = JSON.parse(fs.readFileSync(path.join(base, 'key.json'), 'utf8'));
const categories = {
  E: 'Claim support', R: 'Report wording', C: 'Citation matching', S: 'CVSS calculation',
  D: 'Duplicate references', F: 'Fix comparisons', T: 'Review chronology',
};
const ids = cases.map((c) => c.id);
const models = Object.keys(weights);
const rounds = [trial(0), trial(1)];
const answer = (id) => key[id[0]]?.[Number(id.slice(1)) - 1];
const map = (keys, get) => Object.fromEntries(keys.map((k) => [k, get(k)]));
const requireData = (ok, message) => { if (!ok) throw Error(message); };
const median = (numbers) => {
  const sorted = numbers.toSorted((a, b) => a - b);
  return (sorted[Math.floor((sorted.length - 1) / 2)] + sorted[Math.floor(sorted.length / 2)]) / 2;
};

export function decode(logs) {
  requireData(new Set(ids).size === 140 && ids.length === 140 && ids.every((id) => [0, 1].includes(answer(id))), 'Invalid question bank or key.');
  requireData(Object.keys(logs).length === models.length + 1, 'Supply both model logs and the text inspection log.');
  const prompts = promptHash(advisoryFor(logs.text));
  const rows = [];
  for (const model of models) {
    const log = logs[model];
    requireData(log?.format === 'bb.ab/2' && log.protocolHash === protocolHash && log.prompts === prompts, `Wrong benchmark inputs for ${model}.`);
    requireData(log.model === model && log.modelSha256 === weights[model].sha256, 'Model fingerprint mismatch.');
    requireData(/^[0-9a-f]{64}$/.test(log.runtime?.binarySha256) && digest(log.runtime) === digest(logs[models[0]].runtime), 'Runtime mismatch.');
    const schedule = [0, 1].flatMap((round) => order(model, round).map((condition) => ({ round, condition })));
    requireData(log.blocks?.length === schedule.length, 'Missing or extra condition.');
    for (const [i, { round, condition }] of schedule.entries()) {
      const block = log.blocks[i];
      requireData(block?.round === round && block.condition === condition && block.rows?.length === ids.length, 'Incomplete or misplaced block.');
      for (const [j, { id, flip, record }] of rounds[round].entries()) {
        const data = block.rows[j];
        requireData(Array.isArray(data) && data.length === 6 && data[0] === id, `Expected ${id} once in the scheduled order.`);
        const [, letter, input, cached, output, ms] = data;
        requireData(['A', 'B', '?'].includes(letter) && Number.isSafeInteger(input) && input > 0 &&
          Number.isSafeInteger(cached) && cached >= 0 && cached <= input && output === 1 &&
          Number.isFinite(ms) && ms >= 0, `Invalid response or measurement for ${id}.`);
        const chosen = letter === '?' ? null : Number(letter === 'B') ^ flip;
        rows.push({ model, condition, round: round + 1, id, structured: Boolean(record), chosen,
          expected: answer(id), correct: Number(chosen === answer(id)), input, cached, output, ms });
      }
    }
  }
  return rows;
}

function totals(rows) {
  const sum = (field) => rows.reduce((s, r) => s + r[field], 0);
  return {
    correct: sum('correct'), trials: rows.length, accuracy: sum('correct') / rows.length,
    invalid: rows.filter((r) => r.chosen === null).length,
    meanInput: sum('input') / rows.length, cached: sum('cached'), output: sum('output'),
    medianMs: median(rows.map((r) => r.ms)),
  };
}

function match(rows) {
  const groups = map(conditions, (arm) => totals(rows.filter((r) => r.condition === arm)));
  return { ...groups, difference: 100 * (groups.with.accuracy - groups.without.accuracy) };
}

// Resample questions, preserving the number in each topic and pairing all models and both orders.
export function interval(rows, comparisons = 1) {
  const subset = [...new Set(rows.map((r) => r.id))];
  const scores = map(subset, () => 0);
  for (const row of rows) scores[row.id] += (row.condition === 'with' ? 1 : -1) * row.correct;
  const strata = Object.keys(categories).map((k) => subset.filter((id) => id[0] === k).map((id) => scores[id])).filter((s) => s.length);
  let state = 0x8ac25177;
  const samples = [];
  for (let i = 0; i < 10000; i++) {
    let sum = 0;
    for (const group of strata) {
      for (let j = 0; j < group.length; j++) {
        state ^= state << 13;
        state ^= state >>> 17;
        state ^= state << 5;
        sum += group[Math.floor((state >>> 0) / 2 ** 32 * group.length)];
      }
    }
    samples.push(100 * sum / (rows.length / 2));
  }
  samples.sort((a, b) => a - b);
  const tail = .025 / comparisons;
  return [samples[Math.ceil(tail * samples.length) - 1], samples[Math.ceil((1 - tail) * samples.length) - 1]];
}

export function compare(logs) {
  const rows = decode(logs);
  const interval95 = interval(rows);
  const byModel = map(models, (name) => match(rows.filter((r) => r.model === name)));
  const topics = map(Object.keys(categories), (topic) => {
    const group = rows.filter((r) => r.id[0] === topic);
    return {
      ...match(group), simultaneousInterval: interval(group, Object.keys(categories).length),
      byModel: map(models, (name) => match(group.filter((r) => r.model === name))),
    };
  });
  const improved = (group) => Object.values(group).every((r) => r.difference > 0);
  return {
    ...match(rows), interval95, questions: ids.length, models: byModel, topics,
    acrossBoard: improved(topics) && improved(byModel) && interval95[0] > 0,
    positiveAllAdjustedIntervals: Object.values(topics).every((r) => r.simultaneousInterval[0] > 0),
    positiveAllModelTopics: Object.values(topics).every((r) => improved(r.byModel)),
    structured: match(rows.filter((r) => r.structured)),
    language: match(rows.filter((r) => !r.structured)),
    textBatchMs: logs.text.ms,
    protocolHash, keyHash: digest(key), logs: map([...models, 'text'], (name) => digest(logs[name])),
  };
}

const pct = (n) => `${(100 * n).toFixed(2)}%`;
const pp = (n) => (n > 0 ? '+' : '') + n.toFixed(2);
export function summary(result) {
  const wins = Object.values(result.topics).filter((r) => r.difference > 0).length;
  return `Without skill: ${pct(result.without.accuracy)}\nWith skill:    ${pct(result.with.accuracy)}\nChange: ${pp(result.difference)} percentage points (95% paired interval ${result.interval95.map(pp).join(' to ')})\nImproved areas: ${wins}/${Object.keys(result.topics).length}`;
}

function markdown(r) {
  const line = (name, x) => `| ${name} | ${pct(x.without.accuracy)} | ${pct(x.with.accuracy)} | ${pp(x.difference)} |`;
  const metric = (name, format) => `| ${name} | ${format(r.without)} | ${format(r.with)} |`;
  return [
    '# Without skill vs. with skill', '',
    summary(r).split('\n').map((s) => `**${s.trim().replace(/: +/, ': ')}**`).join('\n\n'), '',
    '140 fictional questions, two local models, both option orders. The skill condition includes the actual inspector for 100 structured records and the optional local text advisor on 40 prose questions. [Method](README.md) · [Pre-run plan](PLAN.md)', '',
    '| Accuracy | Without skill | With skill | Change (points) |', '|---|---:|---:|---:|',
    line('All questions', r), line('Structured records (100)', r.structured), line('Claims and wording (40)', r.language),
    ...models.map((m) => line(weights[m].name, r.models[m])), '',
    '| Task | Without skill | With skill | Change (points) | Adjusted interval |', '|---|---:|---:|---:|---:|',
    ...Object.keys(categories).map((k) => `${line(categories[k], r.topics[k])} ${r.topics[k].simultaneousInterval.map(pp).join(' to ')} |`), '',
    `Predeclared across-the-board test: **${r.acrossBoard ? 'met' : 'not met'}**. All seven adjusted lower bounds above zero: **${r.positiveAllAdjustedIntervals ? 'yes' : 'no'}**. Higher observed accuracy on every individual model–task pair: **${r.positiveAllModelTopics ? 'yes' : 'no'}**.`, '',
    '| Change by task (points) | Qwen | SmolLM2 |', '|---|---:|---:|',
    ...Object.keys(categories).map((k) => `| ${categories[k]} | ${models.map((m) => pp(r.topics[k].byModel[m].difference)).join(' | ')} |`), '',
    '| Accounting | Without skill | With skill |', '|---|---:|---:|',
    metric('Correct choices', (x) => `${x.correct}/${x.trials}`), metric('Invalid choices', (x) => x.invalid),
    metric('Mean input tokens', (x) => x.meanInput.toFixed(1)), metric('Cached input tokens (total)', (x) => x.cached),
    metric('Output tokens (total)', (x) => x.output), metric('Median local request, ms', (x) => x.medianMs.toFixed(1)), '',
    `Local text batch: ${r.textBatchMs} ms once, outside the individual request timings.`, '',
    'Intervals resample whole questions with the same two models; topic intervals adjust for seven comparisons. Timing includes in-process diagnostics and uses prefix caching. This is not a global ranking or a test of autonomous tool selection.', '',
    `Protocol digest: \`${r.protocolHash}\``, '', `Key digest: \`${r.keyHash}\``, '',
    ...Object.keys(r.logs).flatMap((name) => [`${name} log digest: \`${r.logs[name]}\``, '']),
  ].join('\n');
}

if (isMain(import.meta.url)) {
  try {
    const args = process.argv.slice(2);
    const flags = args.filter((v) => v.startsWith('--'));
    if (flags.length > 1 || args.length - flags.length > 1 || flags.some((f) => !['--json', '--markdown', '--check', '--csv'].includes(f))) {
      throw Error('Usage: node benchmark/compare.mjs [logs-folder] [--json | --markdown | --check | --csv]');
    }
    const folder = args.find((v) => !v.startsWith('--')) ?? path.join(base, 'runs');
    const logs = map([...models, 'text'], (m) => JSON.parse(fs.readFileSync(path.join(folder, `${m}.json`), 'utf8')));
    const result = compare(logs);
    if (flags[0] === '--check') {
      requireData(markdown(result) === fs.readFileSync(path.join(base, 'RESULTS.md'), 'utf8').replace(/\r\n/g, '\n'), 'Saved comparison does not match the logs.');
      console.log(summary(result));
    } else if (flags[0] === '--csv') {
      const rows = decode(logs);
      console.log(Object.keys(rows[0]).join(','));
      for (const row of rows) console.log(Object.values(row).join(','));
    } else if (flags[0] === '--markdown') process.stdout.write(markdown(result));
    else if (flags[0] === '--json') console.log(JSON.stringify(result, null, 2));
    else console.log(summary(result));
  } catch (err) { console.error(err.message); process.exitCode = 1; }
}
