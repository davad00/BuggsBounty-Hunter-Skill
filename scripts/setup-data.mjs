#!/usr/bin/env node
// Download and build the prior-art data locally (not redistributed in this repo).
// Usage: node scripts/setup-data.mjs [--h1-only | --dataset-only]
// Needs Node 18+, tar (built into Windows 10+, macOS and Linux) and internet access. Writes into references/data/.
//   - h1.csv   from github.com/reddelexc/hackerone-reports (data.csv)
//   - dataset  from huggingface.co/datasets/0xn0cta/bugbounty-hunter-v1 (3 parquet splits)
import { execFileSync } from 'child_process';
import fs from 'fs';
import os from 'os';
import path from 'path';
import { fileURLToPath } from 'url';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const rebuild = path.join(root, 'scripts', 'rebuild');
const h1Only = process.argv.includes('--h1-only');
const dsOnly = process.argv.includes('--dataset-only');
const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'bb-data-'));
const run = (cmd, args) => execFileSync(cmd, args, { cwd: tmp, stdio: 'inherit', });

try {
  fs.mkdirSync(path.join(root, 'references', 'data'), { recursive: true });
  if (!dsOnly) {
    console.log('Downloading HackerOne reports CSV ...');
    const r = await fetch('https://raw.githubusercontent.com/reddelexc/hackerone-reports/master/data.csv');
    if (!r.ok) throw new Error('h1 csv download failed: HTTP ' + r.status);
    fs.writeFileSync(path.join(tmp, 'h1.csv'), Buffer.from(await r.arrayBuffer()));
    run('node', [path.join(rebuild, 'h1.mjs')]);
  }
  if (!h1Only) {
    console.log('Fetching hyparquet (parquet reader) from the npm registry ...');
    const meta = await (await fetch('https://registry.npmjs.org/hyparquet/latest')).json();
    const tgz = path.join(tmp, 'hyparquet.tgz');
    fs.writeFileSync(tgz, Buffer.from(await (await fetch(meta.dist.tarball)).arrayBuffer()));
    const pkgDir = path.join(tmp, 'node_modules', 'hyparquet');
    fs.mkdirSync(pkgDir, { recursive: true });
    run('tar', ['-xzf', tgz, '-C', pkgDir, '--strip-components=1']);
    fs.writeFileSync(path.join(tmp, 'package.json'), '{"name":"bb-data","private":true,"type":"module"}');
    fs.copyFileSync(path.join(rebuild, 'fetch-dataset.mjs'), path.join(tmp, 'fetch-dataset.mjs'));
    console.log('Downloading bugbounty-hunter-v1 (about 70 MB) ...');
    run('node', ['fetch-dataset.mjs']);
    run('node', [path.join(rebuild, 'build.mjs')]);
  }
  console.log('\nDone. Data written to references/data/. Try: node scripts/search-h1.mjs "ssrf" --limit 5');
} finally {
  fs.rmSync(tmp, { recursive: true, force: true });
}
