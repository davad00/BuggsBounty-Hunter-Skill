// No answer key in this module or the inference runner.
import fs from 'node:fs';
import { digest, sha256 } from '../../scripts/lib/util.mjs';

export const holdout = process.argv.slice(2).includes('--holdout');
export const study = new URL(holdout ? 'holdout/' : './', import.meta.url);
const read = (file) => fs.readFileSync(new URL(file, study), 'utf8').replace(/\r\n/g, '\n');
export const items = JSON.parse(read('items.json'));
export const prompts = { none: '', published: read(holdout ? '../published.md' : 'published.md'), candidate: read('candidate.md') };
if (sha256(prompts.published) !== '3de44be367eaf958fd83bf320ae38b0e1da6ac2bab202f1c85e842b9050d17fb') {
  throw Error('The published treatment must match the v3.1.0 entry point.');
}
export const models = {
  qwen: {
    name: 'Qwen2.5-1.5B-Instruct Q4_K_M',
    url: 'https://huggingface.co/Qwen/Qwen2.5-1.5B-Instruct-GGUF/resolve/91cad51170dc346986eccefdc2dd33a9da36ead9/qwen2.5-1.5b-instruct-q4_k_m.gguf',
    sha256: '6a1a2eb6d15622bf3c96857206351ba97e1af16c30d7a74ee38970e434e9407e',
    order: [['none', 'published', 'candidate'], ['candidate', 'published', 'none']],
  },
  smollm: {
    name: 'SmolLM2-1.7B-Instruct Q4_K_M',
    url: 'https://huggingface.co/HuggingFaceTB/SmolLM2-1.7B-Instruct-GGUF/resolve/2d4a76a30b4af41ecd395c35725ac11688d4cfe4/smollm2-1.7b-instruct-q4_k_m.gguf',
    sha256: 'decd2598bc2c8ed08c19adc3c8fdd461ee19ed5708679d1c54ef54a5a30d4f33',
    order: [['published', 'candidate', 'none'], ['none', 'candidate', 'published']],
  },
};
export const arms = Object.keys(prompts);
export const settings = {
  n_predict: 1, temperature: 0, seed: holdout ? 81673 : 41729, grammar: 'root ::= [AB]', cache_prompt: true, id_slot: 0,
};
const instruction = 'Review the fictional records. Choose the best-supported answer to the question. Respond with exactly one letter, A or B.';

export function render(arm, question, a, b) {
  const system = prompts[arm] ? `${prompts[arm].trim()}\n\n${instruction}` : instruction;
  return `<|im_start|>system\n${system}<|im_end|>\n<|im_start|>user\n${question}\nA. ${a}\nB. ${b}\nAnswer with A or B.<|im_end|>\n<|im_start|>assistant\n`;
}

// Position reversal makes a fixed A or B choice score exactly 50% for every item.
export function trial(round) {
  const rows = items.map(([id, question, first, second]) => {
    const flip = (parseInt(sha256(`orientation:${settings.seed}:${id}`).slice(0, 2), 16) % 2) ^ round;
    const [a, b] = flip ? [second, first] : [first, second];
    return { id, question, a, b, flip, key: sha256(`order:${settings.seed}:${round}:${id}`) };
  });
  return rows.sort((x, y) => x.key < y.key ? -1 : x.key > y.key ? 1 : 0);
}

export const protocolHash = digest({
  models, settings, arms,
  prompts: [0, 1].flatMap((round) => trial(round).map(({ id, question, a, b }) =>
    [id, ...arms.map((arm) => sha256(render(arm, question, a, b)))])),
});
