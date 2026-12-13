#!/usr/bin/env node
// Private, resumable progress for a local review. Never a source of approval.
import fs from 'node:fs';
import path from 'node:path';
import * as Y from './lib/yaml-lite.mjs';
import { atomicWrite, digest, isMain, regularFile, sha256File } from './lib/util.mjs';
import { ENUMS } from './lib/enums.mjs';
import { scanText } from './scan-secrets.mjs';

const events = ['start', 'evidence', 'claim', 'state', 'review', 'blocker', 'interrupt', 'freeze', 'sent'];
const sessionPath = (dir) => path.join(dir, 'internal', 'session.yaml');

function snapshot(dir) {
  const f = Y.read(regularFile(dir, 'finding.yaml'));
  const refs = ['REPORT.md', 'evidence/MANIFEST.yaml', 'internal/delivery.yaml', 'submission/MANIFEST.yaml', 'submission/APPROVAL.yaml', 'submission/SEND.lock'];
  const hashes = refs.map((p) => fs.existsSync(path.join(dir, p)) ? sha256File(regularFile(dir, p)) : null);
  return { finding_id: f.id, status: f.status, unknowns: f.unknowns ?? [], source_digest: digest([f, hashes]) };
}

function previous(dir, id) {
  if (!fs.existsSync(sessionPath(dir))) return null;
  const s = Y.read(regularFile(dir, 'internal/session.yaml'));
  if (s.schema !== 1 || s.finding_id !== id || !Array.isArray(s.completed) || !Array.isArray(s.blockers)) {
    throw Error('Invalid session or finding ID mismatch. Inspect internal/session.yaml.');
  }
  return s;
}

export function resume(dir) {
  const now = snapshot(dir);
  const s = previous(dir, now.finding_id);
  if (!s) throw Error('No checkpoint yet. Start with session.mjs checkpoint <dir> start --mode REVIEW.');
  return { ...s, current_status: now.status, stale: s.source_digest !== now.source_digest };
}

export function checkpoint(dir, event, options = {}) {
  if (!events.includes(event)) throw Error(`Choose an event: ${events.join(', ')}`);
  const now = snapshot(dir);
  const old = previous(dir, now.finding_id);
  const mode = options.mode ?? old?.mode ?? 'REVIEW';
  if (!ENUMS.modes.includes(mode)) throw Error(`Unknown mode. Choose ${ENUMS.modes.join(', ')}`);
  for (const value of Object.values(options)) {
    if (typeof value !== 'string' || !value.trim() || value.length > 500 || scanText(value).length) {
      throw Error('Use short, redacted checkpoint text.');
    }
  }
  const blockers = new Set(old?.blockers ?? []);
  const completed = new Set(old?.completed ?? []);
  if (options.resolve && !blockers.delete(options.resolve)) throw Error('Unknown blocker to resolve.');
  if (options.blocker) blockers.add(options.blocker);
  if (options.done) completed.add(options.done);
  const s = {
    schema: 1, ...now, mode, event, saved_at: new Date().toISOString(),
    completed: [...completed], blockers: [...blockers],
    next: options.next ?? old?.next ?? 'Review the supplied records and outstanding questions.',
  };
  const parent = path.dirname(sessionPath(dir));
  fs.mkdirSync(parent, { recursive: true, mode: 0o700 });
  if (fs.lstatSync(parent).isSymbolicLink()) throw Error('internal/ cannot be a link.');
  atomicWrite(sessionPath(dir), Y.stringify(s));
  return s;
}

// A secondary checkpoint failure must not misrepresent a completed write as a failed operation.
export function noteProgress(dir, event, options) {
  if (!fs.existsSync(path.join(dir, 'finding.yaml'))) return;
  try { checkpoint(dir, event, options); }
  catch (err) { console.warn(`Saved ${event}, but checkpoint failed: ${err.message}`); }
}

if (isMain(import.meta.url)) {
  try {
    const [command, dir, event, ...args] = process.argv.slice(2);
    if (command === 'resume' && dir && !event) {
      const s = resume(dir);
      console.log(JSON.stringify(s, null, 2));
      if (s.stale) process.exitCode = 1;
    } else if (command === 'checkpoint' && dir && event) {
      const opts = {};
      for (let i = 0; i < args.length; i += 2) {
        if (!/^--(mode|done|next|blocker|resolve)$/.test(args[i]) || !args[i + 1]) throw Error('Invalid checkpoint option.');
        opts[args[i].slice(2)] = args[i + 1];
      }
      console.log(JSON.stringify(checkpoint(path.resolve(dir), event, opts), null, 2));
    } else throw Error('Usage: session.mjs resume <dir> | checkpoint <dir> <event> [--mode MODE] [--done text] [--next text] [--blocker text] [--resolve text]');
  } catch (err) { console.error(err.message); process.exitCode = 2; }
}
