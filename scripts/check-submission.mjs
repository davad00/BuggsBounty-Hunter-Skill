#!/usr/bin/env node
// Freezes and checks the vendor package. This script never sends anything. It has no network or mail code.
// Usage:
//   node scripts/check-submission.mjs <finding-dir>                    prepare check (default, read-only)
//   node scripts/check-submission.mjs <finding-dir> --freeze           copy REPORT.md, evidence/, harness/ into submission/ with hashes
//   node scripts/check-submission.mjs <finding-dir> --send-check       what must hold before a human-approved send (read-only)
//   node scripts/check-submission.mjs <finding-dir> --record-sent <message-id>
//        writes submission/SEND.lock after a send that already happened. Refused unless send-check passes.
// The package contains only REPORT.md, evidence/ and harness/. internal/ is never copied.
import fs from 'node:fs';
import path from 'node:path';
import * as Y from './lib/yaml-lite.mjs';
import { sha256File, walk, relPosix, isMain } from './lib/util.mjs';
import { scanTree } from './scan-secrets.mjs';

const ALLOWED_TOP = ['REPORT.md', 'MANIFEST.yaml', 'APPROVAL.yaml', 'SEND.lock', 'evidence', 'harness'];
const SUB = (dir) => path.join(dir, 'submission');

function ownId(dir) {
  return Y.read(path.join(dir, 'finding.yaml')).id;
}

function allowList(dir) {
  const f = Y.read(path.join(dir, 'finding.yaml'));
  return Array.isArray(f.redaction?.allow) ? f.redaction.allow : [];
}

export function freeze(dir) {
  const sub = SUB(dir);
  const report = path.join(dir, 'REPORT.md');
  if (!fs.existsSync(report)) throw new Error('REPORT.md is missing');
  if (fs.existsSync(path.join(sub, 'SEND.lock'))) throw new Error('a send is already recorded (submission/SEND.lock). Do not refreeze a sent package.');
  if (fs.existsSync(path.join(sub, 'APPROVAL.yaml'))) {
    throw new Error('submission/APPROVAL.yaml exists. Approvals apply to one package hash: move it aside and get a new approval for the new package.');
  }
  fs.rmSync(sub, { recursive: true, force: true });
  fs.mkdirSync(sub, { recursive: true });
  fs.copyFileSync(report, path.join(sub, 'REPORT.md'));
  for (const d of ['evidence', 'harness']) {
    if (fs.existsSync(path.join(dir, d))) fs.cpSync(path.join(dir, d), path.join(sub, d), { recursive: true });
  }
  const files = walk(sub).map((p) => ({ path: relPosix(sub, p), sha256: sha256File(p) }));
  Y.write(path.join(sub, 'MANIFEST.yaml'), {
    schema: 1,
    finding_id: ownId(dir),
    frozen_at: new Date().toISOString(),
    report_sha256: sha256File(path.join(sub, 'REPORT.md')),
    files,
  });
  return files.length;
}

// Read-only. Returns { ok, problems[] }.
export function checkPackage(dir) {
  const problems = [];
  const sub = SUB(dir);
  const mf = path.join(sub, 'MANIFEST.yaml');
  if (!fs.existsSync(mf)) return { ok: false, problems: ['submission/MANIFEST.yaml is missing: run --freeze'] };
  const m = Y.read(mf);
  const own = ownId(dir);
  if (m.finding_id !== own) problems.push(`package belongs to ${m.finding_id}, not ${own}`);
  const listed = new Set((m.files ?? []).map((x) => x.path));
  for (const e of m.files ?? []) {
    const p = path.join(sub, e.path);
    if (!fs.existsSync(p)) problems.push(`package file missing: ${e.path}`);
    else if (sha256File(p) !== e.sha256) problems.push(`package file changed after freeze: ${e.path}`);
  }
  for (const file of walk(sub)) {
    const rel = relPosix(sub, file);
    if (rel === 'MANIFEST.yaml' || rel === 'APPROVAL.yaml' || rel === 'SEND.lock') continue;
    if (!ALLOWED_TOP.includes(rel.split('/')[0])) problems.push(`not allowed in the package: ${rel}`);
    else if (!listed.has(rel)) problems.push(`not in the package manifest: ${rel}`);
  }
  const rootReport = path.join(dir, 'REPORT.md');
  if (!fs.existsSync(rootReport)) problems.push('REPORT.md is missing from the finding');
  else if (sha256File(rootReport) !== m.report_sha256) problems.push('REPORT.md changed after freeze: refreeze and get a new approval');

  // Control records are not vendor content. APPROVAL.yaml names the recipient on purpose.
  const control = (rel) => rel === 'MANIFEST.yaml' || rel === 'APPROVAL.yaml' || rel === 'SEND.lock';
  for (const h of scanTree(sub, { allow: allowList(dir), skip: control })) {
    problems.push(`${h.kind} in package at ${h.file}:${h.line} (${h.sample})`);
  }
  const idPattern = /\bBB-[A-Za-z0-9][A-Za-z0-9-]*/g;
  for (const file of walk(sub)) {
    let text;
    try {
      text = fs.readFileSync(file, 'utf8');
    } catch {
      continue;
    }
    for (const id of new Set(text.match(idPattern) ?? [])) {
      if (id !== own) problems.push(`${relPosix(sub, file)} references another finding (${id}). Keep unrelated findings out of the package.`);
    }
  }
  return { ok: problems.length === 0, problems };
}

// Read-only. What must hold before a human-approved send. Returns { ok, problems[] }.
export function sendCheck(dir) {
  const all = [...checkPackage(dir).problems];
  const sub = SUB(dir);
  if (fs.existsSync(path.join(sub, 'SEND.lock'))) all.push('submission/SEND.lock exists: a send is already recorded. Do not send again.');
  const af = path.join(sub, 'APPROVAL.yaml');
  if (!fs.existsSync(af)) {
    all.push('submission/APPROVAL.yaml is missing: a human must approve this exact package first.');
  } else {
    const a = Y.read(af);
    for (const field of ['report_id', 'report_sha256', 'recipient', 'subject', 'approved_by', 'approved_at']) {
      if (!a[field]) all.push(`APPROVAL.yaml is missing ${field}`);
    }
    if (a.report_id && a.report_id !== ownId(dir)) all.push(`APPROVAL.yaml is for ${a.report_id}, not ${ownId(dir)}`);
    const mf = path.join(sub, 'MANIFEST.yaml');
    if (fs.existsSync(mf) && a.report_sha256 !== Y.read(mf).report_sha256) {
      all.push('APPROVAL.yaml approves a different report hash: get a new approval for the frozen package');
    }
  }
  return { ok: all.length === 0, problems: all };
}

// Writes SEND.lock. Does not send. The caller sends the message, then records its ID here.
export function recordSent(dir, messageId) {
  if (!messageId || !String(messageId).trim()) throw new Error('--record-sent needs the message ID');
  const check = sendCheck(dir);
  if (!check.ok) throw new Error(`send-check failed:\n  ${check.problems.join('\n  ')}`);
  const a = Y.read(path.join(SUB(dir), 'APPROVAL.yaml'));
  const m = Y.read(path.join(SUB(dir), 'MANIFEST.yaml'));
  const lock = {
    message_id: String(messageId),
    sent_at: new Date().toISOString(),
    recipient: a.recipient,
    subject: a.subject,
    report_sha256: m.report_sha256,
  };
  Y.write(path.join(SUB(dir), 'SEND.lock'), lock);
  return lock;
}

if (isMain(import.meta.url)) {
  const args = process.argv.slice(2);
  const dir = path.resolve(args[0] ?? '.');
  const flag = (n) => args.includes(`--${n}`);
  try {
    if (flag('freeze')) {
      const n = freeze(dir);
      console.log(`froze ${n} files into submission/`);
    }
    if (flag('record-sent')) {
      const lock = recordSent(dir, args[args.indexOf('--record-sent') + 1]);
      console.log(`recorded send: ${lock.message_id} at ${lock.sent_at}`);
      process.exit(0);
    }
    const result = flag('send-check') ? sendCheck(dir) : checkPackage(dir);
    console.log(result.ok ? (flag('send-check') ? 'send_check_pass (nothing was sent)' : 'package_verified') : result.problems.join('\n'));
    process.exit(result.ok ? 0 : 1);
  } catch (err) {
    console.error(err.message);
    process.exit(1);
  }
}
