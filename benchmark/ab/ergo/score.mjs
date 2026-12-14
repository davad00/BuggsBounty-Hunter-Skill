#!/usr/bin/env node
// Scores Ergo results against the protocol's answer key with a paired bootstrap.
// Each question contributes one paired difference per order (with minus without).
// Usage: node benchmark/ab/ergo/score.mjs <results.jsonl> [--md out.md]
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const REPO = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../../..');
const TOPICS = { E: 'Claim support', R: 'Wording', C: 'Citation', S: 'CVSS', D: 'Duplicate', F: 'Fix verification', T: 'Timeline' };
const DRAWS = 10000;
const SEED = 33471;

const args = process.argv.slice(2);
const file = args[0];
const mdIdx = args.indexOf('--md');
const mdOut = mdIdx >= 0 ? args[mdIdx + 1] : null;
if (!file) throw Error('Usage: node benchmark/ab/ergo/score.mjs <results.jsonl> [--md out.md]');

const key = JSON.parse(fs.readFileSync(path.join(REPO, 'benchmark/ab/key.json'), 'utf8'));
const answer = (id) => key[id[0]][Number(id.slice(1)) - 1];

const rows = fs.readFileSync(file, 'utf8').split('\n').filter(Boolean).map((l) => JSON.parse(l));
const seen = new Set();
for (const r of rows) {
  const k = `${r.round}|${r.condition}|${r.id}`;
  if (seen.has(k)) throw Error(`Duplicate row ${k}`);
  seen.add(k);
  // The option index is flipped by the protocol's position swap. Invalid answers count as wrong.
  r.correct = r.letter === '?' ? 0 : Number((Number(r.letter === 'B') ^ r.flip) === answer(r.id));
}

const ids = [...new Set(rows.map((r) => r.id))].sort();
const diffs = new Map();
const missing = [];
for (const id of ids) {
  const d = [];
  for (const round of [0, 1]) {
    const w = rows.find((r) => r.id === id && r.round === round && r.condition === 'with');
    const wo = rows.find((r) => r.id === id && r.round === round && r.condition === 'without');
    if (!w || !wo) { missing.push(`${id} round ${round + 1}`); continue; }
    d.push(w.correct - wo.correct);
  }
  if (d.length) diffs.set(id, d.reduce((a, b) => a + b, 0) / d.length);
}

const mean = (xs) => xs.reduce((a, b) => a + b, 0) / xs.length;
const acc = (cond, filter) => {
  const rs = rows.filter((r) => r.condition === cond && filter(r));
  return { correct: rs.reduce((a, r) => a + r.correct, 0), trials: rs.length, invalid: rs.filter((r) => r.letter === '?').length };
};

// Mulberry32 keeps the draws reproducible.
function rng(seed) {
  let s = seed >>> 0;
  return () => {
    s = (s + 0x6d2b79f5) >>> 0;
    let t = s;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

// The bootstrap resamples questions within each topic, so topic sizes stay fixed.
const topicIds = Object.keys(TOPICS);
const byTopic = Object.fromEntries(topicIds.map((t) => [t, [...diffs.keys()].filter((id) => id[0] === t)]));
const overall = mean([...diffs.values()]);
const topicDiff = Object.fromEntries(topicIds.map((t) => [t, byTopic[t].length ? mean(byTopic[t].map((id) => diffs.get(id))) : null]));

const random = rng(SEED);
const pick = (xs) => xs[Math.floor(random() * xs.length)];
const overallDraws = [];
const topicDraws = Object.fromEntries(topicIds.map((t) => [t, []]));
for (let i = 0; i < DRAWS; i++) {
  let total = 0;
  let n = 0;
  for (const t of topicIds) {
    const pool = byTopic[t];
    if (!pool.length) continue;
    let s = 0;
    for (let j = 0; j < pool.length; j++) s += diffs.get(pick(pool));
    const m = s / pool.length;
    topicDraws[t].push(m);
    total += m;
    n++;
  }
  overallDraws.push(total / n);
}

const pct = (xs, p) => {
  const s = [...xs].sort((a, b) => a - b);
  return s[Math.min(s.length - 1, Math.max(0, Math.floor(p * (s.length - 1))))];
};
const overallCI = [pct(overallDraws, 0.025), pct(overallDraws, 0.975)];
const adj = 0.025 / topicIds.length;
const topicCI = Object.fromEntries(topicIds.map((t) => [t, [pct(topicDraws[t], adj), pct(topicDraws[t], 1 - adj)]]));

const pp = (x) => (x === null ? 'n/a' : `${(x * 100).toFixed(2)}`);
const lines = [];
lines.push(`Results file: ${path.basename(file)}`);
lines.push(`Questions scored: ${diffs.size} of ${ids.length}. Missing pairs: ${missing.length ? missing.join(', ') : 'none'}.`);
lines.push('');
lines.push('| Topic | Without | With | Change (points) | Interval (points) | Invalid (w/o, w) |');
lines.push('|---|---:|---:|---:|---:|---:|');
const wo = acc('without', () => true);
const wi = acc('with', () => true);
lines.push(`| Overall | ${(wo.correct / wo.trials * 100).toFixed(2)}% (${wo.correct}/${wo.trials}) | ${(wi.correct / wi.trials * 100).toFixed(2)}% (${wi.correct}/${wi.trials}) | ${pp(overall)} | ${pp(overallCI[0])} to ${pp(overallCI[1])} (95%) | ${wo.invalid}, ${wi.invalid} |`);
for (const t of topicIds) {
  const a = acc('without', (r) => r.id[0] === t);
  const b = acc('with', (r) => r.id[0] === t);
  const ci = byTopic[t].length ? `${pp(topicCI[t][0])} to ${pp(topicCI[t][1])} (Bonferroni)` : 'n/a';
  lines.push(`| ${TOPICS[t]} | ${a.trials ? (a.correct / a.trials * 100).toFixed(2) + '%' : 'n/a'} (${a.correct}/${a.trials}) | ${b.trials ? (b.correct / b.trials * 100).toFixed(2) + '%' : 'n/a'} (${b.correct}/${b.trials}) | ${pp(topicDiff[t])} | ${ci} | ${a.invalid}, ${b.invalid} |`);
}
lines.push('');
lines.push(`Overall interval: percentile 95% from ${DRAWS} question-level draws (seed ${SEED}). Topic intervals use Bonferroni tails of 0.025/7.`);
const text = lines.join('\n') + '\n';
process.stdout.write(text);
if (mdOut) fs.writeFileSync(mdOut, text);
