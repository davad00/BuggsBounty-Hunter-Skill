// Read-only checks on a supplied record. No path resolution, requests or state transitions.
import { extractLines } from './claims.mjs';
import { rating, score31, score40, vectorVersion } from './cvss.mjs';
import { validTime } from './package.mjs';
import { scanText } from '../scan-secrets.mjs';
import { ENUMS } from './enums.mjs';

function fields(data, required, optional = []) {
  if (!data || typeof data !== 'object' || Array.isArray(data) ||
      required.some((k) => !Object.hasOwn(data, k)) ||
      Object.keys(data).some((k) => !required.includes(k) && !optional.includes(k))) {
    throw Error(`Expected fields: ${required.join(', ')}${optional.length ? `; optional: ${optional.join(', ')}` : ''}.`);
  }
}

function text(v) {
  if (typeof v !== 'string' || !v.trim() || v.length > 65536 || v.includes('\0')) throw Error('Expected nonempty text up to 65,536 characters.');
  return v;
}

function checkEnvironment(value) {
  if (!ENUMS.environment.includes(value)) throw Error(`Environment must be ${ENUMS.environment.join(', ')}.`);
}

function citation(r) {
  fields(r, ['kind', 'source', 'lines', 'quote', 'environment', 'claimedEnvironment']);
  checkEnvironment(r.environment);
  checkEnvironment(r.claimedEnvironment);
  const excerpt = extractLines(text(r.source), r.lines).replaceAll('\r\n', '\n');
  const exact = excerpt === text(r.quote).replaceAll('\r\n', '\n');
  const scoped = r.environment === r.claimedEnvironment;
  const reasons = [
    exact ? 'Exact passage at cited lines.' : 'Quotation differs from cited lines.',
    scoped ? 'Environments match.' : 'Environment mismatch.',
  ];
  return { result: exact && scoped ? 'match' : 'mismatch', reasons, exact, scoped };
}

function triage(r) {
  fields(r, ['kind', 'first', 'second']);
  for (const item of [r.first, r.second]) {
    fields(item, ['project', 'causeRef', 'fixRef'], ['title']);
    text(item.project);
    if (item.title !== undefined) text(item.title);
    for (const field of ['causeRef', 'fixRef']) if (item[field] !== null) text(item[field]);
  }
  const missing = [];
  for (const field of ['project', 'causeRef', 'fixRef']) {
    if (r.first[field] === null || r.second[field] === null) missing.push(field);
    else if (r.first[field] !== r.second[field]) {
      return { result: 'separate', reasons: [`Different ${field} values. Keep the records separate.`] };
    }
  }
  if (missing.length) return { result: 'unresolved', reasons: [`Missing ${missing.join(' and ')}. A title is not proof of a shared cause.`] };
  return { result: 'linked', reasons: ['Same project, documented cause and correction references. Confirm the source documents before consolidation.'] };
}

function fix(r) {
  fields(r, ['kind', 'baseline', 'patched'], ['reverted']);
  const gaps = [];
  for (const arm of ['baseline', 'patched', 'reverted']) {
    if (arm === 'reverted' && r.reverted === undefined) continue;
    const entry = r[arm];
    fields(entry, ['build', 'sample', 'environment', 'control', 'outcome']);
    text(entry.sample);
    text(entry.build);
    checkEnvironment(entry.environment);
    if (!['pass', 'fail', 'not_run'].includes(entry.control)) throw Error(`Unknown control result for ${arm}.`);
    if (!['issue', 'normal', 'not_run', 'env_fail'].includes(entry.outcome)) throw Error(`Unknown observation for ${arm}.`);
    if (entry.sample !== r.baseline.sample) gaps.push(`${arm}: sample changed.`);
    if (entry.environment !== r.baseline.environment) gaps.push(`${arm}: environment changed.`);
    if (entry.control !== 'pass') gaps.push(`${arm}: control did not pass.`);
    if (['not_run', 'env_fail'].includes(entry.outcome)) gaps.push(`${arm}: no usable observation.`);
  }
  if (r.baseline.outcome === 'normal') gaps.push('Baseline does not show the issue.');
  if (r.baseline.build === r.patched.build) gaps.push('Baseline and patch have the same build identifier.');
  if (r.reverted?.build === r.patched.build) gaps.push('Reversal is labeled with the patched build. Confirm the actual build.');
  if (gaps.length) return { result: 'inconclusive', reasons: gaps };
  if (r.patched.outcome === 'issue') return { result: 'still_observed', reasons: ['Issue present in the comparable patched sample.'] };
  if (!r.reverted) return { result: 'limited', reasons: ['Absent from the patched sample. No reversal comparison.'] };
  if (r.reverted.outcome !== 'issue') return { result: 'inconclusive', reasons: ['The issue did not return on reversal.'] };
  return { result: 'supported', reasons: ['Matched failing baseline, normal patch and failing reversal with passing controls. Limited to the supplied comparison.'] };
}

function timeline(r) {
  const keys = ['signedAt', 'verifiedAt', 'approvedAt'];
  fields(r, ['kind', ...keys], ['sentAt']);
  if (r.sentAt !== undefined) keys.push('sentAt');
  const reasons = [];
  let previous;
  for (const key of keys) {
    if (!validTime(r[key])) { reasons.push(`Missing or invalid UTC time: ${key}.`); continue; }
    const time = Date.parse(r[key]);
    if (time > Date.now()) reasons.push(`${key} is in the future.`);
    if (previous && time < Date.parse(r[previous])) reasons.push(`${key} predates ${previous}.`);
    previous = key;
  }
  return reasons.length ? { result: 'invalid', reasons } :
    { result: 'ordered', reasons: ['Timestamps are in order. This does not verify identity, signature or permission.'] };
}

export function inspectRecord(record) {
  if (!record || typeof record.kind !== 'string') throw Error('Supply a typed review record.');
  const serialized = JSON.stringify(record);
  if (serialized.length > 256 * 1024) throw Error('Review one record at a time (maximum 256 KiB).');
  const hits = scanText(serialized);
  for (const field of ['source', 'quote']) {
    if (typeof record[field] === 'string') hits.push(...scanText(record[field]));
  }
  if (hits.length) throw Error(`Redact the supplied record before inspection (${[...new Set(hits.map((h) => h.kind))].join(', ')}).`);
  switch (record.kind) {
    case 'citation': return citation(record);
    case 'triage': return triage(record);
    case 'fix': return fix(record);
    case 'timeline': return timeline(record);
    case 'cvss': {
      fields(record, ['kind', 'vector']);
      const version = vectorVersion(record.vector);
      if (!version) throw Error('Invalid CVSS vector. Check version, metric order, duplicates and values.');
      const score = version === '3.1' ? score31(record.vector) : score40(record.vector);
      return { result: 'computed', reasons: [`CVSS ${version}: ${score.toFixed(1)} (${rating(score)}).`], version, score, rating: rating(score) };
    }
    default: throw Error('Unknown kind. Use citation, triage, fix, timeline or cvss.');
  }
}

// Keep the conclusion next to the facts. A positive result applies only to the named check.
export function inspectionSummary(record, analysis) {
  const why = analysis.reasons.join(' ');
  const check = (name, yes) => `${name}: ${yes ? 'Yes' : 'No'}. ${why}`;
  switch (record.kind) {
    case 'citation': return check('Exact quotation and matching environment', analysis.result === 'match');
    case 'triage': return check('Same project and documented cause and correction references', analysis.result === 'linked');
    case 'fix': return check('Full controlled fix comparison supported', analysis.result === 'supported');
    case 'timeline': return check('Complete, correctly ordered times', analysis.result === 'ordered');
    case 'cvss': return why;
    case 'claim':
      if (analysis.result === 'unresolved') return why;
      if (analysis.comparisons[0].review.length && analysis.result === 'unclear') return `Advisory only. ${why}`;
      return `Advisory only. ${check('Clear support in the passage', analysis.result === 'supports')}`;
    case 'wording': return analysis.preferred
      ? `Advisory only. Best-supported draft: ${JSON.stringify(record.drafts[analysis.preferred - 1])}`
      : `Advisory only. ${why}`;
    default: throw Error('Unknown record type.');
  }
}
