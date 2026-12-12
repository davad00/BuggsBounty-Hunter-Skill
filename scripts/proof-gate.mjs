#!/usr/bin/env node
// Mechanical lint for a bug bounty report. It checks completeness and slop markers.
// It cannot judge whether the bug is real. Usage: node proof-gate.mjs <report.md>
import fs from 'fs';

const file = process.argv[2];
if (!file) { console.log('Usage: node proof-gate.mjs <report.md>'); process.exit(1); }
const t = fs.readFileSync(file, 'utf8');
const fails = [], warns = [];

function section(name) {
  const m = t.match(new RegExp('^##\\s+' + name + '[^\\n]*\\n([\\s\\S]*?)(?=^##\\s|(?![\\s\\S]))', 'mi'));
  return m ? m[1].trim() : null;
}
const need = ['Summary', 'Scope', 'Root Cause', 'Steps to Reproduce', 'Impact', 'Severity', 'Proof', 'Not Verified'];
for (const n of need) {
  const s = section(n);
  if (s === null) fails.push(`Missing section: ${n}`);
  else if (s.replace(/<[^>]*>|\.\.\./g, '').trim().length < 20) fails.push(`Section looks empty or unfilled: ${n}`);
}

const root = section('Root Cause');
if (root && root.split(/[.!?]\s/).length < 3) warns.push('Root Cause has fewer than 3 sentences. Explain the mechanism in your own words.');

const steps = section('Steps to Reproduce') || '';
if (!/^\s*\d+\./m.test(steps)) fails.push('Steps to Reproduce has no numbered steps.');
if (!/```(http|bash|sh|text)?[\s\S]*?(GET|POST|PUT|PATCH|DELETE|curl|HTTP\/)/i.test(t)) fails.push('No raw request/response or curl command found in a code block.');
if (!/control/i.test(t)) fails.push('No control test described (same request without the payload or with your own object).');

const sev = section('Severity') || '';
const vec = sev.match(/CVSS:(3\.[01]|4\.0)\/[A-Z]+:[A-Za-z]+(\/[A-Z]+:[A-Za-z]+)+/);
if (!vec) fails.push('No valid CVSS vector string in Severity.');
else if (/CVSS:3\.[01]/.test(vec[0])) {
  const need3 = ['AV', 'AC', 'PR', 'UI', 'S', 'C', 'I', 'A'];
  const miss = need3.filter(k => !new RegExp('/' + k + ':').test(vec[0]));
  if (miss.length) fails.push('CVSS vector missing metrics: ' + miss.join(', '));
}

const impact = section('Impact') || '';
if (section('Variants Checked') === null) warns.push('No "Variants Checked" section. State which siblings of the root cause you tested (references/variant-analysis.md).');
if (!/attacker (model|can|with)|an attacker\b|unauthenticated|any (registered )?user|role\s+\w+/i.test(section('Scope') || '')) warns.push('Scope does not state an attacker model (who, capability). See references/threat-model.md.');
if (/CVSS:3\.[01]/.test(sev) && !/program|vrt|requires?|v3\.1/i.test(sev)) warns.push('CVSS v3.x used. Prefer v4.0 unless the program requires v3.1 (references/cvss-v4.md).');
if (/\[ASSUMED\]/i.test(sev)) warns.push('Severity contains [ASSUMED] metrics. Resolve or explain them before submitting.');
if (!/reproduc\w*\s+(on|against)\s+(the\s+)?(unmodified|current|production|fixed|latest)|unmodified|fresh session|clean (session|profile)/i.test(steps)) warns.push('Steps do not say they were reproduced from a clean state on the current, unmodified target.');
if (!/demonstrated/i.test(impact)) warns.push('Impact does not separate "Demonstrated" from "Possible but not demonstrated".');

const slop = [
  [/could lead to (a )?(full|complete|total) (system )?(compromise|takeover)/i, 'Generic "full compromise" language'],
  [/\b(delve|leverage|robust|comprehensive|cutting-edge|it is important to note|in today's)\b/i, 'Boilerplate wording'],
  [/as an ai|i cannot verify|hypothetical(ly)? (payload|attacker)/i, 'LLM artifact or unverified hypothetical'],
  [/\b(critical|catastrophic|devastating)\b/i, 'Severity-inflating word, justify with a demonstrated step'],
  [/lorem ipsum|\[insert|<your|TODO|TBD/i, 'Unfilled placeholder'],
];
for (const [re, msg] of slop) if (re.test(t)) warns.push(msg + ': ' + (t.match(re)[0]));

const hasMedia = /\.(png|jpg|jpeg|gif|mp4|webm)|screenshot|video|collaborator|interactsh|callback|log/i.test(section('Proof') || '');
if (!hasMedia) warns.push('Proof section lists no screenshots, video or OOB logs.');
if (!/\b(redact|redacted)\b/i.test(t) && /(authorization|cookie|bearer|api[_-]?key)\s*[:=]/i.test(t)) warns.push('Credentials or cookies appear in the report. Confirm they are redacted.');
if (t.length > 20000) warns.push('Report is very long. Trim to what a triager needs to reproduce.');

console.log(`File: ${file}`);
fails.forEach(f => console.log('FAIL  ' + f));
warns.forEach(w => console.log('WARN  ' + w));
if (!fails.length && !warns.length) console.log('PASS  Structure and slop checks are clean.');
console.log('\nNext: complete the manual gate in references/validation-and-proof.md (reproduce in a clean session, control, mechanism, impact you demonstrated).');
process.exit(fails.length ? 2 : 0);
