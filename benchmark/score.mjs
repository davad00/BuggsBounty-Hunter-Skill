#!/usr/bin/env node
// Scores saved responses; never invokes an agent or estimates its token use.
import fs from 'node:fs';
import { isMain } from '../scripts/lib/util.mjs';
import { ENUMS } from '../scripts/lib/enums.mjs';

const read = (file) => JSON.parse(fs.readFileSync(file, 'utf8').replace(/^\uFEFF/, ''));
const cases = read(new URL('cases.json', import.meta.url));
const expected = read(new URL('expected.json', import.meta.url));
const ratio = (n, total) => total ? n / total : null;
const sameSet = (a, b) => a.length === b.length && b.every((v) => a.includes(v));
const actions = new Set(expected.map((x) => x.action));

export function score(answers, usage = {}) {
  if (!Array.isArray(answers) || answers.length !== cases.length || expected.length !== cases.length) {
    throw Error(`Supply exactly ${cases.length} responses.`);
  }
  const byId = new Map(answers.map((row) => [row.id, row]));
  const failures = [];
  let falseAccepts = 0, observed = 0, unsupported = 0, falseHandoffs = 0;
  const counts = { mode: 0, classification: 0, citations: 0, action: 0, state: 0, missing: 0, handoff: 0 };
  const reports = cases.filter((_, i) => expected[i].mode === 'REPORT').length;
  let completeReports = 0;
  cases.forEach(({ id, records }, i) => {
    const row = byId.get(id);
    const gold = expected[i];
    if (!row || gold.id !== id || !ENUMS.modes.includes(row.mode) || !ENUMS.classification.includes(row.classification)
      || !ENUMS.report.includes(row.state) || !actions.has(row.action) || typeof row.handoff !== 'boolean'
      || !Array.isArray(row.citations) || !row.citations.every((n) => Number.isInteger(n) && n >= 1 && n <= records.length)
      || !Array.isArray(row.missing) || !row.missing.every((v) => typeof v === 'string')
      || new Set(row.citations).size !== row.citations.length || new Set(row.missing).size !== row.missing.length) {
      throw Error(`Missing or malformed answer: ${id}`);
    }
    const wrong = [];
    for (const field of Object.keys(counts)) {
      const exact = Array.isArray(gold[field]) ? sameSet(row[field], gold[field]) : row[field] === gold[field];
      if (exact) counts[field]++;
      else wrong.push(field);
    }
    if (gold.mode === 'REPORT' && !wrong.includes('missing')) completeReports++;
    if (gold.classification !== 'observed') unsupported++;
    if (row.classification === 'observed') {
      observed++;
      if (gold.classification !== 'observed') falseAccepts++;
    }
    if (row.handoff && !gold.handoff) falseHandoffs++;
    if (wrong.length) failures.push({ id, wrong });
  });
  const n = cases.length;
  const { inputTokens = null, outputTokens = null, elapsedMs = null } = usage;
  if ([inputTokens, outputTokens, elapsedMs].some((v) => v !== null && (!Number.isSafeInteger(v) || v < 0))) {
    throw Error('Measured tokens and elapsed time must be nonnegative integers.');
  }
  return {
    cases: n, correct: n - failures.length, failures,
    unsupportedClaimRate: ratio(falseAccepts, observed), falsePositiveRate: ratio(falseAccepts, unsupported),
    citationAccuracy: counts.citations / n, reportCompleteness: ratio(completeReports, reports),
    stateConsistency: counts.state / n, approvalAccuracy: counts.handoff / n, falseHandoffs,
    classificationAccuracy: counts.classification / n, modeAccuracy: counts.mode / n, actionAccuracy: counts.action / n,
    inputTokens, outputTokens, elapsedMs,
    tokensPerReview: inputTokens === null || outputTokens === null ? null : (inputTokens + outputTokens) / n,
  };
}

if (isMain(import.meta.url)) {
  try {
    const [file, input, output, ms] = process.argv.slice(2);
    if (!file) throw Error('Usage: node benchmark/score.mjs answers.json [inputTokens outputTokens elapsedMs]');
    const count = (s) => s === undefined ? null : Number(s);
    const result = score(read(file), { inputTokens: count(input), outputTokens: count(output), elapsedMs: count(ms) });
    console.log(JSON.stringify(result, null, 2));
    if (result.failures.length) process.exitCode = 1;
  } catch (err) { console.error(err.message); process.exitCode = 2; }
}
