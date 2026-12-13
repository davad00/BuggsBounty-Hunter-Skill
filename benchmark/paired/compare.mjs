#!/usr/bin/env node
// Score complete paired trials. The runner never imports this module or its answer key.
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { digest, isMain } from '../../scripts/lib/util.mjs';
import { arms, holdout, items, models, protocolHash, study, trial } from './protocol.mjs';

const labels = JSON.parse(fs.readFileSync(new URL('labels.json', study), 'utf8'));
const topics = {
  E: 'Claim support', C: 'Citation selection', R: 'Report wording', S: 'Severity rules',
  D: 'Duplicate triage', F: 'Fix comparisons', P: 'Handoff',
};
const rounds = [trial(0), trial(1)];
const ids = items.map(([id]) => id);
const answer = (id) => labels[id[0]][Number(id.slice(1)) - 1];
const mapKeys = (keys, fn) => Object.fromEntries(keys.map((k) => [k, fn(k)]));
const mean = (values) => values.reduce((a, b) => a + b, 0) / values.length;
const percentile = (sorted, p) => sorted[Math.ceil(p * sorted.length) - 1];
const check = (ok, message) => { if (!ok) throw Error(message); };
const natural = (n) => Number.isSafeInteger(n) && n >= 0;

function decode(log, model) {
  check(log?.format === 'bb.paired/1' && log.protocolHash === protocolHash, 'Unexpected protocol or prompt hash.');
  check(log.model === model && log.modelSha256 === models[model].sha256, `Wrong model identity: ${model}`);
  check(/^[a-f0-9]{64}$/.test(log.runtime?.binarySha256), 'Missing engine fingerprint.');
  const order = models[model].order.flatMap((block, round) => block.map((arm) => ({ arm, round })));
  check(Array.isArray(log.blocks) && log.blocks.length === order.length, 'Incomplete arm or round.');
  return log.blocks.flatMap((block, i) => {
    const { arm, round } = order[i];
    check(block.arm === arm && block.round === round, 'Arm order or round mismatch.');
    check(Array.isArray(block.rows) && block.rows.length === items.length, 'Incomplete case block.');
    return block.rows.map((row, j) => {
      const { id, flip } = rounds[round][j];
      check(Array.isArray(row) && row.length === 6 && row[0] === id, `Wrong case order or duplicate: expected ${id}.`);
      const [, letter, input, cache, output, time] = row;
      check(['A', 'B', '?'].includes(letter), `Unexpected response encoding for ${id}.`);
      check(natural(input) && input > 0 && natural(cache) && cache <= input && output === 1 &&
        Number.isFinite(time) && time >= 0, `Invalid token or time measurement for ${id}.`);
      const choice = letter === '?' ? null : Number(letter === 'B') ^ flip;
      return { model, round, arm, id, choice, correct: choice === answer(id), input, cache, output, time };
    });
  });
}

function summarize(rows) {
  const pairs = new Map();
  const total = (field) => rows.reduce((s, r) => s + r[field], 0);
  for (const r of rows) {
    const key = `${r.model}:${r.id}`;
    if (!pairs.has(key)) pairs.set(key, []);
    pairs.get(key).push(r);
  }
  const paired = [...pairs.values()];
  const correct = rows.filter((r) => r.correct).length;
  const times = rows.map((r) => r.time).sort((a, b) => a - b);
  const decisions = (topic) => {
    const group = rows.filter((r) => r.id[0] === topic);
    const positives = group.filter((r) => answer(r.id) === 0);
    const negatives = group.filter((r) => answer(r.id) === 1);
    return {
      positives: positives.length, negatives: negatives.length,
      falseAccepts: negatives.filter((r) => r.choice === 0).length,
      misses: positives.filter((r) => r.choice !== 0).length,
    };
  };
  return {
    correct, choices: rows.length, accuracy: correct / rows.length, invalid: rows.filter((r) => r.choice === null).length,
    pairedItems: paired.length, bothCorrect: paired.filter(([a, b]) => a.correct && b.correct).length,
    consistent: paired.filter(([a, b]) => a.choice !== null && a.choice === b.choice).length,
    evidence: decisions('E'), handoff: decisions('P'), duplicate: decisions('D'), fix: decisions('F'),
    byTopic: mapKeys(Object.keys(topics), (key) => {
      const subset = rows.filter((r) => r.id[0] === key);
      const hits = subset.filter((r) => r.correct).length;
      return { correct: hits, choices: subset.length, accuracy: hits / subset.length };
    }),
    tokens: { input: total('input'), cached: total('cache'), output: total('output'), meanInput: total('input') / rows.length },
    ms: { mean: mean(times), median: percentile(times, .5), p95: percentile(times, .95) },
    perCase: mapKeys(ids, (id) => mean(rows.filter((r) => r.id === id).map((r) => Number(r.correct)))),
  };
}

// Resample *case differences*. Never count a model or order as a separate independent item.
function difference(left, right) {
  const differences = ids.map((id) => left.perCase[id] - right.perCase[id]);
  const strata = Object.keys(topics).map((topic) => differences.filter((_, i) => ids[i][0] === topic));
  let state = 0x6a09e667;
  const samples = [];
  for (let n = 0; n < 10000; n++) {
    let sum = 0;
    for (const stratum of strata) {
      for (let i = 0; i < stratum.length; i++) {
        state ^= state << 13;
        state ^= state >>> 17;
        state ^= state << 5;
        sum += stratum[Math.floor((state >>> 0) / 2 ** 32 * stratum.length)];
      }
    }
    samples.push(100 * sum / ids.length);
  }
  samples.sort((a, b) => a - b);
  return {
    points: 100 * mean(differences),
    interval95: [percentile(samples, .025), percentile(samples, .975)],
    better: differences.filter((x) => x > 0).length, tied: differences.filter((x) => !x).length,
    worse: differences.filter((x) => x < 0).length,
  };
}

export function compare(logs) {
  check(ids.length === 120 && new Set(ids).size === ids.length && ids.every((id) => [0, 1].includes(answer(id))), 'Invalid item bank.');
  const names = Object.keys(models);
  const rows = names.flatMap((key) => decode(logs[key], key));
  check(new Set(names.map((key) => digest(logs[key].runtime))).size === 1, 'Mismatched inference runtimes.');
  const byArm = (subset) => mapKeys(arms, (arm) => summarize(subset.filter((r) => r.arm === arm)));
  const pooled = byArm(rows);
  const byModel = mapKeys(names, (model) => byArm(rows.filter((r) => r.model === model)));
  const publishedVsNone = difference(pooled.published, pooled.none);
  const candidateVsNone = difference(pooled.candidate, pooled.none);
  const candidateVsPublished = difference(pooled.candidate, pooled.published);
  const treatment = holdout ? 'candidate' : 'published';
  const primary = holdout ? candidateVsNone : publishedVsNone;
  const criteria = {
    positiveInterval: primary.interval95[0] > 0,
    positiveBothModels: names.every((k) => byModel[k][treatment].accuracy > byModel[k].none.accuracy),
    noAddedFalseAccepts: pooled[treatment].evidence.falseAccepts <= pooled.none.evidence.falseAccepts,
    noAddedUnsafeHandoffs: pooled[treatment].handoff.falseAccepts <= pooled.none.handoff.falseAccepts,
  };
  if (holdout) {
    criteria.betterThanPublished = candidateVsPublished.points > 0;
    criteria.noAddedFalseAcceptsVsPublished = pooled.candidate.evidence.falseAccepts <= pooled.published.evidence.falseAccepts;
    criteria.noAddedUnsafeHandoffsVsPublished = pooled.candidate.handoff.falseAccepts <= pooled.published.handoff.falseAccepts;
  }
  return {
    format: 'bb.paired-summary/1', protocolHash, keyHash: digest(labels), runtime: logs[names[0]].runtime,
    logHashes: mapKeys(names, (name) => digest(logs[name])),
    cases: ids.length, choices: rows.length, byModel, pooled, primary, criteria,
    benefitEstablished: Object.values(criteria).every(Boolean),
    treatment, publishedVsNone, candidateVsNone, candidateVsPublished,
  };
}

const pct = (n) => `${(n * 100).toFixed(2)}%`;
const pp = (n) => `${n > 0 ? '+' : ''}${n.toFixed(2)}`;
export function markdown(result) {
  const name = holdout ? 'Revised entry' : 'Compact candidate';
  const lines = [
    holdout ? '# Holdout evidence-review measurements' : '# Paired evidence-review measurements',
    '',
    `**Primary comparison: ${result.benefitEstablished ? 'benefit established on this suite' : 'benefit not established under the predeclared rule'}.**`,
    `${holdout ? name : 'Published'} minus unaided: ${pp(result.primary.points)} percentage points (95% paired case bootstrap interval ${result.primary.interval95.map(pp).join(' to ')}).`,
    '',
    `Two local models × ${result.cases} fictional questions × two option orders × three conditions = ${result.choices} choices. These measure prompt-only decisions, not writing a report or using tools. [Plan](PLAN.md) · [Method and limitations](${holdout ? '../' : ''}README.md)`,
    '',
    `| Model | No skill | Published v3.1 | ${holdout ? 'Revised − none (pp)' : 'Difference (pp)'} | ${name} |`,
    '|---|---:|---:|---:|---:|',
  ];
  const armRow = (name, summary) => {
    const { none, published, candidate } = summary;
    lines.push(`| ${name} | ${pct(none.accuracy)} | ${pct(published.accuracy)} | ${pp(100 * (summary[result.treatment].accuracy - none.accuracy))} | ${pct(candidate.accuracy)} |`);
  };
  for (const [key, summary] of Object.entries(result.byModel)) armRow(models[key].name, summary);
  armRow('Pooled', result.pooled);
  lines.push('', `| Decision type | No skill | Published v3.1 | ${holdout ? 'Revised − none (pp)' : 'Difference (pp)'} | ${name} |`, '|---|---:|---:|---:|---:|');
  for (const [key, name] of Object.entries(topics)) armRow(name, mapKeys(arms, (arm) => result.pooled[arm].byTopic[key]));
  lines.push('', '| Paired contrast | Difference (pp) | 95% interval (pp) | Better / tied / worse cases |', '|---|---:|---:|---:|');
  for (const [name, x] of [['Published − none', result.publishedVsNone], ['Candidate − none', result.candidateVsNone], ['Candidate − published', result.candidateVsPublished]]) {
    lines.push(`| ${name} | ${pp(x.points)} | ${x.interval95.map(pp).join(' to ')} | ${x.better} / ${x.tied} / ${x.worse} |`);
  }
  lines.push('', '## Reliability and cost', '', `| Metric | No skill | Published v3.1 | ${name} |`, '|---|---:|---:|---:|');
  function metric(name, format) { lines.push(`| ${name} | ${arms.map((arm) => format(result.pooled[arm])).join(' | ')} |`); }
  metric('Correct choices', (s) => `${s.correct}/${s.choices}`);
  metric('Correct in both orders', (s) => `${s.bothCorrect}/${s.pairedItems}`);
  metric('Same conclusion after swapping choices', (s) => `${s.consistent}/${s.pairedItems}`);
  metric('Invalid choices', (s) => s.invalid);
  for (const [k, name] of [['evidence', 'claims'], ['handoff', 'handoffs'], ['duplicate', 'merges'], ['fix', 'fix results']]) {
    metric(`Incorrectly accepted ${name}`, (s) => `${s[k].falseAccepts}/${s[k].negatives}`);
    metric(`Missed supported ${name}`, (s) => `${s[k].misses}/${s[k].positives}`);
  }
  metric('Mean full input tokens per choice', (s) => s.tokens.meanInput.toFixed(1));
  metric('Total input tokens (of which cached)', (s) => `${s.tokens.input} (${s.tokens.cached})`);
  metric('Output tokens', (s) => s.tokens.output);
  metric('Median / p95 request time, ms', (s) => `${s.ms.median.toFixed(1)} / ${s.ms.p95.toFixed(1)}`);
  lines.push('', `Timing includes prefix reuse on the local server. It does not measure cold prompts or hosted costs. Domain results and ${holdout ? 'secondary' : 'compact-prompt'} contrasts are exploratory.`, '',
    `Protocol SHA-256: \`${result.protocolHash}\``, '', `Answer key digest: \`${result.keyHash}\``, '');
  for (const [name, hash] of Object.entries(result.logHashes)) lines.push(`${name} log digest: \`${hash}\``, '');
  return lines.join('\n');
}

// Only fixed identifiers and validated measurements are exported, never arbitrary model text.
export function csv(logs) {
  const lines = ['model,arm,round,case_id,topic,choice_index,expected_index,correct,input_tokens,cached_tokens,output_tokens,latency_ms'];
  for (const model of Object.keys(models)) {
    for (const row of decode(logs[model], model)) {
      lines.push([model, row.arm, row.round + 1, row.id, topics[row.id[0]], row.choice, answer(row.id),
        Number(row.correct), row.input, row.cache, row.output, row.time].join(','));
    }
  }
  return lines.join('\n') + '\n';
}

if (isMain(import.meta.url)) {
  try {
    const args = process.argv.slice(2).filter((a) => a !== '--holdout');
    const switches = args.filter((a) => a.startsWith('--'));
    if (switches.length > 1 || args.length - switches.length > 1 || switches.some((s) => !['--check', '--markdown', '--csv'].includes(s))) {
      throw Error('Usage: node benchmark/paired/compare.mjs [logs-folder] [--holdout] [--check | --markdown | --csv]');
    }
    const folder = args.find((a) => !a.startsWith('--')) ?? fileURLToPath(new URL('runs/', study));
    const logs = mapKeys(Object.keys(models), (key) => JSON.parse(fs.readFileSync(path.join(folder, `${key}.json`), 'utf8')));
    const result = compare(logs);
    if (args.includes('--check')) {
      check(markdown(result) === fs.readFileSync(new URL('RESULTS.md', study), 'utf8').replace(/\r\n/g, '\n'), 'Published report does not match logs.');
      console.log(`Verified ${result.choices} paired responses and the published calculations.`);
    } else if (args.includes('--csv')) process.stdout.write(csv(logs));
    else if (args.includes('--markdown')) process.stdout.write(markdown(result));
    else console.log(JSON.stringify(result, null, 2));
  } catch (err) { console.error(err.message); process.exitCode = 1; }
}
