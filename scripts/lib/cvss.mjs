// CVSS vector and score checks.
// v3.1 base scores are computed here (FIRST CVSS v3.1 specification, section 7.1).
// v4.0 scores use a lookup table and cannot be computed by hand: they must come from the
// FIRST calculator and be recorded with score_source: first-calculator. The vector format is checked.
const W31 = {
  AV: { N: 0.85, A: 0.62, L: 0.55, P: 0.2 },
  AC: { L: 0.77, H: 0.44 },
  PR: { U: { N: 0.85, L: 0.62, H: 0.27 }, C: { N: 0.85, L: 0.68, H: 0.5 } },
  UI: { N: 0.85, R: 0.62 },
  CIA: { H: 0.56, L: 0.22, N: 0 },
};

const RE31 = /^CVSS:3\.1\/AV:[NALP]\/AC:[LH]\/PR:[NLH]\/UI:[NR]\/S:[UC]\/C:[HLN]\/I:[HLN]\/A:[HLN]$/;
const RE40 = /^CVSS:4\.0\/AV:[NALP]\/AC:[LH]\/AT:[NP]\/PR:[NLH]\/UI:[NPA]\/VC:[HLN]\/VI:[HLN]\/VA:[HLN]\/SC:[HLN]\/SI:[HLN]\/SA:[HLN](\/[A-Z]{1,2}:[A-Za-z0-9]+)*$/;

export function vectorVersion(vector) {
  if (typeof vector !== 'string') return null;
  if (RE31.test(vector)) return '3.1';
  if (RE40.test(vector)) return '4.0';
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
  if (!version) return { ok: false, version: null, computed: null, problems: [`cvss.vector is not a valid v3.1 or v4.0 base vector: ${vector}`] };
  if (cvss.version && String(cvss.version) !== version) {
    problems.push(`cvss.version ${cvss.version} does not match the vector (${version})`);
  }
  if (version === '3.1') {
    const computed = score31(vector);
    if (typeof cvss.score !== 'number') problems.push('cvss.score is missing');
    else if (Math.abs(cvss.score - computed) > 0.05) {
      problems.push(`cvss.score ${cvss.score} does not match the vector; the vector gives ${computed}`);
    }
    return { ok: problems.length === 0, version, computed, problems };
  }
  // v4.0
  if (!Number.isFinite(cvss.score) || cvss.score < 0 || cvss.score > 10 || !Number.isInteger(cvss.score * 10)) {
    problems.push('cvss.score for v4.0 must be a number from 0 to 10 with at most one decimal place');
  }
  if (cvss.score_source !== 'first-calculator') {
    problems.push('v4.0 score must come from the FIRST calculator and be recorded with score_source: first-calculator');
  }
  return { ok: problems.length === 0, version, computed: null, problems };
}
