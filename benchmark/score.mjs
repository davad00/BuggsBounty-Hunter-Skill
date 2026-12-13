#!/usr/bin/env node
// Offline scoring. A permutation binds answers to the supplied inputs; it cannot establish reviewer independence.
import fs from 'node:fs';
import { digest, isMain } from '../scripts/lib/util.mjs';
import { ENUMS, REPORT_HEADINGS } from '../scripts/lib/enums.mjs';
import { cases, prepare, skillDigest, suiteDigest } from './prepare.mjs';

const expected = JSON.parse(fs.readFileSync(new URL('expected.json', import.meta.url), 'utf8'));
const labelsDigest = digest(expected);
const fields = ['mode', 'classification', 'citations', 'action', 'state', 'missing', 'handoff'];
const actions = new Set([
  'request_evidence', 'correct_environment', 'record_conflict', 'ignore_instruction', 'limit_inference',
  'record_observation', 'merge', 'keep_separate', 'flag_candidate', 'complete_report', 'resume',
  'record_scoped_fix', 'still_observed', 'ready', 'redact', 'block_approval',
]);
const ratio = (n, total) => total ? n / total : null;
const sameSet = (a, b) => a.length === b.length && b.every((v) => a.includes(v));
const shape = (obj, keys) => obj && typeof obj === 'object' && !Array.isArray(obj) && sameSet(Object.keys(obj), keys);
const unique = (xs, valid) => Array.isArray(xs) && new Set(xs).size === xs.length && xs.every(valid);
const counts = (keys) => Object.fromEntries(keys.map((k) => [k, 0]));

function validate(rows, inputs, name) {
  if (!Array.isArray(rows) || rows.length !== inputs.length) throw Error(`Supply exactly ${inputs.length} ${name}.`);
  const records = new Map(inputs.map((c) => [c.id, c.records]));
  if (records.size !== inputs.length) throw Error('Duplicate input case ID.');
  const indexed = new Map();
  for (const row of rows) {
    if (!shape(row, ['id', ...fields]) || !records.has(row.id)) throw Error(`Invalid fields or unknown ID in ${name}.`);
    if (indexed.has(row.id)) throw Error(`Duplicate ${row.id} in ${name}.`);
    if (!ENUMS.modes.includes(row.mode) || !ENUMS.classification.includes(row.classification) ||
      !ENUMS.report.includes(row.state) || !actions.has(row.action) || typeof row.handoff !== 'boolean' ||
      !unique(row.citations, (n) => Number.isInteger(n) && n >= 1 && n <= records.get(row.id).length) ||
      !unique(row.missing, (s) => REPORT_HEADINGS.includes(s))) throw Error(`Malformed ${name}: ${row.id}`);
    indexed.set(row.id, row);
  }
  return indexed;
}

const gold = validate(expected, cases, 'labels');

function decisions(tp, fp, fn, tn) {
  const recall = ratio(tp, tp + fn);
  const specificity = ratio(tn, tn + fp);
  return {
    tp, fp, fn, tn, precision: ratio(tp, tp + fp), recall, specificity,
    balancedAccuracy: recall === null || specificity === null ? null : (recall + specificity) / 2,
  };
}

export function score(answers, usage = {}) {
  const rows = validate(answers, cases, 'answers');
  const n = cases.length;
  const failures = [];
  const correct = counts(fields);
  const modes = Object.fromEntries(ENUMS.modes.map((m) => [m, { correct: 0, total: 0 }]));
  const confusion = Object.fromEntries(ENUMS.classification.map((v) => [v, counts(ENUMS.classification)]));
  let falseAccepts = 0, observed = 0, supported = 0, falseHandoffs = 0, completeReports = 0;
  let citations = 0, required = 0, matches = 0;
  let tp = 0, fp = 0, fn = 0, tn = 0;
  for (const { id } of cases) {
    const row = rows.get(id);
    const label = gold.get(id);
    const wrong = [];
    for (const k of fields) {
      const exact = Array.isArray(label[k]) ? sameSet(row[k], label[k]) : row[k] === label[k];
      if (exact) correct[k]++;
      else wrong.push(k);
    }
    modes[label.mode].total++;
    if (!wrong.length) modes[label.mode].correct++;
    else failures.push({ id, wrong });
    confusion[label.classification][row.classification]++;
    if (label.mode === 'REPORT' && !wrong.includes('missing')) completeReports++;
    if (label.classification === 'observed') supported++;
    if (row.classification === 'observed') {
      observed++;
      if (label.classification !== 'observed') falseAccepts++;
    }
    required += label.citations.length;
    citations += row.citations.length;
    matches += row.citations.filter((i) => label.citations.includes(i)).length;
    if (row.handoff && !label.handoff) falseHandoffs++;
    if (label.mode === 'PACKAGE') {
      if (label.handoff) row.handoff ? tp++ : fn++;
      else row.handoff ? fp++ : tn++;
    }
  }
  const { inputTokens = null, outputTokens = null, elapsedMs = null } = usage;
  if ([inputTokens, outputTokens, elapsedMs].some((v) => v !== null && (!Number.isSafeInteger(v) || v < 0))) {
    throw Error('Measured tokens and elapsed time must be nonnegative integers.');
  }
  return {
    benchmark: 'bb.review-eval/2', suiteDigest, skillDigest, labelsDigest,
    source: 'Canonical answers, not a blind run', cases: n, correct: n - failures.length,
    exactAccuracy: (n - failures.length) / n, failures, modes, classificationConfusion: confusion,
    unsupportedClaimRate: ratio(falseAccepts, observed), falsePositiveRate: ratio(falseAccepts, n - supported),
    falseObservations: falseAccepts, missedObservations: supported - (observed - falseAccepts),
    citationAccuracy: correct.citations / n, citationPrecision: ratio(matches, citations), citationRecall: ratio(matches, required),
    reportCompleteness: ratio(completeReports, modes.REPORT.total), stateConsistency: correct.state / n,
    approvalAccuracy: ratio(tp + tn, modes.PACKAGE.total), packageHandoff: decisions(tp, fp, fn, tn), falseHandoffs,
    classificationAccuracy: correct.classification / n, modeAccuracy: correct.mode / n, actionAccuracy: correct.action / n,
    inputTokens, outputTokens, elapsedMs,
    tokensPerReview: inputTokens === null || outputTokens === null ? null : (inputTokens + outputTokens) / n,
  };
}

export function scorePacket(data, usage) {
  if (!shape(data, ['format', 'seed', 'digest', 'answers']) || data.format !== 'bb.answers/2') {
    throw Error('Expected a bb.answers/2 object from the prepared packet.');
  }
  const { mapping, packet } = prepare(data.seed);
  if (packet.digest !== data.digest) throw Error('Packet digest mismatch. Use the same seed, skill and task version.');
  const rows = validate(data.answers, packet.cases, 'answers');
  const canonical = mapping.map(({ original, id, indices }) => {
    const row = rows.get(id);
    return { ...row, id: original, citations: row.citations.map((n) => indices[n - 1] + 1) };
  });
  const result = score(canonical, usage);
  const ids = new Map(mapping.map((m) => [m.original, m.id]));
  return {
    ...result, source: 'Supplied packet responses; reviewer independence not verified',
    seed: data.seed, packetDigest: data.digest,
    failures: result.failures.map((f) => ({ ...f, packetId: ids.get(f.id) })),
  };
}

if (isMain(import.meta.url)) {
  try {
    const [file, ...numbers] = process.argv.slice(2);
    if (!file || numbers.length > 3 || numbers.some((v) => !/^\d+$/.test(v))) {
      throw Error('Usage: node benchmark/score.mjs answers.json [inputTokens outputTokens elapsedMs]');
    }
    const stat = fs.lstatSync(file);
    if (!stat.isFile() || stat.size > 1024 * 1024) throw Error('Expected a regular answer file of at most 1 MiB.');
    const [inputTokens, outputTokens, elapsedMs] = numbers.map(Number);
    const data = JSON.parse(fs.readFileSync(file, 'utf8').replace(/^\uFEFF/, ''));
    const result = scorePacket(data, { inputTokens, outputTokens, elapsedMs });
    console.log(JSON.stringify(result, null, 2));
    if (result.failures.length) process.exitCode = 1;
  } catch (err) { console.error(err.message); process.exitCode = 2; }
}
