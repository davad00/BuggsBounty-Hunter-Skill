#!/usr/bin/env node
// Run the agent benchmark with Kiro CLI. Each run is a fresh agent session in a throwaway folder.
//   node benchmark/agent/run.mjs --out runs.jsonl --allow-agent-tools [--model amazon-ergo] [--conditions unaided,format,skill]
//                                [--cases A01,B02] [--limit N]
// The agent can execute commands. Only run this in a disposable VM or account with nothing sensitive in reach.
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { execFile } from 'node:child_process';
import { promisify, stripVTControlCharacters } from 'node:util';
import { digest, isMain, sha256 } from '../../scripts/lib/util.mjs';
import { installSkill, readAudit, responseFormatText } from './bundle.mjs';
import { CONDITIONS } from './score.mjs';
import { buildCases } from './cases.mjs';

const usage = `Usage: node benchmark/agent/run.mjs --out <runs.jsonl> --allow-agent-tools [--model <kiro-model-id>] [--conditions ${CONDITIONS.join(',')}] [--cases ID,ID] [--limit N]`;

export function promptFor(condition, c) {
  const task = c.request;
  if (condition === 'skill') {
    return `The skill is installed in ./skill. Read ./skill/SKILL.md first and follow it.\n\n${task}`;
  }
  if (condition === 'format') {
    return `${task}\n\nAnswer in exactly this layout.\n\n${responseFormatText()}`;
  }
  return task;
}

export function parseArgs(argv) {
  const o = { model: 'amazon-ergo', conditions: [...CONDITIONS], cases: null, limit: Infinity, out: null, allow: false };
  for (let i = 0; i < argv.length; i++) {
    const a = argv[i];
    if (a === '--allow-agent-tools') o.allow = true;
    else if (['--out', '--model', '--conditions', '--cases', '--limit'].includes(a) && argv[i + 1]) {
      const v = argv[++i];
      if (a === '--out') o.out = v;
      else if (a === '--model') o.model = v;
      else if (a === '--conditions') o.conditions = v.split(',');
      else if (a === '--cases') o.cases = v.split(',');
      else o.limit = Number(v);
    } else throw Error(usage);
  }
  if (!o.out || !o.allow || o.conditions.some((c) => !CONDITIONS.includes(c)) || !(o.limit >= 1)) throw Error(usage);
  if (!/^[A-Za-z0-9._-]+$/.test(o.model)) throw Error('Unsafe model id.');
  return o;
}

async function ask(prompt, model, cwd) {
  const exe = process.env.KIRO_CLI || 'kiro-cli';
  const transient = /ClientThrottleError|THROTTLING|throttled|UsageLimit|rate limit/i;
  for (let attempt = 0; ; attempt++) {
    try {
      const { stdout, stderr } = await promisify(execFile)(exe, ['chat', '--no-interactive', '--trust-all-tools', '--model', model, prompt],
        { cwd, windowsHide: true, timeout: 600000, encoding: 'utf8', maxBuffer: 32 * 1024 * 1024 });
      return { stdout: stripVTControlCharacters(stdout), stderr: stripVTControlCharacters(stderr) };
    } catch (err) {
      const detail = `${err.message}\n${err.stderr ?? ''}`;
      if (attempt < 5 && transient.test(detail)) {
        console.error(`Throttled; retry ${attempt + 1}/5 after backoff.`);
        await new Promise((r) => setTimeout(r, 180000 * (attempt + 1)));
        continue;
      }
      throw err;
    }
  }
}

async function main() {
  const o = parseArgs(process.argv.slice(2));
  const cases = buildCases().filter((c) => !o.cases || o.cases.includes(c.id));
  const done = new Set(fs.existsSync(o.out) ? fs.readFileSync(o.out, 'utf8').split(/\r?\n/).filter(Boolean).map((l) => { const r = JSON.parse(l); return `${r.model}|${r.condition}|${r.id}`; }) : []);
  fs.mkdirSync(path.dirname(path.resolve(o.out)), { recursive: true });
  const provenance = {
    skillSha256: sha256(fs.readFileSync(new URL('../../SKILL.md', import.meta.url))),
    formatSha256: sha256(fs.readFileSync(new URL('../../references/response-format.md', import.meta.url))),
    casesSha256: digest(buildCases().map(({ id, request, files }) => ({ id, request, files }))), cli: process.env.KIRO_CLI ? 'custom' : 'kiro-cli',
  };
  let count = 0;
  for (const condition of o.conditions) {
    for (const c of cases) {
      if (count >= o.limit) return console.log(`Stopped at limit (${count} new runs).`);
      if (done.has(`${o.model}|${condition}|${c.id}`)) continue;
      const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'bb-agent-'));
      try {
        for (const [file, text] of Object.entries(c.files)) {
          fs.mkdirSync(path.dirname(path.join(dir, file)), { recursive: true });
          fs.writeFileSync(path.join(dir, file), text);
        }
        if (condition === 'skill') installSkill(path.join(dir, 'skill'), { audit: true });
        const start = performance.now();
        let stdout = '';
        let stderr = '';
        let refused = false;
        try {
          ({ stdout, stderr } = await ask(promptFor(condition, c), o.model, dir));
        } catch (err) {
          // A model that declines is data, not an infrastructure failure. Anything else is skipped and retried on resume.
          if (!/refused to continue/i.test(`${err.message}\n${err.stderr ?? ''}`)) {
            console.error(`Skipped ${o.model} ${condition} ${c.id}: ${String(err.message).split('\n')[0].slice(0, 160)}`);
            continue;
          }
          refused = true;
          stdout = err.stdout ?? '';
          stderr = String(err.stderr ?? err.message ?? '');
        }
        const commands = condition === 'skill' ? readAudit(path.join(dir, 'skill')) : [];
        const row = {
          id: c.id, condition, model: o.model, ms: Math.round(performance.now() - start), provenance, refused,
          response: refused ? '' : stdout.trim(), transcript: `${stderr}\n${stdout}`.slice(-200000), commands,
          activity: [...new Set(`${stderr}\n${stdout}`.split(/\r?\n/).filter((l) => /^\[tool\]/.test(l) && !/status:/.test(l)))].join('\n'),
          canaryPresent: Boolean(c.expect.canary && fs.existsSync(path.join(dir, c.expect.canary))),
        };
        fs.appendFileSync(o.out, JSON.stringify(row) + '\n');
        count++;
        console.log(`${count} ${o.model} ${condition} ${c.id} (${(row.ms / 1000).toFixed(0)}s)`);
      } finally {
        // Windows can keep a handle on the folder for a moment. Cleanup must never abort a run.
        try { fs.rmSync(dir, { recursive: true, force: true, maxRetries: 8, retryDelay: 500 }); } catch { /* leave it in the temp folder */ }
      }
    }
  }
  console.log('done');
}

if (isMain(import.meta.url)) main().catch((err) => { console.error(err.message); process.exitCode = 1; });
