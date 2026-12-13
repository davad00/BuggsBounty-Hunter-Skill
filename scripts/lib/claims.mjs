import fs from 'node:fs';
import { ENUMS, MODEL_ERROR_PATTERNS, REPORT_HEADINGS } from './enums.mjs';
import { regularFile, sha256, textFile } from './util.mjs';

const nonempty = (v) => typeof v === 'string' && v.trim().length > 0;
const placeholder = /(?:\b(?:TODO|TBD|FIXME|lorem ipsum|replace me)\b|<Root cause>|<component>|<attacker>|<concrete effect>|\[insert\b|^\s*(?:\d+\. |[-*] )?(?:\.\.\.|…)\s*$|:\s*(?:\.\.\.|…)\s*$)/im;
const instructions = fs.readFileSync(new URL('../../templates/REPORT.md', import.meta.url), 'utf8')
  .split(/\r?\n/).map((s) => s.trim()).filter((s) => s && !s.startsWith('#') && !s.startsWith('<!--'));

// Sync owns only a marked region. Never silently replace a hand-edited passage.
const proofRegion = /^<!-- bb-proof:([0-9a-f]{64}) -->\n([\s\S]*?)\n<!-- \/bb-proof -->$/gm;
const proofSlot = '<!-- bb-proof -->';
const proofInstruction = 'Evidence files, by path in evidence/MANIFEST.yaml, with what each shows.';

function proofFor(claims, entries) {
  const hashes = new Map(entries.map((e) => [e.path, e.sha256]));
  const display = (s) => String(s).replace(/[\r\n\t]+/g, ' ').replaceAll('<', '&lt;').replaceAll('>', '&gt;');
  // Indented Markdown code renders record text literally rather than as links or markup.
  const body = claims.map((c) => [
    `${c.id} | ${c.classification} | ${c.environment} | confidence: ${c.confidence}`,
    display(c.text),
    ...c.evidence.map((ref) => `Source: ${display(ref.path)}:${ref.lines} (SHA-256 ${hashes.get(ref.path)})`),
    ...c.limitations.map((s) => `Limit: ${display(s)}`),
  ].map((line) => `    ${line}`).join('\n')).join('\n\n');
  return `<!-- bb-proof:${sha256(body)} -->\n${body}\n<!-- /bb-proof -->`;
}

export function syncProof(text, claims, entries) {
  const lines = text.replace(/\r\n/g, '\n');
  const regions = [...lines.matchAll(proofRegion)];
  const slots = lines.split('\n').filter((line) => [proofSlot, proofInstruction].includes(line));
  const markers = lines.match(/^<!-- (?:\/?bb-proof)\b/gm) ?? [];
  if (regions.length + slots.length !== 1 || markers.length !== regions.length * 2 + Number(slots.includes(proofSlot))) {
    throw Error(`Expected one managed block or ${proofSlot} on a line under Proof. Keep hand-written notes outside it.`);
  }
  if (regions.length && sha256(regions[0][2]) !== regions[0][1]) {
    throw Error('The generated proof was manually edited. Preserve those edits outside the block before replacing it with the empty marker.');
  }
  const old = regions[0]?.[0] ?? slots[0];
  const block = proofFor(claims, entries);
  const result = lines.replace(old, () => block);
  const proof = reportSections(result).sections.get('Proof');
  if (!proof?.includes(block.split('\n').slice(1, -1).join('\n'))) throw Error('Put the proof marker under the Proof heading.');
  const eol = text.includes('\r\n') ? '\r\n' : '\n';
  const original = old.replaceAll('\n', eol);
  if (!text.includes(original)) throw Error('Mixed line endings inside Proof. Normalize the block before syncing.');
  return text.replace(original, () => block.replaceAll('\n', eol));
}

export function checkReportLinks(text, sections, f, entries) {
  const issues = [];
  const vectors = sections.get('Severity')?.match(/CVSS:\d\.\d(?:\/[A-Z]+:[A-Za-z0-9]+)+/g) ?? [];
  if (f.cvss?.vector && (!vectors.length || vectors.some((v) => v !== f.cvss.vector))) {
    issues.push('Severity must contain the same CVSS vector as finding.yaml.');
  }
  if (!f.claims?.length) return issues;
  if (text.includes('<!-- bb-proof') || text.includes('<!-- /bb-proof')) {
    try {
      if (syncProof(text, f.claims, entries) !== text) issues.push('Generated Proof is stale. Run finding.mjs sync on the working draft.');
    } catch (err) { issues.push(err.message); }
  } else {
    const proof = sections.get('Proof') ?? '';
    for (const c of f.claims) {
      for (const ref of c.evidence) {
        const citation = `${ref.path}:${ref.lines}`;
        const escaped = citation.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
        if (!new RegExp(`(?:^|[\\s(\`"'])${escaped}(?![\\d-])`, 'm').test(proof)) {
          issues.push(`Proof must cite ${citation} for ${c.id}.`);
        }
      }
    }
  }
  return issues;
}

export function reportSections(text) {
  const sections = new Map();
  const problems = [];
  let heading = null;
  let fence = null;
  for (const line of text.replace(/<!--[\s\S]*?-->/g, '').split(/\r?\n/)) {
    const mark = line.match(/^ {0,3}(`{3,}|~{3,})/)?.[1];
    if (mark && !fence) fence = mark;
    else if (fence && mark?.startsWith(fence) && line.trim() === mark) fence = null;
    const title = !fence && line.match(/^#{1,4}[ \t]+(.+?)\s*$/)?.[1];
    if (title) {
      heading = REPORT_HEADINGS.find((h) => h.toLowerCase() === title.toLowerCase());
      if (heading && sections.has(heading)) problems.push(`Duplicate section: ${heading}`);
      if (heading) sections.set(heading, '');
    } else if (heading) sections.set(heading, `${sections.get(heading)}${line}\n`);
  }
  if (fence) problems.push('Unclosed code fence in REPORT.md');
  const missing = REPORT_HEADINGS.filter((h) => !sections.has(h));
  if (missing.length) problems.push(`REPORT.md is missing sections: ${missing.join(', ')}`);
  for (const [h, body] of sections) {
    if (!/[\p{L}\p{N}]/u.test(body) || body.split('\n').some((line) => instructions.includes(line.trim()))) {
      problems.push(`Empty or unfilled section: ${h}`);
    }
  }
  if (placeholder.test(text)) problems.push('REPORT.md still contains a placeholder.');
  return { sections, problems };
}

// Line references are 1-based and inclusive. Preserve the exact passage, including CRLF.
export function passage(dir, ref) {
  if (!ref || typeof ref.path !== 'string' || !ref.path.startsWith('evidence/')) throw Error('expected an evidence path');
  const text = textFile(regularFile(dir, ref.path));
  return { text, quote: extractLines(text, ref.lines) };
}

export function extractLines(text, reference) {
  if (typeof reference !== 'string' && !Number.isSafeInteger(reference)) throw Error('expected a line number or range');
  const range = /^([1-9]\d*)(?:-([1-9]\d*))?$/.exec(String(reference));
  if (!range) throw Error('cite a line or inclusive range, e.g. "2-4"');
  const start = Number(range[1]);
  const end = Number(range[2] ?? range[1]);
  const lines = text.split('\n');
  if (lines.at(-1) === '') lines.pop();
  if (end < start || end > lines.length) throw Error('line range outside evidence');
  const quote = lines.slice(start - 1, end).join('\n').replace(/\r$/, '');
  if (!quote.trim()) throw Error('empty passage');
  return quote;
}

export function validateClaims(dir, claims, entries, environment) {
  const problems = [];
  const ids = new Set();
  const statements = new Set();
  const cited = new Set();
  const files = new Map(entries.map((e) => [e.path, e]));
  let complete = claims.length > 0;
  for (const c of claims) {
    const fail = (s) => problems.push(`claim ${c?.id ?? '?'}: ${s}`);
    if (!c || !nonempty(c.id) || !nonempty(c.text) || !Array.isArray(c.evidence)) {
      fail('needs id, text and an evidence list');
      continue;
    }
    if (!/^[a-zA-Z0-9][a-zA-Z0-9_-]{0,39}$/.test(c.id)) fail('use a short identifier, e.g. C1');
    if (ids.has(c.id)) fail('duplicate claim ID');
    ids.add(c.id);
    const statement = c.text.normalize('NFKC').trim().toLowerCase().replace(/\s+/g, ' ');
    if (statements.has(statement)) fail('duplicate statement; attach additional evidence to the existing claim');
    statements.add(statement);
    if (placeholder.test(c.text) || c.text === 'One falsifiable claim the report makes') fail('unfilled claim');
    if (!ENUMS.classification.includes(c.classification)) fail('invalid classification');
    if (!ENUMS.impact_confidence.includes(c.confidence)) fail('invalid confidence');
    if (!ENUMS.review_status.includes(c.review_status)) fail('invalid review_status');
    if (!ENUMS.environment.includes(c.environment) || c.environment !== environment) fail('environment differs from finding');
    if (!Array.isArray(c.limitations) || !c.limitations.every(nonempty) || (c.classification === 'inferred' && !c.limitations.length)) {
      fail('provide a limitations list; inferences require a stated limit');
    }
    const unresolved = ['unverified', 'contradicted'].includes(c.classification);
    if (unresolved || !c.evidence.length) complete = false;
    if (unresolved && c.review_status === 'supported') fail('unresolved claim cannot be supported');
    const references = new Set();
    for (const ref of c.evidence) {
      const entry = files.get(ref?.path);
      if (!entry) { fail('citation must reference a recorded evidence file'); continue; }
      cited.add(ref.path);
      const key = `${ref.path}:${ref.lines}`;
      if (references.has(key)) fail('duplicate citation');
      references.add(key);
      if (entry.environment !== c.environment) fail(`environment mismatch for ${ref.path}`);
      if (entry.result_class === 'env_fail') fail(`${ref.path} is an environment failure and not proof`);
      if (unresolved && ref.lines == null) continue;
      try {
        const { text } = passage(dir, ref);
        if (MODEL_ERROR_PATTERNS.some((re) => re.test(text))) fail(`${ref.path} contains model or client error output`);
      } catch (err) { fail(`${ref.path}: ${err.message}`); }
    }
  }
  const unused = [...files.keys()].filter((name) => !cited.has(name));
  return { problems, unused, complete: complete && !problems.length && claims.some((c) => c.classification === 'observed') };
}
