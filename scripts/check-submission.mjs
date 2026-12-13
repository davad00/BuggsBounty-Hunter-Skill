#!/usr/bin/env node
// Local checks and post-delivery bookkeeping only. No delivery capability.
import fs from 'node:fs';
import path from 'node:path';
import * as Y from './lib/yaml-lite.mjs';
import { atomicWrite, isMain, regularFile } from './lib/util.mjs';
import { checkPackage, delivery, freezeContent } from './lib/package.mjs';
import { lintFinding } from './lint-finding.mjs';
import { readJSON, reviewReadiness, verifyReview } from './review.mjs';
import { noteProgress, resume } from './session.mjs';

export { checkPackage };

export function freeze(dir) {
  const lint = lintFinding(dir);
  if (lint.problems.length || lint.computed !== 'lint_clean') {
    throw Error(`Freeze requires lint_clean. ${[...lint.problems.map((p) => p.msg), ...lint.warnings].join(' ')}`);
  }
  const issues = reviewReadiness(dir, Y.read(regularFile(dir, 'finding.yaml')));
  if (fs.existsSync(path.join(dir, 'internal', 'session.yaml')) && resume(dir).blockers.length) {
    issues.push('Resolve open session blockers before freezing.');
  }
  if (issues.length) throw Error(`Review preflight failed: ${issues.join(' ')}`);
  const manifest = freezeContent(dir);
  noteProgress(dir, 'freeze', {
    mode: 'PACKAGE', done: `Frozen ${manifest.package_sha256}`, next: 'Prepare the independent review packet.',
  });
  return manifest;
}

export function approvalDigest(dir) {
  const pk = checkPackage(dir);
  if (!pk.ok) throw Error(pk.problems.join('\n'));
  const { approval_sha256 } = delivery(dir, pk.package_sha256);
  return { package_sha256: pk.package_sha256, approval_sha256 };
}

export async function sendCheck(dir, card) {
  const lint = lintFinding(dir);
  const problems = lint.problems.map((p) => p.msg);
  const file = (name) => path.join(dir, 'submission', name);
  if (fs.existsSync(file('SEND.lock'))) problems.push('submission/SEND.lock exists: a send is already recorded.');
  if (!fs.existsSync(file('APPROVAL.yaml'))) problems.push('submission/APPROVAL.yaml is missing: explicit human approval required.');
  if (lint.computed !== 'human_verified') problems.push('Checks must reach human_verified.');
  try {
    const f = Y.read(regularFile(dir, 'finding.yaml'));
    if (fs.existsSync(path.join(dir, 'internal', 'session.yaml')) && resume(dir).blockers.length) {
      problems.push('Resolve open session blockers before handoff.');
    }
    if (f.status?.report !== 'human_verified' || f.status?.submission !== 'approved') {
      problems.push('Expected report: human_verified and submission: approved.');
    }
    if (['lead', 'killed', 'dormant'].includes(f.status?.research)) problems.push('Unresolved or dismissed research is not ready.');
    if (!problems.length) {
      const review = await verifyReview(dir, card);
      const approval = Y.read(regularFile(dir, 'submission/APPROVAL.yaml'));
      if (Date.parse(f.explanation.verified_at) < Date.parse(review.at)) problems.push('Explanation verification predates the signed review.');
      if (Date.parse(approval.approved_at) < Date.parse(review.at)) problems.push('Approval predates the signed review.');
      if (f.explanation.verified_by !== review.reviewer) problems.push('Explanation reviewer must match the trusted signed reviewer.');
    }
  } catch (err) { problems.push(err.message); }
  return { ok: problems.length === 0, problems };
}

export async function recordSent(dir, messageId, card) {
  if (typeof messageId !== 'string' || !messageId.trim() || /[\x00-\x1f]/.test(messageId)) throw Error('--record-sent needs the message ID');
  const check = await sendCheck(dir, card);
  if (!check.ok) throw Error(`send-check failed:\n  ${check.problems.join('\n  ')}`);
  const a = Y.read(regularFile(dir, 'submission/APPROVAL.yaml'));
  const file = regularFile(dir, 'finding.yaml');
  const f = Y.read(file);
  const lock = {
    message_id: messageId, sent_at: new Date().toISOString(), report_id: f.id,
    recipient: a.recipient, subject: a.subject, package_sha256: a.package_sha256, approval_sha256: a.approval_sha256,
  };
  fs.writeFileSync(path.join(dir, 'submission', 'SEND.lock'), Y.stringify(lock), { flag: 'wx', mode: 0o600 });
  f.status.submission = 'sent';
  try { atomicWrite(file, Y.stringify(f)); }
  catch (err) { throw Error(`Send recorded. Reconcile finding.yaml with SEND.lock manually: ${err.message}`); }
  noteProgress(dir, 'sent', { done: 'Recorded external delivery', next: 'Record follow-up privately.' });
  return lock;
}

if (isMain(import.meta.url)) {
  const [input, flag, ...args] = process.argv.slice(2);
  try {
    if (!input) throw Error('Usage: check-submission.mjs <dir> [--freeze | --approval-digest | --send-check <card> | --record-sent <id> <card>]');
    const dir = path.resolve(input);
    if (flag === '--freeze' && !args.length) {
      const m = freeze(dir);
      console.log(`package_verified ${m.files.length} files; package_sha256: ${m.package_sha256}`);
    } else if (flag === '--approval-digest' && !args.length) {
      console.log(Y.stringify(approvalDigest(dir)).trimEnd());
    } else if (flag === '--record-sent' && args.length === 2) {
      const lock = await recordSent(dir, args[0], readJSON(args[1]));
      console.log(`Recorded external delivery at ${lock.sent_at}`);
    } else if (!flag || (flag === '--send-check' && args.length === 1)) {
      const result = flag ? await sendCheck(dir, readJSON(args[0])) : checkPackage(dir);
      console.log(result.ok ? (flag ? 'send_check_pass (nothing was sent)' : 'package_verified') : result.problems.join('\n'));
      if (!result.ok) process.exitCode = 1;
    } else throw Error('Choose one operation. Both --send-check and --record-sent require a trusted public card as the last argument.');
  } catch (err) { console.error(err.message); process.exitCode = 1; }
}
