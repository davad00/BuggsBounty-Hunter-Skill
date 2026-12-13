#!/usr/bin/env node
// Project one frozen finding into the desk's versioned workspace and verify its signed decision.
import fs from 'node:fs';
import path from 'node:path';
import B from '../BuggsBounty-Review-v2/buggsbounty-review/scripts/core.js';
import * as Y from './lib/yaml-lite.mjs';
import { atomicWrite, isMain, regularFile, relPosix, textFile, walk } from './lib/util.mjs';
import { checkPackage, delivery } from './lib/package.mjs';
import { passage, reportSections } from './lib/claims.mjs';
import { lintFinding } from './lint-finding.mjs';
import { noteProgress } from './session.mjs';

export function readJSON(file) {
  if (!file || !fs.lstatSync(file).isFile() || fs.statSync(file).size > B.max) throw Error('Supply a regular JSON file up to 8 MiB.');
  return B.parse(new TextDecoder('utf-8', { fatal: true }).decode(fs.readFileSync(file)));
}

function severity(score) {
  return score >= 9 ? 'Critical' : score >= 7 ? 'High' : score >= 4 ? 'Medium' : score > 0 ? 'Low' : 'Unrated';
}

function composeWorkspace(content, f, card, d, packageHash) {
  const environment = f.target.environment;
  const policy = {
    project: f.program.name, author: d.author, recipient: d.recipient_label,
    assets: [f.target.name], environments: [environment], reviewer: card,
  };
  // Keep the actual destination private. The two digests bind the precise package and routing.
  const limits = [
    `Source finding revision: ${f.revision}`,
    ...f.unknowns, ...f.claims.flatMap((c) => c.limitations.map((s) => `${c.id}: ${s}`)),
    `Scope: ${f.program.scope_ref}`, `Package SHA-256: ${packageHash}`, `Approval SHA-256: ${d.approval_sha256}`,
  ].join('\n');
  const report = textFile(regularFile(content, 'REPORT.md'));
  const exhibits = [{ id: 'E1', source: 'REPORT.md', environment, text: report }];
  const claims = [];
  for (const c of f.claims) {
    if (!B.substantial(c.text)) throw Error(`${c.id}: provide a specific statement for independent review.`);
    for (const ref of c.evidence) {
      const { text, quote } = passage(content, ref);
      let exhibit = exhibits.find((x) => x.source === ref.path);
      if (!exhibit) {
        exhibit = { id: `E${exhibits.length + 1}`, source: ref.path, environment, text };
        exhibits.push(exhibit);
      }
      claims.push({
        text: `[${c.id}; ${c.classification}; ${c.confidence}; ${exhibit.id}:${ref.lines}] ${c.text}`,
        exhibit: exhibit.id, quote,
      });
    }
  }
  // Every shareable file must appear in the packet. Citation votes come first for applyDecision.
  const harness = path.join(content, 'harness');
  if (fs.existsSync(harness) && !fs.lstatSync(harness).isDirectory()) throw Error('Expected a regular harness directory.');
  const supplemental = ['evidence/MANIFEST.yaml', ...walk(harness).map((file) => relPosix(content, file)).sort()];
  for (const source of supplemental) {
    const text = textFile(regularFile(content, source));
    const id = `E${exhibits.length + 1}`;
    const quote = text.split(/\r?\n/).find((line) => line.length <= 1500 && B.substantial(line)) ?? text.slice(0, 1500);
    exhibits.push({ id, source, text, environment });
    claims.push({ text: `The attachment ${source} is relevant, accurately described and appropriate to share.`, exhibit: id, quote });
  }
  if (claims.length + 1 > 12) throw Error('The review desk allows 12 votes: one for each citation and text attachment, the evidence manifest and the report.');
  // An explicit final vote covers the report, including the interpretation of the cited passages.
  const summary = reportSections(report).sections.get('Summary').trim();
  const quote = summary.split('\n').find((line) => B.substantial(line));
  if (!quote) throw Error('Provide a substantive summary line for the report reviewer.');
  claims.push({ text: 'The report accurately states the supported conclusions and their limits.', exhibit: 'E1', quote });
  const record = {
    id: f.id, revision: 1, title: f.title, asset: f.target.name, environment,
    root: f.root_cause_id, severity: severity(f.cvss.score), limits, claims, exhibits,
  };
  return { format: 'bb.workspace/2', policy, items: [{ record, decision: null, notes: [] }] };
}

// Preflight the same exhibit projection on the draft. No reviewer key or recipient is required here.
export function reviewReadiness(dir, f) {
  try {
    const route = { author: 'Draft author', recipient_label: 'Draft recipient', approval_sha256: '0'.repeat(64) };
    const w = composeWorkspace(dir, f, null, route, '0'.repeat(64));
    return B.assess(w.policy, w.items[0].record).filter((e) => e.code !== 'reviewer').map((e) => e.message);
  } catch (err) { return [err.message]; }
}

export async function reviewWorkspace(dir, card) {
  if (!card) throw Error('Supply the independently trusted public reviewer card.');
  const lint = lintFinding(dir);
  if (lint.problems.length || !lint.flags.package_verified || !lint.flags.evidence_complete) {
    throw Error(`Review requires a clean frozen finding. ${lint.problems.map((p) => p.msg).join(' ')}`);
  }
  const f = Y.read(regularFile(dir, 'finding.yaml'));
  const pk = checkPackage(dir);
  if (!pk.ok) throw Error(pk.problems.join(' '));
  const d = delivery(dir, pk.package_sha256);
  const w = composeWorkspace(path.join(dir, 'submission', 'content'), f, card, d, pk.package_sha256);
  return B.validate(w);
}

export async function reviewPacket(dir, card) {
  const w = await reviewWorkspace(dir, card);
  return B.prepare(w, w.items[0].record.id);
}

const decisionFile = (packet) => `internal/reviews/${packet.digest}.json`;

async function verifiedOutcome(packet, decision) {
  const result = await B.verifyDecision(packet, decision);
  if (Date.parse(decision.at) > Date.now()) throw Error('Signed decision is in the future. Check the reviewer and local clocks.');
  return result;
}

export async function reviewResult(dir, card) {
  const packet = await reviewPacket(dir, card);
  if (!fs.existsSync(path.join(dir, decisionFile(packet)))) {
    return { result: 'Pending', digest: packet.digest };
  }
  const decision = readJSON(regularFile(dir, decisionFile(packet)));
  const result = await verifiedOutcome(packet, decision);
  return { result, digest: packet.digest, reviewer: card.name, at: decision.at };
}

export async function verifyReview(dir, card) {
  const review = await reviewResult(dir, card);
  if (review.result === 'Pending') throw Error('No independent signed decision for this exact packet, destination and trusted reviewer.');
  if (review.result !== 'Approved') throw Error('Reviewer returned this revision. Resolve the returned claims in a new revision.');
  return review;
}

export async function applyDecision(dir, card, decision) {
  const packet = await reviewPacket(dir, card);
  const result = await verifiedOutcome(packet, decision);
  const file = regularFile(dir, 'finding.yaml');
  const f = Y.read(file);
  if (f.status.submission !== 'unsubmitted' || fs.existsSync(path.join(dir, 'submission', 'APPROVAL.yaml'))) {
    throw Error('Cannot apply a new review after approval.');
  }
  const out = path.join(dir, decisionFile(packet));
  fs.mkdirSync(path.dirname(out), { recursive: true, mode: 0o700 });
  if (!fs.lstatSync(path.dirname(out)).isDirectory()) throw Error('Expected internal/reviews/ to be a directory.');
  fs.writeFileSync(out, JSON.stringify(decision), { flag: 'wx', mode: 0o600 });
  let index = 0;
  for (const c of f.claims) {
    const votes = decision.votes.slice(index, index + c.evidence.length);
    index += c.evidence.length;
    c.review_status = votes.every((v) => v.outcome === 'support') ? 'supported' : 'returned';
  }
  f.status.report = 'package_verified';
  atomicWrite(file, Y.stringify(f));
  noteProgress(dir, 'review', {
    done: `Review ${packet.digest}: ${result}`,
    next: result === 'Approved' ? 'Obtain independent explanation verification.' : 'Read the returned reasons and prepare a new revision.',
  });
  return result;
}

if (isMain(import.meta.url)) {
  try {
    const [cmd, dir, cardFile, arg] = process.argv.slice(2);
    if (!dir || !cardFile) throw Error('Usage: review.mjs workspace|prepare|apply|verify <dir> <trusted-public.json> [new-output.json | decision.json]');
    const card = readJSON(cardFile);
    if (cmd === 'apply') {
      const outcome = await applyDecision(dir, card, readJSON(arg));
      console.log(outcome);
      if (outcome !== 'Approved') process.exitCode = 1;
    } else if (cmd === 'verify') {
      console.log(JSON.stringify(await verifyReview(dir, card)));
    } else if (['workspace', 'prepare'].includes(cmd) && arg?.endsWith('.json')) {
      const workspace = await reviewWorkspace(dir, card);
      const packet = await B.prepare(workspace, workspace.items[0].record.id);
      fs.writeFileSync(arg, JSON.stringify(cmd === 'workspace' ? workspace : packet), { flag: 'wx', mode: 0o600 });
      console.log(`Created ${arg}; packet ${packet.digest}`);
    } else throw Error('Choose workspace or prepare and supply a new JSON output path, or use apply or verify.');
  } catch (err) { console.error(err.message); process.exitCode = 2; }
}
