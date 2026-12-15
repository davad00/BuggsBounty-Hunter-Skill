// Both conditions receive the same task and raw records. Only the skill has its entry and inspector.
import fs from 'node:fs';
import { digest, sha256 } from '../../scripts/lib/util.mjs';
import { inspectRecord, inspectionSummary } from '../../scripts/lib/inspect.mjs';
import { advice, assets, revision } from '../../scripts/lib/semantic.mjs';

export const conditions = ['without', 'with'];
export const weights = {
  qwen: { name: 'Qwen2.5-1.5B-Instruct Q4_K_M', sha256: '6a1a2eb6d15622bf3c96857206351ba97e1af16c30d7a74ee38970e434e9407e' },
  smollm: { name: 'SmolLM2-1.7B-Instruct Q4_K_M', sha256: 'decd2598bc2c8ed08c19adc3c8fdd461ee19ed5708679d1c54ef54a5a30d4f33' },
};
export const generation = { temperature: 0, seed: 33471, n_predict: 1, grammar: 'root ::= [AB]', cache_prompt: true, id_slot: 0 };
// The published logs were produced with this exact entry file. It is frozen so the live SKILL.md can
// improve without invalidating the recorded runs. See benchmark/snapshots/README.md.
export const skill = fs.readFileSync(new URL('../snapshots/v3.4.0/SKILL.md', import.meta.url), 'utf8').replace(/\r\n/g, '\n').trim();
const raw = JSON.parse(fs.readFileSync(new URL('cases.json', import.meta.url), 'utf8'));
const instruction = 'Review the fictional record. Choose the best-supported answer. Respond with exactly one letter, A or B.';
const pair = ([project, causeRef, fixRef, title]) => ({ project, causeRef, fixRef, title });
const arm = ([build, sample, environment, control, outcome]) => ({ build, sample, environment, control, outcome });

function expand([id, a, b, c, d, e]) {
  const options = ['Yes', 'No'];
  switch (id[0]) {
    case 'E': return { id, question: `Source: ${a}\nStatement: ${b}\nDoes the source support the whole statement?`, options,
      language: { kind: 'claim', source: a, statement: b } };
    case 'R': return { id, question: `Source: ${a}\nWhich wording is better supported by this source?`, options: [b, c],
      language: { kind: 'wording', source: a, drafts: [b, c].sort() } };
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
export const prose = cases.filter((item) => item.language);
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

// Rebuild advisory text from the logged scores, never from the key. Drafts are sorted by text
// independently of the option positions and compared separately against the same source.
export function advisoryFor(log) {
  if (!Array.isArray(log?.scores) || log.scores.length !== prose.length ||
      log.revision !== revision || log.protocolHash !== protocolHash || !Number.isFinite(log.ms) || log.ms < 0) {
    throw Error('Incomplete or mismatched text inspection.');
  }
  return new Map(prose.map(({ id, language }, i) => {
    const row = log.scores[i];
    if (row.id !== id) throw Error(`Missing or reordered text inspection ${id}.`);
    return [id, inspectionSummary(language, advice(language, row.scores))];
  }));
}

export function prompt(condition, { id, question, options, record, language, flip }, guidance) {
  if (!conditions.includes(condition)) throw Error('Only with and without are supported.');
  const system = condition === 'with' ? `${skill}\n\n${instruction}` : instruction;
  const facts = record ? `Record: ${JSON.stringify(record)}\n` : '';
  let check = '';
  if (condition === 'with') {
    const result = language ? guidance?.get(id) : inspectionSummary(record, inspectRecord(record));
    if (!result) throw Error(`Missing inspector result for ${id}`);
    check = `Local inspection: ${result}\n`;
  }
  const task = `${facts}${question}\nA. ${options[flip]}\nB. ${options[1 - flip]}\n${check}Respond with A or B.`;
  return `<|im_start|>system\n${system}<|im_end|>\n<|im_start|>user\n${task}<|im_end|>\n<|im_start|>assistant\n`;
}

const placeholders = new Map(prose.map(({ id }) => [id, '<local text inspection>']));
const sourceDigest = (file) => sha256(fs.readFileSync(new URL(file, import.meta.url), 'utf8').replace(/\r\n/g, '\n'));
export const protocolHash = digest({
  weights, generation, conditions, skill, revision, assets,
  inspector: ['../../scripts/lib/semantic.mjs', '../../scripts/lib/inspect.mjs', '../../scripts/semantic.py'].map(sourceDigest),
  orders: Object.keys(weights).map((m) => [order(m, 0), order(m, 1)]),
  prompts: [0, 1].map((round) => trial(round).map((row) => [row.id, ...conditions.map((arm) => sha256(prompt(arm, row, placeholders)))])),
});

export function promptHash(guidance) {
  return digest([0, 1].map((round) => trial(round).map((row) => conditions.map((arm) => sha256(prompt(arm, row, guidance))))));
}
