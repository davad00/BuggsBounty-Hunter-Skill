// Immutable, shareable files live in submission/content. All control records are private.
import fs from 'node:fs';
import path from 'node:path';
import * as Y from './yaml-lite.mjs';
import { digest, regularFile, sha256File } from './util.mjs';
import { scanTree } from '../scan-secrets.mjs';

const controls = new Set(['MANIFEST.yaml', 'APPROVAL.yaml', 'SEND.lock']);
const byPath = (a, b) => a.path < b.path ? -1 : a.path > b.path ? 1 : 0;

function inventory(root, source) {
  const files = [];
  function visit(rel) {
    const file = path.join(root, rel);
    const stat = fs.lstatSync(file);
    if (stat.isDirectory()) {
      for (const name of fs.readdirSync(file)) visit(`${rel}/${name}`);
    } else if (stat.isFile()) {
      files.push({ path: rel, sha256: sha256File(regularFile(root, rel)) });
    } else throw Error(`Links and special files are not allowed: ${rel}`);
  }
  if (!source) {
    if (!fs.lstatSync(root).isDirectory()) throw Error('Expected a content directory');
    for (const name of fs.readdirSync(root)) {
      if (!['REPORT.md', 'evidence', 'harness'].includes(name)) throw Error(`not allowed in the package: ${name}`);
    }
  }
  regularFile(root, 'REPORT.md');
  visit('REPORT.md');
  for (const name of ['evidence', 'harness']) {
    const stat = fs.lstatSync(path.join(root, name), { throwIfNoEntry: false });
    if (stat && !stat.isDirectory()) throw Error(`Expected a directory: ${name}`);
    if (stat) visit(name);
  }
  return files.sort(byPath);
}

// Lifecycle events and review outcomes do not change what was reviewed.
function packageHash(f, files) {
  const { vendor_disposition, explanation, status, claims, ...record } = f;
  const { report, submission, ...observations } = status;
  return digest({
    format: 'bb.package/3', record, observations, files,
    claims: claims.map(({ review_status, ...claim }) => claim),
  });
}

export function freezeContent(dir) {
  const sub = path.join(dir, 'submission');
  if (fs.existsSync(sub)) throw Error('submission/ already exists. Keep the original; prepare a new revision in a fresh directory.');
  const f = Y.read(regularFile(dir, 'finding.yaml'));
  const files = inventory(dir, true);
  const tmp = fs.mkdtempSync(path.join(dir, '.freeze-'));
  try {
    for (const entry of files) {
      const dest = path.join(tmp, 'content', entry.path);
      fs.mkdirSync(path.dirname(dest), { recursive: true });
      fs.copyFileSync(regularFile(dir, entry.path), dest);
      if (entry.sha256 !== sha256File(dest)) throw Error(`File changed during freeze: ${entry.path}`);
    }
    const manifest = {
      schema: 3, finding_id: f.id, frozen_at: new Date().toISOString(),
      package_sha256: packageHash(f, files), files,
    };
    Y.write(path.join(tmp, 'MANIFEST.yaml'), manifest);
    const checked = inspectContent(dir, tmp);
    if (!checked.ok) throw Error(checked.problems.join('\n'));
    fs.renameSync(tmp, sub);
    return manifest;
  } finally {
    fs.rmSync(tmp, { force: true, recursive: true });
  }
}

export function checkPackage(dir) {
  return inspectContent(dir, path.join(dir, 'submission'));
}

function inspectContent(dir, sub) {
  const problems = [];
  const content = path.join(sub, 'content');
  try {
    if (!fs.existsSync(path.join(sub, 'MANIFEST.yaml'))) throw Error('submission/MANIFEST.yaml is missing: run --freeze');
    if (!fs.lstatSync(sub).isDirectory()) throw Error('Expected a submission directory');
    const m = Y.read(regularFile(sub, 'MANIFEST.yaml'));
    const f = Y.read(regularFile(dir, 'finding.yaml'));
    if (m.schema !== 3 || f.schema !== 3 || !Array.isArray(m.files)) throw Error('Expected schema 3. Migrate older records into a new draft.');
    if (m.finding_id !== f.id) problems.push(`package belongs to ${m.finding_id}, not ${f.id}`);
    for (const name of fs.readdirSync(sub)) {
      if (name === 'content') continue;
      if (!controls.has(name)) problems.push(`not allowed in the package: ${name}`);
      else regularFile(sub, name);
    }
    // Reconstruct from disk. Never read a path supplied by an unchecked manifest.
    const files = inventory(content, false);
    if (digest(files) !== digest(m.files)) problems.push('Frozen files changed, missing or unlisted in the package manifest.');
    if (m.package_sha256 !== packageHash(f, files)) problems.push('Package digest mismatch: the record or attachments changed after freeze.');
    const source = inventory(dir, true);
    if (digest(source) !== digest(files)) {
      const frozen = new Map(files.map((e) => [e.path, e.sha256]));
      const changed = source.find((e) => frozen.get(e.path) !== e.sha256);
      problems.push(`${changed?.path ?? 'Source file set'} changed after freeze: prepare a new revision.`);
    }
    const allow = Array.isArray(f.redaction?.allow) ? f.redaction.allow : [];
    for (const h of scanTree(content, { allow })) {
      problems.push(`${h.kind} in package at ${h.file}:${h.line} (${h.sample})`);
    }
    for (const entry of files) {
      const file = regularFile(content, entry.path);
      if (fs.statSync(file).size > 5 * 1024 * 1024) continue;
      const text = `${entry.path}\n${fs.readFileSync(file, 'utf8')}`;
      for (const id of new Set(text.match(/\bBB-[A-Za-z0-9][A-Za-z0-9-]*/g) ?? [])) {
        if (id !== f.id) problems.push(`${entry.path} references another finding (${id}).`);
      }
    }
    return { ok: problems.length === 0, problems, package_sha256: m.package_sha256 };
  } catch (err) {
    return { ok: false, problems: [...problems, err.message] };
  }
}

export function delivery(dir, packageHash) {
  const d = Y.read(regularFile(dir, 'internal/delivery.yaml'));
  for (const k of ['author', 'recipient_label', 'recipient', 'subject']) {
    if (typeof d[k] !== 'string' || !d[k].trim() || d[k] !== d[k].trim() || /[\x00-\x1f]/.test(d[k])) {
      throw Error(`internal/delivery.yaml needs a single-line ${k}`);
    }
  }
  const { author, recipient_label, recipient, subject } = d;
  const approval_sha256 = digest({ format: 'bb.approval/3', package_sha256: packageHash, author, recipient_label, recipient, subject });
  return { author, recipient_label, recipient, subject, approval_sha256 };
}

export function validTime(s) {
  if (typeof s !== 'string' || !/^\d{4}-\d\d-\d\dT\d\d:\d\d:\d\d(?:\.\d{3})?Z$/.test(s)) return false;
  const iso = s.includes('.') ? s : s.replace(/Z$/, '.000Z');
  return Number.isFinite(Date.parse(s)) && new Date(s).toISOString() === iso;
}

export function checkApproval(dir, f, packageHash) {
  const errors = [];
  try {
    const a = Y.read(regularFile(dir, 'submission/APPROVAL.yaml'));
    const d = delivery(dir, packageHash);
    const expected = { report_id: f.id, package_sha256: packageHash, approval_sha256: d.approval_sha256, recipient: d.recipient, subject: d.subject };
    for (const [name, value] of Object.entries(expected)) {
      if (!value || a[name] !== value) errors.push(`APPROVAL.yaml: missing or mismatched ${name}`);
    }
    if (typeof a.approved_by !== 'string' || !a.approved_by.trim()) errors.push('APPROVAL.yaml needs approved_by');
    if (!validTime(a.approved_at) || Date.parse(a.approved_at) < Date.parse(f.explanation?.verified_at)) {
      errors.push('APPROVAL.yaml needs a valid UTC approved_at after verification');
    } else if (Date.parse(a.approved_at) > Date.now()) errors.push('APPROVAL.yaml: approved_at is in the future.');
    if (fs.existsSync(path.join(dir, 'submission', 'SEND.lock'))) {
      const lock = Y.read(regularFile(dir, 'submission/SEND.lock'));
      if (!lock.message_id || !validTime(lock.sent_at) || Object.entries(expected).some(([k, v]) => lock[k] !== v)) {
        errors.push('SEND.lock does not match this approval.');
      } else if (Date.parse(lock.sent_at) > Date.now() || Date.parse(lock.sent_at) < Date.parse(a.approved_at)) {
        errors.push('SEND.lock cannot predate approval or be in the future.');
      }
    }
  } catch (err) { errors.push(err.message); }
  return errors;
}
