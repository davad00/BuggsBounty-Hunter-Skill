#!/usr/bin/env node
// One entry point for setting up, synchronizing and inspecting a local finding.
import fs from 'node:fs';
import path from 'node:path';
import * as Y from './lib/yaml-lite.mjs';
import { atomicWrite, isMain, regularFile, textFile } from './lib/util.mjs';
import { ENUMS } from './lib/enums.mjs';
import { inspectRecord, inspectionSummary } from './lib/inspect.mjs';
import { advise } from './lib/semantic.mjs';
import { passage, syncProof, validateClaims } from './lib/claims.mjs';
import { addEvidence, readManifest, verifyEvidence } from './evidence.mjs';
import { checkpoint, noteProgress, resume } from './session.mjs';
import { lintFinding, snapshotOf } from './lint-finding.mjs';
import { readJSON, reviewReadiness, reviewResult } from './review.mjs';
import { sendCheck } from './check-submission.mjs';
import { scanFinding } from './scan-secrets.mjs';

const resource = (name) => new URL(`../${name}`, import.meta.url);
const help = `Node 22+ · local findings
  node scripts/finding.mjs init <new-dir> [BB-0001]
  node scripts/finding.mjs example <new-dir>
  node scripts/finding.mjs sync <dir>
  node scripts/finding.mjs inspect <record.json> [--json]
  node scripts/finding.mjs advise <dir> [--json]
  node scripts/finding.mjs status <dir> [--json] [--card trusted-public.json]`;

export function initFinding(dir, { example = false, id = path.basename(path.resolve(dir)) } = {}) {
  if (!example && !/^BB-\d{4,6}$/.test(id)) throw Error('Name the folder BB-0001 or supply a BB- ID with 4–6 digits.');
  const parent = path.dirname(path.resolve(dir));
  if (fs.lstatSync(dir, { throwIfNoEntry: false })) throw Error('Destination already exists. Choose a new directory.');
  const stage = fs.mkdtempSync(path.join(parent, '.finding-'));
  try {
    const source = example ? 'examples/export' : 'templates';
    const record = fs.readFileSync(resource(`${source}/${example ? 'record' : 'finding'}.yaml`), 'utf8');
    fs.writeFileSync(path.join(stage, 'finding.yaml'), example ? record : record.replace(/^id: BB-0001/m, `id: ${id}`));
    fs.copyFileSync(resource(`${source}/REPORT.md`), path.join(stage, 'REPORT.md'));
    fs.mkdirSync(path.join(stage, 'evidence'));
    fs.mkdirSync(path.join(stage, 'internal'));
    fs.copyFileSync(resource('templates/delivery.yaml'), path.join(stage, 'internal', 'delivery.yaml'));
    checkpoint(stage, 'start', { mode: 'REPORT', next: 'Record scope and review the supplied evidence.' });
    if (example) {
      fs.copyFileSync(resource('examples/export/counts.txt'), path.join(stage, 'evidence', 'counts.txt'));
      addEvidence(stage, 'evidence/counts.txt', {
        command: 'Fictional reconciliation record 12', environment: 'local', data: 'synthetic', resultClass: 'pass',
      });
      syncFinding(stage);
      const lint = lintFinding(stage);
      if (lint.problems.length) throw Error(lint.problems.map((p) => p.msg).join('\n'));
    }
    fs.renameSync(stage, dir);
  } finally {
    fs.rmSync(stage, { force: true, recursive: true });
  }
}

export function syncFinding(dir) {
  const f = Y.read(regularFile(dir, 'finding.yaml'));
  if (f.schema !== 3 || !Array.isArray(f.claims)) throw Error('Expected a schema 3 finding.');
  if (fs.existsSync(path.join(dir, 'submission')) || f.status?.submission !== 'unsubmitted') {
    throw Error('Never edit a frozen or approved report. Start a fresh revision.');
  }
  for (const k of ['research', 'evidence_level', 'impact_confidence']) {
    if (!ENUMS[k].includes(f.status[k])) throw Error(`Check status.${k} before refreshing the snapshot.`);
  }
  const file = regularFile(dir, 'REPORT.md');
  const text = textFile(file);
  const snaps = /<!--\s*status-snapshot:\s*.*?-->/g;
  if ((text.match(snaps) ?? []).length !== 1) throw Error('Expected exactly one report status snapshot.');
  const ev = verifyEvidence(dir);
  if (!ev.ok) throw Error(ev.problems.join('\n'));
  const { entries } = readManifest(dir);
  const claims = validateClaims(dir, f.claims, entries, f.target?.environment);
  if (!claims.complete) throw Error(claims.problems.join('\n') || 'Resolve unsupported claims and include an observed claim before syncing.');
  if (scanFinding(dir).length) throw Error('Resolve privacy warnings before copying claim text into the report.');
  const body = syncProof(text, f.claims, entries);
  const updated = body.replace(snaps, () => `<!-- status-snapshot: ${snapshotOf(f.status)} -->`);
  if (updated !== text) atomicWrite(file, updated);
  noteProgress(dir, 'claim', { mode: 'REPORT', done: 'Synchronized technical snapshot and citations', next: 'Review the report and run finding.mjs status.' });
  return updated !== text;
}

// Check only the cited text. Neither a model preference nor a failed model can change a finding.
export async function adviseFinding(dir) {
  const f = Y.read(regularFile(dir, 'finding.yaml'));
  if (f.schema !== 3 || !Array.isArray(f.claims) || !f.claims.length) throw Error('Expected a schema 3 finding with claims.');
  const evidence = verifyEvidence(dir);
  if (!evidence.ok) throw Error(evidence.problems.join('\n'));
  const claims = validateClaims(dir, f.claims, readManifest(dir).entries, f.target?.environment);
  if (claims.problems.length) throw Error(claims.problems.join('\n'));
  const records = [];
  const report = f.claims.map((claim) => {
    const refs = claim.evidence.filter((e) => e.lines != null);
    const citations = refs.map((e) => `${e.path}:${e.lines}`);
    if (!refs.length) return { id: claim.id, citations, signal: 'not_checked' };
    const source = refs.map((e) => passage(dir, e).quote).join('\n\n');
    records.push({ kind: 'claim', statement: claim.text, source });
    return { id: claim.id, citations, index: records.length - 1 };
  });
  const checks = records.length ? await advise(records) : [];
  return report.map(({ index, ...row }) => {
    if (index === undefined) return row;
    const check = checks[index];
    return { ...row, signal: check.result, reasons: check.reasons, scores: check.comparisons[0] };
  });
}

export async function findingStatus(dir, card) {
  const lint = lintFinding(dir);
  const report = {
    id: null, revision: null, declared: null, checks_reach: lint.computed,
    flags: lint.flags, problems: lint.problems.map((p) => `[${p.group}] ${p.msg}`),
    warnings: [...lint.warnings], signature: 'not_checked', handoff_ready: false,
  };
  const done = (next) => ({ ...report, next });
  let f;
  try { f = Y.read(regularFile(dir, 'finding.yaml')); }
  catch { return done('Restore a readable finding.yaml.'); }
  if (f.schema !== 3) return done('Migrate the original to a new schema 3 draft.');
  report.id = f.id;
  report.revision = f.revision;
  report.declared = f.status;
  const exists = (name) => fs.existsSync(path.join(dir, name));
  if (exists('internal/session.yaml')) {
    try {
      const session = resume(dir);
      report.checkpoint = { mode: session.mode, stale: session.stale, open_blockers: session.blockers.length };
      if (session.stale) report.warnings.push('Checkpoint is stale. Reconcile the source before resuming.');
      if (session.blockers.length) report.problems.push('Resolve open blockers recorded in internal/session.yaml.');
    } catch (err) { report.problems.push(`Checkpoint: ${err.message}`); }
  }
  if (exists('submission/SEND.lock')) {
    return done(report.problems.length ? 'Reconcile the recorded delivery; do not repeat it.' : 'Delivery recorded. Record follow-up privately.');
  }
  if (report.problems.length) {
    if (report.checkpoint?.open_blockers) return done('Read internal/session.yaml and resolve the outstanding questions.');
    if (lint.problems.some((p) => p.group === 'schema')) return done('Fill the project, scope and required fields in finding.yaml.');
    if (exists('submission/MANIFEST.yaml')) return done('Preserve the frozen files. Reconcile private records or prepare a new revision.');
    if (!lint.flags.redaction_pass) return done('Review the masked privacy hits before preparing a shareable report.');
    if (!lint.flags.evidence_complete) return done('Review the claims, recorded files and exact line ranges in finding.yaml.');
    if (!lint.flags.status_snapshot_pass || lint.problems.some((p) => p.msg.includes('Generated Proof is stale'))) {
      return done('Run finding.mjs sync on the draft and review the generated changes.');
    }
    return done('Resolve the listed problems before advancing.');
  }
  if (!lint.flags.evidence_complete) return done('Review unverified claims, limitations and missing citations.');
  if (!lint.flags.package_verified) {
    const issues = reviewReadiness(dir, f);
    report.problems.push(...issues);
    if (issues.length || lint.computed !== 'lint_clean') return done('Resolve review compatibility or uncited evidence before freezing.');
    return done('Check the complete file set, then freeze the working draft once.');
  }
  if (!card) return done('Confirm internal/delivery.yaml and supply --card with the independently trusted public reviewer card.');
  try {
    const review = await reviewResult(dir, card);
    report.signature = review.result;
    if (review.result === 'Pending') {
      if (lint.flags.human_verified || f.status.submission === 'approved') report.problems.push('No matching signed decision for the reported verification.');
      return done('Prepare a packet for the independent reviewer or import the matching signed decision.');
    }
    if (review.result === 'Returned') return done('Read the signed reasons and start a new revision.');
    if (!lint.flags.human_verified) return done('Obtain explanation verification from the independent reviewer.');
    if (!exists('submission/APPROVAL.yaml')) return done('Obtain explicit human approval for the exact package and destination.');
    const check = await sendCheck(dir, card);
    report.problems.push(...check.problems);
    report.handoff_ready = check.ok;
    return done(check.ok ? 'Ready for human handoff. Nothing was sent.' : 'Resolve the handoff blockers.');
  } catch (err) {
    report.problems.push(err.message);
    return done('Check delivery details, reviewer identity and packet integrity.');
  }
}

if (isMain(import.meta.url)) {
  try {
    const [cmd, dir, ...args] = process.argv.slice(2);
    if (!cmd || cmd === '--help') console.log(help);
    else if (!dir) throw Error(help);
    else if (cmd === 'inspect' && (!args.length || (args.length === 1 && args[0] === '--json'))) {
      const item = readJSON(dir);
      const analysis = ['claim', 'wording'].includes(item?.kind) ? (await advise([item]))[0] : inspectRecord(item);
      const summary = inspectionSummary(item, analysis);
      console.log(args.length ? JSON.stringify({ ...analysis, summary }, null, 2) : summary);
    } else if (cmd === 'advise' && (!args.length || (args.length === 1 && args[0] === '--json'))) {
      const checks = await adviseFinding(dir);
      console.log(args.length ? JSON.stringify({ advisory: true, checks }, null, 2) : [
        'Local text suggestions only. Review the surrounding records and any counterevidence.',
        ...checks.map((r) => `${r.id}: ${r.signal} · ${r.citations.join(', ') || 'No passage to check'}${r.reasons ? ` — ${r.reasons.join(' ')}` : ''}`),
      ].join('\n'));
    } else if ((cmd === 'init' && args.length <= 1) || (cmd === 'example' && !args.length)) {
      initFinding(dir, { example: cmd === 'example', id: args[0] });
      console.log(`Created ${cmd === 'example' ? 'fictional example' : 'draft'} in ${dir}. Run finding.mjs status on this directory.`);
    } else if (cmd === 'sync' && !args.length) {
      console.log(syncFinding(dir) ? 'Updated Proof and technical snapshot.' : 'Report already synchronized.');
    } else if (cmd === 'status') {
      let card;
      let json = false;
      for (let i = 0; i < args.length; i++) {
        if (args[i] === '--json') json = true;
        else if (args[i] === '--card' && args[i + 1]) card = readJSON(args[++i]);
        else throw Error(help);
      }
      const r = await findingStatus(dir, card);
      console.log(json ? JSON.stringify(r, null, 2) : [
        `${r.id ?? 'Unknown'} · revision ${r.revision ?? '?'} · checks reach ${r.checks_reach}`,
        `Signature: ${r.signature} · handoff ready: ${r.handoff_ready}`,
        ...r.problems.map((s) => `Problem: ${s}`), ...r.warnings.map((s) => `Warning: ${s}`), `Next: ${r.next}`,
      ].join('\n'));
      if (r.problems.length || r.signature === 'Returned') process.exitCode = 1;
    } else throw Error(help);
  } catch (err) { console.error(err.message); process.exitCode = 2; }
}
