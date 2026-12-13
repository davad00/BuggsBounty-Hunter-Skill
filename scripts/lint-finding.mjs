#!/usr/bin/env node
// Lints one finding directory: schema, state consistency, evidence, CVSS, redaction, report structure, stale status.
// Usage: node scripts/lint-finding.mjs <finding-dir> [--json]
// Exit 0 when no problems were found. Exit 1 otherwise.
//
// Flags mean different things and must not be merged:
//   structure_pass      REPORT.md has the required sections. A document check only.
//   status_snapshot_pass REPORT.md shows the same status as finding.yaml (stale-status check).
//   cvss_pass           the vector is valid and the score matches (v3.1 recomputed; v4.0 needs calculator source).
//   redaction_pass      no secret, session material or unallowed email in the package.
//   evidence_complete   each claim cites recorded evidence whose hash still matches, from a non-failed run, with no model output.
//   package_verified    submission/ matches the frozen package (check-submission.mjs).
//   human_verified      matching human verification record. The signed decision is checked separately.
// None of these flags proves that the vulnerability is real. Only evidence and a human verification do.
import fs from 'node:fs';
import path from 'node:path';
import * as Y from './lib/yaml-lite.mjs';
import { ENUMS, REPORT_LADDER, FINDING_ID, RESEARCH_PRODUCTION_OK } from './lib/enums.mjs';
import { validateCvss } from './lib/cvss.mjs';
import { scanFinding } from './scan-secrets.mjs';
import { verifyEvidence, readManifest } from './evidence.mjs';
import { checkApproval, checkPackage, validTime } from './lib/package.mjs';
import { checkReportLinks, reportSections, validateClaims } from './lib/claims.mjs';
import { isMain, regularFile, textFile } from './lib/util.mjs';

const ladder = (v) => REPORT_LADDER.indexOf(v);
const LIVE_ENV = ['production', 'staging'];

export function snapshotOf(status = {}) {
  return `research=${status.research}; evidence_level=${status.evidence_level}; impact_confidence=${status.impact_confidence}`;
}

export function lintFinding(dir) {
  const problems = [];
  const warnings = [];
  const add = (group, msg) => problems.push({ group, msg });
  const file = path.join(dir, 'finding.yaml');
  const empty = (msg) => ({
    flags: { structure_pass: false, status_snapshot_pass: false, cvss_pass: false, redaction_pass: false, evidence_complete: false, package_verified: false, human_verified: false, state_consistent: false, report_supported_by_checks: 'draft' },
    problems: [{ group: 'schema', msg }],
    warnings,
    computed: 'draft',
  });
  if (!fs.existsSync(file)) return empty('finding.yaml is missing');
  let f;
  try {
    f = Y.read(regularFile(dir, 'finding.yaml'));
  } catch (e) {
    return empty(`finding.yaml does not parse: ${e.message}`);
  }

  if (f.schema !== 3) return empty('Expected finding schema 3. Use scripts/migrate-finding.mjs on a schema 2 folder.');
  // ---- schema
  const tg = f.target ?? {};
  const st = f.status ?? {};
  const fl = f.flags ?? {};
  const ex = f.explanation ?? {};
  const claims = Array.isArray(f.claims) ? f.claims : [];
  const req = (name, ok, msg) => { if (!ok) add('schema', `${name}: ${msg}`); };
  const inList = (list) => (v) => list.includes(v);
  const filled = (s) => typeof s === 'string' && Boolean(s.trim());
  req('revision', Number.isSafeInteger(f.revision) && f.revision >= 1, 'must be a positive integer');
  req('id', typeof f.id === 'string' && FINDING_ID.test(f.id), 'required, format BB-0001');
  req('root_cause_id', filled(f.root_cause_id) && f.root_cause_id !== 'RC-EXAMPLE-ROOT', 'replace the example with the shared root cause ID');
  req('title', filled(f.title) && f.title !== 'Short statement of the root cause and effect', 'required');
  req('target.environment', inList(ENUMS.environment)(tg.environment), `must be one of ${ENUMS.environment.join(', ')}`);
  req('target.name', filled(tg.name) && tg.name !== 'What was tested, with version and where it ran', 'required: name what was tested');
  req('status.research', inList(ENUMS.research)(st.research), `must be one of ${ENUMS.research.join(', ')}`);
  req('status.evidence_level', inList(ENUMS.evidence_level)(st.evidence_level), `must be one of ${ENUMS.evidence_level.join(', ')}`);
  req('status.report', inList(REPORT_LADDER)(st.report), `must be one of ${REPORT_LADDER.join(', ')}`);
  req('status.submission', inList(ENUMS.submission)(st.submission), `must be one of ${ENUMS.submission.join(', ')}`);
  req('status.impact_confidence', inList(ENUMS.impact_confidence)(st.impact_confidence), 'must be low, medium or high');
  req('flags.production_reachable', inList(ENUMS.tristate)(fl.production_reachable), 'must be unknown, yes or no');
  req('flags.provider_behavior_verified', typeof fl.provider_behavior_verified === 'boolean', 'must be true or false');
  req('flags.real_user_impact_verified', typeof fl.real_user_impact_verified === 'boolean', 'must be true or false');
  req('vendor_disposition.value', inList(ENUMS.disposition)(f.vendor_disposition?.value), `must be one of ${ENUMS.disposition.join(', ')}`);
  req('explanation.status', inList(ENUMS.explanation)(ex.status), `must be one of ${ENUMS.explanation.join(', ')}`);
  req('claims', Array.isArray(f.claims), 'must be a list (may be empty while the finding is a lead)');
  req('unknowns', Array.isArray(f.unknowns) && f.unknowns.every((s) => typeof s === 'string' && s.trim()), 'must be a list of nonempty strings (may be empty)');
  req('program.name', filled(f.program?.name) && f.program.name !== 'Program name', 'required');
  req('program.scope_ref', filled(f.program?.scope_ref) && f.program.scope_ref !== 'policy section or asset-list entry', 'required');

  // ---- state consistency (references/state-model.md)
  const r = st.research;
  const e = st.evidence_level;
  const rep = st.report;
  const sub = st.submission;
  const env = tg.environment;
  const prod = fl.production_reachable;
  const addState = (msg) => add('state', msg);
  if (r === 'live_verified') {
    if (!LIVE_ENV.includes(env)) addState('live_verified needs target.environment production or staging. local, synthetic and fixture runs are not live.');
    if (!tg.live_target) addState('live_verified needs target.live_target: the URL or host that was tested.');
    if (prod !== 'yes') addState('live_verified needs flags.production_reachable: yes.');
    if (!RESEARCH_PRODUCTION_OK.includes(e)) addState('live_verified needs evidence_level production_component or end_to_end.');
  }
  if (e === 'production_component' && !LIVE_ENV.includes(env)) addState('evidence_level production_component needs a production or staging target.');
  if ((r === 'local_reproduced' || r === 'local_only') && !['local_integration', 'production_component', 'end_to_end'].includes(e)) {
    addState(`${r} needs evidence_level local_integration or higher. Source and mocked evidence do not reproduce anything.`);
  }
  if (prod === 'no' && !['dormant', 'local_only', 'killed'].includes(r)) {
    addState('flags.production_reachable: no means research must be dormant, local_only or killed.');
  }
  if (st.impact_confidence === 'high' && !(fl.real_user_impact_verified === true && e === 'end_to_end')) {
    addState('impact_confidence high needs flags.real_user_impact_verified: true and evidence_level end_to_end.');
  }
  if (f.vendor_disposition?.value && f.vendor_disposition.value !== 'none' && ['unsubmitted', 'approved'].includes(sub)) {
    addState('vendor_disposition is set but the finding was never submitted.');
  }

  // ---- evidence
  let manifest = { entries: [] };
  try {
    manifest = readManifest(dir);
  } catch (err) {
    add('evidence', `evidence/MANIFEST.yaml does not parse: ${err.message}`);
  }
  const ev = verifyEvidence(dir);
  const citations = validateClaims(dir, claims, manifest.entries, env);
  let evidenceOk = ev.ok && citations.complete;
  for (const p of ev.problems) add('evidence', p);
  for (const p of citations.problems) add('evidence', p);
  for (const name of citations.unused) {
    const msg = `${name} is uncited. Review its relevance before packaging; preserve contrary evidence and record limitations.`;
    if (rep === 'draft') warnings.push(msg);
    else add('evidence', msg);
  }
  if (!citations.complete) {
    const msg = 'Need at least one observed claim and exact citations for every claim. Move unresolved claims to Not Verified.';
    if (ladder(rep) >= 1) add('evidence', msg);
    else warnings.push(msg);
  }

  // ---- environment ledger (references/environment-contract.md)
  const ledgerFile = path.join(dir, 'internal', 'environment-ledger.yaml');
  let ledgerOk = true;
  if (fs.existsSync(ledgerFile)) {
    try {
      const ledger = Y.read(regularFile(dir, 'internal/environment-ledger.yaml')).entries ?? [];
      for (const entry of ledger) {
        if (!ENUMS.ledger_status.includes(entry.status)) { add('environment', `ledger ${entry.id}: status must be ${ENUMS.ledger_status.join(', ')}`); ledgerOk = false; }
        else if (entry.status === 'active') { add('environment', `active leftover: ${entry.id} (${entry.kind}). Clean it up, or mark it residual with a reason.`); ledgerOk = false; }
        else if (entry.status === 'residual') warnings.push(`residual state reported: ${entry.id} (${entry.description ?? entry.kind})`);
      }
    } catch (err) {
      add('environment', `internal/environment-ledger.yaml does not parse: ${err.message}`);
      ledgerOk = false;
    }
  }
  evidenceOk = evidenceOk && ledgerOk;

  // ---- report structure and stale status
  const reportFile = path.join(dir, 'REPORT.md');
  let structureOk = false;
  let snapshotOk = false;
  if (!fs.existsSync(reportFile) || !fs.readdirSync(dir).includes('REPORT.md')) {
    add('structure', 'REPORT.md is missing (use this exact capitalization)');
  } else {
    try {
      const text = textFile(regularFile(dir, 'REPORT.md'));
      const review = reportSections(text);
      if (citations.complete) review.problems.push(...checkReportLinks(text, review.sections, f, manifest.entries));
      for (const p of review.problems) add('structure', p);
      structureOk = review.problems.length === 0;
      const snaps = [...text.matchAll(/<!--\s*status-snapshot:\s*(.*?)\s*-->/g)];
      if (snaps.length !== 1) add('stale', 'REPORT.md needs exactly one <!-- status-snapshot: ... --> line');
      else if (snaps[0][1] !== snapshotOf(st)) add('stale', `REPORT.md status-snapshot is stale. Expected "${snapshotOf(st)}".`);
      else snapshotOk = true;
    } catch (err) { add('structure', err.message); }
  }
  const hasLock = fs.existsSync(path.join(dir, 'submission', 'SEND.lock'));
  const hasApproval = fs.existsSync(path.join(dir, 'submission', 'APPROVAL.yaml'));
  if (hasLock && ['unsubmitted', 'approved'].includes(sub)) addState(`stale status: submission/SEND.lock exists but status.submission is ${sub}.`);
  if (sub === 'approved' && !hasApproval) addState('submission approved needs submission/APPROVAL.yaml.');
  if (!['unsubmitted', 'approved'].includes(sub) && !hasLock) addState(`submission ${sub} needs submission/SEND.lock, written only after the send.`);
  if (sub !== 'unsubmitted' && ladder(rep) < ladder('human_verified')) addState('any submission state needs report human_verified.');

  // ---- CVSS
  const cv = validateCvss(f.cvss ?? {});
  for (const p of cv.problems) add('cvss', p);
  const cvssOk = cv.ok;

  // ---- redaction (internal/ is not part of the package)
  const allow = Array.isArray(f.redaction?.allow) ? f.redaction.allow : [];
  const hits = scanFinding(dir, allow);
  for (const h of hits) add('redaction', `${h.kind} at ${h.file}:${h.line} (${h.sample})`);
  const redactionOk = hits.length === 0;

  // ---- package
  let packageOk = false;
  let packageHash;
  if (fs.existsSync(path.join(dir, 'submission', 'MANIFEST.yaml'))) {
    const pk = checkPackage(dir);
    packageOk = pk.ok;
    packageHash = pk.package_sha256;
    for (const p of pk.problems) add('submission', p);
  }
  if (hasApproval || sub !== 'unsubmitted') {
    for (const p of checkApproval(dir, f, packageHash)) add('submission', p);
  }
  const humanOk = packageOk && ex.status === 'human_verified' &&
    typeof ex.verified_by === 'string' && Boolean(ex.verified_by.trim()) && validTime(ex.verified_at) && Date.parse(ex.verified_at) <= Date.now() &&
    ex.package_sha256 === packageHash && claims.length > 0 && claims.every((c) => c?.review_status === 'supported');
  if (ex.status === 'human_verified' && !humanOk) {
    addState('Human verification needs a named reviewer, a valid UTC timestamp not in the future, the frozen package hash and supported claims.');
  }

  // ---- computed report state from the checks alone
  let computed = 'draft';
  if (evidenceOk && claims.length > 0) computed = 'evidence_complete';
  if (computed === 'evidence_complete' && !citations.unused.length && structureOk && snapshotOk && cvssOk && redactionOk &&
    !problems.some((p) => p.group === 'schema' || p.group === 'state')) computed = 'lint_clean';
  if (computed === 'lint_clean' && packageOk) computed = 'package_verified';
  if (computed === 'package_verified' && humanOk) computed = 'human_verified';
  if (ladder(rep) > ladder(computed)) addState(`report=${rep} is not supported. The checks reach only ${computed}.`);
  else if (ladder(rep) < ladder(computed)) warnings.push(`report is ${rep} but the checks reach ${computed}: update status.report`);

  const flags = {
    structure_pass: structureOk,
    status_snapshot_pass: snapshotOk,
    cvss_pass: cvssOk,
    redaction_pass: redactionOk,
    evidence_complete: evidenceOk,
    package_verified: packageOk,
    human_verified: humanOk,
    state_consistent: !problems.some((p) => p.group === 'state'),
    report_supported_by_checks: computed,
  };
  return { flags, problems, warnings, computed };
}

if (isMain(import.meta.url)) {
  const dir = path.resolve(process.argv[2] ?? '.');
  const r = lintFinding(dir);
  if (process.argv.includes('--json')) {
    console.log(JSON.stringify(r, null, 2));
  } else {
    for (const [k, v] of Object.entries(r.flags)) console.log(`${k.padEnd(22)} ${v}`);
    if (r.problems.length) {
      console.log('\nProblems:');
      for (const p of r.problems) console.log(`  [${p.group}] ${p.msg}`);
    }
    if (r.warnings.length) {
      console.log('\nWarnings:');
      for (const w of r.warnings) console.log(`  ${w}`);
    }
    console.log('\nThese flags check documents and records. Verify the independent signature separately with review.mjs verify.');
  }
  process.exit(r.problems.length ? 1 : 0);
}
