#!/usr/bin/env node
// Run raw, constrained completions on two local GGUF models. No tool use or agent sessions.
import fs from 'node:fs';
import path from 'node:path';
import { createHash, randomInt, randomUUID } from 'node:crypto';
import { spawn } from 'node:child_process';
import { once } from 'node:events';
import { isMain } from '../../scripts/lib/util.mjs';
import { models, protocolHash, render, settings, trial } from './protocol.mjs';

export async function hash(file) {
  const h = createHash('sha256');
  for await (const chunk of fs.createReadStream(file)) h.update(chunk);
  return h.digest('hex');
}

export async function serve(binary, model, device, fn, generation = settings) {
  const port = randomInt(30000, 45000);
  const key = randomUUID();
  const url = `http://127.0.0.1:${port}/completion`;
  const server = spawn(binary, [
    '--model', model, '--host', '127.0.0.1', '--port', String(port), '--api-key', key,
    '--offline', '--no-ui', '--parallel', '1', '--ctx-size', '3072', '--cache-ram', '0',
    '-ngl', device === 'none' ? '0' : '99', '--device', device, '--fit', 'off', '--flash-attn', 'off',
  ], { windowsHide: true, stdio: ['ignore', 'pipe', 'pipe'] });
  const stop = () => server.kill();
  process.once('exit', stop);
  const ended = once(server, 'close');
  try {
    await new Promise((resolve, reject) => {
      let tail = '';
      const timer = setTimeout(() => reject(Error('Model startup timed out.')), 120000);
      const log = (chunk) => {
        tail = (tail + chunk).slice(-2000);
        if (tail.includes(`listening on http://127.0.0.1:${port}`)) { clearTimeout(timer); resolve(); }
      };
      server.on('error', (err) => { clearTimeout(timer); reject(err); });
      server.on('close', () => { clearTimeout(timer); reject(Error('Model process exited before startup. Check the binary and device.')); });
      server.stdout.on('data', log);
      server.stderr.on('data', log);
    });
    const complete = async (prompt) => {
      const start = performance.now();
      const response = await fetch(url, {
        method: 'POST', redirect: 'error', signal: AbortSignal.timeout(90000),
        headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${key}` },
        body: JSON.stringify({ prompt, ...generation }),
      });
      if (!response.ok) throw Error(`Local completion failed (${response.status}).`);
      const { content, timings, tokens_evaluated, truncated } = await response.json();
      const ms = Math.round((performance.now() - start) * 100) / 100;
      if (truncated || timings.predicted_n !== 1 || tokens_evaluated !== timings.prompt_n + timings.cache_n) {
        throw Error('Unexpected truncation or token accounting. Do not score an incomplete trial.');
      }
      return [content === 'A' || content === 'B' ? content : '?', tokens_evaluated, timings.cache_n, timings.predicted_n, ms];
    };
    await fn(complete);
  } finally {
    stop();
    await ended;
    process.off('exit', stop);
  }
}

async function run() {
  const [exe, folder, out, device = 'Vulkan0', ...extra] = process.argv.slice(2).filter((arg) => arg !== '--holdout');
  if (!out || extra.length || !/^(?:Vulkan\d+|CUDA\d+|none)$/.test(device)) {
    throw Error('Usage: node benchmark/paired/run.mjs <llama-server> <model-directory> <new-output-directory> [Vulkan0|CUDA0|none] [--holdout]');
  }
  const binary = path.resolve(exe);
  const runtime = { binarySha256: await hash(binary), device, platform: process.platform, arch: process.arch, node: process.version };
  for (const [id, model] of Object.entries(models)) {
    if (await hash(path.join(folder, `${id}.gguf`)) !== model.sha256) throw Error(`Wrong model digest for ${id}.`);
  }
  fs.mkdirSync(out);
  for (const [id, model] of Object.entries(models)) {
    await serve(binary, path.resolve(folder, `${id}.gguf`), device, async (complete) => {
      await complete(render('none', 'Which number is smaller?', 'Two', 'One'));
      const log = { format: 'bb.paired/1', protocolHash, runtime, model: id, modelSha256: model.sha256, blocks: [] };
      for (const [round, order] of model.order.entries()) {
        for (const arm of order) {
          const rows = [];
          for (const { id: item, question, a, b } of trial(round)) {
            rows.push([item, ...await complete(render(arm, question, a, b))]);
          }
          log.blocks.push({ round, arm, rows });
          console.log(`${id} round ${round + 1} ${arm}: ${rows.length} responses`);
        }
      }
      fs.writeFileSync(path.join(out, `${id}.json`), JSON.stringify(log) + '\n', { flag: 'wx' });
    });
  }
}
if (isMain(import.meta.url)) run().catch((err) => { console.error(err.message); process.exitCode = 1; });
