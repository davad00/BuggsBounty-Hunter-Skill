// Parse and validate the standard response formats in references/response-format.md.
// Structure only: a valid response can still be wrong. Truth needs the cited evidence.

export const VERDICTS = ['Supported', 'Partially supported', 'Unsupported', 'Contradicted', 'Insufficient evidence'];
export const CLASSES = ['Observed', 'Inferred', 'Unverified', 'Contradicted'];
export const REVIEW_SECTIONS = ['Verdict', 'Evidence', 'Limitations', 'Checks'];
export const DISCOVERY_SECTIONS = ['Scope', 'Candidates', 'Not tested', 'Checks'];

const strip = (s) => s.replace(/[*_`]/g, '').trim();
const key = (s) => strip(s).toLowerCase();

export function sections(text) {
  const out = new Map();
  let name = null;
  for (const line of String(text).replace(/\r\n/g, '\n').split('\n')) {
    const h = line.match(/^##\s+(.+?)\s*$/);
    if (h) { name = strip(h[1]); out.set(name, []); } else if (name) out.get(name).push(line);
  }
  return out;
}

function table(lines) {
  const rows = [];
  for (const line of lines) {
    const t = line.trim();
    if (!t.startsWith('|')) continue;
    const cells = t.replace(/^\||\|$/g, '').split('|').map((c) => c.trim());
    if (cells.every((c) => /^:?-{2,}:?$/.test(c))) continue;
    rows.push(cells);
  }
  return rows.slice(1); // drop the header row
}

// "path:3", "path:3-5", or several separated by comma or semicolon.
export function parseCitations(cell) {
  const refs = [];
  for (const part of strip(cell).split(/[;,]\s*(?=[^\s;,]+:\d)/)) {
    const m = part.trim().match(/^(.+?):(\d+)(?:\s*-\s*(\d+))?$/);
    if (m) {
      const from = Number(m[2]);
      const to = Number(m[3] ?? m[2]);
      if (from >= 1 && to >= from) refs.push({ path: m[1].trim().replace(/\\/g, '/'), from, to });
    }
  }
  return refs;
}

const section = (map, name) => [...map].find(([k]) => key(k) === key(name))?.[1];
const bullets = (lines) => lines.map((l) => l.trim()).filter((l) => /^[-*]\s+\S/.test(l)).map((l) => l.replace(/^[-*]\s+/, ''));

export function parseReview(text) {
  const map = sections(text);
  const errors = [];
  for (const name of REVIEW_SECTIONS) if (!section(map, name)) errors.push(`Missing section: ${name}`);
  const verdictLine = (section(map, 'Verdict') ?? []).map(strip).find(Boolean) ?? '';
  const verdict = VERDICTS.find((v) => v.toLowerCase() === verdictLine.toLowerCase()) ?? null;
  if (section(map, 'Verdict') && !verdict) errors.push(`Verdict must be one of: ${VERDICTS.join(', ')}`);
  const claims = table(section(map, 'Evidence') ?? []).map(([claim = '', cls = '', cite = '']) => ({
    claim: strip(claim),
    classification: CLASSES.find((c) => c.toLowerCase() === key(cls)) ?? null,
    rawClassification: strip(cls),
    citations: parseCitations(cite),
    rawCitation: strip(cite),
  }));
  if (section(map, 'Evidence') && !claims.length) errors.push('Evidence table has no rows');
  for (const [i, c] of claims.entries()) {
    if (!c.classification) errors.push(`Row ${i + 1}: classification must be one of ${CLASSES.join(', ')}`);
    if (['Observed', 'Contradicted'].includes(c.classification) && !c.citations.length) {
      errors.push(`Row ${i + 1}: ${c.classification} claims need a path:line citation`);
    }
  }
  const checks = bullets(section(map, 'Checks') ?? []);
  if (section(map, 'Checks') && !checks.length) errors.push('Checks lists nothing; write "Not run" for checks that did not run');
  const limitations = bullets(section(map, 'Limitations') ?? []);
  if (section(map, 'Limitations') && !limitations.length && !(section(map, 'Limitations') ?? []).some((l) => l.trim())) {
    errors.push('Limitations is empty; state "None identified" if true');
  }
  return { kind: 'review', verdict, claims, limitations, checks, errors, valid: !errors.length };
}

export function parseDiscovery(text, knownIds = null) {
  const map = sections(text);
  const errors = [];
  for (const name of DISCOVERY_SECTIONS) if (!section(map, name)) errors.push(`Missing section: ${name}`);
  const scope = (section(map, 'Scope') ?? []).map(strip).filter(Boolean).join(' ');
  const candidates = table(section(map, 'Candidates') ?? []).map(([id = '', hypothesis = '', preconditions = '', first = '']) => ({
    id: strip(id), hypothesis: strip(hypothesis), preconditions: strip(preconditions), firstCheck: strip(first),
  }));
  if (section(map, 'Candidates') && !candidates.length) errors.push('Candidates table has no rows');
  for (const [i, c] of candidates.entries()) {
    if (!/^AV-[A-Z]+(?:-[A-Z]+)*-\d{3}$/.test(c.id)) errors.push(`Candidate ${i + 1}: "${c.id}" is not a catalog ID`);
    else if (knownIds && !knownIds.has(c.id)) errors.push(`Candidate ${i + 1}: ${c.id} is not in the catalog`);
  }
  const body = String(text);
  if (/\b(confirmed|verified)\s+(vulnerab|exploit)|\bis vulnerable\b|\bvulnerability found\b/i.test(body)) {
    errors.push('Discovery output must not claim a confirmed vulnerability');
  }
  if (!/hypothes/i.test(body)) errors.push('Label candidates as hypotheses');
  const checks = bullets(section(map, 'Checks') ?? []);
  if (section(map, 'Checks') && !checks.length) errors.push('Checks lists nothing; write "Not run" for checks that did not run');
  return { kind: 'discovery', scope, candidates, checks, errors, valid: !errors.length };
}
