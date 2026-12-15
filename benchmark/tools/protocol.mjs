import fs from 'node:fs';
import { digest, sha256 } from '../../scripts/lib/util.mjs';
import { advisoryFor, cases, prompt, protocolHash, skill, trial, weights } from '../ab/protocol.mjs';
import { fixtures } from './fixtures.mjs';

export const models = [...Object.keys(weights), 'ergo'];
export const arms = ['unaided', 'skill', 'tools'];
export const ergoModel = 'amazon-ergo';
const text = JSON.parse(fs.readFileSync(new URL('../ab/runs/text.json', import.meta.url), 'utf8'));
const guidance = advisoryFor(text);

export async function prepare() {
  const rows = await fixtures();
  if (rows.length !== 140 || new Set(rows.map((r) => r.question)).size !== 140 ||
      cases.length !== rows.length || new Set(cases.map((r) => r.id)).size !== rows.length) {
    throw Error('Expected 140 distinct review and companion questions.');
  }
  const counts = new Map();
  const companions = new Map(rows.map(({ tool, question, observation, yes }, i) => {
    const index = counts.get(tool) ?? 0;
    counts.set(tool, index + 1);
    return [cases[i].id, { tool, index, question, observation, yes }];
  }));
  const version = digest({ protocolHash, guidance: [...guidance], companions: [...companions], arms, ergoModel });
  return { version, companions };
}

function render(model, arm, item, companion) {
  let chat;
  if (arm === 'tools') {
    if (companion) {
      const note = `${companion.tool}: ${JSON.stringify(companion.observation)}`;
      chat = prompt('with', { ...item, language: true }, new Map([[item.id, note]]));
    } else chat = prompt('with', item, guidance);
  } else {
    chat = prompt('without', item);
    if (arm === 'skill') chat = chat.replace('<|im_start|>system\n', () => `<|im_start|>system\n${skill}\n\n`);
  }
  if (model !== 'ergo') return chat;
  const blocks = [...chat.matchAll(/<\|im_start\|>\w+\n([\s\S]*?)<\|im_end\|>/g)];
  if (blocks.length !== 2) throw Error('Expected system and user messages.');
  return 'Do not use any tools or read any files. Answer from the text below only.\n\n' + blocks.map((m) => m[1]).join('\n\n');
}

export function schedule(bank, model) {
  if (!models.includes(model)) throw Error('Unknown benchmark model.');
  const rows = [];
  const offset = models.indexOf(model);
  const order = [...arms.slice(offset), ...arms.slice(0, offset)];
  for (const round of [0, 1]) {
    for (const arm of round ? order.toReversed() : order) {
      for (const review of trial(round)) {
        const { id } = review;
        const companion = bank.companions.get(id);
        const flip = (parseInt(sha256(`companion:${id}`)[0], 16) % 2) ^ round;
        const task = { id, flip, question: companion.question, options: ['Yes', 'No'] };
        for (const item of [review, task]) {
          const extra = item === task ? companion : null;
          const message = render(model, arm, item, extra);
          const meta = {
            format: 'bb.tools/1', version: bank.version, model, round, arm, id, flip: item.flip,
            track: extra ? 'companion' : 'review', tool: extra?.tool ?? (item.record ?? item.language).kind,
            promptHash: sha256(message),
          };
          rows.push({ meta, message });
        }
      }
    }
  }
  return rows;
}

export function validate(rows, plan, runtime, partial = false) {
  if (rows.length > plan.length || (!partial && rows.length !== plan.length)) {
    throw Error(`Expected ${plan.length} decisions, got ${rows.length}.`);
  }
  for (const [i, row] of rows.entries()) {
    const { meta } = plan[i];
    if (digest(row.meta) !== digest(meta) || digest(row.runtime) !== digest(runtime) ||
        !['A', 'B', '?'].includes(row.letter) || !Number.isFinite(row.ms) || row.ms < 0) {
      throw Error(`Mismatched decision or runtime at row ${i + 1}.`);
    }
    if (meta.model === 'ergo' ? runtime.model !== ergoModel || typeof row.extraTool !== 'boolean' || (row.extraTool && row.letter !== '?') :
      runtime.model !== weights[meta.model].sha256 || !/^[a-f0-9]{64}$/.test(runtime.binary) ||
      !/^(Vulkan\d+|CUDA\d+|none)$/.test(runtime.device)) throw Error('Unexpected model or runtime.');
  }
}

export function readLog(file) {
  return fs.readFileSync(file, 'utf8').split(/\r?\n/).filter(Boolean).map((line) => JSON.parse(line));
}
