#!/usr/bin/env node
// The public packet contains task inputs only. The scoring process reconstructs the permutation.
import fs from 'node:fs';
import { randomBytes } from 'node:crypto';
import { digest, isMain, sha256 } from '../scripts/lib/util.mjs';

const load = (name) => fs.readFileSync(new URL(name, import.meta.url), 'utf8').replace(/^\uFEFF/, '').replace(/\r\n/g, '\n');
export const cases = JSON.parse(load('cases.json'));
const skill = load('../SKILL.md');
const guide = load('../references/review-decisions.md');
const instructions = load('rubric.md');
export const suiteDigest = digest({ cases, instructions });
export const skillDigest = digest({ skill, guide });

// Stable across platforms and Node versions. Record positions, not text, identify citations.
function order(n, key) {
  const values = Array.from({ length: n }, (_, i) => ({ i, hash: sha256(`${key}:${i}`) }));
  return values.sort((a, b) => a.hash < b.hash ? -1 : a.hash > b.hash ? 1 : 0).map((v) => v.i);
}

export function prepare(seed = randomBytes(8).toString('hex')) {
  if (typeof seed !== 'string' || !/^[0-9a-f]{16}$/.test(seed)) throw Error('Use a seed of 16 lowercase hexadecimal characters.');
  const mapping = order(cases.length, seed).map((i, pos) => ({
    id: `Q${String(pos + 1).padStart(2, '0')}`,
    original: cases[i].id,
    indices: order(cases[i].records.length, `${seed}:${cases[i].id}`),
  }));
  const byId = new Map(cases.map((c) => [c.id, c]));
  const shuffled = mapping.map(({ id, original, indices }) => {
    const { task, report, records } = byId.get(original);
    return { id, task, report, records: indices.map((i) => records[i]) };
  });
  const body = { format: 'bb.review-eval/2', seed, instructions, skill, guide, cases: shuffled };
  return { packet: { ...body, digest: digest(body) }, mapping };
}

if (isMain(import.meta.url)) {
  try {
    const [file, seed, ...rest] = process.argv.slice(2);
    if (!file?.endsWith('.json') || rest.length) throw Error('Usage: node benchmark/prepare.mjs new-packet.json [seed]');
    const { packet } = prepare(seed);
    fs.writeFileSync(file, JSON.stringify(packet, null, 2) + '\n', { flag: 'wx', mode: 0o600 });
    console.log(`Prepared ${packet.cases.length} cases. Share only ${file}. Packet SHA-256: ${packet.digest}`);
  } catch (err) { console.error(err.message); process.exitCode = 2; }
}
