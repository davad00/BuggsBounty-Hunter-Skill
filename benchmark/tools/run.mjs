#!/usr/bin/env node
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { execFile } from 'node:child_process';
import { promisify, stripVTControlCharacters } from 'node:util';
import { isMain } from '../../scripts/lib/util.mjs';
import { hash, serve } from '../ab/engine.mjs';
import { generation, weights } from '../ab/protocol.mjs';
import { ergoModel, models, prepare, readLog, schedule, validate } from './protocol.mjs';

const usage = `Usage:
  node benchmark/tools/run.mjs qwen|smollm <log.jsonl> <llama-server> <model-folder> [device] [--limit N]
  node benchmark/tools/run.mjs ergo <log.jsonl> [--limit N]`;

export function parseErgo(stdout, stderr) {
  const extraTool = /\[tool\]/i.test(stderr + '\n' + stdout);
  const last = stripVTControlCharacters(stdout).trim().split(/\r?\n/).at(-1).trim();
  const letter = last.match(/^[*_`"'(\[]*([AB])[*_`"')\].]*$/)?.[1] ?? '?';
  return { letter: extraTool ? '?' : letter, extraTool };
}

async function askErgo(message) {
  const exe = process.env.KIRO_CLI || 'kiro-cli';
  const transient = /ClientThrottleError|THROTTLING|throttled|UsageLimit|timed out|rate limit/i;
  for (let attempt = 0; ; attempt++) {
    const cwd = fs.mkdtempSync(path.join(os.tmpdir(), 'bb-ergo-'));
    try {
      let result;
      try {
        result = await promisify(execFile)(exe, ['chat', '--no-interactive', '--model', ergoModel, message],
          { cwd, windowsHide: true, timeout: 180000, encoding: 'utf8' });
      } catch (err) { result = err; }
      const detail = `${result.message ?? ''}\n${result.stderr ?? ''}\n${result.stdout ?? ''}`;
      if (result instanceof Error) {
        if (attempt < 5 && transient.test(detail)) {
          console.error(`Kiro transport throttled; retry ${attempt + 1}/5 after backoff.`);
          await new Promise((resolve) => setTimeout(resolve, 180000 * (attempt + 1)));
          continue;
        }
        throw result;
      }
      if (transient.test(detail)) throw Error('Kiro transport failure. Resume later.');
      return parseErgo(result.stdout, result.stderr);
    } finally { fs.rmSync(cwd, { force: true, recursive: true }); }
  }
}

async function main() {
  const args = process.argv.slice(2);
  let limit = Infinity;
  if (args.at(-2) === '--limit') {
    limit = Number(args.splice(-2)[1]);
    if (!Number.isSafeInteger(limit) || limit < 1) throw Error(usage);
  }
  const [model, file, exe, folder, device = 'none'] = args;
  const remote = model === 'ergo';
  if (!models.includes(model) || !file || (remote ? args.length !== 2 :
    ![4, 5].includes(args.length) || !/^(Vulkan\d+|CUDA\d+|none)$/.test(device))) throw Error(usage);
  const weightsFile = remote ? null : path.resolve(folder, `${model}.gguf`);
  const runtime = remote ? { model: ergoModel } : {
    model: await hash(weightsFile), binary: await hash(exe), device, node: process.version, platform: process.platform,
  };
  if (!remote && runtime.model !== weights[model].sha256) throw Error(`Unexpected ${model} weight digest.`);
  const plan = schedule(await prepare(), model);
  fs.mkdirSync(path.dirname(path.resolve(file)), { recursive: true });
  const done = fs.existsSync(file) ? readLog(file) : [];
  validate(done, plan, runtime, true);
  if (done.length === plan.length) return console.log(`${model} already complete.`);
  const end = Math.min(plan.length, done.length + limit);
  async function run(complete) {
    for (let i = done.length; i < end; i++) {
      const { meta, message } = plan[i];
      const start = performance.now();
      const response = await complete(message);
      const row = { meta, runtime, ...response, ms: Math.round(performance.now() - start) };
      fs.appendFileSync(file, JSON.stringify(row) + '\n');
      if ((i + 1) % 20 === 0 || i + 1 === end) console.log(`${model}: ${i + 1}/${plan.length}`);
    }
  }
  if (remote) {
    await run(askErgo);
  } else {
    await serve(path.resolve(exe), weightsFile, device, (complete) => run(async (message) => {
      const [letter] = await complete(message);
      return { letter };
    }), generation);
  }
}

if (isMain(import.meta.url)) main().catch((err) => { console.error(err.message); process.exitCode = 1; });
