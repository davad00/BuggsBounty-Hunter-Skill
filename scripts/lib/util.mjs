import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';
import { fileURLToPath } from 'node:url';

export const sha256 = (buf) => crypto.createHash('sha256').update(buf).digest('hex');

export const sha256File = (file) => sha256(fs.readFileSync(file));

// Hash records independently of YAML key order. Array order is significant.
export function digest(value) {
  return sha256(JSON.stringify(value, (_, v) =>
    v && typeof v === 'object' && !Array.isArray(v)
      ? Object.fromEntries(Object.keys(v).sort().map((k) => [k, v[k]]))
      : v));
}

export function atomicWrite(file, text) {
  const tmp = `${file}.${crypto.randomUUID()}.tmp`;
  try {
    fs.writeFileSync(tmp, text, { flag: 'wx', mode: 0o600 });
    fs.renameSync(tmp, file);
  } finally {
    fs.rmSync(tmp, { force: true });
  }
}

// A manifest names files, never arbitrary filesystem paths or symlinks.
export function regularFile(dir, rel) {
  if (typeof rel !== 'string' || /[\\:\x00-\x1f]/.test(rel)) throw Error('Invalid file path');
  let p = dir;
  for (const part of rel.split('/')) {
    if (!part || part === '.' || part === '..') throw Error(`Invalid relative path: ${rel}`);
    p = path.join(p, part);
    if (fs.lstatSync(p).isSymbolicLink()) throw Error(`Link not allowed: ${rel}`);
  }
  if (!fs.lstatSync(p).isFile()) throw Error(`Expected a regular file: ${rel}`);
  return p;
}

export function textFile(file) {
  if (fs.statSync(file).size > 5 * 1024 * 1024) throw Error('Text exceeds 5 MiB');
  const text = new TextDecoder('utf-8', { fatal: true }).decode(fs.readFileSync(file));
  if (text.includes('\0')) throw Error('Expected UTF-8 text');
  return text;
}

// Recursively list files under dir. Symlinks are not followed.
export function walk(dir, keep = () => true) {
  const out = [];
  if (!fs.existsSync(dir)) return out;
  for (const e of fs.readdirSync(dir, { withFileTypes: true })) {
    const p = path.join(dir, e.name);
    if (e.isDirectory()) out.push(...walk(p, keep));
    else if (e.isFile() && keep(p)) out.push(p);
  }
  return out;
}

export const relPosix = (base, file) => path.relative(base, file).split(path.sep).join('/');

// True when this module is the entry point (works under Node and Bun).
export function isMain(metaUrl) {
  if (!process.argv[1]) return false;
  const entry = path.resolve(process.argv[1]);
  const module = fileURLToPath(metaUrl);
  if (entry === module) return true;
  // Skill installers commonly symlink the folder, while Node resolves import.meta.url.
  try { return fs.realpathSync.native(entry) === fs.realpathSync.native(module); }
  catch { return false; }
}

export function copyTree(src, dst) {
  fs.mkdirSync(dst, { recursive: true });
  fs.cpSync(src, dst, { recursive: true });
}
