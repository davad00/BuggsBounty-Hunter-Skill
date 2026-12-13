#!/usr/bin/env node
// Explicit one-time setup only. Record contents are never sent to the download endpoints.
import fs from 'node:fs';
import path from 'node:path';
import { execFileSync } from 'node:child_process';
import { randomUUID } from 'node:crypto';
import { pipeline } from 'node:stream/promises';
import { assets, home, model, python, revision, verifyAsset } from './lib/semantic.mjs';

async function download([name, source, expected]) {
  const file = path.join(home, name);
  if (fs.existsSync(file)) return verifyAsset(file, expected);
  const temp = `${file}.${randomUUID()}.partial`;
  try {
    const response = await fetch(`https://huggingface.co/${model}/resolve/${revision}/${source}?download=true`);
    if (!response.ok) throw Error(`${source}: HTTP ${response.status}`);
    await pipeline(response.body, fs.createWriteStream(temp, { flags: 'wx', mode: 0o600 }));
    await verifyAsset(temp, expected);
    fs.renameSync(temp, file);
  } finally { fs.rmSync(temp, { force: true }); }
}

try {
  if (process.argv.length !== 2) throw Error('Usage: node scripts/setup-semantic.mjs');
  fs.mkdirSync(home, { recursive: true, mode: 0o700 });
  const uv = (...args) => execFileSync('uv', args, { stdio: 'inherit', env: { ...process.env, UV_HTTP_TIMEOUT: '300' } });
  if (!fs.existsSync(python)) uv('venv', '--python', '3.12', '--no-project', path.join(home, 'python'));
  uv('pip', 'install', '--python', python, '--only-binary', ':all:', 'numpy==2.2.6', 'onnxruntime==1.22.1', 'tokenizers==0.21.4', 'flatbuffers==25.2.10');
  await Promise.all(assets.map(download));
  console.log(`Verified ${model} at ${revision}. Offline text review ready.`);
} catch (err) { console.error(err.message); process.exitCode = 1; }
