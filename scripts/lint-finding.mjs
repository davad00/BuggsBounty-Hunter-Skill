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
//   human_verified      a human verified the explanation and the claims. Only a human sets this.
// None of these flags proves that the vulnerability is real. Only evidence and a human verification do.
import fs from 'node:fs';
import path from 'node:path';
import * as Y from './lib/yaml-lite.mjs';
import { ENUMS, REPORT_LADDER, REPORT_HEADINGS, MODEL_ERROR_PATTERNS, FINDING_ID, RESEARCH_PRODUCTION_OK } from './lib/enums.mjs';
import { validateCvss } from './lib/cvss.mjs';
import { scanTree } from './scan-secrets.mjs';
import { verifyEvidence, readManifest } from './evidence.mjs';
import { checkPackage } from './check-submission.mjs';
import { isMain } from './lib/util.mjs';

const ladder = (v) => REPORT_LADDER.indexOf(v);
const LIVE_ENV = ['production', 'staging'];

export function snapshotOf(status = {}) {
  return `research=${status.research}; evidence_level=${status.evidence_level}; report=${status.report}; submission=${status.submission}; impact_confidence=${status.impact_confidence}`;
}

const escapeRe = (s) => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');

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
    f = Y.read(file);
  } catch (e) {
    return empty(`finding.yaml does not parse: ${e.message}`);
  }

  // ---- schema
  const tg = f.target ?? {};
  const st = f.status ?? {};
  const fl = f.flags ?? {};
  const ex = f.explanation ?? {};
  const claims = Array.isArray(f.claims) ? f.claims : [];
  const req = (name, ok, msg) => { if (!ok) add('schema', `${name}: ${msg}`); };
  const inList = (list) => (v) => list.includes(v);
  req('id', typeof f.id === 'string' && FINDING_ID.test(f.id), 'required, format BB-0001');
  req('root_cause_id', typeof f.root_cause_id === 'string' && f.root_cause_id.length > 0, 'required; all variants of one root cause share it');
  req('title', typeof f.title === 'string' && f.title.length > 0, 'required');
  req('target.environment', inList(ENUMS.environment)(tg.environment), `must be one of ${ENUMS.environment.join(', ')}`);
  req('target.name', typeof tg.name === 'string' && tg.name.length > 0, 'required: name what was tested');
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
  req('unknowns', Array.isArray(f.unknowns), 'must be a list (may be empty)');
  for (const c of claims) {
    if (!c || !c.id || !c.text || !Array.isArray(c.evidence)) add('schema', `claim ${c?.id ?? '?'}: needs id, text and an evidence list`);
  }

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
  if (f.vendor_disposition?.value && f.vendor_disposition.value !== 'none' && sub === 'unsubmitted') {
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
  let evidenceOk = ev.ok && claims.length > 0;
  for (const p of ev.problems) add('evidence', p);
  if (claims.length === 0 && ladder(rep) >= 1) add('evidence', 'report is past draft but there are no claims');
  const byPath = new Map(manifest.entries.map((x) => [x.path, x]));
  for (const c of claims) {
    const list = Array.isArray(c?.evidence) ? c.evidence : [];
    if (list.length === 0) {
      evidenceOk = false;
      if (ladder(rep) >= 1) add('evidence', `claim ${c?.id ?? '?'} has no evidence`);
      continue;
    }
    for (const p of list) {
      const entry = byPath.get(p);
      if (!entry) {
        evidenceOk = false;
        add('evidence', `claim ${c.id} cites ${p}, which is not recorded in evidence/MANIFEST.yaml`);
        continue;
      }
      if (entry.result_class === 'env_fail') {
        evidenceOk = false;
        add('evidence', `claim ${c.id} cites ${p}, which is an environment failure and not proof`);
      }
      const full = path.join(dir, p);
      if (fs.existsSync(full)) {
        const text = fs.readFileSync(full, 'utf8');
        if (MODEL_ERROR_PATTERNS.some((re) => re.test(text))) {
          evidenceOk = false;
          add('evidence', `claim ${c.id} cites ${p}, which contains model or client error output, not target behavior`);
        }
      }
    }
  }

  // ---- environment ledger (references/environment-contract.md)
  const ledgerFile = path.join(dir, 'internal', 'environment-ledger.yaml');
  let ledgerOk = true;
  if (fs.existsSync(ledgerFile)) {
    try {
      const ledger = Y.read(ledgerFile).entries ?? [];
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
  if (!fs.existsSync(reportFile)) {
    add('structure', 'REPORT.md is missing');
  } else {
    const text = fs.readFileSync(reportFile, 'utf8');
    const missing = REPORT_HEADINGS.filter((h) => !new RegExp(`^#{1,4}\\s+${escapeRe(h)}\\b`, 'mi').test(text));
    if (missing.length) add('structure', `REPORT.md is missing sections: ${missing.join(', ')}`);
    structureOk = missing.length === 0;
    const snap = text.match(/<!--\s*status-snapshot:\s*(.*?)\s*-->/);
    if (!snap) add('stale', 'REPORT.md has no <!-- status-snapshot: ... --> line');
    else if (snap[1] !== snapshotOf(st)) add('stale', `REPORT.md status-snapshot is stale. It says "${snap[1]}" but finding.yaml says "${snapshotOf(st)}".`);
    else snapshotOk = true;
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
  const hits = scanTree(dir, { allow, skip: (rel) => rel.startsWith('internal/') });
  for (const h of hits) add('redaction', `${h.kind} at ${h.file}:${h.line} (${h.sample})`);
  const redactionOk = hits.length === 0;

  // ---- package
  let packageOk = false;
  if (fs.existsSync(path.join(dir, 'submission', 'MANIFEST.yaml'))) {
    const pk = checkPackage(dir);
    packageOk = pk.ok;
    for (const p of pk.problems) add('submission', p);
  }

  // ---- computed report state from the checks alone
  let computed = 'draft';
  if (evidenceOk && claims.length > 0) computed = 'evidence_complete';
  if (computed === 'evidence_complete' && structureOk && snapshotOk && cvssOk && redactionOk) computed = 'lint_clean';
  if (computed === 'lint_clean' && packageOk) computed = 'package_verified';
  if (computed === 'package_verified' && ex.status === 'human_verified') computed = 'human_verified';
  if (ladder(rep) > ladder(computed)) addState(`report=${rep} is not supported. The checks reach only ${computed}.`);
  else if (ladder(rep) < ladder(computed)) warnings.push(`report is ${rep} but the checks reach ${computed}: update status.report`);

  const humanOk = ex.status === 'human_verified';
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
    console.log('\nThese flags check documents and records. They do not prove the vulnerability is real. Only evidence and human_verified do.');
  }
  process.exit(r.problems.length ? 1 : 0);
}
