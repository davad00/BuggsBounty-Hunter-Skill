// v3.1 base scores: FIRST specification, section 7.1. v4.0: pinned FIRST reference code.
import { cvss_score, cvssLookup_global, expectedMetricOrder, macroVector, maxSeverity } from './first/cvss40.mjs';
const W31 = {
  AV: { N: 0.85, A: 0.62, L: 0.55, P: 0.2 },
  AC: { L: 0.77, H: 0.44 },
  PR: { U: { N: 0.85, L: 0.62, H: 0.27 }, C: { N: 0.85, L: 0.68, H: 0.5 } },
  UI: { N: 0.85, R: 0.62 },
  CIA: { H: 0.56, L: 0.22, N: 0 },
};

const RE31 = /^CVSS:3\.1\/AV:[NALP]\/AC:[LH]\/PR:[NLH]\/UI:[NR]\/S:[UC]\/C:[HLN]\/I:[HLN]\/A:[HLN]$/;
const fields40 = Object.keys(expectedMetricOrder);

function parse40(vector) {
  if (typeof vector !== 'string' || !vector.startsWith('CVSS:4.0/') || vector.length > 512) return null;
  const parts = vector.split('/').slice(1);
  if (parts.length < 11 || parts.length > fields40.length) return null;
  const metrics = Object.fromEntries(fields40.map((field) => [field, 'X']));
  let last = -1;
  for (const [index, part] of parts.entries()) {
    const [field, value, extra] = part.split(':');
    const position = fields40.indexOf(field);
    if (extra !== undefined || position <= last || (index < 11 && position !== index) ||
        !expectedMetricOrder[field].includes(value)) return null;
    metrics[field] = value;
    last = position;
  }
  return metrics;
}

export function score40(vector) {
  const data = parse40(vector);
  if (!data) throw Error('Invalid CVSS 4.0 vector: check required metrics, order and values.');
  const score = cvss_score(data, cvssLookup_global, maxSeverity, macroVector(data));
  if (!Number.isFinite(score)) throw Error('FIRST calculator returned no score.');
  return score;
}

export function rating(score) {
  return score >= 9 ? 'Critical' : score >= 7 ? 'High' : score >= 4 ? 'Medium' : score > 0 ? 'Low' : 'None';
}

export function vectorVersion(vector) {
  if (typeof vector !== 'string') return null;
  if (vector.trim() !== vector) return null;
  if (RE31.test(vector)) return '3.1';
  if (parse40(vector)) return '4.0';
  return null;
}

// CVSS 3.1 "Roundup": smallest value with one decimal that is >= x, computed without float drift.
function roundUp31(x) {
  const i = Math.round(x * 100000);
  return i % 10000 === 0 ? i / 100000 : (Math.floor(i / 10000) + 1) / 10;
}

export function score31(vector) {
  if (!RE31.test(vector)) throw new Error('not a CVSS 3.1 base vector');
  const m = Object.fromEntries(vector.split('/').slice(1).map((p) => p.split(':')));
  const changed = m.S === 'C';
  const pr = W31.PR[changed ? 'C' : 'U'][m.PR];
  const iss = 1 - (1 - W31.CIA[m.C]) * (1 - W31.CIA[m.I]) * (1 - W31.CIA[m.A]);
  const impact = changed ? 7.52 * (iss - 0.029) - 3.25 * Math.pow(iss - 0.02, 15) : 6.42 * iss;
  const exploitability = 8.22 * W31.AV[m.AV] * W31.AC[m.AC] * pr * W31.UI[m.UI];
  if (impact <= 0) return 0;
  return changed
    ? roundUp31(Math.min(1.08 * (impact + exploitability), 10))
    : roundUp31(Math.min(impact + exploitability, 10));
}

// Returns { ok, version, computed, problems[] } for a finding's cvss block.
export function validateCvss(cvss) {
  const problems = [];
  const vector = cvss?.vector;
  const version = vectorVersion(vector);
  if (!vector) return { ok: false, version: null, computed: null, problems: ['cvss.vector is missing'] };
  if (!version) return { ok: false, version: null, computed: null, problems: ['cvss.vector is not a valid v3.1 base or v4.0 vector'] };
  if (cvss.version && String(cvss.version) !== version) {
    problems.push(`cvss.version ${cvss.version} does not match the vector (${version})`);
  }
  const computed = version === '3.1' ? score31(vector) : score40(vector);
  if (!Number.isFinite(cvss.score)) problems.push('cvss.score is missing or invalid');
  else if (cvss.score !== computed) {
    problems.push(`cvss.score ${cvss.score} does not match the vector; the vector gives ${computed}`);
  }
  if (version === '4.0' && !['first-calculator', 'first-offline'].includes(cvss.score_source)) {
    problems.push('Record the v4.0 source: first-offline or first-calculator.');
  }
  return { ok: problems.length === 0, version, computed, problems };
}
