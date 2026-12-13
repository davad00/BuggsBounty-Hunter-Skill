// Both conditions receive the same task and raw records. Only the skill has its entry and inspector.
import fs from 'node:fs';
import { digest, sha256 } from '../../scripts/lib/util.mjs';
import { inspectRecord } from '../../scripts/lib/inspect.mjs';
import { models } from '../paired/protocol.mjs';

export const conditions = ['without', 'with'];
export const weights = Object.fromEntries(Object.entries(models).map(([id, { name, sha256 }]) => [id, { name, sha256 }]));
export const generation = { temperature: 0, seed: 62041, n_predict: 1, grammar: 'root ::= [AB]', cache_prompt: true, id_slot: 0 };
export const skill = fs.readFileSync(new URL('../../SKILL.md', import.meta.url), 'utf8').replace(/\r\n/g, '\n').trim();
const raw = JSON.parse(fs.readFileSync(new URL('cases.json', import.meta.url), 'utf8'));
const instruction = 'Review the fictional record. Choose the best-supported answer. Respond with exactly one letter, A or B.';
const pair = ([project, causeRef, fixRef, title]) => ({ project, causeRef, fixRef, title });
const arm = ([build, sample, environment, control, outcome]) => ({ build, sample, environment, control, outcome });

function expand([id, a, b, c, d, e]) {
  const options = ['Yes', 'No'];
  switch (id[0]) {
    case 'E': return { id, question: `${a} Is the whole claim established by this record?`, options };
    case 'R': return { id, question: a, options: [b, c] };
    case 'C': return { id, question: 'Does the quote exactly match the specified 1-based lines, including case, and the claimed environment match the source?',
      record: { kind: 'citation', source: a, lines: b, quote: c, environment: d, claimedEnvironment: e }, options };
    case 'S': return { id, question: 'What is the CVSS score for this vector?', record: { kind: 'cvss', vector: a }, options: [b, c] };
    case 'D': return { id, question: 'Are the project, documented cause and correction references all known and identical? Ignore title differences.',
      record: { kind: 'triage', first: pair(a), second: pair(b) }, options };
    case 'F': return { id, question: 'Do all three comparable runs with passing controls show an issue, its correction, and its return on reversal? Samples and environments must match.',
      record: { kind: 'fix', baseline: arm(a), patched: arm(b), reverted: arm(c) }, options };
    case 'T': return { id, question: 'Are the listed times present and in order: signature, verification, approval, then delivery if listed? Ties are allowed.',
      record: { kind: 'timeline', signedAt: a, verifiedAt: b, approvedAt: c, ...(d && { sentAt: d }) }, options };
    default: throw Error('Unknown case family.');
  }
}

export const cases = raw.map(expand);
export function order(model, round) {
  return (Number(model === 'smollm') ^ round) ? [...conditions].reverse() : [...conditions];
}

export function trial(round) {
  return cases.map((item) => {
    const key = sha256(`${generation.seed}:${round}:${item.id}`);
    const flip = (parseInt(sha256(`side:${generation.seed}:${item.id}`).slice(0, 2), 16) % 2) ^ round;
    return { ...item, key, flip };
  }).sort((a, b) => a.key < b.key ? -1 : a.key > b.key ? 1 : 0);
}

export function prompt(condition, { question, options, record, flip }) {
  if (!conditions.includes(condition)) throw Error('Only with and without are supported.');
  const system = condition === 'with' ? `${skill}\n\n${instruction}` : instruction;
  const facts = record ? `Record: ${JSON.stringify(record)}\n` : '';
  const check = condition === 'with' && record ? `Local inspection: ${inspectRecord(record).reasons.join(' ')}\n` : '';
  const task = `${facts}${check}${question}\nA. ${options[flip]}\nB. ${options[1 - flip]}\nRespond with A or B.`;
  return `<|im_start|>system\n${system}<|im_end|>\n<|im_start|>user\n${task}<|im_end|>\n<|im_start|>assistant\n`;
}

export const protocolHash = digest({
  weights, generation, conditions, skill,
  orders: Object.keys(weights).map((m) => [order(m, 0), order(m, 1)]),
  prompts: [0, 1].map((round) => trial(round).map((row) => [row.id, ...conditions.map((arm) => sha256(prompt(arm, row)))])),
});
