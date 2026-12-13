#!/usr/bin/env node
// Run raw, constrained completions on two local GGUF models. No tool use or agent sessions.
import fs from 'node:fs';
import { createHash, randomInt, randomUUID } from 'node:crypto';
import { spawn } from 'node:child_process';
import { once } from 'node:events';

export async function hash(file) {
  const h = createHash('sha256');
  for await (const chunk of fs.createReadStream(file)) h.update(chunk);
  return h.digest('hex');
}

export async function serve(binary, model, device, fn, generation) {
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
