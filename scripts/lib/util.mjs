import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';
import { fileURLToPath } from 'node:url';

export const sha256 = (buf) => crypto.createHash('sha256').update(buf).digest('hex');

export const sha256File = (file) => sha256(fs.readFileSync(file));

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
  return Boolean(process.argv[1]) && path.resolve(process.argv[1]) === fileURLToPath(metaUrl);
}

export function copyTree(src, dst) {
  fs.mkdirSync(dst, { recursive: true });
  fs.cpSync(src, dst, { recursive: true });
}
