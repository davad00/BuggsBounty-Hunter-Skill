#!/usr/bin/env node
// Local model inference only. The separate scoring process reads key.json.
import fs from 'node:fs';
import path from 'node:path';
import { hash, serve } from '../paired/run.mjs';
import { generation, order, prompt, protocolHash, trial, weights } from './protocol.mjs';

async function main() {
  const [exe, folder, output, device = 'Vulkan0', ...extra] = process.argv.slice(2);
  if (!output || extra.length || !/^(Vulkan\d+|CUDA\d+|none)$/.test(device)) {
    throw Error('Usage: node benchmark/ab/run.mjs <llama-server> <model-folder> <new-log-folder> [device]');
  }
  const binary = path.resolve(exe);
  const runtime = { device, platform: process.platform, arch: process.arch, node: process.version, binarySha256: await hash(binary) };
  const ids = Object.keys(weights);
  for (const id of ids) {
    if (await hash(path.join(folder, `${id}.gguf`)) !== weights[id].sha256) throw Error(`Unexpected ${id} weight digest.`);
  }
  fs.mkdirSync(output);
  for (const id of ids) {
    await serve(binary, path.resolve(folder, `${id}.gguf`), device, async (complete) => {
      await complete(prompt('without', { question: 'Which number is larger?', options: ['One', 'Two'], flip: 0 }));
      const log = { format: 'bb.ab/1', model: id, modelSha256: weights[id].sha256, protocolHash, runtime, blocks: [] };
      for (const round of [0, 1]) {
        for (const condition of order(id, round)) {
          const rows = [];
          for (const item of trial(round)) {
            const start = performance.now();
            const [letter, input, cached, generated] = await complete(prompt(condition, item));
            rows.push([item.id, letter, input, cached, generated, Math.round((performance.now() - start) * 100) / 100]);
          }
          log.blocks.push({ condition, round, rows });
          console.log(`${id} ${condition} round ${round + 1}: ${rows.length} choices.`);
        }
      }
      fs.writeFileSync(path.join(output, `${id}.json`), JSON.stringify(log) + '\n', { flag: 'wx' });
    }, generation);
  }
}

main().catch((err) => { console.error(err.message); process.exitCode = 1; });
