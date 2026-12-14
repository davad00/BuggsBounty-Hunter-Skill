#!/usr/bin/env node
// Runs the A/B protocol with Amazon Ergo through Kiro CLI instead of the local GGUF models.
// Calls are serial. Each call is a fresh Kiro chat session. Resumes from the --out file.
// Usage: node benchmark/ab/ergo/run.mjs --out <results.jsonl> [--limit N]
// Environment: KIRO_CLI overrides the kiro-cli executable (default: kiro-cli on PATH).
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { spawn } from 'node:child_process';
import { fileURLToPath, pathToFileURL } from 'node:url';

const REPO = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../../..');
const KIRO = process.env.KIRO_CLI || 'kiro-cli';
const MODEL = 'amazon-ergo';
const EMPTY = path.join(os.tmpdir(), 'bb-ergo-empty');
const TIMEOUT_MS = 180000;
const MAX_TRANSPORT_RETRIES = 3;

const args = process.argv.slice(2);
const outIdx = args.indexOf('--out');
const limitIdx = args.indexOf('--limit');
const out = outIdx >= 0 ? args[outIdx + 1] : null;
const limit = limitIdx >= 0 ? Number(args[limitIdx + 1]) : Infinity;
if (!out) throw Error('Usage: node benchmark/ab/ergo/run.mjs --out <results.jsonl> [--limit N]');

const { trial, prompt, order, advisoryFor } = await import(pathToFileURL(path.join(REPO, 'benchmark/ab/protocol.mjs')).href);
const textLog = JSON.parse(fs.readFileSync(path.join(REPO, 'benchmark/ab/runs/text.json'), 'utf8'));
const guidance = advisoryFor(textLog);

fs.mkdirSync(EMPTY, { recursive: true });
fs.mkdirSync(path.dirname(path.resolve(out)), { recursive: true });

// The protocol builds ChatML text for llama.cpp. Kiro takes plain messages, so the system and
// user blocks are joined in order and the assistant header is dropped.
function plain(chatml) {
  return [...chatml.matchAll(/<\|im_start\|>(\w+)\n([\s\S]*?)<\|im_end\|>/g)].map((m) => m[2]).join('\n\n');
}

const shared = 'Do not use any tools or read any files. Answer from the text below only.\n\n';

function ask(message) {
  return new Promise((resolve) => {
    const child = spawn(KIRO, ['chat', '--no-interactive', '--model', MODEL, '--trust-all-tools', message],
      { cwd: EMPTY, windowsHide: true, stdio: ['ignore', 'pipe', 'pipe'] });
    let stdout = '';
    let stderr = '';
    child.stdout.on('data', (d) => { stdout += d; });
    child.stderr.on('data', (d) => { stderr += d; });
    const timer = setTimeout(() => child.kill(), TIMEOUT_MS);
    child.on('close', (code) => { clearTimeout(timer); resolve({ code, stdout, stderr }); });
    child.on('error', (err) => { clearTimeout(timer); resolve({ code: -1, stdout, stderr: String(err) }); });
  });
}

// Returns 'A', 'B' or '?'. Only a final line that is exactly one letter counts.
function letterFrom(text) {
  const lines = text.split(/\r?\n/).map((l) => l.trim()).filter(Boolean);
  const last = lines.at(-1) ?? '';
  const m = last.match(/^[*_`"'(\[]*([AB])[*_`"')\].]*$/);
  return m ? m[1] : '?';
}

const done = new Set();
if (fs.existsSync(out)) {
  for (const line of fs.readFileSync(out, 'utf8').split('\n').filter(Boolean)) {
    const r = JSON.parse(line);
    done.add(`${r.round}|${r.condition}|${r.id}`);
  }
}

let count = 0;
for (const round of [0, 1]) {
  for (const condition of order('ergo', round)) {
    for (const item of trial(round).slice(0, limit)) {
      const key = `${round}|${condition}|${item.id}`;
      if (done.has(key)) continue;
      const message = shared + plain(prompt(condition, item, guidance));
      const t0 = Date.now();
      let res = null;
      for (let attempt = 0; attempt <= MAX_TRANSPORT_RETRIES; attempt++) {
        res = await ask(message);
        const failed = res.code !== 0 || /ClientThrottleError|THROTTLING|UsageLimit|timed out/i.test(res.stderr);
        if (!failed) break;
        if (attempt < MAX_TRANSPORT_RETRIES) await new Promise((r) => setTimeout(r, 60000 * (attempt + 1)));
      }
      const letter = res.code === 0 ? letterFrom(res.stdout) : '?';
      const row = {
        round, condition, id: item.id, flip: item.flip, letter,
        ms: Date.now() - t0, exit: res.code, raw: res.stdout.slice(-400), err: res.stderr.slice(-300),
      };
      fs.appendFileSync(out, JSON.stringify(row) + '\n');
      done.add(key);
      count++;
      console.log(`${count} round ${round + 1} ${condition} ${item.id} -> ${letter} (${(row.ms / 1000).toFixed(1)}s)`);
    }
  }
}
console.log('done');
