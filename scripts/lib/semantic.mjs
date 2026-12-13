import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { createHash } from 'node:crypto';
import { scanText } from '../scan-secrets.mjs';

export const home = path.resolve(process.env.BB_ADVISOR_HOME || path.join(os.homedir(), '.cache', 'buggsbounty', 'semantic-1'));
export const python = path.join(home, 'python', process.platform === 'win32' ? 'Scripts/python.exe' : 'bin/python');
export const model = 'cross-encoder/nli-deberta-v3-base';
export const revision = '6c749ce3425cd33b46d187e45b92bbf96ee12ec7';
export const assets = [
  ['model.onnx', 'onnx/model_quint8_avx2.onnx', '36784d97274ef019db9f54fd16812f9a460e787703658b0f3b2200999692680b'],
  ['tokenizer.json', 'tokenizer.json', '5124ef2ead1a10a717703bc436de7f353da76d6340e4587719b42b1693707964'],
];
const setup = 'Run node scripts/setup-semantic.mjs to install the optional local text checker.';

export async function verifyAsset(file, expected) {
  const hash = createHash('sha256');
  if (!fs.lstatSync(file).isFile()) throw Error('Expected a regular model file.');
  for await (const chunk of fs.createReadStream(file)) hash.update(chunk);
  if (hash.digest('hex') !== expected) throw Error(`Unexpected SHA-256 for ${path.basename(file)}. ${setup}`);
}

export function statements(record) {
  const single = record?.kind === 'claim';
  const allowed = ['kind', 'source', single ? 'statement' : 'drafts'];
  if ((!single && record?.kind !== 'wording') || Object.keys(record).some((k) => !allowed.includes(k))) {
    throw Error('Use claim with source and statement, or wording with source and drafts.');
  }
  const drafts = single ? [record.statement] : record.drafts;
  if (!Array.isArray(drafts) || (!single && (drafts.length < 2 || drafts.length > 8))) {
    throw Error('Supply two to eight distinct candidate drafts.');
  }
  for (const value of [record.source, ...drafts]) {
    if (typeof value !== 'string' || !value.trim() || value.length > 16000 || /[\0\u202a-\u202e\u2066-\u2069]/u.test(value)) {
      throw Error('Use nonempty plain-text passages up to 16,000 characters.');
    }
    if (scanText(value).length) throw Error('Redact private material before comparing passages.');
  }
  if (new Set(drafts.map((s) => s.trim())).size !== drafts.length) throw Error('Duplicate draft.');
  return drafts;
}

// Conservative textual checks. A new qualifier is a reason for review, not proof of a falsehood.
const anchors = [
  ['population', /\b(?:every|all|everyone|always|never|nobody|entire|universally|worldwide)\b/i],
  ['causation', /\b(?:caused|causes|because of|due to|resulted in|led to|responsible for)\b/i],
  ['intent', /\b(?:deliberate(?:ly)?|intentional(?:ly)?|malicious(?:ly)?|on purpose)\b/i],
  ['permanence', /\b(?:permanent(?:ly)?|irreversibl[ey]|forever|unrecoverable)\b/i],
  ['deployment', /\b(?:production|real customers|real users|actual customers|actual users)\b/i],
];

function qualifications(source, draft) {
  const flags = [];
  for (const [name, re] of anchors) if (re.test(draft) && !re.test(source)) flags.push(name);
  const numbers = (s) => s.match(/\b\d+(?:[.,:]\d+)*%?/g) ?? [];
  const present = new Set(numbers(source));
  if (numbers(draft).some((s) => !present.has(s))) flags.push('derived or new number');
  return flags;
}

function signal(scores) {
  if (scores === null) return { relation: 'too_long' };
  if (!Array.isArray(scores) || scores.length !== 3 ||
      scores.some((x) => !Number.isFinite(x) || x < 0 || x > 1) ||
      Math.abs(scores.reduce((a, b) => a + b, 0) - 1) > .0001) throw Error('Invalid local model output.');
  const [contradiction, support, neutral] = scores;
  const relation = support >= .8 ? 'supports' : contradiction >= .8 ? 'contradicts' : 'unclear';
  return { relation, support, contradiction, neutral };
}

// Scores are model preferences, not calibrated probabilities of truth.
export function advice(record, scores) {
  const drafts = statements(record);
  if (!Array.isArray(scores) || scores.length !== drafts.length) throw Error('Incomplete local model output.');
  const comparisons = scores.map((s, i) => ({
    draft: i + 1, ...signal(s), review: qualifications(record.source, drafts[i]),
  }));
  const base = { advisory: true, model, revision, comparisons };
  if (comparisons.some((x) => x.relation === 'too_long')) {
    return { ...base, result: 'unresolved', reasons: ['Passage exceeds 512 tokens. Supply a shorter complete excerpt; nothing was truncated.'] };
  }
  if (record.kind === 'claim') {
    const { relation, review } = comparisons[0];
    if (review.length && relation === 'supports') {
      return { ...base, result: 'unclear', reasons: [`Verify a qualification not explicit in the passage: ${review.join(', ')}.`] };
    }
    const result = relation;
    const message = {
      supports: 'The passage appears to support this statement.',
      contradicts: 'The passage appears to contradict this statement.',
      unclear: 'The passage does not clearly establish this statement.',
    };
    return { ...base, result, reasons: [message[result]] };
  }
  const [best, second] = [...comparisons].sort((a, b) => b.support - a.support);
  if (best.review.length || best.relation !== 'supports' || best.support - second.support < .25) {
    return { ...base, result: 'unresolved', reasons: ['No clear, well-supported preference. Compare each draft with the original passage.'] };
  }
  return { ...base, result: 'preference', preferred: best.draft, reasons: [`Draft ${best.draft} has the strongest textual support.`] };
}

export async function advise(records) {
  if (!Array.isArray(records) || !records.length || records.length > 128) throw Error('Supply 1–128 text checks.');
  const groups = records.map((item) => statements(item).map((s) => [item.source, s]));
  const pairs = groups.flat();
  if (pairs.length > 256) throw Error('Use at most 256 passage/statement pairs per batch.');
  if (![python, ...assets.map(([file]) => path.join(home, file))].every((p) => fs.existsSync(p))) throw Error(setup);
  await Promise.all(assets.map(([file, , hash]) => verifyAsset(path.join(home, file), hash)));
  const script = fileURLToPath(new URL('../semantic.py', import.meta.url));
  const run = spawnSync(python, ['-I', '-B', '-X', 'utf8', script, home], {
    input: JSON.stringify(pairs), encoding: 'utf8', windowsHide: true, timeout: 180000, maxBuffer: 1024 * 1024,
    env: { ...process.env, HF_HUB_OFFLINE: '1', TOKENIZERS_PARALLELISM: 'false' },
  });
  if (run.status !== 0) throw Error(`Local text checker could not run; no conclusion. ${setup}`);
  let output;
  try { output = JSON.parse(run.stdout); } catch { throw Error('Unreadable local model response.'); }
  if (!Array.isArray(output) || output.length !== pairs.length) throw Error('Incomplete local model response.');
  let start = 0;
  return records.map((record, i) => {
    const end = start + groups[i].length;
    const result = advice(record, output.slice(start, end));
    start = end;
    return result;
  });
}
